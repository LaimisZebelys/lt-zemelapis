# Dvarų taškai iš Kultūros vertybių registro objektų (data/tem/paveldas, k=dvr): vienas taškas kiekvienam dvarui
import json, gzip, re, math, collections
d = json.loads(gzip.decompress(open('../../data/tem/paveldas.gz.json', 'rb').read()))
fs = [f for f in d['features'] if f['properties'].get('k') == 'dvr']
pat = re.compile(r'^(.*?)\s+(dvaro|dvarvietė|dvarvietės|palivarko)\b', re.I)
items = []
for f in fs:
    n = re.sub(r'\s+', ' ', f['properties']['n'].replace(',  ', ', ')).strip()
    m = pat.search(n)
    if not m: continue
    key = re.sub(r'^(buvusio|buvusios|buv\.)\s+', '', m.group(1), flags=re.I).strip(' ,„“"')
    if not key or len(key) > 40: continue
    lo, la = f['geometry']['coordinates']
    items.append(dict(key=key, typ=m.group(2).lower(), n=n, c=f['properties'].get('c'), lo=lo, la=la))
# grupavimas: tas pats pavadinimas ir ne toliau kaip 3 km
groups = []
byk = collections.defaultdict(list)
for it in items: byk[it['key'].lower()].append(it)
def dist(a, b): return math.hypot((a['lo'] - b['lo']) * 64, (a['la'] - b['la']) * 111)
for k, L in byk.items():
    cl = []
    for it in L:
        for g in cl:
            if dist(g[0], it) < 3: g.append(it); break
        else: cl.append([it])
    groups += cl
out = []
for g in groups:
    main = sorted(g, key=lambda x: (0 if re.search(r'dvaro sodyba$', x['n']) else 1 if 'sodyb' in x['n'] else 2, len(x['n'])))[0]
    key = main['key']
    site = all(x['typ'].startswith('dvarviet') for x in g); palv = all(x['typ'] == 'palivarko' for x in g)
    vad = re.search(r'vad\. ([A-ZĄČĘĖĮŠŲŪŽ]\w+ [A-ZĄČĘĖĮŠŲŪŽ]\w+)', main['n'])
    if vad: key = vad.group(1)
    name = key + (' dvarvietė' if site else ' palivarkas' if palv else ' dvaras')
    clean = lambda t: re.sub(r'^,?\s*vad\.\s+\S+?,\s*', '', re.sub(r'^sodybos\s*(fragment\w*\s*)?', '', re.sub(r',?\s*vad\. [A-ZĄČĘĖĮŠŲŪŽ]\w+ [A-ZĄČĘĖĮŠŲŪŽ]\w+', '', re.sub(r'^.*?(dvaro|palivarko)\s+', '', t, flags=re.I)))).strip(' ,')
    parts = sorted({clean(x['n']) for x in g if x is not main} - {''})
    lo = sum(x['lo'] for x in g) / len(g); la = sum(x['la'] for x in g) / len(g)
    p = {'n': name, 'c': main['c'], 'm': main['n'], 'k': 'v' if site else 'd'}
    if parts: p['d'] = '; '.join(parts[:12]) + ('…' if len(parts) > 12 else ''); p['p'] = len(g)
    out.append({'type': 'Feature', 'properties': p, 'geometry': {'type': 'Point', 'coordinates': [round(lo, 5), round(la, 5)]}})
s = json.dumps({'type': 'FeatureCollection', 'features': out}, ensure_ascii=False, separators=(',', ':'))
open('../../data/tem/dvarai.gz.json', 'wb').write(gzip.compress(s.encode(), 9))
c = collections.Counter(f['properties']['k'] for f in out)
print(len(items), '→', len(out), dict(c), len(s))
print([f['properties']['n'] for f in out[:15]])
