#!/usr/bin/env python3
"""Istorinių vidinių vienetų (žemės, vaivadijos, gubernijos) ribų sutvarkymas: persidengimai pašalinami, vienetai apkerpami
valstybės kontūru, tarpai priskiriami kaimynui – gretimų vienetų bendra riba tampa viena ir ta pati linija ir sutampa su
valstybės siena (priartinus nebėra dviejų šalia einančių „makaronų“). Paleisti po istorija-tarpai.py."""
import json
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
import shapely
P = 'data/istorija-v2.json'
d = json.load(open(P))
def fix(units, state):
    gs = [shape(f['geometry']).buffer(0) for f in units]
    order = sorted(range(len(gs)), key=lambda i: -gs[i].area)
    taken = shapely.Polygon(); res = {}
    for i in order:
        g = gs[i].intersection(state).difference(taken) if state is not None else gs[i].difference(taken)
        res[i] = g; taken = unary_union([taken, g])
    if state is not None:
        gap = state.difference(taken)
        for p in (gap.geoms if hasattr(gap, 'geoms') else [gap]):
            if p.is_empty or p.area < 1e-8: continue
            best = max(res, key=lambda i: res[i].buffer(1e-4).intersection(p.buffer(1e-4)).area)
            if res[best].buffer(1e-4).intersection(p.buffer(1e-4)).area > 0: res[best] = unary_union([res[best], p])
    for i, f in enumerate(units):
        g = shapely.set_precision(res[i].buffer(0), 1e-5)
        polys = [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > 1e-7]
        f['geometry'] = mapping(shapely.MultiPolygon(polys) if len(polys) > 1 else polys[0]) if polys else None
    units[:] = [f for f in units if f['geometry']]
n = 0
for k in list(d):
    if not k.startswith('u_'): continue
    fk = k[2:]
    st = d.get(fk)
    state = unary_union([shape(f['geometry']).buffer(0) for f in st if f['properties'].get('lt') == 1]) if st else None
    fix(d[k], state); n += 1
for k in ['_gub1795', '_gub1843', '_gub1867']:
    if d.get(k): fix(d[k], None); n += 1
json.dump(d, open(P, 'w'), ensure_ascii=False, separators=(',', ':'))
print('sutvarkyta rinkinių:', n)
