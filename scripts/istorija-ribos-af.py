#!/usr/bin/env python3
"""LDK, Lenkijos ir gubernijų ribos iš istorinių GIS duomenų (vietoj atkurtų iš dabartinių sričių ir savivaldybių).
Paleidžiama PO scripts/istorija-ribos.py ir pakeičia data/istorija.json dalį rinkinių.

Šaltiniai (Atlas Fontium, Lenkijos mokslų akademijos Istorijos institutas, https://data.atlasfontium.pl, WFS):
  a__1772_rp_wojewodztwa  – Abiejų Tautų Respublikos vaivadijos apie 1772 m. (S. Litak, „Atlas Kościoła łacińskiego
                            w Rzeczypospolitej Obojga Narodów w XVIII wieku“, KUL, 2006);
  a__1619_rp_wojewodztwa  – vaivadijos apie 1619 m. (oprac. T. Panecki, IH PAN);
  wojewodztwa1, powiaty0  – gubernijos ir apskritys apie 1900 m. (Internetowy Atlas Polski Niepodległej, IH PAN ir VGTU Varšuva);
  a__1816_krolestwo_polskie_wojewodztwa_4326 – Lenkijos Karalystės vaivadijos 1816 m. (Trzebiński, Borkiewicz 1956).
Atsisiuntimas: https://data.atlasfontium.pl/geoserver/ows?service=WFS&version=2.0.0&request=GetFeature
               &typeNames=geonode:<sluoksnis>&outputFormat=application/json&srsName=EPSG:4326  → <aplankas>/<sluoksnis>.json
Naudojimas: python3 scripts/istorija-ribos-af.py <aplankas> data/istorija.json"""
import json, sys
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
import shapely
from shapely.geometry import box

SRC, PATH = sys.argv[1], sys.argv[2]
d = json.load(open(PATH, encoding='utf8'))
L = lambda n: json.load(open(f'{SRC}/{n}.json', encoding='utf8'))['features']
fix = lambda g: g if g.is_valid else g.buffer(0)

def by(feats, key, flt=None):
    out = {}
    for f in feats:
        p = f['properties']
        if flt and not flt(p): continue
        g = fix(shape(f['geometry']))
        out[p[key]] = fix(unary_union([out[p[key]], g])) if p[key] in out else g
    return out

V19 = by(L('a__1619_rp_wojewodztwa'), 'woj', lambda p: p['woj'])
V72 = {k.replace('województwo ', '').replace('starostwo ', ''): v for k, v in by(L('a__1772_rp_wojewodztwa'), 'pal_name').items()}
P19 = {f['properties']['panstwo']: fix(shape(f['geometry'])) for f in L('a__1619_rp_wojewodztwa') if not f['properties']['woj']}
G00 = by(L('wojewodztwa1'), 'wojewodztw', lambda p: p['date_s'].startswith('1900'))
U00 = by(L('powiaty0'), 'nazwa', lambda p: p['date_s'].startswith('1900'))
K16 = by(L('a__1816_krolestwo_polskie_wojewodztwa_4326'), 'wojewodztw')
U = lambda *gs: fix(unary_union([g for g in gs if g is not None]))
memel = shape(d['_memel'][0]['geometry']) if isinstance(d.get('_memel'), list) else None

# ---------- LDK ir Lenkija ----------
LT19 = ['wileńskie', 'trockie', 'żmudzkie', 'nowogrodzkie', 'brzeskie litewskie', 'mińskie', 'mścisławskie', 'witebskie', 'połockie']
LT72 = ['wileńskie', 'trockie', 'żmudzkie', 'nowogródzkie', 'brzeskolitewskie', 'mińskie', 'mścisławskie', 'witebskie', 'połockie']
CROWN19 = [k for k in V19 if k not in LT19 + ['smoleńskie', 'doprackie', 'parnawskie', 'wendeńskie']]
CROWN72 = [k for k in V72 if k not in LT72 + ['inflanckie', 'Księstwo Kurlandzkie', 'ziemia piltyńska']]
RUTH = ['kijowskie', 'wołyńskie', 'bracławskie', 'podlaskie']  # iki 1569 m. – LDK
gdl19 = U(*[V19[k] for k in LT19])
gdl72 = U(*[V72[k] for k in LT72])
crown72 = U(*[V72[k] for k in CROWN72])
# 1772 ir 1793 m. padalijimų linijos – pagal 1900 m. gubernijas, sudarytas iš prijungtų žemių
rus1772_keep0 = U(G00['gubernia kowieńska'], G00['gubernia wileńska'], G00['gubernia grodzieńska'], G00['gubernia mińska'],
                 G00['gubernia suwalska'], G00['gubernia łomżyńska'], G00['gubernia siedlecka'], G00['gubernia wołyńska'])
