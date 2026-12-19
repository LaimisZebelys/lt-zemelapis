#!/usr/bin/env python3
"""Istorinės Lietuvos ribos → data/istorija.json.
- XIII–XX a. pradžia: A. Ourednik, historical-basemaps (GPL-3.0) – Lietuvos (ir jungtinės valstybės) poligonai neapkarpomi;
  kaimynai – atskirai, apkarpyti iki Lietuvos apylinkių, be dirbtinių kvadrato kraštų (linijos tik tikrose ribose).
- 1918–1940: sudaryta iš dabartinės valstybės sienos (RC) ir CShapes 2.0 (GPL ≥2, R paketas cshapes):
  Vilniaus kraštas = CShapes Lenkija 1921–1939 ∩ dabartinė Lietuva; Klaipėdos kraštas – iš dabartinių seniūnijų,
  esančių į vakarus nuo 1422 m. Melno taikos linijos (apytiksliai); 1918–1920 – CShapes Lietuva 1918-02-16.
Naudojimas: python3 scripts/istorija-ribos.py /tmp/hb/geojson /tmp/csh/inst/extdata/cshapes_2_gw.topojson data/istorija.json
"""
import json, sys
from shapely.geometry import shape, mapping, box
from shapely.ops import unary_union

HB, CSH, OUT = sys.argv[1:4]
AREA = box(13, 44, 42, 61)          # kaimynų apkarpymui (Lietuvos poligonai – neapkarpomi)
LT = {'Lithuania', 'Poland-Lithuania', 'Polish–Lithuanian Commonwealth'}

def rnd(o):
    if isinstance(o, float): return round(o, 4)
    if isinstance(o, (list, tuple)): return [rnd(x) for x in o]
    if isinstance(o, dict): return {k: rnd(v) for k, v in o.items()}
    return o

def feat(g, **p): return {'type': 'Feature', 'properties': p, 'geometry': rnd(mapping(g))}

out = {}
# --- XIII–XX a. pradžia
for y in [1279, 1300, 1400, 1492, 1500, 1530, 1600, 1650, 1700, 1715, 1783, 1800, 1815, 1880, 1900, 1914]:
    d = json.load(open(f'{HB}/world_{y}.geojson')); fs = []
    for f in d['features']:
        n = f['properties'].get('NAME')
        if not n: continue
        try: g = shape(f['geometry']).buffer(0)
        except Exception: continue
        if not g.intersects(AREA): continue
        lt = n in LT or (y == 1783 and n == 'Poland')
        if lt:
            fs.append(feat(g.simplify(0.01, preserve_topology=True), n=n, lt=1))
        else:
            c = g.intersection(AREA)
            if c.is_empty or c.area < 0.2: continue
            c = c.simplify(0.02, preserve_topology=True)
            # ribos linija be apkarpymo kvadrato kraštų
            line = g.boundary.intersection(AREA.buffer(-0.05))
            fs.append(feat(c, n=n, lt=0))
            if not line.is_empty: fs.append(feat(line.simplify(0.02), n=n, lt=0, edge=1))
    out[str(y)] = fs

# --- 1918–1940
def topo(path, name):
    d = json.load(open(path)); tr = d.get('transform'); arcs = d['arcs']
    def arc(i):
        a = arcs[i if i >= 0 else ~i]; pts = []; x = y = 0
        for p in a:
            if tr: x += p[0]; y += p[1]; pts.append([x * tr['scale'][0] + tr['translate'][0], y * tr['scale'][1] + tr['translate'][1]])
            else: pts.append(p[:2])
        return pts if i >= 0 else pts[::-1]
    def ring(r):
        o = []
        for i in r: a = arc(i); o += a if not o else a[1:]
        return o
    for g in d['objects'][name]['geometries']:
        gg = {'type': 'Polygon', 'coordinates': [ring(r) for r in g['arcs']]} if g['type'] == 'Polygon' else \
             {'type': 'MultiPolygon', 'coordinates': [[ring(r) for r in p] for p in g['arcs']]}
        yield g['properties'], shape(gg).buffer(0)

cs = list(topo(CSH, 'cshapes_2_gw'))
pick = lambda name, start: next(g for p, g in cs if p['country_name'] == name and p['start'] == start)
sav = {f['properties']['name']: shape(f['geometry']) for f in json.load(open('data/savivaldybes.json'))['features']}
now = unary_union(list(sav.values())).buffer(0)
sen = {f['properties']['name']: shape(f['geometry']) for f in json.load(open('data/seniunijos.json'))['features']}
MEMEL_SEN = ['Lumpėnų', 'Natkiškių', 'Pagėgių', 'Stoniškių', 'Vilkyškių', 'Dauparų-Kvietinių', 'Kretingalės', 'Sendvario', 'Agluonėnų', 'Dovilų', 'Priekulės',
             'Juknaičių', 'Katyčių', 'Kintų', 'Rusnės', 'Saugų', 'Usėnų', 'Šilutės', 'Smalininkų', 'Viešvilės']
memel = unary_union([sen[s + ' seniūnija'] for s in MEMEL_SEN] + [sav['Klaipėdos miesto savivaldybė'], sav['Neringos savivaldybė'],
                     now.intersection(box(20.9, 55.25, 21.17, 55.76)), now.intersection(box(20.9, 55.25, 21.28, 55.6))]).buffer(0.01).buffer(-0.01).intersection(now)
def clean(g, min_area=0.004):  # be smulkių likučių
    ps = [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area >= min_area]
    return unary_union(ps)
vilnius_reg = pick('Poland', '1921-03-18').intersection(now).buffer(0)
lt1918 = pick('Lithuania', '1918-02-16').difference(memel)
INTER = [('1918', lt1918, 'Pagal 1920 m. liepos 12 d. Maskvos taikos sutartį'),
         ('1920', now.difference(vilnius_reg).difference(memel), 'Be Vilniaus krašto (Lenkijos užimtas 1920 m. spalį) ir be Klaipėdos krašto'),
         ('1923', now.difference(vilnius_reg), 'Su Klaipėdos kraštu (nuo 1923 m. sausio), be Vilniaus krašto'),
         ('1939a', now.difference(vilnius_reg).difference(memel), 'Klaipėdos kraštą 1939 m. kovo 22 d. užėmė Vokietija'),
         ('1939b', now.difference(memel), 'Grąžinta Vilniaus krašto dalis su Vilniumi (1939 m. spalis)')]
for k, g, note in INTER:
    out[k] = [feat(clean(g).simplify(0.003, preserve_topology=True), n='Lithuania', lt=1, note=note)]
# pagalbiniai sluoksniai: okupuotas Vilniaus kraštas ir Klaipėdos kraštas
out['_vilnius_reg'] = [feat(vilnius_reg.simplify(0.003), n='Vilniaus kraštas')]
out['_memel'] = [feat(memel.simplify(0.003), n='Klaipėdos kraštas')]
json.dump(out, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
import os; print({k: len(v) for k, v in out.items()}, os.path.getsize(OUT))
