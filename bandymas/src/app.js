{
const C = window.CONFIG;
const URL_OPEN = (() => { const q = new URLSearchParams(location.search); const o = { kad: q.get('kad'), g: q.get('g'), nm: q.get('nm'), pkg: q.get('pkg') }; if (o.kad || o.g) { window.__ltNoWelcome = true; return o; } return null; })();   // „Tęsti kompiuteryje“ nuoroda
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const fmt = (n, d = 0) => (n == null || isNaN(n)) ? '—' : Number(n).toLocaleString('lt-LT', { maximumFractionDigits: d });
const ls = {
  get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
window.__dl = (n, c, t) => download(n, c, t);
function download(name, content, type) {
  if (window.ltHandoff) return ltHandoff.download(name, content, type);   // telefone – „Siųsti sau“ langelis
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
// matavimo vienetai: pasirenkami braižymo skydelyje, saugomi naršyklėje (auto – pagal dydį)
const UNITS = (() => { try { return { area: 'auto', len: 'auto', ...JSON.parse(localStorage.getItem('ltz-units')) }; } catch { return { area: 'auto', len: 'auto' }; } })();
const dec = v => Math.abs(v) < 1 ? 4 : Math.abs(v) < 100 ? 2 : 1;
function fmtArea(m2) {
  const u = UNITS.area;
  if (u === 'm2') return fmt(m2, 0) + ' m²';
  if (u === 'a') return fmt(m2 / 100, dec(m2 / 100)) + ' a';
  if (u === 'ha') return fmt(m2 / 1e4, dec(m2 / 1e4)) + ' ha';
  if (u === 'km2') return fmt(m2 / 1e6, dec(m2 / 1e6)) + ' km²';
  if (m2 >= 1e6) return fmt(m2 / 1e6, 2) + ' km²';
  if (m2 >= 1e4) return fmt(m2 / 1e4, 2) + ' ha';
  return fmt(m2, 0) + ' m²';
}
function fmtLen(m) {
  const u = UNITS.len;
  if (u === 'm') return fmt(m, 1) + ' m';
  if (u === 'km') return fmt(m / 1000, 3) + ' km';
  return m >= 1000 ? fmt(m / 1000, 2) + ' km' : fmt(m, 1) + ' m';
}

const LEVELS = {
  seniunijos:   { file: 'data/seniunijos.json',   label: 'Seniūnija',   line: '#6b6f80', width: 0.7 },
  savivaldybes: { file: 'data/savivaldybes.json', label: 'Savivaldybė', line: '#14110f', width: 1.3 },
  apskritys:    { file: 'data/apskritys.json',    label: 'Apskritis',   line: '#1d2bd8', width: 2.4 }
};
const ORDER = ['seniunijos', 'savivaldybes', 'apskritys']; // nuo smulkiausio
const data = {}, originals = {};
let overrides = ls.get('ltz-overrides', {});

// ---------- žemėlapis ----------
const pm = new pmtiles.Protocol();
maplibregl.addProtocol('pmtiles', pm.tile);

// Be WebGL žemėlapis nepasileidžia, o tada sustotų ir visa programa (tuščias fonas, meniu nereaguoja).
// Todėl patikriname iš anksto ir parodome aiškų paaiškinimą, kaip tai sutvarkyti.
function showNoWebGL() {
  if (document.getElementById('noGL')) return;
  const ua = navigator.userAgent;
  const how = /Edg\//.test(ua)
    ? 'Edge: <b>Nustatymai → Sistema ir našumas</b> → įjunk <b>„Naudoti grafikos spartinimą, kai jis pasiekiamas“</b> ir paspausk „Paleisti iš naujo“.'
    : /Firefox\//.test(ua)
      ? 'Firefox: <b>Nustatymai → Bendrosios → Našumas</b> → nuimk „Naudoti rekomenduojamas našumo nuostatas“ ir pažymėk <b>„Naudoti aparatinį spartinimą, kai įmanoma“</b>, tada perkrauk naršyklę.'
      : /Chrome\//.test(ua)
        ? 'Chrome: <b>Nustatymai → Sistema</b> → įjunk <b>„Naudoti grafikos spartinimą, kai įmanoma“</b> ir paspausk „Paleisti iš naujo“.'
        : 'Naršyklės nustatymuose įjunk <b>grafikos (aparatinį) spartinimą</b> ir perkrauk naršyklę.';
  const d = document.createElement('div'); d.id = 'noGL'; d.setAttribute('role', 'alert');
  d.innerHTML = `<div class="nogl-box"><h2>Žemėlapis negali pasileisti</h2>
    <p>Tavo naršyklėje išjungta <b>WebGL</b> grafika – be jos interaktyvūs žemėlapiai neveikia.</p>
    <p>${how}</p>
    <p>Jei nepadeda – atnaujink naršyklę arba atidaryk žemėlapį kita naršykle (Chrome, Edge, Firefox, Safari). Kartais WebGL išjungia ir pasenusios vaizdo plokštės tvarkyklės.</p>
    <button type="button" onclick="location.reload()">Bandyti dar kartą</button></div>`;
  document.body.append(d);
}
addEventListener('error', e => { if (/webgl/i.test(String(e.message || e.error?.message || ''))) showNoWebGL(); });
(() => {
  let ok = false;
  try { const c = document.createElement('canvas'); ok = !!(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) {}
  if (!ok) { showNoWebGL(); throw new Error('WebGL nepasiekiamas'); }
})();

const map = new maplibregl.Map({
  container: 'map',
  // užrašų šriftas (Noto Sans, OFL) – savame serveryje, su lietuviškomis raidėmis
  style: { version: 8, glyphs: new URL('.', document.baseURI).href + 'vendor/fonts/{fontstack}/{range}.pbf', sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#e9e6df' } }] },
  center: C.center, zoom: C.zoom, maxPitch: 80, hash: true,
  attributionControl: { compact: true }
});
window.ltMap = map; // derinimui naršyklės konsolėje
// pasukus telefoną: grąžinti dokumentą į viršų ir perskaičiuoti žemėlapio dydį (iOS Safari palieka seną poslinkį ir dydį)
{
  const fixView = () => { if (scrollX || scrollY) scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; map.resize(); };
  const later = () => { fixView(); setTimeout(fixView, 250); setTimeout(fixView, 700); };
  addEventListener('orientationchange', later);
  screen.orientation?.addEventListener?.('change', later);
  visualViewport?.addEventListener('resize', () => setTimeout(fixView, 50));
  addEventListener('resize', () => setTimeout(fixView, 50));
}
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');

// Kaip Google Earth: du kartus spustelėk ir antrą kartą laikyk pelę nuspaudęs – tempiant sukama (į šonus)
// ir verčiama (aukštyn/žemyn) aplink tą tašką. Paprastas dvigubas spragtelėjimas – priartina, kaip anksčiau.
(function orbit() {
  // pele – savas dvigubas spragtelėjimas (žr. žemiau); telefone dvigubas bakstelėjimas priartina kaip anksčiau
  if (map.doubleClickZoom._clickZoom) map.doubleClickZoom._clickZoom.disable(); else map.doubleClickZoom.disable();
  const cv = map.getCanvasContainer();
  let last = null, st = null;
  const busy = () => (typeof tool !== 'undefined' && tool !== 'static') || (typeof editing !== 'undefined' && editing) || drawings?.isGeom?.();
  cv.addEventListener('mousedown', e => {
    if (e.button !== 0 || busy()) { last = null; return; }
    const now = performance.now(), r = cv.getBoundingClientRect(), pt = [e.clientX - r.left, e.clientY - r.top];
    if (last && now - last.t < 350 && Math.hypot(pt[0] - last.pt[0], pt[1] - last.pt[1]) < 8) {
      st = { pt, ll: map.unproject(pt), b: map.getBearing(), p: map.getPitch(), x: e.clientX, y: e.clientY, moved: false };
      map.dragPan.disable(); e.preventDefault(); e.stopPropagation(); last = null; return;
    }
    last = { t: now, pt };
  }, true);
  window.addEventListener('mousemove', e => {
    if (!st) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.moved && Math.hypot(dx, dy) < 4) return;
    if (!st.moved) { st.moved = true; cv.classList.add('orbiting'); }
    // kryptis kaip Google Earth: tempiant į dešinę žemė sukasi kartu su pele (anksčiau buvo atvirkščiai)
    const c0 = map.getCenter();
    map.jumpTo({ bearing: st.b + dx * 0.35, pitch: Math.max(0, Math.min(map.getMaxPitch(), st.p - dy * 0.3)) });
    // tas pats žemės taškas lieka po pele – bet tik nedideliais žingsniais: stipriai pakreipus (taškas prie horizonto)
    // perskaičiavimas gali „numesti“ centrą kilometrus, todėl tada sukama tiesiog aplink centrą
    const W = cv.clientWidth, H = cv.clientHeight;
    for (let i = 0; i < 3; i++) {
      const q = map.project(st.ll); if (!isFinite(q.x) || !isFinite(q.y)) break;
      const ex = q.x - st.pt[0], ey = q.y - st.pt[1]; if (Math.hypot(ex, ey) < 0.5) break;
      if (Math.abs(ex) > W * 0.5 || Math.abs(ey) > H * 0.5 || q.y < H * 0.15) break;
      const c = map.project(map.getCenter()), nc = map.unproject([c.x + ex, c.y + ey]);
      if (!isFinite(nc.lng) || nc.distanceTo(c0) > 3000) break;
      map.setCenter(nc);
    }
  });
  window.addEventListener('mouseup', () => {
    if (!st) return;
    const s0 = st; st = null; map.dragPan.enable(); cv.classList.remove('orbiting');
    if (!s0.moved) map.easeTo({ zoom: map.getZoom() + 1, around: s0.ll, duration: 300 });
  });
})();

// 3D reljefe kamera niekada nenusileidžia po žeme: priartinus ar pakreipus į kalvą kamera pakeliama (mažinamas mastelis),
// kitaip MapLibre perskaičiuoja centrą ir vaizdas „teleportuojasi“
(function terrainGuard() {
  let fixing = false;
  map.on('move', () => {
    if (fixing || !map.getTerrain()) return;
    const tr = map.transform; if (!tr.getCameraAltitude || !tr.getCameraLngLat) return;
    let alt, ground;
    try { alt = tr.getCameraAltitude(); ground = map.queryTerrainElevation(tr.getCameraLngLat()); } catch { return; }
    if (ground == null || !isFinite(alt) || alt > ground + 12) return;
    fixing = true;
    try {
      for (let i = 0; i < 25 && alt <= ground + 12; i++) {
        map.jumpTo(map.getPitch() > 55 && i % 2 ? { pitch: map.getPitch() - 2 } : { zoom: map.getZoom() - 0.08 });
        alt = tr.getCameraAltitude(); ground = map.queryTerrainElevation(tr.getCameraLngLat()) ?? ground;
      }
    } finally { fixing = false; }
  });
})();

// telefone šaltinių juosta suskleista (atsidaro paspaudus ⓘ), kad neuždengtų žemėlapio apačios
{ let userOpen = false; const fold = () => { if ((innerWidth <= 600 || innerHeight <= 500 || matchMedia("(pointer:coarse)").matches) && !userOpen) document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); };
  map.once('idle', fold); map.on('sourcedata', e => { if (e.isSourceLoaded) fold(); });
  document.addEventListener('click', e => { if (e.target.closest('.maplibregl-ctrl-attrib-button')) userOpen = !document.querySelector('.maplibregl-ctrl-attrib')?.classList.contains('maplibregl-compact-show'); }, true); }
map.on('load', () => init().catch(e => { $('#coords').textContent = 'Klaida: ' + e.message; console.error(e); }));
// aukščių spalvos – bendros reljefo sluoksniui ir topografiniam pagrindui
const RELIEF_STOPS = [-5, '#4f8fc0', 0, '#2f7d4f', 40, '#6aa84f', 80, '#b8cf6b', 120, '#ecdf8c', 160, '#e0b264', 200, '#c47c43', 250, '#8f4f34', 300, '#6b3b2e'];
async function init() {
  // pagrindai
  for (const [id, b] of Object.entries(C.basemaps)) {
    map.addSource('base-' + id, { type: 'raster', tiles: b.tiles, tileSize: 256, maxzoom: b.maxzoom, attribution: b.attribution });
    const d0 = C.defaultBase || 'sat';
    map.addLayer({ id: 'base-' + id, type: 'raster', source: 'base-' + id, ...(b.minzoom ? { minzoom: b.minzoom } : {}), layout: { visibility: id === d0 || C.basemaps[d0]?.under === id ? 'visible' : 'none' } });
  }
  // reljefas
  const dem = { type: 'raster-dem', tiles: C.dem.tiles, tileSize: 256, maxzoom: C.dem.maxzoom, encoding: C.dem.encoding, attribution: C.dem.attribution };
  map.addSource('dem', dem);
  map.addSource('dem-terrain', { ...dem });
  // topografinis pagrindas: tie patys aukščiai spalvomis, nepermatomi, su ryškesniu šešėliavimu
  map.addLayer({ id: 'topo-relief', type: 'color-relief', source: 'dem', layout: { visibility: C.defaultBase === 'topo' ? 'visible' : 'none' },
    paint: { 'color-relief-opacity': 1, 'color-relief-color': ['interpolate', ['linear'], ['elevation'], -60, '#3d78ab', ...RELIEF_STOPS] } });
  map.addLayer({ id: 'topo-hill', type: 'hillshade', source: 'dem', layout: { visibility: C.defaultBase === 'topo' ? 'visible' : 'none' },
    paint: { 'hillshade-exaggeration': 0.75, 'hillshade-shadow-color': '#3b3430', 'hillshade-highlight-color': '#fffaf0' } });
  map.addLayer({
    id: 'relief', type: 'color-relief', source: 'dem', layout: { visibility: 'none' },
    paint: {
      'color-relief-opacity': 0.72,
      'color-relief-color': ['interpolate', ['linear'], ['elevation'],
        ...RELIEF_STOPS]
    }
  });
  map.addLayer({ id: 'hillshade', type: 'hillshade', source: 'dem', layout: { visibility: 'none' },
    paint: { 'hillshade-exaggeration': 0.6, 'hillshade-shadow-color': '#3b3430' } });

  // administracinės ribos
  await Promise.all(ORDER.map(async lvl => {
    const fc = window.LT_DATA?.[lvl] || await (await fetch(LEVELS[lvl].file)).json();
    fc.features.forEach((f, i) => { f.id = i; originals[lvl + '|' + f.properties.name] = f.geometry; });
    for (const [name, g] of Object.entries(overrides[lvl] || {})) {
      const f = fc.features.find(x => x.properties.name === name);
      if (f) f.geometry = g;
    }
    data[lvl] = fc;
  }));
  // savivaldybių dalys be seniūnijų (miestai ir kt.) – kad seniūnijų žemėlapyje neliktų tuščių vietų (scripts/seniunijos-tarpai.py)
  try {
    const gaps = await (await fetch('data/tem/seniunijos-tarpai.json?v=' + (window.APP_V || ''))).json();
    for (const f of gaps.features) { f.id = data.seniunijos.features.length; data.seniunijos.features.push(f); }
  } catch (e) { console.warn('seniūnijų tarpai', e); }
  computeProps();

  for (const lvl of ORDER) {
    map.addSource(lvl, { type: 'geojson', data: data[lvl], attribution: '© Registrų centras (CC BY 4.0)' });
    map.addLayer({ id: lvl + '-fill', type: 'fill', source: lvl, layout: { visibility: 'none' },
      paint: { 'fill-color': 'rgba(0,0,0,0)', 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.9, 0.72] } });
  }
  // teritorijos be duomenų – pilkos įstrižainės
  map.addImage('hatch', hatchImage());
  for (const lvl of ORDER) map.addLayer({ id: lvl + '-nodata', type: 'fill', source: lvl, layout: { visibility: 'none' },
    filter: ['!=', ['typeof', ['get', '_sc']], 'number'], paint: { 'fill-pattern': 'hatch', 'fill-opacity': 0.9 } });
  for (const lvl of ORDER) {
    const L = LEVELS[lvl];
    map.addLayer({ id: lvl + '-line', type: 'line', source: lvl, layout: { visibility: 'none', 'line-join': 'round' },
      paint: { 'line-color': L.line, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, L.width, 12, L.width * 2], 'line-opacity': 0.85 } });
  }
  // valstybės siena (sujungtos apskritys, scripts/ – žr. README)
  const border = window.LT_DATA?.valstybe || await (await fetch('data/valstybe.json')).json();
  map.addSource('valstybe', { type: 'geojson', data: border, attribution: '© Registrų centras (CC BY 4.0)' });
  map.addLayer({ id: 'valstybe-line', type: 'line', source: 'valstybe', layout: { 'line-join': 'round' },
    paint: { 'line-color': '#c1121f', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 2.6, 12, 5], 'line-opacity': 0.95 } });
  // priartinus (nuo 9 mastelio) – detalios RC ribos vietoj supaprastintų, kad visi sluoksniai eitų ta pačia linija
  const DET = { seniunijos: 'elderships', savivaldybes: 'municipalities', apskritys: 'counties' };
  for (const lvl of ORDER) {
    const key = DET[lvl], L = LEVELS[lvl];
    map.addSource('det-' + lvl, { type: 'vector', url: 'pmtiles://' + new URL(C.official[key], document.baseURI).href, minzoom: 9, attribution: '© Registrų centras (CC BY 4.0)' });
    map.addLayer({ id: lvl + '-dline', type: 'line', source: 'det-' + lvl, 'source-layer': key, minzoom: 9, layout: { visibility: 'none', 'line-join': 'round' },
      paint: { 'line-color': L.line, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, L.width, 12, L.width * 2], 'line-opacity': 0.85 } });
    map.setLayerZoomRange(lvl + '-line', 0, 9);
  }
  map.addSource('valstybe-det', { type: 'geojson', data: new URL('data/rc/valstybe-detali.json', document.baseURI).href, attribution: '© Registrų centras (CC BY 4.0)' });
  map.addLayer({ id: 'valstybe-dline', type: 'line', source: 'valstybe-det', minzoom: 9, layout: { 'line-join': 'round' },
    paint: { 'line-color': '#c1121f', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 2.6, 12, 5], 'line-opacity': 0.95 } });
  map.setLayerZoomRange('valstybe-line', 0, 9);
  // oficialios RC ribos (vektorinės plytelės)
  // pažymėtas objektas
  map.addSource('sel', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'sel-line', type: 'line', source: 'sel', paint: { 'line-color': '#ff6a00', 'line-width': 3.5 } });

  initDraw();
  map.on('styledata', () => { if (!stacking) restackSoon(); });
  // visos legendos – viename langelyje, su ▲▼ tvarkai keisti
  LegendDock.adopt($('#planLegend'), { key: 'plan', title: 'Teritorijų planavimas', match: '^plan-',
    opacity: { get: () => +$('#planOp').value, set: v => { const r = $('#planOp'); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); } } });
  LegendDock.adopt($('#bldLegend'), { key: 'bld', title: '3D pastatai', match: '^bld-' });
  LegendDock.adopt($('#statLegend'), { key: 'stat', title: () => $('#statTitle')?.textContent || 'Statistika', match: '^(seniunijos|savivaldybes|apskritys)-(fill|nodata)$',
    opacity: { get: () => statCtx?.settings?.opacity ?? 0.72, set: v => { if (!statCtx) return; statCtx.settings = { ...statCtx.settings, opacity: v }; ColorScale.store.set(statCtx.key, statCtx.settings); paintStats(); } } });
  LegendDock.adopt($('#reliefLegend'), { key: 'relief', title: 'Aukštis virš jūros lygio',
    opacity: { get: () => relief.opacity, set: v => setRelief({ opacity: v }) } });
  LegendDock.adopt($('#elLegend'), { key: 'el', title: () => elections?.title() || 'Rinkimai', match: '^el-' });
  LegendDock.setMap(map);
  geo = GeoLayers({ map, root: $('#geoPanel'), beforeLayer: 'seniunijos-fill', esc, pointRows, showCard: html => { cardFeature = null; setSel(null); showCard(html); } });
  buildings = Buildings({ map, base: C.buildings, baseLocal: C.buildingsLocal, legendBox: $('#bldLegend'), esc, fmt, pointRows, showCard: html => { cardFeature = null; setSel(null); showCard(html); },
    before: () => map.getLayer('sel-line') ? 'sel-line' : undefined });
  $('#bld3d').onchange = async e => { if (!(await buildings.setOn(e.target.checked))) e.target.checked = false; };
  plans = Plans({ map, root: $('#planPanel'), legendBox: $('#planLegend'), esc, pointRows, showCard: html => { cardFeature = null; setSel(null); showCard(html); } });
  try { window.hist = History(map); } catch (e) { console.warn('istorija', e); }
  $('#govNowBtn').onclick = () => { $$('.menu-item.open').forEach(it => { it.classList.remove('open'); it.querySelector('.menu-btn').setAttribute('aria-expanded', 'false'); }); stateCard(map.getCenter()); };
  nets = Networks({ map, root: $('#netPanel'), esc, fmt, pointRows, beforeLayer: 'dr-hit', showCard: html => { cardFeature = null; setSel(null); showCard(html); } });
  nets.init();
  { const box = document.createElement('div'); box.className = 'osm-box'; $('#netPanel').append(box);
    osmNets = OsmNetworks({ map, root: box, esc, fmt, pointRows, beforeLayer: 'dr-hit', showCard: html => { cardFeature = null; setSel(null); showCard(html); } }); }
  try {
    pkgs = Packages({ map, esc, fmt, fmtArea, fmtLen, data, geo, buildings, plans, populationIn, parentOf, demTiles: C.dem.tiles,
      senPop: loadSenPop, popReady: () => loadPopGrid(), highlight: f => setSel(f), exportFile: (k, f, prog, o) => exportCurrent(k, f, prog, o),
      askSections: window.SecAsk ? (() => { const ask = SecAsk({ map, esc }); return (f, cb) => { hideCard?.(); ask(f, cb); }; })() : null });
    window.ltPkgs = pkgs;
  } catch (e) { console.warn('paketai', e); }
  try { window.ltAddr = AddressSearch({ map, esc, pointRows, button: $('#addrBtn'), showCard: html => { cardFeature = null; setSel(null); showCard(html); } }); } catch (e) { console.warn('adresai', e); }
  try {
    lidar = Lidar({ map, cfg: C.lidar, esc, fmt, demFallback: C.dem.tiles[0],
      terrainOff: () => map.setTerrain($('#terrain3d').checked ? { source: 'dem-terrain', exaggeration: 2 } : null), before: () => map.getLayer('sel-line') ? 'sel-line' : undefined, showCard: html => { cardFeature = null; setSel(null); showCard(html); },
      onBldToggle: on => { if (on && $('#bld3d').checked) { $('#bld3d').checked = false; buildings?.setOn(false); } } });
    if (lidar) { lidar.bind($('#lyr-lidar-rel'), 'rel'); lidar.bind($('#lyr-lidar-bld'), 'bld'); lidar.bind($('#lyr-lidar-med'), 'med');
      // eksportui: jei plotas LiDAR aprėptyje – tikslus reljefas ir išmatuoti pastatai
      window.ltLidarDem = poly => lidar.covers(poly) ? lidar.demUrl() : null;
      window.ltLidarBld = poly => lidar.covers(poly) ? lidar.bldUrl() : null; window.ltLidarYear = C.lidar.year; window.ltLidarAttr = lidar.attribution; }
  } catch (e) { console.warn('lidar', e); }
  try { szns = Szns({ map, checkbox: $('#lyr-szns'), esc, fmt, beforeLayer: 'sel-line', showCard: html => { cardFeature = null; setSel(null); showCard(html); } }); } catch (e) { console.warn('szns', e); }
  try { osmRoads = OsmRoads({ map, checkbox: $('#lyr-osmr'), danga: $('#lyr-danga'), note: t => { const n = $('#osmrNote'); n.hidden = !t; n.textContent = t; }, esc, fmt, beforeLayer: 'sel-line', showCard: html => { cardFeature = null; setSel(null); showCard(html); } }); } catch (e) { console.warn('keliai', e); }
  try { themes = Themes({ map, esc, pointRows, beforeLayer: 'dr-hit', showCard: html => { cardFeature = null; setSel(null); showCard(html); } }); } catch (e) { console.warn('temos', e); }
  try { aplinka = Aplinka({ map, root: $('#geoPanel'), esc, fmt, beforeLayer: 'sel-line', showCard: html => { cardFeature = null; setSel(null); showCard(html); } }); } catch (e) { console.warn('aplinka', e); }
  try { overlays = Overlays({ map, esc, beforeLayer: 'sel-line', showCard: html => { cardFeature = null; setSel(null); showCard(html); } }); } catch (e) { console.warn('overlays', e); }
  // meniu tvarka: svarbiausi ir įdomiausi skyriai viršuje, retesni – sugrupuoti į kaskadinius poskyrius
  try {
    regroupGeo();
    menuOrder('#geoPanel', ['Žemės danga ir naudojimas', 'Saugomos teritorijos', 'Dirvožemiai', 'Geologija', 'Požeminis vanduo', 'Naudingosios iškasenos',
      'Triukšmas ir oro tarša', 'Klimatas', 'Upės, ežerai ir pakrantės', 'Miškai ir medžioklė', 'Poilsis'],
      { title: 'Žemės gelmės', items: ['Geologija', 'Požeminis vanduo', 'Naudingosios iškasenos'] });
    menuOrder('#netPanel', ['Melioracija', 'Smulkesni tinklai']);
    try { window.OrtoMetai?.init(map); } catch (e) { console.warn('ortometai', e); }
    menuOrder('#histDrop', ['Kultūros paveldas (saugomas)', 'Ortofoto pagal metus', 'Seni žemėlapiai ir nuotraukos', 'Holokausto atmintis', 'Etnografiniai regionai', 'Kraštovaizdžio etnokultūrinės zonos', 'Dvarai ir giminės', 'Istoriniai administraciniai vienetai']);
    regroupHist();
    menuOrder('#lifePanel', ['Švietimas', 'Sveikata', 'Laisvalaikis ir poilsis', 'Saugumas ir civilinė sauga', 'Valstybės įstaigos', 'Eismas']);
    tidyMenu();
    const lg = document.getElementById('lidarGrp');
    if (lg) { const upd = () => { const n = lg.querySelectorAll('input:checked').length; lg.querySelector('.geo-n').textContent = n ? `(${n})` : ''; if (n) lg.open = true; }; lg.addEventListener('change', upd); setTimeout(upd, 1500); }
  } catch (e) { console.warn('meniu tvarka', e); }
  bindUI();
  const b0 = C.defaultBase || 'sat';
  $$('#baseSeg button').forEach(x => x.classList.toggle('on', x.dataset.base === b0));
  themeLines(b0);
  syncAdminVisibility();
  initStats(); loadSenPop();
  applyStats();
  initElections();
}

