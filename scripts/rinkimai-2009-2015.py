# Seni rinkimai savivaldybėse (VRK archyvas, 2009–2015) → data/istorija-sav.json ('old' ir mayors[..]['2015']).
# Įvestis: kompaktiškas JSON, surinktas iš archyvas.vrk.lt (vrk_2009_2015_savivaldybes.json):
#   {n:[pavadinimai], e:{raktas:[[sav, aktyvumas%, [[vardoIdx, %, mandatai?]...]]...]}, '2015-merai':[[sav, meras, partijosIdx]]}
# Naudojimas: python3 scripts/rinkimai-2009-2015.py kelias/vrk_2009_2015_savivaldybes.json
import json, sys, re
src = json.load(open(sys.argv[1]))
D = 'data/istorija-sav.json'; d = json.load(open(D))
names = src['n']
def full(s):
    s = s.strip()
    if s.endswith(' r.'): return s[:-3] + ' rajono savivaldybė'
    if s.endswith(' m.'): return s[:-3] + ' miesto savivaldybė'
    return s + ' savivaldybė'
known = set(d['pop']) | set(d['mayors'])
old, miss = {}, set()
for key, rows in src['e'].items():
    for row in rows:
        sav, turn, res = row[0], row[1], row[2]
        n = full(sav)
        if n not in known: miss.add(sav); continue
        out = []
        for r in res:
            if r[1] is None or r[0] == 0: continue
            out.append([names[r[0]], round(r[1], 2)] + ([r[2]] if len(r) > 2 and r[2] is not None else []))
        out.sort(key=lambda r: -r[1])
        old.setdefault(n, {})[key] = {'t': turn, 'r': out}
for sav, mayor, pi in src.get('2015-merai', []):
    n = full(sav)
    if n not in known: miss.add(sav); continue
    d['mayors'].setdefault(n, {})['2015'] = {'name': mayor, 'party': names[pi] if isinstance(pi, int) else pi}
d['old'] = old
d['source'] = (d.get('source') or '') + ' Rinkimai 2009–2015 – VRK archyvas (archyvas.vrk.lt).'
json.dump(d, open(D, 'w'), ensure_ascii=False, separators=(',', ':'))
print('savivaldybių:', len(old), 'rinkimų raktai:', sorted(src['e']), 'nerasta:', sorted(miss))