rus1772_keep = U(rus1772_keep0, box(14, 50, 26.3, 57.5))  # 1772 m. linija – tik rytuose; vakaruose nekarpoma (kitaip – juostelės ties šiaurine siena)
lt1793 = U(G00['gubernia kowieńska'], G00['gubernia wileńska'], G00['gubernia grodzieńska'], G00['gubernia suwalska'], G00['gubernia łomżyńska']).difference(U(U00['dziśnieński'], U00['wilejski']))
austria = G00['Galicja']
prussia00 = U(*[G00[k] for k in G00 if k.startswith('rejencja')])
congress = U(*[G00[k] for k in ['gubernia warszawska', 'gubernia siedlecka', 'gubernia lubelska', 'gubernia radomska', 'gubernia kielecka', 'gubernia płocka',
                               'gubernia łomżyńska', 'gubernia piotrkowska', 'gubernia kaliska', 'gubernia suwalska']])

# 1793 m. Prūsijai – Didžioji Lenkija, Kujavija, Plockas, Dobžinas, Rava, Lenčica, Seradzas, Čenstachava;
# Rusijai – Voluinė be vakarų (Vladimiro, Lucko, Kovelio apskritys), Podolė, Kijevas, Braclavas
PR93 = U(*[V72[k] for k in V72 if any(x in k for x in ['poznań', 'kalisk', 'gnieźn', 'sieradz', 'łęczyc', 'rawsk', 'płock', 'inowrocław', 'brzeskokujaw', 'brzeskie kujaw', 'dobrzyń', 'kujaw'])],
         G00['gubernia kaliska'], G00['gubernia piotrkowska'], G00['gubernia płocka'])
RU93 = U(G00['gubernia wołyńska'].difference(U(U00['włodzimierski'], U00['łucki'], U00['kowelski'])),
         *[V72[k] for k in ['podolskie', 'kijowskie', 'bracławskie'] if k in V72])
# po 1772 m. – ne Lenkijos: Spišas (Austrija nuo 1770), Pamario likučiai, Lauenburgas ir Bytovas (Prūsija)
NOT72 = U(V72.get('spiskie'), box(14, 53.3, 18.3, 55.2))
def nomemel(g):
    return fix(g.difference(memel)) if memel is not None else g

STATES = {
    'g1492': (U(gdl19, V19['smoleńskie'], *[V19[k] for k in RUTH + ['czernihowskie']]), None),
    'g1503': (U(gdl19, V19['smoleńskie'], *[V19[k] for k in RUTH]), None),
    'g1522': (U(gdl19, *[V19[k] for k in RUTH]), None),
    'g1569': (gdl19, U(*[V19[k] for k in CROWN19 if k != 'czernihowskie'])),
    'g1618': (U(gdl19, V19['smoleńskie']), U(*[V19[k] for k in CROWN19])),
    'g1667': (gdl72, crown72),
    'g1772': (gdl72.intersection(rus1772_keep), crown72.difference(U(austria, prussia00, NOT72))),
    'g1793': (gdl72.intersection(rus1772_keep).difference(U(G00['gubernia mińska'].difference(U00['nowogródzki']), G00['gubernia wołyńska'], U00['dziśnieński'], U00['wilejski'])), crown72.difference(U(austria, prussia00, PR93, RU93, NOT72))),
}
# XIV–XV a.: LDK sudaroma iš tų pačių (vėlesnių) istorinių žemių ribų; už 1619 m. žemėlapio ribų (Aukštutinės Okos
# kunigaikštystės, pietų stepės) paliekamas ankstesnis apytikslis plotas
CORE = ['żmudzkie', 'wileńskie', 'trockie', 'nowogrodzkie', 'brzeskie litewskie', 'mińskie', 'połockie', 'witebskie']
EARLY = {
    'g1316': CORE,
    'g1341': CORE + ['podlaskie', 'wołyńskie'],
    'g1356': CORE + ['podlaskie', 'wołyńskie', 'mścisławskie'],
    'g1362': CORE + ['podlaskie', 'wołyńskie', 'mścisławskie', 'kijowskie', 'czernihowskie', 'bełskie'],
    'g1377': CORE + ['podlaskie', 'wołyńskie', 'mścisławskie', 'kijowskie', 'czernihowskie', 'bracławskie', 'podolskie', 'bełskie'],
    'g1392': CORE + ['podlaskie', 'wołyńskie', 'mścisławskie', 'kijowskie', 'czernihowskie', 'bracławskie', 'podolskie', 'smoleńskie'],
    'g1430': CORE + ['podlaskie', 'wołyńskie', 'mścisławskie', 'kijowskie', 'czernihowskie', 'bracławskie', 'smoleńskie'],
}
foot19 = U(*V19.values(), *P19.values())
for k, names in EARLY.items():
    old = [f for f in d[k] if f['properties'].get('lt') == 1]
    outside = fix(shape(old[0]['geometry'])).difference(foot19) if old else None
    STATES[k] = (U(*[V19[n] for n in names], outside), None)