function hatchImage() {
  const n = 12, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(70,70,70,0.35)'; g.fillRect(0, 0, n, n);
  g.strokeStyle = 'rgba(225,225,225,0.85)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(0, n); g.lineTo(n, 0); g.moveTo(-n / 2, n / 2); g.lineTo(n / 2, -n / 2); g.moveTo(n / 2, n * 1.5); g.lineTo(n * 1.5, n / 2); g.stroke();
  return g.getImageData(0, 0, n, n);
}

function computeProps() {
  const K = StatCatalog.keys;
  for (const lvl of ORDER) for (const f of data[lvl].features) {
    const p = f.properties;
    p.plotas_km2 = +(turf.area(f) / 1e6).toFixed(2);
    if (lvl === 'savivaldybes') { p.gyventojai = p.gyventojai_2024; p.tankis = p.gyventojai ? +(p.gyventojai / p.plotas_km2).toFixed(1) : null; }
    // raktas statistikos katalogo reikšmėms susieti
    if (lvl === 'apskritys') p._k = K.norm(p.name);
    if (lvl === 'savivaldybes') p._k = K.savKey(p.name);
  }
  // seniūnijų pavadinimai kartojasi (pvz. Senamiesčio), todėl raktas – savivaldybė + seniūnija
  for (const f of data.seniunijos.features) {
    if (f.properties._k) continue;
    const m = parentOf(f, 'savivaldybes');
    f.properties._k = (m ? K.savKey(m.properties.name) : '') + '|' + K.senKey(f.properties.name);
  }
  // apskričių gyventojai = savivaldybių suma
  for (const a of data.apskritys.features) {
    let sum = 0;
    for (const m of data.savivaldybes.features) {
      if (turf.booleanPointInPolygon(turf.pointOnFeature(m), a)) sum += m.properties.gyventojai || 0;
    }
    a.properties.gyventojai = sum || null;
    a.properties.tankis = sum ? +(sum / a.properties.plotas_km2).toFixed(1) : null;
  }
}

// ---------- statistika ----------
// Rodiklį pasirenka arba kategorijų meniu (StatPresets), arba visų rodiklių naršyklė (StatCatalog).
let statInd = null, presets = null, catalog = null, elections = null, geo = null, nets = null, osmNets = null, plans = null, buildings = null, themes = null;
const activeInd = () => statInd;
// vienetas po skaičiaus: „55,6 / 1000 gyv.“, „2 411 €/mėn.“
const withUnit = (v, u) => fmt(v, 1) + (u ? (/^\d/.test(u) ? ' / ' : ' ') + u : '');
function setInd(ind) { statInd = ind ? { ...ind, prop: '_sc' } : null; if (ind) elections?.off(); applyStats(); scheduleDots(); }
// rinkimai – atskiras meniu; įjungus rinkimus statistika išvaloma (ir atvirkščiai)
function initElections() {
  elections = Elections({
    map, root: $('#elPanel'), dockEl: $('#elLegend'), pollRoot: $('#pollPanel'), savFeatures: () => data.savivaldybes.features,
    showCard: html => { cardFeature = null; setSel(null); showCard(html); },
    beforeLayer: 'seniunijos-line', onActivate: () => { if (statInd) clearStats(); }
  });
}
// seniūnijų gyventojai (2021 m. surašymas, iš 1 km gardelės) – ta pačia tvarka kaip data.seniunijos
let SEN_POP = null;
const loadSenPop = () => SEN_POP ? Promise.resolve(SEN_POP) : fetch('data/tem/gyventojai-seniunijos.json?v=' + (window.APP_V || '')).then(r => r.json()).then(a => (SEN_POP = a)).catch(() => null);
function setLevel(l) { $('#statLevel').value = l; $('#catLevel').value = l; }

function initStats() {
  const getLevel = () => $('#statLevel').value;
  catalog = StatCatalog({
    root: $('#statCatalog'), base: C.statBase || 'data/stat/', getLevel, setLevel,
    onChange: ind => { if (ind) presets.reset(); setInd(ind); }
  });
  presets = StatPresets({
    root: $('#statPresets'), getLevel,
    setLevel: l => { setLevel(l); catalog.levelChanged(); },
    onChange: ind => { if (ind) catalog.reset(); setInd(ind); },
    custom: { grid: {
      show: on => themes?.toggle('pop', on),
      // seniūnijų tankis iš 1 km gardelės (scripts/gyventojai-seniunijos.py)
      senValues: async (mode) => { await loadSenPop(); const m = new Map();
        data.seniunijos.features.forEach((f, i) => { const v = f.properties.gap ? f.properties.pop2021 : SEN_POP?.[i], a = f.properties.plotas_km2; if (v != null && (a || mode === 'pop')) m.set(f.properties._k, mode === 'pop' ? Math.round(v) : Math.round(v / a * 10) / 10); }); return m; }
    } }
  });
  catalog.ready.then(c => { if (c) $$('.statCatN').forEach(x => x.textContent = c.n.toLocaleString('lt-LT')); });
}
function levelChanged(l) {
  setLevel(l);
  presets.levelChanged(); catalog.levelChanged(); // aktyvus rodiklis perskaičiuojamas ir iškviečia applyStats
  if (!presets.active() && !catalog.active()) applyStats();
}
function clearStats() { presets.reset(); catalog.reset(); setInd(null); }
function openCatalog(on) {
  $('#catPanel').hidden = !on;
  if (on) { if (drawOpen) openDraw(false); $$('.menu-item.open').forEach(it => { it.classList.remove('open'); it.querySelector('.menu-btn').setAttribute('aria-expanded', 'false'); }); $('#catPanel .sc-q')?.focus(); }
}

// rodiklio reikšmes surašo į pasirinkto lygio objektų savybę _sc
function writeStatValues(lvl) {
  for (const l of ORDER) for (const f of data[l].features) { delete f.properties._sc; delete f.properties._col; }
  if (statInd) for (const f of data[lvl].features) {
    const p = f.properties;
    const key = statInd.regMode ? (p.name === 'Vilniaus apskritis' ? 'LT01' : 'LT02') : p._k;
    const v = statInd.values.get(key);
    if (v != null) p._sc = v;
  }
  map.getSource(lvl)?.setData(data[lvl]);
}

// Spalvos – ColorScale (src/color-scale.js): tolydus gradientas arba klasės, nustatymai įsimenami kiekvienam rodikliui.
let statCtx = null, statScale = null;
const fmtL = v => fmt(v, Math.abs(v) < 1 ? 3 : Math.abs(v) < 10 ? 2 : Math.abs(v) < 1000 ? 1 : 0);

function applyStats() {
  const lvl = $('#statLevel').value, ind = activeInd();
  writeStatValues(lvl);
  for (const l of ORDER) { map.setPaintProperty(l + '-fill', 'fill-color', 'rgba(0,0,0,0)'); setVis(l + '-nodata', false); }
  const leg = $('#statLegend'), top = $('#statTop');
  statCtx = null; statScale = null;
  if (!ind) { leg.hidden = top.hidden = true; ColorScale.close(); update3d(); updateStatLabels(); return; }
  $('#lyr-' + lvl).checked = true; syncAdminVisibility();
  setVis(lvl + '-nodata', true); // be duomenų – pilkas brūkšniavimas
  const vals = data[lvl].features.map(f => f.properties[ind.prop]).filter(v => v != null).sort((a, b) => a - b);
  const div = !!(ind.diverging && vals.length && vals[0] < 0 && vals[vals.length - 1] > 0);
  leg.hidden = false;
  $('#statTitle').textContent = ind.label;
  $('#statSub').textContent = [ind.sub, ind.period].filter(Boolean).join(' · ');
  $('#statSub').hidden = !$('#statSub').textContent;
  if (!vals.length) {
    $('#statScale').innerHTML = ''; $('#statScaleBtn').hidden = true;
    $('#statClasses').innerHTML = '<li><i class="nodata"></i><span>Nėra duomenų</span></li>';
    $('#statSrc').textContent = 'Šiam lygiui ir pasirinkimui duomenų nėra.';
    top.hidden = true; ColorScale.close(); return;
  }
  $('#statScaleBtn').hidden = false;
  const kind = div ? 'div' : 'seq';
  const key = 'stat:' + (ind.id || ind.label) + (div ? ':d' : '');
  const defaults = () => ColorScale.defaults(vals, kind);
  statCtx = { lvl, ind, vals, kind, key, defaults, settings: { ...defaults(), ...(ColorScale.store.get(key) || {}) } };
  paintStats();
  $('#statSrc').textContent = (ind.lt != null ? `Lietuva: ${withUnit(ind.lt, ind.unit)}. `.replace('.. ', '. ') : '') + 'Šaltinis: ' + ind.source + '.' + fresh('stat') + (div ? ' Raudona – mažėjimas, mėlyna – augimas.' : '');
  const best = [...data[lvl].features].filter(f => f.properties[ind.prop] != null)
    .sort((a, b) => b.properties[ind.prop] - a.properties[ind.prop]).slice(0, 5);
  const mx = Math.max(...best.map(f => Math.abs(f.properties[ind.prop]))) || 1;
  top.innerHTML = '<li class="th"><span>Didžiausios reikšmės</span></li>' + best.map(f => `<li><span>${esc(f.properties.name)}</span><b>${fmt(f.properties[ind.prop], 1)}</b><i style="width:${(Math.abs(f.properties[ind.prop]) / mx * 100).toFixed(1)}%"></i></li>`).join('');
  top.hidden = false;
  ColorScale.retarget(statTarget());
}

// nuspalvina pagal statCtx.settings ir perpiešia legendą
function paintStats() {
  const c = statCtx; if (!c) return;
  const { lvl, ind, vals, kind, settings: s } = c;
  const sc = statScale = ColorScale.build(vals, s, kind, { lt: ind.lt });
  for (const f of data[lvl].features) { const v = f.properties[ind.prop]; if (v != null) f.properties._col = sc.colorOf(v); else delete f.properties._col; }
  map.getSource(lvl)?.setData(data[lvl]);
  map.setPaintProperty(lvl + '-fill', 'fill-color', ['coalesce', ['get', '_col'], 'rgba(0,0,0,0)']);
  map.setPaintProperty(lvl + '-fill', 'fill-opacity', ['case', ['boolean', ['feature-state', 'hover'], false], Math.min(1, s.opacity + 0.18), s.opacity]);
  const items = data[lvl].features.filter(f => f.properties[ind.prop] != null).map(f => ({ v: f.properties[ind.prop], name: f.properties.name }));
  ColorScale.legend($('#statScale'), sc, { fmt: fmtL, unit: ind.unit && !/^\d/.test(ind.unit) ? ind.unit : '', items,
    onBreaks: br => { c.settings = { ...c.settings, method: 'custom', breaks: br, n: br.length + 1 }; ColorScale.store.set(c.key, c.settings); paintStats(); ColorScale.retarget(statTarget()); } });
  const missing = data[lvl].features.length - vals.length;
  const rng = q => q.min === q.max ? withUnit(q.min, ind.unit) : `${fmt(q.min, 1)} – ${withUnit(q.max, ind.unit)}`;
  $('#statClasses').innerHTML = (s.mode === 'class' ? [...sc.classes].filter(q => q.n).reverse().map(q => `<li><i style="background:${q.color}"></i><span>${esc(rng(q))}</span><small>${q.n}</small></li>`).join('') : '')
    + (missing ? `<li><i class="nodata"></i><span>Nėra duomenų</span><small>${missing}</small></li>` : '');
  $('#statClasses').hidden = !$('#statClasses').innerHTML;
  update3d(); statExtras(); updateStatLabels();
}
// ---------- užrašai ant žemėlapio (pavadinimas ir (ar) reikšmė kiekvienoje teritorijoje) ----------
let statLbl = ''; try { statLbl = localStorage.getItem('ltz-stat-lbl') || ''; } catch { }
const lblPts = new WeakMap();
const shortName = n => String(n || '').replace(' savivaldybė', '').replace(' rajono', ' r.').replace(' miesto', ' m.').replace(' seniūnija', '').replace(' apskritis', ' apskr.');
function fmtStatShort(v, ind) {
  const u = ind?.unit || '', pct = u === '%' || /proc/.test(u), plus = ind?.diverging && v > 0 ? '+' : '';
  const a = Math.abs(v), d = a < 10 ? (a < 1 ? 2 : 1) : a < 100 ? 1 : 0;
  const num = a >= 100000 ? fmt(v / 1000, 0) + ' tūkst.' : fmt(v, d);
  return plus + num + (pct ? ' %' : u && u.length <= 6 && !/^\d/.test(u) && !/asmen|gyv\./.test(u) ? ' ' + u : '');
}
function updateStatLabels() {
  const c = statCtx, id = 'stat-lbl';
  if (!c || !statLbl) { if (map.getLayer(id)) map.removeLayer(id); return; }
  const fs = [];
  for (const f of data[c.lvl].features) {
    const v = f.properties[c.ind.prop]; if (v == null) continue;
    let pt = lblPts.get(f); if (!pt) { try { pt = turf.pointOnFeature(f).geometry.coordinates; } catch { continue; } lblPts.set(f, pt); }
    const n = shortName(f.properties.name), val = fmtStatShort(v, c.ind);
    fs.push({ type: 'Feature', geometry: { type: 'Point', coordinates: pt }, properties: { t: statLbl === 'v' ? val : statLbl === 'n' ? n : n + '\n' + val, k: -Math.abs(v) } });
  }
  const fc = { type: 'FeatureCollection', features: fs };
  if (map.getSource(id)) map.getSource(id).setData(fc); else map.addSource(id, { type: 'geojson', data: fc });
  if (!map.getLayer(id)) map.addLayer({ id, type: 'symbol', source: id,
    layout: { 'text-field': ['get', 't'], 'text-font': ['Noto Sans Medium'], 'symbol-sort-key': ['get', 'k'], 'text-padding': 2, 'text-max-width': 8, 'text-line-height': 1.1,
      'text-size': c.lvl === 'seniunijos' ? ['interpolate', ['linear'], ['zoom'], 7, 9, 10, 12] : c.lvl === 'apskritys' ? 14 : ['interpolate', ['linear'], ['zoom'], 6, 10, 9, 14], 'text-pitch-alignment': 'viewport' },
    paint: { 'text-color': '#16181d', 'text-halo-color': 'rgba(255,255,255,.92)', 'text-halo-width': 1.6 } });
  else map.setLayoutProperty(id, 'text-size', c.lvl === 'seniunijos' ? ['interpolate', ['linear'], ['zoom'], 7, 9, 10, 12] : c.lvl === 'apskritys' ? 14 : ['interpolate', ['linear'], ['zoom'], 6, 10, 9, 14]);
  try { map.moveLayer(id); } catch { }
}
// legendoje: užrašų pasirinkimas ir paveikslėlio dalinimuisi mygtukas
function statExtras() {
  const btn = $('#stat3dBtn'); if (!btn || $('#statExtra')) return;
  const box = document.createElement('div'); box.id = 'statExtra'; box.className = 'stat-extra';
  box.innerHTML = `<label><span>Užrašai</span><select aria-label="Užrašai ant žemėlapio">
      <option value="">nerodyti</option><option value="v">reikšmės</option><option value="nv">pavadinimai ir reikšmės</option><option value="n">pavadinimai</option></select></label>
    <button type="button" class="cs-btn share-img-btn" title="Paruošti gražų paveikslėlį socialiniams tinklams">Paveikslėlis dalinimuisi</button>`;
  (btn.closest('.leg-head') || btn.parentElement).after(box);
  const sel = box.querySelector('select'); sel.value = statLbl;
  sel.onchange = () => { statLbl = sel.value; try { localStorage.setItem('ltz-stat-lbl', statLbl); } catch { } updateStatLabels(); document.dispatchEvent(new CustomEvent('stat-lbl')); };
  box.querySelector('.share-img-btn').onclick = () => openShareImage();
}
async function openShareImage() {
  if (!statCtx) return;
  await (window.ltLazy ? ltLazy.need('share-image') : Promise.resolve()).catch(() => { });
  window.ShareImage?.open({
    map, esc, fmt, fmtStatShort, shortName,
    ctx: () => statCtx && { ...statCtx, scale: statScale, title: statCtx.ind.label, sub: [statCtx.ind.sub, statCtx.ind.period].filter(Boolean).join(' · '), source: statCtx.ind.source || '', unit: statCtx.ind.unit || '' },
    labels: { get: () => statLbl, set: v => { statLbl = v; const sel = $('#statExtra select'); if (sel) sel.value = v; updateStatLabels(); } },
    d3: { get: () => stat3d, set: on => toggle3d(on), k: { get: () => stat3dK, set: v => { stat3dK = v; const i = $('#stat3dK input'); if (i) { i.value = v; i.dispatchEvent(new Event('input')); } else update3d(); } } },
    border: async () => { try { return await map.getSource('valstybe')?.getData?.(); } catch { return null; } }
  });
}

// 3D stulpeliai: teritorijos iškyla pagal |reikšmę| (aukštis normuotas pagal didžiausią), spalva – ta pati skalė
let stat3d = false; try { stat3d = localStorage.getItem('ltz-stat3d') === '1'; } catch { }
const STAT3D_H = { seniunijos: 20000, savivaldybes: 45000, apskritys: 80000 };
// 3D režime ribų linijos (valstybės, apskričių, savivaldybių, seniūnijų) slepiamos – jos guli ant žemės ir „perkerta“ stulpelius
let in3d = false; // 3D stulpeliai įjungti – ribų linijos slepiamos (syncAdminVisibility tai gerbia)
function lines3d(hide) { if (in3d === hide) return; in3d = hide; syncAdminVisibility(); }
let stat3dK = 1; try { stat3dK = +localStorage.getItem('ltz-stat3d-k') || 1; } catch { }
function update3d() {
  const id = 'stat-3d', c = statCtx, btn = $('#stat3dBtn');
  btn?.setAttribute('aria-pressed', String(!!stat3d)); btn?.classList.toggle('on', !!stat3d);
  let hk = $('#stat3dK');
  if (!hk && btn) {
    hk = document.createElement('label'); hk.id = 'stat3dK'; hk.className = 'stat3d-k';
    hk.innerHTML = '<span>Stulpelių aukštis</span><input type="range" min="0.2" max="4" step="0.1" aria-label="Stulpelių aukštis"><output></output>';
    (btn.closest('.leg-head') || btn.parentElement).after(hk);
    const inp = hk.querySelector('input'); inp.value = stat3dK; hk.querySelector('output').textContent = '×' + (+stat3dK).toFixed(1);
    inp.oninput = () => { stat3dK = +inp.value; hk.querySelector('output').textContent = '×' + stat3dK.toFixed(1); try { localStorage.setItem('ltz-stat3d-k', stat3dK); } catch { } update3d(); };
  }
  if (hk) hk.hidden = !(stat3d && c);
  for (const l of [id]) if (map.getLayer(l) && (!stat3d || !c || map.getLayer(l).source !== c.lvl)) map.removeLayer(l);
  lines3d(!!(stat3d && c));
  if (!stat3d || !c) return;
  const max = Math.max(...c.vals.map(v => Math.abs(v))) || 1;
  if (!map.getLayer(id)) { map.addLayer({ id, type: 'fill-extrusion', source: c.lvl, filter: ['has', '_sc'], paint: {} }, map.getLayer(c.lvl + '-line') ? c.lvl + '-line' : undefined); if (map.getPitch() < 30) map.easeTo({ pitch: 55, duration: 800 }); }
  map.setPaintProperty(id, 'fill-extrusion-color', ['coalesce', ['get', '_col'], '#888']);
  // neigiamos reikšmės – „duobės“: visa Lietuva pakeliama į plokštikalnę (nulio lygis = didžiausio neigiamo gylis),
  // teigiamos kyla virš jos, neigiamos įsmenga žemiau (nulio lygį rodo artimų nuliui teritorijų aukštis ir legendos užrašas)
  const Hm = (STAT3D_H[c.lvl] || 40000) * stat3dK, mn = Math.min(0, ...c.vals), mxv = Math.max(0, ...c.vals);
  const neg = mn < 0, zero = neg ? -mn / max * Hm : 0;
  map.setPaintProperty(id, 'fill-extrusion-height', neg
    ? ['max', Hm * 0.01, ['+', zero, ['*', ['/', ['to-number', ['get', '_sc']], max], Hm]]]
    : ['*', ['/', ['abs', ['to-number', ['get', '_sc']]], max], Hm]);

  map.setPaintProperty(id, 'fill-extrusion-opacity', 0.92);
  map.setPaintProperty(id, 'fill-extrusion-vertical-gradient', true);
  map.setPaintProperty(c.lvl + '-fill', 'fill-opacity', 0);
}
function toggle3d(on = !stat3d) {
  stat3d = on; try { localStorage.setItem('ltz-stat3d', on ? '1' : '0'); } catch { }
  if (on) { map.easeTo({ pitch: Math.max(map.getPitch(), 55), duration: 800 }); update3d(); }
  else { update3d(); if (statCtx) paintStats(); map.easeTo({ pitch: 0, bearing: 0, duration: 600 }); }
}

function statTarget() {
  const c = statCtx; if (!c) return null;
  return {
    key: c.key, title: c.ind.label, kind: c.kind, lt: c.ind.lt, minVal: c.vals[0], settings: c.settings, defaults: c.defaults,
    fmt: fmtL, autoLo: () => c.vals[0], autoHi: () => c.vals[c.vals.length - 1], currentBreaks: () => statScale?.breaks || [],
    onChange: s => { c.settings = s; paintStats(); },
    exportPNG: () => ColorScale.exportPNG(map, { title: c.ind.label, sub: [c.ind.sub, c.ind.period, LEVELS[c.lvl].label === 'Seniūnija' ? 'seniūnijos' : LEVELS[c.lvl].label === 'Savivaldybė' ? 'savivaldybės' : 'apskritys'].filter(Boolean).join(' · '),
      source: 'Šaltinis: ' + c.ind.source, sc: statScale, fmt: fmtL, unit: c.ind.unit, name: (c.ind.label || 'zemelapis').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 60) })
      .catch(() => alert('Nepavyko išsaugoti paveikslėlio. Pabandyk kitą pagrindą (pvz. „Šviesus“) – kai kurios plytelės neleidžia eksportuoti.'))
  };
}

