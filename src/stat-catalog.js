// Visų VDA rodiklių katalogas (Lietuvos duomenų portalas, api.dataportal.gov.lt, CC BY 4.0).
// Duomenys paruošiami scripts/stat-update.py ir guli data/stat/:
//   catalog.json.gz      – rodiklių sąrašas (pavadinimas, tema, lygiai, skaidiniai, laikotarpiai)
//   t/<lentelė>.json.gz  – vienos lentelės duomenys, įkeliami tik pasirinkus rodiklį
// Lentelės formatas: codes[] (teritorijų kodai), tn{kodas: pavadinimas}, dims[{n, v[]}], per[], units[],
//   rows[[kodo_idx, skaidinio_idx..., laikotarpio_idx, reikšmė, (vieneto_idx)]]
(function () {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  async function fetchJsonGz(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('Nepavyko įkelti ' + url + ' (' + r.status + ')');
    const buf = new Uint8Array(await r.arrayBuffer());
    // kai kurie serveriai .gz jau išpakuoja patys – tada tai paprastas JSON
    if (buf[0] === 0x1f && buf[1] === 0x8b) {
      const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      return JSON.parse(await new Response(s).text());
    }
    return JSON.parse(new TextDecoder().decode(buf));
  }

  // Pavadinimų suvienodinimas, kad sutaptų su žemėlapio ribomis
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const savKey = s => norm(s).replace(/ savivaldybė$/, '').replace(/ sav\.$/, '').replace(/ m\.$/, ' miesto').replace(/ r\.$/, ' rajono');
  const senKey = s => norm(s).replace(/ seniūnija$/, '').replace(/ sen\.$/, '');

  const TOTAL_RE = /^(iš viso|viso|abi lytys|visos|visi|bendras|bendra|visų|visa)/i;
  const PRETTY = s => (s || '').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
  // žemėlapio lygis → katalogo lygiai
  const LV = { savivaldybes: ['sav'], apskritys: ['apskr', 'reg'], seniunijos: ['sen'] };

  // Iš lentelės eilutių surenka reikšmes pasirinktam lygiui. Grąžina Map(raktas → reikšmė), raktas toks pat kaip keyOf().
  function extract(tab, level, dimSel, per) {
    const nd = tab.dims.length, out = new Map();
    let lt = null, unit = tab.units.length === 1 ? tab.units[0] : null, mode = null;
    const isSenTab = tab.ter === 'administracine_teritorija_seniunijos';
    // seniūnijų lentelėse tėvinė savivaldybė – paskutinė „sav.“ eilutė prieš ją (kodai eina iš eilės)
    let parentOf = null;
    if (isSenTab) {
      parentOf = {}; let cur = '';
      for (const c of [...tab.codes].sort((a, b) => (+a) - (+b))) {
        const n = tab.tn[c];
        if (/ sav\.$/.test(n)) cur = savKey(n); else parentOf[c] = cur;
      }
    }
    const hasApskr = tab.codes.some(c => /^(0[1-9]|10)$/.test(c));
    for (const r of tab.rows) {
      if (r[1 + nd] !== per) continue;
      let ok = true;
      for (let k = 0; k < nd; k++) if (r[1 + k] !== dimSel[k]) { ok = false; break; }
      if (!ok) continue;
      const v = r[2 + nd]; if (typeof v !== 'number') continue;
      const code = tab.codes[r[0]], name = tab.tn[code];
      if (tab.units.length > 1 && r.length > 3 + nd) unit = tab.units[r[3 + nd]];
      if (code === '00' || name === 'Lietuvos Respublika') { lt = v; continue; }
      if (isSenTab) {
        if (level === 'seniunijos' && / sen\.$/.test(name)) out.set(parentOf[code] + '|' + senKey(name), v);
        else if (level === 'savivaldybes' && / sav\.$/.test(name)) out.set(savKey(name), v);
        else if (level === 'apskritys' && / apskritis$/.test(name)) out.set(norm(name), v);
        continue;
      }
      if (level === 'apskritys') {
        if (/^(0[1-9]|10)$/.test(code)) { out.set(norm(name), v); mode = 'apskr'; }
        else if (!hasApskr && (code === 'LT01' || code === 'LT02')) { out.set(code, v); mode = 'reg'; }
      } else if (level === 'savivaldybes' && /^\d\d$/.test(code) && +code > 10) out.set(savKey(name), v);
    }
    return { values: out, lt, unit, regMode: mode === 'reg' };
  }

  window.StatCatalog = function ({ root, base = 'data/stat/', getLevel, onChange }) {
    const st = { cat: null, tab: null, meta: null, dimSel: [], per: null };
    const cache = new Map();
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
      let tab = cache.get(t);
      try {
        if (!tab) { tab = await fetchJsonGz(base + 't/' + t + '.json.gz'); cache.set(t, tab); if (cache.size > 8) cache.delete(cache.keys().next().value); }
      } catch (e) { $('.sc-note').textContent = e.message; return; }
      st.tab = tab; st.meta = meta;
      $('.sc-title').innerHTML = `<b>${esc(meta.title.split(' | ')[0])}</b>${tab.desc ? `<p class="hint">${esc(tab.desc)}</p>` : ''}`;
      st.dimSel = tab.dims.map(d => { const i = d.v.findIndex(v => TOTAL_RE.test(String(v))); return i >= 0 ? i : 0; });
      const dimLabel = n => meta.dims.find(x => x.n === n)?.l || PRETTY(n);
      $('.sc-dims').innerHTML = tab.dims.map((d, k) => `<div class="field"><label>${esc(dimLabel(d.n))}</label><select data-k="${k}">${d.v.map((v, i) => `<option value="${i}"${i === st.dimSel[k] ? ' selected' : ''}>${esc(v ?? '—')}</option>`).join('')}</select></div>`).join('');
      // naujausias laikotarpis viršuje
      const order = tab.per.map((p, i) => [String(p), i]).sort((a, b) => b[0].localeCompare(a[0]));
      $('.sc-per').innerHTML = order.map(([p, i]) => `<option value="${i}">${esc(p)}</option>`).join('');
      st.per = order[0][1];
      // jei naujausiam laikotarpiui šio lygio duomenų nėra – imamas naujausias, kuriam yra
      for (const [, i] of order) { if (extract(tab, getLevel(), st.dimSel, i).values.size) { st.per = i; break; } }
      $('.sc-per').value = String(st.per);
      emit();
    }

    function emit() {
      const tab = st.tab; if (!tab) return;
      const lvl = getLevel();
      const ok = st.meta.lv.some(l => (LV[lvl] || []).includes(l));
      const res = ok ? extract(tab, lvl, st.dimSel, st.per) : { values: new Map() };
      const sub = tab.dims.map((d, k) => d.v[st.dimSel[k]]).filter(v => v != null && !TOTAL_RE.test(String(v))).join(', ');
      $('.sc-note').textContent = !ok ? 'Šis rodiklis neturi duomenų pasirinktam lygiui – pakeisk lygį viršuje.'
        : res.values.size ? `Duomenys ${res.values.size} teritorijų${res.regMode ? ' (tik 2 regionai: Sostinės ir Vidurio ir vakarų Lietuvos)' : ''}.`
        : 'Šiam pasirinkimui duomenų nėra – pakeisk laikotarpį ar skaidinį.';
      onChange({
        id: tab.t, label: st.meta.title.split(' | ')[0], sub, period: tab.per[st.per],
        unit: res.unit || '', lt: res.lt ?? null, values: res.values, regMode: !!res.regMode,
        source: 'Valstybės duomenų agentūra, Lietuvos duomenų portalas (CC BY 4.0)'
      });
    }

    function back() {
      st.tab = null; st.meta = null;
      $('.sc-sel').hidden = true; $('.sc-browse').hidden = false;
      renderList(); onChange(null);
    }

    $('.sc-list').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) select(b.dataset.t); });
    $('.sc-back').onclick = back;
    $('.sc-dims').addEventListener('change', e => { const s = e.target.closest('select[data-k]'); if (s) { st.dimSel[+s.dataset.k] = +s.value; emit(); } });
    $('.sc-per').onchange = () => { st.per = +$('.sc-per').value; emit(); };
    let qt; $('.sc-q').oninput = () => { clearTimeout(qt); qt = setTimeout(renderList, 150); };

    const ready = fetchJsonGz(base + 'catalog.json.gz')
      .then(c => { st.cat = c; renderList(); return c; })
      .catch(e => { $('.sc-list').innerHTML = `<p class="note">Rodiklių katalogas neįkeltas: ${esc(e.message)}</p>`; });

    return {
      ready, back,
      active: () => !!st.tab,
      levelChanged() { if (st.tab) emit(); else renderList(); }
    };
  };
  window.StatCatalog.keys = { norm, savKey, senKey };
})();