# 1492 m. – dar ir Aukštutinės Okos kunigaikštystės (iš ankstesnio apytikslio ploto)
old92 = [f for f in d['g1492'] if f['properties'].get('lt') == 1]
if old92:
    STATES['g1492'] = (U(STATES['g1492'][0], fix(shape(old92[0]['geometry'])).difference(foot19)), None)

# Pietų stepės – tik į rytus nuo Dniestro (pagal upę, Natural Earth 10m, viešas domenas), ne tiesia linija
from shapely.geometry import Polygon
from shapely.ops import linemerge
riv = json.load(open(f'{SRC}/../rivers.geojson', encoding='utf8'))['features']
dn = linemerge(unary_union([shape(f['geometry']) for f in riv if f['properties'].get('name') == 'Dniester']))
dn = max(getattr(dn, 'geoms', [dn]), key=lambda l: l.length)
cs = list(dn.coords)
if cs[0][1] < cs[-1][1]: cs = cs[::-1]          # nuo aukštupio (šiaurės vakarų) iki žiočių
west_dn = fix(Polygon(cs + [(cs[-1][0] - 0.3, cs[-1][1] - 1.5), (20, 44), (20, 52), (cs[0][0], 52)]))
land = U(*[shape(f['geometry']).buffer(0) for f in json.load(open(f'{SRC}/../land.geojson', encoding='utf8'))['features']
          if shape(f['geometry']).intersects(box(20, 44, 40, 60))]).intersection(box(20, 44, 40, 60))
for k in list(EARLY) + ['g1492']:
    gdl, pol = STATES[k]
    south = box(20, 44, 33, 48.6)
    gdl = fix(gdl.difference(west_dn.intersection(south)))
    # jei LDK siekė Juodąją jūrą – pietinė stepė iki pat Dniestro (be tiesios linijos)
    if gdl.intersects(box(30.2, 46.3, 31.2, 46.9)):
        steppe = box(28.3, 45.8, 31.4, 48.3).difference(west_dn).difference(foot19).intersection(land)
        gdl = U(gdl, steppe)
    g2 = fix(gdl.buffer(0.01).buffer(-0.01))
    g2 = U(*[Polygon(q.exterior, [r for r in q.interiors if Polygon(r).area > 0.02]) for q in getattr(g2, 'geoms', [g2])])
    STATES[k] = (g2, pol)

# Lenkijos Karalystė XIV–XVI a. – iš tų pačių 1619 m. vaivadijų (be Mazovijos lenų, Ordino Prūsijos ir LDK žemių)
PBASE = ['krakowskie', 'sandomierskie', 'lubelskie', 'łęczyckie', 'sieradzkie', 'kaliskie', 'poznańskie', 'inowrocławskie', 'brzeskie kujawskie', 'ziemia dobrzyńska', 'ruskie']
RPRUS = ['pomorskie', 'chełmińskie', 'malborskie', 'warmińskie']
MAZ = ['mazowieckie', 'płockie', 'rawskie']
POL = {'g1362': PBASE, 'g1377': PBASE, 'g1392': PBASE + ['bełskie'], 'g1430': PBASE + ['bełskie', 'podolskie', 'starostwo spiskie'],
       'g1492': PBASE + ['bełskie', 'podolskie', 'starostwo spiskie'] + RPRUS, 'g1503': PBASE + ['bełskie', 'podolskie', 'starostwo spiskie'] + RPRUS,
       'g1522': PBASE + ['bełskie', 'podolskie', 'starostwo spiskie'] + RPRUS + MAZ}
