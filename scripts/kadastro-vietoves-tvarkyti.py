#!/usr/bin/env python3
"""Kadastro vietovių ribų sutvarkymas po kadastro-vietoves.py: (1) bendros ribos supaprastinamos kartu (coverage_simplify) –
dingsta 30 m rastro „laipteliai“, kaimynai lieka be tarpų; (2) apkerpama tikslia RC savivaldybės riba ir tarpai savivaldybės
viduje priskiriami gretimai vietovei – savivaldybių pakraščiuose linijos sutampa su savivaldybių ribomis."""
import gzip, json, collections
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
import shapely
F = 'data/tem/kadastro-vietoves.json.gz'
d = json.load(gzip.open(F)); fs = d['features']
sav = {f['properties']['name']: shape(f['geometry']).buffer(0) for f in json.load(gzip.open('/home/claude/raw/sav-detalios.json.gz'))['features']}
geoms = [shape(f['geometry']).buffer(0) for f in fs]
simp = shapely.coverage_simplify(shapely.make_valid(__import__('numpy').array(geoms, dtype=object)), 0.0004)
by_sav = collections.defaultdict(list)
for i, f in enumerate(fs): by_sav[f['properties']['sav']].append(i)
out = [None] * len(fs)
for name, idx in by_sav.items():
    S = sav.get(name)
    if S is None: print('nėra savivaldybės', name); [out.__setitem__(i, simp[i]) for i in idx]; continue
    parts = {i: simp[i].buffer(0).intersection(S) for i in idx}
    gap = S.difference(unary_union(list(parts.values())))
    for g in (gap.geoms if hasattr(gap, 'geoms') else [gap]):
        if g.is_empty or g.area < 1e-9: continue
        best = max(idx, key=lambda i: parts[i].buffer(1e-5).intersection(g.buffer(1e-5)).area)
        parts[best] = unary_union([parts[best], g])
    for i in idx: out[i] = parts[i]
for f, g in zip(fs, out):
    g = shapely.set_precision(g.buffer(0), 1e-5)
    f['geometry'] = mapping(g)
d['features'] = [f for f in fs if f['geometry']['coordinates']]
json.dump(d, gzip.open(F, 'wt'), separators=(',', ':'))
print('ok', len(d['features']))
