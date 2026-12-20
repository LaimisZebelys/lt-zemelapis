// Serverio paveikslėlių (WMS / ArcGIS export) sluoksniai, kurie išlieka sukant ir pakreipiant žemėlapį:
// užklausiama visa matoma sritis (EPSG:3857), o paveikslėlis ekrane ištempiamas per 4 kampus CSS matrix3d (projekcinė transformacija).
(function () {
  const R = 20037508.342789244, WORLD = 2 * R;
  const merc = (lng, lat) => [lng * R / 180, Math.log(Math.tan((90 + lat) * Math.PI / 360)) * R / Math.PI];
  const unmerc = (x, y) => [x / R * 180, Math.atan(Math.exp(y / R * Math.PI)) * 360 / Math.PI - 90];
  // ką užklausti: bbox, paveikslėlio dydis pikseliais (W, H), dpi ir ArcGIS mastelis, atitinkantis dabartinį priartinimą
  function view(map, maxCss = 2048) {
    const c = map.getCanvas(), w = c.clientWidth, h = c.clientHeight, k = Math.min(2, window.devicePixelRatio || 1);
    const b = map.getBounds();
    let [x0, y0] = merc(b.getWest(), Math.max(-85, b.getSouth())), [x1, y1] = merc(b.getEast(), Math.min(85, b.getNorth()));
    const mpp = WORLD / (512 * Math.pow(2, map.getZoom()));       // Merkatoriaus metrai viename CSS taške
    const flat = Math.abs(map.getPitch()) < 0.5 && Math.abs(map.getBearing()) < 0.5;
    let wc = flat ? w : (x1 - x0) / mpp, hc = flat ? h : (y1 - y0) / mpp;
    const s = Math.min(1, maxCss / Math.max(wc, hc));            // stipriai pakreipus – tolimas plotas didelis, mažinama raiška
    wc *= s; hc *= s;
    const W = Math.min(4096, Math.round(wc * k)), H = Math.min(4096, Math.round(hc * k));
    return { bbox: [x0, y0, x1, y1], W, H, css: [W / k, H / k], dpi: Math.round(96 * k * s), scale: mpp * 96 / 0.0254 };
  }
  // paveikslėlį el (bbox, css dydis [w, h]) ištempti į ekrano keturkampį
  function place(map, el, bbox, css) {
    if (!bbox) return;
    const [x0, y0, x1, y1] = bbox, [w, h] = css;
    const p = [[x0, y1], [x1, y1], [x1, y0], [x0, y0]].map(([x, y]) => map.project(unmerc(x, y)));
    const dx1 = p[1].x - p[2].x, dx2 = p[3].x - p[2].x, dx3 = p[0].x - p[1].x + p[2].x - p[3].x;
    const dy1 = p[1].y - p[2].y, dy2 = p[3].y - p[2].y, dy3 = p[0].y - p[1].y + p[2].y - p[3].y;
    let g = 0, q = 0;
    if (Math.abs(dx3) > 1e-6 || Math.abs(dy3) > 1e-6) { const det = dx1 * dy2 - dx2 * dy1; g = (dx3 * dy2 - dx2 * dy3) / det; q = (dx1 * dy3 - dx3 * dy1) / det; }
    const a = p[1].x - p[0].x + g * p[1].x, bb = p[3].x - p[0].x + q * p[3].x, d = p[1].y - p[0].y + g * p[1].y, e = p[3].y - p[0].y + q * p[3].y;
    Object.assign(el.style, { left: '0px', top: '0px', width: w + 'px', height: h + 'px',
      transform: `matrix3d(${a / w},${d / w},0,${g / w},${bb / h},${e / h},0,${q / h},0,0,1,0,${p[0].x},${p[0].y},0,1)` });
  }
  window.OverlayWarp = { view, place, merc, unmerc };
})();
