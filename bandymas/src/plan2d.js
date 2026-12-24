// 2D situacijos planas AutoCAD'ui (DXF R12, LKS94 tikromis koordinatėmis, metrais).
// Vienas failas, daug tvarkingų sluoksnių: sklypas su kampų koordinatėmis ir kraštinių ilgiais, kaimyniniai sklypai,
// pastatai su aukščiais, gatvės su pavadinimais, geležinkelis, vanduo, horizontalės, apsaugos zonos, inžineriniai tinklai,
// medžiai (LiDAR), galima statybos zona, nuolydžiai, triukšmas – ir brėžinio rėmelis su spaudu, koordinačių tinkleliu,
// šiaurės rodykle, mastelio juosta ir legenda (A3, mastelis parenkamas automatiškai).
// Plan2D.dxf({...}) → Uint8Array (ANSI 1257). Duomenis surenka app.js (exportCurrent, kind 'plan').
(function () {
  const SCALES = [200, 250, 500, 1000, 2000, 5000, 10000, 25000];
  // sluoksniai: [pavadinimas, ACI spalva, įjungtas, aprašas legendoje]
  const LAYERS = [
    ['SKLYPO_RIBA', 1, 1, 'Sklypo (ploto) riba'], ['SKLYPO_KAMPAI', 1, 1, 'Ribos taškų numeriai'], ['SKLYPO_KRASTINES', 1, 1, 'Kraštinių ilgiai, m'],
    ['KAIMYNINIAI_SKLYPAI', 8, 1, 'Kiti kadastro sklypai'], ['KADASTRO_NR', 8, 1, 'Kadastro numeriai'],
    ['PASTATAI', 7, 1, 'Pastatai'], ['PASTATU_AUKSCIAI', 7, 1, 'Pastato aukštis, m'],
    ['GATVES_ASYS', 9, 0, 'Gatvių ašys'], ['GATVIU_KRASTAI', 8, 1, 'Gatvių ir kelių kraštai'], ['GATVIU_PAVADINIMAI', 7, 1, 'Gatvių pavadinimai'],
    ['GELEZINKELIAI', 14, 1, 'Geležinkelis'], ['VANDUO', 5, 1, 'Vandens telkiniai ir tėkmės'],
    ['HORIZONTALES', 33, 1, 'Horizontalės'], ['HORIZ_PAGRINDINES', 30, 1, 'Pagrindinės horizontalės'], ['HORIZ_ZYMES', 31, 1, 'Aukščiai, m LAS07'],
    ['APSAUGOS_ZONA_ELEKTRA', 10, 1, 'Elektros linijų apsaugos zona'], ['APSAUGOS_ZONA_DUJOS', 40, 1, 'Dujotiekių apsaugos zona'],
    ['APSAUGOS_ZONA_KELIAI', 200, 1, 'Kelių apsaugos zona'], ['APSAUGOS_ZONA_GELEZINKELIS', 24, 1, 'Geležinkelio apsaugos zona'], ['APSAUGOS_ZONU_UZRASAI', 6, 1, 'Zonų užrašai'],
    ['TINKLAI_ELEKTRA', 1, 1, 'Elektros linijos (35–330 kV)'], ['TINKLAI_DUJOS', 50, 1, 'Magistraliniai dujotiekiai'], ['TINKLU_UZRASAI', 7, 1, 'Tinklų užrašai'],
    ['MEDZIAI', 3, 1, 'Medžiai (LiDAR), laja'], ['MEDZIU_AUKSCIAI', 3, 0, 'Medžių aukštis, m'],
    ['STATYBOS_ZONA', 92, 1, 'Galima statybos zona (orientacinė)'], ['STATYBOS_ZONA_UZPILDAS', 92, 1, 'Statybos zonos užpildas'],
    ['NUOLYDIS_10_20', 40, 0, 'Nuolydis 10–20 %'], ['NUOLYDIS_VIRS_20', 20, 0, 'Nuolydis > 20 %'],
    ['TRIUKSMAS_LDVN', 6, 0, 'Triukšmo zonos Ldvn, dB'],
    ['PAKRANTES_JUOSTA', 4, 1, 'Vandens telkinio pakrantės apsaugos juosta'], ['VANDENS_APSAUGOS_ZONA', 150, 1, 'Vandens telkinio apsaugos zona'],
    ['POTVYNIAI_10', 4, 1, 'Potvynis kartą per 10 m.'], ['POTVYNIAI_100', 140, 1, 'Potvynis kartą per 100 m.'], ['POTVYNIAI_1000', 150, 0, 'Potvynis kartą per 1000 m.'],
    ['SAUGOMOS_TERITORIJOS', 3, 1, 'Saugomos teritorijos'], ['NATURA_2000', 82, 1, 'Natura 2000 teritorijos'],
    ['PAVELDAS', 1, 1, 'Kultūros paveldo objektai (KVR)'], ['FUNKCINES_ZONOS', 6, 1, 'Planų funkcinės zonos ir reglamentai (TPDR)'],
    ['ADRESAI', 7, 1, 'Pastatų numeriai'], ['PJUVIU_LINIJOS', 1, 1, 'Pjūvių linijos (A–A′ …)'], ['ZONU_UZRASAI_KITI', 6, 1, 'Zonų ir teritorijų pavadinimai'],
    ['REMELIS', 7, 1, ''], ['KOORD_TINKLAS', 8, 1, ''], ['LEGENDA', 7, 1, ''], ['SPAUDAS', 7, 1, ''], ['KAMPU_KOORDINATES', 7, 1, '']
  ];
  const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
  const fmtN = (v, d = 2) => (+v).toFixed(d).replace('.', ',');

  function W() {
    const o = [], g = (c, v) => o.push(c, v), f = x => (+x).toFixed(3);
    const used = new Set();
    const L = l => { used.add(l); return l; };
    return {
      used,
      poly(layer, pts, closed = false) {
        if (!pts || pts.length < 2) return;
        g(0, 'POLYLINE'); g(8, L(layer)); g(66, 1); g(70, closed ? 1 : 0); g(10, '0.0'); g(20, '0.0'); g(30, '0.0');
        for (const p of pts) { g(0, 'VERTEX'); g(8, layer); g(10, f(p[0])); g(20, f(p[1])); g(30, '0.0'); }
        g(0, 'SEQEND'); g(8, layer);
      },
      line(layer, a, b) { g(0, 'LINE'); g(8, L(layer)); g(10, f(a[0])); g(20, f(a[1])); g(30, '0.0'); g(11, f(b[0])); g(21, f(b[1])); g(31, '0.0'); },
      circle(layer, c, r) { g(0, 'CIRCLE'); g(8, L(layer)); g(10, f(c[0])); g(20, f(c[1])); g(30, '0.0'); g(40, f(r)); },
      solid(layer, a, b, c, d = c) { g(0, 'SOLID'); g(8, L(layer)); [a, b, d, c].forEach((p, i) => { g(10 + i, f(p[0])); g(20 + i, f(p[1])); g(30 + i, '0.0'); }); },
      // al: 0 kairė, 1 centras, 2 dešinė; va: 0 apačia (bazinė linija), 2 vidurys
      text(layer, p, h, s, { rot = 0, al = 0, va = 0 } = {}) {
        if (s == null || s === '') return;
        g(0, 'TEXT'); g(8, L(layer)); g(10, f(p[0])); g(20, f(p[1])); g(30, '0.0'); g(40, f(h)); g(1, String(s).replace(/[\r\n]+/g, ' '));
        if (rot) g(50, (+rot).toFixed(1));
        if (al || va) { g(72, al); g(11, f(p[0])); g(21, f(p[1])); g(31, '0.0'); if (va) g(73, va); }
      },
      // brūkšniuotė: lygiagrečios linijos poligono viduje (žiedai – [[E,N]…], pirmas – išorinis)
      hatch(layer, rings, sp, ang = 45) {
        const a = ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
        const R = rings.map(r => r.map(([x, y]) => [x * ca + y * sa, -x * sa + y * ca]));
        let y0 = Infinity, y1 = -Infinity; for (const r of R) for (const p of r) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        let n = 0;
        for (let y = Math.ceil(y0 / sp) * sp; y <= y1 && n < 4000; y += sp) {
          const xs = [];
          for (const r of R) for (let i = 0; i < r.length - 1; i++) { const p = r[i], q = r[i + 1]; if ((p[1] <= y) !== (q[1] <= y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
          xs.sort((u, v) => u - v);
          for (let k = 0; k + 1 < xs.length; k += 2) { const b = (x) => [x * ca - y * sa, x * sa + y * ca]; this.line(layer, b(xs[k]), b(xs[k + 1])); n++; }
        }
      },
      out(ext, layers) {
        const h = [], G = (c, v) => h.push(c, v);
        G(999, 'lt-zemelapis.lt – 2D situacijos planas'); G(999, 'Koordinatės LKS94 (EPSG:3346), metrai; aukščiai LAS07');
        G(0, 'SECTION'); G(2, 'HEADER'); G(9, '$ACADVER'); G(1, 'AC1009'); G(9, '$DWGCODEPAGE'); G(3, 'ANSI_1257'); G(9, '$INSUNITS'); G(70, 6);
        G(9, '$EXTMIN'); G(10, f(ext[0])); G(20, f(ext[1])); G(30, '0.0'); G(9, '$EXTMAX'); G(10, f(ext[2])); G(20, f(ext[3])); G(30, '0.0');
        G(9, '$LIMMIN'); G(10, f(ext[0])); G(20, f(ext[1])); G(9, '$LIMMAX'); G(10, f(ext[2])); G(20, f(ext[3])); G(0, 'ENDSEC');
        G(0, 'SECTION'); G(2, 'TABLES');
        G(0, 'TABLE'); G(2, 'VPORT'); G(70, 1); G(0, 'VPORT'); G(2, '*ACTIVE'); G(70, 0); G(10, '0.0'); G(20, '0.0'); G(11, '1.0'); G(21, '1.0');
        G(12, f((ext[0] + ext[2]) / 2)); G(22, f((ext[1] + ext[3]) / 2)); G(13, '0.0'); G(23, '0.0'); G(14, '1.0'); G(24, '1.0'); G(15, '0.0'); G(25, '0.0');
        G(16, '0.0'); G(26, '0.0'); G(36, '1.0'); G(17, '0.0'); G(27, '0.0'); G(37, '0.0'); G(40, f(Math.max(ext[3] - ext[1], (ext[2] - ext[0]) / 1.5) * 1.05)); G(41, '1.5'); G(42, '50.0');
        G(43, '0.0'); G(44, '0.0'); G(50, '0.0'); G(51, '0.0'); G(71, 0); G(72, 100); G(73, 1); G(74, 3); G(75, 0); G(76, 0); G(77, 0); G(78, 0); G(0, 'ENDTAB');
        G(0, 'TABLE'); G(2, 'LTYPE'); G(70, 2);
        G(0, 'LTYPE'); G(2, 'CONTINUOUS'); G(70, 0); G(3, 'Solid line'); G(72, 65); G(73, 0); G(40, '0.0');
        G(0, 'LTYPE'); G(2, 'DASHED'); G(70, 0); G(3, '__ __ __'); G(72, 65); G(73, 2); G(40, '1.0'); G(49, '0.6'); G(49, '-0.4'); G(0, 'ENDTAB');
        G(0, 'TABLE'); G(2, 'STYLE'); G(70, 1); G(0, 'STYLE'); G(2, 'STANDARD'); G(70, 0); G(40, '0.0'); G(41, '0.85'); G(50, '0.0'); G(71, 0); G(42, '2.5'); G(3, 'arial.ttf'); G(4, ''); G(0, 'ENDTAB');
        const ls = layers.filter(l => used.has(l[0]));
        G(0, 'TABLE'); G(2, 'LAYER'); G(70, ls.length);
        for (const [nm, col, on] of ls) { G(0, 'LAYER'); G(2, nm); G(70, 0); G(62, on ? col : -col); G(6, /^APSAUGOS_ZONA|STATYBOS_ZONA$/.test(nm) ? 'DASHED' : 'CONTINUOUS'); }
        G(0, 'ENDTAB'); G(0, 'ENDSEC');
        G(0, 'SECTION'); G(2, 'ENTITIES');
        let s = ''; for (let i = 0; i < h.length; i += 2) s += String(h[i]).padStart(3) + '\r\n' + h[i + 1] + '\r\n';
        for (let i = 0; i < o.length; i += 2) s += String(o[i]).padStart(3) + '\r\n' + o[i + 1] + '\r\n';
        s += '  0\r\nENDSEC\r\n  0\r\nEOF\r\n';
        return s;
      }
    };
  }

  const EN = ([lo, la]) => toLKS94(lo, la);
  const ringsOf = g => { g = g?.geometry || g; if (!g) return []; return g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; };
  const linesOf = g => { g = g?.geometry || g; if (!g) return []; return g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []; };
  const clip = (geom, area) => { try { return turf.intersect(turf.featureCollection([turf.feature(geom.geometry || geom), area])); } catch { return null; } };
  const clipLine = (coords, area) => { try { const ln = turf.lineString(coords); if (turf.booleanWithin(ln, area)) return [coords]; const sp = turf.lineSplit(ln, turf.polygonToLine(area)); return (sp.features.length ? sp.features : [ln]).filter(s => { const c = turf.along(s, turf.length(s) / 2); return turf.booleanPointInPolygon(c, area); }).map(s => s.geometry.coordinates); } catch { return []; } };
  const midOf = pts => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); let acc = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + d >= L / 2) { const u = (L / 2 - acc) / (d || 1), a = pts[i - 1], b = pts[i]; let rot = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (rot > 90) rot -= 180; if (rot < -90) rot += 180; return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], rot, L }; } acc += d; } return { p: pts[0], rot: 0, L }; };

  function dxf(o) {
    const { poly, props = {}, name = '', area, mesh, ground, buildings = [], lines = [], osm = [], zones = [], nets = {}, trees = [], noise = [], areas = [], points = [], sections = [], date = new Date() } = o;
    const w = W();
    // ---------- brėžinio dydis ir mastelis (A3 gulsčias: 420×297; rėmelis kairėje 20 mm, kitur 5 mm; dešinėje – legendos ir spaudo juosta) ----------
    const eb = turf.bbox(area), cs = [[eb[0], eb[1]], [eb[2], eb[1]], [eb[2], eb[3]], [eb[0], eb[3]]].map(EN);
    const X0 = Math.min(...cs.map(c => c[0])), X1 = Math.max(...cs.map(c => c[0])), Y0 = Math.min(...cs.map(c => c[1])), Y1 = Math.max(...cs.map(c => c[1]));
    const MAPW = 300, MAPH = 277, PANEL = 95;   // mm: žemėlapio laukas ir dešinė juosta
    const scale = SCALES.find(s => (X1 - X0) * 1000 / s <= MAPW && (Y1 - Y0) * 1000 / s <= MAPH) || SCALES[SCALES.length - 1];
    const k = scale / 1000, th = 2.5 * k, cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2;
    const m0 = [cx - MAPW / 2 * k, cy - MAPH / 2 * k], m1 = [cx + MAPW / 2 * k, cy + MAPH / 2 * k];   // žemėlapio lauko kampai
    const P = (x, y) => [m0[0] + x * k, m0[1] + y * k];   // mm nuo žemėlapio lauko apatinio kairiojo kampo → modelis
    const cut = area;   // mastelis parinktas taip, kad visas plotas su aplinka telpa žemėlapio lauke

    // ---------- turinys ----------
    // horizontalės
    let iv = null;
    if (mesh?.pos?.length && window.modelExport?.contours) {
      const c = modelExport.contours(mesh); iv = c.iv; let labels = 0;
      for (const ln of c.lines) {
        const pts = ln.pts.map(([x, y]) => [x + mesh.E0, y + mesh.N0]); const major = modelExport.isMajor(ln.z, c.iv);
        w.poly(major ? 'HORIZ_PAGRINDINES' : 'HORIZONTALES', pts);
        const every = 80 * k; let acc = every * 0.4;
        for (let i = 1; i < pts.length && labels < 1500; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc < every) continue; acc = 0; labels++;
          const a = pts[i - 1], b = pts[i]; let rot = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (rot > 90) rot -= 180; if (rot < -90) rot += 180;
          w.text('HORIZ_ZYMES', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], th * 0.8, fmtN(ln.z, ln.z % 1 ? 2 : 0), { rot, al: 1, va: 2 }); }
      }
    }
    // kaimyniniai sklypai ir gatvės (iš ContextData – jau LKS94)
    const parcels = new Map();
    for (const ln of lines) {
      const pts = ln.pts.map(p => [p[0], p[1]]);
      if (ln.layer === 'SKLYPAI') { w.poly('KAIMYNINIAI_SKLYPAI', pts); const nr = (ln.name || '').replace(/^Sklypas\s*/, ''); if (nr) { const a = parcels.get(nr) || []; a.push(...pts); parcels.set(nr, a); } }
      else if (ln.layer === 'KELIU_KRASTAI') w.poly('GATVIU_KRASTAI', pts);
      else if (ln.layer === 'KELIU_ASYS') { w.poly('GATVES_ASYS', pts); const m = midOf(pts); if (ln.name && m.L > 30 * k) w.text('GATVIU_PAVADINIMAI', m.p, th * 1.1, ln.name, { rot: m.rot, al: 1, va: 2 }); }
      else if (/TAK/.test(ln.layer)) w.poly('GATVIU_KRASTAI', pts);
      else if (/VAND/.test(ln.layer)) w.poly('VANDUO', pts);
    }
    for (const [nr, pts] of parcels) { if (nr === props.cadastral_number) continue; const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]); w.text('KADASTRO_NR', c, th * 0.8, nr, { al: 1, va: 2 }); }
    // OSM: geležinkelis, vanduo
    for (const e of osm) {
      const t = e.tags || {}; if (!e.geometry || e.geometry.length < 2) continue;
      const c = e.geometry.map(p => [p.lon, p.lat]);
      const lay = t.railway === 'rail' || t.railway === 'light_rail' ? 'GELEZINKELIAI' : t.waterway || t.natural === 'water' ? 'VANDUO' : null; if (!lay) continue;
      for (const part of clipLine(c, cut)) w.poly(lay, part.map(EN), false);
    }
    // pastatai
    for (const b of buildings) {
      const rs = ringsOf(b.geom); if (!rs.length) continue;
      let any = false;
      for (const p of rs) for (const r of p) { const e = r.map(EN); if (e.some(([E, N]) => E >= m0[0] && E <= m1[0] && N >= m0[1] && N <= m1[1])) { w.poly('PASTATAI', e, true); any = true; } }
      const h = b.p?.hm ?? b.p?.h ?? b.h; if (!any || !h) continue;
      try { const c = EN(turf.pointOnFeature(turf.feature(b.geom)).geometry.coordinates); w.text('PASTATU_AUKSCIAI', c, th * 0.8, fmtN(h, 1) + ' m', { al: 1, va: 2 }); } catch {}
    }
    // apsaugos zonos
    const ZL = { el: 'APSAUGOS_ZONA_ELEKTRA', gas: 'APSAUGOS_ZONA_DUJOS', road: 'APSAUGOS_ZONA_KELIAI', rail: 'APSAUGOS_ZONA_GELEZINKELIS' };
    const zonesIn = [];
    for (const z of zones) {
      const g = clip(z.zone, cut); if (!g) continue; zonesIn.push(z);
      for (const p of ringsOf(g)) for (const r of p) w.poly(ZL[z.kind] || 'APSAUGOS_ZONA_KELIAI', r.map(EN), true);
      try { const c = EN(turf.pointOnFeature(g).geometry.coordinates); w.text('APSAUGOS_ZONU_UZRASAI', c, th * 0.9, `${z.name || ''} – apsaugos zona ${z.width} m`, { al: 1, va: 2 }); } catch {}
    }
    // kiti apribojimai: pakrantės juostos, potvyniai, saugomos teritorijos, planų funkcinės zonos ({ layer, geom, label })
    const inField = c => c[0] >= m0[0] && c[0] <= m1[0] && c[1] >= m0[1] && c[1] <= m1[1];
    const labelsAt = [];
    for (const a of areas) {
      let g = null; try { g = clip(turf.feature(a.geom), cut); } catch {} if (!g) continue;
      for (const p of ringsOf(g)) for (const r of p) w.poly(a.layer, r.map(EN), true);
      if (!a.label) continue;
      try { const c = EN(turf.pointOnFeature(g).geometry.coordinates); if (labelsAt.some(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < 12 * k)) c[1] -= 4 * k; labelsAt.push(c);
        w.text(a.textLayer || 'ZONU_UZRASAI_KITI', c, th * 0.85, a.label, { al: 1, va: 2 }); } catch {}
    }
    // taškai: paveldo objektai, pastatų numeriai ({ layer, c:[lon,lat], label, mark })
    for (const p of points) {
      const c = EN(p.c); if (!inField(c)) continue;
      if (p.mark) { const r = 1.4 * k; w.poly(p.layer, [[c[0] - r, c[1] - r], [c[0] + r, c[1] - r], [c[0] + r, c[1] + r], [c[0] - r, c[1] + r]], true); }
      if (p.label) w.text(p.layer, p.mark ? [c[0] + 2 * k, c[1] + 1 * k] : c, th * (p.mark ? 0.8 : 0.75), p.label, p.mark ? {} : { al: 1, va: 2 });
    }
    // pjūvių linijos su žymėmis (tos pačios, kaip pjūvių DXF faile)
    for (const q of sections) {
      const a = EN(q.a), b = EN(q.b), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!(L > 0)) continue;
      const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux, t = 4 * k;
      w.line('PJUVIU_LINIJOS', a, b);
      for (const [p, s2, lb] of [[a, -1, q.lab], [b, 1, q.lab + '′']]) {
        w.line('PJUVIU_LINIJOS', [p[0] - nx * t, p[1] - ny * t], [p[0] + nx * t, p[1] + ny * t]);
        w.text('PJUVIU_LINIJOS', [p[0] + ux * s2 * 3 * k + nx * 4 * k, p[1] + uy * s2 * 3 * k + ny * 4 * k], th * 1.4, lb, { al: 1, va: 2 });
      }
    }
    // inžineriniai tinklai
    for (const f of nets.el || []) for (const c of linesOf(f)) for (const part of clipLine(c, cut)) { const e = part.map(EN); w.poly('TINKLAI_ELEKTRA', e); const m = midOf(e); if (m.L > 40 * k) w.text('TINKLU_UZRASAI', m.p, th * 0.9, `${f.properties?.v || ''} kV${f.properties?.u ? ' (požeminė)' : ''}`, { rot: m.rot, al: 1, va: 2 }); }
    for (const f of nets.gas || []) for (const c of linesOf(f)) for (const part of clipLine(c, cut)) { const e = part.map(EN); w.poly('TINKLAI_DUJOS', e); const m = midOf(e); if (m.L > 40 * k) w.text('TINKLU_UZRASAI', m.p, th * 0.9, 'Dujotiekis', { rot: m.rot, al: 1, va: 2 }); }
    // medžiai (LiDAR)
    for (const t of trees) { const c = EN(t.c); if (c[0] < m0[0] || c[0] > m1[0] || c[1] < m0[1] || c[1] > m1[1]) continue; w.circle('MEDZIAI', c, Math.max(0.8, t.r)); w.circle('MEDZIAI', c, 0.25); if (t.h) w.text('MEDZIU_AUKSCIAI', [c[0] + 0.3, c[1] + 0.3], th * 0.6, fmtN(t.h, 0)); }
    // triukšmas (Ldvn), išjungtas sluoksnis
    for (const s of noise) { if (s.i !== 'd') continue; for (const p of ringsOf(s.g)) for (const r of p) w.poly('TRIUKSMAS_LDVN', r.map(EN), true); try { const c = EN(turf.pointOnFeature(s.g).geometry.coordinates); w.text('TRIUKSMAS_LDVN', c, th * 0.7, s.v + ' dB', { al: 1, va: 2 }); } catch {} }
    // nuolydžiai sklype (išjungti sluoksniai)
    if (ground) {
      const pb = turf.bbox(poly), stp = Math.max(1, Math.min(10, Math.sqrt(turf.area(poly)) / 60)), dLon = stp / (111320 * Math.cos(pb[1] * Math.PI / 180)), dLat = stp / 110540;
      let n = 0;
      for (let la = pb[1] + dLat / 2; la < pb[3] && n < 20000; la += dLat) for (let lo = pb[0] + dLon / 2; lo < pb[2]; lo += dLon) {
        if (!turf.booleanPointInPolygon([lo, la], poly)) continue; n++;
        const zx = (ground(lo + dLon / 2, la) - ground(lo - dLon / 2, la)) / stp, zy = (ground(lo, la + dLat / 2) - ground(lo, la - dLat / 2)) / stp, sl = Math.hypot(zx, zy) * 100;
        if (!(sl >= 10)) continue;
        const [E, N] = EN([lo, la]), h2 = stp / 2;
        w.solid(sl > 20 ? 'NUOLYDIS_VIRS_20' : 'NUOLYDIS_10_20', [E - h2, N - h2], [E + h2, N - h2], [E + h2, N + h2], [E - h2, N + h2]);
      }
    }
    // galima statybos zona: sklypas be apsaugos zonų ir 3 m nuo ribų
    let buildA = null;
    try {
      let free = turf.feature(poly.geometry || poly);
      for (const z of zones) { const d = turf.difference(turf.featureCollection([free, turf.feature(z.zone.geometry || z.zone)])); free = d || null; if (!free) break; }
      if (free) { const inner = turf.buffer(free, -0.003, { units: 'kilometers' }); if (inner && turf.area(inner) > 5) {
        buildA = turf.area(inner);
        for (const p of ringsOf(inner)) { const rs = p.map(r => r.map(EN)); rs.forEach(r => w.poly('STATYBOS_ZONA', r, true)); w.hatch('STATYBOS_ZONA_UZPILDAS', rs, 4 * k, 45); }
      } }
    } catch (e) { console.warn('statybos zona', e); }
    // sklypo riba, kampai, kraštinės
    const corners = [];
    for (const p of ringsOf(poly)) {
      const r = p[0].map(EN); w.poly('SKLYPO_RIBA', r, true);
      const pts = r.slice(0, -1).filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.05);
      const cxp = pts.reduce((a, q) => a + q[0] / pts.length, 0), cyp = pts.reduce((a, q) => a + q[1] / pts.length, 0);
      pts.forEach((q, i) => {
        const nr = corners.length + 1, nx = pts[(i + 1) % pts.length], d = Math.hypot(nx[0] - q[0], nx[1] - q[1]);
        corners.push({ nr, E: q[0], N: q[1], d });
        const dx = q[0] - cxp, dy = q[1] - cyp, dl = Math.hypot(dx, dy) || 1;
        w.circle('SKLYPO_KAMPAI', q, 0.6 * k); w.text('SKLYPO_KAMPAI', [q[0] + dx / dl * 3 * k, q[1] + dy / dl * 3 * k], th, String(nr), { al: 1, va: 2 });
        if (d > 6 * k) { let rot = Math.atan2(nx[1] - q[1], nx[0] - q[0]) * 180 / Math.PI; if (rot > 90) rot -= 180; if (rot < -90) rot += 180; const mx = (q[0] + nx[0]) / 2, my = (q[1] + nx[1]) / 2, ox = mx - cxp, oy = my - cyp, ol = Math.hypot(ox, oy) || 1;
          w.text('SKLYPO_KRASTINES', [mx + ox / ol * 1.8 * k, my + oy / ol * 1.8 * k], th * 0.85, fmtN(d), { rot, al: 1, va: 2 }); }
      });
    }

    // ---------- rėmelis ----------
    const R = (lay, a, b) => w.poly(lay, [a, [b[0], a[1]], b, [a[0], b[1]]], true);
    const sheet0 = P(-20, -10), sheet1 = P(MAPW + PANEL + 5, MAPH + 10);   // A3: 420×297
    R('REMELIS', sheet0, sheet1);
    R('REMELIS', m0, m1); R('REMELIS', P(MAPW, 0), P(MAPW + PANEL, MAPH));
    // koordinačių tinklelis: kryžiukai ir užrašai kraštuose
    const gs = nice((m1[0] - m0[0]) / 6);
    for (let E = Math.ceil(m0[0] / gs) * gs; E < m1[0]; E += gs) {
      for (let N = Math.ceil(m0[1] / gs) * gs; N < m1[1]; N += gs) { w.line('KOORD_TINKLAS', [E - 4 * k, N], [E + 4 * k, N]); w.line('KOORD_TINKLAS', [E, N - 4 * k], [E, N + 4 * k]); }
      w.line('KOORD_TINKLAS', [E, m0[1]], [E, m0[1] + 3 * k]); w.line('KOORD_TINKLAS', [E, m1[1]], [E, m1[1] - 3 * k]);
      w.text('KOORD_TINKLAS', [E, m0[1] - 4 * k], th * 0.8, 'Y ' + E.toFixed(0), { al: 1 });
    }
    for (let N = Math.ceil(m0[1] / gs) * gs; N < m1[1]; N += gs) {
      w.line('KOORD_TINKLAS', [m0[0], N], [m0[0] + 3 * k, N]); w.line('KOORD_TINKLAS', [m1[0], N], [m1[0] - 3 * k, N]);
      w.text('KOORD_TINKLAS', [m0[0] - 2 * k, N], th * 0.8, 'X ' + N.toFixed(0), { rot: 90, al: 1 });
    }
    // šiaurės rodyklė ir mastelio juosta
    const na = P(12, MAPH - 25);
    w.poly('REMELIS', [[na[0], na[1] + 14 * k], [na[0] + 4 * k, na[1]], [na[0], na[1] + 4 * k], [na[0] - 4 * k, na[1]]], true);
    w.solid('REMELIS', [na[0], na[1] + 14 * k], [na[0], na[1] + 4 * k], [na[0] + 4 * k, na[1]]);
    w.text('REMELIS', [na[0], na[1] + 16 * k], th * 1.4, 'Š', { al: 1 });
    const sb = nice(MAPW * k / 10), sbp = P(8, 8);
    for (let i = 0; i < 4; i++) { const a = [sbp[0] + i * sb / 2, sbp[1]], b = [sbp[0] + (i + 1) * sb / 2, sbp[1] + 1.5 * k]; R('REMELIS', a, b); if (i % 2 === 0) w.solid('REMELIS', a, [b[0], a[1]], b, [a[0], b[1]]); }
    w.text('REMELIS', [sbp[0], sbp[1] + 3 * k], th * 0.8, '0'); w.text('REMELIS', [sbp[0] + 2 * sb, sbp[1] + 3 * k], th * 0.8, sb * 2 + ' m', { al: 1 });
    // dešinė juosta: legenda
    let y = MAPH - 8; const px = MAPW + 5;
    w.text('LEGENDA', P(px, y), th * 1.4, 'SUTARTINIAI ŽENKLAI'); y -= 7;
    for (const [nm, col, on, desc] of LAYERS) {
      if (!desc || !w.used.has(nm) || /ZYMES|UZRASAI|AUKSCIAI|KAMPAI|KRASTINES|KADASTRO_NR|PAVADINIMAI|UZPILDAS|ASYS/.test(nm) || y < 125) continue;
      const a = P(px, y + 1), b = P(px + 10, y + 1);
      if (/NUOLYDIS/.test(nm)) { const c = P(px + 10, y + 3); w.solid(nm, a, b, c, P(px, y + 3)); }
      else if (nm === 'MEDZIAI') w.circle(nm, P(px + 5, y + 1.5), 1.5 * k);
      else if (nm === 'STATYBOS_ZONA') { R(nm, P(px, y - 0.5), P(px + 10, y + 3)); w.hatch('STATYBOS_ZONA_UZPILDAS', [[P(px, y - 0.5), P(px + 10, y - 0.5), P(px + 10, y + 3), P(px, y + 3), P(px, y - 0.5)]], 1 * k); }
      else w.line(nm, a, b);
      w.text('LEGENDA', P(px + 13, y), th * 0.85, desc + (on ? '' : ' (sl. išjungtas)'));
      y -= 5;
    }
    // kampų koordinatės
    y = Math.min(y, 125) - 3;
    w.text('KAMPU_KOORDINATES', P(px, y), th * 1.1, 'RIBOS TAŠKŲ KOORDINATĖS (LKS94)'); y -= 5;
    w.text('KAMPU_KOORDINATES', P(px, y), th * 0.8, 'Nr.'); w.text('KAMPU_KOORDINATES', P(px + 8, y), th * 0.8, 'X (šiaurė)'); w.text('KAMPU_KOORDINATES', P(px + 36, y), th * 0.8, 'Y (rytai)'); w.text('KAMPU_KOORDINATES', P(px + 64, y), th * 0.8, 'Iki kito, m');
    y -= 1.5; w.line('KAMPU_KOORDINATES', P(px, y), P(px + 88, y)); y -= 4;
    const maxRows = Math.max(3, Math.floor((y - 62) / 3.6));
    for (const c of corners.slice(0, maxRows)) { w.text('KAMPU_KOORDINATES', P(px, y), th * 0.8, String(c.nr)); w.text('KAMPU_KOORDINATES', P(px + 8, y), th * 0.8, fmtN(c.N)); w.text('KAMPU_KOORDINATES', P(px + 36, y), th * 0.8, fmtN(c.E)); w.text('KAMPU_KOORDINATES', P(px + 64, y), th * 0.8, fmtN(c.d)); y -= 3.6; }
    if (corners.length > maxRows) { w.text('KAMPU_KOORDINATES', P(px, y), th * 0.8, `… dar ${corners.length - maxRows} taškų – sluoksnyje SKLYPO_KAMPAI`); y -= 3.6; }
    // spaudas (apačioje dešinėje)
    const s0 = MAPW, sy = 0; R('SPAUDAS', P(s0, sy), P(s0 + PANEL, sy + 58));
    const rows = [
      ['SITUACIJOS PLANAS', 1.6],
      [props.cadastral_number ? `Sklypas ${props.cadastral_number}` : (name || 'Pasirinktas plotas'), 1.15],
      [[props.area_ha ? `${fmtN(props.area_ha, 4)} ha` : `${fmtN(turf.area(poly) / 10000, 4)} ha`, props.purpose].filter(Boolean).join(' · '), 0.85],
      [buildA ? `Galima statybos zona ~${fmtN(buildA, 0)} m² (be SŽNS zonų, 3 m nuo ribų)` : '', 0.8],
      [`Mastelis M 1:${scale}   ·   Lapas A3`, 1.0],
      [`Koordinatės LKS94 (EPSG:3346), aukščiai LAS07${iv ? `, horizontalės kas ${String(iv).replace('.', ',')} m` : ''}`, 0.8],
      [`Parengta ${date.toISOString().slice(0, 10)} · lt-zemelapis.lt`, 0.8],
      ['Šaltiniai: RC (kadastras, gatvės), NŽT GRPK (pastatai, tinklai, SŽNS),', 0.7],
      ['OpenStreetMap, aukščių modelis / LiDAR, NVSC (triukšmas).', 0.7],
      ['Orientacinis planas – ne geodezinė nuotrauka; tikslinti prieš projektuojant.', 0.7]
    ];
    let yy = sy + 52; for (const [t, hm] of rows) { if (t) w.text('SPAUDAS', P(s0 + 3, yy), th * hm, t); yy -= hm >= 1.5 ? 7 : 5.3; }
    w.line('SPAUDAS', P(s0, sy + 44), P(s0 + PANEL, sy + 44));

    return modelExport.cp1257(w.out([sheet0[0], sheet0[1], sheet1[0], sheet1[1]], LAYERS));
  }
  window.Plan2D = { dxf, SCALES };
})();