for k, names in POL.items():
    STATES[k] = (STATES[k][0], U(*[V19[n] for n in names]))

TOL = 0.002
def clean(g, w=0.015, minarea=0.03):
    # skirtingų šaltinių ribų nesutapimo juostelės ir mažos salelės
    g = fix(g).buffer(-w).buffer(w)
    parts = [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area >= minarea]
    return fix(unary_union(parts)) if parts else g
def adjoin(pol, gdl, gdl_s, w=0.03):
    # kur Lenkija liečiasi su LDK, užpildomas tarpas iki supaprastintos LDK ribos
    touch = pol.buffer(w).intersection(gdl.buffer(w))
    return fix(U(pol, touch).difference(gdl_s))
def F(g, **p):
    g = shapely.set_precision(fix(g).simplify(TOL, preserve_topology=True), 1e-4)
    return {'type': 'Feature', 'geometry': mapping(g), 'properties': p}

for k, (gdl, pol) in STATES.items():
    old = d.get(k) or []
    keep = [f for f in old if f['properties'].get('lt') == 0]
    gdl = clean(nomemel(gdl), 0.005, 0.005)
    feats = [F(gdl, n='LDK', lt=1, src='af')]
    gdl_s = shape(feats[0]['geometry'])
    if pol is not None:
        feats.append(F(adjoin(clean(pol.difference(gdl)), gdl, gdl_s, 0.06), n='Lenkijos Karalystė', lt=2, src='af'))
    else:
        oldpl = [f for f in old if f['properties'].get('lt') == 2]
        for f in oldpl:  # ankstesnė (apytikslė) Lenkija – be LDK ploto
            feats.append(F(adjoin(clean(fix(shape(f['geometry'])).difference(gdl)), gdl, gdl_s, 0.18), **f['properties']))
    d[k] = feats + keep

# ---------- LDK vidiniai padaliniai ----------
N19 = {'wileńskie': 'Vilniaus vaivadija', 'trockie': 'Trakų vaivadija', 'żmudzkie': 'Žemaitijos seniūnija', 'nowogrodzkie': 'Naugarduko vaivadija',
       'brzeskie litewskie': 'Brastos vaivadija', 'mińskie': 'Minsko vaivadija', 'mścisławskie': 'Mstislavlio vaivadija', 'witebskie': 'Vitebsko vaivadija',
       'połockie': 'Polocko vaivadija', 'smoleńskie': 'Smolensko vaivadija'}
N72 = {'wileńskie': 'Vilniaus vaivadija', 'trockie': 'Trakų vaivadija', 'żmudzkie': 'Žemaitijos seniūnija', 'nowogródzkie': 'Naugarduko vaivadija',
       'brzeskolitewskie': 'Brastos vaivadija', 'mińskie': 'Minsko vaivadija', 'mścisławskie': 'Mstislavlio vaivadija', 'witebskie': 'Vitebsko vaivadija', 'połockie': 'Polocko vaivadija'}
# iki 1566 m. reformos – žemės ir kunigaikštystės; ribos – apytiksliai pagal 1619 m. vaivadijas
OLDN = {'wileńskie': 'Vilniaus vaivadija', 'trockie': 'Trakų vaivadija', 'żmudzkie': 'Žemaitijos seniūnija', 'nowogrodzkie': 'Naugarduko žemė',
        'brzeskie litewskie': 'Brastos žemė', 'mińskie': 'Minsko žemė', 'mścisławskie': 'Mstislavlio kunigaikštystė', 'witebskie': 'Vitebsko žemė',
        'połockie': 'Polocko žemė', 'smoleńskie': 'Smolensko žemė', 'kijowskie': 'Kijevo vaivadija', 'wołyńskie': 'Voluinės žemė',
        'bracławskie': 'Braclavo žemė (Rytų Podolė)', 'podlaskie': 'Palenkės žemė', 'czernihowskie': 'Černigovo ir Seversko žemės'}

