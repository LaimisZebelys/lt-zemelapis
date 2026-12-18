#!/usr/bin/env python3
"""Sklypų PMTiles (govlt/national-boundaries, RC, CC BY 4.0) padalinimas į dalis < 95 MB pagal plytelių stulpelius,
kad tiktų GitHub Pages. Plytelės kopijuojamos nepakeistos. Naudojimas:
  curl -L -o parcels.pmtiles https://github.com/govlt/national-boundaries/releases/latest/download/parcels.pmtiles
  python3 scripts/sklypai-dalinti.py parcels.pmtiles data/sklypai
"""
import json, math, os, sys
from pmtiles.reader import Reader, MmapSource, all_tiles
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression

src, out = sys.argv[1], sys.argv[2]; LIMIT = 95e6
os.makedirs(out, exist_ok=True)
f = open(src, 'rb'); r = Reader(MmapSource(f)); h = r.header(); meta = r.metadata()
tiles = sorted(((z, x, y), d) for (z, x, y), d in all_tiles(r.get_bytes))
zmax = h['max_zoom']
# baitai pagal x stulpelį (aukščiausio mastelio), žemesni masteliai priskiriami pagal jų x
col = {}
for (z, x, y), d in tiles:
    xx = x << (zmax - z); col[xx] = col.get(xx, 0) + len(d)
total = sum(col.values()); parts = math.ceil(total / LIMIT)
target = total / parts; cuts = []; acc = 0
for x in sorted(col):
    acc += col[x]
    if acc >= target * (len(cuts) + 1) and len(cuts) < parts - 1: cuts.append(x)
def part_of(z, x): xx = x << (zmax - z); return sum(xx > c for c in cuts)
lon = lambda x, z: x / 2 ** z * 360 - 180
lat = lambda y, z: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / 2 ** z))))
info = []
for p in range(parts):
    sel = [((z, x, y), d) for (z, x, y), d in tiles if part_of(z, x) == p]
    sel.sort(key=lambda t: zxy_to_tileid(*t[0]))
    zs = [t for t in sel if t[0][0] == zmax]
    xs = [x for (z, x, y), _ in zs]; ys = [y for (z, x, y), _ in zs]
    bounds = [lon(min(xs), zmax), lat(max(ys) + 1, zmax), lon(max(xs) + 1, zmax), lat(min(ys), zmax)]
    name = f'sklypai-{p + 1}.pmtiles'
    with open(os.path.join(out, name), 'wb') as fo:
        w = Writer(fo)
        for (z, x, y), d in sel: w.write_tile(zxy_to_tileid(z, x, y), d)
        hh = dict(h); hh.update({'min_lon_e7': int(bounds[0] * 1e7), 'min_lat_e7': int(bounds[1] * 1e7), 'max_lon_e7': int(bounds[2] * 1e7),
                                 'max_lat_e7': int(bounds[3] * 1e7), 'center_lon_e7': int((bounds[0] + bounds[2]) / 2 * 1e7),
                                 'center_lat_e7': int((bounds[1] + bounds[3]) / 2 * 1e7)})
        w.finalize(hh, meta)
    mb = os.path.getsize(os.path.join(out, name)) / 1e6
    info.append({'file': name, 'bbox': [round(b, 4) for b in bounds], 'mb': round(mb, 1), 'tiles': len(sel)})
    print(name, round(mb, 1), 'MB', len(sel), 'plytelių', [round(b, 3) for b in bounds])
json.dump({'parts': info, 'source': 'govlt/national-boundaries (Registrų centras, CC BY 4.0)', 'built': meta.get('planetiler:buildtime')},
          open(os.path.join(out, 'meta.json'), 'w'), ensure_ascii=False)
