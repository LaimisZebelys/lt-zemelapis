// Prieš projektuotojo paketą: „Ar norite pasidaryti savo vidinius pjūvius?“ – pjūviai brėžiami tiesiai žemėlapyje
// (du paspaudimai – pradžia ir pabaiga, iki 8), tada atidaromas paketas; pjūviai patenka į ataskaitą ir ZIP (DXF).
window.SecAsk = function ({ map, esc }) {
  const MAX = 8, COL = ['#2b8a3e', '#ae3ec9', '#e8590c', '#0c8599', '#5c940d', '#c2255c', '#364fc7', '#862e9c'];
  const lab = i => String.fromCharCode(67 + i);   // C, D, E…
  let box = null, lines = [], pending = null, hover = null, feature = null, done = null, markers = [];
  const src = () => map.getSource('secask');
  function ensureLayers() {
    if (src()) return;
    map.addSource('secask', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'secask-poly', type: 'line', source: 'secask', filter: ['==', ['get', 'k'], 'poly'], paint: { 'line-color': '#c92a2a', 'line-width': 2.5 } });
    map.addLayer({ id: 'secask-case', type: 'line', source: 'secask', filter: ['==', ['get', 'k'], 'sec'], paint: { 'line-color': '#fff', 'line-width': 6, 'line-opacity': 0.8 } });
    map.addLayer({ id: 'secask-line', type: 'line', source: 'secask', filter: ['all', ['==', ['get', 'k'], 'sec'], ['!', ['has', 'tmp']]], paint: { 'line-color': ['get', 'c'], 'line-width': 3.5 } });
    map.addLayer({ id: 'secask-tmp', type: 'line', source: 'secask', filter: ['all', ['==', ['get', 'k'], 'sec'], ['has', 'tmp']], paint: { 'line-color': ['get', 'c'], 'line-width': 3, 'line-dasharray': [2, 1.5] } });
    map.addLayer({ id: 'secask-pt', type: 'circle', source: 'secask', filter: ['==', ['get', 'k'], 'pt'], paint: { 'circle-radius': 6, 'circle-color': '#fff', 'circle-stroke-color': ['get', 'c'], 'circle-stroke-width': 3 } });
  }
  function redraw() {
    const fs = [{ type: 'Feature', geometry: feature.geometry, properties: { k: 'poly' } }];
    lines.forEach((l, i) => { fs.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: l }, properties: { k: 'sec', c: COL[i % COL.length] } });
      for (const p of l) fs.push({ type: 'Feature', geometry: { type: 'Point', coordinates: p }, properties: { k: 'pt', c: COL[i % COL.length] } }); });
    if (pending) { const c = COL[lines.length % COL.length]; fs.push({ type: 'Feature', geometry: { type: 'Point', coordinates: pending }, properties: { k: 'pt', c } });
      if (hover) fs.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [pending, hover] }, properties: { k: 'sec', c, tmp: true } }); }
    src()?.setData({ type: 'FeatureCollection', features: fs });
    markers.forEach(m => m.remove()); markers = [];
    lines.forEach((l, i) => l.forEach((p, j) => { const el = document.createElement('div'); el.className = 'secask-lab'; el.style.color = COL[i % COL.length]; el.textContent = lab(i) + (j ? '′' : '');
      markers.push(new maplibregl.Marker({ element: el, offset: [0, -16] }).setLngLat(p).addTo(map)); }));
    if (box) {
      const len = (pending && hover) ? turf.length(turf.lineString([pending, hover]), { units: 'meters' }) : null;
      box.querySelector('.sa-st').innerHTML = lines.length >= MAX ? `Nubraižyta ${MAX} pjūvių (daugiausia).`
        : pending ? `Pjūvis <b>${lab(lines.length)}–${lab(lines.length)}′</b>: spustelk pabaigą${len ? ` <small>(${Math.round(len)} m)</small>` : ''}.`
        : `Spustelk žemėlapyje pjūvio <b>pradžią</b>, tada <b>pabaigą</b>${lines.length ? ` · nubraižyta ${lines.length} iš ${MAX}` : ''}.`;
      box.querySelector('[data-sa=undo]').disabled = !lines.length && !pending;
    }
  }
  function onClick(e) {
    if (!box?.classList.contains('drawing') || lines.length >= MAX) return;
    const p = [e.lngLat.lng, e.lngLat.lat];
    if (!pending) { pending = p; redraw(); return; }
    if (turf.distance(pending, p, { units: 'meters' }) < 2) return;
    lines.push([pending, p]); pending = null; hover = null; redraw();
  }
  const onMove = e => { if (!pending) return; hover = [e.lngLat.lng, e.lngLat.lat]; redraw(); };
  function close() {
    window.ltSecMode = false; map.off('click', onClick); map.off('mousemove', onMove);
    markers.forEach(m => m.remove()); markers = []; src()?.setData({ type: 'FeatureCollection', features: [] });
    box?.remove(); box = null; map.getCanvas().style.cursor = '';
  }
  function startDrawing() {
    box.classList.add('drawing'); window.ltSecMode = true;
    box.innerHTML = `<div class="sa-head"><b>Savi pjūviai</b><button class="iconbtn" data-sa="cancel" aria-label="Atšaukti">×</button></div>
      <p class="sa-st"></p>
      <div class="btnrow"><button data-sa="undo">Atšaukti paskutinį</button><button class="primary" data-sa="go">Tęsti į paketą →</button></div>
      <p class="hint">Automatiniai pjūviai A–A ir B–B bus pridėti bet kuriuo atveju. Daugiau pjūvių galėsi nubraižyti ir pačioje ataskaitoje.</p>`;
    ensureLayers(); map.getCanvas().style.cursor = 'crosshair';
    map.on('click', onClick); map.on('mousemove', onMove);
    try { map.fitBounds(turf.bbox(feature), { padding: { top: 60, bottom: Math.min(260, innerHeight * 0.4), left: 40, right: 40 }, maxZoom: 19, duration: 500 }); } catch {}
    redraw();
  }
  return function ask(f, cb) {
    close(); feature = f; done = cb; lines = []; pending = null; hover = null;
    box = document.createElement('div'); box.id = 'secAsk'; box.setAttribute('role', 'dialog');
    box.innerHTML = `<div class="sa-head"><b>Ar norite pasidaryti savo vidinius pjūvius?</b><button class="iconbtn" data-sa="cancel" aria-label="Uždaryti">×</button></div>
      <p>Nubrėžk linijas per sklypą tiesiai žemėlapyje – pjūviai su reljefu ir pastatais atsiras ataskaitoje ir ZIP rinkinyje (DXF, tikras mastelis).</p>
      <div class="btnrow"><button data-sa="skip">Praleisti</button><button class="primary" data-sa="draw">Braižyti pjūvius</button></div>`;
    document.body.append(box);
    box.addEventListener('click', e => {
      const a = e.target.closest('[data-sa]')?.dataset.sa; if (!a) return;
      if (a === 'cancel') { close(); return; }
      if (a === 'skip') { close(); cb([]); return; }
      if (a === 'draw') { startDrawing(); return; }
      if (a === 'undo') { if (pending) pending = null; else lines.pop(); redraw(); return; }
      if (a === 'go') { const out = lines.slice(); close(); cb(out); }   // paketo langas atidaromas šio paspaudimo metu (naršyklė leidžia)
    });
  };
};
