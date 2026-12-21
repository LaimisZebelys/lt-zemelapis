#!/usr/bin/env python3
"""Detalūs apskričių, savivaldybių ir seniūnijų poligonai iš RC ribų plytelių (z12) – teritorijų sudėjimui braižyme,
kad sudėtas plotas eitų ta pačia linija kaip priartinus rodomos ribos. Rašo data/rc/detalios-<lygis>.json.gz,
pavadinimai – kaip data/<lygis>.js (susiejama pagal vidinį tašką)."""
import gzip, json, sys
sys.path.insert(0, 'scripts')
from importlib import import_module
rc = import_module('rc-detalios')
from shapely.geometry import shape, mapping
import shapely
LV = {'apskritys': ('counties', 'counties'), 'savivaldybes': ('municipalities', 'municipalities'), 'seniunijos': ('elderships', 'elderships')}
for lvl, (fn, layer) in LV.items():
    if len(sys.argv) > 1 and lvl not in sys.argv[1:]: continue
    polys, _ = rc.decode(f'data/rc/{fn}.pmtiles', layer)
    txt = open(f'data/{lvl}.js').read(); txt = txt[txt.index('{"type"'):].rstrip().rstrip(';')
    ours = json.loads(txt)['features']
    items = list(polys.values())
    tree = shapely.STRtree(items)
    names, geoms, miss = [], [], 0
    for f in ours:
        g = shape(f['geometry']); pt = g.representative_point()
        hit = [items[i] for i in tree.query(pt, predicate='within')]
        if not hit: miss += 1; continue
        names.append(f['properties']['name']); geoms.append(shapely.set_precision(hit[0], 1e-6))
    # bendras supaprastinimas – kaimynų bendros kraštinės lieka vienodos (sudėjus neatsiranda plyšių)
    simp = shapely.coverage_simplify(geoms, 0.00001)
    feats = [{'type': 'Feature', 'properties': {'n': n}, 'geometry': mapping(shapely.set_precision(g, 1e-6))} for n, g in zip(names, simp)]
    with gzip.open(f'data/rc/detalios-{lvl}.json.gz', 'wt') as o: json.dump({'type': 'FeatureCollection', 'features': feats}, o, separators=(',', ':'))
    print(lvl, len(feats), 'nerasta', miss)
