#!/usr/bin/env python3
"""Seniūnijų gyventojai (2021 m. surašymas) iš 1 km gardelės (data/tem/gyventojai-1km.json.gz):
kiekvienos gardelės gyventojai paskirstomi seniūnijoms pagal persidengiančio ploto dalį.
Išvestis: data/tem/gyventojai-seniunijos.json – sąrašas ta pačia tvarka kaip data/seniunijos.js."""
import gzip, json
from shapely.geometry import shape
from shapely.strtree import STRtree
src = open('data/seniunijos.js', encoding='utf8').read()
sen = json.loads(src[src.index('{"type"'):].rstrip().rstrip(';'))['features']
polys = [shape(f['geometry']).buffer(0) for f in sen]
tree = STRtree(polys)
grid = json.load(gzip.open('data/tem/gyventojai-1km.json.gz'))['features']
pop = [0.0] * len(sen); lost = 0
for g in grid:
    c = shape(g['geometry']); v = g['properties']['v']; a = c.area
    idx = tree.query(c)
    parts = [(i, polys[i].intersection(c).area) for i in idx]
    tot = sum(x for _, x in parts)
    if tot <= 0: lost += v; continue
    for i, x in parts:   # pakraščio gardelės (jūra, siena) – visa suma tenka sausumos daliai
        pop[i] += v * x / tot
print('seniūnijų', len(sen), 'iš viso', round(sum(pop)), 'nepriskirta', lost)
json.dump([round(x) for x in pop], open('data/tem/gyventojai-seniunijos.json', 'w'), separators=(',', ':'))
