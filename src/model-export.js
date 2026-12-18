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
  const clean = ring => { const r = ring.slice(); if (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop(); return r; };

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

  function ifc({ mesh, buildings = [], ground, name = 'reljefas', useName = () => '', srcName = () => '', toLonLat }) {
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
    add(`IFCMAPCONVERSION(${ctx},${crs},${num(mesh.E0)},${num(mesh.N0)},0.,1.,0.,1.)`);
    const [lon0, lat0] = toLonLat ? toLonLat(mesh.E0, mesh.N0) : [mesh.bbox[0], mesh.bbox[1]];
    const sitePl = add(`IFCLOCALPLACEMENT($,${axis})`);
    const site = add(`IFCSITE('${guid()}',$,${str('Vieta')},${str('Eksportuota iš Lietuvos žemėlapio')},$,${sitePl},$,$,.ELEMENT.,${dms(lat0)},${dms(lon0)},0.,$,$)`);
    add(`IFCRELAGGREGATES('${guid()}',$,$,$,${project},(${site}))`);

    // reljefas
    const siteItems = [];
    if (mesh.pos.length && mesh.tri.length) {
      const pts = []; for (let i = 0; i < mesh.pos.length; i += 3) pts.push(pt3([mesh.pos[i], mesh.pos[i + 1], mesh.pos[i + 2]]));
      const idx = []; for (let i = 0; i < mesh.tri.length; i += 3) idx.push(`(${mesh.tri[i] + 1},${mesh.tri[i + 1] + 1},${mesh.tri[i + 2] + 1})`);
      const list = add(`IFCCARTESIANPOINTLIST3D((${pts.join(',')}))`);
      const fs = add(`IFCTRIANGULATEDFACESET(${list},$,.F.,(${idx.join(',')}),$)`);
      const shape = add(`IFCSHAPEREPRESENTATION(${body},'Body','Tessellation',(${fs}))`);
      const pds = add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${shape}))`);
      const terrain = add(`IFCGEOGRAPHICELEMENT('${guid()}',$,${str('Reljefas')},${str('Žemės paviršius iš aukščių modelio')},$,${add(`IFCLOCALPLACEMENT(${sitePl},${axis})`)},${pds},$,.TERRAIN.)`);
      siteItems.push(terrain);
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
      for (const b of buildings) {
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
        const shape = add(`IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',(${solids.join(',')}))`);
        const pds = add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${shape}))`);
        const p = b.p || {}, use = useName(p.u) || 'Pastatas';
        const el = add(`IFCBUILDINGELEMENTPROXY('${guid()}',$,${str(`${use} ${++k}`)},${str(`Aukštis ${num(b.h || 0, 1)} m`)},$,${add(`IFCLOCALPLACEMENT(${stPl},${axis})`)},${pds},$,.NOTDEFINED.)`);
        const props = [
          add(`IFCPROPERTYSINGLEVALUE(${str('Aukštis')},$,IFCLENGTHMEASURE(${num(b.h || 0, 2)}),$)`),
          add(`IFCPROPERTYSINGLEVALUE(${str('Paskirtis')},$,IFCLABEL(${str(use)}),$)`),
          add(`IFCPROPERTYSINGLEVALUE(${str('Aukščio šaltinis')},$,IFCLABEL(${str(srcName(p.s) || '—')}),$)`),
          ...(p.a ? [add(`IFCPROPERTYSINGLEVALUE(${str('Užstatytas plotas')},$,IFCAREAMEASURE(${num(p.a, 1)}),$)`)] : []),
          ...(p.e ? [add(`IFCPROPERTYSINGLEVALUE(${str('Statybos laikotarpis')},$,IFCLABEL(${str(p.e)}),$)`)] : []),
          add(`IFCPROPERTYSINGLEVALUE(${str('Kontūro šaltinis')},$,IFCLABEL(${str('GRPK (SSVA), CC BY 4.0')}),$)`)
        ];
        const pset = add(`IFCPROPERTYSET('${guid()}',$,${str('LT_Pastatas')},$,(${props.join(',')}))`);
        add(`IFCRELDEFINESBYPROPERTIES('${guid()}',$,$,$,(${el}),${pset})`);
        elems.push(el);
      }
      if (elems.length) add(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid()}',$,$,$,(${elems.join(',')}),${storey})`);
    }
    const now = new Date().toISOString().slice(0, 19);
    return ['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');",
      `FILE_NAME(${str(name + '.ifc')},'${now}',(''),(''),'Lietuvos zemelapis','Lietuvos zemelapis','');`,
      "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...L, 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\n');
  }

  // ---------- DXF (R12, ASCII) ----------
  function dxf({ mesh, buildings = [], ground }) {
    const o = []; const g = (c, v) => o.push(c, v);
    const f = x => (+x).toFixed(3);
    g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSUNITS'); g(70, 6); g(0, 'ENDSEC');
    const layers = [['RELJEFAS', 3], ['PASTATAI', 1], ['PASTATU_KONTURAI', 7]];
    g(0, 'SECTION'); g(2, 'TABLES'); g(0, 'TABLE'); g(2, 'LAYER'); g(70, layers.length);
    for (const [nm, col] of layers) { g(0, 'LAYER'); g(2, nm); g(70, 0); g(62, col); g(6, 'CONTINUOUS'); }
    g(0, 'ENDTAB'); g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'ENTITIES');
    const face = (layer, a, b, c, d = c) => {
      g(0, '3DFACE'); g(8, layer);
      [a, b, c, d].forEach((p, i) => { g(10 + i, f(p[0])); g(20 + i, f(p[1])); g(30 + i, f(p[2])); });
    };
    const P = i => [mesh.pos[3 * i] + mesh.E0, mesh.pos[3 * i + 1] + mesh.N0, mesh.pos[3 * i + 2]];
    for (let i = 0; i < mesh.tri.length; i += 3) face('RELJEFAS', P(mesh.tri[i]), P(mesh.tri[i + 1]), P(mesh.tri[i + 2]));
    for (const b of buildings) {
      const z = bldZ(b, ground); if (!z) continue;
      for (const rings of z.polys) {
        for (const ring of rings) {
          const r = clean(ring).map(([lo, la]) => toLKS94(lo, la)); if (r.length < 3) continue;
          for (let i = 0; i < r.length; i++) { // sienos
            const A = r[i], Bp = r[(i + 1) % r.length];
            face('PASTATAI', [A[0], A[1], z.bot], [Bp[0], Bp[1], z.bot], [Bp[0], Bp[1], z.top], [A[0], A[1], z.top]);
          }
          g(0, 'POLYLINE'); g(8, 'PASTATU_KONTURAI'); g(66, 1); g(70, 1); g(10, '0.0'); g(20, '0.0'); g(30, f(z.top));
          for (const [E, N] of r) { g(0, 'VERTEX'); g(8, 'PASTATU_KONTURAI'); g(10, f(E)); g(20, f(N)); g(30, f(z.top)); }
          g(0, 'SEQEND'); g(8, 'PASTATU_KONTURAI');
        }
        let tris; try { tris = turf.tesselate(turf.polygon(rings)).features; } catch { tris = []; }
        for (const t of tris) { // stogas
          const c = t.geometry.coordinates[0].slice(0, 3).map(([lo, la]) => { const [E, N] = toLKS94(lo, la); return [E, N, z.top]; });
          face('PASTATAI', c[0], c[1], c[2]);
        }
      }
    }
    g(0, 'ENDSEC'); g(0, 'EOF');
    let s = ''; for (let i = 0; i < o.length; i += 2) s += String(o[i]).padStart(3) + '\r\n' + o[i + 1] + '\r\n';
    return s;
  }

  window.modelExport = { ifc, dxf };
})();
