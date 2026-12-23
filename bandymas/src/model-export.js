// 3D modelio eksportas projektavimo programoms:
//  • IFC4 (Revit, ArchiCAD, BIM peržiūros): reljefas – IfcGeographicElement (TERRAIN, trikampių paviršius),
//    pastatai – IfcBuildingElementProxy (išspaustas kontūras) su savybėmis. Geometrija – vietinėmis koordinatėmis
//    nuo pietvakarių kampo, o ryšys su LKS94 (EPSG:3346) – IfcMapConversion, todėl Revit negauna milžiniškų koordinačių.
//  • DXF R12 (AutoCAD, Civil 3D, Revit importas): absoliučios LKS94 koordinatės, sluoksniai RELJEFAS, PASTATAI, PASTATU_KONTURAI.
// Įvestis: mesh = { E0, N0, pos: [x,y,z,…] (x = E−E0, y = N−N0), tri: [i,j,k,…], bbox: [w,s,e,n] },
//          buildings = [{ geom, h, c, p }], ground(lon, lat) → aukštis, toLKS94(lon, lat) → [E, N].
(function () {
  // pastato apačia ir viršus – kaip OBJ eksporte: apačia šiek tiek po žemiausiu kontūro tašku, viršus nuo žemės centre
  function bldZ(b, ground) {
    const g0 = ground(b.c[0], b.c[1]); if (!Number.isFinite(g0)) return null;
    const polys = b.geom.type === 'Polygon' ? [b.geom.coordinates] : b.geom.coordinates;
    let minG = g0; for (const p of polys) for (const [lo, la] of p[0]) { const g = ground(lo, la); if (Number.isFinite(g)) minG = Math.min(minG, g); }
    return { polys, bot: minG - 0.3, top: g0 + Math.max(2, b.h || 0) };
  }
  // horizontalės iš trikampių tinklo: grąžina [{ z, pts: [[x,y,z]…] }] vietinėmis koordinatėmis (x = E−E0, y = N−N0)
  function contourInterval(mesh) {
    let lo = Infinity, hi = -Infinity; for (let i = 2; i < mesh.pos.length; i += 3) { lo = Math.min(lo, mesh.pos[i]); hi = Math.max(hi, mesh.pos[i]); }
    const r = hi - lo; return { lo, hi, iv: r <= 4 ? 0.25 : r <= 10 ? 0.5 : r <= 40 ? 1 : r <= 100 ? 2 : r <= 250 ? 5 : 10 };
  }
  function contours(mesh) {
    const { lo, hi, iv } = contourInterval(mesh), out = [];
    if (!(hi > lo)) return { lines: out, iv };
    const P = i => [mesh.pos[3 * i], mesh.pos[3 * i + 1], mesh.pos[3 * i + 2]];
    for (let z = Math.ceil(lo / iv) * iv; z <= hi; z = +(z + iv).toFixed(6)) {
      const segs = [];
      for (let t = 0; t < mesh.tri.length; t += 3) {
        const v = [P(mesh.tri[t]), P(mesh.tri[t + 1]), P(mesh.tri[t + 2])], cut = [];
        for (let k = 0; k < 3; k++) {
          const a = v[k], b = v[(k + 1) % 3];
          if ((a[2] < z) !== (b[2] < z)) { const u = (z - a[2]) / (b[2] - a[2]); cut.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
        }
        if (cut.length === 2) segs.push(cut);
      }
      // segmentų sujungimas į linijas
      const key = p => p[0].toFixed(3) + ',' + p[1].toFixed(3), ends = new Map();
      segs.forEach((sg, i) => { for (const p of sg) { const k = key(p); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
      const used = new Uint8Array(segs.length);
      for (let i = 0; i < segs.length; i++) {
        if (used[i]) continue; used[i] = 1;
        const line = [segs[i][0], segs[i][1]];
        for (const dir of [1, 0]) {
          for (;;) {
            const end = dir ? line[line.length - 1] : line[0];
            const nx = (ends.get(key(end)) || []).find(j => !used[j]); if (nx == null) break;
            used[nx] = 1; const [a, b] = segs[nx], nxt = key(a) === key(end) ? b : a;
            dir ? line.push(nxt) : line.unshift(nxt);
          }
        }
        if (line.length >= 3) out.push({ z, pts: line.map(([x, y]) => [x, y, z]) });
      }
    }
    return { lines: out, iv };
  }
  const isMajor = (z, iv) => Math.abs(z / (iv * 5) - Math.round(z / (iv * 5))) < 1e-6;
  const clean = ring => { const r = ring.slice(); if (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop(); return r; };

  // reljefo trikampiai: ploto viduje ir aplinkoje (pagal trikampio centrą)
  function splitTri(mesh, boundary) {
    if (!boundary || !window.toLKS94) return { inner: mesh.tri, outer: [] };
    const polys = (boundary.geometry.type === 'Polygon' ? [boundary.geometry.coordinates] : boundary.geometry.coordinates)
      .map(rings => rings.map(r => r.map(([lo, la]) => { const [E, N] = toLKS94(lo, la); return [E - mesh.E0, N - mesh.N0]; })));
    const loc = turf.multiPolygon(polys), inner = [], outer = [];
    for (let i = 0; i < mesh.tri.length; i += 3) {
      const a = mesh.tri[i], b = mesh.tri[i + 1], c = mesh.tri[i + 2];
      const x = (mesh.pos[3 * a] + mesh.pos[3 * b] + mesh.pos[3 * c]) / 3, y = (mesh.pos[3 * a + 1] + mesh.pos[3 * b + 1] + mesh.pos[3 * c + 1]) / 3;
      (turf.booleanPointInPolygon([x, y], loc) ? inner : outer).push(a, b, c);
    }
    return { inner, outer };
  }
  // bendras IFC ir Revit taškų failo atskaitos taškas: ploto (ar reljefo) centras, žemiausias reljefo aukštis (sveiki metrai)
  function origin0(mesh, boundary) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, z0 = Infinity;
    for (let i = 0; i < mesh.pos.length; i += 3) { x0 = Math.min(x0, mesh.pos[i]); x1 = Math.max(x1, mesh.pos[i]); y0 = Math.min(y0, mesh.pos[i + 1]); y1 = Math.max(y1, mesh.pos[i + 1]); z0 = Math.min(z0, mesh.pos[i + 2]); }
    let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (boundary && window.toLKS94) { const [w, s, e, n] = turf.bbox(boundary), [Ea, Na] = toLKS94(w, s), [Eb, Nb] = toLKS94(e, n); cx = (Ea + Eb) / 2 - mesh.E0; cy = (Na + Nb) / 2 - mesh.N0; }
    return { dx: Math.round(mesh.E0 + cx) - mesh.E0, dy: Math.round(mesh.N0 + cy) - mesh.N0, dz: Number.isFinite(z0) ? Math.floor(z0) : 0 }; // LKS94 pradžia – sveiki metrai
  }
  // reljefo taškai CSV: LKS94 (absoliučios) ir Revit (nuo to paties taško kaip IFC) – Revit Toposolid „Create from Import › Points File“
  function points({ mesh, boundary }) {
    const O = origin0(mesh, boundary), a = [], r = [];
    for (let i = 0; i < mesh.pos.length; i += 3) {
      const x = mesh.pos[i], y = mesh.pos[i + 1], z = mesh.pos[i + 2];
      a.push(`${(mesh.E0 + x).toFixed(3)},${(mesh.N0 + y).toFixed(3)},${z.toFixed(3)}`);
      r.push(`${(x - O.dx).toFixed(3)},${(y - O.dy).toFixed(3)},${(z - O.dz).toFixed(3)}`);
    }
    return { lks: a.join('\r\n') + '\r\n', revit: r.join('\r\n') + '\r\n', origin: { E: mesh.E0 + O.dx, N: mesh.N0 + O.dy, H: O.dz } };
  }

  // ---------- IFC ----------
  const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  const guid = () => { const r = crypto.getRandomValues(new Uint8Array(22)); return B64[r[0] % 4] + [...r.slice(1)].map(x => B64[x % 64]).join(''); };
  // STEP eilutės: ' dvigubinama, \ – \\, ne ASCII – \X2\hhhh\X0\
  const str = v => v == null ? '$' : "'" + [...String(v)].map(ch => {
    const c = ch.codePointAt(0);
    if (ch === "'") return "''"; if (ch === '\\') return '\\\\';
    if (c >= 32 && c < 127) return ch;
    const u = c > 0xffff ? String.fromCodePoint(c) : ch; // surogatinės poros – kaip UTF-16
    return '\\X2\\' + [...u].map(x => x.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')).join('') + '\\X0\\';
  }).join('') + "'";
  const num = (x, d = 3) => { const t = (+x).toFixed(d); return t.includes('.') ? t.replace(/0+$/, '').replace(/\.$/, '.') : t + '.'; };
  const pt3 = ([x, y, z]) => `(${num(x)},${num(y)},${num(z)})`;
  const dms = deg => { // IfcCompoundPlaneAngleMeasure
    const sg = deg < 0 ? -1 : 1; let a = Math.abs(deg); const d = Math.floor(a); a = (a - d) * 60; const m = Math.floor(a); a = (a - m) * 60; const s = Math.floor(a); const us = Math.round((a - s) * 1e6);
    return `(${sg * d},${sg * m},${sg * s},${sg * us})`;
  };

  function ifc({ mesh, buildings = [], ground, name = 'reljefas', useName = () => '', srcName = () => '', toLonLat, boundary, props = {}, extras = null, detail = false }) {
    const L = []; let n = 0;
    const add = e => { L.push(`#${++n}=${e};`); return '#' + n; };
    const origin = add('IFCCARTESIANPOINT((0.,0.,0.))');
    const axis = add(`IFCAXIS2PLACEMENT3D(${origin},$,$)`);
    const dirZ = add('IFCDIRECTION((0.,0.,1.))');
    const metre = add('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)');
    const units = add(`IFCUNITASSIGNMENT((${metre},${add('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)')},${add('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)')},${add('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)')}))`);
    const ctx = add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${axis},${add('IFCDIRECTION((0.,1.))')})`);
    const body = add(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${ctx},$,.MODEL_VIEW.,$)`);
    const project = add(`IFCPROJECT('${guid()}',$,${str('Lietuvos žemėlapis – ' + name)},${str('Reljefas ir pastatai, LKS94 (EPSG:3346), aukščiai LAS07')},$,$,$,(${ctx}),${units})`);
    const crs = add(`IFCPROJECTEDCRS('EPSG:3346',${str('LKS94 / Lithuania TM')},'LKS94','LAS07',${str('Transverse Mercator')},$,${metre})`);
    // modelio pradžia – ploto centre ir žemiausio reljefo aukštyje: Revit „Origin to Origin“ padeda modelį ties projekto pradžia,
    // plano vaizde (aukštis 0) reljefas ir pastatai matosi; tikra vieta ir aukštis LAS07 – per IfcMapConversion
    const O = origin0(mesh, boundary);
    add(`IFCMAPCONVERSION(${ctx},${crs},${num(mesh.E0 + O.dx)},${num(mesh.N0 + O.dy)},${num(O.dz)},1.,0.,1.)`);
    const [lon0, lat0] = toLonLat ? toLonLat(mesh.E0, mesh.N0) : [mesh.bbox[0], mesh.bbox[1]];
    const sitePl = add(`IFCLOCALPLACEMENT($,${add(`IFCAXIS2PLACEMENT3D(${add(`IFCCARTESIANPOINT((${num(-O.dx)},${num(-O.dy)},${num(-O.dz)}))`)},$,$)`)})`);
    const site = add(`IFCSITE('${guid()}',$,${str(props.cadastral_number ? 'Sklypas ' + props.cadastral_number : 'Vieta')},${str('Eksportuota iš lt-zemelapis.lt')},$,${sitePl},$,$,.ELEMENT.,${dms(lat0)},${dms(lon0)},0.,$,$)`);
    add(`IFCRELAGGREGATES('${guid()}',$,$,$,${project},(${site}))`);
    // spalvos ir sluoksniai (Revit / ArchiCAD rodo kaip sluoksnius, galima slėpti atskirai)
    const style = (nm, r, g, b, tr = 0) => add(`IFCSURFACESTYLE(${str(nm)},.BOTH.,(${add(`IFCSURFACESTYLESHADING(${add(`IFCCOLOURRGB($,${num(r, 3)},${num(g, 3)},${num(b, 3)})`)},${num(tr, 2)})`)}))`);
    const curveStyle = (nm, r, g, b, w) => add(`IFCCURVESTYLE(${str(nm)},$,IFCPOSITIVELENGTHMEASURE(${num(w, 2)}),${add(`IFCCOLOURRGB($,${num(r, 3)},${num(g, 3)},${num(b, 3)})`)},$)`);
    const ST = { terrain: style('Reljefas', 0.62, 0.70, 0.52), terrainOut: style('Reljefas – aplinka', 0.80, 0.82, 0.76), bld: style('Pastatai', 0.86, 0.85, 0.82), bnd: curveStyle('Sklypo riba', 0.82, 0.16, 0.1, 0.5), cnt: curveStyle('Horizontalės', 0.55, 0.38, 0.22, 0.13), cntM: curveStyle('Pagrindinės horizontalės', 0.45, 0.28, 0.15, 0.25) };
    const styled = (item, st) => add(`IFCSTYLEDITEM(${item},(${st}),$)`);
    const LAYERS = { RELJEFAS: [], PASTATAI: [], SKLYPO_RIBA: [], HORIZONTALES: [] };
    const pset = (el, nm, vals) => {
      const ps = vals.filter(([, v]) => v != null && v !== '').map(([k, v, t = 'IFCLABEL']) => add(`IFCPROPERTYSINGLEVALUE(${str(k)},$,${t}(${t === 'IFCLABEL' || t === 'IFCTEXT' ? str(v) : num(v, 2)}),$)`));
      if (ps.length) add(`IFCRELDEFINESBYPROPERTIES('${guid()}',$,$,$,(${el}),${add(`IFCPROPERTYSET('${guid()}',$,${str(nm)},$,(${ps.join(',')}))`)})`);
    };
    pset(site, 'LT_Vieta', [['Kadastro numeris', props.cadastral_number], ['Unikalus numeris', props.unique_number], ['Plotas registre, ha', props.area_ha], ['Pagrindinė paskirtis', props.purpose],
      ['Koordinačių sistema', 'LKS94 (EPSG:3346)'], ['Aukščių sistema', 'LAS07'], ['Reljefo šaltinis', 'Atviras aukščių modelis (Terrarium), orientacinis'],
      ['Pastatų šaltinis', 'GRPK (SSVA) kontūrai; aukščiai – ES DBSM, OSM arba įvertis'], ['Paskirtis', 'Ankstyvoji projektavimo stadija; nepakeičia topografinės nuotraukos'], ['Sukurta', new Date().toISOString().slice(0, 10)]]);

    // reljefas
    const siteItems = [];
    if (mesh.pos.length && mesh.tri.length) {
      const pts = []; for (let i = 0; i < mesh.pos.length; i += 3) pts.push(pt3([mesh.pos[i], mesh.pos[i + 1], mesh.pos[i + 2]]));
      const list = add(`IFCCARTESIANPOINTLIST3D((${pts.join(',')}))`);
      const parts = splitTri(mesh, boundary);
      let lo = Infinity, hi = -Infinity; for (let i = 2; i < mesh.pos.length; i += 3) { lo = Math.min(lo, mesh.pos[i]); hi = Math.max(hi, mesh.pos[i]); }
      for (const [tri, nm, layer, st] of [[parts.inner, boundary ? 'Reljefas – sklypas' : 'Reljefas', 'RELJEFAS', ST.terrain], [parts.outer, 'Reljefas – aplinka', 'RELJEFAS_APLINKA', ST.terrainOut]]) {
        if (!tri.length) continue;
        const idx = []; for (let i = 0; i < tri.length; i += 3) idx.push(`(${tri[i] + 1},${tri[i + 1] + 1},${tri[i + 2] + 1})`);
        const fs = add(`IFCTRIANGULATEDFACESET(${list},$,.F.,(${idx.join(',')}),$)`);
        const shape = add(`IFCSHAPEREPRESENTATION(${body},'Body','Tessellation',(${fs}))`);
        const pds = add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${shape}))`);
        const terrain = add(`IFCGEOGRAPHICELEMENT('${guid()}',$,${str(nm)},${str('Žemės paviršius iš aukščių modelio')},${str('Reljefas')},${add(`IFCLOCALPLACEMENT(${sitePl},${axis})`)},${pds},$,.TERRAIN.)`);
        styled(fs, st); (LAYERS[layer] ||= []).push(shape);
        pset(terrain, 'LT_Reljefas', [['Žemiausias taškas, m', lo, 'IFCLENGTHMEASURE'], ['Aukščiausias taškas, m', hi, 'IFCLENGTHMEASURE'], ['Trikampių', tri.length / 3, 'IFCREAL']]);
        siteItems.push(terrain);
      }
      // horizontalės – anotacijos (kreivės)
      const { lines, iv } = contours(mesh);
      for (const ln of lines) {
        const ps = ln.pts.map(p => add(`IFCCARTESIANPOINT(${pt3(p)})`));
        const pl = add(`IFCPOLYLINE((${ps.join(',')}))`); styled(pl, isMajor(ln.z, iv) ? ST.cntM : ST.cnt);
        const sh = add(`IFCSHAPEREPRESENTATION(${body},'Annotation','Curve3D',(${pl}))`); LAYERS.HORIZONTALES.push(sh);
        const an = add(`IFCANNOTATION('${guid()}',$,${str('Horizontalė ' + num(ln.z, 2) + ' m')},$,${str('Horizontalė')},${add(`IFCLOCALPLACEMENT(${sitePl},${axis})`)},${add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${sh}))`)})`);
        siteItems.push(an);
      }
    }
    // sklypo / ploto riba – 3D linija ant reljefo
    if (boundary?.geometry?.type === 'Polygon' && ground) {
      const ring = clean(boundary.geometry.coordinates[0]), pts = [];
      for (let i = 0; i < ring.length; i++) { // tankinama kas ~2 m, kad gultų ant reljefo
        const a = ring[i], b = ring[(i + 1) % ring.length], [Ea, Na] = toLKS94(a[0], a[1]), [Eb, Nb] = toLKS94(b[0], b[1]);
        const n = Math.max(1, Math.min(50, Math.round(Math.hypot(Eb - Ea, Nb - Na) / 2)));
        for (let k = 0; k < n; k++) { const lo = a[0] + (b[0] - a[0]) * k / n, la = a[1] + (b[1] - a[1]) * k / n, [E, N] = toLKS94(lo, la), z = ground(lo, la); pts.push([E - mesh.E0, N - mesh.N0, Number.isFinite(z) ? z + 0.05 : 0]); }
      }
      pts.push(pts[0]);
      const ps = pts.map(p => add(`IFCCARTESIANPOINT(${pt3(p)})`)), pl = add(`IFCPOLYLINE((${ps.join(',')}))`); styled(pl, ST.bnd);
      const sh = add(`IFCSHAPEREPRESENTATION(${body},'Annotation','Curve3D',(${pl}))`); LAYERS.SKLYPO_RIBA.push(sh);
      const an = add(`IFCANNOTATION('${guid()}',$,${str(props.cadastral_number ? 'Sklypo riba ' + props.cadastral_number : 'Ploto riba')},$,${str('Sklypo riba')},${add(`IFCLOCALPLACEMENT(${sitePl},${axis})`)},${add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${sh}))`)})`);
      pset(an, 'LT_Riba', [['Plotas, m²', turf.area(boundary), 'IFCAREAMEASURE'], ['Perimetras, m', turf.length(turf.polygonToLine(boundary)) * 1000, 'IFCLENGTHMEASURE'], ['Kadastro numeris', props.cadastral_number]]);
      siteItems.push(an);
    }
    if (siteItems.length) add(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid()}',$,$,$,(${siteItems.join(',')}),${site})`);

    // pastatai
    if (buildings.length) {
      const bPl = add(`IFCLOCALPLACEMENT(${sitePl},${axis})`);
      const bld = add(`IFCBUILDING('${guid()}',$,${str('Esami pastatai')},$,$,${bPl},$,$,.ELEMENT.,$,$,$)`);
      const stPl = add(`IFCLOCALPLACEMENT(${bPl},${axis})`);
      const storey = add(`IFCBUILDINGSTOREY('${guid()}',$,${str('Esama aplinka')},$,$,${stPl},$,$,.ELEMENT.,0.)`);
      add(`IFCRELAGGREGATES('${guid()}',$,$,$,${site},(${bld}))`);
      add(`IFCRELAGGREGATES('${guid()}',$,$,$,${bld},(${storey}))`);
      const local = (lo, la) => { const [E, N] = toLKS94(lo, la); return [E - mesh.E0, N - mesh.N0]; };
      const curve = ring => { const r = clean(ring); if (r.length < 3) return null; const ps = r.map(([lo, la]) => add(`IFCCARTESIANPOINT((${local(lo, la).map(v => num(v)).join(',')}))`)); return add(`IFCPOLYLINE((${ps.join(',')},${ps[0]}))`); };
      const elems = []; let k = 0;
      // detalūs pastatai: sienos (IfcWall), perdangos kiekviename aukšte (IfcSlab), stogas (IfcRoof)
      const STD = detail ? { wall: style('Sienos', 0.90, 0.88, 0.84), slab: style('Perdangos', 0.70, 0.70, 0.70), roof: style('Stogai', 0.62, 0.30, 0.25), flat: style('Plokšti stogai', 0.55, 0.56, 0.58) } : null;
      const pl0 = () => add(`IFCLOCALPLACEMENT(${stPl},${axis})`);
      const curveEN = r => { const ps = r.map(q => add(`IFCCARTESIANPOINT((${num(q[0] - mesh.E0)},${num(q[1] - mesh.N0)}))`)); return add(`IFCPOLYLINE((${ps.join(',')},${ps[0]}))`); };
      const profEN = rs => rs.length > 1 ? add(`IFCARBITRARYPROFILEDEFWITHVOIDS(.AREA.,$,${curveEN(rs[0])},(${rs.slice(1).map(curveEN).join(',')}))`) : add(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${curveEN(rs[0])})`);
      const extr = (prof, z0, h) => add(`IFCEXTRUDEDAREASOLID(${prof},${add(`IFCAXIS2PLACEMENT3D(${add(`IFCCARTESIANPOINT((0.,0.,${num(z0)}))`)},$,$)`)},${dirZ},${num(Math.max(0.05, h))})`);
      const tess = tris => { const pts = [], idx = []; tris.forEach(t => { t.forEach(q => pts.push(pt3([q[0] - mesh.E0, q[1] - mesh.N0, q[2]]))); idx.push(`(${pts.length - 2},${pts.length - 1},${pts.length})`); }); return add(`IFCTRIANGULATEDFACESET(${add(`IFCCARTESIANPOINTLIST3D((${pts.join(',')}))`)},$,.F.,(${idx.join(',')}),$)`); };
      const elem = (cls, nm, desc, items, st, kind, extra = '') => { items.forEach(x => styled(x, st)); const sh = add(`IFCSHAPEREPRESENTATION(${body},'Body','${kind}',(${items.join(',')}))`); (LAYERS[cls === 'IFCWALL' ? 'PASTATAI_SIENOS' : cls === 'IFCSLAB' ? 'PASTATAI_PERDANGOS' : 'PASTATAI_STOGAI'] ||= []).push(sh);
        return add(`${cls}('${guid()}',$,${str(nm)},${str(desc)},$,${pl0()},${add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${sh}))`)},$${extra})`); };
      for (const b of buildings) {
        if (detail) {
          const m = bldModel(b, ground); if (!m) continue;
          const p = b.p || {}, use = useName(p.u) || 'Pastatas', nm = `${use} ${++k}`, parts = [];
          const T = 0.3;  // sienos storis (į vidų)
          for (const rs of m.rings) {
            const poly = turf.polygon(rs.map(r => [...r, r[0]]));
            for (const r of rs) for (let i = 0; i < r.length; i++) {
              const A = r[i], B = r[(i + 1) % r.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.2) continue;
              let nx = -(B[1] - A[1]) / L, ny = (B[0] - A[0]) / L; const mid = [(A[0] + B[0]) / 2 + nx * 0.05, (A[1] + B[1]) / 2 + ny * 0.05];
              if (!turf.booleanPointInPolygon(mid, poly)) { nx = -nx; ny = -ny; }
              const q = [A, B, [B[0] + nx * T, B[1] + ny * T], [A[0] + nx * T, A[1] + ny * T]];
              parts.push(elem('IFCWALL', `${nm} – siena ${parts.length + 1}`, 'Išorinė siena (supaprastinta)', [extr(add(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${curveEN(q)})`), m.bot, m.eave - m.bot)], STD.wall, 'SweptSolid', ',.SOLIDWALL.'));
            }
            // perdangos: aukštų lygiuose (be pirmo – jis ant pamato) ir grindys ant žemės
            m.floors.forEach((fz, i) => parts.push(elem('IFCSLAB', `${nm} – ${i ? i + 1 + ' a. perdanga' : 'grindys ant grunto'}`, `Aukštas ${i + 1} iš ${m.n} (įvertis)`, [extr(profEN(rs), (i ? fz : m.g0) - 0.2, 0.2)], STD.slab, 'SweptSolid', i ? ',.FLOOR.' : ',.BASESLAB.')));
          }
          // frontonai (šlaitinio stogo galai virš karnizo)
          if (m.pitched) {
            const tri = []; for (const w of m.walls) { const [a, c] = [w[3], w[2]]; if (a[2] > m.eave + 0.05 || c[2] > m.eave + 0.05) { const a0 = [a[0], a[1], m.eave], c0 = [c[0], c[1], m.eave]; tri.push([a0, c0, c], [a0, c, a]); } }
            if (tri.length) parts.push(elem('IFCWALL', `${nm} – frontonai`, 'Sienos dalis virš karnizo', [tess(tri)], STD.wall, 'Tessellation', ',.NOTDEFINED.'));
            parts.push(elem('IFCROOF', `${nm} – stogas`, `Stogas: ${m.type}`, [tess(m.roof)], STD.roof, 'Tessellation', ',.' + (m.type === 'dvišlaitis' ? 'GABLE_ROOF' : 'HIP_ROOF') + '.'));
          } else parts.push(elem('IFCROOF', `${nm} – stogas`, 'Stogas: plokščias', m.rings.map(rs => extr(profEN(rs), m.eave - 0.3, 0.3)), STD.flat, 'SweptSolid', ',.FLAT_ROOF.'));
          const ps = [['Pastatas', nm], ['Paskirtis', use], ['Aukštų skaičius (įvertis)', m.n, 'IFCINTEGER'], ['Aukšto aukštis, m', m.fh, 'IFCLENGTHMEASURE'], ['Stogo tipas', m.type],
            ['Karnizo aukštis virš žemės, m', m.eave - m.g0, 'IFCLENGTHMEASURE'], ['Aukštis virš žemės, m', m.top - m.g0, 'IFCLENGTHMEASURE'], ['Žemės aukštis, m', m.g0, 'IFCLENGTHMEASURE'],
            ['Aukščio šaltinis', m.lidar ? 'LiDAR matavimas (NŽT Lidar_DR_LT)' : srcName(p.s) || '—'], ['Kontūro šaltinis', 'GRPK (SSVA), CC BY 4.0'], ['Pastaba', 'Automatinis supaprastintas modelis: aukštai ir sienų storis – įvertis']];
          for (const el of parts) pset(el, 'LT_Pastatas', ps.map(x => x[2] === 'IFCINTEGER' ? [x[0], x[1], 'IFCREAL'] : x));
          elems.push(...parts);
          continue;
        }
        const z = bldZ(b, ground); if (!z) continue;
        const solids = [];
        for (const rings of z.polys) {
          const outer = curve(rings[0]); if (!outer) continue;
          const holes = rings.slice(1).map(curve).filter(Boolean);
          const prof = holes.length ? add(`IFCARBITRARYPROFILEDEFWITHVOIDS(.AREA.,$,${outer},(${holes.join(',')}))`) : add(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${outer})`);
          const pos = add(`IFCAXIS2PLACEMENT3D(${add(`IFCCARTESIANPOINT((0.,0.,${num(z.bot)}))`)},$,$)`);
          solids.push(add(`IFCEXTRUDEDAREASOLID(${prof},${pos},${dirZ},${num(z.top - z.bot)})`));
        }
        if (!solids.length) continue;
        solids.forEach(x => styled(x, ST.bld));
        const shape = add(`IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',(${solids.join(',')}))`); LAYERS.PASTATAI.push(shape);
        const pds = add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${shape}))`);
        const p = b.p || {}, use = useName(p.u) || 'Pastatas';
        const el = add(`IFCBUILDINGELEMENTPROXY('${guid()}',$,${str(`${use} ${++k}`)},${str(`Aukštis ${num(b.h || 0, 1)} m`)},${str('Esamas pastatas')},${add(`IFCLOCALPLACEMENT(${stPl},${axis})`)},${pds},$,.NOTDEFINED.)`);
        const props = [
          add(`IFCPROPERTYSINGLEVALUE(${str('Aukštis')},$,IFCLENGTHMEASURE(${num(b.h || 0, 2)}),$)`),
          add(`IFCPROPERTYSINGLEVALUE(${str('Paskirtis')},$,IFCLABEL(${str(use)}),$)`),
          add(`IFCPROPERTYSINGLEVALUE(${str('Aukščio šaltinis')},$,IFCLABEL(${str(srcName(p.s) || '—')}),$)`),
          add(`IFCPROPERTYSINGLEVALUE(${str('Žemės aukštis, m')},$,IFCLENGTHMEASURE(${num(z.bot + 0.3, 2)}),$)`),
          add(`IFCPROPERTYSINGLEVALUE(${str('Viršaus aukštis, m')},$,IFCLENGTHMEASURE(${num(z.top, 2)}),$)`),
          ...(p.a ? [add(`IFCPROPERTYSINGLEVALUE(${str('Užstatytas plotas')},$,IFCAREAMEASURE(${num(p.a, 1)}),$)`)] : []),
          ...(p.e ? [add(`IFCPROPERTYSINGLEVALUE(${str('Statybos laikotarpis')},$,IFCLABEL(${str(p.e)}),$)`)] : []),
          add(`IFCPROPERTYSINGLEVALUE(${str('Kontūro šaltinis')},$,IFCLABEL(${str('GRPK (SSVA), CC BY 4.0')}),$)`)
        ];
        const psE = add(`IFCPROPERTYSET('${guid()}',$,${str('LT_Pastatas')},$,(${props.join(',')}))`);
        add(`IFCRELDEFINESBYPROPERTIES('${guid()}',$,$,$,(${el}),${psE})`);
        elems.push(el);
      }
      if (elems.length) add(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid()}',$,$,$,(${elems.join(',')}),${storey})`);
    }
    // aplinka: keliai, geležinkeliai, vanduo (paviršiai) ir kaimyniniai sklypai, kelių ašys (linijos)
    if (extras) {
      const xItems = [], stCache = {}, cvCache = {};
      for (const sf of extras.surfaces) {
        if (sf.tris.length < 3) continue;
        const pts = sf.tris.map(pt3), idx = []; for (let i = 0; i < sf.tris.length; i += 3) idx.push(`(${i + 1},${i + 2},${i + 3})`);
        const fs = add(`IFCTRIANGULATEDFACESET(${add(`IFCCARTESIANPOINTLIST3D((${pts.join(',')}))`)},$,.F.,(${idx.join(',')}),$)`);
        styled(fs, stCache[sf.layer] ||= style(sf.layer, ...sf.color));
        const shape = add(`IFCSHAPEREPRESENTATION(${body},'Body','Tessellation',(${fs}))`); (LAYERS[sf.layer] ||= []).push(shape);
        const pds = add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${shape}))`), pl = add(`IFCLOCALPLACEMENT(${sitePl},${axis})`);
        const ot = sf.type === 'road' ? 'Kelias' : sf.type === 'rail' ? 'Geležinkelis' : 'Vanduo';
        const el = sf.type === 'water' ? add(`IFCGEOGRAPHICELEMENT('${guid()}',$,${str(sf.name)},$,${str(ot)},${pl},${pds},$,.USERDEFINED.)`)
          : add(`IFCCIVILELEMENT('${guid()}',$,${str(sf.name)},$,${str(ot)},${pl},${pds},$)`);
        if (sf.props) pset(el, 'LT_Aplinka', Object.entries(sf.props).map(([k, v]) => typeof v === 'number' ? [k + (k === 'Plotis' ? ', m' : ''), v, 'IFCLENGTHMEASURE'] : [k, v]));
        xItems.push(el);
      }
      for (const ln of extras.lines) {
        if (ln.pts.length < 2 || /KRASTAI|TAKU_ASYS/.test(ln.layer)) continue; // kraštai – tik DXF planui
        const pl = add(`IFCPOLYLINE((${ln.pts.map(p => add(`IFCCARTESIANPOINT(${pt3(p)})`)).join(',')}))`);
        styled(pl, cvCache[ln.layer] ||= curveStyle(ln.layer, ...ln.color, 0.1));
        const sh = add(`IFCSHAPEREPRESENTATION(${body},'Annotation','Curve3D',(${pl}))`); (LAYERS[ln.layer] ||= []).push(sh);
        xItems.push(add(`IFCANNOTATION('${guid()}',$,${str(ln.name)},$,${str(ln.layer === 'SKLYPAI' ? 'Kaimyninio sklypo riba' : 'Ašis')},${add(`IFCLOCALPLACEMENT(${sitePl},${axis})`)},${add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${sh}))`)})`));
      }
      if (xItems.length) add(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid()}',$,$,$,(${xItems.join(',')}),${site})`);
    }
    for (const [nm, items] of Object.entries(LAYERS)) if (items.length) add(`IFCPRESENTATIONLAYERASSIGNMENT(${str(nm)},$,(${items.join(',')}),$)`);
    const now = new Date().toISOString().slice(0, 19);
    return ['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');",
      `FILE_NAME(${str(name + '.ifc')},'${now}',(''),(''),'Lietuvos zemelapis','Lietuvos zemelapis','');`,
      "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...L, 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\n');
  }

  // ---------- DXF (R12, ASCII) ----------
  // Sluoksniai: RELJEFAS (3DFACE), HORIZONTALES ir HORIZ_PAGRINDINES (3D polilinijos aukštyje), HORIZ_ZYMES (aukščių užrašai),
  // SKLYPO_RIBA (3D polilinija ant reljefo) ir SKLYPO_RIBA_2D (z = 0, planui), PASTATAI (sienos ir stogai), PASTATU_KONTURAI,
  // PASTATU_AUKSCIAI (užrašai), INFO (aprašas: koordinatės, šaltiniai, tikslumas). Absoliučios LKS94 koordinatės, metrai.
  function dxf({ mesh, buildings = [], ground, boundary, props = {}, name = '', useName = () => '', extras = null, origin = null, detail = false }) {
    const o = []; const g = (c, v) => o.push(c, v);
    const f = x => (+x).toFixed(3);
    g(999, 'lt-zemelapis.lt: ' + name); g(999, 'Koordinatės LKS94 (EPSG:3346), aukštis LAS07, metrai');
    // brėžinio ribos ir pradinis vaizdas – kad AutoCAD atsidarius iškart rodytų plotą (koordinatės LKS94 – milijonai metrų nuo 0,0)
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < mesh.pos.length; i += 3) { x0 = Math.min(x0, mesh.pos[i]); x1 = Math.max(x1, mesh.pos[i]); y0 = Math.min(y0, mesh.pos[i + 1]); y1 = Math.max(y1, mesh.pos[i + 1]); z0 = Math.min(z0, mesh.pos[i + 2]); z1 = Math.max(z1, mesh.pos[i + 2]); }
    if (!Number.isFinite(x0)) { x0 = y0 = z0 = 0; x1 = y1 = z1 = 1; }
    const X0 = mesh.E0 + x0, X1 = mesh.E0 + x1, Y0 = mesh.N0 + y0 - (x1 - x0) * 0.12, Y1 = mesh.N0 + y1; // apačioje vietos aprašui
    g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$DWGCODEPAGE'); g(3, 'ANSI_1257'); g(9, '$INSUNITS'); g(70, 6);
    g(9, '$EXTMIN'); g(10, f(X0)); g(20, f(Y0)); g(30, f(z0)); g(9, '$EXTMAX'); g(10, f(X1)); g(20, f(Y1)); g(30, f(z1));
    g(9, '$LIMMIN'); g(10, f(X0)); g(20, f(Y0)); g(9, '$LIMMAX'); g(10, f(X1)); g(20, f(Y1));
    g(0, 'ENDSEC');
    // sluoksniai: [pavadinimas, spalva, įjungtas]. 3D paviršiai (reljefas, keliai, vanduo) – išjungti; plane – užpildai (SOLID), kontūrai ir užrašai
    const layers = [['RELJEFAS', 8, 0], ['RELJEFAS_APLINKA', 9, 0], ['HORIZONTALES', 33, 1], ['HORIZ_PAGRINDINES', 30, 1], ['HORIZ_ZYMES', 31, 1], ['SKLYPO_RIBA', 1, 1], ['SKLYPO_RIBA_2D', 1, 1],
      ['PASTATAI', 9, 1], ['PASTATU_STOGAI', 14, 1], ['PASTATU_AUKSTAI', 8, 0], ['PASTATAI_PLOTAS', 254, 1], ['PASTATU_KONTURAI', 7, 1], ['PASTATU_AUKSCIAI', 7, 1], ['PASTATU_PASKIRTIS', 8, 0], ['INFO', 7, 1]];
    const XCOL = { KELIAI: [251, 0], KELIAI_PLOTAS: [252, 1], KELIU_KRASTAI: [8, 1], KELIU_ASYS: [9, 0], TAKAI: [42, 0], TAKAI_PLOTAS: [43, 1], TAKU_ASYS: [42, 0],
      GELEZINKELIAI: [14, 1], VANDUO: [150, 0], VANDUO_PLOTAS: [151, 1], VANDENS_KRANTAI: [150, 1], SKLYPAI: [211, 1] };
    const fillOf = { KELIAI: 'KELIAI_PLOTAS', TAKAI: 'TAKAI_PLOTAS', VANDUO: 'VANDUO_PLOTAS' };
    if (extras) for (const l of new Set([...extras.surfaces.flatMap(x => [x.layer, fillOf[x.layer]]), ...extras.lines.map(x => x.layer)].filter(Boolean))) if (!layers.some(x => x[0] === l)) layers.push([l, ...(XCOL[l] || [7, 1])]);
    g(0, 'SECTION'); g(2, 'TABLES');
    g(0, 'TABLE'); g(2, 'VPORT'); g(70, 1); g(0, 'VPORT'); g(2, '*ACTIVE'); g(70, 0); g(10, '0.0'); g(20, '0.0'); g(11, '1.0'); g(21, '1.0');
    g(12, f((X0 + X1) / 2)); g(22, f((Y0 + Y1) / 2)); g(13, '0.0'); g(23, '0.0'); g(14, '1.0'); g(24, '1.0'); g(15, '0.0'); g(25, '0.0');
    g(16, '0.0'); g(26, '0.0'); g(36, '1.0'); g(17, '0.0'); g(27, '0.0'); g(37, '0.0'); g(40, f(Math.max(Y1 - Y0, (X1 - X0) / 1.6) * 1.08)); g(41, '1.6'); g(42, '50.0');
    g(43, '0.0'); g(44, '0.0'); g(50, '0.0'); g(51, '0.0'); g(71, 0); g(72, 100); g(73, 1); g(74, 3); g(75, 0); g(76, 0); g(77, 0); g(78, 0); g(0, 'ENDTAB');
    g(0, 'TABLE'); g(2, 'STYLE'); g(70, 1); g(0, 'STYLE'); g(2, 'STANDARD'); g(70, 0); g(40, '0.0'); g(41, '1.0'); g(50, '0.0'); g(71, 0); g(42, '2.5'); g(3, 'txt'); g(4, ''); g(0, 'ENDTAB');
    g(0, 'TABLE'); g(2, 'LAYER'); g(70, layers.length);
    // reljefo trikampiai – sluoksnis išjungtas (neigiama spalva): plane matosi riba, horizontalės ir pastatai; 3D peržiūrai – įjungti RELJEFAS
    for (const [nm, col, on] of layers) { g(0, 'LAYER'); g(2, nm); g(70, 0); g(62, on ? col : -col); g(6, 'CONTINUOUS'); }
    g(0, 'ENDTAB'); g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'ENTITIES');
    // hide – nematomos kraštinės (15 – visos): paviršius matosi šešėliuotame vaizde, plane netrukdo trikampių linijomis
    const face = (layer, a, b, c, d = c, hide = 0) => {
      g(0, '3DFACE'); g(8, layer);
      [a, b, c, d].forEach((p, i) => { g(10 + i, f(p[0])); g(20 + i, f(p[1])); g(30 + i, f(p[2])); });
      if (hide) g(70, hide);
    };
    // užpildytas plotas plane (SOLID – trikampis); aukštis – vidutinis
    const solid = (layer, a, b, c) => { const z = (a[2] + b[2] + c[2]) / 3; g(0, 'SOLID'); g(8, layer); g(10, f(a[0])); g(20, f(a[1])); g(30, f(z)); g(11, f(b[0])); g(21, f(b[1])); g(31, f(z)); g(12, f(c[0])); g(22, f(c[1])); g(32, f(z)); g(13, f(c[0])); g(23, f(c[1])); g(33, f(z)); };
    const poly3 = (layer, pts, closed) => { // 3D polilinija
      g(0, 'POLYLINE'); g(8, layer); g(66, 1); g(10, '0.0'); g(20, '0.0'); g(30, '0.0'); g(70, 8 | (closed ? 1 : 0));
      for (const p of pts) { g(0, 'VERTEX'); g(8, layer); g(10, f(p[0])); g(20, f(p[1])); g(30, f(p[2])); g(70, 32); }
      g(0, 'SEQEND'); g(8, layer);
    };
    const poly2 = (layer, pts, z, closed = true) => {
      g(0, 'POLYLINE'); g(8, layer); g(66, 1); g(70, closed ? 1 : 0); g(10, '0.0'); g(20, '0.0'); g(30, f(z));
      for (const p of pts) { g(0, 'VERTEX'); g(8, layer); g(10, f(p[0])); g(20, f(p[1])); g(30, f(z)); }
      g(0, 'SEQEND'); g(8, layer);
    };
    const text = (layer, x, y, z, h, s, rot = 0) => { g(0, 'TEXT'); g(8, layer); g(10, f(x)); g(20, f(y)); g(30, f(z)); g(40, f(h)); g(1, s); if (rot) g(50, rot.toFixed(1)); g(72, 1); g(11, f(x)); g(21, f(y)); g(31, f(z)); };
    const P = i => [mesh.pos[3 * i] + mesh.E0, mesh.pos[3 * i + 1] + mesh.N0, mesh.pos[3 * i + 2]];
    { const sp = splitTri(mesh, boundary);
      for (const [tri, ly] of [[sp.inner, 'RELJEFAS'], [sp.outer, 'RELJEFAS_APLINKA']]) for (let i = 0; i < tri.length; i += 3) face(ly, P(tri[i]), P(tri[i + 1]), P(tri[i + 2]), undefined, 15); }
    // horizontalės su užrašais
    let span = 100;
    if (mesh.pos.length) {
      const { lines, iv } = contours(mesh);
      const w = mesh.bbox ? turf.distance([mesh.bbox[0], mesh.bbox[1]], [mesh.bbox[2], mesh.bbox[1]], { units: 'meters' }) : 200; span = w;
      const th = Math.max(0.6, Math.min(4, w / 160)); let labels = 0;
      for (const ln of lines) {
        const major = isMajor(ln.z, iv), pts = ln.pts.map(([x, y, z]) => [x + mesh.E0, y + mesh.N0, z]);
        poly3(major ? 'HORIZ_PAGRINDINES' : 'HORIZONTALES', pts, false);
        // aukščių užrašai išilgai horizontalės – kas ~1/5 ploto pločio (pagrindinėms – dažniau)
        const every = Math.max(th * 25, w / (major ? 6 : 4)); let acc = every * 0.5;
        for (let i = 1; i < pts.length; i++) {
          const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc += d;
          if (acc < every || labels > 900) continue; acc = 0; labels++;
          const m = pts[i - 1], n = pts[i];
          let rot = Math.atan2(n[1] - m[1], n[0] - m[0]) * 180 / Math.PI; if (rot > 90) rot -= 180; if (rot < -90) rot += 180;
          text('HORIZ_ZYMES', (m[0] + n[0]) / 2, (m[1] + n[1]) / 2, m[2], major ? th * 1.15 : th, (+ln.z.toFixed(2)).toString().replace('.', ','), rot);
        }
      }
      // aprašas
      const [E, N] = [mesh.E0, mesh.N0], th2 = Math.max(1, span / 80);
      const info = [`lt-zemelapis.lt  ${name}`, props.cadastral_number ? `Sklypas ${props.cadastral_number}${props.area_ha ? ', ' + props.area_ha + ' ha' : ''}${props.purpose ? ', ' + props.purpose : ''}` : '',
        `Koordinatės LKS94 (EPSG:3346), aukštis LAS07. Horizontalės kas ${iv} m (pagrindinės kas ${iv * 5} m).`,
        'Reljefas – atviras aukščių modelis, orientacinis. Pastatai – GRPK kontūrai, aukštis DBSM / OSM / įvertis.',
        'Ankstyvajai projektavimo stadijai; nepakeičia topografinės nuotraukos. 3D: įjunk sluoksnius RELJEFAS, KELIAI, VANDUO ir vaizdo stilių Shaded / Realistic.'].filter(Boolean);
      info.forEach((t, i) => text('INFO', E, N - th2 * 2 - i * th2 * 1.6, 0, th2, t));
    }
    // sklypo riba
    if (boundary?.geometry?.type === 'Polygon') {
      const ring = clean(boundary.geometry.coordinates[0]);
      poly2('SKLYPO_RIBA_2D', ring.map(([lo, la]) => toLKS94(lo, la)), 0);
      if (ground) {
        const pts = [];
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], b = ring[(i + 1) % ring.length], [Ea, Na] = toLKS94(a[0], a[1]), [Eb, Nb] = toLKS94(b[0], b[1]);
          const n = Math.max(1, Math.min(50, Math.round(Math.hypot(Eb - Ea, Nb - Na) / 2)));
          for (let k = 0; k < n; k++) { const lo = a[0] + (b[0] - a[0]) * k / n, la = a[1] + (b[1] - a[1]) * k / n, [Ex, Nx] = toLKS94(lo, la), z = ground(lo, la); pts.push([Ex, Nx, Number.isFinite(z) ? z + 0.05 : 0]); }
        }
        poly3('SKLYPO_RIBA', pts, true);
      }
    }
    for (const b of buildings) {
      if (detail) {
        const m = bldModel(b, ground); if (!m) continue;
        for (const w of m.walls) face('PASTATAI', w[0], w[1], w[2], w[3]);
        for (const t of m.roof) { face(m.pitched ? 'PASTATU_STOGAI' : 'PASTATAI', t[0], t[1], t[2], undefined, 15); solid('PASTATAI_PLOTAS', t[0], t[1], t[2]); }
        for (const rs of m.rings) for (const r of rs) { poly2('PASTATU_KONTURAI', r, m.eave); m.floors.slice(1).forEach(fz => poly2('PASTATU_AUKSTAI', r, fz)); }
        const [cE, cN] = toLKS94(b.c[0], b.c[1]); let fa = 0; try { fa = turf.area(turf.polygon(z0rings(b))); } catch {}
        const bh = Math.max(0.5, Math.min(2.2, Math.sqrt(fa || 50) / 7));
        text('PASTATU_AUKSCIAI', cE, cN, m.top + 0.2, bh, `${(m.top - m.g0).toFixed(1).replace('.', ',')} m · ${m.n} a.`);
        const use = useName(b.p?.u); if (use) text('PASTATU_PASKIRTIS', cE, cN - bh * 1.5, m.top + 0.2, bh * 0.75, use);
        continue;
      }
      const z = bldZ(b, ground); if (!z) continue;
      for (const rings of z.polys) {
        for (const ring of rings) {
          const r = clean(ring).map(([lo, la]) => toLKS94(lo, la)); if (r.length < 3) continue;
          for (let i = 0; i < r.length; i++) { // sienos
            const A = r[i], Bp = r[(i + 1) % r.length];
            face('PASTATAI', [A[0], A[1], z.bot], [Bp[0], Bp[1], z.bot], [Bp[0], Bp[1], z.top], [A[0], A[1], z.top]);
          }
          poly2('PASTATU_KONTURAI', r, z.top);
        }
        let tris; try { tris = turf.tesselate(turf.polygon(rings)).features; } catch { tris = []; }
        for (const t of tris) { // stogas
          const c = t.geometry.coordinates[0].slice(0, 3).map(([lo, la]) => { const [E, N] = toLKS94(lo, la); return [E, N, z.top]; });
          face('PASTATAI', c[0], c[1], c[2], undefined, 15);
          solid('PASTATAI_PLOTAS', c[0], c[1], c[2]);
        }
      }
      const [cE, cN] = toLKS94(b.c[0], b.c[1]), use = useName(b.p?.u);
      // užrašo dydis pagal pastatą, kad netilptų ant kaimynų; paskirtis – atskirame (išjungtame) sluoksnyje
      let fa = 0; try { fa = turf.area(turf.polygon(z.polys[0])); } catch {}
      const bh = Math.max(0.5, Math.min(2.2, Math.sqrt(fa || 50) / 7));
      text('PASTATU_AUKSCIAI', cE, cN, z.top + 0.2, bh, `${(+(b.h || 0)).toFixed(1).replace('.', ',')} m`);
      if (use) text('PASTATU_PASKIRTIS', cE, cN - bh * 1.5, z.top + 0.2, bh * 0.75, use);
    }
    if (extras) {
      const A = p => [p[0] + mesh.E0, p[1] + mesh.N0, p[2]];
      for (const sf of extras.surfaces) for (let i = 0; i + 2 < sf.tris.length; i += 3) {
        const a = A(sf.tris[i]), b = A(sf.tris[i + 1]), c = A(sf.tris[i + 2]);
        face(sf.layer, a, b, c, undefined, 15);
        const fl = fillOf[sf.layer]; if (fl) solid(fl, a, b, c);
      }
      for (const ln of extras.lines) if (ln.pts.length > 1) poly3(ln.layer, ln.pts.map(A), false);
    }
    g(0, 'ENDSEC'); g(0, 'EOF');
    // Revit variantas: visos koordinatės nuo to paties taško kaip IFC (Link CAD „Origin to Origin“ – sutampa su IFC modeliu)
    if (origin) {
      let sec = '', tab = '', hv = '';
      for (let i = 0; i < o.length; i += 2) {
        const c = o[i], v = o[i + 1];
        if (c === 2 && o[i - 2] === 0 && o[i - 1] === 'SECTION') sec = v;
        if (c === 2 && o[i - 2] === 0 && o[i - 1] === 'TABLE') tab = v;
        if (c === 9) hv = v;
        const shift = sec === 'ENTITIES' || (sec === 'HEADER' && /EXT|LIM/.test(hv)) || (sec === 'TABLES' && tab === 'VPORT' && (c === 12 || c === 22));
        if (!shift) continue;
        if (sec === 'TABLES' && !(c === 12 || c === 22)) continue;
        if (c >= 10 && c <= 18) o[i + 1] = f(+v - origin.E); else if (c >= 20 && c <= 28) o[i + 1] = f(+v - origin.N); else if (c >= 30 && c <= 38) o[i + 1] = f(+v - origin.H);
      }
      o.splice(2, 0, 999, `Revit: koordinatės nuo taško LKS94 X ${origin.E.toFixed(0)}, Y ${origin.N.toFixed(0)}, aukštis ${origin.H} m (kaip IFC)`);
    }
    let s = ''; for (let i = 0; i < o.length; i += 2) s += String(o[i]).padStart(3) + '\r\n' + o[i + 1] + '\r\n';
    return cp1257(s);
  }
  // DXF R12 tekstas – ANSI 1257 (Baltijos) koduote, kad AutoCAD rodytų lietuviškas raides
  const CP = { 'Ą': 0xC0, 'ą': 0xE0, 'Č': 0xC8, 'č': 0xE8, 'Ę': 0xC6, 'ę': 0xE6, 'Ė': 0xCB, 'ė': 0xEB, 'Į': 0xC1, 'į': 0xE1, 'Š': 0xD0, 'š': 0xF0, 'Ų': 0xD8, 'ų': 0xF8, 'Ū': 0xDB, 'ū': 0xFB, 'Ž': 0xDE, 'ž': 0xFE,
    '„': 0x84, '“': 0x93, '”': 0x94, '–': 0x96, '—': 0x97, '°': 0xB0, '·': 0xB7, '′': 0x27, '″': 0x22, '×': 0xD7, '±': 0xB1, '²': 0xB2, '³': 0xB3, 'Ä': 0xC4, 'ä': 0xE4, 'Ö': 0xD6, 'ö': 0xF6, 'Ü': 0xDC, 'ü': 0xFC, 'Ł': 0xD9, 'ł': 0xF9 };
  function cp1257(s) {
    const out = new Uint8Array(s.length); let n = 0;
    for (const ch of s.normalize('NFC')) { const c = ch.codePointAt(0); out[n++] = c < 128 ? c : (CP[ch] ?? 0x3F); }
    return out.subarray(0, n);
  }

  // ---------- detalus pastatas: sienos, aukštai (perdangos) ir stogas ----------
  // Aukštai – įvertis (~3 m aukštui), stogas – pagal LiDAR stogo tipą (dvišlaitis / keturšlaitis su kraigo kryptimi),
  // kitais atvejais plokščias. Grąžina absoliučiomis LKS94 koordinatėmis (E, N, aukštis LAS07).
  const STOREY = 3.0;
  const z0rings = b => (b.geom.type === 'Polygon' ? b.geom.coordinates : b.geom.coordinates[0]);
  function bldModel(b, ground) {
    const z = bldZ(b, ground); if (!z) return null;
    const p = b.p || {}, g0 = z.top - Math.max(2, b.h || 0);
    const top = g0 + Math.max(2, p.h ?? b.h ?? 0);                 // aukščiausias taškas (LiDAR „h“) arba blokas
    let eave = g0 + Math.max(2, p.he ?? b.h ?? 0);
    const pitched = (p.r === 2 || p.r === 3) && p.he != null && top - eave > 0.8;
    if (!pitched) eave = g0 + Math.max(2, p.hm ?? b.h ?? 0);       // plokščias – vidutinis stogo aukštis
    const rings = z.polys.map(rs => rs.map(r => clean(r).map(([lo, la]) => toLKS94(lo, la))).filter(r => r.length >= 3)).filter(rs => rs.length);
    if (!rings.length) return null;
    const n = Math.max(1, Math.round((eave - g0) / STOREY)), fh = (eave - g0) / n;
    const floors = Array.from({ length: n }, (_, i) => g0 + i * fh);
    let roofZ = () => eave;
    if (pitched) {
      const outer = rings.reduce((a, r) => (Math.abs(area2(r[0])) > Math.abs(area2(a[0])) ? r : a))[0];
      // ašis: dvišlaičiam – kraigo kryptis iš LiDAR; keturšlaičiam – ilgesnė apibrėžiančio stačiakampio kraštinė
      let ang = p.rk != null ? p.rk * Math.PI / 180 : mrrAngle(outer);
      if (p.r === 3 && p.rk == null) ang = mrrAngle(outer);
      const ax = [Math.sin(ang), Math.cos(ang)], ay = [-ax[1], ax[0]];
      const U = q => q[0] * ax[0] + q[1] * ax[1], V = q => q[0] * ay[0] + q[1] * ay[1];
      const us = outer.map(U), vs = outer.map(V), u0 = (Math.min(...us) + Math.max(...us)) / 2, v0 = (Math.min(...vs) + Math.max(...vs)) / 2;
      const hu = (Math.max(...us) - Math.min(...us)) / 2, hv = Math.max(0.5, (Math.max(...vs) - Math.min(...vs)) / 2), k = (top - eave) / hv;
      roofZ = p.r === 2 ? (E, N) => eave + k * Math.max(0, hv - Math.abs(V([E, N]) - v0))
        : (E, N) => eave + k * Math.max(0, Math.min(hv - Math.abs(V([E, N]) - v0), hu - Math.abs(U([E, N]) - u0)));
    }
    // stogo trikampiai: plokščiam – kontūro trikampiai; šlaitiniam – TIN iš kontūro, kraigo ir vidinio tinklelio taškų
    const roof = [];
    for (const rs of rings) {
      if (!pitched) { let t; try { t = turf.tesselate(turf.polygon(rs.map(r => [...r, r[0]]))).features; } catch { t = []; } for (const f of t) roof.push(f.geometry.coordinates[0].slice(0, 3).map(([E, N]) => [E, N, eave])); continue; }
      const poly = turf.polygon(rs.map(r => [...r, r[0]])), [w, s, e, nn] = turf.bbox(poly), st = Math.max(0.7, Math.min(e - w, nn - s) / 10), pts = [];
      for (const r of rs) for (let i = 0; i < r.length; i++) { const A = r[i], B = r[(i + 1) % r.length], m = Math.max(1, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / st)); for (let j = 0; j < m; j++) pts.push([A[0] + (B[0] - A[0]) * j / m, A[1] + (B[1] - A[1]) * j / m]); }
      for (let E = w + st / 2; E < e; E += st) for (let N = s + st / 2; N < nn; N += st) if (turf.booleanPointInPolygon([E, N], poly)) pts.push([E, N]);
      let tin; try { tin = turf.tin(turf.featureCollection(pts.map(q => turf.point(q)))).features; } catch { tin = []; }
      for (const t of tin) { const c = t.geometry.coordinates[0].slice(0, 3); const cx = (c[0][0] + c[1][0] + c[2][0]) / 3, cy = (c[0][1] + c[1][1] + c[2][1]) / 3; if (turf.booleanPointInPolygon([cx, cy], poly)) roof.push(c.map(([E, N]) => [E, N, roofZ(E, N)])); }
    }
    // sienos (keturkampiai iki stogo; šlaitiniam – tankinama, kad frontonai sektų stogą)
    const walls = [];
    for (const rs of rings) for (const r of rs) for (let i = 0; i < r.length; i++) {
      const A = r[i], B = r[(i + 1) % r.length], m = pitched ? Math.max(1, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / 1.5)) : 1;
      for (let j = 0; j < m; j++) { const a = [A[0] + (B[0] - A[0]) * j / m, A[1] + (B[1] - A[1]) * j / m], c = [A[0] + (B[0] - A[0]) * (j + 1) / m, A[1] + (B[1] - A[1]) * (j + 1) / m];
        walls.push([[a[0], a[1], z.bot], [c[0], c[1], z.bot], [c[0], c[1], roofZ(c[0], c[1])], [a[0], a[1], roofZ(a[0], a[1])]]); }
    }
    return { bot: z.bot, g0, eave, top: pitched ? top : eave, n, fh, floors, rings, roof, walls, pitched, type: pitched ? (p.r === 2 ? 'dvišlaitis' : 'keturšlaitis') : 'plokščias', lidar: p.he != null };
  }
  const area2 = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  function mrrAngle(r) { // ilgiausios kraštinės kryptis (rad nuo šiaurės)
    let best = 0, ang = 0; for (let i = 0; i < r.length; i++) { const A = r[i], B = r[(i + 1) % r.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L > best) { best = L; ang = Math.atan2(B[0] - A[0], B[1] - A[1]); } } return ang;
  }

  // ---------- LandXML 1.2 (Civil 3D, 12d, Trimble): reljefo TIN paviršius LKS94 / LAS07 ----------
  function landxml({ mesh, boundary, name = 'reljefas' }) {
    const sp = splitTri(mesh, boundary), esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const surf = (nm, tri) => {
      if (!tri.length) return '';
      const used = new Map(), P = [], F = [];
      const id = v => { if (!used.has(v)) { used.set(v, used.size + 1); P.push(`<P id="${used.size}">${(mesh.N0 + mesh.pos[3 * v + 1]).toFixed(3)} ${(mesh.E0 + mesh.pos[3 * v]).toFixed(3)} ${mesh.pos[3 * v + 2].toFixed(3)}</P>`); } return used.get(v); };
      for (let k = 0; k < tri.length; k += 3) F.push(`<F>${id(tri[k])} ${id(tri[k + 1])} ${id(tri[k + 2])}</F>`);
      return `<Surface name="${esc(nm)}" desc="lt-zemelapis.lt"><Definition surfType="TIN"><Pnts>\n${P.join('\n')}\n</Pnts><Faces>\n${F.join('\n')}\n</Faces></Definition></Surface>`;
    };
    const d = new Date().toISOString();
    return `<?xml version="1.0" encoding="UTF-8"?>
<LandXML xmlns="http://www.landxml.org/schema/LandXML-1.2" version="1.2" date="${d.slice(0, 10)}" time="${d.slice(11, 19)}">
<Units><Metric areaUnit="squareMeter" linearUnit="meter" volumeUnit="cubicMeter" temperatureUnit="celsius" pressureUnit="milliBars" angularUnit="decimal degrees" directionUnit="decimal degrees"/></Units>
<CoordinateSystem name="LKS94 / Lithuania TM" epsgCode="3346" verticalDatum="LAS07" desc="Taškai: šiaurė (X), rytai (Y), aukštis"/>
<Application name="lt-zemelapis.lt" manufacturer="Geriausias LT žemėlapis"/>
<Surfaces>
${surf(sp.outer.length ? name + '_sklypas' : name, sp.inner.length ? sp.inner : mesh.tri)}
${sp.outer.length ? surf(name + '_aplinka', sp.outer) : ''}
</Surfaces>
</LandXML>
`;
  }

  // ---------- GLB (glTF 2.0 dvejetainis): visas modelis iš OBJ teksto ir spalvų – peržiūrai naršyklėse, Windows 3D, SketchUp, Unreal ----------
  function objToGlb(objText, colors = {}) {
    const V = [], groups = []; let cur = null;
    for (const l of objText.split('\n')) {
      if (l.startsWith('v ')) { const [, x, y, z] = l.split(/\s+/); V.push(+x, +y, +z); }
      else if (l.startsWith('o ')) { cur = { name: l.slice(2).trim(), mat: 'kita', f: [] }; groups.push(cur); }
      else if (l.startsWith('usemtl ') && cur) cur.mat = l.slice(7).trim();
      else if (l.startsWith('f ')) { if (!cur) { cur = { name: 'modelis', mat: 'kita', f: [] }; groups.push(cur); } const ix = l.slice(2).trim().split(/\s+/).map(t => parseInt(t, 10) - 1); for (let k = 1; k + 1 < ix.length; k++) cur.f.push(ix[0], ix[k], ix[k + 1]); }
    }
    const bufs = [], acc = [], views = [], meshes = [], nodes = [], mats = [], matIx = {}; let off = 0;
    const push = (arr, target) => { const b = new Uint8Array(arr.buffer); views.push({ buffer: 0, byteOffset: off, byteLength: b.byteLength, target }); bufs.push(b); off += b.byteLength; const pad = (4 - off % 4) % 4; if (pad) { bufs.push(new Uint8Array(pad)); off += pad; } return views.length - 1; };
    for (const g of groups) {
      if (!g.f.length) continue;
      const map = new Map(), P = [], I = new Uint32Array(g.f.length);
      g.f.forEach((v, k) => { if (!map.has(v)) { map.set(v, map.size); P.push(V[3 * v], V[3 * v + 1], V[3 * v + 2]); } I[k] = map.get(v); });
      const pos = new Float32Array(P), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (let k = 0; k < pos.length; k += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], pos[k + a]); mx[a] = Math.max(mx[a], pos[k + a]); }
      const pv = push(pos, 34962), iv = push(I, 34963);
      acc.push({ bufferView: pv, componentType: 5126, count: pos.length / 3, type: 'VEC3', min: mn, max: mx }); const pa = acc.length - 1;
      acc.push({ bufferView: iv, componentType: 5125, count: I.length, type: 'SCALAR' }); const ia = acc.length - 1;
      if (!(g.mat in matIx)) { const c = colors[g.mat] || [0.6, 0.6, 0.6]; mats.push({ name: g.mat, doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...c, 1], metallicFactor: 0, roughnessFactor: 0.9 } }); matIx[g.mat] = mats.length - 1; }
      meshes.push({ name: g.name, primitives: [{ attributes: { POSITION: pa }, indices: ia, material: matIx[g.mat] }] });
      nodes.push({ name: g.name, mesh: meshes.length - 1 });
    }
    const json = { asset: { version: '2.0', generator: 'lt-zemelapis.lt' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: mats, accessors: acc, bufferViews: views, buffers: [{ byteLength: off }] };
    let js = new TextEncoder().encode(JSON.stringify(json)); const jp = (4 - js.length % 4) % 4; if (jp) { const t = new Uint8Array(js.length + jp).fill(32); t.set(js); js = t; }
    const total = 12 + 8 + js.length + 8 + off, out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, js.length, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20);
    let o = 20 + js.length; dv.setUint32(o, off, true); dv.setUint32(o + 4, 0x004E4942, true); o += 8;
    for (const b of bufs) { out.set(b, o); o += b.length; }
    return out;
  }

  window.modelExport = { ifc, dxf, points, splitTri, bldModel, landxml, objToGlb, contours, isMajor, cp1257, DETAIL_KM2: 0.5, DETAIL_MAX: 400 };
})();
