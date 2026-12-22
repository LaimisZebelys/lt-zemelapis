// Keliai pagal kategoriją iš OpenStreetMap: spalva pagal kategoriją, linijos storis – tikras kelio plotis metrais
// (OSM „width“, jei nėra – juostų skaičius × 3,2 m arba įprastas plotis pagal kategoriją), numeriai (A1, 141) ir pavadinimai.
// Duomenys imami matomai vietai nuo 13 mastelio per Overpass (keli serveriai, imamas greičiausias), langeliai saugomi atmintyje.
(function () {
  const MINZOOM = 13, DX = 0.04, DY = 0.02, MAX_CELLS = 20;
  const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  // kategorija: [pavadinimas, spalva, įprastas plotis m, grupė legendai]
  const CAT = {
    motorway: ['Automagistralė', '#d9480f', 14, 'Magistraliniai'], trunk: ['Magistralinis kelias', '#e8590c', 11, 'Magistraliniai'],
    primary: ['Krašto kelias', '#f08c00', 9, 'Krašto'], secondary: ['Rajoninis kelias', '#f59f00', 7.5, 'Rajoniniai'],
    tertiary: ['Vietinis (jungiamasis) kelias', '#fcc419', 6.5, 'Vietiniai'], unclassified: ['Vietinis kelias', '#ffe066', 5.5, 'Vietiniai'],
    residential: ['Gatvė', '#ffffff', 5.5, 'Gatvės'], living_street: ['Gyvenamoji zona', '#e9ecef', 5, 'Gatvės'], road: ['Kelias', '#ffffff', 5, 'Gatvės'],
    service: ['Privažiavimas, kiemas', '#dee2e6', 3.5, 'Privažiavimai'], track: ['Lauko, miško kelias', '#a68a64', 3, 'Lauko keliai'],
    pedestrian: ['Pėsčiųjų gatvė', '#f3d9e6', 5, 'Pėstiesiems'], footway: ['Pėsčiųjų takas', '#e64980', 2, 'Pėstiesiems'], path: ['Takas', '#c2255c', 1.5, 'Pėstiesiems'],
    cycleway: ['Dviračių takas', '#1c7ed6', 2.5, 'Dviračiams'], steps: ['Laiptai', '#e64980', 2, 'Pėstiesiems'], bridleway: ['Takas', '#c2255c', 2, 'Pėstiesiems']
  };
  for (const k of ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']) CAT[k + '_link'] = [CAT[k][0] + ' (jungtis)', CAT[k][1], 5, CAT[k][3]];
  const SURF = { asphalt: 'asfaltas', concrete: 'betonas', paving_stones: 'trinkelės', sett: 'akmenų grindinys', cobblestone: 'akmenų grindinys', gravel: 'žvyras', fine_gravel: 'smulkus žvyras',
    compacted: 'sutankintas gruntas', unpaved: 'be dangos', ground: 'gruntas', dirt: 'gruntas', sand: 'smėlis', grass: 'žolė', paved: 'su danga', wood: 'mediena' };

  function toFeature(el) {
    const t = el.tags || {}, c = CAT[t.highway]; if (!c || !el.geometry || el.geometry.length < 2 || t.area === 'yes') return null;
    let w = parseFloat(String(t.width || '').replace(',', '.')), est = 0;
    if (!(w > 0)) { w = t.lanes ? Math.max(3, +t.lanes * 3.2) : c[2]; est = 1; }
    return { type: 'Feature', id: 'w' + el.id, geometry: { type: 'LineString', coordinates: el.geometry.map(p => [p.lon, p.lat]) },
      properties: { hw: t.highway, col: c[1], w, est, ref: t.ref || '', name: t.name || '', lanes: t.lanes || '', surf: t.surface || '', speed: t.maxspeed || '', bridge: t.bridge ? 1 : 0, tunnel: t.tunnel ? 1 : 0, oneway: t.oneway === 'yes' ? 1 : 0, osm: el.id, minor: /^(footway|path|cycleway|steps|bridleway|track|service)$/.test(t.highway) ? 1 : 0 } };
  }
  async function overpass(q) {
    const ctls = SERVERS.map(() => new AbortController()), t = setTimeout(() => ctls.forEach(c => c.abort()), 60000);
    try {
      return await Promise.any(SERVERS.map((u, i) => fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctls[i].signal })
        .then(async r => { if (!r.ok) throw new Error(r.status); const j = await r.json(); if (!Array.isArray(j.elements)) throw new Error('blogas atsakymas'); ctls.forEach((c, k) => k !== i && c.abort()); return j; })));
    } catch { throw new Error('OpenStreetMap serveriai užimti – pabandykite po minutės'); } finally { clearTimeout(t); }
  }

  window.OsmRoads = function ({ map, checkbox, note, esc, fmt, showCard, beforeLayer }) {
    const cells = new Map(), feats = new Map(); let on = false, busy = false;
    const before = () => map.getLayer(beforeLayer) ? beforeLayer : undefined;
    // pločio pikseliais formulė: px/m = 2^z / 89 790 (ties 55° platuma)
    const wpx = (k = 1) => ['interpolate', ['exponential', 2], ['zoom'], 13, ['max', 1, ['*', ['get', 'w'], 0.0912 * k]], 20, ['max', 1.5, ['*', ['get', 'w'], 11.68 * k]]];
    function ensure() {
      if (map.getSource('osmr')) return;
      map.addSource('osmr', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, attribution: '© OpenStreetMap bendraautoriai (ODbL)' });
      const L = o => map.addLayer({ source: 'osmr', ...o }, before());
      L({ id: 'osmr-case', type: 'line', filter: ['==', ['get', 'minor'], 0], layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 'w'] },
        paint: { 'line-color': ['case', ['==', ['get', 'bridge'], 1], '#343a40', '#868e96'], 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 13, ['+', 1.2, ['*', ['get', 'w'], 0.0912]], 20, ['+', 2.5, ['*', ['get', 'w'], 11.68]]], 'line-opacity': ['case', ['==', ['get', 'tunnel'], 1], 0.35, 0.9] } });
      L({ id: 'osmr-line', type: 'line', layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 'w'] },
        paint: { 'line-color': ['get', 'col'], 'line-width': wpx(), 'line-opacity': ['case', ['==', ['get', 'tunnel'], 1], 0.45, 1] } });
      L({ id: 'osmr-minor', type: 'line', filter: ['in', ['get', 'hw'], ['literal', ['footway', 'path', 'steps', 'bridleway', 'track', 'cycleway']]],
        paint: { 'line-color': '#ffffff', 'line-width': 0.8, 'line-dasharray': [2, 2], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 15, 0, 16, 0.8] } });
      map.addLayer({ id: 'osmr-ref', type: 'symbol', source: 'osmr', filter: ['!=', ['get', 'ref'], ''], minzoom: 13,
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 400, 'text-field': ['get', 'ref'], 'text-font': ['Noto Sans Medium'], 'text-size': 11, 'text-rotation-alignment': 'viewport', 'text-padding': 6 },
        paint: { 'text-color': '#ffffff', 'text-halo-color': ['get', 'col'], 'text-halo-width': 3 } });
      map.addLayer({ id: 'osmr-name', type: 'symbol', source: 'osmr', filter: ['all', ['!=', ['get', 'name'], ''], ['==', ['get', 'minor'], 0]], minzoom: 15,
        layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 10.5, 18, 13], 'text-max-angle': 35, 'symbol-spacing': 300 },
        paint: { 'text-color': '#212529', 'text-halo-color': 'rgba(255,255,255,.9)', 'text-halo-width': 1.5 } });
    }
    const vis = v => ['osmr-case', 'osmr-line', 'osmr-minor', 'osmr-ref', 'osmr-name'].forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none'));
    const render = () => map.getSource('osmr')?.setData({ type: 'FeatureCollection', features: [...feats.values()] });
    async function refresh() {
      if (!on) return;
      if (map.getZoom() < MINZOOM) { note(`Priartink (nuo ${MINZOOM} mastelio), kad būtų įkelti keliai.`); return; }
      if (busy) return; busy = true;
      try {
        const b = map.getBounds(), need = [];
        for (let i = Math.floor(b.getWest() / DX); i <= Math.floor(b.getEast() / DX); i++)
          for (let j = Math.floor(b.getSouth() / DY); j <= Math.floor(b.getNorth() / DY); j++) if (!cells.has(i + '_' + j)) need.push([i, j]);
        if (need.length > MAX_CELLS) { note('Plotas per didelis – priartink.'); return; }
        for (let n = 0; n < need.length; n++) {
          const [i, j] = need[n], k = i + '_' + j;
          note(`Įkeliami keliai iš OpenStreetMap… ${n + 1} / ${need.length}`);
          let data = null; try { data = JSON.parse(sessionStorage.getItem('osmr:' + k) || 'null'); } catch {}
          if (!data) {
            const s = (j * DY).toFixed(3), w = (i * DX).toFixed(3), nn = ((j + 1) * DY).toFixed(3), e = ((i + 1) * DX).toFixed(3);
            try { data = await overpass(`[out:json][timeout:50];way["highway"](${s},${w},${nn},${e});out geom qt;`); } catch (err) { note(err.message); return; }
            try { sessionStorage.setItem('osmr:' + k, JSON.stringify({ elements: data.elements.map(x => ({ id: x.id, tags: x.tags, geometry: x.geometry })) })); } catch {}
          }
          for (const el of data.elements || []) { const f = toFeature(el); if (f) feats.set(f.id, f); }
          cells.set(k, 1); render();
        }
        note(`Kelių atkarpų: ${fmt(feats.size)}. Linijos storis – kelio plotis (OSM; kur nepažymėtas – įprastas pagal kategoriją).`);
      } finally { busy = false; }
    }
    function legend() {
      if (!on) return LegendDock.remove('osmr');
      const seen = new Map(); for (const [, c] of Object.entries(CAT)) if (!seen.has(c[3])) seen.set(c[3], c[1]);
      LegendDock.set('osmr', { match: '^osmr', title: 'Keliai pagal kategoriją', html: `<ul class="geo-sw net-sw">${[...seen].map(([t, c]) => `<li><i class="ln" style="background:${c};${c === '#ffffff' ? 'outline:1px solid #868e96' : ''}"></i>${t}</li>`).join('')}</ul>`,
        about: 'Kategorijos, numeriai ir pločiai – iš OpenStreetMap (pažymėjo savanoriai). Linijos storis atitinka kelio plotį metrais: kur plotis nepažymėtas – įvertintas pagal juostų skaičių arba kategoriją. Tikras važiuojamosios dalies kontūras – sluoksnis „Kelių ir gatvių danga“.' });
    }
    let t; map.on('moveend', () => { clearTimeout(t); t = setTimeout(refresh, 400); });
    checkbox.addEventListener('change', () => { on = checkbox.checked; if (on) ensure(); vis(on); legend(); if (on) refresh(); else note(''); });
    return {
      click(e) {
        if (!on || !map.getLayer('osmr-line')) return false;
        const f = map.queryRenderedFeatures([[e.point.x - 4, e.point.y - 4], [e.point.x + 4, e.point.y + 4]], { layers: ['osmr-line'] })[0]; if (!f) return false;
        const p = f.properties, c = CAT[p.hw] || ['Kelias'], row = (k, v) => v ? `<div class="kv"><span>${k}</span><b>${v}</b></div>` : '';
        showCard(`<p class="eyebrow">${esc(c[0])}</p><h3>${esc(p.name || p.ref || c[0])}</h3>
          ${row('Kelio numeris', esc(p.ref))}${row('Plotis', `${fmt(p.w, 1)} m${p.est ? ' <small>(įvertis)</small>' : ''}`)}${row('Eismo juostos', esc(p.lanes))}
          ${row('Danga', esc(SURF[p.surf] || p.surf))}${row('Greitis', p.speed ? esc(p.speed) + ' km/h' : '')}${p.oneway ? row('Eismas', 'vienpusis') : ''}${p.bridge ? row('Statinys', 'tiltas, viadukas') : ''}${p.tunnel ? row('Statinys', 'tunelis') : ''}
          <p class="src"><a href="https://www.openstreetmap.org/way/${p.osm}" target="_blank" rel="noopener">OpenStreetMap ↗</a> · © OpenStreetMap bendraautoriai (ODbL)</p>`);
        return true;
      }
    };
  };
})();
