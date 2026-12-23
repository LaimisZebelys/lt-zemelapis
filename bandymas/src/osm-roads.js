// Keliai ir gatvės – vienas sluoksnis: linijos arba tikras plotis, pasirinktinai spalvos pagal kategoriją. Ašys iš OpenStreetMap per OpenFreeMap vektorines plyteles (OpenMapTiles schema): visa Lietuva iš karto,
// visi keliai, gatvės, privažiavimai, takai. Linijos storis – įprastas kelio plotis metrais pagal kategoriją.
// Kategorijas, pavadinimus ir numerius galima įjungti / išjungti legendoje.
(function () {
  const SRC = 'https://tiles.openfreemap.org/planet';
  // grupė: [pavadinimas, spalva, įprastas plotis m, filtras]
  const isPath = sub => ['all', ['==', ['get', 'class'], 'path'], ['in', ['coalesce', ['get', 'subclass'], 'path'], ['literal', sub]]];
  const GROUPS = [
    ['mag', 'Magistraliniai', '#e8590c', 12, ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]]],
    ['kra', 'Krašto', '#f08c00', 9, ['==', ['get', 'class'], 'primary']],
    ['raj', 'Rajoniniai', '#f59f00', 7.5, ['==', ['get', 'class'], 'secondary']],
    ['vie', 'Vietiniai', '#fcc419', 6.5, ['==', ['get', 'class'], 'tertiary']],
    ['gat', 'Gatvės', '#ffffff', 5.5, ['==', ['get', 'class'], 'minor']],
    ['pri', 'Privažiavimai, kiemai', '#ced4da', 3.5, ['==', ['get', 'class'], 'service']],
    ['lau', 'Lauko, miško keliai', '#a68a64', 3, ['==', ['get', 'class'], 'track']],
    ['pes', 'Pėsčiųjų takai, laiptai', '#f06595', 2, isPath(['footway', 'path', 'steps', 'pedestrian', 'bridleway', 'corridor', 'platform'])],
    ['dvi', 'Dviračių takai', '#339af0', 2.5, isPath(['cycleway'])]
  ];
  const NAMES = { motorway: 'Automagistralė', trunk: 'Magistralinis kelias', primary: 'Krašto kelias', secondary: 'Rajoninis kelias', tertiary: 'Vietinis (jungiamasis) kelias',
    minor: 'Gatvė, vietinis kelias', service: 'Privažiavimas, kiemas', track: 'Lauko, miško kelias', path: 'Takas' };
  const SUB = { footway: 'Pėsčiųjų takas', cycleway: 'Dviračių takas', steps: 'Laiptai', pedestrian: 'Pėsčiųjų gatvė', bridleway: 'Takas', path: 'Takas',
    parking_aisle: 'Stovėjimo aikštelės pravaža', driveway: 'Įvažiavimas', alley: 'Skersgatvis', drive_through: 'Pravažiavimas' };
  const KEY = 'ltz-osmr';
  let st = { off: [], names: true, refs: true, mode: 'lin', cat: false, wlbl: false, col: 'auto' };
  try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };

  window.OsmRoads = function ({ map, checkbox, danga, note, esc, fmt, showCard, beforeLayer }) {
    let on = false;
    const before = () => map.getLayer(beforeLayer) ? beforeLayer : undefined;
    const widthM = ['case', ['==', ['get', 'ramp'], 1], 5, ...GROUPS.flatMap(g => [g[4], g[3]]), 3];
    const color = ['case', ...GROUPS.flatMap(g => [g[4], g[2]]), '#adb5bd'];
    // pločio pikseliais formulė: px/m = 2^z / 44 895 (MapLibre: 512 px pasaulis z0) (ties 55° platuma)
    const wpx = (add = 0) => ['interpolate', ['exponential', 2], ['zoom'], 12, ['+', add * 0.6, ['max', 0.6, ['*', widthM, 0.0912]]], 20, ['+', add * 2, ['*', widthM, 23.36]]];
    // linijų vaizdui – storis pagal svarbą (px), ne metrais
    const PXB = { mag: 4, kra: 3.6, raj: 3.1, vie: 2.6, gat: 2.1, pri: 1.3, lau: 1.3, pes: 1, dvi: 1.2 };
    const baseW = ['case', ...GROUPS.flatMap(g => [g[4], PXB[g[0]]]), 1];
    const lpx = (add = 0) => ['interpolate', ['linear'], ['zoom'], 12, ['+', add * 0.6, ['*', baseW, 0.45]], 17, ['+', add, ['*', baseW, 1.9]], 20, ['+', add, ['*', baseW, 3]]];
    const THIN = ['pri', 'lau', 'pes', 'dvi'];  // plotis matosi tik dangos plotuose – šie rodomi linijomis visada
    const COLS = { auto: ['Automatinė', null], geltona: ['Geltona', '#ffd43b'], balta: ['Balta', '#ffffff'], oranzine: ['Oranžinė', '#ff922b'], tamsi: ['Asfalto tamsi', '#3f3f46'], pilka: ['Pilka', '#9f978a'] };
    const dark = () => /^(sat|dark)$/.test(window.currentBase?.() || '');
    const uni = () => COLS[st.col]?.[1] || (dark() ? '#ffd60a' : '#6a4c93');
    const ROADS = ['!', ['in', ['get', 'class'], ['literal', ['rail', 'transit', 'ferry', 'raceway', 'bus_guideway', 'aerialway', 'busway']]]];
    const IDS = ['osmr-case', 'osmr-line', 'osmr-ref', 'osmr-name'];
    function filt() {
      const offs = GROUPS.filter(g => st.off.includes(g[0]) || (st.mode === 'plt' && !st.cat && !THIN.includes(g[0]))).map(g => ['!', g[4]]);
      return ['all', ROADS, ['!=', ['get', 'brunnel'], 'tunnel'], ...offs];
    }
    // dangos (tikro pločio) sluoksnis kuriamas app.js – čia tik įjungiamas ir nuspalvinamas
    function kd() {
      const want = on && st.mode === 'plt';
      if (danga.checked !== want) { danga.checked = want; danga.dispatchEvent(new Event('change', { bubbles: true })); }
      if (want && map.getLayer('kd-fill') && map.getLayer('osmr-case')) for (const id of ['kd-fill', 'kd-line']) try { map.moveLayer(id, 'osmr-case'); } catch {}
      if (!want || !map.getLayer('kd-fill')) { map.getLayer('kd-label') && map.setLayoutProperty('kd-label', 'visibility', 'none'); return; }
      const c = st.cat ? null : COLS[st.col]?.[1] || (dark() ? '#ffd43b' : '#857d71');
      map.setPaintProperty('kd-fill', 'fill-color', c || '#adb5bd');
      map.setPaintProperty('kd-fill', 'fill-opacity', st.cat ? 0 : 0.85);
      map.setPaintProperty('kd-line', 'line-color', st.cat ? 'rgba(33,37,41,.7)' : '#3d3a35');
      map.setPaintProperty('kd-line', 'line-width', st.cat ? ['interpolate', ['linear'], ['zoom'], 13, 0.4, 18, 1.2] : 0.5);
      map.setPaintProperty('kd-line', 'line-opacity', st.cat ? 1 : ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15, 0.6]);
      map.setLayoutProperty('kd-label', 'visibility', st.wlbl ? 'visible' : 'none');
    }
    function paint() {
      if (!map.getLayer('osmr-line')) return;
      const metric = st.mode === 'plt' && st.cat, thinOnly = st.mode === 'plt' && !st.cat;
      map.setPaintProperty('osmr-line', 'line-color', st.cat ? color : uni());
      map.setPaintProperty('osmr-line', 'line-width', metric ? wpx() : thinOnly ? lpx() : lpx());
      map.setPaintProperty('osmr-case', 'line-width', metric ? wpx(1.6) : lpx(1.6));
      map.setPaintProperty('osmr-case', 'line-color', ['case', ['==', ['get', 'brunnel'], 'bridge'], '#212529', dark() || st.cat ? 'rgba(33,37,41,.55)' : 'rgba(255,255,255,.6)']);
    }
    function ensure() {
      if (map.getSource('osmr')) return;
      map.addSource('osmr', { type: 'vector', url: SRC, attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> © OpenStreetMap bendraautoriai' });
      const L = o => map.addLayer({ source: 'osmr', 'source-layer': 'transportation', minzoom: 12, ...o }, before());
      L({ id: 'osmr-case', type: 'line', filter: filt(), layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': widthM },
        paint: { 'line-color': ['case', ['==', ['get', 'brunnel'], 'bridge'], '#212529', 'rgba(33,37,41,.55)'], 'line-width': wpx(1.6) } });
      L({ id: 'osmr-line', type: 'line', filter: filt(), layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': widthM },
        paint: { 'line-color': color, 'line-width': wpx() } });
      map.addLayer({ id: 'osmr-ref', type: 'symbol', source: 'osmr', 'source-layer': 'transportation_name', minzoom: 12, filter: ['has', 'ref'],
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 400, 'text-field': ['get', 'ref'], 'text-font': ['Noto Sans Medium'], 'text-size': 11, 'text-rotation-alignment': 'viewport', 'text-padding': 6, visibility: st.refs ? 'visible' : 'none' },
        paint: { 'text-color': '#ffffff', 'text-halo-color': '#c2410c', 'text-halo-width': 3 } });
      map.addLayer({ id: 'osmr-name', type: 'symbol', source: 'osmr', 'source-layer': 'transportation_name', minzoom: 14, filter: ['all', ['has', 'name'], ['!', ['in', ['get', 'class'], ['literal', ['rail', 'transit']]]]],
        layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name:lt'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10.5, 18, 13], 'text-max-angle': 35, 'symbol-spacing': 300, visibility: st.names ? 'visible' : 'none' },
        paint: { 'text-color': '#212529', 'text-halo-color': 'rgba(255,255,255,.92)', 'text-halo-width': 1.6 } });
    }
    const vis = v => IDS.forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility',
      v && !(id === 'osmr-name' && !st.names) && !(id === 'osmr-ref' && !st.refs) ? 'visible' : 'none'));
    const apply = () => { if (on) ensure(); for (const id of ['osmr-case', 'osmr-line']) if (map.getLayer(id)) map.setFilter(id, filt()); paint(); vis(on); kd(); legend(); save(); };
    window.ltRoadsTheme = () => on && (paint(), kd());
    function legend() {
      if (!on) return LegendDock.remove('osmr');
      const ck = (attr, c) => `<input type="checkbox" ${attr} ${c ? 'checked' : ''}>`;
      const seg = (v, t) => `<button type="button" class="seg ${st.mode === v ? 'on' : ''}" data-osmr-mode="${v}">${t}</button>`;
      LegendDock.set('osmr', { match: '^(osmr|kd)-', title: 'Keliai ir gatvės',
        html: `<div class="osmr-segs">${seg('lin', 'Linijos')}${seg('plt', 'Tikras plotis')}</div>
          <div class="osmr-opts"><label>${ck('data-osmr-opt="cat"', st.cat)} Spalvos pagal kategoriją</label>
          ${st.cat ? '' : `<label>Spalva <select data-osmr-col>${Object.entries(COLS).map(([k, v]) => `<option value="${k}" ${k === st.col ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label>`}</div>
          <div class="osmr-opts"><label>${ck('data-osmr-opt="names"', st.names)} Pavadinimai</label><label>${ck('data-osmr-opt="refs"', st.refs)} Kelių numeriai</label>
          ${st.mode === 'plt' ? `<label>${ck('data-osmr-opt="wlbl"', st.wlbl)} Pločio užrašai</label>` : ''}</div>
          <details class="osmr-cats" ${st.cat || st.off.length ? 'open' : ''}><summary>Kategorijos${st.off.length ? ` <small>(išjungta ${st.off.length})</small>` : ''}</summary>
          <ul class="geo-sw net-sw osmr-leg">${GROUPS.map(g => `<li><label>${ck(`data-osmr-cat="${g[0]}"`, !st.off.includes(g[0]))}<i class="ln" style="background:${st.cat ? g[2] : uni()};${(st.cat ? g[2] : uni()) === '#ffffff' ? 'outline:1px solid #868e96' : ''}"></i>${g[1]}</label></li>`).join('')}</ul>
          <button type="button" class="linkbtn" data-osmr-all>${st.off.length ? 'Rodyti visas' : 'Tik pagrindiniai keliai'}</button></details>`,
        about: '<b>Linijos</b> – kelių ašys, storis pagal svarbą. <b>Tikras plotis</b> – važiuojamosios dalies plotai iš GRPK (SSVA, CC BY 4.0); su kategorijų spalvomis kelias rodomas įprastu tos kategorijos pločiu, o tikras kraštas – plona linija. Takai, privažiavimai ir lauko keliai visada rodomi linijomis. Ašys, kategorijos ir pavadinimai – OpenStreetMap (OpenFreeMap plytelės).' });
    }
    document.addEventListener('change', e => {
      const c = e.target.dataset?.osmrCat, o = e.target.dataset?.osmrOpt;
      if (e.target.matches?.('[data-osmr-col]')) { st.col = e.target.value; apply(); }
      if (c) { st.off = e.target.checked ? st.off.filter(x => x !== c) : [...new Set([...st.off, c])]; apply(); }
      if (o) { st[o] = e.target.checked; apply(); }
    });
    document.addEventListener('click', e => {
      const m = e.target.closest?.('[data-osmr-mode]'); if (m) { st.mode = m.dataset.osmrMode; apply(); return; }
      if (!e.target.closest?.('[data-osmr-all]')) return;
      st.off = st.off.length ? [] : ['gat', 'pri', 'lau', 'pes', 'dvi']; apply();
    });
    checkbox.addEventListener('change', () => { on = checkbox.checked; apply(); note(''); });
    return {
      click(e) {
        if (!on || !map.getLayer('osmr-line')) return false;
        const box = [[e.point.x - 4, e.point.y - 4], [e.point.x + 4, e.point.y + 4]];
        const f = map.queryRenderedFeatures(box, { layers: ['osmr-line'] })[0]; if (!f) return false;
        const p = f.properties, pt = [e.lngLat.lng, e.lngLat.lat];
        const dist = gm => { try { const ls = gm.type === 'LineString' ? [gm.coordinates] : gm.type === 'MultiLineString' ? gm.coordinates : []; return Math.min(...ls.map(c => turf.pointToLineDistance(pt, turf.lineString(c), { units: 'meters' }))); } catch { return 1e9; } };
        let nm = null, best = 25;
        for (const n of map.querySourceFeatures('osmr', { sourceLayer: 'transportation_name', filter: ['==', ['get', 'class'], p.class] })) { const d = dist(n.geometry); if (d < best) { best = d; nm = n; } }
        const np = nm?.properties || {}, g = GROUPS.find(g => evalGroup(g, p));
        const row = (k, v) => v ? `<div class="kv"><span>${k}</span><b>${v}</b></div>` : '';
        const kind = SUB[p.subclass] || SUB[p.service] || NAMES[p.class] || 'Kelias';
        showCard(`<p class="eyebrow">${esc(kind)}</p><h3>${esc(np['name:lt'] || np.name || np.ref || kind)}</h3>
          ${row('Kategorija', g ? esc(g[1]) : '')}${row('Kelio numeris', esc(np.ref || ''))}${row('Įprastas plotis', g ? `≈ ${fmt(p.ramp == 1 ? 5 : g[3], 1)} m <small>(pagal kategoriją)</small>` : '')}
          ${row('Danga', p.surface === 'paved' ? 'su danga' : p.surface === 'unpaved' ? 'be dangos' : '')}${p.oneway == 1 ? row('Eismas', 'vienpusis') : ''}${p.brunnel === 'bridge' ? row('Statinys', 'tiltas, viadukas') : ''}${p.ramp == 1 ? row('Tipas', 'jungtis (nuovaža)') : ''}
          <p class="src">© OpenStreetMap bendraautoriai (ODbL) · <a href="https://www.openstreetmap.org/#map=18/${e.lngLat.lat.toFixed(5)}/${e.lngLat.lng.toFixed(5)}" target="_blank" rel="noopener">OpenStreetMap ↗</a></p>`);
        return true;
      }
    };
  };
  function evalGroup(g, p) {
    const cls = p.class, sub = p.subclass || 'path';
    switch (g[0]) {
      case 'mag': return cls === 'motorway' || cls === 'trunk';
      case 'kra': return cls === 'primary'; case 'raj': return cls === 'secondary'; case 'vie': return cls === 'tertiary';
      case 'gat': return cls === 'minor'; case 'pri': return cls === 'service'; case 'lau': return cls === 'track';
      case 'pes': return cls === 'path' && sub !== 'cycleway'; case 'dvi': return cls === 'path' && sub === 'cycleway';
    }
    return false;
  }
})();