def units(src, names, extent):
    out = []
    for k, n in names.items():
        if k not in src: continue
        g = clean(nomemel(src[k]).intersection(extent), 0.01, 0.02)
        if g.area > 0.3 * src[k].area or g.area > 0.6: out.append(F(g, n=n))
    return out

EARLYN = dict(OLDN, bełskie='Belzo žemė', wileńskie='Vilniaus kunigaikštystė', trockie='Trakų kunigaikštystė', żmudzkie='Žemaitija',
              podolskie='Podolė', mścisławskie='Mstislavlio kunigaikštystė', smoleńskie='Smolensko kunigaikštystė')
for k in EARLY:
    d['u_' + k] = units(V19, EARLYN if int(k[1:]) < 1413 else dict(OLDN, podolskie='Podolė'), shape(d[k][0]['geometry']).buffer(0.005))
for k in ['g1492', 'g1503', 'g1522']:
    d['u_' + k] = units(V19, OLDN, shape(d[k][0]['geometry']).buffer(0.01))
for k in ['g1569', 'g1618']:
    d['u_' + k] = units(V19, N19, shape(d[k][0]['geometry']).buffer(0.01))
for k in ['g1667', 'g1772', 'g1793']:
    d['u_' + k] = units(V72, N72, shape(d[k][0]['geometry']).buffer(0.01))

# ---------- gubernijos ----------
def gfeat(g, n): return F(g, n=n)
prus = lambda key: [f for f in d[key] if 'Klaipėdos' in f['properties']['n']]
courland = U(V72['Księstwo Kurlandzkie'], V72['ziemia piltyńska'])
kov, vil, gro, mi = G00['gubernia kowieńska'], G00['gubernia wileńska'], G00['gubernia grodzieńska'], G00['gubernia mińska']
suv, lom = G00['gubernia suwalska'], G00['gubernia łomżyńska']
base = [gfeat(kov, 'Kauno gubernija'), gfeat(vil, 'Vilniaus gubernija'), gfeat(gro, 'Gardino gubernija'), gfeat(mi, 'Minsko gubernija'),
        gfeat(courland.difference(kov), 'Kuršo gubernija')]
d['_gub1867'] = base + [gfeat(suv, 'Suvalkų gubernija (Lenkijos Karalystė)'), gfeat(lom, 'Lomžos gubernija (Lenkijos Karalystė)')] + prus('_gub1867')
d['_gub1843'] = base + [gfeat(U(suv, lom), 'Augustavo gubernija (Lenkijos Karalystė)')] + prus('_gub1843')
lida, disna, vileyka = U00['lidzki'], U00['dziśnieński'], U00['wilejski']
aug16 = K16['Suwałki']  # Augustavo vaivadija (centras Suvalkai)
d['_gub1795'] = [gfeat(U(kov, vil).difference(U(disna, vileyka, lida)), 'Lietuvos (nuo 1801 m. Vilniaus) gubernija'),
                 gfeat(U(gro, lida), 'Gardino gubernija'), gfeat(U(mi, disna, vileyka), 'Minsko gubernija'),
                 gfeat(aug16, 'Užnemunė'),
                 gfeat(courland.difference(kov), 'Kuršo gubernija')] + prus('_gub1795')


# ---------- Mindaugo laikų Lietuva (XIII a. vidurys) ----------
# Pagal VLE (E. Gudavičius „Mindaugas“, „Mindaugo Lietuva“, „Nalšia“): Mindaugo valdžią pripažino Nalšios, Deltuvos, Upytės,
# Neries žemės ir dalis žemaičių; Juodoji Rusia (Naugardukas, Gardinas, Valkaviskas, Slanimas) – jo sūnaus Vaišvilko ir vasalų valda;
# įtakoje – Sūduva, Nadruva, Skalva (1253 m. jų dalis ir Vakarų Žemaitija užrašytos Livonijos ordinui).
# XIII a. žemių ribos nežinomos tiksliai – rodomos pagal XIX a. apskritis (Atlas Fontium, ~1900), ne pagal dabartines ribas.
M13 = {'Lietuvos žemė (Mindaugo domenas)': ['kowienski', 'trocki', 'wileński', 'lidzki'],
       'Deltuva': ['wiłkomierski'], 'Upytė': ['poniewski'], 'Nalšia': ['święciański', 'oszmiański', 'nowoaleksandrowski'],
       'Žemaitija (dalis pavaldi)': ['rossienski', 'telszewski', 'szawelski'],
       'Juodoji Rusia (Vaišvilko ir vasalų valda)': ['grodzieński', 'nowogródzki', 'słonimski', 'wołkowyski']}
