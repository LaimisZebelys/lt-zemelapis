// Inžineriniai tinklai: atviri INSPIRE geoportalo duomenys (georeferencinio pagrindo kadastras, AAA),
// paruošti scripts/tinklai-duomenys.py → data/tinklai/*.json.gz ir piešiami MapLibre sluoksniais.
// Išsamūs vandentiekio, nuotekų, šilumos, ryšių ir skirstomųjų tinklų duomenys nėra atviri (teikiami ne didesnei kaip 10 ha teritorijai).
(function () {
  const V_COLORS = [[330, '#6a1b9a'], [110, '#e53935'], [35, '#fb8c00']];
  const vColor = ['case', ['>=', ['get', 'v'], 300], '#6a1b9a', ['>=', ['get', 'v'], 110], '#e53935', '#fb8c00'];
  const GAS = { dujos: ['Dujotiekiai', '#f2c200', 'Dujotiekis'], nafta: ['Naftotiekiai', '#6d4c41', 'Naftotiekis'], dyzelinas: ['Dyzelino vamzdynai', '#8d6e63', 'Dyzelino vamzdynas'] };
  const ENV = { valymas: ['Nuotekų valymo įrenginiai', '#3f7fd6', 'Nuotekų valymo įrenginiai'], savartynas: ['Sąvartynai', '#8d6e63', 'Sąvartynas'], aikstele: ['Atliekų surinkimo aikštelės', '#9e9d24', 'Atliekų surinkimo aikštelė'], atliekos: ['Atliekų tvarkymo vietos', '#43a047', 'Atliekų tvarkymo vieta'] };
  const LAYERS = [
    { id: 'elektra', label: 'Elektros perdavimo linijos', hint: '35, 110, 330 kV; punktyru – požeminės' },
    { id: 'atramos', label: 'Elektros linijų atramos', hint: 'matomos priartinus (nuo 13 mastelio)' },
    { id: 'dujos', label: 'Dujotiekiai ir naftotiekiai', hint: 'magistraliniai ir skirstomieji vamzdynai' },
    { id: 'aplinka', label: 'Nuotekos ir atliekos', hint: 'valymo įrenginiai, sąvartynai, aikštelės, atliekų tvarkytojai' }
  ];

  window.Networks = function ({ map, root, esc, fmt, showCard, pointRows, beforeLayer }) {
    const loaded = {}, store = {};
    root.innerHTML = `<h2>Inžineriniai tinklai</h2>
      ${LAYERS.map(l => `<label class="row"><input type="checkbox" data-net="${l.id}"> ${l.label} <small>${l.hint}</small></label>`).join('')}
      <label class="row"><input type="checkbox" id="lyr-szns"> <b>Apsaugos zonos (SŽNS)</b> <small>elektros linijų, dujotiekių, kelių, geležinkelių – pagal įstatymą</small></label>
      <details class="src-more"><summary>Kodėl ne visi tinklai?</summary><p class="hint">Rodomi tik atviri duomenys: aukštos įtampos (35–330 kV) linijos ir magistraliniai vamzdynai iš georeferencinio pagrindo kadastro (M 1:10 000) bei aplinkosaugos objektai. Vandentiekio, nuotekų, šilumos, ryšių ir 0,4–10 kV elektros tinklų duomenys viešai neteikiami – juos turi tinklų valdytojai. Šaltinis – <a href="https://www.inspire-geoportal.lt" target="_blank" rel="noopener">INSPIRE geoportalas</a> (NŽT GRPK, Aplinkos apsaugos agentūra).</p></details>`;

    async function gz(url) {
      const r = await fetch(url); if (!r.ok) throw new Error(r.status);
      return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text());
    }
    const before = () => map.getLayer(beforeLayer) ? beforeLayer : undefined;
    const L = o => map.addLayer(o, before());
    async function ensure(id) {
      if (loaded[id]) return loaded[id];
      return loaded[id] = (async () => {
        const data = await gz(`data/tinklai/${id}.json.gz`);
        data.features.forEach((f, i) => f.properties.i = i); store[id] = data;
        map.addSource('net-' + id, { type: 'geojson', data, attribution: 'INSPIRE geoportalas (NŽT GRPK, AAA)' });
        if (id === 'elektra') {
          L({ id: 'net-elektra-casing', type: 'line', source: 'net-elektra', filter: ['==', ['get', 'u'], 0], layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': '#ffffff', 'line-opacity': 0.7, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, ['case', ['>=', ['get', 'v'], 300], 3, ['>=', ['get', 'v'], 110], 2.2, 1.6], 14, ['case', ['>=', ['get', 'v'], 300], 7, ['>=', ['get', 'v'], 110], 5.5, 4]] } });
          L({ id: 'net-elektra', type: 'line', source: 'net-elektra', filter: ['==', ['get', 'u'], 0], layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': vColor, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, ['case', ['>=', ['get', 'v'], 300], 1.8, ['>=', ['get', 'v'], 110], 1.2, 0.8], 14, ['case', ['>=', ['get', 'v'], 300], 4.5, ['>=', ['get', 'v'], 110], 3.5, 2.5]] } });
          L({ id: 'net-elektra-u', type: 'line', source: 'net-elektra', filter: ['==', ['get', 'u'], 1],
            paint: { 'line-color': vColor, 'line-dasharray': [2, 1.5], 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1, 14, 3] } });
        }
        if (id === 'dujos') {
          const c = ['match', ['get', 't'], 'nafta', GAS.nafta[1], 'dyzelinas', GAS.dyzelinas[1], GAS.dujos[1]];
          L({ id: 'net-dujos-casing', type: 'line', source: 'net-dujos', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3a3020', 'line-opacity': 0.55, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 2, 14, 5.5] } });
          L({ id: 'net-dujos', type: 'line', source: 'net-dujos', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1, 14, 3.5] } });
        }
        if (id === 'atramos') {
          L({ id: 'net-atramos', type: 'circle', source: 'net-atramos', minzoom: 13, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 1.6, 17, 4], 'circle-color': '#e53935', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 0.8 } });
        }
        if (id === 'aplinka') {
          const c = ['match', ['get', 't'], ...Object.entries(ENV).flatMap(([k, [, col]]) => [k, col]), '#888'];
          L({ id: 'net-aplinka-fill', type: 'fill', source: 'net-aplinka', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': c, 'fill-opacity': 0.45 } });
          L({ id: 'net-aplinka-line', type: 'line', source: 'net-aplinka', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'line-color': c, 'line-width': 1.2 } });
          L({ id: 'net-aplinka-pt', type: 'circle', source: 'net-aplinka', filter: ['==', ['geometry-type'], 'Point'], minzoom: 8,
            paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 2.5, 14, 6], 'circle-color': c, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1 } });
        }
        return true;
      })().catch(e => { delete loaded[id]; root.querySelector(`[data-net=${id}]`).checked = false; showNote('Nepavyko įkelti duomenų: ' + e.message); });
    }
    const showNote = t => { let n = root.querySelector('.note'); if (!n) { n = document.createElement('p'); n.className = 'note'; root.append(n); } n.textContent = t; };
    const layersOf = id => map.getStyle().layers.filter(l => l.id === 'net-' + id || l.id.startsWith('net-' + id + '-')).map(l => l.id);
    // legenda – langelyje dešinėje viršuje, tik įjungtiems sluoksniams
    const active = new Set();
    function legend() {
      if (!active.size) return LegendDock.remove('net');
      const li = (c, t, cls = '') => `<li><i class="${cls}" style="background:${c}"></i>${t}</li>`;
      let h = '';
      if (active.has('elektra')) h += V_COLORS.map(([v, c]) => li(c, `Elektros linija ${v === 330 ? '330 (300)' : v} kV`, 'ln')).join('') + `<li><i class="ln dash" style="color:#e53935"></i>Požeminė (kabelinė) linija</li>`;
      if (active.has('atramos')) h += li('#e53935', 'Elektros linijos atrama');
      if (active.has('dujos')) h += Object.values(GAS).map(([t, c]) => li(c, t, 'ln')).join('');
      if (active.has('aplinka')) h += Object.values(ENV).map(([t, c]) => li(c, t)).join('');
      LegendDock.set('net', { match: '^net-', title: 'Inžineriniai tinklai', html: `<ul class="geo-sw net-sw">${h}</ul>`,
        about: 'Aukštos įtampos (35–330 kV) linijos, magistraliniai vamzdynai ir aplinkosaugos objektai iš georeferencinio pagrindo kadastro. Smulkesni tinklai (vandentiekis, šiluma, ryšiai, žema įtampa) viešai neteikiami.' });
    }
    async function setOn(id, on) {
      if (on) await ensure(id);
      on ? active.add(id) : active.delete(id); legend();
      layersOf(id).forEach(l => map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none'));
      try { localStorage.setItem('ltz-net-' + id, on ? 1 : 0); } catch {}
    }
    root.addEventListener('change', e => { const id = e.target.dataset.net; if (id) setOn(id, e.target.checked); });

    // ---------- informacija ----------
    const QUERY = ['net-elektra', 'net-elektra-u', 'net-dujos', 'net-atramos', 'net-aplinka-fill', 'net-aplinka-pt'];
    const hitAt = pt => {
      const ls = QUERY.filter(l => map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none');
      if (!ls.length) return null;
      return map.queryRenderedFeatures([[pt.x - 4, pt.y - 4], [pt.x + 4, pt.y + 4]], { layers: ls })[0] || null;
    };
    const lenKm = f => { try { return turf.length(f); } catch { return 0; } };
    function describe(f) {
      const p = f.properties, src = f.source || f.layer.source;
      if (src === 'net-elektra') return { title: `Elektros linija ${p.v} kV`, kind: p.u ? 'Požeminė (kabelinė) linija' : 'Oro linija', rows: [['Įtampa', p.v + ' kV'], ['Tiesimas', p.u ? 'požeminis' : 'antžeminis']] };
      if (src === 'net-dujos') return { title: GAS[p.t][2], kind: 'Vamzdynas', rows: [['Tiesimas', p.u ? 'požeminis' : 'antžeminis']] };
      if (src === 'net-atramos') return { title: 'Elektros linijos atrama', kind: 'Elektros tinklai', rows: [] };
      return { title: p.n || ENV[p.t][2], kind: ENV[p.t][0], rows: p.n ? [['Tipas', ENV[p.t][0]]] : [] };
    }
    return {
      hover(e, tip) {
        const f = hitAt(e.point); if (!f) return false;
        const d = describe(f); map.getCanvas().style.cursor = 'pointer';
        tip.textContent = d.title + (d.kind && !d.title.startsWith(d.kind) ? ' · ' + d.kind.toLowerCase() : '');
        tip.style.transform = `translate(${e.point.x + 14}px, ${e.point.y + 14}px)`; tip.hidden = false;
        return true;
      },
      click(e) {
        const f = hitAt(e.point); if (!f) return false;
        const d = describe(f);
        // linijos ilgis – iš viso objekto (atvaizduotas objektas būna apkirptas plytelės ribomis)
        let extra = '';
        const id = f.layer.source.slice(4), full = store[id]?.features[f.properties.i] || f;
        if (/LineString/.test(full.geometry.type)) { const km = lenKm(full); if (km) extra = `<div class="kv"><span>Atkarpos ilgis</span><b>${fmt(km, km < 10 ? 2 : 1)} km</b></div>`; }
        if (full.geometry.type === 'Polygon') extra = `<div class="kv"><span>Plotas</span><b>${fmt(turf.area(full) / 1e4, 2)} ha</b></div>`;
        showCard(`<p class="eyebrow">Inžineriniai tinklai · ${esc(d.kind)}</p><h3>${esc(d.title)}</h3>
          ${d.rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${extra}
          <details class="more"><summary>Daugiau informacijos</summary>${pointRows(e.lngLat)}</details>
          <p class="src">Šaltinis: INSPIRE geoportalas – ${f.layer.source === 'net-aplinka' && f.properties.t === 'atliekos' ? 'Aplinkos apsaugos agentūra' : 'NŽT georeferencinio pagrindo kadastras (GRPK)'}.</p>`);
        return true;
      },
      init() { LAYERS.forEach(l => { const saved = localStorage.getItem('ltz-net-' + l.id); if (saved === '1') { root.querySelector(`[data-net=${l.id}]`).checked = true; setOn(l.id, true); } }); }
    };
  };
})();
