#!/usr/bin/env python3
"""Istorinis režimas: savivaldybių gyventojai pagal metus (VDA, 1996–dabar) ir merai pagal kadencijas (VRK) → data/istorija-sav.json.
Merai: 2019–2023 ir 2023–2027 kadencijų rinkimų nugalėtojai (data/rinkimai/*-savivalda.json.gz), dabartinis – data/valdzia.json.
Tarybos – data/tarybos.json (councils2019, councils)."""
import gzip, json
full = lambda n: n.replace(' m. sav.', ' miesto savivaldybė').replace(' r. sav.', ' rajono savivaldybė').replace(' sav.', ' savivaldybė')
d = json.load(gzip.open('data/stat/t/s3r167_m3010214_lt.json.gz'))
tot = d['dims'][0]['v'].index('Miestas ir kaimas')
pop = {}
for c, k, p, v, *_ in d['rows']:
    if k != tot or v is None: continue
    n = d['tn'][d['codes'][c]]
    if not n.endswith('sav.'): continue
    pop.setdefault(full(n), {})[d['per'][p]] = round(v)
cap = lambda s: ' '.join(w if not w.isupper() else '-'.join(x.capitalize() for x in w.split('-')) for w in s.split())
mayors = {}
for y in ('2019', '2023'):
    e = json.load(gzip.open(f'data/rinkimai/{y}-savivalda.json.gz'))
    for n, r in e['sav'].items():
        if r.get('won') is None: continue
        c = e['cands'][r['won']]
        mayors.setdefault(n, {})[y] = {'name': cap(c['n']), 'party': c.get('pf') or c.get('p'), 'round': r.get('wonRound')}
cur = json.load(open('data/valdzia.json'))['mayors']
for n, m in cur.items(): mayors.setdefault(n, {})['now'] = {'name': m['name'], 'party': m.get('party'), 'since': m.get('since')}
out = {'source': 'Gyventojai – VDA (nuolatiniai gyventojai metų pradžioje, dabartinėmis ribomis); merai – VRK rinkimų rezultatai; dabartiniai – data/valdzia.json',
       'pop': pop, 'mayors': mayors}
json.dump(out, open('data/istorija-sav.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(pop), len(mayors), pop['Kauno miesto savivaldybė'].get('1996'), mayors['Kauno miesto savivaldybė'])
