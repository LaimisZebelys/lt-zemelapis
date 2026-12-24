#!/usr/bin/env python3
"""Kadastro numerių rodyklė paieškai: iš sklypų PMTiles (parcels_label taškai) → data/kadastras/<vietovės kodas>.json
tekstas: 1 eilutė „X Y“ (vietovės bazė, lng/lat ×1e4), toliau eilutės „blokas nrΔ,dx,dy nrΔ,dx,dy …“
(nr – skirtumas nuo ankstesnio bloke, dx/dy – ×1e4 nuo bazės; ~10 m tikslumas, sklypas po to atrenkamas žemėlapyje pagal numerį). Naudojimas: python3 scripts/kadastro-rodykle.py data/sklypai data/kadastras"""
import gzip, json, math, os, sys, glob
import mapbox_vector_tile as mvt
from pmtiles.reader import Reader, MmapSource, all_tiles
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
idx = {}
for fn in sorted(glob.glob(os.path.join(src, 'sklypai-[0-9].pmtiles'))):
    r = Reader(MmapSource(open(fn, 'rb')))
    for (z, x, y), d in all_tiles(r.get_bytes):
        if d[:2] == b'\x1f\x8b': d = gzip.decompress(d)
        L = mvt.decode(d, default_options={'y_coord_down': True}).get('parcels_label')
        if not L: continue
        ext = L.get('extent', 4096); n = 2 ** z
        for f in L['features']:
            c = f['properties'].get('cadastral_number'); g = f['geometry']
            if not c or g['type'] != 'Point' or '/' not in c: continue
            px, py = g['coordinates']
            if not (0 <= px < ext and 0 <= py < ext): continue
            lng = (x + px / ext) / n * 360 - 180
            lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + py / ext) / n))))
            v, rest = c.split('/', 1)
            idx.setdefault(v, {})[rest] = (round(lng * 1e4), round(lat * 1e4))
    print(fn, sum(len(a) for a in idx.values()), flush=True)
tot = 0
for v, a in idx.items():
    bx = min(p[0] for p in a.values()); by = min(p[1] for p in a.values()); blocks = {}
    for k, (x, y) in a.items():
        b, nr = k.split(':', 1)
        if not nr.isdigit(): continue
        blocks.setdefault(b, []).append((int(nr), x - bx, y - by))
    lines = [f'{bx} {by}']
    for b in sorted(blocks):
        prev = 0; parts = [b]
        for nr, dx, dy in sorted(blocks[b]): parts.append(f'{nr - prev},{dx},{dy}'); prev = nr
        lines.append(' '.join(parts))
    s = '\n'.join(lines); tot += len(s); open(os.path.join(out, v + '.txt'), 'w').write(s)
print('vietovių', len(idx), 'sklypų', sum(len(a) for a in idx.values()), 'MB', round(tot / 1e6, 1))
