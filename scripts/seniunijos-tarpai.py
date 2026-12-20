#!/usr/bin/env python3
"""Savivaldybių dalys, kurios nepadalytos į seniūnijas (Klaipėdos, Šiaulių, Panevėžio, Alytaus miestai, Palanga ir kt.).
Seniūnijų lygio žemėlapiuose jos rodomos kaip vienas vienetas, kad neliktų tuščių vietų.
Gyventojai – iš 1 km gardelės (2021 m. surašymas), paskirstant pagal persidengiančio ploto dalį.
Išvestis: data/tem/seniunijos-tarpai.json (GeoJSON)."""
import gzip, json
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
from shapely.strtree import STRtree
import shapely

def fc(path):
    s = open(path, encoding='utf8').read()
    return json.loads(s[s.index('{"type"'):].rstrip().rstrip(';'))['features'] if path.endswith('.js') else json.load(open(path))['features']

sav = fc('data/savivaldybes.json'); sen = fc('data/seniunijos.json')
senU = unary_union([shape(f['geometry']).buffer(0) for f in sen])
grid = json.load(gzip.open('data/tem/gyventojai-1km.json.gz'))['features']
gp = [shape(g['geometry']) for g in grid]; tree = STRtree(gp)
out = []
for m in sav:
    mg = shape(m['geometry']).buffer(0)
    gap = mg.difference(senU)
    # pašalinamos siauros juostelės (ribų nesutapimai)
    gap = gap.buffer(-0.003).buffer(0.003).intersection(mg)
    parts = [p for p in getattr(gap, 'geoms', [gap]) if p.geom_type == 'Polygon' and p.area > 3e-4]  # > ~2 km²
    if not parts: continue
    g = unary_union(parts)
    pop = 0.0
    for i in tree.query(g):
        c = gp[i]; inter = c.intersection(g).area
        if inter > 0: pop += grid[i]['properties']['v'] * inter / c.area
    g = shapely.set_precision(g.simplify(0.0002), 1e-5)
    name = m['properties']['name']
    out.append({'type': 'Feature', 'geometry': mapping(g), 'properties': {'name': name + ' (be seniūnijų)', 'gap': 1, 'parent': name, 'pop2021': round(pop)}})
    print(f'{name}: {g.area*6900:.1f} km² ~, {round(pop)} gyv.')
json.dump({'type': 'FeatureCollection', 'features': out}, open('data/tem/seniunijos-tarpai.json', 'w'), ensure_ascii=False, separators=(',', ':'))
