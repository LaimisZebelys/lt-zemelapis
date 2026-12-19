#!/usr/bin/env python3
"""Sklypų apžvalgos plytelės (12 ir 13 mastelis), kad sklypai matytųsi ir nutolinus.
Iš esamų 14 mastelio plytelių (data/sklypai/sklypai-*.pmtiles): kiekvienam 12 mastelio kvadratui paimamos
16 vaikinių plytelių, sklypų dalys sujungiamos pagal id, supaprastinamos ir užrašomos 13 ir 12 masteliui.
Labai maži sklypai (< ~1 px²) praleidžiami. Rezultatas – data/sklypai/sklypai-apz-*.pmtiles (< 95 MB kiekvienas) ir meta.json laukas "overview".
Naudojimas: python3 scripts/sklypai-apzvalga.py data/sklypai [riba_plyteliu_testui]
"""
import gzip, json, math, os, sys
from multiprocessing import Pool
import mapbox_vector_tile as mvt
from shapely.geometry import box, shape, mapping
from shapely.ops import unary_union
from shapely.affinity import affine_transform
from shapely.validation import make_valid
from pmtiles.reader import Reader, MmapSource, all_tiles
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression

DIR = sys.argv[1]; LIMIT_N = int(sys.argv[2]) if len(sys.argv) > 2 else 0
META = json.load(open(os.path.join(DIR, 'meta.json')))
E = 4096; BUF = 64
OE = int(os.environ.get('OE', 1024)); PX = OE / 512   # išvesties plytelės dydis; vienetų per px
KEEP = os.environ.get('KEEP', 'cadastral_number,area_ha,purpose_id').split(',')
TOLPX = float(os.environ.get('TOLPX', 0.5)); MINPX = float(os.environ.get('MINPX', 1.5))          # plytelės dydis ir buferis (vienetais)
OPT = {'y_coord_down': True}
readers = None

def open_readers():
    global readers
    readers = [Reader(MmapSource(open(os.path.join(DIR, p['file']), 'rb'))) for p in META['parts']]

def child(x, y):
    for r in readers:
        d = r.get(14, x, y)
        if d: return mvt.decode(gzip.decompress(d), default_options=OPT).get('parcels')
    return None

def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    if g.geom_type == 'MultiPolygon': return list(g.geoms)
    if hasattr(g, 'geoms'): return [p for q in g.geoms for p in polys(q)]
    return []

def clean(g):
    g = make_valid(g); ps = polys(g)
    return unary_union(ps) if ps else None

def build(xy):
    """Vienas 12 mastelio kvadratas → {(z,x,y): bytes} 13 ir 12 masteliui."""
    X, Y = xy
    if readers is None: open_readers()
    pieces = {}; props = {}
    full = box(0, 0, E, E)
    for dx in range(4):
        for dy in range(4):
            L = child(X * 4 + dx, Y * 4 + dy)
            if not L: continue
            for f in L['features']:
                fid = f.get('id')
                g = shape(f['geometry'])
                if g.geom_type not in ('Polygon', 'MultiPolygon'): continue
                g = g.intersection(full) if not full.contains(g) else g
                if g.is_empty: continue
                # vaiko koordinatės → 12 mastelio kvadrato koordinatės (0..4E)
                g = affine_transform(g, [1, 0, 0, 1, dx * E, dy * E])
                pieces.setdefault(fid, []).append(g); props[fid] = f['properties']
    if not pieces: return {}
    geoms = {}
    for fid, ps in pieces.items():
        g = ps[0] if len(ps) == 1 else unary_union([p.buffer(0.5, join_style=2) for p in ps]).buffer(-0.5, join_style=2)
        g = clean(g) if not g.is_valid else g
        if g is not None and not g.is_empty: geoms[fid] = g
    out = {}
    # 13 mastelis: 4 ketvirčiai, mastelis 1/2; 12 mastelis: visas, mastelis 1/4
    jobs = [(13, X * 2 + qx, Y * 2 + qy, 2, qx * 2 * E, qy * 2 * E) for qx in range(2) for qy in range(2)] + [(12, X, Y, 4, 0, 0)]
    for z, tx, ty, s, ox, oy in jobs:
        win = box(ox - BUF * s, oy - BUF * s, ox + E * s + BUF * s, oy + E * s + BUF * s)
        u = E * s / 512                    # 12 mastelio kvadrato vienetų viename rodomame px
        f12 = float(os.environ.get('Z12K', 2)) if z == 12 else 1   # 12 mastelyje – grubiau
        tol = TOLPX * u * f12; minarea = MINPX * u * u * f12 * f12
        feats = []
        for fid, g in geoms.items():
            if not g.intersects(win): continue
            if g.area < minarea: continue
            h = g if win.contains(g) else g.intersection(win)
            h = h.simplify(tol, preserve_topology=True)
            k = OE / (E * s); h = affine_transform(h, [k, 0, 0, k, -ox * k, -oy * k])
            ps = [p for p in polys(h) if p.area >= 0.5]
            if not ps: continue
            gg = ps[0] if len(ps) == 1 else unary_union(ps)
            feats.append({'geometry': gg, 'properties': {k2: v for k2, v in props[fid].items() if k2 in KEEP}, 'id': fid})
        if feats:
            out[(z, tx, ty)] = gzip.compress(mvt.encode([{'name': 'parcels', 'features': feats}], default_options={**OPT, 'extents': OE}), 6)
    return out

