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
         ('1939b', now.difference(memel).difference(sav['Švenčionių rajono savivaldybė']).difference(sav['Druskininkų savivaldybė']), 'Grąžinta Vilniaus krašto dalis su Vilniumi (1939 m. spalis); Švenčionių ir Druskininkų apylinkės prijungtos 1940 m.'),
         ('1940', now.difference(memel), 'Lietuvos TSR be Klaipėdos krašto (Vokietijoje iki 1945 m.)')]
for k, g, note in INTER:
    out[k] = [feat(clean(g, 0.0008 if k == '1923' else 0.004).simplify(0.003, preserve_topology=True), n='Lithuania', lt=1, note=note)]
# pagalbiniai sluoksniai: okupuotas Vilniaus kraštas ir Klaipėdos kraštas
# okupuotas Vilniaus kraštas – visa 1920 m. Maskvos sutartimi Lietuvai pripažinta teritorija, kurios Lietuva nevaldė
occ = clean(pick('Lithuania', '1918-02-16').difference(now.difference(vilnius_reg)).difference(memel), 0.01)
out['_vilnius_reg'] = [feat(occ.simplify(0.003), n='Vilniaus kraštas')]
out['_memel'] = [feat(memel.simplify(0.003), n='Klaipėdos kraštas')]

# --- LDK ir Lenkija atskirai (1341–1793): sudaryta iš dabartinių regionų (Natural Earth admin-1, viešas domenas) – apytiksliai
NE = sys.argv[4] if len(sys.argv) > 4 else '/tmp/ne1.geojson'
reg = {}
for f in json.load(open(NE))['features']:
    p = f['properties']
    if p['adm0_a3'] in ('LTU', 'BLR', 'UKR', 'POL') or (p['adm0_a3'] == 'RUS' and p['name'] in ('Smolensk', 'Bryansk', 'Kaluga', 'Orel', 'Kursk')):
        key = 'LTU' if p['adm0_a3'] == 'LTU' else p['name']
        reg.setdefault(key, []).append(shape(f['geometry']).buffer(0))
# Odesos sritis – tik į rytus nuo Dniestro (be Budžako), kad nebūtų dabartinės Moldovos sienos
from shapely.geometry import Polygon
EAST_OF_DNIESTER = Polygon([(29.55, 48.0), (30.35, 46.05), (31.6, 46.0), (31.6, 48.2)])
reg['Odessa'] = [g.intersection(EAST_OF_DNIESTER) for g in reg['Odessa']]
U = lambda names: unary_union([g for n in names for g in reg[n]]).buffer(0.02).buffer(-0.02)
BY_W = ['Grodno', 'Brest', 'Minsk', 'City of Minsk']; BY_E = ['Vitebsk', 'Mogilev', 'Gomel']
RUTH = ['Volyn', 'Rivne', 'Zhytomyr', 'Kiev', 'Kiev City', 'Cherkasy', 'Vinnytsya']
GDL = {
  'g1263': ['LTU', 'Grodno'],
  'g1316': ['LTU', 'Grodno', 'Vitebsk', 'Minsk', 'City of Minsk', 'Brest'],
  'g1341': ['LTU'] + BY_W + ['Vitebsk', 'Podlachian', 'Volyn'],
  'g1356': ['LTU'] + BY_W + BY_E + ['Podlachian', 'Volyn', 'Rivne', 'Bryansk'],
  'g1362': ['LTU'] + BY_W + BY_E + ['Podlachian', 'Volyn', 'Rivne', 'Bryansk', 'Zhytomyr', 'Kiev', 'Kiev City', 'Chernihiv', 'Cherkasy'],
  'g1377': ['LTU'] + BY_W + BY_E + RUTH + ['Chernihiv', 'Bryansk', "Khmel'nyts'kyy", 'Podlachian'],
  'g1392': ['LTU'] + BY_W + BY_E + RUTH + ['Chernihiv', 'Bryansk', 'Smolensk', 'Sumy', 'Poltava', 'Kirovohrad', 'Mykolayiv', 'Odessa', 'Podlachian', "Khmel'nyts'kyy", 'Kaluga', 'Orel', 'Kursk'],
  'g1430': ['LTU'] + BY_W + BY_E + RUTH + ['Chernihiv', 'Bryansk', 'Smolensk', 'Sumy', 'Poltava', 'Kirovohrad', 'Mykolayiv', 'Odessa', 'Podlachian', 'Kaluga', 'Orel', 'Kursk'],
  'g1492': ['LTU'] + BY_W + BY_E + RUTH + ['Chernihiv', 'Bryansk', 'Smolensk', 'Sumy', 'Poltava', 'Kirovohrad', 'Podlachian', 'Kaluga', 'Orel', 'Kursk'],
  'g1503': ['LTU'] + BY_W + BY_E + RUTH + ['Smolensk', 'Poltava', 'Kirovohrad', 'Podlachian'],
  'g1522': ['LTU'] + BY_W + BY_E + RUTH + ['Poltava', 'Kirovohrad', 'Podlachian'],
  'g1569': ['LTU'] + BY_W + BY_E,
  'g1618': ['LTU'] + BY_W + BY_E + ['Smolensk'],
  'g1667': ['LTU'] + BY_W + BY_E,
  'g1772': ['LTU'] + BY_W,
  'g1793': ['LTU', 'Grodno', 'Brest']}
