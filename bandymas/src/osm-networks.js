// Tinklų papildymai iš OpenStreetMap: duomenis naršyklė pati paima iš Overpass API (overpass-api.de, leidžia CORS)
// matomai vietai nuo 11 mastelio. Plotas skaidomas 0,2° × 0,1° langeliais, kiekvienas langelis siunčiamas vieną kartą
// ir laikomas atmintyje (ir sessionStorage), todėl judant po žemėlapį serveris neapkraunamas.
// Duomenys © OpenStreetMap bendraautoriai, ODbL.
(function () {
  const API = 'https://overpass-api.de/api/interpreter';
  const MINZOOM = 11, DX = 0.2, DY = 0.1, MAX_CELLS = 16;
  const GROUPS = [
    { id: 'power', label: 'Pastotės ir elektrinės', hint: 'transformatorių pastotės, vėjo jėgainės, saulės ir kitos elektrinės' },
    { id: 'mv', label: 'Vidutinės ir žemos įtampos linijos', hint: '6–20 kV ir 0,4 kV linijos, kabeliai (kiek pažymėta OSM)' },
    { id: 'pipe', label: 'Vamzdynai', hint: 'šilumos trasos, vandentiekis, nuotekos, dujos (kiek pažymėta OSM)' },
    { id: 'water', label: 'Vandens ūkis', hint: 'vandenvietės, vandens bokštai, siurblinės, nuotekų valyklos' },
    { id: 'tel', label: 'Ryšių bokštai', hint: 'mobiliojo ryšio, radijo ir TV bokštai bei stiebai' }
  ];
  const SUB = { gas: ['Dujos', '#f2c200'], water: ['Vanduo', '#1e88e5'], hot_water: ['Šiluma', '#e64a19'], heat: ['Šiluma', '#e64a19'], steam: ['Šiluma (garas)', '#e64a19'], sewage: ['Nuotekos', '#6d4c41'], wastewater: ['Nuotekos', '#6d4c41'], oil: ['Nafta', '#424242'] };
  const subColor = ['match', ['get', 'substance'], ...Object.entries(SUB).flatMap(([k, [, c]]) => [k, c]), '#8e24aa'];
  const Q = b => `[out:json][timeout:25];(
    nw["power"~"^(substation|plant)$"](${b});
    node["power"="generator"]["generator:source"="wind"](${b});
    way["power"~"^(minor_line|cable)$"](${b});
    way["power"="line"]["voltage"~"^([0-9]{3,4}|[12][0-9]{4})(;|$)"](${b});
    way["man_made"="pipeline"](${b});
    nw["man_made"~"^(water_tower|water_works|pumping_station|wastewater_plant|reservoir_covered)$"](${b});
    nw["man_made"~"^(mast|tower|communications_tower)$"]["tower:type"~"communication|radio|television"](${b});
    nw["man_made"="communications_tower"](${b});
  );out geom qt;`;

  // OSM elementas → GeoJSON objektas su grupe
  function toFeature(el) {
    const t = el.tags || {};
    let g = null;
    if (el.type === 'node') g = { type: 'Point', coordinates: [el.lon, el.lat] };
    else if (el.geometry?.length > 1) {
      const cs = el.geometry.map(p => [p.lon, p.lat]);
      const closed = cs.length > 3 && cs[0][0] === cs[cs.length - 1][0] && cs[0][1] === cs[cs.length - 1][1];
      const area = closed && (t.power === 'substation' || t.power === 'plant' || /water_works|wastewater_plant|reservoir_covered|pumping_station|water_tower/.test(t.man_made || ''));
      g = area ? { type: 'Polygon', coordinates: [cs] } : { type: 'LineString', coordinates: cs };
    }
    if (!g) return null;
    let grp, kind;
    if (t.power === 'substation') { grp = 'power'; kind = 'substation'; }
    else if (t.power === 'plant') { grp = 'power'; kind = (t['plant:source'] || '').includes('solar') ? 'solar' : (t['plant:source'] || '').includes('wind') ? 'wind' : 'plant'; }
    else if (t.power === 'generator') { grp = 'power'; kind = 'wind'; }
    else if (/^(minor_line|cable|line)$/.test(t.power || '')) { grp = 'mv'; kind = t.power; }
    else if (t.man_made === 'pipeline') { grp = 'pipe'; kind = 'pipeline'; }
    else if (/water_tower|water_works|pumping_station|wastewater_plant|reservoir_covered/.test(t.man_made || '')) { grp = 'water'; kind = t.man_made; }
    else { grp = 'tel'; kind = 'tower'; }
    const v = parseInt(String(t.voltage || '').split(';')[0], 10);
    return { type: 'Feature', id: `${el.type[0]}${el.id}`, geometry: g, properties: { grp, kind, osm: `${el.type}/${el.id}`, substance: t.substance || (t.type === 'gas' ? 'gas' : ''), v: Number.isFinite(v) ? v : 0, tags: JSON.stringify(t) } };
  }

  window.OsmNetworks = function ({ map, root, esc, fmt, showCard, pointRows, beforeLayer }) {
    const on = new Set(), cells = new Map(), feats = new Map();
    let busy = false, lastErr = '';
    root.innerHTML = `<details class="geo-grp" id="osmNetGrp"><summary>Smulkesni tinklai (OpenStreetMap) <span class="geo-n"></span></summary>
      ${GROUPS.map(g => `<label class="row"><input type="checkbox" data-osm="${g.id}"> ${g.label} <small>${g.hint}</small></label>`).join('')}
      <p class="hint" id="osmNote">Rodoma priartinus (nuo ${MINZOOM} mastelio). Pažymėjo OpenStreetMap savanoriai – kai kur gali trūkti. © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> bendraautoriai (ODbL).</p></details>`;
    root.querySelector('#osmNetGrp').addEventListener('change', () => { const n = root.querySelectorAll('input:checked').length; root.querySelector('#osmNetGrp .geo-n').textContent = n ? `(${n})` : ''; });
    const note = t => { root.querySelector('#osmNote').textContent = t; };

    const before = () => map.getLayer(beforeLayer) ? beforeLayer : undefined;
    function ensureLayers() {
      if (map.getSource('osm-net')) return;
      map.addSource('osm-net', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, attribution: '© OpenStreetMap bendraautoriai' });
      const grp = g => ['==', ['get', 'grp'], g];
      const L = o => map.addLayer({ source: 'osm-net', ...o }, before());
      L({ id: 'osm-area', type: 'fill', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['match', ['get', 'kind'], 'solar', '#fdd835', 'substation', '#7e57c2', 'wastewater_plant', '#6d4c41', '#1e88e5'], 'fill-opacity': 0.35 } });
      L({ id: 'osm-area-line', type: 'line', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'line-color': ['match', ['get', 'kind'], 'solar', '#c8a600', 'substation', '#5e35b1', 'wastewater_plant', '#4e342e', '#1565c0'], 'line-width': 1.2 } });
      const mvPaint = { 'line-color': ['case', ['>=', ['get', 'v'], 6000], '#fb8c00', '#8d6e63'], 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.8, 16, 2.2] };
      L({ id: 'osm-mv', type: 'line', filter: ['all', grp('mv'), ['==', ['geometry-type'], 'LineString'], ['!=', ['get', 'kind'], 'cable']], layout: { 'line-cap': 'round' }, paint: mvPaint });
      L({ id: 'osm-mv-cable', type: 'line', filter: ['all', grp('mv'), ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'kind'], 'cable']], paint: { ...mvPaint, 'line-dasharray': [2, 1.5] } });
      L({ id: 'osm-pipe', type: 'line', filter: ['all', grp('pipe'), ['==', ['geometry-type'], 'LineString']], layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': subColor, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.2, 16, 3.5] } });
      L({ id: 'osm-pt', type: 'circle', filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3, 16, 7],
          'circle-color': ['match', ['get', 'kind'], 'wind', '#00acc1', 'substation', '#7e57c2', 'tower', '#546e7a', 'solar', '#fdd835', 'plant', '#5e35b1', 'wastewater_plant', '#6d4c41', '#1e88e5'],
          'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.2 } });
    }
    function render() {
      const list = [...feats.values()].filter(f => on.has(f.properties.grp));
      map.getSource('osm-net')?.setData({ type: 'FeatureCollection', features: list });
    }
    const cellKey = (i, j) => `${i}_${j}`;
    async function fetchCell(i, j) {
      const k = cellKey(i, j);
      let data = null;
      try { data = JSON.parse(sessionStorage.getItem('osm:' + k) || 'null'); } catch {}
      if (!data) {
        const s = (j * DY).toFixed(2), w = (i * DX).toFixed(2), n = ((j + 1) * DY).toFixed(2), e = ((i + 1) * DX).toFixed(2);
        const r = await fetch(API, { method: 'POST', body: 'data=' + encodeURIComponent(Q(`${s},${w},${n},${e}`)), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
        if (r.status === 429 || r.status === 504) throw new Error('OpenStreetMap serveris užimtas – pabandykite po minutės');
        if (!r.ok) throw new Error('OpenStreetMap atsakė ' + r.status);
        data = await r.json();
        try { sessionStorage.setItem('osm:' + k, JSON.stringify(data)); } catch {}
      }
      for (const el of data.elements || []) { const f = toFeature(el); if (f) feats.set(f.id, f); }
      cells.set(k, true);
    }
    async function refresh() {
      if (!on.size) return;
      if (map.getZoom() < MINZOOM) { note(`Priartinkite, kad būtų rodomi OpenStreetMap duomenys (nuo ${MINZOOM} mastelio).`); return; }
      if (busy) return; busy = true;
      try {
        const b = map.getBounds();
        const need = [];
        for (let i = Math.floor(b.getWest() / DX); i <= Math.floor(b.getEast() / DX); i++)
          for (let j = Math.floor(b.getSouth() / DY); j <= Math.floor(b.getNorth() / DY); j++)
            if (!cells.has(cellKey(i, j))) need.push([i, j]);
        if (need.length > MAX_CELLS) { note('Plotas per didelis – priartinkite daugiau.'); return; }
        lastErr = '';
        for (let n = 0; n < need.length; n++) {
          note(`Įkeliama iš OpenStreetMap… ${n + 1} / ${need.length}`);
          try { await fetchCell(...need[n]); render(); } catch (e) { lastErr = e.message; break; }
        }
        render();
        const shown = [...feats.values()].filter(f => on.has(f.properties.grp)).length;
        note(lastErr ? `Nepavyko: ${lastErr}.` : `Rodoma objektų: ${fmt(shown)}. Duomenys – OpenStreetMap, gali būti nepilni.`);
      } finally { busy = false; }
    }
    function legend() {
      if (!on.size) return LegendDock.remove('osm');
      const li = (c, t, cls = '') => `<li><i class="${cls}" style="background:${c}"></i>${t}</li>`;
      let h = '';
      if (on.has('power')) h += li('#7e57c2', 'Transformatorių pastotė') + li('#00acc1', 'Vėjo jėgainė') + li('#fdd835', 'Saulės elektrinė') + li('#5e35b1', 'Kita elektrinė');
      if (on.has('mv')) h += li('#fb8c00', 'Vidutinės įtampos linija (6–20 kV)', 'ln') + li('#8d6e63', 'Žemos įtampos linija', 'ln') + `<li><i class="ln dash" style="color:#fb8c00"></i>Požeminis kabelis</li>`;
      if (on.has('pipe')) h += [...new Map(Object.values(SUB).map(([t, c]) => [t, c]))].map(([t, c]) => li(c, t, 'ln')).join('') + li('#8e24aa', 'Kita / nežinoma medžiaga', 'ln');
      if (on.has('water')) h += li('#1e88e5', 'Vandenvietė, vandens bokštas, siurblinė') + li('#6d4c41', 'Nuotekų valykla');
      if (on.has('tel')) h += li('#546e7a', 'Ryšių bokštas');
      LegendDock.set('osm', { match: '^osm-net', title: 'Tinklai iš OpenStreetMap', html: `<ul class="geo-sw net-sw">${h}</ul>`,
        about: 'Duomenis pažymėjo OpenStreetMap savanoriai, todėl kai kur jų gali trūkti. Rodoma priartinus (nuo 11 mastelio).' });
    }
    let t;
    map.on('moveend', () => { clearTimeout(t); t = setTimeout(refresh, 400); });
    root.addEventListener('change', e => {
      const id = e.target.dataset.osm; if (!id) return;
      e.target.checked ? on.add(id) : on.delete(id);
      ensureLayers(); render(); refresh(); legend();
    });

    // ---------- informacija ----------
    const NAMES = { substation: 'Transformatorių pastotė', wind: 'Vėjo jėgainė', solar: 'Saulės elektrinė', plant: 'Elektrinė', minor_line: 'Žemos / vidutinės įtampos linija', cable: 'Požeminis kabelis', line: 'Elektros linija', pipeline: 'Vamzdynas', water_tower: 'Vandens bokštas', water_works: 'Vandenvietė', pumping_station: 'Siurblinė', wastewater_plant: 'Nuotekų valykla', reservoir_covered: 'Uždengtas vandens rezervuaras', tower: 'Ryšių bokštas' };
    const LAYERS = ['osm-pt', 'osm-mv', 'osm-mv-cable', 'osm-pipe', 'osm-area'];
    const hitAt = p => { const ls = LAYERS.filter(l => map.getLayer(l)); return ls.length ? map.queryRenderedFeatures([[p.x - 4, p.y - 4], [p.x + 4, p.y + 4]], { layers: ls })[0] : null; };
    function info(f) {
      const p = f.properties, tg = JSON.parse(p.tags || '{}');
      let title = NAMES[p.kind] || 'Objektas';
      if (p.kind === 'pipeline' && SUB[p.substance]) title = `Vamzdynas – ${SUB[p.substance][0].toLowerCase()}`;
      const rows = [];
      if (tg.name) rows.push(['Pavadinimas', tg.name]);
      if (tg.operator) rows.push(['Valdytojas', tg.operator]);
      if (tg.voltage) rows.push(['Įtampa', tg.voltage.split(';').map(x => (+x / 1000).toLocaleString('lt-LT') + ' kV').join(', ')]);
      if (tg['plant:output:electricity'] || tg['generator:output:electricity']) rows.push(['Galia', tg['plant:output:electricity'] || tg['generator:output:electricity']]);
      if (tg.diameter) rows.push(['Skersmuo', tg.diameter + ' mm']);
      if (tg.location) rows.push(['Vieta', { underground: 'po žeme', overground: 'virš žemės', overhead: 'ore' }[tg.location] || tg.location]);
      if (tg.height) rows.push(['Aukštis', tg.height + ' m']);
      return { title, rows, tg };
    }
    return {
      hover(e, tip) {
        const f = hitAt(e.point); if (!f) return false;
        const d = info(f); map.getCanvas().style.cursor = 'pointer';
        tip.textContent = d.title + (d.tg.name ? ' · ' + d.tg.name : '') + ' (OSM)';
        tip.style.transform = `translate(${e.point.x + 14}px, ${e.point.y + 14}px)`; tip.hidden = false;
        return true;
      },
      click(e) {
        const f = hitAt(e.point); if (!f) return false;
        const d = info(f), osm = f.properties.osm;
        let extra = '';
        const full = feats.get(f.id) || f;
        if (full.geometry.type === 'LineString') extra = `<div class="kv"><span>Atkarpos ilgis</span><b>${fmt(turf.length(full), 2)} km</b></div>`;
        if (full.geometry.type === 'Polygon') extra = `<div class="kv"><span>Plotas</span><b>${fmt(turf.area(full) / 1e4, 2)} ha</b></div>`;
        showCard(`<p class="eyebrow">Inžineriniai tinklai · OpenStreetMap</p><h3>${esc(d.title)}</h3>
          ${d.rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${extra}
          <details class="more"><summary>Daugiau informacijos</summary>${pointRows(e.lngLat)}
            <div class="kv"><span>OSM objektas</span><b><a href="https://www.openstreetmap.org/${esc(osm)}" target="_blank" rel="noopener">${esc(osm)}</a></b></div></details>
          <p class="src">Šaltinis: © OpenStreetMap bendraautoriai (ODbL). Duomenis žymi savanoriai – jie gali būti nepilni.</p>`);
        return true;
      }
    };
  };
})();
