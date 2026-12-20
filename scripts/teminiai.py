#!/usr/bin/env python3
"""Teminiai sluoksniai iš Lietuvos INSPIRE geoportalo (WFS) → data/tem/<id>.json.gz.

Naudojimas:  python3 scripts/teminiai.py <aplankas su atsisiųstais WFS GeoJSON> data/tem

Atsisiųsti (EPSG:4326, application/json):
  https://www.inspire-geoportal.lt/geoserver/ows?service=WFS&version=2.0.0&request=GetFeature
      &typeNames=<sluoksnis>&outputFormat=application/json&srsName=EPSG:4326
Failų vardai – sluoksnio vardas, kuriame „:“ pakeistas „_“ (pvz. ps_PS.ProtectedSitesCultural.json):
  ps:PS.ProtectedSitesNatureConservation, ps:PS.ProtectedSitesSpecialAreaOfConservation,
  ps:PS.ProtectedSitesSpecialProtectionArea, ps:PS.ProtectedSitesUNESCOWorldHeritage,
  ps:PS.ProtectedSitesCultural, nz:NZ.Flood, pds_22_01:AM.BathingWaters, hh:HH.Event,
  pd:PD.StatisticalDistribution.GRID, us:US.GovernmentalService
Duomenys: VSTT, KPD, AAA, Higienos institutas, Policijos departamentas, Registrų centras, PAGD, ŠMSM ir kt.
"""
import gzip, json, os, re, sys
from shapely.geometry import shape, mapping
from shapely.validation import make_valid

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)


def load(name):
    p = os.path.join(SRC, name.replace(':', '_') + '.json')
    return json.load(open(p, encoding='utf8'))['features']


def rnd(o, d):
    if isinstance(o, float):
        return round(o, d)
    if isinstance(o, (list, tuple)):
        return [rnd(x, d) for x in o]
    return o


def drop_holes(s, minarea):
    from shapely.geometry import Polygon, MultiPolygon
    def one(p):
        return Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area >= minarea])
    if s.geom_type == 'Polygon':
        return one(s)
    if s.geom_type == 'MultiPolygon':
        return MultiPolygon([one(p) for p in s.geoms if p.area >= minarea])
    return s


def geom(g, tol=None, d=5, minhole=None):
    s = shape(g)
    if minhole:
        s = drop_holes(s, minhole)
        s = s.simplify(tol, preserve_topology=False)
        if not s.is_valid:
            s = s.buffer(0)
        tol = None
    if tol and s.geom_type in ('Polygon', 'MultiPolygon', 'LineString', 'MultiLineString'):
        s = s.simplify(tol, preserve_topology=True)
        if not s.is_valid:
            s = make_valid(s)
        if s.geom_type == 'GeometryCollection':
            polys = [x for x in s.geoms if x.geom_type in ('Polygon', 'MultiPolygon')]
            if not polys:
                return None
            from shapely.ops import unary_union
            s = unary_union(polys)
    if s.is_empty:
        return None
    m = mapping(s)
    return {'type': m['type'], 'coordinates': rnd(m['coordinates'], d)}


def point(g):
    s = shape(g)
    if s.geom_type != 'Point':
        s = s.representative_point()
    return {'type': 'Point', 'coordinates': [round(s.x, 5), round(s.y, 5)]}


def lt_name(p):
    t = (p.get('text') or '').strip()
    if (p.get('language') or '').startswith('eng') and ', ' in t:
        t = t.split(', ', 1)[1]
    return t


def short(s, n=500):
    s = (s or '').strip()
    s = re.sub(r'^Steigimo tikslas:\s*', '', s)
    s = s.replace('{', '').replace('}', '').replace('"', '').replace('\xa0', ' ')
    return s if len(s) <= n else s[:n].rsplit(' ', 1)[0] + '…'


def year(p):
    for k in ('date', 'legalfoundationdate'):
        v = p.get(k)
        if v and v != 'None':
            return v[:4]
    return None


def save(name, feats):
    fc = {'type': 'FeatureCollection', 'features': feats}
    raw = json.dumps(fc, ensure_ascii=False, separators=(',', ':')).encode('utf8')
    with gzip.open(os.path.join(OUT, name + '.json.gz'), 'wb', 9) as f:
        f.write(raw)
    print(f'{name}: {len(feats)} objektų, {len(raw)/1e6:.2f} MB → {os.path.getsize(os.path.join(OUT, name + ".json.gz"))/1e6:.2f} MB gz')


def F(g, **p):
    return {'type': 'Feature', 'geometry': g, 'properties': {k: v for k, v in p.items() if v not in (None, '')}}


# ---------- saugomos teritorijos ----------
nc = load('ps:PS.ProtectedSitesNatureConservation')
sav, gpo = [], []
GPO = {'Botaniniai': 'bot', 'Geologiniai': 'geo', 'Geomorfologiniai': 'geom', 'Hidrogeologiniai': 'hgeo',
       'Hidrografiniai': 'hidr', 'Zoologiniai': 'zoo'}