PL_CORE = ['Greater Poland', 'Kuyavian-Pomeranian', 'Łódź', 'Masovian', 'Lublin', 'Świętokrzyskie', 'Lesser Poland', 'Subcarpathian']
RED = ["L'viv", "Ternopil'", "Ivano-Frankivs'k"]
POL = {
  'g1263': PL_CORE,
  'g1316': PL_CORE,
  'g1341': PL_CORE,
  'g1356': PL_CORE + RED,
  'g1362': PL_CORE + RED,
  'g1377': PL_CORE + RED,
  'g1392': PL_CORE + RED,
  'g1430': PL_CORE + RED + ["Khmel'nyts'kyy"],
  'g1492': PL_CORE + RED + ["Khmel'nyts'kyy", 'Pomeranian'],
  'g1503': PL_CORE + RED + ["Khmel'nyts'kyy", 'Pomeranian'],
  'g1522': PL_CORE + RED + ["Khmel'nyts'kyy", 'Pomeranian'],
  'g1569': PL_CORE + RED + ["Khmel'nyts'kyy", 'Pomeranian', 'Podlachian', 'Poltava'] + RUTH,
  'g1618': PL_CORE + RED + ["Khmel'nyts'kyy", 'Pomeranian', 'Podlachian', 'Poltava', 'Chernihiv'] + RUTH,
  'g1667': PL_CORE + RED + ["Khmel'nyts'kyy", 'Pomeranian', 'Podlachian'] + [r for r in RUTH if r != 'Kiev City'],
  'g1772': [r for r in PL_CORE if r != 'Subcarpathian'] + ["Khmel'nyts'kyy", 'Podlachian'] + [r for r in RUTH if r != 'Kiev City'],
  'g1793': ['Masovian', 'Lublin', 'Świętokrzyskie', 'Lesser Poland', 'Podlachian', 'Volyn']}
NB_YEAR = {'g1263': '1279', 'g1316': '1300', 'g1341': '1300', 'g1356': '1300', 'g1362': '1400', 'g1377': '1400', 'g1392': '1400', 'g1430': '1400', 'g1492': '1492', 'g1503': '1500', 'g1522': '1530', 'g1569': '1600', 'g1618': '1650', 'g1667': '1700', 'g1772': '1783', 'g1793': '1783'}
for k in GDL:
    gdl = clean(U(GDL[k]).difference(memel.buffer(0.003)), 0.01); pol = U(POL[k]).difference(gdl)
    nb = [f for f in out[NB_YEAR[k]] if not f['properties']['lt'] and f['properties']['n'] != 'Poland']
    out[k] = [feat(gdl.simplify(0.01, preserve_topology=True), n='LDK', lt=1), feat(pol.simplify(0.01, preserve_topology=True), n='Lenkijos Karalystė', lt=2)] + nb

