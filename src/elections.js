// Rinkimai: visi VRK rinkimai nuo 2016 m. apylinkėse, apygardose ir savivaldybėse + partijų reitingų lentelė.
// Duomenys: data/rinkimai/ (rinkimai.json – sąrašas, <id>.json.gz – rezultatai, apylinkes/apygardos.json.gz – ribos, apklausos.json).
// Rezultatų formatas (kiekvienam lygiui): v/d – rinkėjai/dalyvavo (I turas), v2/d2 – II turas, pl – {partija: balsai},
//   c1/c2 – [[kandidato_idx, balsai], ...], won/wonRound – išrinktasis (apygardoje ar savivaldybėje).
(function () {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (v, d = 1) => v == null ? '–' : Number(v).toLocaleString('lt-LT', { maximumFractionDigits: d });

  const PARTIES = {
    'LSDP': ['Lietuvos socialdemokratų partija', '#d7191c'], 'TS-LKD': ['Tėvynės sąjunga-Lietuvos krikščionys demokratai', '#0b8f8a'],
    'NA': ['„Nemuno aušra“', '#1f3a93'], 'DSVL': ['Demokratų sąjunga „Vardan Lietuvos“', '#7b4fb0'], 'LS': ['Liberalų sąjūdis', '#f28e1c'],
    'LVŽS': ['Lietuvos valstiečių ir žaliųjų sąjunga', '#3a9d23'], 'LLRA-KŠS': ['Lietuvos lenkų rinkimų akcija-Krikščioniškų šeimų sąjunga', '#a0522d'],
    'LP': ['Laisvės partija', '#e75ca7'], 'NS': ['Nacionalinis susivienijimas', '#5d4037'], 'LLP': ['Lietuvos liaudies partija', '#8d6e63'],
    'DP': ['Darbo partija', '#00838f'], 'TK': ['Krikščionių sąjunga', '#9e9d24'], 'KS': ['Krikščionių sąjunga', '#9e9d24'],
    'LRP': ['Lietuvos regionų partija', '#26a69a'], 'LSDDP': ['Lietuvos socialdemokratų darbo partija', '#26a69a'], 'LŽP': ['Lietuvos žaliųjų partija', '#66bb6a'],
    'TTS': ['Tautos ir teisingumo sąjunga', '#795548'], 'LT': ['„Laisvė ir teisingumas“', '#90a4ae'], 'CDS': ['Centro dešinės sąjunga', '#90a4ae'],
    'LV': ['Partija „Lietuva visų“', '#78909c'], 'TT': ['Partija Tvarka ir teisingumas', '#f9a825'], 'LLS': ['Lietuvos laisvės sąjunga (liberalai)', '#ffca28'],
    'LCP': ['Lietuvos centro partija', '#8e24aa'], 'RA': ['Rusų aljansas', '#c62828'], 'DK': ['„Drąsos kelias“', '#6d4c41'], 'PLS': ['„Lietuvos sąrašas“', '#455a64'],
    // senesnės (2008–2015) partijos
    'LiCS': ['Liberalų ir centro sąjunga', '#ffb300'], 'LVLS': ['Lietuvos valstiečių liaudininkų sąjunga', '#7cb342'], 'NSSL': ['Naujoji sąjunga (socialliberalai)', '#ab47bc'],
    'TPP': ['Tautos prisikėlimo partija', '#00897b'], 'RP': ['Respublikonų partija', '#6d4c41'], 'KP': ['Krikščionių partija', '#3949ab'], 'KSS': ['Kartų solidarumo sąjunga', '#8d6e63']
  };
  const CAND_COLORS = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6', '#9a6324', '#469990', '#808000', '#000075', '#a9a9a9'];
  const pName = k => PARTIES[k]?.[0] || k;
  const pColor = k => PARTIES[k]?.[1] || '#9e9e9e';
  const LEVELS = { apl: 'Apylinkės', apg: 'Apygardos', sav: 'Savivaldybės' };

  async function gz(url) {
    const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'v=' + (window.APP_V || '')); if (!r.ok) throw new Error(url + ' ' + r.status);   // versija – kad atnaujinti duomenys nebūtų imami iš talpyklos
    const b = new Uint8Array(await r.arrayBuffer());
    if (b[0] === 0x1f && b[1] === 0x8b) return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    return JSON.parse(new TextDecoder().decode(b));
  }

  window.Elections = function ({ map, root, dockEl, pollRoot, base = 'data/rinkimai/', savFeatures, showCard, beforeLayer, onActivate }) {
    const st = { on: false, level: 'apl', mode: 'win', ballot: 'pl', shade: (() => { try { return localStorage.getItem('ltz-el-shade') !== '0'; } catch { return true; } })(), scale: null, ctx: null, res: null, list: [], cache: new Map(), geo: null, hover: null, polls: null };

    // meniu – tik įjungimas ir rinkimų pasirinkimas; rezultatai ir nustatymai – legendų langelyje dešinėje
    root.innerHTML = `
      <label class="row"><input type="checkbox" id="elOn"> Rodyti rinkimų rezultatus</label>
      <div class="field"><label for="elSel">Rinkimai</label><select id="elSel"><option>Įkeliama…</option></select></div>
      <p class="hint">Rezultatai, spalvos ir lygis (apylinkės, apygardos) – legendoje.</p>
      <div class="btnrow"><button type="button" id="pollBtn">Partijų reitingai</button></div>`;
    const dock = dockEl || root;
    if (dockEl) dockEl.innerHTML = `
      <div class="field"><label for="elBallot">Balsavimas</label><select id="elBallot"></select></div>
      <div class="seg el-lv">${Object.entries(LEVELS).map(([k, v]) => `<button type="button" data-lv="${k}" class="${k === st.level ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="field"><label for="elMode">Spalvos</label><select id="elMode"></select></div>
      <label class="row el-shade-row"><input type="checkbox" id="elShade"> Ryškumas pagal pergalės dydį</label>
      <div class="el-scale" hidden><div class="leg-head"><span class="el-scale-t"></span><button type="button" class="cs-btn el-scale-btn" aria-label="Spalvų skalės nustatymai">Spalvos</button></div><div class="cs el-cs"></div></div>
      <div class="el-lt"></div>
      <p class="hint el-note"></p>`;
    const $ = s => root.querySelector(s) || dock.querySelector(s);

    // rinkimų sąrašas
    fetch(base + 'rinkimai.json?v=' + (window.APP_V || '')).then(r => r.json()).then(list => {
      st.list = list.sort((a, b) => b.date.localeCompare(a.date));
      $('#elSel').innerHTML = st.list.map(e => `<option value="${esc(e.id)}">${esc(e.title)}</option>`).join('');
      controls(st.list[0]);
    }).catch(() => { $('#elSel').innerHTML = '<option>Sąrašas neįkeltas</option>'; });

    const meta = () => st.list.find(e => e.id === $('#elSel').value) || st.list[0];
    // vienmandatėse savivaldybių lygis neturi prasmės (Seimo rinkimuose)
    const levelsFor = m => m.levels.filter(l => !(m.type === 'seimas' && st.ballot !== 'pl' && l === 'sav'));
    // balsavimo ir lygių pasirinkimai pagal rinkimų tipą
    function controls(m) {
      if (!m) return;
      $('#elBallot').innerHTML = Object.entries(m.ballots).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
      if (!m.ballots[st.ballot]) st.ballot = Object.keys(m.ballots)[0];
      $('#elBallot').value = st.ballot;
      $('#elBallot').closest('.field').hidden = Object.keys(m.ballots).length < 2;
      const allowed = levelsFor(m);
      dock.querySelectorAll('.el-lv button').forEach(b => { b.disabled = !allowed.includes(b.dataset.lv); });
      if (!allowed.includes(st.level)) st.level = allowed[0];
      dock.querySelectorAll('.el-lv button').forEach(b => b.classList.toggle('on', b.dataset.lv === st.level));
    }

    async function loadGeo() {
      if (st.geo) return;
      const [apl, apg] = await Promise.all([gz(base + 'apylinkes.json.gz'), gz(base + 'apygardos.json.gz')]);
      apl.features.forEach((f, i) => { f.id = i; f.properties._key = f.properties.k; });
      apg.features.forEach((f, i) => { f.id = i; f.properties._key = String(f.properties.apg); });
      const sav = { type: 'FeatureCollection', features: savFeatures().map((f, i) => ({ type: 'Feature', id: i, geometry: f.geometry, properties: { pav: f.properties.name, _key: f.properties.name } })) };
      st.geo = { apl, apg, sav };
      for (const [k, fc] of Object.entries(st.geo)) {
        map.addSource('el-' + k, { type: 'geojson', data: fc, attribution: 'Rinkimų rezultatai: Vyriausioji rinkimų komisija (vrk.lt)' });
        map.addLayer({ id: 'el-' + k + '-fill', type: 'fill', source: 'el-' + k, layout: { visibility: 'none' },
          paint: { 'fill-color': '#999', 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.95, 0.78] } }, beforeLayer);
        map.addLayer({ id: 'el-' + k + '-line', type: 'line', source: 'el-' + k, layout: { visibility: 'none' },
          paint: { 'line-color': '#ffffff', 'line-width': k === 'apl' ? 0.4 : 1, 'line-opacity': 0.8 } }, beforeLayer);
      }
    }
    async function loadResults() {
      const id = $('#elSel').value;
      if (st.res?.id === id) return;
      $('.el-note').textContent = 'Įkeliama…';
      if (!st.cache.has(id)) st.cache.set(id, await gz(base + id + '.json.gz'));
      st.res = st.cache.get(id);
      modeOptions();
      $('.el-note').textContent = st.res.note;
    }

    const recOf = (lvl, key) => st.res?.[lvl]?.[key];
    const cand = i => st.res.cands[i];
    const candColor = i => { const c = cand(i); return c.p && PARTIES[c.p] ? pColor(c.p) : CAND_COLORS[i % CAND_COLORS.length]; };
    const candParty = c => c.pf || (c.p ? pName(c.p) : '');
    const shares = r => { if (!r?.pl) return null; const sum = Object.values(r.pl).reduce((a, b) => a + b, 0); const t = (r.pd >= sum ? r.pd : sum) || 1; /* kaip VRK – nuo dalyvavusių rinkėjų (su negaliojančiais) */ return Object.fromEntries(Object.entries(r.pl).map(([k, v]) => [k, v / t * 100])); };
    // II ture: kur antro turo nebuvo (išrinkta per I turą), rodomas I turo rezultatas
    const roundKey = r => st.ballot === 'c2' && !r.c2?.length ? 'c1' : st.ballot;
    // [spalva, dalis %, pavadinimas]
    function winner(r) {
      if (st.ballot === 'pl') { const sh = shares(r); if (!sh) return [null]; let b = null, m = -1; for (const [p, v] of Object.entries(sh)) if (v > m) { m = v; b = p; } return [pColor(b), m, b]; }
      const key = roundKey(r), c = r[key]; if (!c?.length) return [null];
      const tot = c.reduce((a, x) => a + x[1], 0) || 1;
      const top = r.won != null && key === 'c' + (r.wonRound || 1) ? c.find(x => x[0] === r.won) || c[0] : c[0];
      const cc = cand(top[0]);
      return [candColor(top[0]), top[1] / tot * 100, cc.n + (cc.p ? ` (${cc.p})` : '')];
    }
    const turnout = r => st.ballot === 'c2' ? (r.v2 ? r.d2 / r.v2 * 100 : null) : (r.v ? r.d / r.v * 100 : null);

    function modeOptions() {
      const lt = shares(st.res.lt) || {};
      const winLabel = st.ballot === 'pl' ? 'Laimėjusi partija' : 'Pirmaujantis kandidatas';
      $('#elMode').innerHTML = `<option value="win">${winLabel}</option>` + ((st.ballot === 'c2' ? st.res.lt.v2 : st.res.lt.v) ? '<option value="turnout">Aktyvumas</option>' : '') +
        (st.ballot === 'pl' ? st.res.parties.filter(p => lt[p] >= 1).map(p => `<option value="p:${esc(p)}">${esc(p)} – balsų dalis</option>`).join('') : '');
      if (![...$('#elMode').options].some(o => o.value === st.mode)) st.mode = 'win';
      $('#elMode').value = st.mode;
    }

    // Spalvos: laimėtojas – partijos ar kandidato spalva (ryškiau – didesnė persvara); aktyvumas ir partijos dalis –
    // tolydus gradientas arba klasės (ColorScale), nustatymai įsimenami.
    function paint() {
      for (const k of Object.keys(LEVELS)) for (const t of ['fill', 'line']) map.getLayer(`el-${k}-${t}`) && map.setLayoutProperty(`el-${k}-${t}`, 'visibility', st.on && k === st.level ? 'visible' : 'none');
      st.scale = null; st.ctx = null;
      $('.el-shade-row').hidden = st.mode !== 'win'; $('#elShade').checked = st.shade;
      if (!st.on || !st.res) { $('.el-scale').hidden = true; window.ColorScale?.close(); legend(); return; }
      const fc = st.geo[st.level];
      for (const f of fc.features) {
        const p = f.properties; delete p._c; delete p._v; delete p._b;
        const r = recOf(st.level, p._key); if (!r) continue;
        if (st.mode === 'win') { const [c, v] = winner(r); if (c) { p._b = c; p._v = v; } }
        else if (st.mode === 'turnout') { const t = turnout(r); if (t != null) p._v = t; }
        else { const sh = shares(r); if (sh) p._v = sh[st.mode.slice(2)] ?? 0; }
      }
      const vals = fc.features.map(f => f.properties._v).filter(v => v != null).sort((a, b) => a - b);
      let op = 0.78;
      if (st.mode === 'win') {
        // persvara: šviesesnė partijos spalva ties mažiausia laimėtojo dalimi, sodri – ties didžiausia
        const lo = vals[Math.floor(vals.length * 0.02)] ?? 0, hi = vals[Math.floor(vals.length * 0.98)] ?? 100, cache = new Map();
        for (const f of fc.features) {
          const p = f.properties; if (!p._b) continue;
          if (!st.shade) { p._c = p._b; continue; }
          const t = Math.round(Math.max(0, Math.min(1, (p._v - lo) / ((hi - lo) || 1))) * 20) / 20, k = p._b + t;
          if (!cache.has(k)) cache.set(k, ColorScale.mix(ColorScale.mix(p._b, '#f4f2ee', 0.72), p._b, 0.15 + 0.85 * t));
          p._c = cache.get(k);
        }
        st.winRange = st.shade && vals.length ? [lo, hi] : null;
        $('.el-scale').hidden = !st.winRange;
        if (st.winRange) {
          $('.el-scale-t').textContent = 'Pergalės dydis'; $('.el-scale-btn').hidden = true;
          const g = ColorScale.mix('#9a9a9a', '#f4f2ee', 0.72);
          $('.el-cs').innerHTML = `<div class="cs-bar" style="background:linear-gradient(90deg,${ColorScale.mix(g, '#6b6b6b', 0.15)},#4a4a4a)"></div><div class="ticks"><span>${fmt(lo)} %</span><span>sodriau – tvirčiau laimėta</span><span>${fmt(hi)} %</span></div>`;
        }
        window.ColorScale?.close();
      } else if (vals.length) {
        const party = st.mode.startsWith('p:') ? pColor(st.mode.slice(2)) : null;
        const key = st.mode === 'turnout' ? 'el:turnout' : 'el:party';
        const defaults = () => ColorScale.defaults(vals, 'seq', { pal: party ? 'party' : 'pubu', opacity: 0.78 });
        const stored = ColorScale.store.get(key);
        st.ctx = { key, vals, party, defaults, settings: { ...defaults(), ...(stored || {}), ...(stored ? {} : { tf: 'lin' }) } };
        paintScale(fc);
        op = st.ctx.settings.opacity;
        $('.el-scale').hidden = false; $('.el-scale-btn').hidden = false;
        $('.el-scale-t').textContent = st.mode === 'turnout' ? 'Aktyvumas' : st.mode.slice(2) + ' – balsų dalis';
        ColorScale.retarget(scaleTarget());
      } else { $('.el-scale').hidden = true; window.ColorScale?.close(); }
      map.getSource('el-' + st.level).setData(fc);
      map.setPaintProperty('el-' + st.level + '-fill', 'fill-color', ['coalesce', ['get', '_c'], 'rgba(0,0,0,0)']);
      map.setPaintProperty('el-' + st.level + '-fill', 'fill-opacity', ['case', ['boolean', ['feature-state', 'hover'], false], Math.min(1, op + 0.17), op]);
      legend();
    }
    function paintScale(fc, setData) {
      const c = st.ctx; if (!c) return;
      const sc = st.scale = ColorScale.build(c.vals, c.settings, 'seq', { baseColor: c.party });
      for (const f of fc.features) { const p = f.properties; if (p._v != null) p._c = sc.colorOf(p._v); }
      const nm = p => st.level === 'apl' ? `${p.pav} (${p.sav || p.apg})` : st.level === 'apg' ? `${p.apg}. ${p.pav}` : p.pav;
      ColorScale.legend($('.el-cs'), sc, { fmt: v => fmt(v, 1) + ' %', items: fc.features.filter(f => f.properties._v != null).map(f => ({ v: f.properties._v, name: nm(f.properties) })),
        onBreaks: br => { c.settings = { ...c.settings, method: 'custom', breaks: br, n: br.length + 1 }; ColorScale.store.set(c.key, c.settings); repaintScale(); ColorScale.retarget(scaleTarget()); } });
      if (setData) {
        map.getSource('el-' + st.level).setData(fc);
        const op = c.settings.opacity;
        map.setPaintProperty('el-' + st.level + '-fill', 'fill-opacity', ['case', ['boolean', ['feature-state', 'hover'], false], Math.min(1, op + 0.17), op]);
      }
    }
    const repaintScale = () => paintScale(st.geo[st.level], true);
    function scaleTarget() {
      const c = st.ctx; if (!c) return null;
      return { key: c.key, title: $('.el-scale-t').textContent + ' · ' + (st.res?.title || ''), kind: 'seq', party: c.party, minVal: c.vals[0], settings: c.settings, defaults: c.defaults,
        fmt: v => fmt(v, 1), autoLo: () => c.vals[0], autoHi: () => c.vals[c.vals.length - 1], currentBreaks: () => st.scale?.breaks || [],
        onChange: s => { c.settings = s; repaintScale(); },
        exportPNG: () => ColorScale.exportPNG(map, { title: st.res.title, sub: $('.el-scale-t').textContent + ' · ' + LEVELS[st.level].toLowerCase(), source: 'Šaltinis: Vyriausioji rinkimų komisija', sc: st.scale, fmt: v => fmt(v, 1) + ' %', name: 'rinkimai' })
          .catch(() => alert('Nepavyko išsaugoti paveikslėlio. Pabandyk kitą pagrindą (pvz. „Šviesus“).')) };
    }

    const bars = (rows, mx, attrs = () => '') => `<ul class="el-bars">${rows.map(([lab, v, col, txt]) =>
      `<li ${attrs(lab)}><span>${esc(lab)}</span><i style="width:${(v / mx * 100).toFixed(1)}%;background:${col}"></i><b>${txt}</b></li>`).join('')}</ul>`;
    function legend() {
      const box = $('.el-lt');
      if (!st.res) { box.innerHTML = ''; return; }
      const lt = st.res.lt, type = st.res.type; let html = '';
      const tv = st.ballot === 'c2' ? [lt.d2, lt.v2] : [lt.d, lt.v], tl = tv[1] ? `aktyvumas ${fmt(tv[0] / tv[1] * 100)} %` : '';
      if (st.ballot === 'pl') {
        const sorted = Object.entries(shares(lt)).sort((a, b) => b[1] - a[1]).filter(([, v]) => v >= 1);
        html = `<p class="el-h">Lietuvoje <small>${tl}${lt.pd ? ' · % nuo dalyvavusių, kaip VRK' : ''}</small></p>` + bars(sorted.map(([p, v]) => [p.length > 12 ? p.slice(0, 11) + '…' : p, v, pColor(p), fmt(v, 2) + ' %']), sorted[0][1],
          lab => { const p = sorted.find(([k]) => k.startsWith(lab.replace('…', '')))?.[0] || lab; return `data-p="${esc(p)}" title="${esc(pName(p))} – ${fmt(lt.pl[p], 0)} balsų" class="${st.mode === 'p:' + p ? 'on' : ''}"`; });
      } else if (type === 'prez') {
        const c = lt[st.ballot] || []; const tot = c.reduce((a, x) => a + x[1], 0) || 1;
        html = `<p class="el-h">Lietuvoje <small>${tl}</small></p>` + (c.length ? bars(c.map(([i, v]) => [cand(i).n, v / tot * 100, candColor(i), fmt(v / tot * 100, 2) + ' %']), c[0][1] / tot * 100) : '');
      } else {
        // laimėtos vietos pagal partiją (Seimo vienmandatės / merai)
        const lvl = type === 'seimas' ? 'apg' : 'sav'; const seats = {};
        for (const r of Object.values(st.res[lvl])) if (r.won != null) { const p = cand(r.won).p || 'Kiti'; seats[p] = (seats[p] || 0) + 1; }
        const sorted = Object.entries(seats).sort((a, b) => b[1] - a[1]);
        const total = sorted.reduce((a, x) => a + x[1], 0);
        html = `<p class="el-h">${type === 'seimas' ? 'Laimėtos vienmandatės' : 'Išrinkti merai'} <small>iš ${total}</small></p>` +
          (sorted.length ? bars(sorted.map(([p, v]) => [p.length > 12 ? p.slice(0, 11) + '…' : p, v, pColor(p), String(v)]), sorted[0][1]) : '<p class="hint">Duomenų nėra.</p>');
      }
      box.innerHTML = html;
    }

    // ---------- kortelė ----------
    function card(lvl, f) {
      const p = f.properties, r = recOf(lvl, p._key), res = st.res;
      const title = lvl === 'apl' ? `${p.pav} (Nr. ${p.nr})` : lvl === 'apg' ? `${p.apg}. ${p.pav}` : p.pav;
      const eyebrow = lvl === 'apl' ? `Rinkimų apylinkė · ${p.apg} apygarda · ${p.sav}` : lvl === 'apg' ? 'Vienmandatė rinkimų apygarda' : 'Savivaldybė';
      if (!r) return showCard(`<p class="eyebrow">${esc(eyebrow)}</p><h3>${esc(title)}</h3><p class="hint">${esc(res.title)}: šioje teritorijoje rezultatų nėra.</p>`);
      const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><b>${v}</b></div>`;
      let body = '';
      if (r.v) body += kv('Rinkėjų', fmt(r.v, 0)) + kv(r.v2 ? 'Dalyvavo (I turas)' : 'Dalyvavo', `${fmt(r.d, 0)} (${fmt(r.d / r.v * 100)} %)`);
      else if (r.v2) body += kv('Rinkėjų', fmt(r.v2, 0));
      if (r.v2) body += kv('Dalyvavo (II turas)', `${fmt(r.d2, 0)} (${fmt(r.d2 / r.v2 * 100)} %)`);
      const sh = shares(r);
      if (sh) {
        const rows = Object.entries(sh).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); const mx = rows[0][1];
        body += `<p class="el-h">${esc(res.ballots.pl)}</p><ul class="el-bars card">${rows.map(([k, v]) => `<li title="${esc(pName(k))} – ${fmt(r.pl[k], 0)} balsų"><span>${esc(k.length > 12 ? k.slice(0, 11) + '…' : k)}</span><i style="width:${(v / mx * 100).toFixed(1)}%;background:${pColor(k)}"></i><b>${fmt(v, 2)} %</b></li>`).join('')}</ul>`;
      }
      for (const k of ['c1', 'c2']) {
        if (!r[k]?.length || !res.ballots[k]) continue;
        const tot = r[k].reduce((a, x) => a + x[1], 0) || 1;
        body += `<p class="el-h">${esc(res.ballots[k])}</p><ol class="el-cands">${r[k].map(([ci, v]) => { const c = cand(ci); const won = r.won === ci && r.wonRound === +k[1];
          return `<li class="${won ? 'won' : ''}"><i style="background:${candColor(ci)}"></i><span><b>${esc(c.n)}</b>${won ? ' ✓ išrinktas' : ''}<small>${esc(candParty(c))}</small></span><em>${fmt(v / tot * 100)} %<small>${fmt(v, 0)}</small></em></li>`; }).join('')}</ol>`;
      }
      if (lvl === 'apl' && p.bust) body += `<details class="more"><summary>Daugiau informacijos</summary>${kv('Būstinė (2024)', esc(p.bust))}</details>`;
      showCard(`<p class="eyebrow">${esc(eyebrow)}</p><h3>${esc(title)}</h3><p class="hint">${esc(res.title)}</p>${body}
        <p class="src">Šaltinis: ${esc(res.source)}. ${esc(res.note)}</p>`);
    }

    // ---------- reitingai ----------
    async function polls(on) {
      pollRoot.hidden = !on; $('#pollBtn').classList.toggle('on', on);
      if (!on || st.polls) return;
      try { st.polls = await (await fetch(base + 'apklausos.json')).json(); } catch (e) { pollRoot.innerHTML = '<p class="note">Reitingai neįkelti.</p>'; return; }
      const P = st.polls.polls;
      const keys = [...new Set(P.flatMap(p => Object.keys(p.v)))].sort((a, b) => Math.max(...P.map(p => p.v[b] || 0)) - Math.max(...P.map(p => p.v[a] || 0)));
      pollRoot.innerHTML = `<header><b>Partijų reitingai</b><button class="iconbtn" aria-label="Uždaryti">×</button></header>
        <table class="polls"><thead><tr><th>Partija</th>${P.map(p => `<th><a href="${esc(p.src)}" target="_blank" rel="noopener">${esc(p.firm)}</a><small>${esc(p.field)}</small></th>`).join('')}</tr></thead>
        <tbody>${keys.map(k => `<tr><td title="${esc(pName(k))}"><i style="background:${pColor(k)}"></i>${esc(k)}</td>${P.map(p => `<td>${p.v[k] != null ? fmt(p.v[k]) : '–'}</td>`).join('')}</tr>`).join('')}
        <tr class="muted"><td>Nežino</td>${P.map(p => `<td>${p.undecided != null ? fmt(p.undecided) : '–'}</td>`).join('')}</tr></tbody></table>
        <p class="src">${esc(st.polls.note)} Užsakovai: ${P.map(p => esc(p.firm + ' – ' + p.for)).join('; ')}. Paklaida ±3,1 proc. punkto. Patikrinta ${esc(st.polls.checked)}.</p>`;
      pollRoot.querySelector('.iconbtn').onclick = () => polls(false);
    }

    // ---------- valdymas ----------
    async function refresh() {
      if (!st.on) { paint(); return; }
      try { await loadGeo(); await loadResults(); } catch (e) { $('.el-note').textContent = 'Nepavyko įkelti: ' + e.message; return; }
      paint();
    }
    async function setOn(on) {
      st.on = on; $('#elOn').checked = on; if (dockEl) dockEl.hidden = !on;
      if (on) onActivate?.();
      await refresh();
    }
    const ensureOn = () => st.on ? refresh() : setOn(true);
    $('#elOn').onchange = e => setOn(e.target.checked);
    $('#elSel').onchange = () => { controls(meta()); ensureOn(); };
    $('#elBallot').onchange = e => { st.ballot = e.target.value; controls(meta()); if (st.res) modeOptions(); ensureOn(); };
    $('.el-lv').addEventListener('click', e => {
      const b = e.target.closest('button[data-lv]'); if (!b || b.disabled) return; e.stopPropagation();
      st.level = b.dataset.lv; dock.querySelectorAll('.el-lv button').forEach(x => x.classList.toggle('on', x === b));
      ensureOn();
    });
    $('#elMode').onchange = e => { st.mode = e.target.value; ensureOn(); };
    $('#elShade').onchange = e => { st.shade = e.target.checked; try { localStorage.setItem('ltz-el-shade', st.shade ? '1' : '0'); } catch {} paint(); };
    $('.el-scale-btn').onclick = e => { e.stopPropagation(); if (ColorScale.isOpen()) ColorScale.close(); else if (st.ctx) ColorScale.open(scaleTarget()); };
    $('.el-lt').addEventListener('click', e => {
      const li = e.target.closest('li[data-p]'); if (!li) return; e.stopPropagation();
      st.mode = st.mode === 'p:' + li.dataset.p ? 'win' : 'p:' + li.dataset.p; $('#elMode').value = st.mode;
      ensureOn();
    });
    $('#pollBtn').onclick = e => { e.stopPropagation(); polls(pollRoot.hidden); };

    const layer = () => `el-${st.level}-fill`;
    return {
      title: () => meta()?.title || 'Rinkimai',
      active: () => st.on,
      off: () => { if (st.on) setOn(false); },
      hover(e, tip) {
        if (!st.on || !st.geo) return false;
        const hit = map.queryRenderedFeatures(e.point, { layers: [layer()] })[0];
        if (st.hover && (!hit || hit.id !== st.hover.id || st.hover.source !== 'el-' + st.level)) { map.setFeatureState(st.hover, { hover: false }); st.hover = null; }
        if (!hit) { tip.hidden = true; map.getCanvas().style.cursor = ''; return true; }
        st.hover = { source: 'el-' + st.level, id: hit.id }; map.setFeatureState(st.hover, { hover: true });
        map.getCanvas().style.cursor = 'pointer';
        const p = hit.properties, r = recOf(st.level, p._key);
        const name = st.level === 'apl' ? `${p.pav} (${p.apg} apyg.)` : st.level === 'apg' ? `${p.apg}. ${p.pav}` : p.pav;
        let val = '';
        if (r) {
          if (st.mode === 'win') { const [c, v, lab] = winner(r); if (c) val = ` · ${lab} ${fmt(v)} %`; }
          else if (st.mode === 'turnout') { const t = turnout(r); if (t != null) val = ` · aktyvumas ${fmt(t)} %`; }
          else val = ` · ${st.mode.slice(2)} ${fmt(shares(r)?.[st.mode.slice(2)] ?? 0)} %`;
        } else val = ' · nėra duomenų';
        tip.textContent = name + val; tip.style.transform = `translate(${e.point.x + 14}px, ${e.point.y + 14}px)`; tip.hidden = false;
        return true;
      },
      click(e) {
        if (!st.on || !st.geo) return false;
        const hit = map.queryRenderedFeatures(e.point, { layers: [layer()] })[0];
        if (!hit) return false;
        card(st.level, st.geo[st.level].features[hit.id]);
        return true;
      }
    };
  };
})();
