#!/usr/bin/env python3
"""Kadastro vietovės iš sklypų kadastro numerių (pirmi 4 skaitmenys = vietovės kodas).
Sklypai (z12 apžvalgos plytelės data/sklypai/sklypai-[0-9].pmtiles) rastrinami ~30 m tinkleliu, tarpai (keliai, vandenys,
valstybinė žemė be sklypų) priskiriami artimiausiai vietovei, rezultatas paverčiamas poligonais ir apkerpamas valstybės siena.
Išvestis: data/tem/kadastro-vietoves.json.gz (GeoJSON: kodas, savivaldybė, sklypų sk., plotas)."""
import glob, gzip, json, math, collections, sys
import numpy as np, cv2
from pmtiles.reader import Reader, MmapSource, all_tiles
import mapbox_vector_tile as mvt
from scipy import ndimage
import rasterio.features, rasterio.transform
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
import shapely
Z, PX = 14, 48
files = sorted(glob.glob('data/sklypai/sklypai-[0-9].pmtiles'))
tiles = []
for fn in files:
    with open(fn, 'rb') as f:
        r = Reader(MmapSource(f))
        for (z, x, y), d in all_tiles(r.get_bytes):
            if z == Z: tiles.append((x, y, d))
xs = [t[0] for t in tiles]; ys = [t[1] for t in tiles]
x0, y0, x1, y1 = min(xs), min(ys), max(xs) + 1, max(ys) + 1
W, H = (x1 - x0) * PX, (y1 - y0) * PX
print('plytelių', len(tiles), 'rastras', W, H)
lab = np.zeros((H, W), np.uint16)
seen = set(); codes = {}; info = collections.defaultdict(lambda: [0, 0.0, collections.Counter()])
for x, y, d in tiles:
    try: d = gzip.decompress(d)
    except Exception: pass
    t = mvt.decode(d, default_options={'y_coord_down': True})
    L = t.get('parcels')
    if not L: continue
    ext = L.get('extent', 4096); s = PX / ext
    ox, oy = (x - x0) * PX, (y - y0) * PX
    for ft in L['features']:
        p = ft['properties']; cn = str(p.get('cadastral_number') or '')
        if len(cn) < 4 or not cn[:4].isdigit(): continue
        c = cn[:4]
        if c not in codes: codes[c] = len(codes) + 1
        k = codes[c]
        g = ft['geometry']; polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']] if g['type'] == 'Polygon' else []
        for poly in polys:
            for ring_i, ring in enumerate(poly[:1]):
                pts = np.array([[ox + a * s, oy + b * s] for a, b in ring], np.float32)
                cv2.fillPoly(lab, [np.round(pts * 4).astype(np.int32)], int(k), lineType=cv2.LINE_8, shift=2)
        u = p.get('unique_number')
        if u in seen: continue
        seen.add(u)
        i = info[c]; i[0] += 1
        try: i[1] += float(str(p.get('area_ha') or 0).replace(',', '.'))
        except ValueError: pass
        i[2][p.get('municipality_code')] += 1
print('vietovių', len(codes), 'užpildyta', round((lab > 0).mean(), 3))
# tarpai -> artimiausia vietovė (tik iki ~3 km nuo sklypų; toliau – už LT ribų ar jūra, nukerpama siena)
idx = ndimage.distance_transform_edt(lab == 0, return_distances=False, return_indices=True)
full = lab[idx[0], idx[1]]; del idx
full = ndimage.median_filter(full, size=5)  # nuvalomi pavieniai taškai
def px2ll(px, py):
    n = 2 ** Z; X = x0 + px / PX; Y = y0 + py / PX
    lon = X / n * 360 - 180; lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * Y / n)))); return lon, lat
inv = {v: k for k, v in codes.items()}
border = unary_union([shape(f['geometry']).buffer(0) for f in json.load(open('data/savivaldybes.json'))['features']])
SAV = {int(k): v['name'] for k, v in json.load(open('/tmp/sav.json')).items()}
feats = []
for geom, val in rasterio.features.shapes(full, mask=full > 0, connectivity=4, transform=rasterio.transform.Affine.identity()):
    feats.append((int(val), geom))
groups = collections.defaultdict(list)
for val, g in feats:
    gg = shapely.transform(shape(g), lambda a: np.array([px2ll(px, py) for px, py in a]))
    groups[val].append(gg)
out = []
for val, gs in groups.items():
    c = inv[val]; g = unary_union(gs).simplify(0.0003)
    if border is not None: g = g.intersection(border)
    if g.is_empty: continue
    g = shapely.set_precision(g, 1e-5)
    n, ha, mc = info[c]
    out.append({'type': 'Feature', 'properties': {'kodas': c, 'sav': SAV.get(mc.most_common(1)[0][0], ''), 'n': n, 'ha': round(ha)}, 'geometry': mapping(g)})
json.dump({'type': 'FeatureCollection', 'features': out}, gzip.open('data/tem/kadastro-vietoves.json.gz', 'wt'), separators=(',', ':'))
print('išsaugota', len(out))