// ---------- matomumas ----------
function setVis(id, on) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); }
// ribų spalvos: ant tamsių pagrindų (ortofoto, tamsus) – šviesios linijos
function themeLines(base) {
  const darkBg = /^(sat|ltort|dark)$/.test(base);
  const colors = darkBg ? { seniunijos: '#d9dbe4', savivaldybes: '#ffffff', apskritys: '#ffd23f' } : { seniunijos: '#6b6f80', savivaldybes: '#14110f', apskritys: '#1d2bd8' };
  for (const l of ORDER) for (const id of [l + '-line', l + '-dline']) if (map.getLayer(id)) map.setPaintProperty(id, 'line-color', colors[l]);
  for (const id of ['valstybe-line', 'valstybe-dline']) if (map.getLayer(id)) map.setPaintProperty(id, 'line-color', darkBg ? '#ff5a4f' : '#c1121f');
  const pc = parcelColor(base);
  (parcelParts || []).forEach((_, i) => {
    if (map.getLayer('parcels-line-' + i)) map.setPaintProperty('parcels-line-' + i, 'line-color', pc);
    if (map.getLayer('parcels-fill-' + i)) map.setPaintProperty('parcels-fill-' + i, 'fill-color', pc);
  });
  (parcelOverview || []).forEach((_, i) => {
    if (map.getLayer('parcels-oline-' + i)) map.setPaintProperty('parcels-oline-' + i, 'line-color', pc);
    if (map.getLayer('parcels-ofill-' + i)) map.setPaintProperty('parcels-ofill-' + i, 'fill-color', pc);
  });
}
// sklypų ribos: ant tamsių pagrindų balta, ant šviesių – elektrinė violetinė
function parcelColor(base = $('#baseSeg button.on')?.dataset.base) { return /^(sat|ltort|dark)$/.test(base) ? '#ffffff' : '#7a1cff'; }
// Mėlynas taškelis ant meniu mygtuko, kai tame meniu kas nors įjungta (valstybės siena – ne sluoksnis, neskaičiuojama).
function updateMenuDots() {
  document.querySelectorAll('.menu-item').forEach(mi => {
    const drop = mi.querySelector('.drop'), btn = mi.querySelector('.menu-btn'); if (!drop || !btn) return;
    // jungikliai, rūšių mygtukai (darželiai, mokyklos…) ir apklausų mygtukas; antriniai nustatymai (.no-dot) neskaičiuojami
    let on = [...drop.querySelectorAll('input[type=checkbox]:checked')].some(i => i.id !== 'lyr-valstybe' && !i.closest('.no-dot'))
      || !!drop.querySelector('.tem-chip.on, #pollBtn.on');
    if (mi.id === 'statMenu' && statInd) on = true;
    btn.classList.toggle('has-on', on);
    btn.title = on ? 'Šiame meniu yra įjungtų sluoksnių' : '';
  });
}
let dotRaf = 0;
const scheduleDots = () => { cancelAnimationFrame(dotRaf); dotRaf = requestAnimationFrame(updateMenuDots); };
document.addEventListener('change', scheduleDots, true);
document.addEventListener('click', () => setTimeout(scheduleDots, 50), true);
setInterval(updateMenuDots, 2000); // programiškai pakeistiems jungikliams
window.syncAdminVisibility = () => syncAdminVisibility();
window.themeLines = b => themeLines(b);
window.currentBase = () => document.querySelector('#baseSeg button.on')?.dataset.base;
function syncAdminVisibility() {
  // istorijos režime (praeities metai) ar įjungus tarpukario ribas dabartinės ribos nerodomos – kad nesimaišytų
  const hide = document.body.classList.contains('hist-past') || !!window.ltHideModern?.();
  const hl = hide || in3d; // 3D režime ribos guli ant žemės ir matosi kiaurai stulpelius – slepiamos
  setVis('valstybe-line', !hl && $('#lyr-valstybe').checked); setVis('valstybe-dline', !hl && $('#lyr-valstybe').checked);
  for (const l of ORDER) { const on = !hide && $('#lyr-' + l).checked; setVis(l + '-line', on && !in3d); setVis(l + '-dline', on && !in3d); setVis(l + '-fill', on); }
  const off = $('#lyr-official').checked;
  for (const [key, url] of Object.entries(C.official)) {
    if (off && !map.getSource('off-' + key)) { // įkeliama tik įjungus
      map.addSource('off-' + key, { type: 'vector', url: 'pmtiles://' + new URL(url, document.baseURI).href, attribution: '© Registrų centras (CC BY 4.0)' });
      map.addLayer({ id: 'off-' + key, type: 'line', source: 'off-' + key, 'source-layer': key,
        paint: { 'line-color': '#c1121f', 'line-width': key === 'counties' ? 2 : key === 'municipalities' ? 1.3 : 0.6, 'line-dasharray': [3, 2] } }, 'sel-line');
    }
    setVis('off-' + key, off);
  }
}
// ---------- sluoksnių tvarka: plotai apačioje, linijos virš jų, taškai ir užrašai viršuje ----------
// Naudotojas legendoje gali kelti (▲) ar nuleisti (▼) sluoksnių grupę – tai turi viršų prieš automatinę tvarką.
const STACK_SKIP = /^(bg|base-|topo-|relief$|hillshade$)/, STACK_TOP = /^(sel-line|mrg-|dr-|td-)/;
const TIER = { fill: 0, raster: 0, heatmap: 0, 'fill-extrusion': 0, 'color-relief': 0, hillshade: 0, line: 1, circle: 2, symbol: 2 };
let stacking = false, stackT = 0;
function restack() {
  if (stacking || !map.isStyleLoaded?.()) return;
  const all = map.getStyle().layers, top = all.filter(l => STACK_TOP.test(l.id)).map(l => l.id);
  const mid = all.filter(l => !STACK_SKIP.test(l.id) && !STACK_TOP.test(l.id));
  const key = l => { const r = window.LegendDock?.rankOf(l) || 0; const t = /^hist-/.test(l.id) ? 0.5 : (TIER[l.type] ?? 1); return r > 0 ? 10 + r : r < 0 ? -1 + t / 10 : t; };
  const want = mid.map((l, i) => [l, key(l), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0].id);
  const cur = mid.map(l => l.id);
  if (want.every((id, i) => id === cur[i])) return;
  stacking = true;
  try { for (let i = want.length - 1; i >= 0; i--) map.moveLayer(want[i], want[i + 1] || top[0]); } catch (e) { console.warn('restack', e); }
  stacking = false;
}
const restackSoon = () => { clearTimeout(stackT); stackT = setTimeout(restack, 60); };
document.addEventListener('legend-order', restackSoon);

