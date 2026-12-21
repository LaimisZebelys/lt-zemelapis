// Statistika: pagrindinių rodiklių kategorijos (src/stat-presets.js) ir visų VDA rodiklių naršyklė.
// Duomenys (Lietuvos duomenų portalas, api.dataportal.gov.lt, CC BY 4.0) paruošiami scripts/stat-update.py:
//   data/stat/catalog.json.gz      – rodiklių sąrašas
//   data/stat/t/<lentelė>.json.gz  – vienos lentelės duomenys, įkeliami tik pasirinkus rodiklį
// Lentelės formatas: codes[], tn{kodas: pavadinimas}, dims[{n, v[]}], per[], units[],
//   rows[[kodo_idx, skaidinio_idx..., laikotarpio_idx, reikšmė, (vieneto_idx)]]
(function () {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const SRC = 'Valstybės duomenų agentūra, Lietuvos duomenų portalas (CC BY 4.0)';
  let BASE = 'data/stat/';

  async function fetchJsonGz(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('Nepavyko įkelti ' + url + ' (' + r.status + ')');
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf[0] === 0x1f && buf[1] === 0x8b) { // kai kurie serveriai .gz išpakuoja patys
      const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      return JSON.parse(await new Response(s).text());
    }
    return JSON.parse(new TextDecoder().decode(buf));
  }
  const cache = new Map();
  function loadTable(t) {
    if (!cache.has(t)) {
      const p = fetchJsonGz(BASE + 't/' + t + '.json.gz').catch(e => { cache.delete(t); throw e; });
      cache.set(t, p);
      if (cache.size > 12) cache.delete(cache.keys().next().value);
    }
    return cache.get(t);
  }

  // Pavadinimų suvienodinimas, kad sutaptų su žemėlapio ribomis
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const savKey = s => norm(s).replace(/ savivaldybė$/, '').replace(/ sav\.$/, '').replace(/ m\.$/, ' miesto').replace(/ r\.$/, ' rajono');
  const senKey = s => norm(s).replace(/ seniūnija$/, '').replace(/ sen\.$/, '');
  const TOTAL_RE = /^(iš viso|viso|abi lytys|visos|visi|bendras|bendra|visų|visa|vyrai ir moterys|miestas ir kaimas)/i;
  const PRETTY = s => (s || '').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
  const LV = { savivaldybes: ['sav'], apskritys: ['apskr', 'reg'], seniunijos: ['sen'] }; // žemėlapio lygis → katalogo lygiai
  const yearOf = p => +(String(p).match(/\d{4}/) || [0])[0];
  const sortedPer = tab => tab.per.map((p, i) => [String(p), i]).sort((a, b) => b[0].localeCompare(a[0])); // naujausias pirmas
  const defaultSel = (tab, sel = {}) => tab.dims.map(d => {
    if (sel[d.n] != null) { const i = d.v.indexOf(sel[d.n]); if (i >= 0) return i; }
    const i = d.v.findIndex(v => TOTAL_RE.test(String(v))); return i >= 0 ? i : 0;
  });

  // Reikšmės pasirinktam lygiui. Grąžina Map(raktas → reikšmė); raktas sutampa su app.js savybe _k.
  function extract(tab, level, dimSel, per, unitIdx = null) {
    const nd = tab.dims.length, out = new Map();
    let lt = null, unit = tab.units.length === 1 ? tab.units[0] : (unitIdx != null ? tab.units[unitIdx] : null), regMode = false;
    const isSen = tab.ter === 'administracine_teritorija_seniunijos';
    let parentOf = null;
    if (isSen) { // seniūnijų lentelėse tėvinė savivaldybė – paskutinė „sav.“ eilutė prieš ją
      parentOf = {}; let cur = '';
      for (const c of [...tab.codes].sort((a, b) => (+a) - (+b))) { const n = tab.tn[c]; if (/ sav\.$/.test(n)) cur = savKey(n); else parentOf[c] = cur; }
    }
    const hasApskr = tab.codes.some(c => /^(0[1-9]|10)$/.test(c));
    for (const r of tab.rows) {
      if (r[1 + nd] !== per) continue;
      let ok = true;
      for (let k = 0; k < nd; k++) if (r[1 + k] !== dimSel[k]) { ok = false; break; }
      if (!ok) continue;
      const ui = r.length > 3 + nd ? r[3 + nd] : 0;
      if (unitIdx != null && tab.units.length > 1 && ui !== unitIdx) continue;
      const v = r[2 + nd]; if (typeof v !== 'number') continue;
      if (unit == null) unit = tab.units[ui];
      const code = tab.codes[r[0]], name = tab.tn[code];
      if (code === '00' || name === 'Lietuvos Respublika') { lt = v; continue; }
      if (isSen) {
        if (level === 'seniunijos' && / sen\.$/.test(name)) out.set(parentOf[code] + '|' + senKey(name), v);
        else if (level === 'savivaldybes' && / sav\.$/.test(name)) out.set(savKey(name), v);
        else if (level === 'apskritys' && / apskritis$/.test(name)) out.set(norm(name), v);
        continue;
      }
      if (level === 'apskritys') {
        if (/^(0[1-9]|10)$/.test(code)) out.set(norm(name), v);
        else if (!hasApskr && (code === 'LT01' || code === 'LT02')) { out.set(code, v); regMode = true; }
      } else if (level === 'savivaldybes' && /^\d\d$/.test(code) && +code > 10) out.set(savKey(name), v);
    }
    return { values: out, lt, unit, regMode };
  }

  // ---------- pagrindiniai rodikliai (kategorijos) ----------
  // spec: {tab, dimSel, unitIdx, ratio:{k, num, den}, change, perPop, pop:{tab, dimSel}}
  function computeSpec(spec, level, per) {
    const { tab } = spec;
    let res;
    if (spec.ratio) {
      const a = [...spec.dimSel], b = [...spec.dimSel];
      a[spec.ratio.k] = spec.ratio.num; b[spec.ratio.k] = spec.ratio.den;
      const n = extract(tab, level, a, per, spec.unitIdx), d = extract(tab, level, b, per, spec.unitIdx);
      const values = new Map();
      for (const [k, v] of n.values) { const dv = d.values.get(k); if (dv) values.set(k, +(v / dv * 100).toFixed(2)); }
      res = { values, lt: n.lt != null && d.lt ? +(n.lt / d.lt * 100).toFixed(2) : null, regMode: n.regMode };
    } else if (spec.change) {
      const order = sortedPer(tab), pos = order.findIndex(([, i]) => i === per);
      const prev = order[pos + 1];
      const cur = extract(tab, level, spec.dimSel, per, spec.unitIdx);
      if (!prev) return { values: new Map(), lt: null };
      const old = extract(tab, level, spec.dimSel, prev[1], spec.unitIdx);
      const f = (a, b) => spec.change === 'pct' ? +((a - b) / b * 100).toFixed(2) : a - b;
      const values = new Map();
      for (const [k, v] of cur.values) { const o = old.values.get(k); if (o) values.set(k, f(v, o)); }
      res = { values, lt: cur.lt != null && old.lt ? f(cur.lt, old.lt) : null, regMode: cur.regMode, prevPer: prev[0] };
    } else res = extract(tab, level, spec.dimSel, per, spec.unitIdx);
    if (spec.perPop && spec.pop) {
      // tų metų (arba artimiausių turimų) gyventojų skaičius
      const y = yearOf(tab.per[per]);
      const ps = spec.pop.tab.per.map((p, i) => [Math.abs(yearOf(p) - y), i]).sort((a, b) => a[0] - b[0]);
      const pop = extract(spec.pop.tab, level, spec.pop.dimSel, ps[0][1]);
      const values = new Map();
      for (const [k, v] of res.values) { const p = pop.values.get(k); if (p) values.set(k, +(v / p * spec.perPop).toFixed(2)); }
      res = { ...res, values, lt: res.lt != null && pop.lt ? +(res.lt / pop.lt * spec.perPop).toFixed(2) : null };
    }
    return res;
  }

  const LEVEL_NAMES = { seniunijos: 'Seniūnijos', savivaldybes: 'Savivaldybės', apskritys: 'Apskritys' };
  const FINE_FIRST = ['seniunijos', 'savivaldybes', 'apskritys'];

  window.StatPresets = function ({ root, getLevel, setLevel, onChange, custom = {} }) {
    const presets = window.STAT_PRESETS || [];
    const st = { item: null, spec: null, per: null, open: null, levels: [] };

    function render() {
      const selBox = `<div class="pc-sel"><div class="seg pc-lv" role="group" aria-label="Lygis"></div>
        <div class="field"><label for="pcPer">Laikotarpis</label><select id="pcPer"></select></div><p class="hint pc-note"></p></div>`;
      root.innerHTML = presets.map((c, ci) =>
        `<details class="pc"${st.open === ci ? ' open' : ''} data-ci="${ci}"><summary>${esc(c.cat)}</summary><ul>` +
        c.items.map(it => `<li><button type="button" data-id="${esc(it.id)}" class="${st.item?.id === it.id ? 'on' : ''}">${esc(it.label)}</button>${st.item?.id === it.id ? (it.custom ? customBox() : selBox) : ''}</li>`).join('') +
        `</ul></details>`).join('');
      if (st.spec) renderSel();
    }

    // „Tankis detaliau“: 1 km² gardelė arba seniūnijos, apskaičiuotos iš gardelės
    const customBox = () => `<div class="pc-sel"><div class="seg pc-mode" role="group" aria-label="Rodyti">
        <button type="button" data-mode="grid" class="${st.mode === 'grid' ? 'on' : ''}">Gardelėmis (1 km²)</button>
        <button type="button" data-mode="sen" class="${st.mode === 'sen' ? 'on' : ''}">Seniūnijomis</button></div>
        <p class="hint pc-note">${st.mode === 'grid' ? 'Kiek žmonių gyvena kiekviename 1 × 1 km kvadrate. Užvesk pelę ar paspausk kvadratą.' : 'Seniūnijų gyventojai ir tankis suskaičiuoti iš 1 km gardelės (2021 m. surašymas). Miestuose be seniūnijų (Klaipėda, Šiauliai, Panevėžys ir kt.) duomenų nėra.'}</p></div>`;
    async function setMode(m) {
      st.mode = m; render();
      const g = custom.grid; if (!g) return;
      g.show(m === 'grid');
      if (m === 'grid') { onChange(null); return; }
      setLevel('seniunijos');
      const values = await g.senValues(); if (st.item?.custom !== 'grid' || st.mode !== 'sen') return;
      onChange({ id: 'tankis1km', label: 'Gyventojų tankis', sub: '', period: '2021', unit: 'gyv./km²', values, source: 'Valstybės duomenų agentūra, 2021 m. surašymas (1 km gardelė, CC BY 4.0)' });
    }
    function leaveCustom() { if (st.item?.custom) { custom.grid?.show(false); st.mode = null; } }

    // ar lygiui yra bent vieno laikotarpio duomenų
    const hasLevel = lvl => sortedPer(st.spec.tab).some(([, i]) => computeSpec(st.spec, lvl, i).values.size > 0);

    async function choose(id) {
      const it = presets.flatMap(c => c.items).find(x => x.id === id); if (!it) return;
      leaveCustom();
      if (it.custom) { st.item = it; st.spec = null; st.open = presets.findIndex(c => c.items.includes(it)); setMode('grid'); return; }
      st.item = it; st.spec = null; st.open = presets.findIndex(c => c.items.includes(it)); render();
      root.querySelector('.pc-note').textContent = 'Įkeliama…';
      try {
        const [tab, popTab] = await Promise.all([loadTable(it.t), it.perPop ? loadTable(STAT_POP.t) : null]);
        if (st.item !== it) return;
        const spec = { tab, dimSel: defaultSel(tab, it.sel), change: it.change, perPop: it.perPop };
        if (it.unitSrc) spec.unitIdx = Math.max(0, tab.units.indexOf(it.unitSrc));
        if (it.ratio) { const k = tab.dims.findIndex(d => d.n === it.ratio.dim); spec.ratio = { k, num: tab.dims[k].v.indexOf(it.ratio.num), den: tab.dims[k].v.indexOf(it.ratio.den) }; }
        if (popTab) spec.pop = { tab: popTab, dimSel: defaultSel(popTab, STAT_POP.sel) };
        st.spec = spec; st.per = null;
        st.levels = FINE_FIRST.filter(hasLevel);
        if (st.levels.length) setLevel(st.levels[0]); // visada pradedama nuo smulkiausio turimo lygio
        renderSel(); emit();
      } catch (e) { root.querySelector('.pc-note').textContent = e.message; }
    }

    function renderSel() {
      const box = root.querySelector('.pc-sel'); if (!box || !st.spec) return;
      const lvl = getLevel();
      box.querySelector('.pc-lv').innerHTML = st.levels.length > 1
        ? st.levels.map(l => `<button type="button" data-lv="${l}" class="${l === lvl ? 'on' : ''}">${LEVEL_NAMES[l]}</button>`).join('')
        : (st.levels.length ? `<span class="hint">Duomenys tik: ${LEVEL_NAMES[st.levels[0]].toLowerCase()}</span>` : '');
      const ps = sortedPer(st.spec.tab).filter(([, i]) => computeSpec(st.spec, lvl, i).values.size > 0);
      if (st.per == null || !ps.some(([, i]) => i === st.per)) st.per = ps[0]?.[1] ?? null;
      const sel = box.querySelector('#pcPer');
      sel.innerHTML = ps.map(([p, i]) => `<option value="${i}">${esc(p)}</option>`).join('');
      if (st.per != null) sel.value = String(st.per);
      sel.onchange = () => { st.per = +sel.value; emit(); };
    }

    function emit() {
      const it = st.item, lvl = getLevel(), note = root.querySelector('.pc-note');
      if (!st.spec || st.per == null) {
        if (note) note.textContent = 'Šiam lygiui duomenų nėra.';
        onChange({ id: it.id, label: it.label, values: new Map(), unit: it.unit || '', source: SRC });
        return;
      }
      const res = computeSpec(st.spec, lvl, st.per);
      const per = st.spec.tab.per[st.per];
      if (note) note.textContent = [it.hint, res.regMode ? 'Duomenys tik 2 regionams.' : '', res.prevPer ? `Pokytis nuo ${res.prevPer} iki ${per}.` : ''].filter(Boolean).join(' ');
      onChange({
        id: it.id, label: it.label, sub: '', period: res.prevPer ? `${res.prevPer}–${per}` : per,
        unit: it.unit != null ? it.unit : (res.unit || ''), lt: res.lt ?? null, values: res.values, regMode: !!res.regMode, diverging: it.scale === 'div',
        source: SRC
      });
    }

    root.addEventListener('click', e => {
      const b = e.target.closest('button[data-id]');
      if (b) { e.stopPropagation(); choose(b.dataset.id); return; } // sąrašas perpiešiamas – meniu neturi užsidaryti
      const m = e.target.closest('button[data-mode]');
      if (m) { e.stopPropagation(); setMode(m.dataset.mode); return; }
      const l = e.target.closest('button[data-lv]');
      if (l) { e.stopPropagation(); setLevel(l.dataset.lv); renderSel(); emit(); }
    });
    root.addEventListener('toggle', e => { // vienu metu atidaryta viena kategorija
      const d = e.target; if (!d.matches?.('details.pc') || !d.open) return;
      st.open = +d.dataset.ci;
      root.querySelectorAll('details.pc[open]').forEach(x => { if (x !== d) x.open = false; });
    }, true);
    render();
    return {
      reset() { leaveCustom(); st.item = null; st.spec = null; render(); },
      active: () => !!st.item,
      levelChanged() { if (st.spec) { renderSel(); emit(); } }
    };
  };

  // ---------- visų rodiklių naršyklė ----------
  window.StatCatalog = function ({ root, base, getLevel, setLevel, onChange }) {
    if (base) BASE = base;
    const st = { cat: null, tab: null, meta: null, dimSel: [], per: null, unit: null };
    root.innerHTML = `
      <div class="sc-browse">
        <input class="sc-q" type="search" placeholder="Ieškoti, pvz. gimusieji, nedarbas, galvijai…" aria-label="Ieškoti rodiklio">
        <div class="sc-list"><p class="hint">Įkeliamas rodiklių sąrašas…</p></div>
      </div>
      <div class="sc-sel" hidden>
        <button class="sc-back linkbtn" type="button">← Visi rodikliai</button>
        <div class="sc-title"></div>
        <div class="sc-dims"></div>
        <div class="field"><label>Laikotarpis</label><select class="sc-per"></select></div>
        <p class="hint sc-note"></p>
      </div>`;
    const $ = s => root.querySelector(s);

    function renderList() {
      if (!st.cat) return;
      const lv = LV[getLevel()] || [];
      const words = norm($('.sc-q').value).split(' ').filter(Boolean);
      const items = st.cat.items.filter(it => it.lv.some(l => lv.includes(l)) &&
        (!words.length || words.every(w => (it.title + ' ' + it.theme.join(' ')).toLowerCase().includes(w))));
      const groups = new Map();
      for (const it of items) {
        const g = it.theme[0] || 'Kita', sg = it.theme[1] || it.theme[0] || 'Kita';
        if (!groups.has(g)) groups.set(g, new Map());
        const m = groups.get(g); if (!m.has(sg)) m.set(sg, []); m.get(sg).push(it);
      }
      const open = words.length && items.length <= 60 ? ' open' : '';
      let html = `<p class="sc-count">${items.length} rodikl. šiam lygiui</p>`;
      for (const [g, m] of [...groups].sort((a, b) => a[0].localeCompare(b[0], 'lt'))) {
        const n = [...m.values()].reduce((a, b) => a + b.length, 0);
        html += `<details${open}><summary>${esc(g)} <small>${n}</small></summary>`;
        for (const [sg, arr] of m) {
          html += `<details class="sub"${open}><summary>${esc(sg)} <small>${arr.length}</small></summary><ul>`;
          for (const it of arr) {
            const [main, ...rest] = it.title.split(' | ');
            const per = it.per[0] === it.per[1] ? it.per[0] : it.per.join('–');
            const extra = rest.filter(x => x && !/administracinė teritorija|apskritys|regionai/i.test(x));
            html += `<li><button type="button" data-t="${esc(it.t)}">${esc(main)}<small>${esc([...extra, per].join(' · '))}</small></button></li>`;
          }
          html += `</ul></details>`;
        }
        html += `</details>`;
      }
      if (!items.length) html += '<p class="hint">Nieko nerasta. Pabandyk kitą žodį arba kitą lygį.</p>';
      $('.sc-list').innerHTML = html;
    }

    async function select(t) {
      const meta = st.cat.items.find(i => i.t === t); if (!meta) return;
      $('.sc-browse').hidden = true; $('.sc-sel').hidden = false;
      $('.sc-title').innerHTML = `<b>${esc(meta.title.split(' | ')[0])}</b>`;
      $('.sc-dims').innerHTML = ''; $('.sc-per').innerHTML = '';
      $('.sc-note').textContent = 'Įkeliami duomenys…';
      let tab;
      try { tab = await loadTable(t); } catch (e) { $('.sc-note').textContent = e.message; return; }
      st.tab = tab; st.meta = meta;
      // smulkiausias turimas lygis (seniūnijos → savivaldybės → apskritys)
      const fine = FINE_FIRST.find(l => meta.lv.some(x => LV[l].includes(x)));
      if (fine && fine !== getLevel() && setLevel) setLevel(fine);
      $('.sc-title').innerHTML = `<b>${esc(meta.title.split(' | ')[0])}</b>${tab.desc ? `<p class="hint">${esc(tab.desc)}</p>` : ''}`;
      st.dimSel = defaultSel(tab);
      st.unit = tab.units.length > 1 ? 0 : null;
      const dimLabel = n => meta.dims.find(x => x.n === n)?.l || PRETTY(n);
      $('.sc-dims').innerHTML = tab.dims.map((d, k) => `<div class="field"><label>${esc(dimLabel(d.n))}</label><select data-k="${k}">${d.v.map((v, i) => `<option value="${i}"${i === st.dimSel[k] ? ' selected' : ''}>${esc(v ?? '—')}</option>`).join('')}</select></div>`).join('')
        + (tab.units.length > 1 ? `<div class="field"><label>Matavimo vienetas</label><select data-u="1">${tab.units.map((u, i) => `<option value="${i}">${esc(u)}</option>`).join('')}</select></div>` : '');
      const order = sortedPer(tab);
      $('.sc-per').innerHTML = order.map(([p, i]) => `<option value="${i}">${esc(p)}</option>`).join('');
      st.per = order[0][1];
      for (const [, i] of order) { if (extract(tab, getLevel(), st.dimSel, i, st.unit).values.size) { st.per = i; break; } }
      $('.sc-per').value = String(st.per);
      emit();
    }

    function emit() {
      const tab = st.tab; if (!tab) return;
      const lvl = getLevel();
      const ok = st.meta.lv.some(l => (LV[lvl] || []).includes(l));
      const res = ok ? extract(tab, lvl, st.dimSel, st.per, st.unit) : { values: new Map() };
      const sub = tab.dims.map((d, k) => d.v[st.dimSel[k]]).filter(v => v != null && !TOTAL_RE.test(String(v))).join(', ');
      $('.sc-note').textContent = !ok ? 'Šis rodiklis neturi duomenų pasirinktam lygiui – pakeisk lygį viršuje.'
        : res.values.size ? `Duomenys ${res.values.size} teritorijų${res.regMode ? ' (tik 2 regionai: Sostinės ir Vidurio ir vakarų Lietuvos)' : ''}.`
        : 'Šiam pasirinkimui duomenų nėra – pakeisk laikotarpį ar skaidinį.';
      onChange({
        id: tab.t, label: st.meta.title.split(' | ')[0], sub, period: tab.per[st.per],
        unit: res.unit || '', lt: res.lt ?? null, values: res.values, regMode: !!res.regMode, source: SRC
      });
    }

    function back(silent) {
      st.tab = null; st.meta = null;
      $('.sc-sel').hidden = true; $('.sc-browse').hidden = false;
      renderList(); if (!silent) onChange(null);
    }

    $('.sc-list').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) select(b.dataset.t); });
    $('.sc-back').onclick = () => back(false);
    $('.sc-dims').addEventListener('change', e => {
      const s = e.target.closest('select'); if (!s) return;
      if (s.dataset.u) st.unit = +s.value; else st.dimSel[+s.dataset.k] = +s.value;
      emit();
    });
    $('.sc-per').onchange = () => { st.per = +$('.sc-per').value; emit(); };
    let qt; $('.sc-q').oninput = () => { clearTimeout(qt); qt = setTimeout(renderList, 150); };

    const ready = fetchJsonGz(BASE + 'catalog.json.gz')
      .then(c => { st.cat = c; renderList(); return c; })
      .catch(e => { $('.sc-list').innerHTML = `<p class="note">Rodiklių katalogas neįkeltas: ${esc(e.message)}</p>`; });

    return {
      ready, back: () => back(false), reset: () => back(true),
      active: () => !!st.tab,
      levelChanged() { if (st.tab) emit(); else renderList(); }
    };
  };
  window.StatCatalog.keys = { norm, savKey, senKey };
  // vieno pagrindinio rodiklio (STAT_PRESETS elemento) naujausios reikšmės lygiui – informaciniams paketams
  // laiko eilutė vienam vienetui: [[laikotarpis, reikšmė, Lietuva], …] nuo seniausio
  window.StatCatalog.presetSeries = async function (it, level, key, maxN = 25) {
    const tab = await loadTable(it.t), order = sortedPer(tab).slice(0, maxN).reverse(), out = [];
    for (const [p, i] of order) { const r = await window.StatCatalog.presetValue(it, level, i); const v = r.values.get(key); if (v != null) out.push([p, v, r.lt]); }
    return out;
  };
  window.StatCatalog.presetValue = async function (it, level, perIdx) {
    const tab = await loadTable(it.t), dimSel = defaultSel(tab, it.sel);
    const per = perIdx ?? sortedPer(tab)[0][1];
    const spec = { tab, dimSel, unitIdx: it.unitSrc ? Math.max(0, tab.units.indexOf(it.unitSrc)) : null, change: it.change };
    if (it.ratio) { const k = tab.dims.findIndex(d => d.n === it.ratio.dim); spec.ratio = { k, num: tab.dims[k].v.indexOf(it.ratio.num), den: tab.dims[k].v.indexOf(it.ratio.den) }; }
    if (it.perPop) { const pt = await loadTable(STAT_POP.t); spec.perPop = it.perPop; spec.pop = { tab: pt, dimSel: defaultSel(pt, STAT_POP.sel) }; }
    const r = computeSpec(spec, level, per);
    return { ...r, period: String(tab.per[per]), unit: it.unit || r.unit };
  };
})();
