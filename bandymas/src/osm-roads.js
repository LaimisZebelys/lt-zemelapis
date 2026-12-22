// Keliai pagal kategoriją iš OpenStreetMap per OpenFreeMap vektorines plyteles (OpenMapTiles schema): visa Lietuva iš karto,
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
  let st = { off: [], names: true, refs: true };
  try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };

  window.OsmRoads = function ({ map, checkbox, note, esc, fmt, showCard, beforeLayer }) {
    let on = false;
    const before = () => map.getLayer(beforeLayer) ? beforeLayer : undefined;
    const widthM = ['case', ['==', ['get', 'ramp'], 1], 5, ...GROUPS.flatMap(g => [g[4], g[3]]), 3];
    const color = ['case', ...GROUPS.flatMap(g => [g[4], g[2]]), '#adb5bd'];
    // pločio pikseliais formulė: px/m = 2^z / 89 790 (ties 55° platuma)
    const wpx = (add = 0) => ['interpolate', ['exponential', 2], ['zoom'], 12, ['+', add * 0.6, ['max', 0.6, ['*', widthM, 0.0456]]], 20, ['+', add * 2, ['*', widthM, 11.68]]];
    const ROADS = ['!', ['in', ['get', 'class'], ['literal', ['rail', 'transit', 'ferry', 'raceway', 'bus_guideway', 'aerialway', 'busway']]]];
    const IDS = ['osmr-case', 'osmr-line', 'osmr-ref', 'osmr-name'];
    function filt() {
      const offs = GROUPS.filter(g => st.off.includes(g[0])).map(g => ['!', g[4]]);
      return ['all', ROADS, ['!=', ['get', 'brunnel'], 'tunnel'], ...offs];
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
    const apply = () => { for (const id of ['osmr-case', 'osmr-line']) if (map.getLayer(id)) map.setFilter(id, filt()); vis(on); legend(); save(); };
    function legend() {
      if (!on) return LegendDock.remove('osmr');
      const ck = (attr, c) => `<input type="checkbox" ${attr} ${c ? 'checked' : ''}>`;
      LegendDock.set('osmr', { match: '^osmr', title: 'Keliai pagal kategoriją',
        html: `<ul class="geo-sw net-sw osmr-leg">${GROUPS.map(g => `<li><label>${ck(`data-osmr-cat="${g[0]}"`, !st.off.includes(g[0]))}<i class="ln" style="background:${g[2]};${g[2] === '#ffffff' ? 'outline:1px solid #868e96' : ''}"></i>${g[1]}</label></li>`).join('')}</ul>
          <div class="osmr-opts"><label>${ck('data-osmr-opt="names"', st.names)} Pavadinimai</label><label>${ck('data-osmr-opt="refs"', st.refs)} Kelių numeriai</label>
          <button type="button" class="linkbtn" data-osmr-all>${st.off.length ? 'Rodyti visas' : 'Tik pagrindiniai keliai'}</button></div>`,
        about: 'Visi keliai, gatvės, privažiavimai ir takai iš OpenStreetMap (pažymėjo savanoriai), per OpenFreeMap plyteles. Linijos storis – įprastas tos kategorijos kelio plotis metrais, ne išmatuotas. Tikras važiuojamosios dalies kontūras – sluoksnis „Kelių ir gatvių danga“. Kategorijas įjunk ar išjunk varnelėmis.' });
    }
    document.addEventListener('change', e => {
      const c = e.target.dataset?.osmrCat, o = e.target.dataset?.osmrOpt;
      if (c) { st.off = e.target.checked ? st.off.filter(x => x !== c) : [...new Set([...st.off, c])]; apply(); }
      if (o) { st[o] = e.target.checked; apply(); }
    });
    document.addEventListener('click', e => {
      if (!e.target.closest?.('[data-osmr-all]')) return;
      st.off = st.off.length ? [] : ['gat', 'pri', 'lau', 'pes', 'dvi']; apply();
    });
    checkbox.addEventListener('change', () => { on = checkbox.checked; if (on) ensure(); vis(on); legend(); note(''); });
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