lt13 = clean(nomemel(U(*[U00[u] for us in M13.values() for u in us])), 0.005, 0.005)
old = d['g1263']
d['g1263'] = [F(lt13, n='LDK', lt=1, src='af')]
d['g1263'] += [F(clean(fix(shape(f['geometry'])).difference(lt13)), **f['properties']) for f in old if f['properties'].get('lt') == 2]
sud = U(*[U00[u] for u in ['kalwaryjski', 'maryampolski', 'władysławowski', 'wiłkowyszki', 'sejneński', 'suwalski']])
nadr = G00['rejencja gąbińska'].intersection(box(20.9, 54.3, 23.5, 55.4)).difference(memel) if memel is not None else None
d['g1263'] += [F(clean(sud.difference(lt13), 0.005, 0.01), n='Sūduva (Mindaugo įtakoje)', lt=3)]
d['g1263'] += [f for f in old if f['properties'].get('lt') == 0]
d['u_g1263'] = [F(clean(nomemel(U(*[U00[u] for u in us])), 0.005, 0.005), n=n) for n, us in M13.items()]

# ---------- 1918–1920 m.: šiaurinė siena dar ne dabartinė (1921 m. arbitražas su Latvija), Palanga – Latvijos ----------
NORTH = box(20.5, 55.75, 26.0, 57.0)
for k in ('1918', '1920'):
    for f in d[k]:
        if f['properties'].get('lt') == 1:
            g = fix(shape(f['geometry']))
            g = U(g.difference(NORTH), kov.intersection(NORTH))
            g = clean(nomemel(g), 0.003, 0.003)
            f['geometry'] = F(g)['geometry']
            f['properties']['note'] = (f['properties'].get('note', '') + ' Šiaurinė siena – kaip Kauno ir Kuršo gubernijų (iki 1921 m. arbitražo su Latvija), Palanga dar Latvijos.').strip()

# ---------- LDK ir Lenkijos valdovui pavaldžios kunigaikštystės Latvijoje ir Estijos pietuose ----------
cour19 = P19['Księstwo Kurlandii i Semigalii']
liv19 = U(V19['wendeńskie'], V19['parnawskie'], V19['doprackie'])
prus19 = U(P19['Prusy Książęce'], memel) if memel is not None else P19['Prusy Książęce']
COUR = 'Kuršo ir Žiemgalos kunigaikštystė (vasalas)'
MAZV = (U(*[V19[n] for n in MAZ]), 'Mazovijos kunigaikštystė (Lenkijos lenas, iki 1526 m.)')
VAS = {
    'g1362': [MAZV], 'g1377': [MAZV], 'g1392': [MAZV], 'g1430': [MAZV], 'g1492': [MAZV], 'g1503': [MAZV],
    'g1522': [(prus19, 'Prūsijos kunigaikštystė (Lenkijos lenas nuo 1525 m.)')],
    'g1561': [(cour19, 'Kuršo ir Žiemgalos kunigaikštystė (LDK vasalas)'), (liv19, 'Livonijos kunigaikštystė (LDK valda)'), (prus19, 'Prūsijos kunigaikštystė (Lenkijos lenas)')],
    'g1569': [(cour19, COUR), (liv19, 'Livonijos kunigaikštystė (bendra LDK ir Lenkijos valda)'), (prus19, 'Prūsijos kunigaikštystė (Lenkijos lenas)')],
    'g1618': [(cour19, COUR), (V72['inflanckie'], 'Inflantai – Livonijos dalis (bendra valda, po 1629 m.)'), (prus19, 'Prūsijos kunigaikštystė (Lenkijos lenas iki 1657 m.)')],
    'g1667': [(V72['Księstwo Kurlandzkie'], COUR), (V72['ziemia piltyńska'], 'Piltenės kraštas (ATR)'), (V72['inflanckie'], 'Inflantų vaivadija (bendra LDK ir Lenkijos valda)')],
    'g1772': [(V72['Księstwo Kurlandzkie'], COUR), (V72['ziemia piltyńska'], 'Piltenės kraštas (ATR)')],
    'g1793': [(V72['Księstwo Kurlandzkie'], COUR), (V72['ziemia piltyńska'], 'Piltenės kraštas (ATR)')],
}
import copy
d['g1561'] = copy.deepcopy(d['g1522']); d['u_g1561'] = copy.deepcopy(d['u_g1522'])
for k, vs in VAS.items():
    taken = U(*[fix(shape(f['geometry'])) for f in d[k] if f['properties'].get('lt') in (1, 2)])
    d[k] = [f for f in d[k] if f['properties'].get('lt') != 3]
    d[k] += [F(clean((g if 'Prūsijos' in n else nomemel(g)).difference(taken), 0.005, 0.01), n=n, lt=3) for g, n in vs]


