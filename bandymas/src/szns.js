// Specialiųjų žemės naudojimo sąlygų (SŽNS) apsaugos zonos – apskaičiuotos pagal įstatymo dydžius
// (LR specialiųjų žemės naudojimo sąlygų įstatymas Nr. XIII-2166: 18 str. keliai, 21 str. geležinkeliai,
// 24 str. elektros tinklai, 27 str. magistraliniai dujotiekiai ir naftotiekiai).
// Žemėlapyje – „režimas“ meniu Inžineriniai tinklai; ataskaitai – plotai sklype ir likusi vieta statyboms.
// Zonos apytikslės: linijų padėtis – GRPK M 1:10 000 ir OpenStreetMap; oficialiai įregistruotos SŽNS – NTR / Regia.
(function () {
  // elektra: [įtampa iki, oro linijos zona nuo kraštinio laido, tipinis atstumas ašis–kraštinis laidas]
  const EL = [[1, 2, 0.5], [10, 10, 1], [35, 15, 1.5], [110, 20, 3], [220, 25, 5], [400, 30, 7], [750, 40, 10]];
  const elZone = (v, u) => { if (u) return v >= 110 ? 2 : 1; const r = EL.find(x => v <= x[0]) || EL[EL.length - 1]; return r[1] + r[2]; };
  // keliai: zona nuo kelio briaunos + pusė tipinio važiuojamosios dalies pločio
  const ROAD = { motorway: [70, 7, 'magistralinis kelias'], trunk: [70, 6, 'magistralinis kelias'], primary: [50, 4.5, 'krašto kelias'], secondary: [20, 3.5, 'rajoninis kelias'] };
  const RAIL = 20;      // miestuose 20 m nuo kraštinio kelio ašies (kaimo vietovėse – 45 m)
  const GAS = 25;       // magistraliniai dujotiekiai ir naftotiekiai – 25 m nuo ašies
  const KINDS = {
    el: { label: 'Elektros linijų apsaugos zona', color: '#e53935', law: '24 str.', rule: 'Draudžiama statyti pastatus, sandėliuoti, sodinti aukštus medžius be tinklų valdytojo sutikimo.' },
    gas: { label: 'Magistralinio dujotiekio / naftotiekio apsaugos zona', color: '#f2a900', law: '27–28 str.', rule: 'Draudžiama statyti, sodinti medžius 6 m nuo ašies, tiesti kitus tinklus 3 m nuo vamzdžio be valdytojo sutikimo.' },
    road: { label: 'Kelio apsaugos zona', color: '#7950f2', law: '18–19 str.', rule: 'Statyba – tik suderinus su kelio valdytoju; ribojami įvažiavimai ir reklama.' },
    rail: { label: 'Geležinkelio apsaugos zona', color: '#495057', law: '21 str.', rule: 'Statyba – tik suderinus su geležinkelio valdytoju (miestuose 20 m, kaimo vietovėse 45 m nuo ašies).' }
  };

  async function gz(url) {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status);
    return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text());
  }
  let netCache = null;
  const nets = () => netCache ||= Promise.all([gz('data/tinklai/elektra.json.gz'), gz('data/tinklai/dujos.json.gz')]).catch(e => { netCache = null; throw e; });

  window.Szns = function ({ map, checkbox, esc, fmt, showCard, beforeLayer }) {
    let on = false;
    const before = () => map.getLayer(beforeLayer) ? beforeLayer : undefined;
    async function ensure() {
      if (map.getSource('szns-el')) return;
      const [el, gas] = await nets();
      el.features.forEach(f => f.properties.z = elZone(f.properties.v, f.properties.u));
      map.addSource('szns-el', { type: 'geojson', data: el, attribution: 'Tinklai: INSPIRE geoportalas (NŽT GRPK, AAA)' });
      map.addSource('szns-gas', { type: 'geojson', data: gas, attribution: 'Tinklai: INSPIRE geoportalas (NŽT GRPK, AAA)' });
      if (!map.getSource('szns-osm')) map.addSource('szns-osm', { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap bendraautoriai' });
      const band = (id, src, color, zoneExpr, extra = {}) => map.addLayer({ id, type: 'line', source: src, minzoom: 11, ...extra, layout: { 'line-cap': 'butt', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-opacity': 0.28, 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 11, ['*', 2, zoneExpr, 2048 / 44895], 20, ['*', 2, zoneExpr, 1048576 / 44895]] } }, before());
      const roadZone = ['match', ['get', 'class'], ['motorway', 'trunk'], ['+', 70, ['case', ['==', ['get', 'class'], 'motorway'], 7, 6]], 'primary', 54.5, 'secondary', 23.5, 0];
      band('szns-road', 'szns-osm', KINDS.road.color, roadZone, { 'source-layer': 'transportation', filter: ['all', ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]], ['!=', ['get', 'ramp'], 1]] });
      band('szns-rail', 'szns-osm', KINDS.rail.color, RAIL, { 'source-layer': 'transportation', filter: ['all', ['==', ['get', 'class'], 'rail'], ['!=', ['get', 'brunnel'], 'tunnel']] });
      band('szns-gas', 'szns-gas', KINDS.gas.color, GAS);
      band('szns-el', 'szns-el', KINDS.el.color, ['get', 'z']);
      // ašys virš juostų, kad būtų aišku, nuo ko matuojama
      map.addLayer({ id: 'szns-axis', type: 'line', source: 'szns-el', minzoom: 11, paint: { 'line-color': KINDS.el.color, 'line-width': 1.2, 'line-dasharray': [3, 2] } }, before());
      map.addLayer({ id: 'szns-axis-gas', type: 'line', source: 'szns-gas', minzoom: 11, paint: { 'line-color': KINDS.gas.color, 'line-width': 1.2, 'line-dasharray': [3, 2] } }, before());
    }
    const IDS = ['szns-road', 'szns-rail', 'szns-gas', 'szns-el', 'szns-axis', 'szns-axis-gas'];
    const vis = v => IDS.forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none'));
    function legend() {
      if (!on) return LegendDock.remove('szns');
      LegendDock.set('szns', { match: '^szns-', title: 'Apsaugos zonos (SŽNS)',
        html: `<ul class="geo-sw">${Object.values(KINDS).map(k => `<li><i style="background:${k.color};opacity:.55"></i>${k.label.replace(' apsaugos zona', '')}</li>`).join('')}</ul>
          <p class="ld-txt">Matoma nuo 11 mastelio. Plotis pagal įstatymą: 35 kV – 15 m, 110 kV – 20 m, 330 kV – 30 m nuo kraštinio laido; dujotiekiai – 25 m; keliai – 70 / 50 / 20 m nuo briaunos; geležinkeliai – 20 m (kaime 45 m).</p>`,
        about: 'Apskaičiuota pagal Specialiųjų žemės naudojimo sąlygų įstatymą iš linijų padėties (GRPK M 1:10 000, OpenStreetMap) – orientacinė. Oficialiai įregistruotos sąlygos – Nekilnojamojo turto registre (Regia). Skirstomųjų dujotiekių, 0,4–10 kV linijų ir vandentiekio zonos nerodomos – jų duomenys neviešinami.' });
    }
    checkbox.addEventListener('change', async () => {
      on = checkbox.checked;
      if (on) { try { await ensure(); } catch (e) { on = false; checkbox.checked = false; return; } if (map.getZoom() < 11) map.easeTo({ zoom: 12 }); }
      vis(on); legend();
    });
    return {
      click(e) {
        if (!on) return false;
        const L = IDS.filter(id => !id.includes('axis') && map.getLayer(id));
        const f = map.queryRenderedFeatures(e.point, { layers: L })[0]; if (!f) return false;
        const k = { 'szns-el': 'el', 'szns-gas': 'gas', 'szns-road': 'road', 'szns-rail': 'rail' }[f.layer.id], K = KINDS[k], p = f.properties;
        const w = k === 'el' ? (p.u ? `${elZone(p.v, 1)} m nuo kabelio` : `${(EL.find(x => p.v <= x[0]) || EL[6])[1]} m nuo kraštinio laido (${p.v} kV)`) : k === 'gas' ? '25 m nuo ašies' : k === 'road' ? `${ROAD[p.class]?.[0]} m nuo briaunos (${ROAD[p.class]?.[2]})` : '20 m nuo ašies (kaime 45 m)';
        showCard(`<p class="eyebrow">Specialiosios žemės naudojimo sąlygos</p><h3>${K.label}</h3>
          <div class="kv"><span>Plotis į abi puses</span><b>${esc(w)}</b></div><div class="kv"><span>Teisinis pagrindas</span><b>SŽNS įstatymo ${K.law}</b></div>
          <p class="hint">${K.rule}</p>
          <p class="src">Apskaičiuota pagal įstatymą iš linijų padėties (GRPK, OpenStreetMap) – orientacinė. Tikslinkite Nekilnojamojo turto registre (Regia) ir pas tinklų valdytoją.</p>`);
        return true;
      }
    };
  };

  // ---------- ataskaitai: zonos sklype ----------
  // grąžina [{kind, label, color, law, rule, name, width, geom (sklypo dalis zonoje), area}], ir likusį plotą statyboms
  window.Szns.analyse = async function (poly, { osmLines } = {}) {
    const out = [], bb = turf.bbox(turf.buffer(poly, 0.12, { units: 'kilometers' }));
    const inBB = f => { const b = turf.bbox(f); return !(b[2] < bb[0] || b[0] > bb[2] || b[3] < bb[1] || b[1] > bb[3]); };
    const addZone = (kind, name, width, line) => {
      let z; try { z = turf.buffer(line, width / 1000, { units: 'kilometers', steps: 6 }); } catch { return; }
      let ix = null; try { ix = turf.intersect(turf.featureCollection([poly, z])); } catch {}
      if (!ix) return;
      out.push({ kind, ...KINDS[kind], name, width, zone: z, geom: ix, area: turf.area(ix) });
    };
    try {
      const [el, gas] = await nets();
      for (const f of el.features) if (inBB(f)) addZone('el', `${f.properties.v} kV ${f.properties.u ? 'požeminė kabelių' : 'oro'} linija`, elZone(f.properties.v, f.properties.u), f);
      for (const f of gas.features) if (inBB(f)) addZone('gas', { dujos: 'Dujotiekis', nafta: 'Naftotiekis', dyzelinas: 'Dyzelino vamzdynas' }[f.properties.t] || 'Vamzdynas', GAS, f);
    } catch (e) { console.warn('SŽNS tinklai', e); }
    if (osmLines) try {
      for (const e of await osmLines(bb)) {
        const t = e.tags || {}, coords = e.geometry.map(p => [p.lon, p.lat]); if (coords.length < 2) continue;
        const line = turf.lineString(coords);
        const hw = t.highway?.replace('_link', '');
        if (ROAD[hw] && !t.highway.endsWith('_link')) addZone('road', ROAD[hw][2], ROAD[hw][0] + ROAD[hw][1], line);
        else if (t.railway === 'rail') addZone('rail', 'Geležinkelis', RAIL, line);
      }
    } catch (e) { console.warn('SŽNS OSM', e); }
    // sujungti tos pačios rūšies ir pavadinimo dalis
    const merged = new Map();
    for (const z of out) {
      const k = z.kind + '|' + z.name + '|' + z.width, m = merged.get(k);
      if (!m) { merged.set(k, { ...z }); continue; }
      try { m.geom = turf.union(turf.featureCollection([m.geom, z.geom])) || m.geom; m.zone = turf.union(turf.featureCollection([m.zone, z.zone])) || m.zone; m.area = turf.area(m.geom); } catch {}
    }
    const list = [...merged.values()].filter(z => z.area >= 0.5).sort((a, b) => b.area - a.area);
    let free = poly;
    for (const z of list) { try { free = turf.difference(turf.featureCollection([free, z.geom])) || null; } catch {} if (!free) break; }
    return { list, free, freeArea: free ? turf.area(free) : 0, total: turf.area(poly) };
  };
  window.Szns.KINDS = KINDS;
})();
