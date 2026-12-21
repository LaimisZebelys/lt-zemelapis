#!/usr/bin/env python3
"""Iš RC ribų plytelių (data/rc/*.pmtiles, z12) atkuria detalius poligonus: savivaldybės (kadastro vietovių apkirpimui)
ir valstybės sienos kontūrą (data/rc/valstybe-detali.json) – kad priartinus visi sluoksniai eitų ta pačia linija."""
import gzip, json, math, collections, sys
from pmtiles.reader import Reader, MmapSource, all_tiles
import mapbox_vector_tile as mvt
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
import shapely
Z = 12
def decode(fn, layer):
    parts = collections.defaultdict(list); names = {}
    with open(fn, 'rb') as f:
        r = Reader(MmapSource(f))
        for (z, x, y), d in all_tiles(r.get_bytes):
            if z != Z: continue
            try: d = gzip.decompress(d)
            except Exception: pass
            t = mvt.decode(d, default_options={'y_coord_down': True})
            L = t.get(layer)
            if not L: continue
            ext = L.get('extent', 4096); n = 2 ** Z
            def ll(px, py):
                X = x + px / ext; Y = y + py / ext
                return X / n * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * Y / n))))
            for ft in L['features']:
                g = shape(ft['geometry'])
                g = shapely.transform(g, lambda a: __import__('numpy').array([ll(px, py) for px, py in a]))
                parts[ft['properties']['code']].append(g.buffer(0)); names[ft['properties']['code']] = ft['properties']['name']
    return {c: unary_union([p.buffer(1e-6) for p in ps]).buffer(-1e-6) for c, ps in parts.items()}, names
if __name__ == '__main__':
    mun, names = decode('data/rc/municipalities.pmtiles', 'municipalities')
    out = {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {'code': c, 'name': names[c]}, 'geometry': mapping(shapely.set_precision(g, 1e-6))} for c, g in mun.items()]}
    json.dump(out, gzip.open('/home/claude/raw/sav-detalios.json.gz', 'wt'), separators=(',', ':'))
    lt = unary_union([g.buffer(2e-6) for g in mun.values()]).buffer(-2e-6)
    lt = max(lt.geoms, key=lambda g: g.area) if lt.geom_type == 'MultiPolygon' else lt
    edge = shapely.set_precision(shapely.Polygon(lt.exterior).boundary.simplify(0.00002), 1e-6)
    json.dump({'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {}, 'geometry': mapping(edge)}]}, open('data/rc/valstybe-detali.json', 'w'), separators=(',', ':'))
    print(len(mun), 'savivaldybių')