// Gyvenamosios vietovės ir gatvės (RC adresų registras per govlt/national-boundaries)
function toggleRcExtra() {
  const gv = $('#lyr-gyvvietes').checked, gt = $('#lyr-gatves').checked;
  const src = (id, url) => { if (!map.getSource(id)) map.addSource(id, { type: 'vector', url: 'pmtiles://' + new URL(url, document.baseURI).href, attribution: '© Registrų centras (CC BY 4.0)' }); };
  // kelių ir gatvių danga – tikri važiuojamosios dalies plotai (GRPK 1:10 000), matosi plotis
  const kd = $('#lyr-danga')?.checked;
  if (kd && !map.getLayer('kd-fill')) {
    src('rc-kd', 'data/rc/keliu-danga.pmtiles');
    map.addLayer({ id: 'kd-fill', type: 'fill', source: 'rc-kd', 'source-layer': 'r', minzoom: 13,
      paint: { 'fill-color': ['step', ['get', 'w'], '#b9b2a6', 4, '#9f978a', 6, '#857d71', 8, '#6b6458', 11, '#4f4a42'], 'fill-opacity': 0.75 } }, 'sel-line');
    map.addLayer({ id: 'kd-line', type: 'line', source: 'rc-kd', 'source-layer': 'r', minzoom: 13,
      paint: { 'line-color': '#3d3a35', 'line-width': 0.5, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15, 0.6] } }, 'sel-line');
    map.addLayer({ id: 'kd-label', type: 'symbol', source: 'rc-kd', 'source-layer': 'r', minzoom: 16.5, filter: ['>', ['get', 'a'], 150],
      layout: { 'text-field': ['concat', '≈', ['to-string', ['get', 'w']], ' m'], 'text-font': ['Noto Sans Regular'], 'text-size': 10, 'symbol-placement': 'point', 'text-padding': 8 },
      paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,0,0,.65)', 'text-halo-width': 1.2 } });
  }
  for (const id of ['kd-fill', 'kd-line', 'kd-label']) setVis(id, !!kd);  // spalvas ir užrašus valdo „Keliai ir gatvės“ (osm-roads.js)
  if (gv && !map.getLayer('gyv-fill')) {
    src('rc-gyv', C.residential);
    map.addLayer({ id: 'gyv-fill', type: 'fill', source: 'rc-gyv', 'source-layer': 'residential_areas', paint: { 'fill-color': '#f4a261', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.18, 15, 0.06] } }, 'sel-line');
    map.addLayer({ id: 'gyv-line', type: 'line', source: 'rc-gyv', 'source-layer': 'residential_areas', paint: { 'line-color': '#e76f51', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 15, 1.6] } }, 'sel-line');
  }
  if (gt && !map.getLayer('gat-line')) {
    src('rc-gat', C.streets);
    map.addLayer({ id: 'gat-case', type: 'line', source: 'rc-gat', 'source-layer': 'streets', minzoom: 12,
      paint: { 'line-color': 'rgba(0,0,0,.55)', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 2, 17, 5.5] } }, 'sel-line');
    map.addLayer({ id: 'gat-line', type: 'line', source: 'rc-gat', 'source-layer': 'streets', minzoom: 12,
      paint: { 'line-color': '#6a4c93', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.8, 17, 3], 'line-opacity': 0.85 } }, 'sel-line');
  }
  // gatvių pavadinimai – pasirinktinai (nuo 14 mastelio, išilgai gatvės)
  const gl = gt && $('#lyr-gatves-lbl')?.checked;
  if (gl && !map.getLayer('gat-label')) {
    map.addLayer({ id: 'gat-label', type: 'symbol', source: 'rc-gat', 'source-layer': 'streets', minzoom: 14,
      layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'full_name'], ['get', 'name']], 'text-font': ['Noto Sans Medium'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10.5, 17, 13.5], 'text-max-angle': 35, 'symbol-spacing': 320, 'text-padding': 4, 'text-letter-spacing': 0.02 },
      paint: { 'text-color': '#2b2140', 'text-halo-color': 'rgba(255,255,255,.92)', 'text-halo-width': 1.6 } });
  }
  for (const id of ['gyv-fill', 'gyv-line']) setVis(id, gv);
  for (const id of ['gat-line', 'gat-case']) setVis(id, gt);
  setVis('gat-label', !!gl);
  const lr = $('#lyr-gatves-lbl')?.closest('label'); if (lr) lr.hidden = true;  // valdoma legendoje
  if (false) LegendDock.set('gat', { match: '^gat-', title: 'Gatvės', html: `<div class="osmr-opts"><label><input type="checkbox" data-gat-lbl ${$('#lyr-gatves-lbl').checked ? 'checked' : ''}> Gatvių pavadinimai <small>matoma priartinus</small></label></div>`,
    about: 'Gatvių ašys iš adresų registro (Registrų centras, CC BY 4.0). Kategorijos ir takai – sluoksnis „Keliai pagal kategoriją“, tikras plotis – „Kelių ir gatvių danga“.' });
  else LegendDock.remove('gat');
  rcExtraTheme();
}
// kelių dangos spalva ir užrašai – pasirenkama legendoje
const KD_COL = { pilka: ['Pilka pagal plotį', null], tamsi: ['Asfalto tamsi', '#3f3f46'], sviesi: ['Šviesi', '#f1f3f5'], geltona: ['Geltona', '#ffd43b'], oranzine: ['Oranžinė', '#ff922b'], kontur: ['Tik kontūras', null] };
let kdSt = { col: 'pilka', lbl: true };
try { kdSt = { ...kdSt, ...JSON.parse(localStorage.getItem('ltz-kd') || '{}') }; } catch {}
function kdStyle() {
  if (!map.getLayer('kd-fill')) return;
  const c = KD_COL[kdSt.col] ? kdSt.col : 'pilka', k = c === 'kontur';
  map.setPaintProperty('kd-fill', 'fill-color', KD_COL[c][1] || ['step', ['get', 'w'], '#b9b2a6', 4, '#9f978a', 6, '#857d71', 8, '#6b6458', 11, '#4f4a42']);
  map.setPaintProperty('kd-fill', 'fill-opacity', k ? 0 : c === 'pilka' ? 0.75 : 0.85);
  map.setPaintProperty('kd-line', 'line-color', k ? '#ffd43b' : '#3d3a35');
  map.setPaintProperty('kd-line', 'line-width', k ? ['interpolate', ['linear'], ['zoom'], 13, 0.8, 18, 2] : 0.5);
  map.setPaintProperty('kd-line', 'line-opacity', k ? 1 : ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15, 0.6]);
}
function kdLegend(on) {
  if (!on) return LegendDock.remove('kd');
  LegendDock.set('kd', { match: '^kd-', title: 'Kelių ir gatvių danga',
    html: `<div class="osmr-opts"><label>Spalva <select data-kd-col>${Object.entries(KD_COL).map(([k, v]) => `<option value="${k}" ${k === kdSt.col ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label>
      <label><input type="checkbox" data-kd-lbl ${kdSt.lbl ? 'checked' : ''}> Pločio užrašai <small>nuo 16,5 mast.</small></label></div>`,
    about: 'Tikri važiuojamosios dalies plotai iš GRPK (1:10 000, SSVA, CC BY 4.0); plotis apskaičiuotas iš ploto ir perimetro. Kategorijų čia nėra – jos sluoksnyje „Keliai pagal kategoriją“.' });
}
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches?.('[data-kd-col]')) { kdSt.col = t.value; kdStyle(); }
  else if (t.matches?.('[data-kd-lbl]')) { kdSt.lbl = t.checked; setVis('kd-label', kdSt.lbl && $('#lyr-danga').checked); }
  else if (t.matches?.('[data-gat-lbl]')) { $('#lyr-gatves-lbl').checked = t.checked; toggleRcExtra(); return; }
  else return;
  try { localStorage.setItem('ltz-kd', JSON.stringify(kdSt)); } catch {}
  kdLegend(true);
});
// gatvių ir vietovių spalvos pagal pagrindą: ant ortofoto ir tamsaus – ryškiai geltona su tamsiu apvadu
function rcExtraTheme(base = window.currentBase?.()) {
  setTimeout(() => window.ltRoadsTheme?.(), 0);
  const dark = /^(sat|ltort|dark)$/.test(base);
  if (map.getLayer('gat-line')) { map.setPaintProperty('gat-line', 'line-color', dark ? '#ffd60a' : '#6a4c93'); map.setPaintProperty('gat-line', 'line-opacity', dark ? 1 : 0.85);
    setVis('gat-case', $('#lyr-gatves').checked && /^(sat|ltort)$/.test(base)); }
  if (map.getLayer('gat-label')) { map.setPaintProperty('gat-label', 'text-color', dark ? '#ffffff' : '#2b2140'); map.setPaintProperty('gat-label', 'text-halo-color', dark ? 'rgba(0,0,0,.85)' : 'rgba(255,255,255,.92)'); }
  if (map.getLayer('gyv-line')) { map.setPaintProperty('gyv-line', 'line-color', dark ? '#ff9f1c' : '#e76f51'); map.setPaintProperty('gyv-fill', 'fill-color', dark ? '#ffb703' : '#f4a261'); }
}
function rcExtraClick(e) {
  const vis = id => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') === 'visible';
  const g = vis('gyv-fill') ? map.queryRenderedFeatures(e.point, { layers: ['gyv-fill'] })[0] : null;
  const b = [[e.point.x - 5, e.point.y - 5], [e.point.x + 5, e.point.y + 5]];
  const st = vis('gat-line') ? map.queryRenderedFeatures(b, { layers: ['gat-line'] })[0] : null;
  const kd = !st && vis('kd-fill') ? map.queryRenderedFeatures(e.point, { layers: ['kd-fill'] })[0] : null;
  if (kd) { showCard(`<p class="eyebrow">Kelio ar gatvės danga</p><h3>Plotis ≈ ${esc(String(kd.properties.w))} m</h3>${row('Dangos plotas', fmt(kd.properties.a) + ' m²')}
    <p class="note">Plotis įvertintas iš ploto kontūro (2 × plotas / perimetras) – tiesiose atkarpose tikslus, sankryžose – apytikslis. Šaltinis: GRPK (Registrų centras, 1:10 000), CC BY 4.0.</p>`); return; }
  if (st) showCard(`<p class="eyebrow">Gatvė</p><h3>${esc(st.properties.full_name || st.properties.name)}</h3>${g ? `<p class="muted">${esc(g.properties.name)}</p>` : ''}
    ${row('Gatvės kodas', esc(String(st.properties.code)))}<p class="note">Registrų centro adresų registras</p>`);
  else if (g) areaCard('gyv', g.properties, e.lngLat);
}
// ---------- gyvenamųjų ir kadastro vietovių kortelė: visa riba, gyventojai, Vikipedija, sudėjimas, brėžinys, paketai ----------
const unionGeoms = gs => {
  if (!gs.length) return null;
  let u = null;
  try { u = gs.length === 1 ? turf.feature(gs[0]) : turf.union(turf.featureCollection(gs.map(g => turf.feature(g)))); } catch (err) { console.warn('union', err); }
  return u?.geometry || null;
};
const onceIdle = () => new Promise(r => { map.once('idle', r); setTimeout(r, 4000); });
// gyvenamoji vietovė PMTiles plytelėse supjaustyta – surenkamos visos dalys; jei riba išeina už ekrano, žemėlapis atitraukiamas ir surenkama dar kartą
async function gyvGeom(code) {
  let g = null;
  for (let i = 0; i < 3; i++) {
    const fs = map.querySourceFeatures('rc-gyv', { sourceLayer: 'residential_areas', filter: ['==', ['get', 'code'], code] });
    g = unionGeoms(fs.map(f => f.geometry)); if (!g) return null;
    const [w, s, e, n] = turf.bbox(g), b = map.getBounds();
    if (w > b.getWest() && e < b.getEast() && s > b.getSouth() && n < b.getNorth()) return g;
    if (map.getZoom() < 8) return g;  // jau labai toli – ką turime
    map.fitBounds([[w, s], [e, n]], { padding: 80, duration: 0, maxZoom: map.getZoom() }); await onceIdle();
  }
  return g;
}
let KV_DATA = null;
const kvGeom = async kodas => {
  KV_DATA ||= fetch('data/tem/kadastro-vietoves.gz.json?v=' + (window.APP_V || '')).then(async r => JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text())).catch(() => (KV_DATA = null));
  const d = await KV_DATA; return d?.features.find(f => String(f.properties.kodas) === String(kodas))?.geometry || null;
};
const GYV_TIPAI = { 'm.': 'miestas', 'mstl.': 'miestelis', 'k.': 'kaimas', 'vs.': 'viensėdis', 'gyv.': 'gyvenvietė' };
// Vikipedija: straipsnis ieškomas aplink vietovės centrą (geopaieška), pavadinimas turi sutapti su vietovės vardo pradžia
async function wikiFor(name, ll) {
  const stem = name.replace(/\s+(m\.|mstl\.|k\.|vs\.|gyv\.)$/, '').split(/[\s-]/)[0];
  const st = stem.slice(0, Math.max(4, Math.min(stem.length - 2, 6))).toLowerCase();
  const api = 'https://lt.wikipedia.org/w/api.php?origin=*&format=json&';
  const geo = await fetch(api + `action=query&list=geosearch&gscoord=${ll[1]}|${ll[0]}&gsradius=10000&gslimit=50`).then(r => r.json());
  // tik straipsniai, kurių pavadinimo pirmas žodis prasideda vietovės vardu ir kurie nėra apie ežerą, tvenkinį, piliakalnį ir pan.
  const NOT = /tvenkin|ežer|upė|upel|piliakaln|bažnyč|koplyč|mokykl|kapin|dvar|park|stot|hidroelektr|mišk|draustin|pilkap|alkakaln|kalnas|kalva|tiltas|malūn|gimnazij|parapij|seniūnij|apylink|klebonij|muziej|pėdsak|akmuo|ąžuol|pušis|liepa|šaltin|kūdr|pelk|raist|bala|pievos|telšių|gatvė/i;
  const hits = (geo.query?.geosearch || []).filter(x => x.title.split(/[\s(]/)[0].toLowerCase().startsWith(st) && !NOT.test(x.title)).slice(0, 6);
  if (!hits.length) return null;
  const q = await fetch(api + `action=query&prop=extracts|pageimages|info&exintro=1&explaintext=1&exsentences=4&exlimit=max&piprop=thumbnail&pithumbsize=320&inprop=url&pageids=${hits.map(h => h.pageid).join('|')}`).then(r => r.json());
  const pages = q.query?.pages || {};
  // straipsnio pradžia turi sakyti, kad tai gyvenamoji vietovė (to paties tipo – pirmenybė)
  const want = { 'k.': 'kaim', 'm.': 'mi(?:estas|est)', 'mstl.': 'miestel', 'vs.': 'viensėd', 'gyv.': 'gyvenviet' }[(name.match(/\S+$/) || [''])[0]];
  const isPlace = t => /\b(kaimas|miestas|miestelis|viensėdis|gyvenvietė|vienkiemis|kurortas|kaimo|miesto)\b/i.test(t.slice(0, 220));
  const ordered = hits.map(h => pages[h.pageid]).filter(Boolean);
  const pg = ordered.find(p => want && new RegExp(want, 'i').test((p.extract || '').slice(0, 220))) || ordered.find(p => isPlace(p.extract || ''));
  if (!pg) return null;
  return { title: pg.title, text: pg.extract || '', url: pg.fullurl || 'https://lt.wikipedia.org/?curid=' + pg.pageid, img: pg.thumbnail?.source };
}
async function areaCard(kind, props, lngLat) {
  const isG = kind === 'gyv', key = isG ? 'g:' + props.code : 'kv:' + props.kodas;
  const name = isG ? props.name : 'Kadastro vietovė ' + props.kodas;
  const tip = isG ? GYV_TIPAI[(props.name.match(/\S+$/) || [''])[0]] : '';
  showCard(`<p class="eyebrow">${isG ? 'Gyvenamoji vietovė' + (tip ? ' · ' + tip : '') : 'Kadastro vietovė'}</p><h3>${esc(isG ? props.name : props.kodas)}</h3>
    <div id="arWhere"></div><div id="arRows"><p class="hint">Skaičiuojama riba ir gyventojai…</p></div><div id="arWiki"></div>
    <div class="act-groups"><div class="act-g"><span class="act-l">Ribos ir plotas</span><div class="btnrow">
      <button data-act="merge" title="Pridėti prie sudedamo ploto ir spausti kitas teritorijas">Sudėti su kitomis</button>
      <button data-act="areaDraw" title="Nukopijuoti ribą į brėžinius – galėsi tempti kampus, karpyti, sujungti">Išsaugoti kaip brėžinį</button></div></div></div>
    <div id="arPkgs"></div>
    <p class="src">${isG ? 'Registrų centro adresų registras (CC BY 4.0). Pavadinimas – kilmininko linksniu, kaip registre. Gyvenamųjų vietovių ribos dengia beveik visą Lietuvą – kaimo vietovei priklauso ir aplinkiniai laukai bei miškai.' : 'Kadastro vietovė – teritorija, pagal kurią numeruojami žemės sklypai (pirmi 4 kadastro numerio skaitmenys). Ribos atkurtos iš sklypų, ~30 m tikslumu. © Registrų centras (CC BY 4.0).'}</p>`);
  const card = $('#cardBody');
  const geom = isG ? await gyvGeom(props.code) : await kvGeom(props.kodas);
  if (!card.contains($('#arRows'))) return;
  if (!geom) { $('#arRows').innerHTML = '<p class="note">Ribos nepavyko surinkti – priartink ir spausk dar kartą.</p>'; return; }
  const f = { type: 'Feature', properties: { name, _key: key, code: props.code, kodas: props.kodas }, geometry: geom };
  cardFeature = { lvl: 'area', f }; setSel(f);
  const area = turf.area(f);
  const sen = parentOf(f, 'seniunijos'), sav = parentOf(f, 'savivaldybes');
  $('#arWhere').innerHTML = `<p class="muted">${[sen && !sen.properties.gap ? sen.properties.name : '', sav?.properties.name || props.sav || ''].filter(Boolean).map(esc).join(' · ')}</p>`;
  try { await loadPopGrid(); } catch { }
  const est = populationIn(f), pop = Math.round(est.sum || 0);
  $('#arRows').innerHTML = `${row('Plotas', area > 1e6 ? fmt(area / 1e6, 2) + ' km²' : fmt(area / 1e4, 1) + ' ha')}
    ${pop ? row('Gyventojai ≈', fmt(pop < 50 ? pop : Math.round(pop / 10) * 10) + ` <small>(${est.grid ? '2021 m. surašymo 1 km gardelė' : 'pagal savivaldybės tankį'})</small>`) : row('Gyventojai', '<small>pagal 1 km gardelę – negyvenama</small>')}
    ${pop && area ? row('Tankis ≈', fmt(pop / (area / 1e6), 1) + ' gyv./km²') : ''}
    ${!isG ? row('Žemės sklypų', fmt(props.n)) + row('Sklypų plotas', fmt(props.ha) + ' ha') : row('Kodas', esc(String(props.code)))}
    ${est.grid && pop ? '<p class="hint">Gyventojai paskirstyti pagal tai, kokia 1 km kvadratų dalis patenka į ribą – mažoms vietovėms tai apytikslis įvertis.</p>' : ''}`;
  if (pkgs) $('#arPkgs').innerHTML = pkgs.buttons('admin', 'data-act-pkg');
  if (isG) wikiFor(props.name, turf.pointOnFeature(f).geometry.coordinates).then(w => {
    const el = $('#arWiki'); if (!el || !w || !card.contains(el)) return;
    el.innerHTML = `<div class="ar-wiki">${w.img ? `<img src="${esc(w.img)}" alt="${esc(w.title)}" loading="lazy">` : ''}<p><b>${esc(w.title)}</b> – ${esc(w.text.replace(/^[^–-]*[–-]\s*/, '')).slice(0, 600)}</p>
      <p class="src"><a href="${esc(w.url)}" target="_blank" rel="noopener">Skaityti Vikipedijoje</a> · tekstas CC BY-SA 4.0</p></div>`;
  }).catch(() => { });
}
window.ltAreaCard = (kind, props, lngLat) => areaCard(kind, props, lngLat);
const visibleLevels = () => ORDER.filter(l => $('#lyr-' + l).checked);

// ---------- sklypai ----------
// Sklypai: RC (govlt/national-boundaries, CC BY 4.0), padalinti į kelias PMTiles dalis (data/sklypai/, žr. scripts/sklypai-dalinti.py),
// kad tilptų GitHub Pages. MapLibre krauna tik tas dalis, kurių ribose yra matomas plotas.
let parcelParts = null, parcelOverview = null;
const parcelFillIds = () => (parcelParts || []).map((_, i) => 'parcels-fill-' + i);
async function toggleParcels(on) {
  const note = $('#parcelsNote');
  if (on && !parcelParts) {
    let m;
    try {
      const get = b => fetch(b + 'meta.json').then(r => { if (!r.ok) throw 0; return r.json(); });
      try { m = await get(C.parcels); } catch (e) { if (!C.parcelsLocal) throw e; console.warn('R2 nepasiekiamas – sklypai iš GitHub'); C.parcels = C.parcelsLocal; m = await get(C.parcels); }
      parcelParts = m.parts;
    } catch {
      note.hidden = false;
      note.textContent = 'Sklypų duomenų nerasta (data/sklypai/). Žr. README – „Sklypų įjungimas“.';
      $('#lyr-parcels').checked = false; return;
    }
    parcelParts.forEach((pt, i) => {
      if (map.getSource('parcels-' + i)) return; // du įjungimai vienu metu (meta.json dar krauname) – antrą kartą nepridėti
      map.addSource('parcels-' + i, { type: 'vector', url: 'pmtiles://' + new URL(C.parcels + pt.file, document.baseURI).href, attribution: '© Registrų centras (CC BY 4.0)' });
      map.addLayer({ id: 'parcels-fill-' + i, type: 'fill', source: 'parcels-' + i, 'source-layer': 'parcels', minzoom: 14, paint: { 'fill-color': parcelColor(), 'fill-opacity': 0.04 } }, 'sel-line');
      map.addLayer({ id: 'parcels-line-' + i, type: 'line', source: 'parcels-' + i, 'source-layer': 'parcels', minzoom: 14, paint: { 'line-color': parcelColor(), 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.7, 18, 1.8] } }, 'sel-line');
    });
    // apžvalgos plytelės (12–13 mastelis, supaprastinti kontūrai, be atributų; scripts/sklypai-apzvalga.py)
    parcelOverview = m.overview || [];
    parcelOverview.forEach((pt, i) => {
      if (map.getSource('parcels-o-' + i)) return;
      map.addSource('parcels-o-' + i, { type: 'vector', url: 'pmtiles://' + new URL(C.parcels + pt.file, document.baseURI).href, attribution: '© Registrų centras (CC BY 4.0)' });
      map.addLayer({ id: 'parcels-ofill-' + i, type: 'fill', source: 'parcels-o-' + i, 'source-layer': 'parcels', minzoom: 12, maxzoom: 14, paint: { 'fill-color': parcelColor(), 'fill-opacity': 0.02 } }, 'sel-line');
      map.addLayer({ id: 'parcels-oline-' + i, type: 'line', source: 'parcels-o-' + i, 'source-layer': 'parcels', minzoom: 12, maxzoom: 14,
        paint: { 'line-color': parcelColor(), 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.3, 14, 0.7], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.55, 13.5, 0.9] } }, 'sel-line');
    });
  }
  const minZ = parcelOverview?.length ? 12 : 14;
  note.hidden = !on || map.getZoom() >= minZ;
  if (on && map.getZoom() < minZ) note.textContent = minZ === 12 ? 'Priartink iki 12 lygio (miesto mastelio), kad matytum sklypus.' : 'Priartink iki 14 lygio (kelių gatvių mastelio), kad matytum sklypus.';
  (parcelParts || []).forEach((_, i) => { setVis('parcels-fill-' + i, on); setVis('parcels-line-' + i, on); });
  (parcelOverview || []).forEach((_, i) => { setVis('parcels-ofill-' + i, on); setVis('parcels-oline-' + i, on); });
}

// ---------- gyventojų įvertis poligonui ----------
// gyventojai plote: pagal 1 km gardeles (2021 m. surašymas, VDA) – gardelės dalis pagal persidengimo plotą;
// kol gardelės neįkeltos (ar jų nėra) – pagal savivaldybių gyventojų tankį
let POP = null, POPP = null;
function loadPopGrid() {
  return POPP ||= fetch(`data/tem/gyventojai-1km.json.gz?v=${window.APP_V || ''}`).then(async r => {
    if (!r.ok) throw 0;
    const fc = JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text());
    const idx = new Map(), key = (x, y) => x + ':' + y;
    const cells = fc.features.map(f => { const b = turf.bbox(f); return { f, b, v: +f.properties.v || 0, a: turf.area(f) }; });
    for (const c of cells) for (let x = Math.floor(c.b[0] * 20); x <= Math.floor(c.b[2] * 20); x++) for (let y = Math.floor(c.b[1] * 40); y <= Math.floor(c.b[3] * 40); y++) { const k = key(x, y); if (!idx.has(k)) idx.set(k, []); idx.get(k).push(c); }
    POP = { idx, key };
    document.dispatchEvent(new CustomEvent('pop-grid'));
    return POP;
  }).catch(() => { POPP = null; return null; });
}
function popFromGrid(poly) {
  const bb = turf.bbox(poly), seen = new Set(); let sum = 0, cells = 0;
  for (let x = Math.floor(bb[0] * 20); x <= Math.floor(bb[2] * 20); x++) for (let y = Math.floor(bb[1] * 40); y <= Math.floor(bb[3] * 40); y++) {
    for (const c of POP.idx.get(POP.key(x, y)) || []) {
      if (seen.has(c) || !c.v) continue; seen.add(c);
      if (c.b[0] > bb[2] || c.b[2] < bb[0] || c.b[1] > bb[3] || c.b[3] < bb[1]) continue;
      // visa gardelė viduje – be brangaus susikirtimo skaičiavimo
      const ring = c.f.geometry.coordinates[0];
      if (ring.every(p => turf.booleanPointInPolygon(p, poly))) { sum += c.v; cells++; continue; }
      try { const inter = turf.intersect(turf.featureCollection([poly, c.f])); if (inter) { sum += c.v * turf.area(inter) / c.a; cells++; } } catch {}
    }
  }
  return { sum, cells };
}
function populationIn(poly) {
  const bb = turf.bbox(poly); let sum = 0; const parts = [];
  for (const m of data.savivaldybes.features) {
    const p = m.properties; if (!p.gyventojai) continue;
    const mb = turf.bbox(m);
    if (mb[0] > bb[2] || mb[2] < bb[0] || mb[1] > bb[3] || mb[3] < bb[1]) continue;
    try {
      const inter = turf.intersect(turf.featureCollection([poly, m]));
      if (!inter) continue;
      const share = turf.area(inter) / turf.area(m);
      sum += share * p.gyventojai; parts.push({ name: p.name, share });
    } catch {}
  }
  parts.sort((a, b) => b.share - a.share);
  if (POP) { const g = popFromGrid(poly); return { sum: g.sum, parts, grid: true, cells: g.cells }; }
  loadPopGrid();
  return { sum, parts, grid: false };
}
const parentOf = (f, lvl) => data[lvl].features.find(x => turf.booleanPointInPolygon(turf.pointOnFeature(f), x));

// ---------- horizontalės: skaičiuojamos naršyklėje iš tų pačių aukščių plytelių (maplibre-contour) ----------
let contourOn = false;
function setContours(show) {
  contourOn = show;
  if (!map.getSource('contours')) {
    if (!show || !window.mlcontour) return;
    const dem = new mlcontour.DemSource({ url: C.dem.tiles[0], encoding: C.dem.encoding, maxzoom: Math.min(13, C.dem.maxzoom), worker: true });
    dem.setupMaplibre(maplibregl);
    map.addSource('contours', { type: 'vector', maxzoom: 15, tiles: [dem.contourProtocolUrl({
      thresholds: { 6: [50, 100], 9: [20, 100], 10: [20, 100], 12: [10, 50], 13: [5, 25], 15: [2, 10] }, elevationKey: 'ele', levelKey: 'level', contourLayer: 'contours' })] });
    const bf = map.getLayer('valstybe-line') ? 'valstybe-line' : undefined;
    // tamsus apvadas po linijomis – kad matytųsi ant ortofoto (įjungiamas tik ten)
    map.addLayer({ id: 'contour-casing', type: 'line', source: 'contours', 'source-layer': 'contours', minzoom: 6,
      paint: { 'line-color': 'rgba(0,0,0,0.55)', 'line-width': ['case', ['==', ['get', 'level'], 1], 3.2, 2] } }, bf);
    map.addLayer({ id: 'contour-lines', type: 'line', source: 'contours', 'source-layer': 'contours', minzoom: 6,
      paint: { 'line-width': ['case', ['==', ['get', 'level'], 1], 1.3, 0.6] } }, bf);
    contourTheme();
  }
  map.setLayoutProperty('contour-lines', 'visibility', show ? 'visible' : 'none');
  contourTheme();
}
// horizontalių spalvos pagal pagrindą: šviesiems – ruda, tamsiam – šviesiai smėlinė, ortofoto – šviesiai geltona su tamsiu apvadu
const CONTOUR_COLORS = {
  sat:   { main: '#fff1b8', minor: 'rgba(255,241,184,0.8)', casing: true },
  dark:  { main: '#f0c98e', minor: 'rgba(240,201,142,0.55)' },
  light: { main: 'rgba(120,72,30,0.9)', minor: 'rgba(140,90,45,0.55)' },
  osm:   { main: 'rgba(110,60,20,0.95)', minor: 'rgba(130,80,35,0.65)' },
  topo:  { main: 'rgba(90,50,20,0.9)', minor: 'rgba(100,60,25,0.6)' }
};
function contourTheme(base = $('#baseSeg button.on')?.dataset.base) {
  if (!map.getLayer('contour-lines')) return;
  const c = CONTOUR_COLORS[base] || CONTOUR_COLORS.light;
  map.setPaintProperty('contour-lines', 'line-color', ['case', ['==', ['get', 'level'], 1], c.main, c.minor]);
  map.setPaintProperty('contour-lines', 'line-width', ['case', ['==', ['get', 'level'], 1], c.casing ? 1.6 : 1.3, c.casing ? 0.9 : 0.6]);
  map.setLayoutProperty('contour-casing', 'visibility', contourOn && c.casing ? 'visible' : 'none');
}
function contourHover(e) {
  if (!contourOn || !map.getLayer('contour-lines')) return false;
  const h = map.queryRenderedFeatures([[e.point.x - 3, e.point.y - 3], [e.point.x + 3, e.point.y + 3]], { layers: ['contour-lines'] })[0];
  if (!h) return false;
  const tip = $('#hoverTip'); tip.textContent = `Horizontalė ${h.properties.ele} m`; tip.style.transform = `translate(${e.point.x + 14}px, ${e.point.y + 14}px)`; tip.hidden = false;
  return true;
}

// ---------- kortelė ----------
// Vieno paspaudimo metu kortelės kaupiamos (cardStack), kad būtų matoma visų įjungtų sluoksnių informacija kartu
let cardStack = null;
// „Šešėlinis paspaudimas“ telefone: palietus žemėlapį kortelė atsidaro po pirštu, o naršyklė po ~300 ms dar
// atsiunčia „click“ toje pačioje vietoje – jis pataikydavo į kortelės mygtuką (pvz. DXF) ir pradėdavo atsisiuntimą.
// Pirmas 600 ms po kortelės atidarymo jos mygtukai ir nuorodos nereaguoja.
let cardShownAt = 0;
document.addEventListener('click', e => {
  if (performance.now() - cardShownAt < 600 && e.target.closest?.('#card button, #card a, #card summary, #card input')) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
function showCard(html) {
  cardShownAt = performance.now();
  if (cardStack) { // dalys dedamos iškart (moduliai po to ieško savo laukelių kortelėje)
    if (!cardStack.n++) $('#cardBody').innerHTML = '';
    const sec = document.createElement('section'); sec.className = 'card-part'; sec.innerHTML = html;
    $('#cardBody').append(sec); $('#card').hidden = false; return;
  }
  $('#cardBody').innerHTML = html; $('#card').hidden = false;
}
function hideCard() { $('#card').hidden = true; $('#cardBody').innerHTML = ''; setSel(null); }
function setSel(f) { map.getSource('sel')?.setData({ type: 'FeatureCollection', features: f ? [f] : [] }); }
const row = (k, v) => `<div class="kv"><span>${esc(k)}</span><b>${v}</b></div>`;

function pointRows(lngLat) {
  const [E, N] = toLKS94(lngLat.lng, lngLat.lat);
  let h = '';
  if (map.getTerrain()) { const el = map.queryTerrainElevation(lngLat); if (el != null) h = row('Aukštis ≈', fmt(el / (map.getTerrain().exaggeration || 1), 0) + ' m'); }
  return row('WGS84', `${lngLat.lat.toFixed(5)}, ${lngLat.lng.toFixed(5)}`) + row('LKS94 (E, N)', `${fmt(E, 1)}; ${fmt(N, 1)}`) + h + ortDateRow(lngLat);
}
// Lietuvos ortofoto (ORT10LT) nuotraukos data šioje vietoje – NŽT „aerofotografavimo datų“ sluoksniai (identify)
let ortSeq = 0;
function ortDateRow(ll) {
  if (ll.lng < 20.9 || ll.lng > 26.9 || ll.lat < 53.85 || ll.lat > 56.47) return '';
  const k = 'od' + (++ortSeq);
  const q = new URLSearchParams({ geometry: JSON.stringify({ x: ll.lng, y: ll.lat }), geometryType: 'esriGeometryPoint', sr: '4326',
    layers: 'all:1,2,3,4,5', tolerance: '0', mapExtent: `${ll.lng - 0.01},${ll.lat - 0.01},${ll.lng + 0.01},${ll.lat + 0.01}`, imageDisplay: '100,100,96', returnGeometry: 'false', f: 'json' });
  const ctl = new AbortController(); setTimeout(() => ctl.abort(), 8000);
  fetch('https://www.geoportal.lt/arcgis/rest/services/NZT/ORT10LT_2024_2026/MapServer/identify?' + q, { signal: ctl.signal })
    .then(r => r.ok ? r.json() : null).then(j => {
      const M = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
      const parse = v => { v = String(v || ''); let m;
        if ((m = v.match(/(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})/))) return [+m[1], +m[2], +m[3]];
        if ((m = v.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/))) return [+m[3], +m[2], +m[1]];
        if ((m = v.match(/^(\d{2})([A-Z]{3})(\d{2})$/)) && M[m[2]]) return [2000 + +m[1], M[m[2]], +m[3]];
        if (/^\d{12,13}$/.test(v)) { const d = new Date(+v); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; }
        return null; };
      let best = null;
      for (const r of j?.results || []) {
        const a = r.attributes || {}; let d = null;
        for (const key of ['Data', 'Date', 'data', 'DATE', 'data_orig']) if (!d && a[key] && a[key] !== 'Null') d = parse(a[key]);
        if (!d) continue;
        const n = d[0] * 10000 + d[1] * 100 + d[2];
        if (!best || n > best.n) best = { n, d, sat: /palydov/i.test(r.layerName || '') };
      }
      const el = document.getElementById(k); if (!el) return;
      if (!best) { el.closest('.kv')?.remove(); return; }
      const [y, mo, da] = best.d, p2 = x => String(x).padStart(2, '0');
      el.textContent = `${y}-${p2(mo)}-${p2(da)}` + (best.sat ? ' (palydovinis vaizdas)' : ' (aerofotografuota)');
    }).catch(() => document.getElementById(k)?.closest('.kv')?.remove());
  return row('Ortofoto nuotrauka', `<span id="${k}">…</span>`);
}

let cardFeature = null, osmRoads = null, lidar = null, szns = null, aplinka = null, overlays = null;
let mergeApi = null; // teritorijų sudėjimas (žr. žemiau)
// Herbas: Wikidata savybė P94 (herbo paveikslas) → Wikimedia Commons. Jei savivaldybės įraše herbo nėra,
// imamas jos centro (P36) herbas. Įkeliama naršyklėje, rezultatas įsimenamas.
const coaCache = new Map();
const wdClaims = qid => fetch(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(qid)}&props=claims&format=json&origin=*`)
  .then(r => r.ok ? r.json() : null).then(j => j?.entities?.[qid]?.claims || {});
const wdFirst = (claims, prop) => {
  const cs = (claims[prop] || []).filter(c => c.rank !== 'deprecated');
  return (cs.find(c => c.rank === 'preferred') || cs[0])?.mainsnak?.datavalue?.value;
};
// herbai: iš anksto surinkti Wikimedia miniatiūrų keliai (data/herbai.json) – be Wikidata užklausų (telefone jos dažnai nepavykdavo)
let HERB = null;
const herbMap = () => HERB || (HERB = fetch('data/herbai.json?v=' + (window.APP_V || '')).then(r => r.json()).catch(() => ({})));
// Baltas fonas aplink herbą: nuo paveikslėlio kraštų „užliejami“ beveik balti taškai (balta herbo viduje lieka).
// Grąžina naują paveikslėlį (data URL) arba null, jei fono nėra ar CORS neleidžia skaityti.
function coaClearWhite(img) {
  try {
    const w = img.naturalWidth, h = img.naturalHeight; if (!w || !h || w * h > 400000) return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    const im = x.getImageData(0, 0, w, h), a = im.data;
    const white = i => a[i + 3] > 200 && a[i] > 232 && a[i + 1] > 232 && a[i + 2] > 232;
    const seen = new Uint8Array(w * h), st = [];
    for (let i = 0; i < w; i++) st.push(i, (h - 1) * w + i);
    for (let j = 0; j < h; j++) st.push(j * w, j * w + w - 1);
    let n = 0;
    while (st.length) {
      const p = st.pop(); if (seen[p]) continue; seen[p] = 1;
      if (!white(p * 4)) continue;
      a[p * 4 + 3] = 0; n++;
      const px = p % w;
      if (px > 0) st.push(p - 1); if (px < w - 1) st.push(p + 1); if (p >= w) st.push(p - w); if (p < w * (h - 1)) st.push(p + w);
    }
    if (n < w * h * 0.03) return null;
    // švelnūs kraštai: šviesūs taškai šalia pašalinto fono – pusiau permatomi
    for (let p = 0; p < w * h; p++) {
      const i = p * 4;
      if (a[i + 3] && Math.min(a[i], a[i + 1], a[i + 2]) > 205) {
        const px = p % w, nb = [p - 1, p + 1, p - w, p + w].some(q => q >= 0 && q < w * h && Math.abs((q % w) - px) <= 1 && a[q * 4 + 3] === 0);
        if (nb) a[i + 3] = Math.round(a[i + 3] * (255 - Math.min(a[i], a[i + 1], a[i + 2])) / 50);
      }
    }
    x.putImageData(im, 0, 0);
    return c.toDataURL('image/png');
  } catch { return null; }
}
// savo serveryje turimi herbai (data/herbai/index.json, scripts/herbai.py) – greita ir nepriklauso nuo Wikimedia
let HOWN = null;
const herbOwn = () => HOWN || (HOWN = fetch('data/herbai/index.json?v=' + (window.APP_V || '')).then(r => r.ok ? r.json() : []).then(a => new Set(a)).catch(() => new Set()));
function coatOfArms(qid) {
  if (!qid) return Promise.resolve(null);
  if (!coaCache.has(qid)) coaCache.set(qid, (async () => {
    const [hm, own] = await Promise.all([herbMap(), herbOwn()]);
    if (own.has(qid)) return 'data/herbai/' + qid + '.png?v=' + (window.APP_V || '');  // savo serveryje, jau be balto fono
    if (hm[qid]) return 'https://upload.wikimedia.org/wikipedia/commons/thumb/' + hm[qid];
    const cl = await wdClaims(qid);
    let file = wdFirst(cl, 'P94');
    const center = wdFirst(cl, 'P36')?.id;
    if (!file && center) file = wdFirst(await wdClaims(center), 'P94');
    return file ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, '_'))}?width=160` : null;
  })().catch(() => null));
  return coaCache.get(qid);
}

// Kas vadovauja: savivaldybėms – meras (data/valdzia.json). Seniūnai skiriami administracijos direktoriaus
// ir vieno atviro jų sąrašo nėra, apskritys nuo 2010 m. vadovų neturi.
let valdzia = window.LT_DATA?.valdzia || null;
if (!valdzia) fetch('data/valdzia.json').then(r => r.json()).then(j => { valdzia = j; }).catch(() => {});
function leaderRows(lvl, p) {
  if (lvl !== 'savivaldybes') return '';
  const m = valdzia?.mayors?.[p.name];
  if (!m) return '';
  const role = m.acting ? 'Laikinai eina mero pareigas' : 'Meras';
  // partija – ta, kuri iškėlė rinkimuose (narystė vėliau galėjo pasikeisti ar būti sustabdyta)
  const when = m.prev || m.acting ? '' : ' · iškėlė 2023 m.';
  const party = m.party ? `<small>${esc(m.party)}${when}</small>` : '<small>partija nenurodyta</small>';
  const tip = [m.note, m.acting || m.prev ? '' : 'Išrinktas 2023 m. savivaldos rinkimuose.', `Patikrinta ${valdzia.checked}.`].filter(Boolean).join(' ');
  // vicemerai, administracijos direktorius ir dauguma – suskleisti po meru (kaip „Daugiau demografijos“), įkeliami atidarius
  let open = false; try { open = localStorage.getItem('ltz-lead-open') === '1'; } catch { }
  const more = window.Government ? `<details class="lead-more" data-sav="${esc(p.name)}"${open ? ' open' : ''}><summary>Daugiau apie vadovybę</summary><div class="lead-body"><p class="hint">Įkeliama…</p></div></details>` : '';
  return `<div class="leader" title="${esc(tip)}"><span>${role}</span><b>${esc(m.name)}</b>${party}${m.note ? `<p class="hint">${esc(m.note)}</p>` : ''}${more}</div>`;
}
function leadMoreBind() {
  const d = document.querySelector('#card details.lead-more'); if (!d) return;
  const fill = () => { const b = d.querySelector('.lead-body'); if (b.dataset.done) return;
    Government.load().then(() => { if (!b.isConnected) return; b.dataset.done = '1'; b.innerHTML = Government.leadHtml(d.dataset.sav) || '<p class="hint">Duomenų apie šios savivaldybės vadovybę nėra.</p>'; }); };
  d.addEventListener('toggle', () => { try { localStorage.setItem('ltz-lead-open', d.open ? '1' : '0'); } catch { } if (d.open) fill(); });
  if (d.open) fill();
}

// Valstybės kortelė: Seimas ir viešieji finansai (src/government.js)
function stateCard(lngLat) {
  setSel(null); cardFeature = null;
  const pop = (data.savivaldybes?.features || []).reduce((s, f) => s + (f.properties.gyventojai || 0), 0);
  showCard(`<p class="eyebrow">Valstybė</p><h3>Lietuvos Respublika</h3>
    ${pop ? row('Gyventojai (2024)', fmt(pop)) : ''}${demoMoreHtml('LT')}
    <div id="govState"><p class="hint">Įkeliama…</p></div>
    <details class="more"><summary>Paspaustas taškas</summary>${pointRows(lngLat)}</details>`);
  demoMoreBind();
  Government.load().then(() => { const b = $('#govState'); if (b) b.innerHTML = Government.seimasHtml() + Government.stateFinanceHtml(); });
}

// detalios RC ribos (tos pačios, kurios rodomos priartinus) – paryškinimui ir eksportui; įkeliamos prireikus
const detGeomCache = {};
async function detailedGeom(lvl, name) {
  if (!/^(apskritys|savivaldybes|seniunijos)$/.test(lvl)) return null;
  try {
    detGeomCache[lvl] ||= fetch(`data/rc/detalios-${lvl}.json.gz?v=${window.APP_V || ''}`).then(async r => { if (!r.ok) throw 0; return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()); })
      .then(fc => new Map(fc.features.map(x => [x.properties.n, x.geometry])));
    return (await detGeomCache[lvl]).get(name) || null;
  } catch { delete detGeomCache[lvl]; return null; }
}
// demografija kortelėje: „Daugiau demografijos“ – amžiaus piramidė ir rodikliai (src/pyramid.js); atverta būsena išlieka
function demoMoreHtml(key, note = '') {
  if (!window.AgePyramid || !key) return '';
  let open = false; try { open = localStorage.getItem('ltz-demo-open') === '1'; } catch { }
  return `<details class="demo-more" data-k="${esc(key)}" data-note="${esc(note)}"${open ? ' open' : ''}><summary>Daugiau demografijos</summary><div class="demo-body"><p class="hint">Įkeliama…</p></div></details>`;
}
function demoMoreBind() {
  const d = document.querySelector('#card details.demo-more'); if (!d) return;
  const fill = async () => {
    const b = d.querySelector('.demo-body'); if (b.dataset.done) return;
    await AgePyramid.load(); const k = d.dataset.k;
    if (!AgePyramid.has(k)) { b.innerHTML = '<p class="hint">Amžiaus duomenų šiai teritorijai nėra.</p>'; return; }
    const st = AgePyramid.stats(k), lt = AgePyramid.stats('LT'), isLT = k === 'LT';
    const cmp = (v, l, dg = 1, u = '') => `${fmt(v, dg)}${u}` + (isLT ? '' : ` <small>(LT ${fmt(l, dg)}${u})</small>`);
    b.dataset.done = '1';
    b.innerHTML = (d.dataset.note ? `<p class="hint">${esc(d.dataset.note)}</p>` : '') +
      row('Amžiaus mediana', cmp(st.med, lt.med, 1, ' m.')) + row('Vaikai 0–14 m.', cmp(st.kids, lt.kids, 1, ' %')) + row('65 m. ir vyresni', cmp(st.old, lt.old, 1, ' %')) +
      row('Moterų 100 vyrų', cmp(st.women / st.men * 100, lt.women / lt.men * 100, 0)) + row(`Pokytis nuo ${st.y0} m.`, `${st.T >= st.T0 ? '+' : ''}${fmt((st.T / st.T0 - 1) * 100, 1)} %`) +
      `<div class="demo-pyr">${AgePyramid.svg(k, { w: 300, rowH: 11, lines: false })}</div><p class="src">${esc(st.y)} m. pradžia. ${esc(AgePyramid.src())}.</p>`;
  };
  if (d.open) fill();
  d.addEventListener('toggle', () => { try { localStorage.setItem('ltz-demo-open', d.open ? '1' : '0'); } catch { } if (d.open) fill(); });
}

// skydelio grupių (details.geo-grp) tvarka pagal pavadinimus; nest – kelias grupes sudeda į vieną kaskadinį poskyrį
// Gamtos poskyrių pertvarka (2026-12-27): sluoksniai iš skirtingų modulių sudedami į bendrus poskyrius.
// Oro kokybė → „Triukšmas ir oro tarša“; kempingai ir maudyklos → naujas „Poilsis“; potvyniai → „Upės, ežerai ir pakrantės“.
// Istorijos meniu: mažiau, bet aiškesnių grupių (paveldas ir atmintis; seni žemėlapiai ir aerofoto; etnografija; administracinis suskirstymas)
function regroupHist() {
  const root = document.getElementById('histDrop'); if (!root) return;
  const title = d => d.querySelector(':scope > summary')?.childNodes[0]?.textContent.trim() || '';
  const grp = t => [...root.querySelectorAll('details.geo-grp')].find(d => title(d).startsWith(t));
  const rename = (g, t) => { const n = g?.querySelector(':scope > summary')?.childNodes[0]; if (n) n.textContent = t + ' '; };
  const asTem = g => { g.classList.add('tem-grp'); if (!g.querySelector(':scope > .tem-note')) g.insertAdjacentHTML('beforeend', '<p class="note tem-note" hidden></p>'); };
  const put = (row, g, first) => { if (!row || !g) return; if (first) { g.querySelector(':scope > summary').after(row); return; } const note = g.querySelector(':scope > .tem-note'); note ? g.insertBefore(row, note) : g.append(row); };
  const rows = g => g ? [...g.querySelectorAll(':scope > label.row, :scope > .tem-chips')] : [];
  const drop = g => { if (g && !g.querySelector('label.row')) g.remove(); };
  const pav = grp('Kultūros paveldas'), hol = grp('Holokausto atmintis'), orto = grp('Ortofoto pagal metus'), old = grp('Seni žemėlapiai'),
    etn = grp('Etnografiniai regionai'), ez = grp('Kraštovaizdžio etnokultūrinės'), adm = grp('Istoriniai administraciniai'), src = grp('Iš kur šios sienos');
  if (pav) { rename(pav, 'Paveldas ir atmintis'); rows(hol).forEach(r => put(r, pav)); drop(hol); pav.open = false; }
  if (old) { rows(orto).reverse().forEach(r => put(r, old, true)); drop(orto); rename(old, 'Seni žemėlapiai ir aerofoto'); old.open = false; }
  if (ez) { asTem(ez); rows(etn).reverse().forEach(r => put(r, ez, true)); drop(etn); rename(ez, 'Etnografija ir kraštovaizdis'); }
  if (adm) rename(adm, 'Administracinis suskirstymas');
  root.addEventListener('change', () => setTimeout(() => root.querySelectorAll('details.geo-grp').forEach(g => { const el = g.querySelector(':scope > summary .geo-n'); if (el) { const n = g.querySelectorAll('input:checked').length; el.textContent = n ? `(${n})` : ''; } }), 0));
  root.querySelector('.hist-pav-h')?.replaceChildren(document.createTextNode('Sluoksniai'));
}

function regroupGeo() {
  const root = document.getElementById('geoPanel'); if (!root) return;
  const grpOf = t => [...root.querySelectorAll('details.geo-grp')].find(d => d.querySelector(':scope > summary')?.childNodes[0]?.textContent.trim() === t);
  const rowOf = sel => root.querySelector(sel)?.closest('label.row');
  const env = grpOf('Triukšmas ir oro tarša'), water = grpOf('Upės, ežerai ir pakrantės'), live = grpOf('Orai, oro kokybė ir poilsis gamtoje'), vp = grpOf('Vanduo ir pavojai');
  // potvyniai ir maudyklos – iš teminių sluoksnių (themes.js): jiems reikia .tem-grp ir .tem-note naujoje grupėje
  const asTem = g => { g.classList.add('tem-grp'); if (!g.querySelector(':scope > .tem-note')) g.insertAdjacentHTML('beforeend', '<p class="note tem-note" hidden></p>'); };
  const put = (row, g) => { if (!row || !g) return; const note = g.querySelector(':scope > .tem-note, :scope > .env-about'); note ? g.insertBefore(row, note) : g.append(row); };
  const rest = document.createElement('details'); rest.className = 'geo-grp'; rest.id = 'restGrp'; rest.innerHTML = '<summary>Laisvalaikis ir poilsis <span class="geo-n"></span></summary>';
  put(rowOf('input[data-ov="aq"]') || live?.querySelectorAll('label.row')[0], env);
  put(rowOf('input[data-ov="tur"]') || live?.querySelector('label.row'), rest);
  if (water) { asTem(water); put(rowOf('input[data-tem="flood"]'), water); }
  asTem(rest); put(rowOf('input[data-tem="bath"]'), rest);
  // laisvalaikis – į „Gyvenimą“: muziejai (Lankytinos vietos), kempingai, maudyklos
  const life = document.getElementById('lifePanel');
  if (life) {
    const muz = life.querySelector('input[data-ov="muz"]')?.closest('label.row'), lv = muz?.closest('details.geo-grp');
    if (muz) rest.insertBefore(muz, rest.querySelector(':scope > summary').nextSibling);
    if (lv && !lv.querySelector('label.row')) lv.remove();
    const tb = life.querySelector('.tem-box'); tb ? tb.append(rest) : life.append(rest);
    life.addEventListener('change', () => setTimeout(() => life.querySelectorAll('details.geo-grp').forEach(g => { const el = g.querySelector(':scope > summary .geo-n'); if (el) el.textContent = (n => n ? `(${n})` : '')(g.querySelectorAll('input:checked').length); }), 0));
  } else (live || vp || water)?.after(rest);
  for (const g of [live, vp]) if (g && !g.querySelector('label.row')) g.remove();
  // skaitikliai: kiekvienas modulis skaičiuoja tik savo sluoksnius, todėl po kiekvieno pakeitimo perskaičiuojama pagal visą grupę
  const recount = () => root.querySelectorAll('details.geo-grp:not(.geo-nest)').forEach(g => {
    const n = g.querySelectorAll('input:checked').length, el = g.querySelector(':scope > summary .geo-n'); if (el) el.textContent = n ? `(${n})` : '';
  });
  root.addEventListener('change', () => setTimeout(recount, 0));
  root.addEventListener('click', e => { if (e.target.closest('.tem-chip')) setTimeout(recount, 0); });
}
// meniu tvarkymas: administracinės ribos – po sklypais ir kadastru; keliai – „Keliai ir tinklai“ viršuje; pagrindo žemėlapis – mygtukas žemėlapio kampe
function tidyMenu() {
  const rib = document.getElementById('ribosPanel'), adm = document.getElementById('adminBox');
  if (rib && adm) rib.append(adm);
  const net = document.getElementById('netPanel'), rb = document.getElementById('roadsBox');
  if (net && rb) {
    net.querySelector(':scope > h2')?.classList.add('sub');
    while (rb.lastChild) net.prepend(rb.lastChild);
    rb.remove();
  }
  const hd = document.getElementById('histDrop');
  if (hd && !hd.querySelector('.hist-pav-h')) { const g = hd.querySelector('details.geo-grp'); g?.insertAdjacentHTML('beforebegin', '<h2 class="sub hist-pav-h">Sluoksniai</h2>'); }
  document.getElementById('cultPanel')?.remove();
  const pop = document.getElementById('basePop');
  if (pop && window.ltMap) {
    const ctl = { onAdd() {
      const box = document.createElement('div'); box.className = 'maplibregl-ctrl maplibregl-ctrl-group base-ctl';
      box.innerHTML = '<button type="button" class="base-btn" title="Pagrindo žemėlapis" aria-label="Pagrindo žemėlapis" aria-expanded="false"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/></svg><span class="base-cur"></span></button>';
      const curName = () => { const b = pop.querySelector('button.on[data-base]'); box.querySelector('.base-cur').textContent = b ? b.textContent : 'Pagrindas'; };
      curName(); new MutationObserver(curName).observe(pop, { subtree: true, attributes: true, attributeFilter: ['class'] });
      box.append(pop);
      const btn = box.querySelector('.base-btn');
      const set = o => { pop.hidden = !o; btn.setAttribute('aria-expanded', String(o)); };
      btn.onclick = e => { e.stopPropagation(); set(pop.hidden); };
      pop.addEventListener('click', e => { if (e.target.closest('button[data-base]')) setTimeout(() => set(false), 120); });
      document.addEventListener('click', e => { if (!e.target.closest('.base-ctl')) set(false); });
      return box; }, onRemove() {} };
    window.ltMap.addControl(ctl, 'top-left');
  }
}
function menuOrder(sel, order, nest) {
  const root = document.querySelector(sel); if (!root) return;
  const title = d => d.querySelector(':scope > summary')?.childNodes[0]?.textContent.trim() || '';
  const groups = [...root.querySelectorAll('details.geo-grp')].filter(d => !d.parentElement.closest('details.geo-grp'));
  if (groups.length < 2) return;
  const parent = groups[0].parentElement, own = groups.filter(d => d.parentElement === parent);
  const anchor = own[own.length - 1].nextSibling, same = groups;  // kitų modulių grupės (pvz. .tem-box) perkeliamos į tą patį lygį
  const rank = d => { const k = order.findIndex(o => title(d).startsWith(o)); return k < 0 ? 999 : k; };
  same.sort((a, b) => rank(a) - rank(b));
  let nestEl = null;
  for (const d of same) {
    if (nest && nest.items.some(o => title(d).startsWith(o))) {
      if (!nestEl) { nestEl = document.createElement('details'); nestEl.className = 'geo-grp geo-nest'; nestEl.innerHTML = `<summary>${esc(nest.title)} <span class="geo-n"></span></summary>`; parent.insertBefore(nestEl, anchor); }
      nestEl.append(d); continue;
    }
    parent.insertBefore(d, anchor);
  }
  if (nestEl) { const upd = () => { const n = nestEl.querySelectorAll('input:checked').length; nestEl.querySelector(':scope > summary .geo-n').textContent = n ? `(${n})` : ''; }; nestEl.addEventListener('change', upd); upd(); }
}

function adminCard(lvl, f, lngLat) {
  cardFeature = { lvl, f };
  setSel(f);
  detailedGeom(lvl, f.properties.name).then(g => { if (g && cardFeature?.f === f) { const d = { ...f, geometry: g }; cardFeature = { lvl, f: d }; setSel(d); } });
  const p = f.properties;
  let parent = '';
  if (lvl === 'seniunijos') { const m = parentOf(f, 'savivaldybes'); if (m) parent = m.properties.name; }
  if (lvl === 'savivaldybes') { const a = parentOf(f, 'apskritys'); if (a) parent = a.properties.name; }
  const ind = activeInd();
  const statRow = ind && $('#statLevel').value === lvl && p[ind.prop] != null
    ? row(ind.label + (ind.period ? ` (${ind.period})` : ''), esc(withUnit(p[ind.prop], ind.unit))) : '';
  let pop = '';
  if (p.gyventojai) pop = row('Gyventojai (2024)', fmt(p.gyventojai)) + row('Tankis', fmt(p.tankis, 1) + ' gyv./km²');
  else if (lvl === 'seniunijos' && (p.gap || SEN_POP?.[data.seniunijos.features.indexOf(f)] != null)) {
    const v = p.gap ? p.pop2021 : SEN_POP[data.seniunijos.features.indexOf(f)];
    pop = row('Gyventojai ≈', fmt(Math.round(v / 10) * 10) + ' <small>(2021 m. surašymas, 1 km gardelė)</small>') + (p.plotas_km2 ? row('Tankis', fmt(v / p.plotas_km2, 1) + ' gyv./km²') : '');
  }
  else { const est = populationIn(f); if (est.sum) pop = row('Gyventojai ≈', fmt(Math.round(est.sum / 10) * 10) + ' <small>(pagal savivaldybės tankį)</small>'); }
  const edited = overrides[lvl]?.[p.name];
  // bendrasis planas: savivaldybei – jos, seniūnijai – jos savivaldybės
  const bpMuni = lvl === 'savivaldybes' ? f : lvl === 'seniunijos' ? parentOf(f, 'savivaldybes') : null;
  // priartinus ir paspaudus ne ant sklypo – pasiūlymas nubraižyti savo teritoriją (paketai veikia ir brėžiniams)
  // neerzinti: išjungiama „Nebesiūlyti“ arba pabandžius braižyti; per vieną apsilankymą – ne daugiau 2 kartų
  let tipOk = false; try { tipOk = localStorage.getItem('ltz-drawtip-off') !== '1' && +(sessionStorage.getItem('ltz-drawtip-n') || 0) < 2; } catch { }
  const drawTip = tipOk && map.getZoom() >= 14 && lvl !== 'apskritys'
    ? `<div class="draw-tip"><button class="iconbtn draw-tip-x" data-act="drawTipOff" title="Nebesiūlyti" aria-label="Nebesiūlyti">×</button><p>${$('#lyr-parcels')?.checked ? 'Čia sklypo nėra (pvz., kelias, vanduo ar neįregistruota žemė).' : 'Ieškai sklypo? Įjunk „Žemės sklypai“ meniu „Sklypai“.'}
        Gali <b>nubraižyti savo teritoriją</b> – gausi tuos pačius paketus, 2D planą ir 3D failus kaip sklypui.</p><button data-act="drawHere" class="primary">Braižyti teritoriją</button> <button class="linkbtn" data-act="drawTipOff">Nebesiūlyti</button></div>` : '';
  if (drawTip) try { sessionStorage.setItem('ltz-drawtip-n', String(+(sessionStorage.getItem('ltz-drawtip-n') || 0) + 1)); } catch { }
  showCard(`
    <p class="eyebrow">${esc(p.gap ? "Savivaldybės dalis be seniūnijų" : LEVELS[lvl].label)}${parent ? ' · ' + esc(parent) : ''}</p>
    <div class="card-head"><h3>${esc(p.name)}</h3><img class="coa" alt="${esc(p.name)} herbas" hidden></div>${drawTip}
    ${leaderRows(lvl, p)}
    ${row('Plotas', fmt(p.plotas_km2, 2) + ' km²')}${pop}${lvl === 'seniunijos' ? '' : demoMoreHtml(p._k)}${statRow}
    ${lvl === 'savivaldybes' ? '<div id="govBox"></div>' : ''}
    <details class="more" id="moreInfo"><summary>Daugiau informacijos</summary>${pointRows(lngLat)}${p.wikidata ? row('Wikidata', `<a href="https://www.wikidata.org/wiki/${esc(p.wikidata)}" target="_blank" rel="noopener">${esc(p.wikidata)}</a>`) : ''}
      ${bpMuni ? `<p class="el-h">Bendrasis planas${lvl === 'seniunijos' ? ` <small>(${esc(bpMuni.properties.name)})</small>` : ''}</p><div id="bpDocs"></div>` : ''}</details>
    ${edited ? '<p class="note">Šios ribos geometrija pakeista tavo naršyklėje.</p>' : ''}
    <div class="act-groups">
      ${bpMuni ? `<div class="act-g"><span class="act-l">Planavimas</span><div class="btnrow"><button data-act="bp" class="primary">Rodyti bendrąjį planą</button></div></div>` : ''}
      <div class="act-g"><span class="act-l">Ribos ir plotas</span><div class="btnrow">
        <button data-act="merge" title="Pridėti prie sudedamo ploto ir spausti kitas teritorijas">Sudėti su kitomis</button>
        <button data-act="edit">Koreguoti ribą</button>
        ${edited ? '<button data-act="reset">Grąžinti originalą</button>' : ''}</div></div>
      <div class="act-g"><span class="act-l">3D modeliai ir aukščiai</span><div class="btnrow">
        <button data-act="ifc" title="Revit, ArchiCAD – reljefas ir pastatai su LKS94">IFC</button>
        <button data-act="dxf" title="AutoCAD, Civil 3D – LKS94 koordinatės">DXF</button>
        <button data-act="obj" title="Blender, žaidimų varikliai – reljefas ir pastatai">OBJ</button>
        <button data-act="r16" title="Aukščių žemėlapis žaidimų varikliams (16 bitų)">Aukščiai .r16</button></div></div>
      <div class="act-g"><span class="act-l">Daugiau</span><div class="btnrow">
        <a class="btn" href="https://lt.wikipedia.org/wiki/${encodeURIComponent(p.name.replace(/ /g, '_'))}" target="_blank" rel="noopener">Vikipedija ↗</a></div></div>
    </div>
    ${pkgs ? pkgs.buttons('admin', 'data-act-pkg') : ''}
    <p class="prog" id="prog"></p>`);
  demoMoreBind(); leadMoreBind();
  if (lvl === 'savivaldybes' && window.Government) Government.load().then(() => {
    const box = $("#govBox"); if (!box || cardFeature?.f?.properties?.name !== p.name) return; // detailedGeom pakeičia f kopija – lyginti pavadinimą
    const hy = window.hist?.active() && window.hist.year?.();
    if (hy && hy < 2026) { Government.loadHist().then(() => { if ($('#govBox') === box) box.innerHTML = Government.histSavHtml(p.name, hy); }); return; }
    box.innerHTML = Government.councilHtml(p.name) + Government.budgetHtml(p.name, p.gyventojai);
  });
  if (bpMuni && plans) {
    const pt = turf.pointOnFeature(bpMuni).geometry.coordinates;
    let filled = false; // užklausa siunčiama tik atidarius „Daugiau informacijos“
    $('#moreInfo').addEventListener('toggle', e => { if (e.target.open && !filled) { filled = true; plans.fillMunicipalityCard($('#bpDocs'), { lng: pt[0], lat: pt[1] }); } });
  }
  const coaFor = p.wikidata;
  coatOfArms(p.wikidata).then(url => {
    const img = $('#cardBody .coa');
    // tikrinama pagal tą pačią vietovę (kortelės objektas pasikeičia, kai užsikrauna tikslesnė riba)
    if (!url || !img || cardFeature?.f?.properties?.wikidata !== coaFor) return;
    img.onload = () => { img.hidden = false; if (!img.dataset.cl) { img.dataset.cl = 1; const d = coaClearWhite(img); if (d) img.src = d; } };
    // jei miniatiūros nėra (pvz. originalas mažesnis) – originalas per Special:FilePath; jei neleidžia CORS – be fono šalinimo
    const own = url.startsWith('data/herbai/');
    img.onerror = () => {
      if (own && !img.dataset.wm) { img.dataset.wm = 1; herbMap().then(hm => { if (hm[p.wikidata]) { img.removeAttribute('crossorigin'); img.dataset.cl = 1; img.src = 'https://upload.wikimedia.org/wikipedia/commons/thumb/' + hm[p.wikidata]; } }); return; }
      const m = url.match(/\/thumb\/\w\/\w\w\/([^/]+)\//);
      if (m && !img.dataset.fb) { img.dataset.fb = 1; img.src = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + m[1] + '?width=120'; }
      else if (img.crossOrigin) { img.removeAttribute('crossorigin'); img.dataset.cl = 1; img.src = url; }
    };
    if (own) img.dataset.cl = 1; else img.crossOrigin = 'anonymous';
    img.src = url;
  });
}

// Žemės sklypų paskirtys: RC NTR paskirčių tipų klasifikatorius (data.gov.lt, rinkinys 1897, CC BY 4.0), sklypams – kodai 610–999
const LAND_PURPOSE = {
  610: 'Žemės ūkio', 611: 'Žemės ūkio (sodų, senas kodas)', 612: 'Žemės ūkio (sodų)', 710: 'Miškų ūkio', 810: 'Konservacinė', 820: 'Vandens ūkio',
  910: 'Valstybinio vandenų fondo', 920: 'Laisvos valstybinės žemės fondo', 940: 'Kita (gyvenamosios teritorijos)', 950: 'Kita (individualiems namams)',
  952: 'Kita (mažaaukščių statinių teritorija)', 953: 'Kita (daugiaaukščių statinių teritorija)', 954: 'Kita (daugiabučiams namams)',
  956: 'Kita (socialiniams objektams)', 957: 'Kita (nuotekų valymo teritorija)', 958: 'Kita (susisiekimo ir komunikacijų)',
  959: 'Kita (inžinerinės infrastruktūros teritorija)', 960: 'Kita (naudingųjų iškasenų)', 966: 'Kita (krašto apsaugos tikslams)',
  967: 'Kita (valstybės sienos apsaugai)', 968: 'Kita (rekreaciniams statiniams)', 970: 'Kita (pramonės ir sandėliavimo statiniams)',
  972: 'Kita (komercinei veiklai)', 978: 'Kita (atliekų saugojimui ir utilizavimui)', 980: 'Kita (specialiajai paskirčiai)',
  982: 'Kita (savivaldybių poreikiams)', 990: 'Kita (ne žemės ir ne miškų ūkio)', 992: 'Kita (vandens telkinys)', 993: 'Kita (infrastruktūros teritorija)',
  994: 'Kita (visuomeninės paskirties teritorija)', 995: 'Kitos paskirties žemė', 996: 'Kita (bendrojo naudojimo teritorija)', 997: 'Kita (atskirųjų želdynų teritorija)', 999: 'Tarpinė'
};
const landGroup = c => c === 999 ? 'Tarpinė' : c === 910 ? 'Valstybinio vandenų fondo' : c === 920 ? 'Laisvos valstybinės žemės fondo' : c >= 940 ? 'Kitos paskirties žemė' : c >= 820 ? 'Vandens ūkio' : c >= 810 ? 'Konservacinė' : c >= 710 ? 'Miškų ūkio' : c >= 610 ? 'Žemės ūkio' : '';
// kainos ir skelbimai: oficiali vertė – Registrų centro paieška (pagal unikalų Nr., jis nukopijuojamas), skelbimai – portalų paieška
// (skelbimų nekopijuojame – portalų taisyklės to neleidžia; tik nuorodos)
function savAt(ll) {
  try { const pt = turf.point([ll.lng, ll.lat]); const f = data.savivaldybes?.features.find(m => turf.booleanPointInPolygon(pt, m)); return f?.properties?.name || ''; } catch { return ''; }
}
function priceLinks(p, ll) {
  return `<div class="price-links"><span class="act-l">Vertė</span>
    <a href="https://www.registrucentras.lt/masvert/paieska-obj" target="_blank" rel="noopener" data-copy="${esc(p.unique_number || '')}" title="Registrų centro vidutinės rinkos vertės paieška – įklijuokite unikalų numerį">Vidutinė rinkos vertė (Registrų centras)</a>
    <small class="hint">${p.unique_number ? 'Atsidarys Registrų centro paieškos forma, o unikalus Nr. bus nukopijuotas – įklijuokite jį ir spauskite „Ieškoti“.' : ''}</small></div>`;
}
document.addEventListener('click', e => { const a = e.target.closest('.price-links a[data-copy]'); if (a && a.dataset.copy) navigator.clipboard?.writeText(a.dataset.copy).catch(() => {}); });
// Duomenų atnaujinimo datos (data/atnaujinta.json – pildo automatinis atnaujinimas, scripts/atnaujinti.sh)
window.LTZ_FRESH = window.LTZ_FRESH || {};
fetch(new URL('data/atnaujinta.json', document.baseURI)).then(r => r.ok ? r.json() : {}).then(j => Object.assign(window.LTZ_FRESH, j)).catch(() => {});
const fresh = k => window.LTZ_FRESH[k] ? ` Duomenys atnaujinti ${window.LTZ_FRESH[k]}.` : '';
function parcelCard(f, lngLat) {
  cardFeature = null; setSel(null);
  const p = f.properties; cardUid = p.unique_number;
  showCard(`<p class="eyebrow">Žemės sklypas</p><h3>${esc(p.cadastral_number || 'Sklypas')}</h3>
    ${row('Plotas', esc(p.area_ha) + ' ha')}${row('Unikalus Nr.', esc(p.unique_number))}
    ${p.purpose_id != null ? row('Pagrindinė paskirtis', esc(LAND_PURPOSE[p.purpose_id] ? `${landGroup(+p.purpose_id)}${LAND_PURPOSE[p.purpose_id] !== landGroup(+p.purpose_id) ? ' – ' + LAND_PURPOSE[p.purpose_id] : ''}` : 'kodas ' + p.purpose_id)) : ''}
    <div class="kv" id="pBld"><span>Pastatai sklype</span><b class="muted">ieškoma…</b></div>
    ${p.status_id != null ? row('Statuso kodas', esc(p.status_id)) : ''}
    <details class="more"><summary>Daugiau informacijos</summary>${pointRows(lngLat)}</details>
    ${priceLinks(p, lngLat)}
    <div class="act-groups"><div class="act-g"><span class="act-l">Plotas</span><div class="btnrow">
      <button data-act="merge" title="Pridėti prie sudedamo ploto ir spausti kitus sklypus">Sudėti su kitais sklypais</button>
    </div></div>
      <div class="act-g"><span class="act-l">Brėžiniai ir 3D modeliai</span><div class="btnrow">
      <button data-act="plan" title="AutoCAD – 2D situacijos planas su sluoksniais, rėmeliu ir koordinatėmis">2D planas</button>
      <button data-act="ifc" title="Revit, ArchiCAD – sklypo reljefas ir pastatai su LKS94">IFC</button>
      <button data-act="dxf" title="AutoCAD, Civil 3D – LKS94 koordinatės">DXF</button>
      <button data-act="obj" title="Blender, žaidimų varikliai – reljefas ir pastatai">OBJ</button>
    </div></div></div>${pkgs ? pkgs.buttons('parcel', 'data-act-pkg') : ''}<p class="prog" id="prog"></p>
    <p class="hint">Ribos ir paskirtis – kaip įregistruota Nekilnojamojo turto kadastre. Seniau matuotų sklypų ribos su ortofoto gali nesutapti keliais metrais. Kaimo sodybos dažnai teisėtai stovi žemės ūkio paskirties žemėje (ūkininko sodybos naudojimo būdas) – čia rodoma tik pagrindinė paskirtis, ne naudojimo būdas.</p>
    <p class="src">Šaltinis: Registrų centras, atviri duomenys (CC BY 4.0).${fresh('sklypai')}</p>`);
  const poly = parcelFeature(f);
  parcelBuildings(poly, p.unique_number);
  return poly;
}
// Sklype registruoti pastatai (NT registro paskirtis pagal pastatų kontūrus) – kai sklypo paskirtis tik „Kita“, iš to matyti, kas jame stovi
async function parcelBuildings(poly, uid) {
  const el = () => document.getElementById('pBld');
  try {
    if (!buildings?.within || !poly) throw 0;
    const { list } = await buildings.within(poly, { maxKm2: 3, maxCount: 400 });
    const box = el(); if (!box || cardUid !== uid) return;
    if (!list.length) { box.querySelector('b').textContent = 'nėra'; box.querySelector('b').classList.remove('muted'); return; }
    const by = new Map();
    for (const b of list) { const n = buildings.useName(b.p.u) || 'paskirtis nežinoma'; by.set(n, (by.get(n) || 0) + 1); }
    const txt = [...by].sort((a, b) => b[1] - a[1]).map(([n, c]) => c > 1 ? `${n} (${c})` : n).join(', ');
    box.querySelector('b').textContent = txt; box.querySelector('b').classList.remove('muted');
    box.title = 'Pagal pastatų kontūrus (GRPK) ir jų paskirtį Nekilnojamojo turto registre';
  } catch { el()?.remove(); }
}
let cardUid = null;
// visas sklypo kontūras: matomos plytelės jį gali būti apkarpiusios – sujungiamos visos to sklypo dalys
function parcelFeature(f) {
  const id = f.properties.unique_number ?? f.properties.cadastral_number;
  const parts = map.queryRenderedFeatures({ layers: [f.layer.id] }).filter(x => (x.properties.unique_number ?? x.properties.cadastral_number) === id);
  let g = f;
  if (parts.length > 1) { try { g = turf.union(turf.featureCollection(parts.map(x => turf.feature(x.geometry)))) || f; } catch {} }
  const P = f.properties, purpose = P.purpose_id != null && LAND_PURPOSE[P.purpose_id] ? `${landGroup(+P.purpose_id)}${LAND_PURPOSE[P.purpose_id] !== landGroup(+P.purpose_id) ? ' – ' + LAND_PURPOSE[P.purpose_id] : ''}` : null;
  return { type: 'Feature', geometry: g.geometry, properties: { name: 'sklypas ' + String(P.cadastral_number || id || '').replace(/[:/]/g, '-'),
    cadastral_number: P.cadastral_number, unique_number: P.unique_number, area_ha: P.area_ha, purpose } };
}

const HINTS = {
  polygon: 'Spausk žemėlapyje kampų taškus. Užbaik paspaudęs pirmąjį tašką.',
  linestring: 'Spausk taškus. Užbaik paspaudęs paskutinį tašką dar kartą.',
  point: 'Spausk žemėlapyje, kur padėti tašką.',
  rectangle: 'Spausk vieną kampą, tada priešingą.',
  circle: 'Spausk centrą, tada spindulio galą.',
  freehand: 'Spausk, vesk pelę ir spausk dar kartą, kad užbaigtum – arba laikyk nuspaudęs ir piešk.',
  select: 'Tempk taškus arba visą figūrą; tarpiniai taškai prideda naujų. Delete – ištrinti tašką.',
  merge: 'Spausk sklypą (priartinus), seniūniją, savivaldybę, gyvenamąją vietovę ar savo brėžinį – jis pridedamas prie ploto. Spausk dar kartą – atimamas.',
  static: 'Spausk brėžinį žemėlapyje ar sąraše – pakeisi pavadinimą, spalvas, aprašymą. Naujam brėžiniui pasirink įrankį.'
};
function measureRows(f, withPop) {
  const g = f.geometry;
  if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
    let html = row('Plotas', fmtArea(turf.area(f))) + row('Perimetras', fmtLen(turf.length(turf.polygonToLine(f)) * 1000));
    if (withPop) {
      const est = populationIn(f);
      const r = est.sum < 100 ? Math.round(est.sum) : Math.round(est.sum / 10) * 10;
      html += row('Gyventojai ≈', fmt(r))
        + `<p class="src">${est.grid ? 'Pagal 1 km² gardeles (2021 m. surašymas, VDA): gardelės gyventojai dalijami pagal ploto dalį, todėl mažame plote – apytiksliai.' : 'Įvertis pagal savivaldybių gyventojų tankį (tikslesnis – kai įsikels gardelės).'}${est.parts.length ? ` Apima: ${est.parts.slice(0, 4).map(x => esc(x.name.replace(' savivaldybė', '')) + ' ' + fmt(x.share * 100, 1) + '%').join(', ')}${est.parts.length > 4 ? '…' : ''}.` : ''}</p>`;
    }
    return html;
  }
  if (g.type === 'LineString') return row('Ilgis', fmtLen(turf.length(f) * 1000)) + row('Taškų', g.coordinates.length);
  return pointRows({ lng: g.coordinates[0], lat: g.coordinates[1] });
}
const KIND = { Polygon: 'Poligonas', LineString: 'Linija', Point: 'Taškas' };
let liveRaf = 0;
function liveMeasure(ids) {
  if (!drawOpen || tool === 'select' || tool === 'static') return;
  cancelAnimationFrame(liveRaf);
  liveRaf = requestAnimationFrame(() => {
    for (const id of ids) {
      const f = draw.hasFeature(id) && draw.getSnapshotFeature(id);
      if (!f || f.properties.adminEdit || f.geometry.type === 'Point' || f.properties.mode !== tool) continue;
      if (f.geometry.type === 'Polygon' && f.geometry.coordinates[0].length < 4) continue;
      $('#drawInfo').innerHTML = `<h4>${KIND[f.geometry.type]} <small class="muted">braižoma…</small></h4>${measureRows(f, false)}`;
      return;
    }
  });
}

// 2D situacijos planas (DXF, LKS94): reljefas → horizontalės, pastatai, sklypai ir gatvės, OSM, SŽNS zonos, tinklai, LiDAR medžiai, triukšmas
async function planDxf(f, prog, opts = {}) {
  const [bw, bs, be, bn] = turf.bbox(f), [Ea, Na] = toLKS94(bw, bs), [Eb, Nb] = toLKS94(be, bn), size = Math.max(Eb - Ea, Nb - Na);
  const margin = Math.max(30, Math.min(150, size * 0.3)), bf = turf.buffer(f, margin / 1000, { units: 'kilometers', steps: 8 });
  const area = bf.geometry.type === 'Polygon' ? bf : turf.feature(bf.geometry);
  prog.textContent = 'Renkami aukščių duomenys…';
  const res = await exportTerrain(area, { tiles: C.dem.tiles, onProgress: x => prog.textContent = `Renkami aukščių duomenys… ${Math.round(x * 100)}%` });
  prog.textContent = 'Renkami pastatai…';
  const b = buildings ? await buildings.within(area).catch(() => ({ list: [] })) : { list: [] };
  let extras = null;
  try { extras = await ContextData.collect({ rect: area, groundL: () => 0, toLocal: (lo, la) => toLKS94(lo, la), parcelsBase: C.parcels, parcelsLocal: C.parcelsLocal, streetsUrl: new URL('data/rc/streets.pmtiles', document.baseURI).href, onProgress: t => prog.textContent = t }); } catch (e) { console.warn('plan aplinka', e); }
  prog.textContent = 'Renkamos apsaugos zonos ir tinklai…';
  const osm = await ContextData.osm(turf.bbox(turf.buffer(f, Math.max(margin, 150) / 1000, { units: 'kilometers' }))).catch(() => []);
  const zones = window.Szns?.analyse ? ((await Szns.analyse(f, { osmLines: async () => osm }).catch(() => null))?.list || []) : [];
  const gzj = async u => { const r = await fetch(u); return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()); };
  const ab = turf.bbox(area), inA = x => { const q = turf.bbox(x); return !(q[2] < ab[0] || q[0] > ab[2] || q[3] < ab[1] || q[1] > ab[3]); };
  const nets = {}; try { const [el, gas] = await Promise.all([gzj('data/tinklai/elektra.json.gz'), gzj('data/tinklai/dujos.json.gz')]); nets.el = el.features.filter(inA); nets.gas = gas.features.filter(inA); } catch {}
  // LiDAR medžiai (tik ten, kur yra LiDAR): apatinės lajos šešiakampis → centras, spindulys, aukštis
  const trees = [];
  try {
    if (C.lidar && lidar?.covers?.(f) && window.pmtiles && window.ltMvt) {
      const pm = new pmtiles.PMTiles(new URL(C.lidar.base + C.lidar.med, document.baseURI).href), z = 16, N = 2 ** z;
      const tx = lo => Math.floor((lo + 180) / 360 * N), ty = la => { const r = la * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * N); };
      const seen = new Set();
      for (let x = tx(ab[0]); x <= tx(ab[2]); x++) for (let y = ty(ab[3]); y <= ty(ab[1]); y++) {
        const t = await pm.getZxy(z, x, y); if (!t?.data) continue;
        for (const ft of ltMvt.decodeTile(t.data, 't')) {
          if (ft.props.p !== 'l' || !(ft.props.b < 0.5 * ft.props.h)) continue;
          const ring = ltMvt.toLonLat(ft, z, x, y)[0]?.[0]; if (!ring) continue;
          const c = [ring.reduce((a, q) => a + q[0], 0) / ring.length, ring.reduce((a, q) => a + q[1], 0) / ring.length], key = c[0].toFixed(6) + c[1].toFixed(6);
          if (seen.has(key) || !turf.booleanPointInPolygon(c, area)) continue; seen.add(key);
          trees.push({ c, r: Math.min(12, ft.props.rl || 2), h: ft.props.h });
        }
      }
    }
  } catch (e) { console.warn('plan medžiai', e); }
  const noise = window.Aplinka?.noiseShapes ? await Aplinka.noiseShapes(area).catch(() => []) : [];
  // apribojimai ir planai: potvyniai, saugomos teritorijos, Natura 2000, paveldas, pakrantės juostos, planų funkcinės zonos, pastatų numeriai
  prog.textContent = 'Renkami apribojimai ir planų zonos…';
  const areas = [], points = [], hit = f2 => { const q = f2.bbox || (f2.bbox = turf.bbox(f2)); return !(q[2] < ab[0] || q[0] > ab[2] || q[3] < ab[1] || q[1] > ab[3]); };
  const tem = async (file, fn) => { try { const d = await gzj(`data/tem/${file}.json.gz`); for (const x of d.features) if (x.geometry && hit(x)) fn(x); } catch (e) { console.warn('plan', file, e); } };
  await Promise.all([
    tem('potvyniai', x => areas.push({ layer: x.properties.r <= 10 ? 'POTVYNIAI_10' : x.properties.r <= 100 ? 'POTVYNIAI_100' : 'POTVYNIAI_1000', geom: x.geometry,
      label: x.properties.r <= 100 ? `Potvynis kartą per ${x.properties.r} m.` : '' })),
    tem('saugomos', x => areas.push({ layer: 'SAUGOMOS_TERITORIJOS', geom: x.geometry, label: x.properties.n })),
    tem('natura', x => areas.push({ layer: 'NATURA_2000', geom: x.geometry, label: 'Natura 2000: ' + x.properties.n })),
    tem('paveldas', x => points.push({ layer: 'PAVELDAS', c: x.geometry.coordinates, label: `${x.properties.n} (KVR ${x.properties.c})`, mark: true })),
    // pakrantės apsaugos juostos ir vandens apsaugos zonos – AAA (UETK SŽNS) per geoportal.lt
    (async () => { try { for (const z of await (window.ltWaterSzns ? ltWaterSzns(area) : [])) areas.push(z.juosta
      ? { layer: 'PAKRANTES_JUOSTA', geom: z.geometry, label: z.name ? `Pakrantės apsaugos juosta – ${z.name}` : 'Pakrantės apsaugos juosta' }
      : { layer: 'VANDENS_APSAUGOS_ZONA', geom: z.geometry, label: z.name ? `Vandens apsaugos zona – ${z.name}` : '' }); } catch (e) { console.warn('plan pakrantės', e); } })(),
    (async () => { try { if (plans?.zoneShapes) for (const z of await plans.zoneShapes(area)) for (const rg of z.rings) if (rg.length > 3 && turf.booleanClockwise(rg))
      areas.push({ layer: 'FUNKCINES_ZONOS', geom: { type: 'Polygon', coordinates: [rg] }, label: z.label }); } catch (e) { console.warn('plan TPDR', e); } })()
  ]);
  for (const a of osm.addr || []) if (turf.booleanPointInPolygon(a.c, area)) points.push({ layer: 'ADRESAI', c: a.c, label: a.n });
  prog.textContent = 'Braižomas planas…';
  const lidarOn = !!(C.lidar && lidar?.covers?.(f));
  const data = { lidar: lidarOn, lidarYear: lidarOn ? C.lidar.year : '', poly: f, props: f.properties || {}, name: f.properties?.name || '', area, mesh: res.mesh, ground: res.ground, buildings: b.list, lines: extras?.lines || [], osm, zones, nets, trees, noise, areas, points, sections: opts.sections || [] };
  const info = `pastatų ${fmt(b.list.length)}, apsaugos zonų ${zones.length}${trees.length ? ', medžių ' + fmt(trees.length) : ''}`;
  // gatavi lapai: [{ size, view }] → DXF + PDF kiekvienam; be jų – vienas DXF su visais sluoksniais (A3)
  if (opts.sheets?.length) {
    const out = [];
    // topo planas – tik LiDAR aprėptyje (kitur reljefas per grubus)
    for (const sh of opts.sheets.filter(x => x.view !== 'topo' || lidarOn)) { prog.textContent = `Braižomas lapas: ${Plan2D.VIEWS[sh.view]?.label || sh.view}, ${sh.size}…`; await new Promise(r => setTimeout(r, 0));
      out.push(Plan2D.sheet(data, { size: sh.size, view: sh.view, formats: sh.view === 'visi' ? ['dxf'] : ['dxf', 'pdf'] })); }
    prog.textContent = `Paruošta lapų: ${out.length} (${info}).`;
    return out;
  }
  const out = Plan2D.dxf(data);
  prog.textContent = `Paruoštas 2D planas: ${info}.`;
  return out;
}

window.ltExport = (...a) => exportCurrent(...a);   // testams ir kitiems moduliams
async function exportCurrent(kind, f = cardFeature?.f, prog = $('#prog'), opts = {}) {
  if (!f || !prog) return;
  // opts.collect – failas negrąžinamas atsisiuntimui, o grąžinamas (paketo ZIP failui)
  await window.ltLazy?.need('model-export', 'plan2d');   // eksporto moduliai kraunami tik dabar
  let got = null; const download = (name, content, type) => opts.collect ? (got = { name, content, type }) : window.__dl(name, content, type);
  if (kind === 'plan') {
    try { const base = (f.properties?.name || f.properties?.cadastral_number || 'planas').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '_') || 'planas'; const c = await planDxf(f, prog, opts);
      if (opts.sheets?.length) {
        const files = []; for (const r of c) { const nm = `${base}_${r.size}_${r.file}`; files.push({ name: nm + '.dxf', content: r.dxf, type: 'application/dxf' }); if (r.pdf) files.push({ name: nm + '.pdf', content: r.pdf, type: 'application/pdf' }); }
        if (opts.collect) return { files };
        for (const x of files) window.__dl(x.name, x.content, x.type); return null;
      }
      if (opts.collect) return { name: base + '_2D_planas.dxf', content: c, type: 'application/dxf' }; window.__dl(base + '_2D_planas.dxf', c, 'application/dxf'); }
    catch (e) { console.error(e); prog.textContent = 'Nepavyko paruošti 2D plano: ' + (e.message || e); }
    return null;
  }
  prog.textContent = 'Renkami aukščių duomenys…';
  try {
    const model = kind === 'obj' || kind === 'ifc' || kind === 'dxf' || kind === 'pts' || kind === 'glb' || kind === 'xml';
    // 3D modeliams – reljefas su aplinka: stačiakampis aplink plotą (mažam sklypui ~40–200 m į visas puses)
    let area = f;
    if (model) {
      const [bw, bs, be, bn] = turf.bbox(f), [Ea, Na] = toLKS94(bw, bs), [Eb, Nb] = toLKS94(be, bn), size = Math.max(Eb - Ea, Nb - Na);
      const km2 = turf.area(f) / 1e6;
      // aplinka: pasirinkta (opts.margin, m) arba automatiškai; 0 – tik pats plotas
      const margin = opts.margin != null ? +opts.margin : km2 > 4 ? Math.min(150, size * 0.05) : Math.max(40, Math.min(200, size * 0.35));
      // aplinka – juosta aplink tikrą formą (ne stačiakampis); 0 – tik pats plotas
      if (margin > 0) { const bf = turf.buffer(f, margin / 1000, { units: 'kilometers', steps: 8 }); area = bf.geometry.type === 'Polygon' ? bf : turf.feature(bf.geometry); }
    }
    const res = await exportTerrain(area, { tiles: C.dem.tiles, onProgress: x => prog.textContent = `Renkami aukščių duomenys… ${Math.round(x * 100)}%` });
    const base = (f.properties?.name || 'reljefas').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '_') || 'reljefas';
    const i = res.info;
    let extra = '', blist = [], extras = null, detail = false;
    if (model && kind !== 'pts') {
      // pastatai – visada (nebereikia įjungti sluoksnio „3D pastatai“), visame aplinkos stačiakampyje
      prog.textContent = 'Renkami pastatai…';
      const b = buildings ? await buildings.within(area) : { list: [], note: 'pastatų modulis neįkeltas' };
      blist = b.list; res.info.bld = b.list.length; res.info.bldNote = b.note;
      // detalūs pastatai (sienos, aukštai, stogai) – tik mažesniam plotui, kitaip failai per dideli
      const aKm2 = turf.area(area) / 1e6;
      detail = opts.detail !== false && aKm2 <= modelExport.DETAIL_KM2 && b.list.length <= modelExport.DETAIL_MAX;
      if (opts.detail !== false && !detail) res.info.detailNote = `pastatai – paprasti blokai (plotas su aplinka ${fmt(aKm2, 2)} km², pastatų ${b.list.length}; detalūs – iki ${modelExport.DETAIL_KM2} km² ir ${modelExport.DETAIL_MAX} pastatų)`;
      // vietinės koordinatės (x = E−E0, y = N−N0) ↔ lon/lat (afininis atvaizdis – mažame plote paklaida milimetrų)
      const { E0, N0 } = res.mesh, [w, s, e, n] = turf.bbox(area), [E1, N1] = toLKS94(e, s), [E2, N2] = toLKS94(w, n);
      const a11 = (E1 - E0) / (e - w), a12 = (E2 - E0) / (n - s), a21 = (N1 - N0) / (e - w), a22 = (N2 - N0) / (n - s), det = a11 * a22 - a12 * a21;
      const groundL = (x, y) => res.ground(w + (a22 * x - a12 * y) / det, s + (-a21 * x + a11 * y) / det);
      const toLocal = (lo, la) => { const [E, N] = toLKS94(lo, la); return [E - E0, N - N0]; };
      try {
        extras = await ContextData.collect({ rect: area, groundL, toLocal, parcelsBase: C.parcels, parcelsLocal: C.parcelsLocal, streetsUrl: new URL('data/rc/streets.pmtiles', document.baseURI).href, onProgress: t => prog.textContent = t });
      } catch (err) { console.warn('aplinka', err); extras = null; }
      if (kind === 'obj' || kind === 'glb') {
        let v = res.vCount;
        if (b.list.length) { const bo = buildingsOBJ(b.list, { ground: res.ground, toLocal: res.toLocal, vOffset: v, detail, E0: res.mesh.E0, N0: res.mesh.N0 }); extra += '\n' + bo.text; v += bo.vCount; }
        // OBJ: Y aukštyn, z = −(N−N0)
        const V = p => `v ${p[0].toFixed(2)} ${p[2].toFixed(2)} ${(-p[1]).toFixed(2)}`, groups = {};
        for (const sf of extras?.surfaces || []) (groups[sf.layer] ||= []).push(sf);
        for (const [layer, list] of Object.entries(groups)) {
          const o = [`o ${layer.toLowerCase()}`];
          for (const sf of list) for (let k = 0; k + 2 < sf.tris.length; k += 3) { o.push(V(sf.tris[k]), V(sf.tris[k + 1]), V(sf.tris[k + 2]), `f ${v + 1} ${v + 3} ${v + 2}`); v += 3; }
          extra += '\n' + o.join('\n');
        }
        const lg = {}; for (const ln of extras?.lines || []) if (!/KRASTAI/.test(ln.layer)) (lg[ln.layer] ||= []).push(ln);
        // ploto riba
        if (f.geometry?.type === 'Polygon') (lg.SKLYPO_RIBA ||= []).push({ pts: f.geometry.coordinates[0].map(([lo, la]) => { const [x, y] = toLocal(lo, la); return [x, y, groundL(x, y) + 0.1]; }) });
        for (const [layer, list] of Object.entries(lg)) {
          const o = [`o ${layer.toLowerCase()}`];
          for (const ln of list) { if (ln.pts.length < 2) continue; ln.pts.forEach(p => o.push(V(p))); o.push('l ' + ln.pts.map((_, j) => v + 1 + j).join(' ')); v += ln.pts.length; }
          extra += '\n' + o.join('\n');
        }
      }
    }
    if (kind === 'xml') { const bnd = f.geometry?.type?.includes('Polygon') ? f : null; download(base + '_reljefas.xml', modelExport.landxml({ mesh: res.mesh, boundary: bnd, name: base }), 'application/xml'); prog.textContent = `Paruoštas LandXML: ${fmt(res.mesh.pos.length / 3)} taškų, ${fmt(res.mesh.tri.length / 3)} trikampių (LKS94, LAS07).`; return got; }
    if (kind === 'pts') { const P = modelExport.points({ mesh: res.mesh, boundary: f.geometry?.type === 'Polygon' ? f : null }); if (opts.collect) { got = { name: base, content: P, type: 'pts' }; return got; } download(base + '_reljefas_Revit.csv', P.revit, 'text/csv'); prog.textContent = `Paruošta: ${fmt(res.mesh.pos.length / 3)} reljefo taškų.`; return; }
    if (kind === 'obj' || kind === 'glb') {
      // reljefas dviem objektais: sklypas ir aplinka (Blender – galima paslėpti aplinką)
      const m = res.mesh, sp = modelExport.splitTri(m, f.geometry?.type?.includes('Polygon') ? f : null);
      const o = res.obj.split('\n').filter(l => !l.startsWith('f ') && !l.startsWith('o '));
      const fl = (nm, tri) => tri.length ? [`o ${nm}`, ...Array.from({ length: tri.length / 3 }, (_, k) => `f ${tri[3 * k] + 1} ${tri[3 * k + 1] + 1} ${tri[3 * k + 2] + 1}`)] : [];
      const head = o.filter(l => l.startsWith('#')), verts = o.filter(l => l.startsWith('v '));
      res.obj = [...head, ...verts, ...fl(sp.outer.length ? 'reljefas_sklypas' : 'reljefas', sp.inner), ...fl('reljefas_aplinka', sp.outer)].join('\n');
      // Blender: modelis ties pradžia (ploto centras, žemiausias reljefas ≈ 0) – kitaip jis toli nuo kubo ir už kameros matymo ribos
      const O = modelExport.points({ mesh: m, boundary: f.geometry?.type?.includes('Polygon') ? f : null }).origin, dx = O.E - m.E0, dy = O.N - m.N0, dz = O.H;
      const shifted = (res.obj + extra).split('\n').map(l => { if (!l.startsWith('v ')) return l; const [, x, y, z] = l.split(' '); return `v ${(+x - dx).toFixed(2)} ${(+y - dz).toFixed(2)} ${(+z + dy).toFixed(2)}`; }).join('\n');
      // spalvos (Blender ir kt. įsikelia iš .mtl failo, jei jis šalia – ZIP pakete)
      const MAT = { reljefas: 'reljefas', reljefas_sklypas: 'reljefas', reljefas_aplinka: 'aplinka', pastatai: 'pastatai', keliai: 'keliai', takai: 'takai', vanduo: 'vanduo', gelezinkeliai: 'gelezinkeliai', sklypai: 'linijos', sklypo_riba: 'riba', stogai: 'stogai', perdangos: 'perdangos', keliu_asys: 'linijos', taku_asys: 'linijos' };
      const withMat = shifted.split('\n').flatMap(l => l.startsWith('o ') ? [l, 'usemtl ' + (MAT[l.slice(2).trim()] || 'kita')] : [l]).join('\n');
      if (kind === 'glb') {
        const COL = { reljefas: [0.55, 0.68, 0.42], aplinka: [0.72, 0.76, 0.66], pastatai: [0.92, 0.90, 0.86], keliai: [0.30, 0.30, 0.32], takai: [0.78, 0.70, 0.55], vanduo: [0.30, 0.55, 0.82], gelezinkeliai: [0.40, 0.32, 0.28], linijos: [0.45, 0.15, 0.75], riba: [0.85, 0.15, 0.10], stogai: [0.62, 0.30, 0.25], perdangos: [0.7, 0.7, 0.7] };
        download(base + '.glb', modelExport.objToGlb(withMat.split('\n').map(l => l.startsWith('usemtl ') && /stogai|perdangos/.test(l) ? l : l).join('\n').replace(/^o (stogai|perdangos)\nusemtl kita/gm, 'o $1\nusemtl $1'), COL), 'model/gltf-binary');
      } else
      download(base + '.obj', `mtllib ${base}.mtl\n# lt-zemelapis.lt – ${base}\n# Modelio pradžia (0,0,0) = LKS94 X ${O.E.toFixed(0)}, Y ${O.N.toFixed(0)}, aukštis LAS07 ${O.H} m. Y ašis – aukštis, metrai.\n# Blender: File › Import › Wavefront (.obj); paspausk Home (rodyti viską); jei dalis nesimato – N › View › Clip End 10000 m.\n` + withMat, 'text/plain');
    }
    else if (kind === 'ifc') { prog.textContent = 'Kuriamas IFC…'; download(base + '.ifc', modelExport.ifc({ mesh: res.mesh, buildings: blist, ground: res.ground, name: base, useName: u => buildings?.useName(u), srcName: x => buildings?.srcName(x), boundary: f.geometry?.type?.includes('Polygon') ? f : null, props: f.properties || {}, extras, detail }), 'application/x-step'); }
    else if (kind === 'dxf') { prog.textContent = 'Kuriamas DXF…'; const org = opts.revit ? modelExport.points({ mesh: res.mesh, boundary: f.geometry?.type?.includes('Polygon') ? f : null }).origin : null; download(base + (org ? '_Revit_planas' : '') + '.dxf', modelExport.dxf({ origin: org, mesh: res.mesh, buildings: blist, ground: res.ground, boundary: f.geometry?.type?.includes('Polygon') ? f : null, props: f.properties || {}, name: base, useName: u => buildings?.useName(u), extras, detail }), 'application/dxf'); }
    else download(`${base}_${i.cols}x${i.rows}.r16`, res.r16, 'application/octet-stream');
    const xs = extras ? [...new Set([...extras.surfaces.map(x => x.layer), ...extras.lines.map(x => x.layer)])] : [];
    const coordNote = kind === 'ifc' ? ' Revit: Insert › Link IFC. LKS94 per IfcMapConversion, aukščiai LAS07.' : kind === 'dxf' ? ' LKS94, metrai; 3D reljefas – sluoksnis RELJEFAS.' : '';
    prog.textContent = `Paruošta: reljefas ${fmt(i.widthM, 0)}×${fmt(i.heightM, 0)} m (žingsnis ${fmt(i.step, 1)} m), aukščiai ${fmt(i.rawMin, 0)}–${fmt(i.rawMax, 0)} m` + (model ? `, pastatų ${fmt(i.bld || 0)}${i.bldNote ? ' (' + i.bldNote + ')' : ''}${xs.length ? ', ' + xs.join(', ').toLowerCase().replace(/_/g, ' ') : ''}.` : '.') + coordNote + (extras?.notes?.length ? ' Šaltiniai: ' + extras.notes.join('; ') + '.' : '');
    res.info.notes = extras?.notes || []; res.info.layers = xs;
    if (got) { got.detailNote = res.info.detailNote || ''; got.detail = detail; }
    return got;
  } catch (e) { prog.textContent = 'Nepavyko: ' + e.message; if (opts.collect) throw e; }
}

// ---------- braižymas ----------
let draw, drawings, tool = 'static', editing = null, drawOpen = false, pkgs = null;
function initDraw() {
  const T = window.terraDraw;
  // visos figūros tempimas – tik palaikius pelę (žr. drawings.js), kad netyčia nepastumtum
  const editable = { feature: { draggable: false, coordinates: { draggable: true, midpoints: true, deletable: true } } };
  draw = new T.TerraDraw({
    adapter: new window.terraDrawMaplibreGlAdapter.TerraDrawMapLibreGLAdapter({ map }),
    modes: [
      new T.TerraDrawPointMode(), new T.TerraDrawLineStringMode(), new T.TerraDrawPolygonMode(),
      new T.TerraDrawRectangleMode(), new T.TerraDrawCircleMode(), new T.TerraDrawFreehandMode({ drawInteraction: 'click-move-or-drag' }),
      new T.TerraDrawSelectMode({ styles: (() => { const P = (k, d) => f => f.properties?.[k] ?? d; return {
        selectedPolygonColor: P('fill', '#ff5a1f'), selectedPolygonFillOpacity: P('fop', 0.25), selectedPolygonOutlineColor: P('stroke', '#ff5a1f'), selectedPolygonOutlineWidth: P('width', 2.5),
        selectedLineStringColor: P('stroke', '#ff5a1f'), selectedLineStringWidth: P('width', 2.5), selectedPointColor: P('stroke', '#ff5a1f'), selectedPointWidth: P('size', 7),
        selectedPointOutlineColor: '#ffffff', selectedPointOutlineWidth: 2,
        selectionPointColor: '#ffffff', selectionPointWidth: 4, selectionPointOutlineColor: '#222222', selectionPointOutlineWidth: 1.5,
        midPointColor: '#ffffff', midPointOpacity: 0.85, midPointWidth: 3, midPointOutlineColor: '#222222', midPointOutlineWidth: 1 }; })(), flags: { point: { feature: { draggable: true } }, linestring: editable, polygon: editable,
        rectangle: { feature: { draggable: true } }, circle: { feature: { draggable: true } }, freehand: { feature: { draggable: true } } } })
    ]
  });
  draw.start();
  drawings = Drawings({
    map, draw, esc, fmt, fmtArea, fmtLen, download, measureRows, showCard, hideCard, UNITS,
    setTool, panelOpen: () => drawOpen, openPanel: () => { if (!drawOpen) openDraw(true, true); },
    clearInfo: () => { $('#drawInfo').innerHTML = ''; },
    clearHighlight: () => { setSel(null); if (cardFeature?.lvl === 'drawing') hideCard(); },
    exportTerrain: (kind, f, prog) => exportCurrent(kind, f, prog),
    openPackage: (k, f) => pkgs?.open(k, f, { name: f.properties?.name || 'Nubraižytas plotas', fileName: f.properties?.name }),
    pkgButtons: f => pkgs ? pkgs.buttons('drawing', 'data-dr-pkg', { area: f ? turf.area(f) : 0 }) : ''
  });
  const DRAW_MODES = ['point', 'linestring', 'polygon', 'rectangle', 'circle', 'freehand'];
  draw.on('change', ids => { liveMeasure(ids); drawings.liveGeom(ids); });
  draw.on('finish', id => { if (!editing && !drawings.isGeom() && DRAW_MODES.includes(tool)) drawings.onFinish(id); });
}
function openDraw(on, keepTool) {
  if (drawings?.isLive()) drawings.endGeom(true);
  if (editing || drawings?.isGeom()) return;
  drawOpen = on;
  if (on) loadPopGrid().then(g => { if (g) document.querySelectorAll('#drEditor .dr-meas').forEach(() => drawings?.refreshMeasure?.()); });
  if (on) $('#catPanel').hidden = true;
  $('#drawPanel').hidden = !on;
  $('#drawBtn').setAttribute('aria-pressed', String(on));
  if (on) { hideCard(); if (!keepTool) $('#drawInfo').innerHTML = ''; setTool('static'); }
  else { setTool('static'); drawings?.deselect(); mergeApi?.clear(); }
}
function setTool(t) {
  if (drawings?.isLive() && t !== 'select') drawings.endGeom(true, { keepEditor: t === 'static' });
  if ((editing || drawings?.isGeom()) && t !== 'select' && t !== 'static') return;
  tool = t; draw.setMode(t === 'merge' ? 'static' : t);
  map.getCanvas().classList.toggle('merging', t === 'merge');
  if (t === 'merge') mergeApi?.enter(); else mergeApi?.leave();
  $$('#toolbar button').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  // telefone braižant – langas susitraukia iki įrankių juostelės, kad liktų vietos žemėlapiui
  $('#drawPanel')?.classList.toggle('dr-drawing', !['static', 'select'].includes(t));
  $('#drawPanel')?.classList.toggle('dr-merge', t === 'merge');  // sudėjimo sąrašas ir „Išsaugoti“ telefone turi likti matomi
  $('#drawHint').textContent = (t === 'freehand' && isTouch() ? 'Vesk vienu pirštu – piešk formą, atleidus ji užsidaro. Dviem pirštais stumdyk ir artink žemėlapį – tada nepiešiama.' : HINTS[t]) || '';
  $('#hoverTip').hidden = true;
  // laisva ranka telefone: vienas pirštas piešia, žemėlapis nejuda (stumdyti ir priartinti – dviem pirštais)
  if (isTouch()) freehandTouch(t === 'freehand');
}
function isTouch() { return matchMedia('(pointer: coarse)').matches; }
// laisva ranka telefone: vienas pirštas piešia; du pirštai – stumdo ir priartina žemėlapį, o pradėtas piešinys atšaukiamas
// (MapLibre vieno piršto tempimą išjungiame – touchPan reikalauja ≥2 pirštų, kaip „cooperativeGestures“ režime)
let fhOn = false, fhMulti = false, fhBound = false;
function freehandTouch(on) {
  fhOn = on;
  const tp = map.handlers?._handlersById?.touchPan;
  if (tp) { if (on) { tp._fhOrig ||= tp._shouldBePrevented; tp._shouldBePrevented = n => n < 2; } else if (tp._fhOrig) { tp._shouldBePrevented = tp._fhOrig; delete tp._fhOrig; } }
  if (!map.dragPan.isEnabled()) map.dragPan.enable();
  if (fhBound) return; fhBound = true;
  const el = map.getCanvasContainer();
  el.addEventListener('touchstart', e => {
    if (!fhOn || e.touches.length < 2 || fhMulti) return;
    fhMulti = true; try { draw.setMode('static'); } catch { }   // nutraukia pradėtą liniją, kol judinama dviem pirštais
  }, { capture: true, passive: true });
  const end = e => { if (fhMulti && e.touches.length === 0) { fhMulti = false; if (fhOn && tool === 'freehand') try { draw.setMode('freehand'); } catch { } } };
  el.addEventListener('touchend', end, { capture: true, passive: true }); el.addEventListener('touchcancel', end, { capture: true, passive: true });
}

// ribos koregavimas
function startEdit() {
  const { lvl, f } = cardFeature;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const res = draw.addFeatures(polys.map(rings => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: rings }, properties: { mode: 'polygon', adminEdit: true } })));
  const ids = res.filter(r => r.valid).map(r => r.id);
  if (!ids.length) { $('#prog').textContent = 'Šios ribos geometrija netinkama redaguoti (persikerta).'; return; }
  if (drawOpen) openDraw(false);
  editing = { lvl, name: f.properties.name, ids };
  $('#card').hidden = true; setSel(null);
  const bb = turf.bbox(f); map.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 90 });
  $('#editTitle').textContent = 'Koreguojama: ' + f.properties.name + ' – tempk taškus';
  $('#editBar').hidden = false;
  setTool('select');
  draw.selectFeature?.(ids[0]);
}
function endEdit(save) {
  if (!editing) return;
  const { lvl, name, ids } = editing;
  if (save) {
    const polys = ids.map(id => draw.getSnapshotFeature(id)).filter(Boolean).map(f => f.geometry.coordinates);
    const geom = polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : { type: 'MultiPolygon', coordinates: polys };
    applyGeometry(lvl, name, geom);
  }
  draw.removeFeatures(ids.filter(id => draw.hasFeature(id)));
  editing = null; $('#editBar').hidden = true; setTool('static');
}
function applyGeometry(lvl, name, geom) {
  const f = data[lvl].features.find(x => x.properties.name === name);
  f.geometry = geom;
  overrides[lvl] = overrides[lvl] || {};
  if (geom === originals[lvl + '|' + name]) delete overrides[lvl][name]; else overrides[lvl][name] = geom;
  ls.set('ltz-overrides', overrides);
  computeProps();
  for (const l of ORDER) map.getSource(l).setData(data[l]);
  applyStats();
}

