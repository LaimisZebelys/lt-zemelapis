// 3D pastatai: GRPK kontūrai (SSVA, CC BY 4.0) su DBSM R2025 aukščiais (JRC), PMTiles pagal apskritis
// (data/pastatai/{apskritis}.pmtiles, sluoksnis „b“). Atributai: h – aukštis m, s – aukščio šaltinis, u – paskirtis,
// a – plotas m², e – statybos laikotarpis (jei žinomas). Spalvos – ColorScale (tas pats redaktorius kaip statistikoje).
// Eksportui: plytelės skaitomos tiesiai iš PMTiles ir iškoduojamos (MVT), pastatai išspaudžiami ant reljefo į OBJ.
(function () {
  // ---------- minimalus MVT (Mapbox Vector Tile) iškodavimas ----------
  function reader(buf) {
    const b = new Uint8Array(buf); let p = 0;
    const varint = () => { let r = 0, s = 0, x; do { x = b[p++]; r += (x & 0x7f) * 2 ** s; s += 7; } while (x & 0x80); return r; };
    const skip = t => { if (t === 0) varint(); else if (t === 1) p += 8; else if (t === 2) p += varint(); else if (t === 5) p += 4; };
    const bytes = () => { const n = varint(), s = p; p += n; return b.subarray(s, s + n); };
    return { b, get p() { return p; }, set p(v) { p = v; }, varint, skip, bytes };
  }
  const dec = new TextDecoder();
  function readValue(u8) {
    const r = reader(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)), dv = new DataView(r.b.buffer);
    let v = null;
    while (r.p < r.b.length) {
      const tag = r.varint(), f = tag >> 3, t = tag & 7;
      if (f === 1) v = dec.decode(r.bytes());
      else if (f === 2) { v = dv.getFloat32(r.p, true); r.p += 4; }
      else if (f === 3) { v = dv.getFloat64(r.p, true); r.p += 8; }
      else if (f === 4 || f === 5) v = r.varint();
      else if (f === 6) { const z = r.varint(); v = z % 2 ? -(z + 1) / 2 : z / 2; }
      else if (f === 7) v = !!r.varint();
      else r.skip(t);
    }
    return v;
  }
  const packed = u8 => { const r = reader(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)), out = []; while (r.p < r.b.length) out.push(r.varint()); return out; };
  // grąžina [{id, props, rings: [[[x,y],...],...]}] sluoksnio „name“ objektus plytelės koordinatėmis
  function decodeTile(buf, name) {
    const r = reader(buf), out = [];
    while (r.p < r.b.length) {
      const tag = r.varint();
      if (tag >> 3 !== 3) { r.skip(tag & 7); continue; }
      const L = reader(r.bytes().slice().buffer);
      let lname = '', extent = 4096; const keys = [], vals = [], feats = [];
      while (L.p < L.b.length) {
        const t = L.varint(), f = t >> 3;
        if (f === 1) lname = dec.decode(L.bytes());
        else if (f === 2) feats.push(L.bytes());
        else if (f === 3) keys.push(dec.decode(L.bytes()));
        else if (f === 4) vals.push(readValue(L.bytes()));
        else if (f === 5) extent = L.varint();
        else L.skip(t & 7);
      }
      if (lname !== name) continue;
      for (const fb of feats) {
        const F = reader(fb.slice().buffer); let id = null, tags = [], geom = [], type = 0;
        while (F.p < F.b.length) {
          const t = F.varint(), f = t >> 3;
          if (f === 1) id = F.varint(); else if (f === 2) tags = packed(F.bytes()); else if (f === 3) type = F.varint(); else if (f === 4) geom = packed(F.bytes()); else F.skip(t & 7);
        }
        if (type !== 3) continue;
        const props = {}; for (let i = 0; i < tags.length; i += 2) props[keys[tags[i]]] = vals[tags[i + 1]];
        const rings = []; let x = 0, y = 0, ring = null;
        for (let i = 0; i < geom.length;) {
          const c = geom[i++], cmd = c & 7, n = c >> 3;
          if (cmd === 7) { if (ring) { ring.push(ring[0]); rings.push(ring); ring = null; } continue; }
          for (let k = 0; k < n; k++) {
            const dx = geom[i++], dy = geom[i++];
            x += dx % 2 ? -(dx + 1) / 2 : dx / 2; y += dy % 2 ? -(dy + 1) / 2 : dy / 2;
            if (cmd === 1) { if (ring) rings.push(ring); ring = [[x, y]]; } else ring.push([x, y]);
          }
        }
        out.push({ id, props, rings, extent });
      }
    }
    return out;
  }
  // žiedus (plytelės koordinatėmis) → MultiPolygon lon/lat; išorinis žiedas – teigiamas plotas (MVT taisyklė)
  function toLonLat(f, z, tx, ty) {
    const n = 2 ** z, ll = ([x, y]) => {
      const X = (tx + x / f.extent) / n, Y = (ty + y / f.extent) / n;
      return [X * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) * 180 / Math.PI];
    };
    const area = r => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s; };
    const polys = [];
    for (const r of f.rings) { if (r.length < 4) continue; if (area(r) > 0 || !polys.length) polys.push([r.map(ll)]); else polys[polys.length - 1].push(r.map(ll)); }
    return polys;
  }

  window.ltMvt = { decodeTile, toLonLat };  // naudoja ir kiti moduliai (triukšmas)
  const SRC = { 1: 'DBSM R2025 (išmatuotas / įvertintas)', 2: 'OSM aukštis ar aukštų skaičius', 3: 'Apytikslis įvertis pagal paskirtį ir plotą' };

  window.Buildings = function ({ map, base, baseLocal, legendBox, esc, fmt, showCard, pointRows, before }) {
    let meta = null, on = false, ctx = null, sc = null;
    const ids = () => (meta?.regions || []).map(r => 'bld-' + r.id);
    const files = new Map(); // apskritis → pmtiles.PMTiles
    const store = ColorScale.store;

    // keli kvietėjai vienu metu (ataskaitos skyriai) – įkeliama vieną kartą
    let ensuring = null;
    function ensure() { if (meta) return Promise.resolve(true); return ensuring ||= ensure0().finally(() => { ensuring = null; }); }
    async function ensure0() {
      if (meta) return true;
      const get = b => fetch(b + 'meta.json').then(r => { if (!r.ok) throw 0; return r.json(); });
      try {
        try { meta = await get(base); } catch (e) { if (!baseLocal) throw e; console.warn('R2 nepasiekiamas – pastatai iš GitHub'); base = baseLocal; meta = await get(base); }
      } catch { legendBox.hidden = false; legendBox.innerHTML = '<b>3D pastatai</b><p class="note">Pastatų duomenų nerasta (data/pastatai/).</p>'; return false; }
      const vals = Float64Array.from(meta.sample).sort();
      const defaults = () => ColorScale.defaults(Array.from(vals), 'seq', { pal: 'sunset', opacity: 0.92 });
      ctx = { vals: Array.from(vals), defaults, key: 'bld', settings: { ...defaults(), ...(store.get('bld') || {}) } };
      for (const r of meta.regions) {
        const url = new URL(base + r.file, document.baseURI).href;
        files.set(r.id, new pmtiles.PMTiles(url));
        map.addSource('bld-' + r.id, { type: 'vector', url: 'pmtiles://' + url, attribution: 'Pastatai: GRPK (SSVA, CC BY 4.0); aukščiai: DBSM R2025 (JRC)' });
        map.addLayer({ id: 'bld-' + r.id, type: 'fill-extrusion', source: 'bld-' + r.id, 'source-layer': 'b', minzoom: 13, layout: { visibility: 'none' },
          paint: { 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, ['get', 'h']], 'fill-extrusion-base': 0, 'fill-extrusion-vertical-gradient': true } }, before());
      }
      paint();
      return true;
    }
    // ColorScale → MapLibre išraiška (be atributų perrašymo: spalva skaičiuojama GPU pagal „h“)
    function colorExpr() {
      sc = ColorScale.build(ctx.vals, ctx.settings, 'seq');
      if (sc.mode === 'class') {
        const e = ['step', ['get', 'h'], sc.classes[0].color];
        sc.classes.slice(1).forEach(q => e.push(q.a, q.color));
        return e;
      }
      const e = ['interpolate', ['linear'], ['get', 'h']]; let last = -Infinity;
      for (let i = 0; i <= 24; i++) { const v = sc.inv(i / 24); if (!(v > last)) continue; e.push(v, sc.colorOf(v)); last = v; }
      if (e.length < 7) e.push(last + 1, sc.colorOf(last + 1));
      return e;
    }
    function paint() {
      if (!ctx) return;
      const ce = colorExpr(), op = ctx.settings.opacity;
      for (const id of ids()) { map.setPaintProperty(id, 'fill-extrusion-color', ce); map.setPaintProperty(id, 'fill-extrusion-opacity', op); }
      renderLegend();
    }
    function target() {
      return { key: 'bld', title: '3D pastatai – aukštis, m', kind: 'seq', minVal: ctx.vals[0], settings: ctx.settings, defaults: ctx.defaults,
        fmt: v => fmt(v, 1), autoLo: () => ctx.vals[0], autoHi: () => ctx.vals[ctx.vals.length - 1], currentBreaks: () => sc?.breaks || [],
        onChange: s => { ctx.settings = s; paint(); } };
    }
    function renderLegend() {
      legendBox.hidden = !on; if (!on) return;
      const z = map.getZoom();
      legendBox.innerHTML = `<div class="leg-head"><b>3D pastatai · aukštis</b><button type="button" class="cs-btn bld-scale" aria-label="Spalvų skalės nustatymai">Spalvos</button></div>
        <div class="cs bld-cs"></div>
        ${z < 13 ? '<p class="note">Priartink – pastatai matomi nuo ~13 mastelio.</p>' : ''}
        <p class="src">${fmt(meta.count)} pastatų. Kontūrai: GRPK (${esc(meta.grpk || '')}), aukščiai: DBSM R2025 – palydovinis įvertis, paklaida ~1–3 m. Ne geodezinė nuotrauka.</p>`;
      ColorScale.legend(legendBox.querySelector('.bld-cs'), sc, { fmt: v => fmt(v, 0), unit: 'm',
        onBreaks: br => { ctx.settings = { ...ctx.settings, method: 'custom', breaks: br, n: br.length + 1 }; store.set('bld', ctx.settings); paint(); ColorScale.retarget(target()); } });
      legendBox.querySelector('.bld-scale').onclick = () => ColorScale.isOpen() ? ColorScale.close() : ColorScale.open(target());
    }
    let lastZ13 = null;
    map.on('zoomend', () => { if (!on) return; const z13 = map.getZoom() >= 13; if (z13 !== lastZ13) { lastZ13 = z13; renderLegend(); } });

    async function setOn(v) {
      on = v;
      if (v && !(await ensure())) { on = false; return false; }
      for (const id of ids()) map.getLayer(id) && map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none');
      if (v) { lastZ13 = map.getZoom() >= 13; renderLegend(); if (map.getZoom() >= 13 && map.getPitch() < 20) map.easeTo({ pitch: 55, duration: 800 }); }
      else { legendBox.hidden = true; ColorScale.close(); }
      return true;
    }

    function click(e) {
      if (!on) return false;
      const f = map.queryRenderedFeatures(e.point, { layers: ids().filter(id => map.getLayer(id)) })[0];
      if (!f) return false;
      const p = f.properties, use = meta.uses?.[p.u];
      showCard(`<p class="eyebrow">Pastatas</p><h3>${esc(use || 'Pastatas')}</h3>
        <div class="kv"><span>Aukštis</span><b>${fmt(p.h, 1)} m${p.s === 3 ? ' <small>(apytiksliai)</small>' : ''}</b></div>
        ${p.a ? `<div class="kv"><span>Užstatytas plotas</span><b>${fmt(p.a)} m²</b></div>` : ''}
        ${p.e ? `<div class="kv"><span>Statybos laikotarpis</span><b>${esc(p.e)}</b></div>` : ''}
        <div class="kv"><span>Aukščio šaltinis</span><b>${esc(SRC[p.s] || '—')}</b></div>
        <details class="more"><summary>Daugiau informacijos</summary>${pointRows(e.lngLat)}</details>
        <p class="src">Kontūras – GRPK (SSVA, CC BY 4.0). ${p.s === 2 ? 'Aukštis – OpenStreetMap žymos.' : p.s === 1 ? 'Aukštis – DBSM R2025 (JRC), apskaičiuotas iš palydovinių duomenų, ne išmatuotas vietoje.' : 'Aukštis nežinomas – parodytas apytikslis įvertis pagal paskirtį ir plotą.'}</p>`);
      return true;
    }

    // ---------- eksportui: pastatai poligone (lon/lat MultiPolygon + aukštis) ----------
    async function within(poly, { maxKm2 = 40, maxCount = 60000 } = {}) {
      if (!(await ensure())) return { list: [], note: 'pastatų duomenų nėra' };
      const [w, s, e, n] = turf.bbox(poly), z = 15;
      const km2 = turf.area(turf.bboxPolygon([w, s, e, n])) / 1e6;
      if (km2 > maxKm2) return { list: [], note: `pastatai neįtraukti – plotas per didelis (${Math.round(km2)} km², daugiausia ${maxKm2} km²)` };
      const t = (lo, la) => { const r = la * Math.PI / 180, N = 2 ** z; return [Math.floor((lo + 180) / 360 * N), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * N)]; };
      const [x0, y0] = t(w, n), [x1, y1] = t(e, s);
      const pieces = new Map();
      // LiDAR aprėptyje – išmatuoti aukščiai (vidutinis stogo aukštis) vietoje DBSM įverčių
      const lid = window.ltLidarBld?.(poly);
      const regs = lid ? [{ id: 'lidar', lidar: true }] : meta.regions;
      if (lid && !files.has('lidar')) files.set('lidar', new pmtiles.PMTiles(lid));
      for (const r of regs) {
        if (!r.lidar) { const [rw, rs, re, rn] = r.bbox; if (re < w || rw > e || rn < s || rs > n) continue; }
        const pm = files.get(r.id);
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
          const tile = await pm.getZxy(z, x, y); if (!tile?.data) continue;
          for (const f of decodeTile(tile.data, 'b')) {
            const mp = toLonLat(f, z, x, y); if (!mp.length) continue;
            const k = r.id + ':' + (f.id ?? f.props.id); if (!pieces.has(k)) pieces.set(k, { props: f.props, parts: [] });
            pieces.get(k).parts.push(mp);
          }
        }
      }
      const list = [];
      for (const { props, parts } of pieces.values()) {
        let g = { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: parts.flat() } };
        if (parts.length > 1) { try { g = turf.union(turf.featureCollection(parts.flat().map(c => turf.polygon(c)))) || g; } catch {} }
        const c = turf.centroid(g).geometry.coordinates;
        if (!turf.booleanPointInPolygon(c, poly)) continue;
        list.push({ geom: g.geometry, h: props.hm ?? props.h, c, p: props });
        if (list.length >= maxCount) break;
      }
      return { list, lidar: !!lid, note: list.length >= maxCount ? `įtraukta tik ${maxCount} pastatų` : lid ? 'pastatų aukščiai – LiDAR matavimas' : '' };
    }

    return { setOn, isOn: () => on, click, within, layerIds: ids, useName: u => meta?.uses?.[u], srcName: s => SRC[s] };
  };

  // OBJ pastatų dalis: ground(lon,lat) → žemės aukštis, toLocal(lon,lat) → [x, z] metrais, vOffset – reljefo viršūnių skaičius
  window.buildingsOBJ = function (list, { ground, toLocal, vOffset = 0, detail = false, E0 = 0, N0 = 0 }) {
    const out = ['o pastatai']; let v = vOffset;
    if (detail) {  // sienos iki stogo ir šlaitiniai stogai; perdangos – atskiras objektas
      const V = q => `v ${(q[0] - E0).toFixed(2)} ${q[2].toFixed(2)} ${(-(q[1] - N0)).toFixed(2)}`, roofs = ['o stogai'], floors = ['o perdangos'];
      const ms = list.map(b => modelExport.bldModel(b, ground)).filter(Boolean);
      // viršūnės numeruojamos failo eilės tvarka – todėl kiekvienas objektas (sienos, stogai, perdangos) rašomas ištisai
      for (const m of ms) for (const w of m.walls) { out.push(...w.map(V), `f ${v + 1} ${v + 2} ${v + 3}`, `f ${v + 1} ${v + 3} ${v + 4}`); v += 4; }
      for (const m of ms) for (const t of m.roof) { roofs.push(...t.map(V), `f ${v + 1} ${v + 3} ${v + 2}`); v += 3; }
      for (const m of ms) for (const rs of m.rings) for (const fz of m.floors.slice(1)) {
        let tr; try { tr = turf.tesselate(turf.polygon(rs.map(r => [...r, r[0]]))).features; } catch { tr = []; }
        for (const t of tr) { floors.push(...t.geometry.coordinates[0].slice(0, 3).map(([E, N]) => V([E, N, fz])), `f ${v + 1} ${v + 3} ${v + 2}`); v += 3; }
      }
      return { text: [...out, ...roofs, ...(floors.length > 1 ? floors : [])].join('\n'), vCount: v - vOffset };
    }
    for (const b of list) {
      const g0 = ground(b.c[0], b.c[1]); if (!Number.isFinite(g0)) continue;
      const polys = b.geom.type === 'Polygon' ? [b.geom.coordinates] : b.geom.coordinates;
      let minG = g0; for (const p of polys) for (const [lo, la] of p[0]) { const g = ground(lo, la); if (Number.isFinite(g)) minG = Math.min(minG, g); }
      const bot = minG - 0.3, top = g0 + Math.max(2, b.h || 0);
      for (const rings of polys) {
        // sienos
        for (const ring of rings) for (let i = 0; i < ring.length - 1; i++) {
          const [ax, az] = toLocal(...ring[i]), [bx, bz] = toLocal(...ring[i + 1]);
          out.push(`v ${ax.toFixed(2)} ${bot.toFixed(2)} ${az.toFixed(2)}`, `v ${bx.toFixed(2)} ${bot.toFixed(2)} ${bz.toFixed(2)}`,
                   `v ${bx.toFixed(2)} ${top.toFixed(2)} ${bz.toFixed(2)}`, `v ${ax.toFixed(2)} ${top.toFixed(2)} ${az.toFixed(2)}`);
          out.push(`f ${v + 1} ${v + 2} ${v + 3}`, `f ${v + 1} ${v + 3} ${v + 4}`); v += 4;
        }
        // stogas (plokščias)
        let tris; try { tris = turf.tesselate(turf.polygon(rings)).features; } catch { tris = []; }
        for (const t of tris) {
          const c = t.geometry.coordinates[0].slice(0, 3).map(p => toLocal(...p));
          c.forEach(([x, z]) => out.push(`v ${x.toFixed(2)} ${top.toFixed(2)} ${z.toFixed(2)}`));
          out.push(`f ${v + 1} ${v + 3} ${v + 2}`); v += 3;
        }
      }
    }
    return { text: out.join('\n'), vCount: v - vOffset };
  };
})();
