// 3D modelio aplinka: keliai, geležinkeliai, vanduo (OpenStreetMap per Overpass; jei nepasiekiama – RC gatvės),
// kaimyniniai sklypai (RC kadastro žemėlapis). Viskas paverčiama bendra forma, kurią naudoja IFC, DXF ir OBJ eksportas:
//   { surfaces: [{ layer, name, type, color:[r,g,b], tris:[[x,y,z],…] }], lines: [{ layer, name, pts:[[x,y,z],…], color }], notes:[] }
// Koordinatės vietinės: x = E−E0, y = N−N0 (LKS94), z – aukštis LAS07.
(function () {
  const dec = new TextDecoder();
  // ---------- MVT (vektorinės plytelės) dekoderis: taškai, linijos, poligonai ----------
  function reader(buf) {
    const b = new Uint8Array(buf); let p = 0;
    const varint = () => { let v = 0, s = 0, x; do { x = b[p++]; v += (x & 0x7f) * 2 ** s; s += 7; } while (x & 0x80); return v; };
    return { b, get p() { return p; }, varint, bytes() { const n = varint(); const o = b.subarray(p, p + n); p += n; return o; },
      skip(t) { if (t === 0) varint(); else if (t === 1) p += 8; else if (t === 2) { const n = varint(); p += n; } else if (t === 5) p += 4; } };
  }
  function value(u8) {
    const r = reader(u8.slice().buffer); let v = null;
    while (r.p < r.b.length) { const t = r.varint(), f = t >> 3;
      if (f === 1) v = dec.decode(r.bytes()); else if (f === 2) { v = new DataView(r.b.buffer, r.p, 4).getFloat32(0, true); r.skip(5); } else if (f === 3) { v = new DataView(r.b.buffer, r.p, 8).getFloat64(0, true); r.skip(1); }
      else if (f === 4 || f === 5) v = r.varint(); else if (f === 6) { const x = r.varint(); v = x % 2 ? -(x + 1) / 2 : x / 2; } else if (f === 7) v = !!r.varint(); else r.skip(t & 7); }
    return v;
  }
  const packed = u8 => { const r = reader(u8.slice().buffer), out = []; while (r.p < r.b.length) out.push(r.varint()); return out; };
  // → [{ type: 2|3, props, parts: [[[lon,lat],…],…] }]
  function decode(buf, layer, z, tx, ty) {
    const r = reader(buf), out = [];
    while (r.p < r.b.length) {
      const tag = r.varint(); if (tag >> 3 !== 3) { r.skip(tag & 7); continue; }
      const L = reader(r.bytes().slice().buffer); let name = '', ext = 4096; const keys = [], vals = [], feats = [];
      while (L.p < L.b.length) { const t = L.varint(), f = t >> 3;
        if (f === 1) name = dec.decode(L.bytes()); else if (f === 2) feats.push(L.bytes()); else if (f === 3) keys.push(dec.decode(L.bytes())); else if (f === 4) vals.push(value(L.bytes())); else if (f === 5) ext = L.varint(); else L.skip(t & 7); }
      if (name !== layer) continue;
      const n = 2 ** z, ll = (x, y) => { const X = (tx + x / ext) / n, Y = (ty + y / ext) / n; return [X * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) * 180 / Math.PI]; };
      for (const fb of feats) {
        const F = reader(fb.slice().buffer); let tags = [], geom = [], type = 0;
        while (F.p < F.b.length) { const t = F.varint(), f = t >> 3; if (f === 2) tags = packed(F.bytes()); else if (f === 3) type = F.varint(); else if (f === 4) geom = packed(F.bytes()); else F.skip(t & 7); }
        if (type < 1) continue;
        const props = {}; for (let i = 0; i < tags.length; i += 2) props[keys[tags[i]]] = vals[tags[i + 1]];
        const parts = []; let x = 0, y = 0, cur = null;
        for (let i = 0; i < geom.length;) {
          const c = geom[i++], cmd = c & 7, cnt = c >> 3;
          if (cmd === 7) { if (cur) cur.push(cur[0]); continue; }
          for (let k = 0; k < cnt; k++) { const dx = geom[i++], dy = geom[i++]; x += dx % 2 ? -(dx + 1) / 2 : dx / 2; y += dy % 2 ? -(dy + 1) / 2 : dy / 2;
            if (cmd === 1) { cur = [ll(x, y)]; parts.push(cur); } else cur.push(ll(x, y)); }
        }
        out.push({ type, props, parts });
      }
    }
    return out;
  }
  const tileXY = (lo, la, z) => { const r = la * Math.PI / 180, N = 2 ** z; return [Math.floor((lo + 180) / 360 * N), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * N)]; };
  async function pmFeatures(url, layer, bbox, z = 14, maxTiles = 64) {
    const pm = new pmtiles.PMTiles(url), [w, s, e, n] = bbox, [x0, y0] = tileXY(w, n, z), [x1, y1] = tileXY(e, s, z), out = [];
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > maxTiles) return null;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const t = await pm.getZxy(z, x, y).catch(() => null); if (!t?.data) continue;
      out.push(...decode(t.data, layer, z, x, y));
    }
    return out;
  }

  // ---------- duomenys ----------
  const ROAD_W = { motorway: 14, trunk: 12, primary: 9, secondary: 8, tertiary: 7, unclassified: 5.5, residential: 5.5, living_street: 5, service: 3.5, road: 5,
    motorway_link: 6, trunk_link: 6, primary_link: 6, secondary_link: 6, tertiary_link: 5, track: 3, pedestrian: 4, footway: 2, path: 1.5, cycleway: 2.5, steps: 2, bridleway: 2 };
  const ROAD_LT = { motorway: 'Magistralė', trunk: 'Magistralinis kelias', primary: 'Krašto kelias', secondary: 'Rajoninis kelias', tertiary: 'Vietinis kelias', residential: 'Gatvė',
    living_street: 'Gyvenamoji gatvė', service: 'Privažiavimas', track: 'Lauko kelias', footway: 'Pėsčiųjų takas', path: 'Takas', cycleway: 'Dviračių takas', pedestrian: 'Pėsčiųjų zona', steps: 'Laiptai', unclassified: 'Vietinis kelias' };
  // Overpass: du serveriai lygiagrečiai, imamas greitesnis; tam pačiam plotui – vieną kartą (ZIP kuria IFC, DXF ir OBJ iš eilės)
  const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  const opCache = new Map();
  function overpass(bbox) {
    const key = bbox.map(v => v.toFixed(5)).join(',');
    if (opCache.has(key)) return opCache.get(key);
    const [w, s, e, n] = bbox, b = `${s},${w},${n},${e}`;
    const q = `[out:json][timeout:50];(way["highway"](${b});way["railway"~"^(rail|tram|light_rail)$"](${b});way["waterway"~"^(river|stream|canal|ditch|drain)$"](${b});way["natural"="water"](${b});way["landuse"="reservoir"](${b});way["waterway"="riverbank"](${b}););out geom;`;
    const ctls = OVERPASS.map(() => new AbortController()), t = setTimeout(() => ctls.forEach(c => c.abort()), 60000);
    const pr = Promise.any(OVERPASS.map((u, i) => fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctls[i].signal })
      .then(async r => { if (!r.ok) throw new Error('Overpass ' + r.status); const j = await r.json(); if (!Array.isArray(j.elements)) throw new Error('blogas atsakymas'); ctls.forEach((c, k) => k !== i && c.abort()); return j.elements || []; })))
      .finally(() => clearTimeout(t));
    pr.catch(() => opCache.delete(key));
    opCache.set(key, pr); return pr;
  }

  // OpenFreeMap vektorinės plytelės (OpenMapTiles schema, © OpenStreetMap) – greitas ir patikimas šaltinis;
  // paverčiama į tokį pat formatą kaip Overpass atsakymas (tags + geometry), kad toliau niekas nesikeistų
  let ofmTpl = null;
  async function openfreemap(bbox) {
    if (!ofmTpl) { const j = await (await fetch('https://tiles.openfreemap.org/planet')).json(); ofmTpl = j.tiles[0]; }
    const z = 14, [w, s, e, n] = bbox, [x0, y0] = tileXY(w, n, z), [x1, y1] = tileXY(e, s, z);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 80) throw new Error('per didelis plotas');
    const els = [], addr = [], HW = { minor: 'residential', service: 'service', track: 'track', motorway: 'motorway', trunk: 'trunk', primary: 'primary', secondary: 'secondary', tertiary: 'tertiary' };
    const geo = pts => pts.map(([lon, lat]) => ({ lon, lat }));
    const jobs = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push((async () => {
      const r = await fetch(ofmTpl.replace('{z}', z).replace('{x}', x).replace('{y}', y)); if (!r.ok) return;
      const buf = await r.arrayBuffer();
      for (const f of decode(buf, 'transportation', z, x, y)) {
        const p = f.props, c = p.class; if (f.type !== 2 || p.brunnel === 'tunnel') continue;
        let tags = null;
        if (c === 'rail' || c === 'transit') { if (/subway/.test(p.subclass || '')) continue; tags = { railway: p.subclass || 'rail' }; }
        else if (c === 'path') tags = { highway: p.subclass === 'pedestrian' ? 'pedestrian' : p.subclass || 'path' };
        else if (HW[c]) tags = { highway: p.ramp == 1 && /^(motorway|trunk|primary|secondary|tertiary)$/.test(c) ? c + '_link' : HW[c] };
        if (!tags) continue;
        if (p.brunnel === 'bridge') tags.bridge = 'yes';
        if (p.surface === 'unpaved') tags.surface = 'unpaved';
        for (const part of f.parts) els.push({ tags, geometry: geo(part) });
      }
      for (const f of decode(buf, 'waterway', z, x, y)) if (f.type === 2 && f.props.brunnel !== 'tunnel') for (const part of f.parts) els.push({ tags: { waterway: f.props.class || 'stream', name: f.props.name }, geometry: geo(part) });
      for (const f of decode(buf, 'housenumber', z, x, y)) if (f.type === 1 && f.props.housenumber) for (const pt of f.parts) addr.push({ n: String(f.props.housenumber), c: pt[0] });
      for (const f of decode(buf, 'water', z, x, y)) if (f.type === 3 && f.props.class !== 'ocean') for (const ring of f.parts) els.push({ tags: { natural: 'water' }, geometry: geo(ring) });
    })());
    await Promise.all(jobs);
    els.addr = addr;   // pastatų numeriai (OpenMapTiles „housenumber“) – atskirai, kad netrukdytų linijų apdorojimui
    return els;
  }

  // ---------- geometrija ----------
  // linija → juosta (trikampiai), kiekvienas taškas ant reljefo; tankinama kas ~4 m
  function ribbon(ptsLL, width, toLocal, ground, lift, bridge = false) {
    const P = []; // [x,y]
    for (let i = 0; i < ptsLL.length; i++) {
      const a = toLocal(...ptsLL[i]); if (!P.length) { P.push(a); continue; }
      const b0 = P[P.length - 1], d = Math.hypot(a[0] - b0[0], a[1] - b0[1]), k = Math.max(1, Math.ceil(d / 4));
      for (let j = 1; j <= k; j++) P.push([b0[0] + (a[0] - b0[0]) * j / k, b0[1] + (a[1] - b0[1]) * j / k]);
    }
    if (P.length < 2) return [];
    const hw = width / 2, L = [], R = [];
    // tiltas: denis tiesiai nuo vieno kranto aukščio iki kito (ne pagal slėnio dugną), bet ne žemiau už žemę
    let Z = null;
    if (bridge) {
      const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const z0 = ground(...P[0]), z1 = ground(...P[P.length - 1]), T = S[S.length - 1] || 1;
      if (Number.isFinite(z0) && Number.isFinite(z1)) Z = P.map((p, i) => Math.max(z0 + (z1 - z0) * S[i] / T, ground(...p)) + lift);
    }
    for (let i = 0; i < P.length; i++) {
      const p = P[Math.max(0, i - 1)], q = P[Math.min(P.length - 1, i + 1)];
      let dx = q[0] - p[0], dy = q[1] - p[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const nx = -dy * hw, ny = dx * hw;
      const z = Z ? Z[i] : ground(P[i][0], P[i][1]) + lift;
      L.push([P[i][0] + nx, P[i][1] + ny, z]); R.push([P[i][0] - nx, P[i][1] - ny, z]);
    }
    const tris = [];
    for (let i = 0; i < P.length - 1; i++) tris.push(L[i], R[i], L[i + 1], L[i + 1], R[i], R[i + 1]);
    tris.L = L; tris.R = R; // kraštai – plano linijoms
    return tris;
  }
  // poligonas → plokščias paviršius (vanduo – žemiausio kranto aukštyje)
  function flatSurface(ringsLL, toLocal, ground) {
    let poly; try { poly = turf.polygon(ringsLL); } catch { return []; }
    let zmin = Infinity; for (const [lo, la] of ringsLL[0]) { const [x, y] = toLocal(lo, la), z = ground(x, y); if (Number.isFinite(z)) zmin = Math.min(zmin, z); }
    if (!Number.isFinite(zmin)) return [];
    const tris = [];
    try { for (const t of turf.tesselate(poly).features) { const r = t.geometry.coordinates[0]; for (let k = 0; k < 3; k++) { const [x, y] = toLocal(r[k][0], r[k][1]); tris.push([x, y, zmin + 0.02]); } } } catch { return []; }
    return tris;
  }
  function drape(ptsLL, toLocal, ground, lift = 0.05) {
    const out = [];
    for (let i = 0; i < ptsLL.length; i++) {
      const a = toLocal(...ptsLL[i]); if (!out.length) { out.push(a); continue; }
      const b0 = out[out.length - 1], d = Math.hypot(a[0] - b0[0], a[1] - b0[1]), k = Math.max(1, Math.min(60, Math.ceil(d / 3)));
      for (let j = 1; j <= k; j++) out.push([b0[0] + (a[0] - b0[0]) * j / k, b0[1] + (a[1] - b0[1]) * j / k]);
    }
    return out.map(([x, y]) => [x, y, ground(x, y) + lift]);
  }
  const clipLine = (coords, bbox) => { try { const c = turf.bboxClip(turf.lineString(coords), bbox).geometry; return c.type === 'LineString' ? (c.coordinates.length > 1 ? [c.coordinates] : []) : c.coordinates.filter(x => x.length > 1); } catch { return []; } };
  // linijos apkirpimas pagal poligoną (ne tik stačiakampį): tankinama kas ~3 m, sankirtos taškai – tikslūs
  function clipLineToPoly(coords, poly, outline) {
    const pts = [];
    for (let i = 0; i < coords.length; i++) {
      if (i) { const a = coords[i - 1], b = coords[i], d = turf.distance(a, b, { units: 'meters' }), k = Math.min(400, Math.max(1, Math.ceil(d / 3)));
        for (let j = 1; j < k; j++) pts.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
      pts.push(coords[i]);
    }
    const out = []; let cur = null, prevIn = false;
    for (let i = 0; i < pts.length; i++) {
      const inn = turf.booleanPointInPolygon(pts[i], poly);
      if (i && inn !== prevIn) {
        let x = null; try { x = turf.lineIntersect(turf.lineString([pts[i - 1], pts[i]]), outline).features[0]?.geometry.coordinates; } catch {}
        x ||= [(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2];
        if (inn) { cur = [x]; out.push(cur); } else if (cur) { cur.push(x); cur = null; }
      }
      if (inn) { if (!cur) { cur = []; out.push(cur); } cur.push(pts[i]); }
      prevIn = inn;
    }
    return out.filter(l => l.length > 1);
  }
  const clipPoly = (rings, bbox) => { try { const c = turf.bboxClip(turf.polygon(rings), bbox).geometry; return (c.type === 'Polygon' ? [c.coordinates] : c.coordinates).filter(p => p[0]?.length > 3); } catch { return []; } };

  // rect – aplinkos stačiakampis (lon/lat Feature), groundL(x,y) – aukštis vietinėmis koordinatėmis, toLocal(lon,lat) → [x,y]
  async function collect({ rect, groundL, toLocal, parcelsBase, parcelsLocal, streetsUrl, onProgress = () => {} }) {
    const bbox = turf.bbox(rect), km2 = turf.area(rect) / 1e6, res = { surfaces: [], lines: [], notes: [] };
    // apkirpimas pagal tikrą ploto (ar ploto su aplinka) formą
    const outline = turf.polygonToLine(rect);
    const clipL = g => clipLine(g, bbox).flatMap(p => clipLineToPoly(p, rect, outline));
    const clipP = rings => { try { const x = turf.intersect(turf.featureCollection([turf.polygon(rings), rect])); if (!x) return []; return (x.geometry.type === 'Polygon' ? [x.geometry.coordinates] : x.geometry.coordinates).filter(p => p[0]?.length > 3); } catch { return clipPoly(rings, bbox); } };
    // keliai ir vanduo
    if (km2 <= 25) {
      onProgress('Renkami keliai, geležinkeliai ir vandenys iš OpenStreetMap…');
      let els = null;
      let src = 'OpenStreetMap (OpenFreeMap plytelės)';
      try { els = await openfreemap(bbox); } catch (e) { console.warn('OpenFreeMap', e); }
      if (!els?.length) { src = 'OpenStreetMap (Overpass)'; try { els = await overpass(bbox); } catch (e) { res.notes.push('OpenStreetMap nepasiekiamas – naudojamos RC gatvės'); } }
      if (els) {
        let nr = 0, nw = 0;
        for (const el of els) {
          const g = (el.geometry || []).map(p => [p.lon, p.lat]); if (g.length < 2) continue;
          const t = el.tags || {};
          if (t.highway && !/^(proposed|construction|platform|corridor|elevator|bus_stop)$/.test(t.highway) && t.area !== 'yes') {
            const w = +(t.width || '').replace(',', '.') || (t.lanes ? Math.max(3, +t.lanes * 3.2) : ROAD_W[t.highway] || 4);
            const nm = [t.name, ROAD_LT[t.highway] || t.highway].filter(Boolean).join(' – ');
            const major = !/^(footway|path|cycleway|steps|bridleway|pedestrian|track)$/.test(t.highway);
            for (const part of clipL(g)) {
              const tris = ribbon(part, w, toLocal, groundL, t.bridge ? 0.6 : 0.15, !!t.bridge && t.bridge !== 'no'); if (!tris.length) continue;
              res.surfaces.push({ layer: major ? 'KELIAI' : 'TAKAI', name: nm, type: 'road', color: major ? [0.36, 0.36, 0.38] : [0.72, 0.66, 0.55], tris, props: { Tipas: ROAD_LT[t.highway] || t.highway, Plotis: w, Danga: t.surface || '' } });
              res.lines.push({ layer: major ? 'KELIU_ASYS' : 'TAKU_ASYS', name: nm, pts: drape(part, toLocal, groundL, 0.1), color: [0.2, 0.2, 0.2] }); nr++;
              if (major) for (const e of [tris.L, tris.R]) res.lines.push({ layer: 'KELIU_KRASTAI', name: nm, pts: e, color: [0.3, 0.3, 0.3] });
            }
          } else if (t.railway) {
            for (const part of clipL(g)) { res.surfaces.push({ layer: 'GELEZINKELIAI', name: t.name || 'Geležinkelis', type: 'rail', color: [0.45, 0.35, 0.3], tris: ribbon(part, 3.5, toLocal, groundL, t.bridge ? 0.6 : 0.1, !!t.bridge && t.bridge !== 'no'), props: { Tipas: t.railway } }); }
          } else if (t.waterway && !/riverbank/.test(t.waterway)) {
            const w = t.width ? +t.width : t.waterway === 'river' ? 12 : t.waterway === 'canal' ? 6 : 2;
            for (const part of clipL(g)) { const tris = ribbon(part, w, toLocal, groundL, 0.08); res.surfaces.push({ layer: 'VANDUO', name: t.name || 'Vandens tėkmė', type: 'water', color: [0.36, 0.6, 0.85], tris, props: { Tipas: t.waterway } }); if (tris.L) for (const e of [tris.L, tris.R]) res.lines.push({ layer: 'VANDENS_KRANTAI', name: t.name || 'Vandens tėkmė', pts: e, color: [0.2, 0.45, 0.8] }); nw++; }
          } else if (t.natural === 'water' || t.landuse === 'reservoir' || t.waterway === 'riverbank') {
            const ring = g[0][0] === g[g.length - 1][0] && g[0][1] === g[g.length - 1][1] ? g : [...g, g[0]];
            for (const rings of clipP([ring])) { const tris = flatSurface(rings, toLocal, groundL); if (tris.length) { res.surfaces.push({ layer: 'VANDUO', name: t.name || 'Vandens telkinys', type: 'water', color: [0.36, 0.6, 0.85], tris, props: { Tipas: 'Vandens telkinys' } }); const z = tris[0][2]; res.lines.push({ layer: 'VANDENS_KRANTAI', name: t.name || 'Vandens telkinys', pts: rings[0].map(([lo, la]) => [...toLocal(lo, la), z]), color: [0.2, 0.45, 0.8] }); nw++; } }
          }
        }
        const nrail = res.surfaces.filter(x => x.type === 'rail').length;
        res.notes.push(`keliai, geležinkeliai ir vandenys – ${src} (${nr} kelių atkarpų, ${nrail} geležinkelio atkarpų, ${nw} vandens objektų)`);
      } else if (streetsUrl) {
        const fs = await pmFeatures(streetsUrl, 'streets', bbox).catch(() => null) || [];
        let nr = 0;
        for (const f of fs) for (const part of f.parts) for (const p of clipL(part)) {
          res.surfaces.push({ layer: 'KELIAI', name: f.props.full_name || f.props.name || 'Gatvė', type: 'road', color: [0.36, 0.36, 0.38], tris: ribbon(p, 6, toLocal, groundL, 0.15), props: { Tipas: 'Gatvė (RC adresų registras)', Plotis: 6 } });
          res.lines.push({ layer: 'KELIU_ASYS', name: f.props.full_name || 'Gatvė', pts: drape(p, toLocal, groundL, 0.1), color: [0.2, 0.2, 0.2] }); nr++;
        }
        res.notes.push(`gatvės – RC adresų registras (${nr} atkarpų, plotis apytikslis 6 m)`);
      }
    }
    // kaimyniniai sklypai
    if (parcelsBase && km2 <= 4) {
      onProgress('Renkami kaimyniniai sklypai…');
      try {
        let meta = null;
        for (const b of [parcelsBase, parcelsLocal].filter(Boolean)) { try { const r = await fetch(b + 'meta.json'); if (r.ok) { meta = await r.json(); parcelsBase = b; break; } } catch {} }
        if (!meta) throw new Error('nėra');
        const seen = new Set(); let np = 0;
        for (const part of meta.parts) {
          const [pw, ps, pe, pn] = part.bbox; if (pe < bbox[0] || pw > bbox[2] || pn < bbox[1] || ps > bbox[3]) continue;
          const fs = await pmFeatures(new URL(parcelsBase + part.file, document.baseURI).href, 'parcels', bbox) || [];
          for (const f of fs) if (f.type === 3) for (const ring of f.parts) {
            const key = (f.props.unique_number || '') + ':' + ring.length + ':' + ring[0].map(v => v.toFixed(6)).join(','); if (seen.has(key)) continue; seen.add(key);
            const ls = clipL(ring); if (!ls.length) continue;
            for (const ln of ls) res.lines.push({ layer: 'SKLYPAI', name: 'Sklypas ' + (f.props.cadastral_number || ''), pts: drape(ln, toLocal, groundL, 0.04), color: [0.48, 0.11, 1] });
            np++;
          }
        }
        if (np) res.notes.push(`kaimyniniai sklypai – RC kadastro žemėlapis (${np} kontūrų)`);
      } catch { res.notes.push('kaimyniniai sklypai – nepavyko įkelti'); }
    }
    return res;
  }
  window.ContextData = { collect, osm: openfreemap };
})();
