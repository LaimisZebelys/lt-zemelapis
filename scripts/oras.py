#!/usr/bin/env python3
"""AAA miestų / visos Lietuvos oro taršos sklaidos žemėlapiai → data/oras/<sluoksnis>.pmtiles.

Šaltinis: Aplinkos apsaugos agentūra, „Miestų oro taršos sklaida“ (ArcGIS Online, tiled image services,
LERC2D, LKS94, 44,18 m gardelė, visa Lietuva). Reikšmės koduojamos kaip Terrarium „aukštis“
(v = (R*256 + G + B/256) - 32768) ×100 tikslumu – naršyklė spalvina „color-relief“ sluoksniu ir skaito reikšmes.
Naudojimas: python3 scripts/oras.py [sluoksnis ...]
"""
import io, json, math, os, sys, urllib.request, concurrent.futures as cf
import numpy as np, lerc, rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling, transform_bounds
from PIL import Image

B = 'https://tiledimageservices-eu1.arcgis.com/1cGVU2oTHcyk0zN5/arcgis/rest/services/'
# raktas: (paslauga, pavadinimas, vienetai)
LAYERS = {
  'no2-2024': ('2024_no2_avr', 'NO2 metinis vidurkis 2024', 'µg/m³'),
  'kd10-2024': ('2024_pm10_avr', 'KD10 metinis vidurkis 2024', 'µg/m³'),
  'kd25-2024': ('2024_pm25_avr', 'KD2,5 metinis vidurkis 2024', 'µg/m³'),
  'kd10p-2024': ('2024_pm10proc', 'KD10 paros 90,41 procentilis 2024', 'µg/m³'),
  'no2max-2024': ('2024_no2_max', 'NO2 1 val. maksimumas 2024', 'µg/m³'),
  'so2-2024': ('2024_so2_avr', 'SO2 metinis vidurkis 2024', 'µg/m³'),
  'co8-2024': ('2024_co_8hmax', 'CO 8 val. maksimumas 2024', 'mg/m³'),
  'no2-2023': ('2023_NO2_avr', 'NO2 metinis vidurkis 2023', 'µg/m³'),
  'kd10-2023': ('2023_PM10_avr', 'KD10 metinis vidurkis 2023', 'µg/m³'),
  'kd25-2023': ('2023_PM25_avr', 'KD2,5 metinis vidurkis 2023', 'µg/m³'),
  'no2-2022': ('2022_No2_avr_MarijampolePlius', 'NO2 metinis vidurkis 2022', 'µg/m³'),
  'kd10-2022': ('2022_pm10_avr_MarijampolePlius', 'KD10 metinis vidurkis 2022', 'µg/m³'),
  'kd25-2022': ('2022_PM25_avr_MarijampolePlius', 'KD2,5 metinis vidurkis 2022', 'µg/m³'),
}
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
outdir = os.path.join(root, 'data', 'oras'); os.makedirs(outdir, exist_ok=True)
work = '/home/claude/oras'; os.makedirs(work, exist_ok=True)

def get(u, tries=4):
    for k in range(tries):
        try:
            with urllib.request.urlopen(u, timeout=60) as r: return r.read()
        except Exception as e:
            if getattr(e, 'code', 0) == 404: return None
            if k == tries - 1: raise