def main():
    open_readers()
    roots = set()
    for r in readers:
        for (z, x, y), _ in all_tiles(r.get_bytes): roots.add((x >> 2, y >> 2))
    roots = sorted(roots)
    if LIMIT_N: roots = roots[len(roots) // 2: len(roots) // 2 + LIMIT_N]
    print(len(roots), 'kvadratų (12 mastelis)', flush=True)
    tiles = {}
    with Pool(os.cpu_count()) as pool:
        for i, res in enumerate(pool.imap_unordered(build, roots, chunksize=4)):
            tiles.update(res)
            if i % 100 == 0: print(i, len(tiles), round(sum(map(len, tiles.values())) / 1e6, 1), 'MB', flush=True)
    for zz in (12, 13): print('z', zz, round(sum(len(d) for k, d in tiles.items() if k[0] == zz) / 1e6, 2), 'MB')
    total = sum(map(len, tiles.values()))
    print('iš viso', len(tiles), 'plytelių', round(total / 1e6, 1), 'MB')
    if LIMIT_N: return
    # dalinimas pagal x stulpelius (13 mastelio), kad kiekvienas < 95 MB
    parts = max(1, math.ceil(total / 90e6))
    col = {}
    for (z, x, y), d in tiles.items(): xx = x << (13 - z); col[xx] = col.get(xx, 0) + len(d)
    cuts = []; acc = 0
    for x in sorted(col):
        acc += col[x]
        if acc >= total / parts * (len(cuts) + 1) and len(cuts) < parts - 1: cuts.append(x)
    part_of = lambda z, x: sum((x << (13 - z)) > c for c in cuts)
    lon = lambda x, z: x / 2 ** z * 360 - 180
    lat = lambda y, z: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / 2 ** z))))
    h0 = readers[0].header(); md = readers[0].metadata()
    md = dict(md); md['vector_layers'] = [l for l in md.get('vector_layers', []) if l.get('id') == 'parcels'] or md.get('vector_layers', [])
    info = []
    for p in range(parts):
        sel = sorted(((k, d) for k, d in tiles.items() if part_of(k[0], k[1]) == p), key=lambda t: zxy_to_tileid(*t[0]))
        z13 = [k for k, _ in sel if k[0] == 13]
        xs = [k[1] for k in z13]; ys = [k[2] for k in z13]
        b = [lon(min(xs), 13), lat(max(ys) + 1, 13), lon(max(xs) + 1, 13), lat(min(ys), 13)]
        name = f'sklypai-apz-{p + 1}.pmtiles'
        with open(os.path.join(DIR, name), 'wb') as fo:
            w = Writer(fo)
            for (z, x, y), d in sel: w.write_tile(zxy_to_tileid(z, x, y), d)
            hh = dict(h0); hh.update({'min_zoom': 12, 'max_zoom': 13, 'center_zoom': 12,
                'min_lon_e7': int(b[0] * 1e7), 'min_lat_e7': int(b[1] * 1e7), 'max_lon_e7': int(b[2] * 1e7), 'max_lat_e7': int(b[3] * 1e7),
                'center_lon_e7': int((b[0] + b[2]) / 2 * 1e7), 'center_lat_e7': int((b[1] + b[3]) / 2 * 1e7)})
            w.finalize(hh, md)
        mb = os.path.getsize(os.path.join(DIR, name)) / 1e6
        info.append({'file': name, 'bbox': [round(v, 4) for v in b], 'mb': round(mb, 1), 'tiles': len(sel)})
        print(name, round(mb, 1), 'MB')
    META['overview'] = info
    json.dump(META, open(os.path.join(DIR, 'meta.json'), 'w'), ensure_ascii=False)

if __name__ == '__main__': main()