# --- Gubernijos (XIX a.) Lietuvos teritorijoje – pagal tuometinių apskričių (ujezdų) sudėtį, priskiriant dabartines savivaldybes
# ir upės kairiajame / dešiniajame Nemuno krante esančias seniūnijas (apytiksliai)
SUV_SAV = ['Marijampolės', 'Kazlų Rūdos', 'Kalvarijos', 'Vilkaviškio rajono', 'Šakių rajono', 'Lazdijų rajono']
VIL_SAV = ['Vilniaus miesto', 'Vilniaus rajono', 'Šalčininkų rajono', 'Švenčionių rajono', 'Trakų rajono', 'Elektrėnų', 'Kaišiadorių rajono',
           'Birštono', 'Varėnos rajono', 'Alytaus miesto']
SPLIT = {  # savivaldybė → {seniūnija: gubernija}; kitos seniūnijos – pagal numatytąją
  'Kauno rajono': ('K', {n: 'S' for n in ['Garliavos', 'Garliavos apylinkių', 'Linksmakalnio', 'Rokų', 'Akademijos', 'Ringaudų', 'Zapyškio', 'Ežerėlio', 'Kačerginės']}),
  'Kauno miesto': ('K', {n: 'S' for n in ['Aleksoto', 'Šančių', 'Panemunės']}),
  'Alytaus rajono': ('V', {n: 'S' for n in ['Simno', 'Krokialaukio', 'Miroslavo', 'Alytaus', 'Punios']}),
  'Prienų rajono': ('S', {n: 'V' for n in ['Jiezno', 'Stakliškių', 'Pakuonio']}),
  'Klaipėdos rajono': ('M', {n: 'K' for n in ['Endriejavo', 'Judrėnų', 'Veiviržėnų', 'Vėžaičių', 'Gargždų']}),
  'Šilutės rajono': ('M', {n: 'K' for n in ['Švėkšnos', 'Gardamo', 'Vainuto', 'Žemaičių Naumiesčio']}),
  'Jurbarko rajono': ('K', {n: 'M' for n in ['Smalininkų', 'Viešvilės']}),
  'Ignalinos rajono': ('V', {n: 'K' for n in ['Dūkšto', 'Rimšės', 'Tverečiaus', 'Didžiasalio', 'Mielagėnų', 'Kazitiškio']})}
parts = {'K': [], 'V': [], 'S': [], 'G': [], 'C': [], 'M': []}
for name, g in sav.items():
    st = name.replace(' savivaldybė', '')
    if st in SPLIT:
        dflt, m = SPLIT[st]
        for sn, sg in sen.items():
            if g.contains(sg.representative_point()): parts[m.get(sn.replace(' seniūnija', ''), dflt)].append(sg)
        continue
    code = 'S' if st in SUV_SAV else 'V' if st in VIL_SAV else 'G' if st == 'Druskininkų' else 'C' if st == 'Palangos miesto' else 'M' if st in ('Klaipėdos miesto', 'Neringos', 'Pagėgių') else 'K'
    parts[code].append(g)
P = {k: unary_union(v).buffer(0.003).buffer(-0.003).intersection(now) for k, v in parts.items()}
def gub(names):
    return [feat(clean(P[k], 0.0005).simplify(0.004, preserve_topology=True), n=n) for k, n in names if not P[k].is_empty]
VK = unary_union([P['K'], P['V']])
out['_gub1795'] = [feat(clean(VK, 0.0005).simplify(0.004, preserve_topology=True), n='Lietuvos (Vilniaus) gubernija')] + gub([('S', 'Užnemunė'), ('G', 'Gardino gubernija'), ('C', 'Kuršo gubernija'), ('M', 'Prūsija (Klaipėdos kraštas)')])
out['_gub1843'] = gub([('K', 'Kauno gubernija'), ('V', 'Vilniaus gubernija'), ('S', 'Augustavo gubernija (Lenkijos Karalystė)'), ('G', 'Gardino gubernija'), ('C', 'Kuršo gubernija'), ('M', 'Prūsija (Klaipėdos kraštas)')])
out['_gub1867'] = gub([('K', 'Kauno gubernija'), ('V', 'Vilniaus gubernija'), ('S', 'Suvalkų gubernija'), ('G', 'Gardino gubernija'), ('C', 'Kuršo gubernija'), ('M', 'Vokietija (Klaipėdos kraštas)')])

