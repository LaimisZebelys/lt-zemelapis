#!/usr/bin/env python3
"""Adresų paieškos rodyklė iš INSPIRE AD (Registrų centras) + govlt gatvių / gyvenviečių pavadinimų.
Įvestis: RAW/adr/<Apskritis>.json (WFS ad:AD.Address.*), /tmp/gyvp.json, /tmp/gat.json, /tmp/sav.json (žr. pmt-attrs.py).
Išvestis: data/adresai/vardai.json – gyvenvietės ir gatvės; data/adresai/s/NN.json – namų numeriai ir koordinatės.
Raktas: 's<gatvės kodas>' arba 'v<gyvenvietės kodas>' (adresai be gatvės); dalis = kodas % N."""
import json, glob, os, re, sys, collections
RAW = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/raw/adr'
OUT = 'data/adresai'; N = 128
gyv = json.load(open('/tmp/gyvp.json')); gat = json.load(open('/tmp/gat.json')); sav = json.load(open('/tmp/sav.json'))
groups = collections.defaultdict(list)   # key -> [[nr, x, y, post]]
sett_of_street = {}
sett_pts = collections.defaultdict(list)
for f in sorted(glob.glob(RAW + '/*.json')):
    for ft in json.load(open(f))['features']:
        p = ft['properties']; g = ft.get('geometry')
        if not g: continue
        x, y = g['coordinates']
        comp = dict(re.findall(r'#?(\w+?)_(\w+)', p.get('component_href') or ''))
        st, se = comp.get('street'), comp.get('settlement')
        if not se: continue
        nr = (p.get('designator') or '').strip()
        m = re.search(r'LT-(\d{5})', p.get('description') or '')
        post = int(m.group(1)) if m else 0
        key = ('s' + st) if st else ('v' + se)
        if st: sett_of_street[st] = se
        groups[key].append([nr, round(x * 1e5), round(y * 1e5), post])
        sett_pts[se].append((x, y))
def natkey(s):
    m = re.match(r'(\d+)(.*)', s); return (int(m.group(1)), m.group(2)) if m else (10**9, s)
shards = [dict() for _ in range(N)]
for k, rows in groups.items():
    rows.sort(key=lambda r: natkey(r[0]))
    shards[int(k[1:]) % N][k] = rows
os.makedirs(OUT + '/s', exist_ok=True)
for i, s in enumerate(shards):
    json.dump(s, open(f'{OUT}/s/{i}.json', 'w'), separators=(',', ':'), ensure_ascii=False)
setts = []
for code, pts in sett_pts.items():
    g = gyv.get(code)
    if not g: continue
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
    setts.append([int(code), g['name'], g['municipality_code'], len(pts), round(cx * 1e5), round(cy * 1e5), 1 if ('v' + code) in groups else 0])
streets = []
for k, rows in groups.items():
    if k[0] != 's': continue
    code = k[1:]; g = gat.get(code); se = sett_of_street.get(code)
    name = g['full_name'] if g else None
    if not name: continue
    streets.append([int(code), name, int(se), len(rows)])
munis = {int(k): v['name'] for k, v in sav.items()}
json.dump({'v': 1, 'n': N, 'sav': munis, 'gyv': setts, 'gat': streets}, open(OUT + '/vardai.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('adresų', sum(len(r) for r in groups.values()), 'gatvių', len(streets), 'gyvenviečių', len(setts),
      'be gatvių pavadinimo', sum(1 for k in groups if k[0] == 's' and k[1:] not in gat))