for f in nc:
    p = f['properties']
    pre = re.sub(r'_ProtectedSite.*', '', p['gml_id']).replace('AnnexI_PS_VSTT_', '')
    des = p.get('designation_title') or ''
    base = dict(n=lt_name(p), d=short(p.get('description')), t=(p.get('characterstring') or '').replace('None', '') or None, y=year(p))
    if pre.split('_')[0] in GPO:
        gpo.append(F(point(f['geometry']), k=GPO[pre.split('_')[0]], s='v' if 'state' in des.lower() else 's', **base))
        continue
    if pre in ('FunkcinioPrioritetoZonos', 'BAST', 'PAST'):
        continue
    if pre == 'Parkai':
        k = 'np' if 'national park' in des else 'rp'
    elif pre == 'Rezervatai':
        k = 'rez'
    elif pre.startswith('Biosferos'):
        k = 'bio'
    elif pre == 'Draustiniai':
        k = 'drs' if 'municipality' in des else 'dr'
    else:
        continue
    g = geom(f['geometry'], 0.0001)
    if g:
        sav.append(F(g, k=k, **base))
# didesni – apačioje
sav.sort(key=lambda x: -shape(x['geometry']).area)
save('saugomos', sav)
save('gamtos-paveldas', gpo)

nat = []
for nm, k in (('ps:PS.ProtectedSitesSpecialAreaOfConservation', 'b'), ('ps:PS.ProtectedSitesSpecialProtectionArea', 'p')):
    for f in load(nm):
        p = f['properties']
        g = geom(f['geometry'], 0.0001)
        if g:
            nat.append(F(g, k=k, n=lt_name(p), c=p.get('localid'), d=short(p.get('description'), 600), t=p.get('characterstring')))
save('natura', nat)

un = []
for f in load('ps:PS.ProtectedSitesUNESCOWorldHeritage'):
    p = f['properties']
    un.append(F(geom(f['geometry'], 0.00005), n=lt_name(p), d=short(p.get('description'), 600)))
save('unesco', un)

# ---------- potvyniai ----------
# dideli poligonai su tūkstančiais skylių naršyklėje trikampiuojami klaidingai („vaiduokliniai“ pleištai), todėl:
# skylės < 2e-7 °² išmetamos, plotai suskaidomi 0,1° langeliais, išskaidomi į atskirus poligonus ir pritraukiami prie 1e-5° tinklelio.
import shapely
from shapely.geometry import box as sbox
fl = []
for f in load('nz:NZ.Flood'):
    p = f['properties']
    s = shape(f['geometry'])
    if s.area < 2e-7:
        continue
    s = drop_holes(s, 2e-7).simplify(0.00012, preserve_topology=True)
    if not s.is_valid:
        s = s.buffer(0)
    x0, y0, x1, y1 = s.bounds
    props = dict(r=int(p['returnperiod']), c=1 if 'coastal' in (p.get('description') or '') else None)
    gx = int(x0 * 10)
    while gx / 10 < x1:
        gy = int(y0 * 10)
        while gy / 10 < y1:
            part = s.intersection(sbox(gx / 10, gy / 10, (gx + 1) / 10, (gy + 1) / 10))
            part = shapely.set_precision(part, 1e-5)
            for q in getattr(part, 'geoms', [part]):
                if q.geom_type == 'Polygon' and q.area > 2e-8:
                    m = mapping(q)
                    fl.append(F({'type': 'Polygon', 'coordinates': rnd(m['coordinates'], 5)}, **props))
            gy += 1
        gx += 1
fl.sort(key=lambda x: -x['properties']['r'])  # retesni (didesni) apačioje
save('potvyniai', fl)

# ---------- maudyklos ----------
md = []
for f in load('pds_22_01:AM.BathingWaters'):
    p = f['properties']
    n = (p.get('name') or '').strip()
    md.append(F(point(f['geometry']), n=n.capitalize() if n.isupper() else n, c=p.get('localid')))
save('maudyklos', md)