// ---------- reljefo spalvos (aukščių skalė, paletė, kontrastas) ----------
const RELIEF_PALS = {
  topo: { n: 'Topografinė', c: ['#2f7d4f', '#6aa84f', '#b8cf6b', '#ecdf8c', '#e0b264', '#c47c43', '#8f4f34', '#6b3b2e'] },
  hypso: { n: 'Hipsometrinė', c: ['#4c8c4a', '#9cc27a', '#e9e2a0', '#d6ad7b', '#a87452', '#7a5240', '#f2efe9'] },
  ylgnbu: { n: 'Geltona–mėlyna', c: [...ColorScale.PAL.ylgnbu.c].reverse() },
  magma: { n: 'Magma', c: [...ColorScale.PAL.magma.c].reverse() },
  viridis: { n: 'Viridis', c: [...ColorScale.PAL.viridis.c].reverse() },
  greys: { n: 'Pilka', c: [...ColorScale.PAL.greys.c].reverse() }
};
const RELIEF_DEF = { pal: 'topo', rev: false, lo: 0, hi: 300, gamma: 0, opacity: 0.72 };
let relief = { ...RELIEF_DEF, ...ls.get('ltz-relief', {}) };
function reliefStops() {
  const st = RELIEF_PALS[relief.pal]?.c || RELIEF_PALS.topo.c, pal = ColorScale.ramp(relief.rev ? [...st].reverse() : st);
  const g = 2 ** (-(relief.gamma || 0) / 50), lo = Math.max(-50, +relief.lo || 0), hi = Math.max(lo + 1, +relief.hi || 300), K = 12;
  const out = [];
  for (let i = 0; i <= K; i++) out.push(lo + (hi - lo) * i / K, pal((i / K) ** g));
  return { out, pal, g, lo, hi };
}
function applyRelief() {
  const { out, pal, g, lo, hi } = reliefStops();
  const water = '#3d78ab', first = out[1];
  const pre = lo > 0 ? [-60, water, -0.5, water, 0, first] : [-60, water, Math.min(-0.5, lo - 0.5), water];
  const expr = ['interpolate', ['linear'], ['elevation'], ...pre, ...out];
  for (const id of ['relief', 'topo-relief']) if (map.getLayer(id)) map.setPaintProperty(id, 'color-relief-color', expr);
  if (map.getLayer('relief')) map.setPaintProperty('relief', 'color-relief-opacity', relief.opacity);
  $('#reliefRamp').style.background = `linear-gradient(90deg,${Array.from({ length: 13 }, (_, i) => pal((i / 12) ** g)).join(',')})`;
  $('#reliefTicks').innerHTML = [0, 1, 2, 3].map(i => `<span>${fmt(lo + (hi - lo) * i / 3)}${i === 3 ? ' m' : ''}</span>`).join('');
  $('#reliefPals').innerHTML = Object.entries(RELIEF_PALS).map(([k, p]) => `<button type="button" data-rp="${k}" class="${k === relief.pal ? 'on' : ''}" title="${p.n}" aria-label="${p.n}" style="background:linear-gradient(90deg,${(relief.rev ? [...p.c].reverse() : p.c).join(',')})"></button>`).join('');
  $('#reliefRev').checked = relief.rev; $('#reliefGamma').value = relief.gamma; $('#reliefOp').value = relief.opacity;
  $('#reliefGv').textContent = relief.gamma > 0 ? '+' + relief.gamma : relief.gamma; $('#reliefOv').textContent = Math.round(relief.opacity * 100) + ' %';
  if (document.activeElement !== $('#reliefLo')) $('#reliefLo').value = lo;
  if (document.activeElement !== $('#reliefHi')) $('#reliefHi').value = hi;
  $$('.rel-pre button').forEach(b => b.classList.toggle('on', b.dataset.r === `${lo},${hi}`));
}
function setRelief(p) { relief = { ...relief, ...p }; ls.set('ltz-relief', relief); applyRelief(); }
function syncReliefLegend() {
  const topo = $('#baseSeg button.on')?.dataset.base === 'topo';
  $('#reliefLegend').hidden = !($('#reliefColor').checked || topo);
  // topografinis pagrindas – pats pagrindas, ryškumo jam nėra (slankiklis valdo tik reljefo spalvų sluoksnį)
  const op = $('#reliefOp')?.closest('label'); if (op) op.hidden = topo && !$('#reliefColor').checked;
  const key = topo && !$('#reliefColor').checked ? 'base' : 'layer', L = $('#reliefLegend');
  if (L.dataset.mode !== key) { L.dataset.mode = key; setTimeout(() => window.LegendDock?.refresh(), 0); }  // legendos langelis persipiešia (be „×“ ir ryškumo pagrindui)
}
function initReliefScale() {
  applyRelief(); syncReliefLegend();
  $('#reliefCfgBtn').onclick = () => { const c = $('#reliefCfg'); c.hidden = !c.hidden; $('#reliefCfgBtn').setAttribute('aria-expanded', String(!c.hidden)); };
  $('#reliefPals').onclick = e => { const b = e.target.closest('[data-rp]'); if (b) setRelief({ pal: b.dataset.rp }); };
  $('#reliefRev').onchange = e => setRelief({ rev: e.target.checked });
  $('#reliefGamma').oninput = e => setRelief({ gamma: +e.target.value });
  $('#reliefOp').oninput = e => setRelief({ opacity: +e.target.value });
  $('#reliefLo').oninput = e => { if (e.target.value !== '') setRelief({ lo: +e.target.value }); };
  $('#reliefHi').oninput = e => { if (e.target.value !== '') setRelief({ hi: +e.target.value }); };
  $$('.rel-pre button').forEach(b => b.onclick = () => { const [lo, hi] = b.dataset.r.split(',').map(Number); setRelief({ lo, hi }); });
  $('#reliefReset').onclick = () => setRelief({ ...RELIEF_DEF });
}

