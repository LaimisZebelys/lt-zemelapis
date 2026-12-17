// Rinkimai: rezultatai apylinkėse, apygardose ir savivaldybėse + partijų reitingų lentelė.
// Duomenys: data/rinkimai/ (apylinkes.json.gz, apygardos.json.gz, <rinkimai>.json.gz, apklausos.json).
(function () {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (v, d = 1) => v == null ? '–' : Number(v).toLocaleString('lt-LT', { maximumFractionDigits: d });

  // partijos: trumpinys → pavadinimas ir spalva
  const PARTIES = {
    'LSDP': ['Lietuvos socialdemokratų partija', '#d7191c'],
    'TS-LKD': ['Tėvynės sąjunga-Lietuvos krikščionys demokratai', '#0b8f8a'],
    'NA': ['„Nemuno aušra“', '#1f3a93'],
    'DSVL': ['Demokratų sąjunga „Vardan Lietuvos“', '#7b4fb0'],
    'LS': ['Liberalų sąjūdis', '#f28e1c'],
    'LVŽS': ['Lietuvos valstiečių ir žaliųjų sąjunga', '#3a9d23'],
    'LLRA-KŠS': ['Lietuvos lenkų rinkimų akcija-Krikščioniškų šeimų sąjunga', '#a0522d'],
    'LP': ['Laisvės partija', '#e75ca7'],
    'NS': ['Nacionalinis susivienijimas', '#5d4037'],
    'LLP': ['Lietuvos liaudies partija', '#8d6e63'],
    'DP': ['Darbo partija', '#00838f'],
    'TK': ['Krikščionių sąjunga', '#9e9d24'],
    'KS': ['Krikščionių sąjunga', '#9e9d24'],
    'LRP': ['Lietuvos regionų partija', '#26a69a'],
    'LŽP': ['Lietuvos žaliųjų partija', '#66bb6a'],
    'TTS': ['Tautos ir teisingumo sąjunga', '#795548'],
    'LT': ['„Laisvė ir teisingumas“', '#90a4ae'],
    'CDS': ['Centro dešinės sąjunga', '#90a4ae'],
    'LV': ['Partija „Lietuva visų“', '#78909c']
  };
  const pName = k => PARTIES[k]?.[0] || k;
  const pColor = k => PARTIES[k]?.[1] || '#9e9e9e';
  const LEVELS = { apl: 'Apylinkės', apg: 'Apygardos', sav: 'Savivaldybės' };
  const TURNOUT_RAMP = ['#f1eef6', '#bdc9e1', '#74a9cf', '#2b8cbe', '#045a8d'];

  async function gz(url) {
    const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
    const b = new Uint8Array(await r.arrayBuffer());
    if (b[0] === 0x1f && b[1] === 0x8b) return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    return JSON.parse(new TextDecoder().decode(b));
  }

  window.Elections = function ({ map, root, pollRoot, base = 'data/rinkimai/', savFeatures, showCard, beforeLayer, onActivate }) {
    const st = { on: false, level: 'apl', mode: 'win', ballot: 'pl', res: null, geo: {}, hover: null, polls: null };
    const BALLOTS = { pl: 'Partijų sąrašai', c1: 'Vienmandatės – I turas', c2: 'Vienmandatės – II turas' };
    const ELECTIONS = [{ id: '2024-seimas', label: '2024 m. Seimo rinkimai' }];

    root.innerHTML = `
      <label class="row"><input type="checkbox" id="elOn"> Rodyti rinkimų rezultatus</label>
      <div class="field"><label for="elSel">Rinkimai</label><select id="elSel">${ELECTIONS.map(e => `<option value="${e.id}">${esc(e.label)}</option>`).join('')}</select></div>
      <div class="field"><label for="elBallot">Balsavimas</label><select id="elBallot">${Object.entries(BALLOTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <div class="seg el-lv">${Object.entries(LEVELS).map(([k, v]) => `<button type="button" data-lv="${k}" class="${k === st.level ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="field"><label for="elMode">Spalvos</label><select id="elMode"><option value="win">Laimėjusi partija</option><option value="turnout">Aktyvumas</option></select></div>
      <div class="el-lt"></div>
      <p class="hint el-note"></p>
      <div class="btnrow"><button type="button" id="pollBtn">Partijų reitingai</button></div>`;
    const $ = s => root.querySelector(s);

    async function load() {
      if (st.res) return;
      $('.el-note').textContent = 'Įkeliama…';
      const [apl, apg, res] = await Promise.all([gz(base + 'apylinkes.json.gz'), gz(base + 'apygardos.json.gz'), gz(base + $('#elSel').value + '.json.gz')]);
      apl.features.forEach((f, i) => { f.id = i; f.properties._key = f.properties.k; });
      apg.features.forEach((f, i) => { f.id = i; f.properties._key = String(f.properties.apg); });
      const sav = { type: 'FeatureCollection', features: savFeatures().map((f, i) => ({ type: 'Feature', id: i, geometry: f.geometry, properties: { pav: f.properties.name, _key: f.properties.name } })) };
      st.geo = { apl, apg, sav }; st.res = res;
      for (const [k, fc] of Object.entries(st.geo)) {
        map.addSource('el-' + k, { type: 'geojson', data: fc });
        map.addLayer({ id: 'el-' + k + '-fill', type: 'fill', source: 'el-' + k, layout: { visibility: 'none' },
          paint: { 'fill-color': '#999', 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.95, 0.78] } }, beforeLayer);
        map.addLayer({ id: 'el-' + k + '-line', type: 'line', source: 'el-' + k, layout: { visibility: 'none' },
          paint: { 'line-color': '#ffffff', 'line-width': k === 'apl' ? 0.4 : 1, 'line-opacity': 0.8 } }, beforeLayer);
      }
      modeOptions();
      $('.el-note').textContent = res.note;
    }

    function modeOptions() {
      const lt = shares(st.res.lt);
      $('#elMode').innerHTML = `<option value="win">${st.ballot === 'pl' ? 'Laimėjusi partija' : 'Pirmaujantis kandidatas (jo partija)'}</option><option value="turnout">Aktyvumas</option>` +
        (st.ballot === 'pl' ? st.res.parties.filter(p => lt[p] >= 1).map(p => `<option value="p:${p}">${esc(p)} – balsų dalis</option>`).join('') : '');
      if (![...$('#elMode').options].some(o => o.value === st.mode)) st.mode = 'win';
      $('#elMode').value = st.mode;
    }
    const recOf = (lvl, key) => st.res?.[lvl]?.[key];
    const cand = i => st.res.cands[i];
    // partijų sąrašų balsų dalys (% nuo galiojančių už sąrašus)
    const shares = r => { if (!r?.pl) return null; const t = Object.values(r.pl).reduce((a, b) => a + b, 0) || 1; return Object.fromEntries(Object.entries(r.pl).map(([k, v]) => [k, v / t * 100])); };
    // [partija (spalvai), dalis %, žymė]
    function winner(r) {
      if (st.ballot === 'pl') { const sh = shares(r); if (!sh) return [null]; let b = null, m = -1; for (const [p, v] of Object.entries(sh)) if (v > m) { m = v; b = p; } return [b, m, b]; }
      // II ture: kur antro turo nebuvo (išrinkta per I turą), rodomas I turo rezultatas
      const key = st.ballot === 'c2' && !r.c2?.length ? 'c1' : st.ballot;
      const c = r[key]; if (!c?.length) return [null];
      const tot = c.reduce((a, x) => a + x[1], 0) || 1, top = st.level === 'apg' && r.won != null && key === 'c' + (r.wonRound || 1) ? c.find(x => x[0] === r.won) || c[0] : c[0];
      return [cand(top[0]).p, top[1] / tot * 100, cand(top[0]).n];
    }
    const turnout = r => st.ballot === 'c2' && r.v2 ? r.d2 / r.v2 * 100 : (r.v ? r.d / r.v * 100 : null);

    function paint() {
      for (const k of Object.keys(LEVELS)) for (const t of ['fill', 'line']) map.getLayer(`el-${k}-${t}`) && map.setLayoutProperty(`el-${k}-${t}`, 'visibility', st.on && k === st.level ? 'visible' : 'none');
      if (!st.on || !st.res) { legend(); return; }
      const fc = st.geo[st.level];
      for (const f of fc.features) {
        const r = recOf(st.level, f.properties._key); const p = f.properties;
        delete p._c; delete p._v;
        if (!r) continue;
        if (st.mode === 'win') { const [w, v] = winner(r); if (w) { p._c = pColor(w); p._v = v; } }
        else if (st.mode === 'turnout') { const t = turnout(r); if (t != null) p._v = t; }
        else { const sh = shares(r); if (sh) p._v = sh[st.mode.slice(2)] ?? 0; }
      }
      map.getSource('el-' + st.level).setData(fc);
      let color;
      if (st.mode === 'win') color = ['coalesce', ['get', '_c'], 'rgba(0,0,0,0)'];
      else {
        const vals = fc.features.map(f => f.properties._v).filter(v => v != null).sort((a, b) => a - b);
        const q = x => vals[Math.min(vals.length - 1, Math.floor(x * vals.length))];
        const ths = [...new Set([.2, .4, .6, .8].map(q))];
        const ramp = st.mode === 'turnout' ? TURNOUT_RAMP : rampFor(pColor(st.mode.slice(2)));
        st.classes = { ths, ramp, min: vals[0], max: vals[vals.length - 1] };
        color = ['case', ['==', ['typeof', ['get', '_v']], 'number'], ['step', ['get', '_v'], ramp[0], ...ths.flatMap((t, i) => [t, ramp[i + 1]])], 'rgba(0,0,0,0)'];
      }
      map.setPaintProperty('el-' + st.level + '-fill', 'fill-color', color);
      legend();
    }
    // šviesi → partijos spalva
    function rampFor(hex) {
      const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
      return [0.12, 0.3, 0.5, 0.72, 1].map(t => '#' + c.map(v => Math.round(245 + (v - 245) * t).toString(16).padStart(2, '0')).join(''));
    }

    function legend() {
      const box = $('.el-lt');
      if (!st.res) { box.innerHTML = ''; return; }
      const lt = st.res.lt; let html;
      if (st.ballot === 'pl') {
        const sorted = Object.entries(shares(lt)).sort((a, b) => b[1] - a[1]); const mx = sorted[0][1];
        html = `<p class="el-h">Lietuvoje <small>aktyvumas ${fmt(lt.d / lt.v * 100)} % · ${fmt(lt.g, 0)} galiojančių biul.</small></p><ul class="el-bars">` +
          sorted.filter(([, v]) => v >= 1).map(([p, v]) => `<li data-p="${esc(p)}" title="${esc(pName(p))} – ${fmt(lt.pl[p], 0)} balsų" class="${st.mode === 'p:' + p ? 'on' : ''}"><span>${esc(p)}</span><i style="width:${(v / mx * 100).toFixed(1)}%;background:${pColor(p)}"></i><b>${fmt(v, 2)} %</b></li>`).join('') + '</ul>';
      } else {
        // vienmandatėse laimėtos vietos pagal partiją
        const seats = {}; for (const r of Object.values(st.res.apg)) if (r.won != null) { const p = cand(r.won).p; seats[p] = (seats[p] || 0) + 1; }
        const sorted = Object.entries(seats).sort((a, b) => b[1] - a[1]); const mx = sorted[0][1];
        html = `<p class="el-h">Laimėtos vienmandatės <small>iš 71</small></p><ul class="el-bars">` +
          sorted.map(([p, v]) => `<li title="${esc(pName(p))}"><span>${esc(p)}</span><i style="width:${(v / mx * 100).toFixed(1)}%;background:${pColor(p)}"></i><b>${v}</b></li>`).join('') + '</ul>';
      }
      if (st.on && st.mode !== 'win' && st.classes) {
        const { ths, ramp, min, max } = st.classes; const edges = [min, ...ths, max];
        html += `<ul class="classes">${ramp.slice(0, ths.length + 1).map((c, i) => `<li><i style="background:${c}"></i><span>${fmt(edges[i])} – ${fmt(edges[i + 1])} %</span></li>`).reverse().join('')}</ul>`;
      }
      box.innerHTML = html;
    }

    // ---------- kortelė ----------
    function card(lvl, f) {
      const p = f.properties, r = recOf(lvl, p._key);
      const title = lvl === 'apl' ? `${p.pav} (Nr. ${p.nr})` : lvl === 'apg' ? `${p.apg}. ${p.pav}` : p.pav;
      const eyebrow = lvl === 'apl' ? `Rinkimų apylinkė · ${p.apg} apygarda · ${p.sav}` : lvl === 'apg' ? 'Vienmandatė rinkimų apygarda' : 'Savivaldybė';
      if (!r) return showCard(`<p class="eyebrow">${esc(eyebrow)}</p><h3>${esc(title)}</h3><p class="hint">Rezultatų nėra.</p>`);
      const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><b>${v}</b></div>`;
      let body = kv('Rinkėjų', fmt(r.v, 0)) + kv('Dalyvavo (I turas)', `${fmt(r.d, 0)} (${fmt(r.d / r.v * 100)} %)`);
      if (r.d2 != null) body += kv('Dalyvavo (II turas)', `${fmt(r.d2, 0)} (${fmt(r.d2 / r.v2 * 100)} %)`);
      const sh = shares(r);
      if (sh) {
        const rows = Object.entries(sh).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); const mx = rows[0][1];
        body += `<p class="el-h">Partijų sąrašai</p><ul class="el-bars card">${rows.map(([k, v]) => `<li title="${esc(pName(k))} – ${fmt(r.pl[k], 0)} balsų"><span>${esc(k)}</span><i style="width:${(v / mx * 100).toFixed(1)}%;background:${pColor(k)}"></i><b>${fmt(v, 2)} %</b></li>`).join('')}</ul>`;
      }
      for (const [k, lab] of [['c1', 'Vienmandatė – I turas'], ['c2', 'Vienmandatė – II turas']]) {
        if (!r[k]?.length) continue;
        const tot = r[k].reduce((a, x) => a + x[1], 0) || 1;
        body += `<p class="el-h">${lab}</p><ol class="el-cands">${r[k].map(([ci, v]) => { const c = cand(ci); const won = lvl === 'apg' && r.won === ci && r.wonRound === +k[1];
          return `<li class="${won ? 'won' : ''}"><i style="background:${pColor(c.p)}"></i><span><b>${esc(c.n)}</b>${won ? ' ✓ išrinktas' : ''}<small>${esc(c.pf)}</small></span><em>${fmt(v / tot * 100)} %<small>${fmt(v, 0)}</small></em></li>`; }).join('')}</ol>`;
      }
      if (lvl === 'apl' && p.bust) body += `<details class="more"><summary>Daugiau informacijos</summary>${kv('Būstinė', esc(p.bust))}</details>`;
      showCard(`<p class="eyebrow">${esc(eyebrow)}</p><h3>${esc(title)}</h3><p class="hint">${esc(st.res.title)}</p>${body}
        <p class="src">Šaltinis: ${esc(st.res.source)}. ${esc(st.res.note)}</p>`);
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
    async function setOn(on) {
      st.on = on; $('#elOn').checked = on;
      if (on) { try { await load(); } catch (e) { $('.el-note').textContent = 'Nepavyko įkelti: ' + e.message; st.on = false; $('#elOn').checked = false; return; } onActivate?.(); }
      paint();
    }
    $('#elOn').onchange = e => setOn(e.target.checked);
    root.querySelector('.el-lv').addEventListener('click', e => {
      const b = e.target.closest('button[data-lv]'); if (!b) return; e.stopPropagation();
      st.level = b.dataset.lv; root.querySelectorAll('.el-lv button').forEach(x => x.classList.toggle('on', x === b));
      if (!st.on) setOn(true); else paint();
    });
    $('#elBallot').onchange = e => {
      st.ballot = e.target.value;
      // vienmandatėse savivaldybių lygis neturi prasmės – rodomos apygardos
      root.querySelector('.el-lv button[data-lv="sav"]').disabled = st.ballot !== 'pl';
      if (st.ballot !== 'pl' && st.level === 'sav') { st.level = 'apg'; root.querySelectorAll('.el-lv button').forEach(x => x.classList.toggle('on', x.dataset.lv === 'apg')); }
      if (st.res) modeOptions();
      if (!st.on) setOn(true); else paint();
    };
    $('#elMode').onchange = e => { st.mode = e.target.value; if (!st.on) setOn(true); else paint(); };
    $('.el-lt').addEventListener('click', e => {
      const li = e.target.closest('li[data-p]'); if (!li) return; e.stopPropagation();
      st.mode = st.mode === 'p:' + li.dataset.p ? 'win' : 'p:' + li.dataset.p; $('#elMode').value = st.mode;
      if (!st.on) setOn(true); else paint();
    });
    $('#pollBtn').onclick = e => { e.stopPropagation(); polls(pollRoot.hidden); };

    const layer = () => `el-${st.level}-fill`;
    return {
      active: () => st.on,
      off: () => { if (st.on) setOn(false); },
      hover(e, tip) {
        if (!st.on) return false;
        const hit = map.queryRenderedFeatures(e.point, { layers: [layer()] })[0];
        if (st.hover && (!hit || hit.id !== st.hover.id)) { map.setFeatureState(st.hover, { hover: false }); st.hover = null; }
        if (!hit) { tip.hidden = true; map.getCanvas().style.cursor = ''; return true; }
        st.hover = { source: 'el-' + st.level, id: hit.id }; map.setFeatureState(st.hover, { hover: true });
        map.getCanvas().style.cursor = 'pointer';
        const p = hit.properties, r = recOf(st.level, p._key);
        const name = st.level === 'apl' ? `${p.pav} (${p.apg} apyg.)` : st.level === 'apg' ? `${p.apg}. ${p.pav}` : p.pav;
        let val = '';
        if (r) {
          if (st.mode === 'win') { const [w, v, lab] = winner(r); if (w) val = ` · ${lab !== w ? lab + ' (' + w + ')' : w} ${fmt(v)} %`; }
          else if (st.mode === 'turnout') { const t = turnout(r); if (t != null) val = ` · aktyvumas ${fmt(t)} %`; }
          else val = ` · ${st.mode.slice(2)} ${fmt(shares(r)?.[st.mode.slice(2)] ?? 0)} %`;
        }
        tip.textContent = name + val; tip.style.transform = `translate(${e.point.x + 14}px, ${e.point.y + 14}px)`; tip.hidden = false;
        return true;
      },
      click(e) {
        if (!st.on) return false;
        const hit = map.queryRenderedFeatures(e.point, { layers: [layer()] })[0];
        if (!hit) return false;
        card(st.level, st.geo[st.level].features[hit.id]);
        return true;
      }
    };
  };
})();
