// Reljefo 3D eksportas iš aukščių plytelių (Terrarium).
// Grąžina OBJ tinklelį (Blender, žaidimų varikliai) ir 16 bitų aukščių žemėlapį (.r16, Unity/Unreal).
(function () {
  const tileCache = new Map(), pmCache = new Map();

  function lonLatToTile(lon, lat, z) {
    const n = 2 ** z, r = lat * Math.PI / 180;
    return [(lon + 180) / 360 * n, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n];
  }

  async function loadTile(tpl, z, x, y) {
    const key = `${tpl}|${z}/${x}/${y}`;
    if (tileCache.has(key)) return tileCache.get(key);
    const p = (async () => {
      let blob;
      if (tpl.startsWith('pmtiles://')) {  // LiDAR reljefas (PMTiles, Terrarium)
        const u = tpl.slice(10); if (!pmCache.has(u)) pmCache.set(u, new pmtiles.PMTiles(u));
        const t = await pmCache.get(u).getZxy(z, x, y);
        if (!t?.data) throw new Error('Nepavyko gauti LiDAR aukščių plytelės ' + key);
        blob = new Blob([t.data]);
      } else {
        const url = tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y);
        const res = await fetch(url);
        if (!res.ok) throw new Error('Nepavyko gauti aukščių plytelės ' + key);
        blob = await res.blob();
      }
      const bmp = await createImageBitmap(blob);
      const cv = document.createElement('canvas');
      cv.width = bmp.width; cv.height = bmp.height;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bmp, 0, 0);
      return ctx.getImageData(0, 0, cv.width, cv.height);
    })();
    tileCache.set(key, p);
    return p;
  }

  function heightAt(img, px, py) {
    const i = (Math.min(img.height - 1, py) * img.width + Math.min(img.width - 1, px)) * 4;
    const d = img.data;
    return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768;
  }

  // poly – GeoJSON Polygon/MultiPolygon Feature. maxSide – didžiausias taškų skaičius viena kryptimi.
  window.exportTerrain = async function (poly, { tiles, maxSide = 300, onProgress } = {}) {
    // LiDAR aprėptyje – tikslus reljefas (0,5 m DTM, plytelės iki 16 mastelio), tankesnis tinklelis
    const lid = window.ltLidarDem?.(poly);
    const tpl = lid ? 'pmtiles://' + lid : tiles[0];
    const [w, s, e, n] = turf.bbox(poly);
    const [E0, N0] = toLKS94(w, s), [E1, N1] = toLKS94(e, n);
    const widthM = Math.abs(E1 - E0), heightM = Math.abs(N1 - N0);
    const step = Math.max(lid ? 1 : 5, Math.max(widthM, heightM) / maxSide); // metrai tarp taškų (ne tankiau nei 5 m; LiDAR – 1 m)
    // zoom, kurio pikselis ≈ žingsnis (bet ne daugiau 14)
    const mPerPx0 = 156543.03 * Math.cos((s + n) / 2 * Math.PI / 180);
    const z = Math.max(lid ? 12 : 8, Math.min(lid ? 16 : 14, Math.round(Math.log2(mPerPx0 / step))));
    const cols = Math.max(2, Math.round(widthM / step) + 1), rows = Math.max(2, Math.round(heightM / step) + 1);

    const heights = new Float32Array(cols * rows);
    const inside = new Uint8Array(cols * rows);
    const lon = c => w + (e - w) * c / (cols - 1), lat = r => n - (n - s) * r / (rows - 1);
    let done = 0, total = rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lo = lon(c), la = lat(r);
        const [tx, ty] = lonLatToTile(lo, la, z);
        const img = await loadTile(tpl, z, Math.floor(tx), Math.floor(ty));
        const px = Math.floor((tx % 1) * img.width), py = Math.floor((ty % 1) * img.height);
        heights[r * cols + c] = heightAt(img, px, py);
        inside[r * cols + c] = turf.booleanPointInPolygon([lo, la], poly) ? 1 : 0;
      }
      if (onProgress && r % 10 === 0) onProgress(++done * 10 / total);
    }

    // OBJ: Y aukštyn, metrai, nulis – poligono kampas pietvakariuose (LKS94).
    const idx = new Int32Array(cols * rows).fill(-1);
    const out = ['# Lietuvos žemėlapis – reljefo eksportas', `# LKS94 pradžia E=${E0.toFixed(1)} N=${N0.toFixed(1)}, žingsnis ${step.toFixed(1)} m, zoom ${z}`, 'o reljefas'];
    let k = 1, minH = Infinity, maxH = -Infinity;
    const pos = [], tri = []; // IFC / DXF: x = E−E0, y = N−N0, z = aukštis (Z aukštyn)
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (!inside[i]) continue;
      const [E, N] = toLKS94(lon(c), lat(r));
      const h = heights[i];
      minH = Math.min(minH, h); maxH = Math.max(maxH, h);
      out.push(`v ${(E - E0).toFixed(2)} ${h.toFixed(2)} ${(-(N - N0)).toFixed(2)}`);
      pos.push(E - E0, N - N0, h);
      idx[i] = k++;
    }
    let faces = 0;
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = idx[r * cols + c], b = idx[r * cols + c + 1], d = idx[(r + 1) * cols + c], f = idx[(r + 1) * cols + c + 1];
      if (a > 0 && d > 0 && b > 0) { out.push(`f ${a} ${d} ${b}`); tri.push(a - 1, d - 1, b - 1); faces++; }
      if (b > 0 && d > 0 && f > 0) { out.push(`f ${b} ${d} ${f}`); tri.push(b - 1, d - 1, f - 1); faces++; }
    }

    // .r16 – visas stačiakampis, 0..65535 = minH..maxH
    let rmin = Infinity, rmax = -Infinity;
    for (const h of heights) { rmin = Math.min(rmin, h); rmax = Math.max(rmax, h); }
    const raw = new Uint16Array(cols * rows);
    for (let i = 0; i < raw.length; i++) raw[i] = Math.round((heights[i] - rmin) / Math.max(0.01, rmax - rmin) * 65535);

    // žemės aukštis bet kuriame taške (bilinijinė interpoliacija tinklelyje) – pastatams statyti ant reljefo
    const ground = (lo, la) => {
      const fc = Math.max(0, Math.min(cols - 1, (lo - w) / (e - w) * (cols - 1))), fr = Math.max(0, Math.min(rows - 1, (n - la) / (n - s) * (rows - 1)));
      const c0 = Math.floor(fc), r0 = Math.floor(fr), c1 = Math.min(cols - 1, c0 + 1), r1 = Math.min(rows - 1, r0 + 1), tc = fc - c0, tr = fr - r0;
      const H = (r, c) => heights[r * cols + c];
      return (H(r0, c0) * (1 - tc) + H(r0, c1) * tc) * (1 - tr) + (H(r1, c0) * (1 - tc) + H(r1, c1) * tc) * tr;
    };
    const toLocal = (lo, la) => { const [E, N] = toLKS94(lo, la); return [E - E0, -(N - N0)]; };
    return {
      ground, toLocal, vCount: k - 1,
      mesh: { E0, N0, pos, tri, bbox: [w, s, e, n] },
      obj: out.join('\n'), r16: raw.buffer,
      info: { cols, rows, step, zoom: z, faces, minH, maxH, rawMin: rmin, rawMax: rmax, widthM, heightM, lidar: !!lid }
    };
  };
})();