# ---------- padalijimai: kam atiteko prarastos žemės (lt=4, pw: ru/pr/au) ----------
def poly(k, lt):
    fs = [f for f in d[k] if f['properties'].get('lt') == lt]
    return fix(shape(fs[0]['geometry'])) if fs else None
def part(g, pw, n):
    g = clean(g, 0.004, 0.08)
    return F(g, n=n, lt=4, pw=pw) if not g.is_empty else None
g67, p67 = poly('g1667', 1), poly('g1667', 2)
g72, p72 = poly('g1772', 1), poly('g1772', 2)
g93, p93 = poly('g1793', 1), poly('g1793', 2)
inf = V72['inflanckie']
L1 = [part(U(g67.difference(g72), inf), 'ru', 'Atiteko Rusijai (1772)'),
      part(U(p67.difference(p72).intersection(austria.buffer(0.05)), V72.get('spiskie')), 'au', 'Atiteko Austrijai (1772; Spišas – 1770)'),
      part(p67.difference(p72).difference(austria.buffer(0.05)), 'pr', 'Atiteko Prūsijai (1772)')]
lost72 = U(g72, p72).difference(U(g93, p93))
east = U(G00['gubernia mińska'], G00['gubernia wołyńska'], U00['dziśnieński'], U00['wilejski'], box(25.3, 44, 40, 52.2))
L2 = [part(lost72.intersection(east), 'ru', 'Atiteko Rusijai (1793)'), part(lost72.difference(east), 'pr', 'Atiteko Prūsijai (1793)')]
for k, ls in (('g1772', L1), ('g1793', L2)):
    d[k] = [f for f in d[k] if f['properties'].get('lt') != 4] + [x for x in ls if x]
# 1795 m. – trečiasis padalijimas: kaip pasidalyta likusi ATR (apytiksliai, pagal vėlesnes gubernijas)
rest = U(g93, p93)
grod_pr = U(U00['białostocki'], U00['bielski'], U00['sokólski'])
pr95 = rest.intersection(U(G00['gubernia suwalska'], G00['gubernia łomżyńska'], G00['gubernia płocka'], G00['gubernia warszawska'], G00['gubernia kaliska'],
                           G00['gubernia piotrkowska'], grod_pr))
au95 = rest.intersection(U(G00['gubernia radomska'], G00['gubernia kielecka'], G00['gubernia lubelska'], G00['gubernia siedlecka'], austria)).difference(pr95)
ru95 = rest.difference(U(pr95, au95))
d['g1795'] = [x for x in [part(rest.intersection(pr95), 'pr', 'Atiteko Prūsijai (1795)'), part(rest.intersection(au95), 'au', 'Atiteko Austrijai (1795)'),
              part(ru95, 'ru', 'Atiteko Rusijai (1795)'), part(V72['Księstwo Kurlandzkie'], 'ru', 'Kuršo kunigaikštystė – Rusijai (1795)')] if x]
d['g1795'] += [f for f in d['g1793'] if f['properties'].get('lt') == 0]
d['u_g1795'] = []