# --- LDK sudedamosios dalys (žemės, kunigaikštystės; nuo 1566 – vaivadijos) – apytiksliai iš dabartinių regionų
ltc = {}
for f in json.load(open(NE))['features']:
    p = f['properties']
    if p['adm0_a3'] == 'LTU': ltc.setdefault(p['name'], []).append(shape(f['geometry']).buffer(0))
allreg = dict(reg); allreg.update(ltc)
UN = lambda names: unary_union([g for n in names for g in allreg.get(n, [])]).buffer(0.02).buffer(-0.02)
LANDS_OLD = [('Žemaitija', ['Telšiai', 'Šiauliai', 'Taurages', 'Klaipedos']),
    ('Vilniaus kunigaikštystė', ['Vilniaus', 'Utenos', 'Panevezio']),
    ('Trakų kunigaikštystė', ['Kauno', 'Marijampoles', 'Alytaus', 'Grodno', 'Brest', 'Podlachian']),
    ('Polocko kunigaikštystė', ['Vitebsk']), ('Minsko ir Naugarduko žemės', ['Minsk', 'City of Minsk']),
    ('Mstislavlio ir Gomelio žemės', ['Mogilev', 'Gomel']), ('Smolensko kunigaikštystė', ['Smolensk']),
    ('Černigovo–Severės kunigaikštystės', ['Chernihiv', 'Bryansk', 'Sumy', 'Kursk', 'Orel']), ('Aukštutinės Okos kunigaikštystės', ['Kaluga']),
    ('Kijevo kunigaikštystė', ['Kiev', 'Kiev City', 'Zhytomyr', 'Cherkasy', 'Poltava']), ('Voluinė', ['Volyn', 'Rivne']),
    ('Podolė', ['Vinnytsya', "Khmel'nyts'kyy"]), ('Pietų stepės (iki Juodosios jūros)', ['Kirovohrad', 'Mykolayiv', 'Odessa'])]
LANDS_NEW = [('Žemaitijos seniūnija', ['Telšiai', 'Šiauliai', 'Taurages', 'Klaipedos']), ('Vilniaus vaivadija', ['Vilniaus', 'Utenos', 'Panevezio']),
    ('Trakų vaivadija', ['Kauno', 'Marijampoles', 'Alytaus']), ('Naugarduko vaivadija', ['Grodno']), ('Brastos vaivadija', ['Brest']),
    ('Minsko vaivadija', ['Minsk', 'City of Minsk', 'Gomel']), ('Polocko ir Vitebsko vaivadijos', ['Vitebsk']), ('Mstislavlio vaivadija', ['Mogilev']),
    ('Smolensko vaivadija', ['Smolensk']), ('Palenkės vaivadija', ['Podlachian']), ('Kijevo vaivadija', ['Kiev', 'Kiev City', 'Zhytomyr', 'Cherkasy', 'Poltava']),
    ('Voluinės vaivadija', ['Volyn', 'Rivne']), ('Braclavo vaivadija', ['Vinnytsya'])]
for k in GDL:
    gdl = shape(out[k][0]['geometry']).buffer(0)
    LANDS_EARLY = [('Žemaitija', ['Telšiai', 'Šiauliai', 'Taurages', 'Klaipedos']), ('Aukštaitija (Lietuvos žemė)', ['Vilniaus', 'Utenos', 'Panevezio', 'Kauno', 'Marijampoles', 'Alytaus']),
        ('Juodoji Rusia', ['Grodno']), ('Polocko kunigaikštystė', ['Vitebsk']), ('Minsko kunigaikštystė', ['Minsk', 'City of Minsk']), ('Pinsko ir Brastos žemės', ['Brest'])]
    lands = LANDS_EARLY if k in ('g1263', 'g1316') else LANDS_NEW if int(k[1:]) >= 1503 else LANDS_OLD
    us = []
    for n, parts in lands:
        g = UN(parts).intersection(gdl)
        g = unary_union([p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > 0.05]) if not g.is_empty else g
        if not g.is_empty: us.append(feat(g.simplify(0.01, preserve_topology=True), n=n))
    out['u_' + k] = us

json.dump(out, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
import os; print({k: len(v) for k, v in out.items()}, os.path.getsize(OUT))