# ---------- kultūros paveldas ----------
CAT = [
    ('pil', r'piliakaln|pilal|pilies|pilis|^pilių|pilaviet|alkakaln|alkas|alko kaln|kalnas, vadinamas'),
    ('baz', r'bažnyč|koplyč|cerkv|sinagog|vienuolyn|kirch|mečet|kenes|varpin|zakristij|klebonij|altori|maldykl'),
    ('dvr', r'dvar|rūmai|rūmų|palivarkas|oficin|kumetyn|\bvila|ūkvedžio|valdytojo'),
    ('kar', r'partizan|bunker|tremt|slėptuv|žeminė|kalinim|gulag|genocid|nužudyt|sušaudyt|žudyn|\baukų|holokaust|\bgeto\b|\bgetas\b|masinių kapų|karo belaisv|koncentracijos|kautyn|žūties|rezistent|karių palaidojimo|karių kapai|laisvės gynėjų|sukilėli|mūšio vieta'),
    ('kap', r'kapin|kapas|kapai|kapais|kapeli|antkap|pilkap|kapinyn|prancūzkap|švedkap|maro kap|kurgan'),
    ('arc', r'gyvenviet|senovės|radimviet|akmuo|akmens|akmeniu|dubeni|pėdu|stovykl|alkaviet|šventviet'),
    ('pam', r'paminkl|skulptūr|kryžius|koplytstulp|stogastulp|koplytėl|memorial|atminim|biust'),
    ('ind', r'malūn|tilt|stotis|geležinkel|vandentiek|bokštas|fabrik|gamykl|karčiam|pašt|degtin|plytin|\bkalvė|elektrin|švyturys|užtvank|forto|fortas|tvirtov|kareivin|įtvirtin|bateri|parakin'),
    ('sod', r'sodyb|namas|pastatas|gyvenam|svirn|klėt|tvart|kluon|arklid|pirt|kiemas|rūsys|sandėl|ledain'),
    ('urb', r'miesto|senamiest|vietovė|kvartal|gatv|aikšt|urbanist|miestelio'),
    ('prk', r'parkas|parko|sodas|alėja'),
]
CATRE = [(k, re.compile(rx, re.I)) for k, rx in CAT]


def cat(t):
    for k, rx in CATRE:
        if rx.search(t):
            return k
    return 'kt'


pv, seen = [], set()
for f in load('ps:PS.ProtectedSitesCultural'):
    p = f['properties']
    gid = p['gml_id']
    if p.get('namespace') != 'LT.KPD.KVR' or 'apsaugos_zonos' in gid:
        continue
    m = re.search(r'MC=(\d+)', p.get('description') or '')
    code = m.group(1) if m else (p.get('localid') or '')
    if code in seen:
        continue
    seen.add(code)
    t = (p.get('text') or '').strip()
    pv.append(F(point(f['geometry']), n=t, c=code, k=cat(t)))
save('paveldas', pv)

# ---------- įstaigos ir civilinė sauga ----------
SVC = {
    'earlyChildhoodEducation': 'dar', 'childCareService': 'dar', 'primaryEducation': 'mok', 'lowerSecondaryEducation': 'mok',
    'upperSecondaryEducation': 'mok', 'educationNotElsewhereClassified': 'nef', 'postSecondaryNonTertiaryEducation': 'prof',
    'bachelorOrEquivalentEducation': 'aukst', 'doctoralOrEquivalentEducation': 'aukst', 'subsidiaryServicesToEducation': 'svp',
    'administrationForEducation': 'svp', 'education': 'mok',
    'outpatientService': 'amb', 'specializedHospital': 'lig', 'hospitalService': 'lig',
    'fireStation': 'ugn', 'policeService': 'pol', 'rescueStation': 'gelb', 'rescueHelicopterLandingSite': 'heli',
    'publicAdministrationOffice': 'min', 'civilProtectionSite': 'prd', 'siren': 'sir',
}
ist = []
for f in load('us:US.GovernmentalService'):
    p = f['properties']
    k = SVC.get((p.get('servicetype_href') or '').rsplit('/', 1)[-1])
    if not k or not f.get('geometry'):
        continue
    n = (p.get('name') or '').strip()
    if re.fullmatch(r'[0-9a-f-]{30,}', n):
        n = ''
    ist.append(F(point(f['geometry']), k=k, n=n))
save('istaigos', ist)

# ---------- eismo įvykiai ----------
EV = {'collision with an animal': 'gyv', 'collision': 'sus', 'collision with a parked vehicle': 'stov', 'other traffic accidents': 'kt',
      'Collision with an obstacle': 'kl', 'collision with a pedestrian': 'pes', 'rollover': 'apv', 'collision with a bicycle': 'dvi',
      'collision with a motorcycle': 'moto', 'collision with a moped': 'moto', 'collision with a rail vehicle': 'trau'}
ev, other = [], set()
for f in load('hh:HH.Event'):
    p = f['properties']
    c = p.get('characterstring') or ''
    k = EV.get(c)
    if not k:
        other.add(c)
        k = 'kt'
    fat, inj = (int(x) for x in (p.get('value') or '0,0').split(','))
    ev.append(F(point(f['geometry']), k=k, f=fat or None, i=inj or None, t=(p.get('starttime') or '')[:16].replace('T', ' ')))
if other:
    print('Nežinomi eismo įvykių tipai:', other)
save('eismas', ev)

# ---------- gyventojai 1 km gardelėje ----------
gr = []
for f in load('pd:PD.StatisticalDistribution.GRID'):
    p = f['properties']
    v = int(p['value'])
    g = geom(f['geometry'], None, 4)
    if g:
        gr.append(F(g, v=v))
save('gyventojai-1km', gr)
