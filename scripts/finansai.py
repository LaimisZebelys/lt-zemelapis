#!/usr/bin/env python3
"""Savivaldybių biudžetai ir valdžios sektoriaus finansai → data/finansai.json.
Šaltiniai (VDA, Lietuvos duomenų portalas, CC BY 4.0):
  savivaldybėms – data/stat/t/s7r248 (išlaidos pagal COFOG) ir s7r249 (pajamos), jau parsiųstos stat-update.py;
  valstybei – S7R229_M2040214 (valdžios sektoriaus išlaidos pagal COFOG) ir S7R268_M2040217 (pajamos ir išlaidos, ketvirčiai).
Naudojimas: python3 scripts/finansai.py data/finansai.json
"""
import gzip, json, sys, urllib.request, collections
H = {'User-Agent': 'curl/8.5.0', 'Content-Type': 'application/json'}
TB = 'https://api.dataportal.gov.lt/v1/data/organizations/188600177/tables'
def export(t):
    b = urllib.request.urlopen(urllib.request.Request(f'{TB}/{t}/export?format=ndjson', data=b'{}', headers=H), timeout=900).read()
    return [json.loads(l) for l in b.decode().splitlines() if l.strip()]
def full(n):  # „Kauno m. sav.“ → „Kauno miesto savivaldybė“
    return n.replace(' m. sav.', ' miesto savivaldybė').replace(' r. sav.', ' rajono savivaldybė').replace(' sav.', ' savivaldybė')
YEARS = 6
def stat(t):
    d = json.load(gzip.open(f'data/stat/t/{t}.json.gz'))
    years = sorted(d['per'])[-YEARS:]
    out = collections.defaultdict(lambda: collections.defaultdict(dict))
    for row in d['rows']:
        c, k, p, v = row[:4]
        code = d['codes'][c]; y = d['per'][p]
        if y not in years or v is None: continue
        name = d['tn'][code]
        if code == '00': name = 'Lietuva'
        elif not name.endswith('sav.'): continue
        out[full(name) if name != 'Lietuva' else name][y][d['dims'][0]['v'][k]] = round(v)
    return out, years
exp, ye = stat('s7r248_m2040203_lt'); rev, yr = stat('s7r249_m2040204_lt')
sav = {n: {'exp': exp[n], 'rev': rev.get(n, {})} for n in exp}
print(len(sav), 'savivaldybių', ye[-1], list(sav)[:3])
# valstybė
cof = export('s7r229_m2040214_lt')
gov = collections.defaultdict(lambda: collections.defaultdict(dict))
for r in cof:
    k = r['valstybes_funkciju_klasifikatorius_cofog_kodas']
    if r['sandoris'] != 'Išlaidos iš viso' or len(k) > 5 or r['s7r229'] is None: continue
    if r['institucinis_sektorius'] not in ('Valdžios sektorius', 'Centrinė valdžia'): continue
    sec = 'all' if r['institucinis_sektorius'] == 'Valdžios sektorius' else 'central'
    gov[sec][r['laikotarpis']][r['valstybes_funkciju_klasifikatorius_cofog']] = r['s7r229']
gy = sorted(gov['all'])[-YEARS:]
gov = {s: {y: v[y] for y in gy if y in v} for s, v in gov.items()}
pi = export('s7r268_m2040217_lt')
KEEP = {'OTR': 'Pajamos iš viso', 'OTE': 'Išlaidos iš viso', 'B9': 'Perteklius (+) / deficitas (–)', 'D211R': 'PVM', 'D51R': 'Pajamų ir pelno mokesčiai',
        'D61': 'Socialinio draudimo įmokos', 'D21R': 'Gaminių mokesčiai (PVM, akcizai ir kt.)', 'D1': 'Darbo užmokestis (valdžios darbuotojai)',
        'D62': 'Socialinės išmokos (pensijos, pašalpos)', 'P5': 'Investicijos', 'D41P': 'Palūkanos už skolą'}
tot = collections.defaultdict(lambda: collections.defaultdict(float)); nq = collections.Counter()
for r in pi:
    p = r['laikotarpis']
    if r['institucinis_sektorius'] != 'Valdžios sektorius' or r['sandoris_kodas'] not in KEEP or r['s7r268'] is None or 'K' not in p: continue
    tot[p[:4]][KEEP[r['sandoris_kodas']]] += r['s7r268']; nq[(p[:4], r['sandoris_kodas'])] += 1
full_years = sorted(y for y in tot if nq[(y, 'OTR')] == 4)[-YEARS:]
flows = {y: {k: round(v, 1) for k, v in tot[y].items()} for y in full_years}
print('valstybė', gy[-1], full_years[-1], flows[full_years[-1]])
out = {'source': 'Valstybės duomenų agentūra (Lietuvos duomenų portalas, CC BY 4.0): savivaldybių biudžetų pajamos ir išlaidos (tūkst. EUR); valdžios sektoriaus išlaidos pagal funkcijas (COFOG) ir pajamos bei išlaidos (mln. EUR).',
       'sav': sav, 'gov': {'cofog': gov, 'flows': flows}}
json.dump(out, open(sys.argv[1], 'w'), ensure_ascii=False, separators=(',', ':'))
import os; print('ok', os.path.getsize(sys.argv[1]))
