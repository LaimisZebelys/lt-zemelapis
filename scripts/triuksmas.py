#!/usr/bin/env python3
"""Strateginiai triukšmo žemėlapiai (visa Lietuva) → data/triuksmas/triuksmas.pmtiles.

Šaltinis: INSPIRE geoportalas, hh:HH.HealthDeterminantMeasure.Noise (NVSC, 4 etapas – 2022 m. pagal 2021 m.
situaciją, galioja 2023–2028): pagrindiniai keliai ir geležinkeliai visoje šalyje, Vilniaus, Kauno, Klaipėdos ir
Šiaulių aglomeracijose – gatvės, geležinkeliai, pramonė, oro uostai. Rodikliai Ldvn (Lden) ir Lnakties.

Atributai: s – šaltinis (mr pagrindiniai keliai, mg pagrindiniai geležinkeliai, ar / ag / ap / ao – aglomeracijos
gatvės, geležinkelis, pramonė, oro uostas), i – d (Ldvn) arba n (Lnakties), v – klasės apačia, dB.
Naudojimas: python3 scripts/triuksmas.py [darbo_katalogas]
"""
import json, os, subprocess, sys, urllib.request
WFS = ('https://www.inspire-geoportal.lt/geoserver/hh/wfs?service=WFS&version=2.0.0&request=GetFeature'
       '&typeNames=hh:HH.HealthDeterminantMeasure.Noise&count=10000&startIndex={}&sortBy=ogc_fid'
       '&outputFormat=application/json&srsName=EPSG:4326')
SRC = {'Major roads including agglomerations': 'mr', 'Major railways including agglomerations': 'mg',
       'Road noise inside agglomeration': 'ar', 'Railway noise inside agglomeration': 'ag',
       'Industrial noise inside agglomeration': 'ap', 'Aircraft noise inside agglomeration': 'ao'}
work = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/triuksmas'
raw = os.path.join(work, 'raw'); os.makedirs(raw, exist_ok=True)
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(root, 'data', 'triuksmas', 'triuksmas.pmtiles')

i = 0
while True:
    f = os.path.join(raw, f'p{i}.json')
    if not os.path.exists(f) or os.path.getsize(f) < 1000:
        for k in range(3):
            try: urllib.request.urlretrieve(WFS.format(i * 10000), f); break
            except Exception as e: print('kartoju', i, e)
    n = len(json.load(open(f))['features'])
    print('puslapis', i, n, flush=True)
    if n < 10000: break
    i += 1

import math
D = lambda a, b: math.hypot((a[0] - b[0]) * 64000, (a[1] - b[1]) * 111000)
def broken(r):
    """Šaltinyje dalis žiedų neuždaryti – tai tik vienas juostos kraštas, o uždaromoji kraštinė eina kilometrų
    tiesia linija ir žemėlapyje piešia didelius trikampius. Atpažįstama: uždaromoji kraštinė > 200 m ir 3 kartus
    ilgesnė už bet kurią kitą žiedo kraštinę."""
    if len(r) < 4: return False
    es = [D(a, b) for a, b in zip(r, r[1:])]
    if es[-1] > 200 and es[-1] > 3 * max(es[:-1]): return True
    # tas pats, kai šuolis ne žiedo gale: viena kraštinė > 800 m ir 4 kartus ilgesnė už antrą ilgiausią
    s2 = sorted(es)
    return len(s2) > 3 and s2[-1] > 800 and s2[-1] > 4 * s2[-2]
def fix(g):
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    keep = [p for p in polys if p and not broken(p[0])]
    keep = [[p[0]] + [h for h in p[1:] if not broken(h)] for p in keep]
    if not keep: return None, len(polys)
    return {'type': 'MultiPolygon', 'coordinates': keep}, len(polys) - len(keep)
dropped = 0
nd = os.path.join(work, 'triuksmas.ndjson'); cnt = 0
with open(nd, 'w') as o:
    for k in range(i + 1):
        for ft in json.load(open(os.path.join(raw, f'p{k}.json')))['features']:
            d = (ft['properties'].get('description') or '').strip()
            src, _, ind = d.rpartition('_')
            s = SRC.get(src.strip()); v = ft['properties'].get('measure')
            if not s or v is None or ind not in ('Lden', 'Lnight'): continue
            geom, nb = fix(ft['geometry']); dropped += nb
            if not geom: continue
            o.write(json.dumps({'type': 'Feature', 'properties': {'s': s, 'i': 'd' if ind == 'Lden' else 'n', 'v': int(v)},
                                'geometry': geom}, separators=(',', ':')) + '\n'); cnt += 1
print('objektų', cnt, 'pašalinta sugadintų daugiakampių', dropped)
subprocess.run(['tippecanoe', '-o', out, '--force', '-l', 't', '-Z8', '-z14', '--simplification=3', '--no-tile-size-limit',
                '--drop-densest-as-needed', '--extend-zooms-if-still-dropping', '--detect-shared-borders',
                '-q', '--attribution', 'Strateginiai triukšmo žemėlapiai: NVSC (INSPIRE)', '-P', nd], check=True)
print('baigta', out, os.path.getsize(out) // 1024 // 1024, 'MB')