def mosaic(svc):
    info = json.loads(get(B + svc + '/ImageServer?f=json'))
    ti = info['tileInfo']; ox, oy = ti['origin']['x'], ti['origin']['y']
    lod = min(ti['lods'], key=lambda l: abs(l['resolution'] - info['pixelSizeX'])); res = lod['resolution']; T = ti['rows']
    e = info['extent']; c0, c1 = int((e['xmin'] - ox) // (res * T)), int((e['xmax'] - ox) // (res * T))
    r0, r1 = int((oy - e['ymax']) // (res * T)), int((oy - e['ymin']) // (res * T))
    W, H = (c1 - c0 + 1) * T, (r1 - r0 + 1) * T
    arr = np.full((H, W), np.nan, np.float32)
    def one(rc):
        r, c = rc; b = get(f"{B}{svc}/ImageServer/tile/{lod['level']}/{r}/{c}")
        if not b: return
        res_ = lerc.decode(b); data, mask = res_[1], res_[2]
        data = np.asarray(data, np.float32)
        if data.ndim == 3: data = data[:, :, 0]
        if mask is not None and np.asarray(mask).size:
            m = np.asarray(mask);  m = m[:, :, 0] if m.ndim == 3 else m
            data = np.where(m > 0, data, np.nan)
        arr[(r - r0) * T:(r - r0 + 1) * T, (c - c0) * T:(c - c0 + 1) * T] = data[:T, :T]
    with cf.ThreadPoolExecutor(8) as ex: list(ex.map(one, [(r, c) for r in range(r0, r1 + 1) for c in range(c0, c1 + 1)]))
    tr = from_origin(ox + c0 * T * res, oy - r0 * T * res, res, res)
    return arr, tr, info

def terrarium(v):
    v = np.where(np.isfinite(v), v, -32768 + 0.0)   # nėra duomenų → 0,0,0
    x = np.clip(v + 32768, 0, 65535.996)
    R = np.floor(x / 256); G = np.floor(x - R * 256); Bb = np.floor((x - np.floor(x)) * 256)
    return np.dstack([R, G, Bb]).astype(np.uint8)

def build(key):
    svc, title, unit = LAYERS[key]
    arr, tr, info = mosaic(svc)
    scale = 100.0 if 'co' in key or 'voc' in key else 10.0   # CO mg/m³ – 0,01 tikslumu, kiti – 0,1
    src = os.path.join(work, key + '.tif')
    with rasterio.open(src, 'w', driver='GTiff', width=arr.shape[1], height=arr.shape[0], count=1, dtype='float32', crs='EPSG:3346', transform=tr, nodata=np.nan, compress='deflate') as d: d.write(arr, 1)
    # plytelės Web Mercator z6–z11 (z11 ≈ 44 m Lietuvoje)
    import pmtiles.writer as W, pmtiles.tile as PT
    out = os.path.join(outdir, key + '.pmtiles')
    with rasterio.open(src) as s:
        w, so, e, n = transform_bounds(s.crs, 'EPSG:4326', *s.bounds)
        with open(out, 'wb') as f:
            wr = W.Writer(f); n_t = 0
            for z in range(6, 12):
                N = 2 ** z
                tx = lambda lo: int((lo + 180) / 360 * N)
                ty = lambda la: int((1 - math.log(math.tan(math.radians(la)) + 1 / math.cos(math.radians(la))) / math.pi) / 2 * N)
                for x in range(tx(w), tx(e) + 1):
                    for y in range(ty(n), ty(so) + 1):
                        size = 256; ext = 20037508.342789244 * 2 / N
                        X0 = -20037508.342789244 + x * ext; Y0 = 20037508.342789244 - y * ext
                        dst = np.full((size, size), np.nan, np.float32)
                        reproject(rasterio.band(s, 1), dst, dst_transform=from_origin(X0, Y0, ext / size, ext / size), dst_crs='EPSG:3857',
                                  resampling=Resampling.bilinear if z >= 10 else Resampling.average, src_nodata=np.nan, dst_nodata=np.nan)
                        if not np.isfinite(dst).any(): continue
                        q = np.round(dst * scale) / scale
                        buf = io.BytesIO(); Image.fromarray(terrarium(np.where(np.isfinite(dst), q * scale, np.nan))).save(buf, 'WEBP', lossless=True)
                        wr.write_tile(PT.zxy_to_tileid(z, x, y), buf.getvalue()); n_t += 1
            hdr = {'tile_type': PT.TileType.WEBP, 'tile_compression': PT.Compression.NONE, 'min_zoom': 6, 'max_zoom': 11,
                   'min_lon_e7': int(w * 1e7), 'min_lat_e7': int(so * 1e7), 'max_lon_e7': int(e * 1e7), 'max_lat_e7': int(n * 1e7), 'center_zoom': 8,
                   'center_lon_e7': int((w + e) / 2 * 1e7), 'center_lat_e7': int((so + n) / 2 * 1e7)}
            wr.finalize(hdr, {'name': title, 'unit': unit, 'scale': scale, 'attribution': 'Oro taršos sklaida: Aplinkos apsaugos agentūra'})
    v = arr[np.isfinite(arr)]
    print(key, 'plytelių', n_t, 'MB', round(os.path.getsize(out) / 1e6, 1), 'reikšmės', round(float(v.min()), 2), round(float(np.percentile(v, 50)), 2), round(float(v.max()), 2), flush=True)
    return {'key': key, 'title': title, 'unit': unit, 'scale': scale, 'min': float(v.min()), 'max': float(v.max())}

if __name__ == '__main__':
    keys = sys.argv[1:] or list(LAYERS)
    meta_p = os.path.join(outdir, 'sluoksniai.json')
    meta = json.load(open(meta_p)) if os.path.exists(meta_p) else {}
    for k in keys: meta[k] = build(k)
    json.dump(meta, open(meta_p, 'w'), ensure_ascii=False, indent=1)
