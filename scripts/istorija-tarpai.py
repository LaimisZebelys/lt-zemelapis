#!/usr/bin/env python3
"""Užpildo LDK teritorijos dalis, kurioms Atlas Fontium neturi vidinio vieneto (žemės / vaivadijos),
kad istoriniame žemėlapyje nebūtų „tuščių“ plotų tik su valstybės riba. Paleisti po istorija-ribos-af.py.
Pataiso data/istorija-v2.json vietoje; pakartotinai paleidus – perrašo (požymis gapfill)."""
import json
from shapely.geometry import shape, mapping, Point
from shapely.ops import unary_union
import shapely
P = 'data/istorija-v2.json'
d = json.load(open(P))
# (taško koordinatės tarpe) -> pavadinimas
NAMES = [((35.8, 53.1), 'Briansko ir Aukštutinės Okos (Verchovskės) kunigaikštystės'),
         ((34.4, 52.9), 'Briansko kunigaikštystė'),
         ((31.1, 47.1), 'Pajūrio stepė (tarp Dniestro ir Dniepro)'),
         ((28.0, 55.3), 'Polocko vaivadija (likutis)')]
def name_for(p):
    for (x, y), n in NAMES:
        if p.buffer(0.01).contains(Point(x, y)) or p.distance(Point(x, y)) < 0.3: return n
    return None
for k in [x for x in d if x.startswith('g')]:
    U = d.get('u_' + k)
    if not U: continue
    U[:] = [f for f in U if not f['properties'].get('gapfill')]
    st = unary_union([shape(f['geometry']).buffer(0) for f in d[k] if f['properties'].get('lt') == 1])
    un = unary_union([shape(f['geometry']).buffer(0) for f in U])
    diff = st.difference(un)
    for p in getattr(diff, 'geoms', [diff]):
        if p.area < 0.05: continue
        n = name_for(p)
        if not n:  # siaura juosta tarp vienetų – prijungiama prie kaimyno su ilgiausia bendra riba
            nb = max(U, key=lambda f: shape(f['geometry']).buffer(0).intersection(p.buffer(0.02)).area)
            nb['geometry'] = mapping(shapely.set_precision(unary_union([shape(nb['geometry']).buffer(0), p.buffer(0.005)]).intersection(st), 1e-4))
            print(k, 'prijungta prie', nb['properties']['n'], round(p.area, 2)); continue
        g = shapely.set_precision(p.buffer(0.01).buffer(-0.01).intersection(st), 1e-4)
        U.append({'type': 'Feature', 'properties': {'n': n, 'gapfill': 1}, 'geometry': mapping(g)})
        print(k, n, round(p.area, 2))
json.dump(d, open(P, 'w'), ensure_ascii=False, separators=(',', ':'))