# ---------- sukilimai: sukilėlių valdytos teritorijos ir veiksmų zonos (lt=5, apytiksliai) ----------
import copy
d['g1794'] = copy.deepcopy([f for f in d['g1793'] if f['properties'].get('lt') != 4]) + [F(clean(rest, 0.01, 0.05), n='Sukilėlių valdžioje (1794 m. balandis–lapkritis)', lt=5)]
d['u_g1794'] = copy.deepcopy(d['u_g1793'])
K16all = U(*K16.values())
d['1831'] = copy.deepcopy(d['1815']) + [
    F(clean(U(*[U00[u] for u in ['rossienski', 'telszewski', 'szawelski', 'poniewski', 'wiłkomierski', 'kowienski', 'święciański', 'trocki']]), 0.005, 0.02),
      n='Sukilėlių kontroliuota Lietuvoje (1831 m. balandis–birželis, apytiksliai)', lt=5),
    F(clean(K16all, 0.005, 0.02), n='Lenkijos Karalystė – sukilėlių valdžioje (1830 XI–1831 IX)', lt=5)]
d['1863'] = copy.deepcopy(d['1880']) + [
    F(clean(U(*[U00[u] for u in ['rossienski', 'telszewski', 'szawelski', 'poniewski', 'wiłkomierski', 'kowienski', 'trocki', 'święciański', 'lidzki']], G00['gubernia suwalska']), 0.005, 0.02),
      n='Partizaninio karo zona Lietuvoje (1863–1864, apytiksliai)', lt=5)]


# ---------- okupacija: Lietuvos TSR siena (1944–1990) ir partizanų sritys (1946–1953) ----------
lt40 = [f for f in d['1940'] if f['properties'].get('lt') == 1]
if lt40 and memel is not None:
    d['lssr'] = [F(clean(U(fix(shape(lt40[0]['geometry'])), memel), 0.002, 0.002), n='Lietuvos TSR (okupuota Lietuva)', lt=1)]
# Sritys ir apygardos – pagal VLE („Sritis“, „Pietų Lietuvos sritis“); ribos apytikslės, sudėtos iš dabartinių savivaldybių
# (partizanų apygardos rėmėsi tarpukario apskritimis, kurių skaitmeninių ribų neturime)
SAV = {f['properties']['name']: fix(shape(f['geometry'])) for f in json.load(open('data/savivaldybes.json', encoding='utf8'))['features']}
def S(*names): return U(*[SAV[n + (' savivaldybė' if not n.endswith('savivaldybė') else '')] for n in names])
PART = [
    ('Jūros (Vakarų Lietuvos) sritis – Kęstučio, Prisikėlimo, Žemaičių apygardos',
     S('Telšių rajono', 'Plungės rajono', 'Mažeikių rajono', 'Rietavo', 'Kretingos rajono', 'Skuodo rajono', 'Akmenės rajono', 'Raseinių rajono', 'Tauragės rajono',
       'Šilalės rajono', 'Jurbarko rajono', 'Kelmės rajono', 'Šiaulių rajono', 'Šiaulių miesto', 'Radviliškio rajono', 'Joniškio rajono', 'Pakruojo rajono', 'Kėdainių rajono')),
    ('Kalnų (Šiaurės rytų Lietuvos) sritis – Vyčio, Algimanto, Didžiosios Kovos, Vytauto apygardos',
     S('Panevėžio rajono', 'Panevėžio miesto', 'Pasvalio rajono', 'Biržų rajono', 'Kupiškio rajono', 'Rokiškio rajono', 'Anykščių rajono', 'Utenos rajono', 'Zarasų rajono',
       'Molėtų rajono', 'Ignalinos rajono', 'Visagino', 'Ukmergės rajono', 'Jonavos rajono', 'Širvintų rajono', 'Švenčionių rajono')),
    ('Nemuno (Pietų Lietuvos) sritis – Dainavos ir Tauro apygardos',
     S('Alytaus rajono', 'Alytaus miesto', 'Lazdijų rajono', 'Varėnos rajono', 'Druskininkų', 'Prienų rajono', 'Birštono', 'Marijampolės', 'Kalvarijos', 'Kazlų Rūdos',
       'Vilkaviškio rajono', 'Šakių rajono'))]
# 2026-12-25: apygardų ribos – atsektos iš LGGRTC partizanų apygardų žemėlapio (genocid.lt), spalvų segmentacija – /home/claude/part2 (fit.py, seg.py, vec.py)
d['_partizanai'] = json.load(open('scripts/partizanai-apygardos.geojson', encoding='utf8'))['features']

json.dump(d, open(PATH, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
for k in list(STATES) + ['_gub1795', '_gub1843', '_gub1867']:
    print(k, [f['properties']['n'] for f in d[k] if f['properties'].get('lt') != 0][:12], len(d.get('u_' + k, [])))