// ---------- sąsaja ----------
function bindUI() {
  $('#baseSeg').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#baseSeg button').forEach(x => x.classList.toggle('on', x === b));
    for (const id of Object.keys(C.basemaps)) setVis('base-' + id, id === b.dataset.base || C.basemaps[b.dataset.base]?.under === id);
    setVis('topo-relief', b.dataset.base === 'topo'); setVis('topo-hill', b.dataset.base === 'topo');
    themeLines(b.dataset.base); contourTheme(b.dataset.base); rcExtraTheme(b.dataset.base);
    if (window.hist?.active()) window.hist.redraw();
    syncReliefLegend();
  });
  $('#reliefColor').onchange = e => { setVis('relief', e.target.checked); syncReliefLegend(); };
  $('#stat3dBtn').onclick = () => toggle3d();
  $('#statScaleBtn').onclick = () => { if (ColorScale.isOpen()) ColorScale.close(); else if (statCtx) ColorScale.open(statTarget()); };
  initReliefScale();
  $('#hillshade').onchange = e => setVis('hillshade', e.target.checked);
  $('#contours').onchange = e => setContours(e.target.checked);
  $('#terrain3d').onchange = e => {
    if (e.target.checked) { map.setTerrain(lidar?.terrainOn() ? { source: 'lidar-terrain', exaggeration: 1 } : { source: 'dem-terrain', exaggeration: 2 }); map.easeTo({ pitch: 60, duration: 900 }); }
    else { map.setTerrain(lidar?.terrainOn() ? { source: 'lidar-terrain', exaggeration: 1 } : null); map.easeTo({ pitch: 0, duration: 600 }); }
  };
  for (const l of ORDER) $('#lyr-' + l).onchange = () => { syncAdminVisibility(); if (!$('#lyr-' + l).checked && $('#statLevel').value === l) clearStats(); };
  $('#lyr-official').onchange = syncAdminVisibility;
  $('#lyr-gyvvietes').onchange = $('#lyr-gatves').onchange = toggleRcExtra;
  $('#lyr-gatves-lbl').onchange = toggleRcExtra;
  $('#lyr-danga').onchange = toggleRcExtra;
  $('#lyr-valstybe').onchange = syncAdminVisibility; // anksčiau neturėjo veiksmo – suveikdavo tik palietus kitą ribą
  $('#lyr-parcels').onchange = e => toggleParcels(e.target.checked);
  map.on('zoomend', () => { if ($('#lyr-parcels').checked) toggleParcels(true); });
  $('#statLevel').onchange = e => levelChanged(e.target.value);
  $('#catLevel').onchange = e => levelChanged(e.target.value);
  $('#openCatalog').onclick = e => { e.stopPropagation(); openCatalog(true); };
  $('#catClose').onclick = () => openCatalog(false);
  $('#statClear').onclick = clearStats;

  $('#toolbar').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTool(b.dataset.tool); });
  $('#drawBtn').onclick = e => { e.stopPropagation(); openDraw(!drawOpen); };
  $('#drawClose').onclick = () => openDraw(false);
  $('#editSave').onclick = () => drawings.isGeom() ? drawings.endGeom(true) : endEdit(true);
  $('#editCancel').onclick = () => drawings.isGeom() ? drawings.endGeom(false) : endEdit(false);
  $('#cardClose').onclick = () => { hideCard(); if (!drawOpen) drawings.deselect(); };
  $('#cardBody').addEventListener('click', e => {
    const pk = e.target.closest('[data-act-pkg]')?.dataset.actPkg;
    if (pk && cardFeature && pkgs) {
      const { lvl, f } = cardFeature;
      if (lvl === 'parcel') pkgs.open(pk, f, { name: 'Sklypas ' + (f.properties.cadastral_number || ''), props: f.properties, fileName: f.properties.name });
      else if (lvl === 'area') pkgs.open(pk, f, { name: f.properties.name });
      else pkgs.open(pk, f, { name: f.properties.name, lvl, parent: lvl === 'seniunijos' ? parentOf(f, 'savivaldybes')?.properties.name : lvl === 'savivaldybes' ? parentOf(f, 'apskritys')?.properties.name : '' });
      return;
    }
    const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
    if (a === 'drawHere') { try { localStorage.setItem('ltz-drawtip-off', '1'); } catch { } hideCard?.(); openDraw(true, true); setTool('polygon'); return; }
    if (a === 'drawTipOff') { try { localStorage.setItem('ltz-drawtip-off', '1'); } catch { } document.querySelector('#card .draw-tip')?.remove(); return; }
    if (a === 'merge' && cardFeature) { mergeApi.fromCard(cardFeature); return; }
    if (a === 'areaDraw' && cardFeature?.lvl === 'area') { const { f } = cardFeature; const g = window.ltPrepGeom ? ltPrepGeom(f.geometry) : f.geometry; hideCard(); if (!drawOpen) openDraw(true, true); drawings.addGeometry(g, f.properties.name); return; }
    if (a === 'edit') startEdit();
    if (a === 'bp') {
      const { lvl, f } = cardFeature, m = lvl === 'savivaldybes' ? f : parentOf(f, 'savivaldybes'); if (!m) return;
      const pt = turf.pointOnFeature(m).geometry.coordinates;
      plans.showMunicipality(m.properties.name, turf.bbox(m), { lng: pt[0], lat: pt[1] });
      hideCard();
    }
    if (a === 'obj' || a === 'r16' || a === 'ifc' || a === 'dxf' || a === 'plan') exportCurrent(a);
    if (a === 'reset') { const { lvl, f } = cardFeature; applyGeometry(lvl, f.properties.name, originals[lvl + '|' + f.properties.name]); hideCard(); }
  });
  // viršutinis meniu
  const items = $$('.menu-item');
  const closeMenus = except => items.forEach(it => { if (it !== except) { it.classList.remove('open'); it.querySelector('.menu-btn').setAttribute('aria-expanded', 'false'); } });
  const menu = $('#menu'), arrL = $('.menu-arrow.l'), arrR = $('.menu-arrow.r');
  // iškrentantis langas – fiksuotas po mygtuku (juosta slenkama, todėl jis negali būti jos viduje „absolute“)
  function placeDrop(it) {
    const d = it.querySelector('.drop'); if (!d) return;
    if (window.innerWidth <= 700) { d.style.left = d.style.right = ''; return; }
    const b = it.querySelector('.menu-btn').getBoundingClientRect(), w = d.offsetWidth || 340;
    d.style.left = Math.max(8, Math.min(b.left, window.innerWidth - w - 8)) + 'px';
  }
  items.forEach(it => it.querySelector('.menu-btn').addEventListener('click', e => {
    e.stopPropagation();
    if (menuDragged) return;
    const open = !it.classList.contains('open');
    closeMenus(it); it.classList.toggle('open', open);
    e.currentTarget.setAttribute('aria-expanded', String(open));
    if (open) { it.querySelector('.menu-btn').scrollIntoView({ block: 'nearest', inline: 'nearest' }); requestAnimationFrame(() => placeDrop(it)); setTimeout(() => placeDrop(it), 320); }
  }));
  // slinkimas: rodyklės, pelės ratukas, tempimas
  const arrows = () => { const max = menu.scrollWidth - menu.clientWidth; arrL.hidden = menu.scrollLeft <= 2; arrR.hidden = menu.scrollLeft >= max - 2; };
  arrL.onclick = e => { e.stopPropagation(); menu.scrollBy({ left: -menu.clientWidth * 0.6 }); };
  arrR.onclick = e => { e.stopPropagation(); menu.scrollBy({ left: menu.clientWidth * 0.6 }); };
  menu.addEventListener('scroll', () => { arrows(); const o = $('.menu-item.open'); if (o) placeDrop(o); }, { passive: true });
  menu.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && menu.scrollWidth > menu.clientWidth && !e.target.closest('.drop')) { menu.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  let menuDragged = false, dragX = null, dragS = 0;
  menu.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.target.closest('.drop')) return; dragX = e.clientX; dragS = menu.scrollLeft; menuDragged = false; });
  window.addEventListener('pointermove', e => { if (dragX == null) return; const dx = e.clientX - dragX; if (Math.abs(dx) > 6) { menuDragged = true; menu.classList.add('dragging'); menu.scrollLeft = dragS - dx; } });
  window.addEventListener('pointerup', () => { if (dragX == null) return; dragX = null; menu.classList.remove('dragging'); setTimeout(() => { menuDragged = false; }, 0); });
  window.addEventListener('resize', () => { arrows(); const o = $('.menu-item.open'); if (o) placeDrop(o); });
  arrows(); setTimeout(arrows, 500);
  document.addEventListener('click', e => { if (!e.target.closest('.menu-item, #scaleEditor, .menu-arrow')) closeMenus(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.menu-item.open')) closeMenus(); });
  $('#drawList').addEventListener('click', () => closeMenus());

  // pelė
  let hovered = null;
  const fillLayers = () => visibleLevels().map(l => l + '-fill');
  // kai rodoma statistika, pirmiausia imamas jos lygis (pvz. apskritys, net jei matomos ir savivaldybės)
  const rank = l => (activeInd() && l === $('#statLevel').value) ? -1 : ORDER.indexOf(l);
  const pick = pt => map.queryRenderedFeatures(pt, { layers: fillLayers() }).sort((a, b) => rank(a.source) - rank(b.source))[0];
  map.on('mousemove', e => {
    const [E, N] = toLKS94(e.lngLat.lng, e.lngLat.lat);
    $('#coords').textContent = `${e.lngLat.lat.toFixed(5)}, ${e.lngLat.lng.toFixed(5)}  ·  LKS94 ${Math.round(E)} ${Math.round(N)}`;
    if (tool !== 'static' || editing) return;
    if (themes?.hover(e, $('#hoverTip')) || contourHover(e) || osmNets?.hover(e, $('#hoverTip')) || nets?.hover(e, $('#hoverTip'))) { if (hovered) { map.setFeatureState(hovered, { hover: false }); hovered = null; } return; }
    if (drawings.hover(e, $('#hoverTip'))) { if (hovered) { map.setFeatureState(hovered, { hover: false }); hovered = null; } return; }
    if (elections?.hover(e, $('#hoverTip'))) return; // rodomi rinkimai – jų sluoksnis pirmiau
    // savivaldybės / seniūnijos pavadinimas prie pelės – tik kai rodomas statistikos rodiklis arba žiūrima iš toli;
    // arti (sklypų lygyje) ir tempiant žemėlapį – nerodomas (erzino)
    const ind0 = activeInd();
    if ((!ind0 && map.getZoom() >= 10) || e.originalEvent?.buttons) {
      if (hovered) { map.setFeatureState(hovered, { hover: false }); hovered = null; }
      $('#hoverTip').hidden = true; map.getCanvas().style.cursor = ''; return;
    }
    const hit = pick(e.point);
    if (hovered && (!hit || hit.id !== hovered.id || hit.source !== hovered.source)) { map.setFeatureState(hovered, { hover: false }); hovered = null; }
    const tip = $('#hoverTip');
    if (!hit) { tip.hidden = true; map.getCanvas().style.cursor = ''; return; }
    hovered = { source: hit.source, id: hit.id };
    map.setFeatureState(hovered, { hover: true });
    map.getCanvas().style.cursor = 'pointer';
    const ind = activeInd();
    const val = ind && $('#statLevel').value === hit.source ? ' · ' + (hit.properties[ind.prop] != null ? withUnit(hit.properties[ind.prop], ind.unit) : 'nėra duomenų') : '';
    tip.textContent = hit.properties.name + val;
    tip.style.transform = `translate(${e.point.x + 14}px, ${e.point.y + 14}px)`;
    tip.hidden = false;
  });
  map.on('mouseout', () => { $('#hoverTip').hidden = true; });
  // vienas spragtelėjimas atidaro kortelę tik po trumpos pauzės: jei per ją spaudžiama antrą kartą
  // (dvigubas spragtelėjimas – priartinimas ar 3D sukimas), kortelė neatidaroma
  let pendingClick = null;
  map.on('click', e => {
    if (window.ltSecMode) return;   // brėžiami pjūviai prieš paketą (sec-ask.js)
    const real = e.originalEvent && 'clientX' in e.originalEvent;
    if (!real || tool !== 'static' || editing || drawings?.isGeom()) return handleClick(e);
    if (skipClick) { skipClick = false; return; }
    pendingClick = setTimeout(() => { pendingClick = null; handleClick(e); }, 300);
  });
  let skipClick = false;
  map.getCanvasContainer().addEventListener('mousedown', () => { skipClick = false; if (pendingClick) { clearTimeout(pendingClick); pendingClick = null; skipClick = true; } }, true);
  // ---------- teritorijų sudėjimas: sklypai, administraciniai vienetai, gyvenamosios vietovės ir brėžiniai sujungiami į vieną plotą ----------
  mergeApi = (() => {
    const parts = new Map(); let base = null, result = null;
    const vis = id => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none';
    const unionOf = fs => {
      let u = null;
      try { u = fs.length === 1 ? turf.feature(fs[0]) : turf.union(turf.featureCollection(fs.map(g => turf.feature(g)))); } catch (err) { console.warn('sudėjimas', err); }
      if (!u) return null;
      // mažytės skylės ir trupiniai tarp gretimų sklypų – lauk
      // mažytės skylės ir trupiniai tarp gretimų teritorijų – lauk (riba didėja su plotu: sklypams ~2 m², seniūnijoms ~100 m²)
      const lim = Math.max(2, turf.area(u) * 1e-6);
      const polys = (u.geometry.type === 'Polygon' ? [u.geometry.coordinates] : u.geometry.coordinates)
        .map(rings => [rings[0], ...rings.slice(1).filter(r => turf.area(turf.polygon([r])) > lim)])
        .filter(rings => turf.area(turf.polygon([rings[0]])) > lim);
      if (!polys.length) return null;
      return polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : { type: 'MultiPolygon', coordinates: polys };
    };
    const sameParts = (layers, key, val) => map.queryRenderedFeatures({ layers }).filter(x => x.properties[key] === val).map(x => x.geometry);
    function target(e) {
      const d = drawings.polyAt?.(e.point); if (d) return { key: 'd:' + d.id, name: d.name, geometry: d.geometry, drawing: d.id };
      const pl = parcelFillIds().filter(vis);
      const p = pl.length && map.queryRenderedFeatures(e.point, { layers: pl })[0];
      if (p) { const f = parcelFeature(p); return { key: 'p:' + (p.properties.unique_number ?? p.properties.cadastral_number), name: 'Sklypas ' + (p.properties.cadastral_number || ''), geometry: f.geometry }; }
      const g = vis('gyv-fill') && map.queryRenderedFeatures(e.point, { layers: ['gyv-fill'] })[0];
      if (g) return { key: 'g:' + g.properties.code, name: g.properties.name, geometry: null, load: () => gyvGeom(g.properties.code) };
      const kvL = (map.getStyle().layers || []).filter(l => l.type === 'fill' && l.id.startsWith('tem-kv-') && vis(l.id)).map(l => l.id);
      const kv = kvL.length && map.queryRenderedFeatures(e.point, { layers: kvL })[0];
      if (kv) return { key: 'kv:' + kv.properties.kodas, name: 'Kadastro vietovė ' + kv.properties.kodas, geometry: null, load: () => kvGeom(kv.properties.kodas) };
      const hit = pick(e.point);
      if (hit) { const f = data[hit.source].features[hit.id]; return { key: hit.source + ':' + f.properties.name, name: f.properties.name, geometry: f.geometry, lvl: hit.source }; }
      return null;
    }
    // administraciniams vienetams – detalios ribos (tokios pat, kokios rodomos priartinus), įkeliamos tik prireikus
    const detCache = {};
    async function detailed(t) {
      if (!t?.lvl) return t;
      try {
        detCache[t.lvl] ||= fetch(`data/rc/detalios-${t.lvl}.json.gz?v=${window.APP_V || ''}`).then(async r => { if (!r.ok) throw 0; return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()); })
          .then(fc => new Map(fc.features.map(f => [f.properties.n, f.geometry])));
        const g = (await detCache[t.lvl]).get(t.name); if (g) return { ...t, geometry: g };
      } catch { delete detCache[t.lvl]; }
      return t;
    }
    let gapFill = 0, rawResult = null;   // 0 – be užpildymo, skaičius – tarpai iki m, 'holes' – tik skylės
    const gapsOf = g => !g ? '' : window.ltGapsInfo ? window.ltGapsInfo(g) : g.type === 'MultiPolygon' ? `Plotas iš ${g.coordinates.length} atskirų dalių.` : g.coordinates.length > 1 ? `Plote ${g.coordinates.length - 1} ${g.coordinates.length === 2 ? 'skylė' : 'skylės'}.` : '';
    function draw0() {
      const fs = [...parts.values()].map(x => ({ type: 'Feature', geometry: x.geometry, properties: { part: 1 } }));
      result = parts.size ? unionOf([...parts.values()].map(x => x.geometry)) : null;
      rawResult = result;
      // tarpų / skylių užpildymas dar prieš išsaugant (sudedant iškart)
      if (result && gapFill) { try { result = gapFill === 'holes' ? ltNoHoles(result) : ltFillGaps(result, gapFill); } catch (e) { console.warn('tarpai', e); } }
      if (result) fs.push({ type: 'Feature', geometry: result, properties: {} });
      const fc = { type: 'FeatureCollection', features: fs };
      if (!map.getSource('mrg')) {
        map.addSource('mrg', { type: 'geojson', data: fc });
        map.addLayer({ id: 'mrg-fill', type: 'fill', source: 'mrg', filter: ['!', ['has', 'part']], paint: { 'fill-color': '#ff7a00', 'fill-opacity': 0.22 } });
        map.addLayer({ id: 'mrg-parts', type: 'line', source: 'mrg', filter: ['has', 'part'], paint: { 'line-color': '#ff7a00', 'line-width': 1, 'line-dasharray': [2, 2], 'line-opacity': 0.8 } });
        map.addLayer({ id: 'mrg-line', type: 'line', source: 'mrg', filter: ['!', ['has', 'part']], paint: { 'line-color': '#ff7a00', 'line-width': 2.5 } });
      } else map.getSource('mrg').setData(fc);
      info();
    }
    function info() {
      if (tool !== 'merge') return;
      const list = [...parts.entries()].map(([k, x]) => `<li><span>${esc(x.name)}</span><small>${fmtArea(turf.area(x.geometry))}</small><button class="iconbtn" data-mrg-rm="${esc(k)}" aria-label="Atimti">×</button></li>`).join('');
      const n = result?.type === 'MultiPolygon' ? result.coordinates.length : 1;
      $('#drawInfo').innerHTML = `<h4>Sudedamas plotas</h4>${parts.size ? `<ul class="mrg-list">${list}</ul>
        ${row('Plotas', fmtArea(result ? turf.area(result) : 0))}
        ${(gapsOf(rawResult) || gapFill) ? `<div class="dr-gaps"><p class="hint">${gapFill ? (gapsOf(result) ? 'Užpildyta, bet liko: ' + gapsOf(result).toLowerCase() + ' Pasirink didesnį tarpą.' : 'Tarpai užpildyti – išsaugojus kampus galėsi tempti.') : gapsOf(rawResult) + ' Užpildyk tarpus – tada plotą galėsi keisti tempdamas kampus.'}</p>
          <span class="dr-row"><select data-mrg-gap title="Kokio pločio tarpus tarp dalių užpildyti">${[2, 5, 10, 20, 50, 100].map(m => `<option value="${m}"${m === (typeof gapFill === 'number' && gapFill ? gapFill : 10) ? ' selected' : ''}>tarpai iki ${m} m</option>`).join('')}</select>
          <button data-mrg="fill">Užpildyti tarpus</button><button data-mrg="holes">Tik skyles</button>${gapFill ? '<button data-mrg="nofill">Atšaukti</button>' : ''}</span></div>` : ''}
        <div class="btnrow"><button class="primary" data-mrg="save">${base && parts.has('d:' + base) ? 'Atnaujinti brėžinį' : 'Išsaugoti kaip brėžinį'}</button><button data-mrg="clear">Išvalyti</button></div>`
        : '<p class="hint">Dar nieko nepridėta.</p>'}`;
    }
    async function toggle(t) {
      if (!t) return;
      if (parts.has(t.key)) parts.delete(t.key);
      else if (t.load) { const g = await t.load(); if (!g) return; parts.set(t.key, { ...t, geometry: g }); }
      else { parts.set(t.key, t); const d = await detailed(t); if (parts.get(t.key) === t) parts.set(t.key, d); }
      if (t.drawing && !base) base = t.drawing;
      draw0();
    }
    function clear() { parts.clear(); base = null; result = null; rawResult = null; gapFill = 0; if (map.getSource('mrg')) map.getSource('mrg').setData({ type: 'FeatureCollection', features: [] }); if (tool === 'merge') info(); }
    $('#drawInfo').addEventListener('click', e => {
      const rm = e.target.closest('[data-mrg-rm]')?.dataset.mrgRm; if (rm) { parts.delete(rm); draw0(); return; }
      const a = e.target.closest('[data-mrg]')?.dataset.mrg; if (!a) return;
      if (a === 'clear') { clear(); return; }
      if (a === 'fill') { gapFill = +($('#drawInfo [data-mrg-gap]')?.value || 10); draw0(); return; }
      if (a === 'holes') { gapFill = 'holes'; draw0(); return; }
      if (a === 'nofill') { gapFill = 0; draw0(); return; }
      if (a === 'save' && result) {
        const name = parts.size === 1 ? [...parts.values()][0].name : `Sudėtas plotas (${parts.size} ${parts.size % 10 === 1 && parts.size % 100 !== 11 ? 'teritorija' : (parts.size % 10 === 0 || (parts.size % 100 > 10 && parts.size % 100 < 20)) ? 'teritorijų' : 'teritorijos'})`;
        const g = window.ltPrepGeom ? ltPrepGeom(result) : result, b = base && parts.has('d:' + base) ? base : null;
        clear(); setTool('static');
        if (b) drawings.setGeometry(b, g); else drawings.addGeometry(g, name);
      }
    });
    return {
      click(e) { const t = target(e); if (t) toggle(t); },
      enter() { const s = drawings.selectedPoly?.(); if (s && !parts.size) toggle({ key: 'd:' + s.id, name: s.name, geometry: s.geometry, drawing: s.id }); else draw0(); },
      leave() { },
      clear,
      fromCard({ lvl, f }) {
        const key = lvl === 'parcel' ? 'p:' + (f.properties.unique_number ?? f.properties.cadastral_number) : lvl === 'area' ? f.properties._key : lvl + ':' + f.properties.name;
        const name = lvl === 'parcel' ? 'Sklypas ' + (f.properties.cadastral_number || '') : f.properties.name;
        if (lvl === 'area') lvl = 'parcel';  // detalių ribų nereikia – geometrija jau pilna
        if (!drawOpen) openDraw(true, true);
        if (tool !== 'merge') setTool('merge');
        if (!parts.has(key)) toggle({ key, name, geometry: f.geometry, lvl: lvl === 'parcel' ? null : lvl }); else info();
      }
    };
  })();
  // paieškai (adresas, kadastro nr.): nuskrenda, įjungia sklypus ir atidaro to sklypo kortelę kaip paspaudus
  // cad – jei žinomas kadastro numeris, sklypas atrenkamas pagal jį (taškas gali būti šalia ribos)
  // atidarius „Tęsti kompiuteryje“ nuorodą: tas pats sklypas (pagal kadastro nr.) ar savas plotas ir mygtukas paketui atidaryti
  if (URL_OPEN) setTimeout(async () => {
    const PK = { design: 'Projektuotojo paketą', nature: 'Gamtos ir žemės paketą', overview: 'Teritorijos apžvalgą' }, pk = PK[URL_OPEN.pkg] ? URL_OPEN.pkg : 'design';
    const btn = attr => `<button class="primary" ${attr}="${pk}" style="margin-top:6px">Atidaryti ${PK[pk]}</button>`;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch {}
    if (URL_OPEN.kad) {
      for (let i = 0; i < 50 && !window.ltAddr?.findCad; i++) await new Promise(r => setTimeout(r, 200));
      const f = await window.ltAddr?.findCad?.(URL_OPEN.kad);
      if (f?.ll) window.ltOpenParcelAt(f.ll, { cad: f.lab, label: `Atidaryta iš nuorodos – sklypas ${esc(f.lab)}.<br>${btn('data-act-pkg')}` });
      else showCard(`<p class="eyebrow">Nuoroda</p><h3>Sklypo ${esc(URL_OPEN.kad)} nerasta</h3><p class="muted">${esc(f?.err || '')}</p>`);
    } else if (URL_OPEN.g) {
      let geom = null; try { geom = ltHandoff.decGeom(URL_OPEN.g); } catch {}
      if (!geom) return;
      const feat = { type: 'Feature', properties: { name: URL_OPEN.nm || 'Savas plotas' }, geometry: geom };
      if (!map.getSource('url-shape')) { map.addSource('url-shape', { type: 'geojson', data: feat }); map.addLayer({ id: 'url-shape', type: 'line', source: 'url-shape', paint: { 'line-color': '#e8b04b', 'line-width': 3 } }); }
      map.fitBounds(turf.bbox(feat), { padding: 80, maxZoom: 18 });
      showCard(`<p class="eyebrow">Atidaryta iš nuorodos</p><h3>${esc(feat.properties.name)}</h3><p class="muted">Plotas ${fmtArea(turf.area(feat))}</p>${btn('data-url-pkg')}`);
      $('#cardBody').querySelector('[data-url-pkg]')?.addEventListener('click', () => pkgs?.open(pk, feat, { name: feat.properties.name }));
    }
  }, 600);
  window.ltOpenParcelAt = (ll, { cad, zoom = 17.5, onFail, label } = {}) => {
    ll = maplibregl.LngLat.convert(ll);
    const c = $('#lyr-parcels'); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('change')); }
    map.flyTo({ center: ll, zoom: Math.max(map.getZoom(), zoom), speed: 1.6 });
    const go = () => {
      let k = 0;
      const tryClick = () => {
        const pl = parcelFillIds().filter(id => map.getLayer(id));
        let pt = map.project(ll), fs = pl.length ? map.queryRenderedFeatures(pt, { layers: pl }) : [];
        if (cad) {
          const all = pl.length ? map.queryRenderedFeatures({ layers: pl }).filter(f => f.properties.cadastral_number === cad) : [];
          if (all.length && !fs.some(f => f.properties.cadastral_number === cad)) {
            const g = all.length > 1 ? turf.union(turf.featureCollection(all.map(f => turf.feature(f.geometry)))) || all[0] : all[0];
            const q = turf.pointOnFeature(g).geometry.coordinates; ll = { lng: q[0], lat: q[1] }; pt = map.project(ll); fs = all;
          }
        }
        if (fs.length || ++k > 40) {
          if (!fs.length) onFail?.();
          map.fire('click', { lngLat: maplibregl.LngLat.convert(ll), point: pt, originalEvent: {} });
          const h = label && $('#card h3'); if (h) h.insertAdjacentHTML('beforebegin', `<p class="found-by">${label}</p>`);
        }
        else setTimeout(tryClick, 250);
      };
      tryClick();
    };
    map.once('moveend', go);
  };
  function handleClick(e) {
    // istoriniame režime: paspaudus ženkliuką ar užrašą – tik jo aprašymas, be kitų kortelių
    if (e.originalEvent?.target?.closest?.('.maplibregl-marker, .maplibregl-popup')) return;
    if (tool === 'merge' && !editing) { mergeApi.click(e); return; }
    if (drawings.isLive()) { if (!drawings.liveClick(e)) return; }
    else if (tool !== 'static' || editing) return;
    if (drawings.justFinished()) return;
    if (drawings.click(e)) return;
    if (drawOpen) { drawings.deselect(); return; } // braižant savivaldybių ir kitų kortelių neatidarom
    // visi įjungti sluoksniai, kurie toje vietoje ką nors turi, prideda savo dalį į tą pačią kortelę
    // nutolinus (12–13 mastelis) paspaudus sklypą – priartinama iki jo ir atidaroma įprasta kortelė
    if (map.getZoom() < 14) {
      const ol = (parcelOverview || []).map((_, i) => 'parcels-ofill-' + i).filter(id => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') === 'visible');
      if (ol.length && map.queryRenderedFeatures(e.point, { layers: ol }).length) {
        const ll = e.lngLat;
        map.easeTo({ center: ll, zoom: 16, duration: 700 });
        // laukiama, kol įsikels tikslios sklypų plytelės (idle gali neateiti, jei kuris nors kitas šaltinis stringa)
        map.once('moveend', () => {
          let k = 0;
          const tryClick = () => {
            const pt = map.project(ll);
            const pl = parcelFillIds().filter(id => map.getLayer(id));
            if (map.queryRenderedFeatures(pt, { layers: pl }).length || ++k > 40) map.fire('click', { lngLat: ll, point: pt, originalEvent: {} });
            else setTimeout(tryClick, 200);
          };
          tryClick();
        });
        return;
      }
    }
    cardStack = { n: 0 };
    let parcel = null;
    try {
      lidar?.click(e); szns?.click(e); aplinka?.click(e); overlays?.click(e); rcExtraClick(e); osmRoads?.click(e); themes?.click(e); osmNets?.click(e); nets?.click(e);
      const pl = parcelFillIds().filter(id => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') === 'visible');
      if (pl.length) { const p = map.queryRenderedFeatures(e.point, { layers: pl })[0]; if (p) parcel = parcelCard(p, e.lngLat); }
      buildings?.click(e); elections?.click(e);
      if (parcel && geo?.active()) geo.summary(parcel, e.lngLat, 'Žemės sklype'); else geo?.click(e);
      plans?.click(e);
    } finally {
      const n = cardStack.n; cardStack = null;
      if (n) {
        setSel(null); cardFeature = parcel ? { lvl: 'parcel', f: parcel } : null;
        if (parcel) setSel(parcel);
        return;
      }
    }
    const hit = pick(e.point);
    if (!hit) {
      const inLT = (data.savivaldybes?.features || []).some(f => turf.booleanPointInPolygon([e.lngLat.lng, e.lngLat.lat], f));
      if (window.hist?.active()) { $('#card').hidden = true; setSel(null); cardFeature = null; return; }
      if (inLT && window.Government) { stateCard(e.lngLat); return; }
      showCard(`<p class="eyebrow">Taškas</p><h3>Koordinatės</h3>${pointRows(e.lngLat)}`); setSel(null); cardFeature = null; return;
    }
    const f = data[hit.source].features[hit.id];
    adminCard(hit.source, f, e.lngLat);
  }
}
}
