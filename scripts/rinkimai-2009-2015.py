# Seni rinkimai (2009–2015) savivaldybių lygiu iš VRK archyvo (archyvas.vrk.lt), surinkto naršyklėje.
# Įvestis: vrk_archyvas_2008_2015.json – {raktas: [{n: "Akmenės rajono", s: [suvestinė...], r: [[pavadinimas, balsai, %, mandatai]...]}]}
#   ir '2015-merai': [[ "1. Akmenės rajono", kandidatas, partija ], ...] (išrinktieji merai).
# Išvestis:
#   data/rinkimai/2015-savivalda.json.gz, 2011-savivalda, 2014-prezidentas, 2009-prezidentas, 2014-ep, 2009-ep
#     (tas pats formatas kaip naujesni – rinkimų režimas ir istorija juos rodo savivaldybių lygiu);
#   data/rinkimai/rinkimai.json – papildomas sąrašas;
#   data/istorija-sav.json – 'old' (santrauka kortelei istorijos režime) ir mayors[..]['2015'].
# Seimo 2008 ir 2012 m. rezultatai archyve – tik pagal tuometes apygardas (kitos ribos), todėl neįtraukti.
# Naudojimas: python3 scripts/rinkimai-2009-2015.py kelias/vrk_archyvas_2008_2015.json
import json, sys, re, gzip, collections, importlib.util, os

src = json.load(open(sys.argv[1], encoding='utf-8'))
R = 'data/rinkimai/'
# partijų trumpiniai – kaip scripts/rinkimai-vrk-kurimas.py, papildyta senomis partijomis
ABBR = [('socialdemokratų darbo', 'LSDDP'), ('socialdemokrat', 'LSDP'), ('Tėvynės sąjunga', 'TS-LKD'), ('Liberalų ir centro', 'LiCS'), ('Liberalų sąjūdis', 'LS'), ('liberalų sąjūdis', 'LS'),
        ('valstiečių ir žaliųjų', 'LVŽS'), ('valstiečių liaudininkų', 'LVLS'), ('lenkų rinkimų akcija', 'LLRA-KŠS'), ('Tomaševskio', 'LLRA-KŠS'), ('Naujoji sąjunga', 'NSSL'),
        ('Tautos prisikėlimo', 'TPP'), ('Darbo partija', 'DP'), ('regionų partija', 'LRP'), ('žaliųjų partija', 'LŽP'), ('Tvarka ir teisingumas', 'TT'), ('Centro partija', 'LCP'),
        ('centro partija', 'LCP'), ('Rusų aljansas', 'RA'), ('Drąsos kelias', 'DK'), ('Respublikonų', 'RP'), ('Krikščionių partija', 'KP'), ('Kartų solidarumo', 'KSS'), ('laisvės sąjunga', 'LLS'), ('Lietuvos sąrašas', 'PLS')]
def ab(name):
    n = re.sub(r'^\d+\.\s*', '', name or '').strip()
    for k, v in ABBR:
        if k.lower() in n.lower(): return v
    return n
cap = lambda s: ' '.join(w.capitalize() if w.isupper() and len(w) > 1 else w for w in s.split())
num = lambda x: int(str(x).replace(' ', '').replace('\xa0', '') or 0)
def regvot(s):
    t = next(i for i, x in enumerate(s) if ',' in str(x))  # pirmas procentas – aktyvumas
    return num(s[t - 2]), num(s[t - 1])
FIX = {'Palangos': 'Palangos miesto', 'Vilniaus miesto ir užsienio': 'Vilniaus miesto'}
def sav(n):
    n = re.sub(r'^\d+\.\s*', '', n).strip(); return FIX.get(n, n) + ' savivaldybė'
rows = lambda k: [x for x in src.get(k, []) if isinstance(x, dict)]
good = lambda r: [x for x in r if x[1] and x[0] not in ('apylinkėse', 'VRKsut.Nr.')]

def new(id_, title, date, typ, ballots):
    return {'id': id_, 'title': title, 'date': date, 'type': typ, 'ballots': ballots, 'levels': ['sav'], 'parties': [], 'partyNames': {}, 'cands': [], 'apl': {}, 'apg': {}, 'sav': {},
            'lt': None, 'source': 'Vyriausioji rinkimų komisija (archyvas.vrk.lt)', 'note': 'Senesni rinkimai – tik savivaldybių lygiu (apylinkių duomenų archyve nėra arba jų ribos kitos).'}
def finish(e):
    lt = {'v': 0, 'd': 0}
    for r in e['sav'].values():
        lt['v'] += r['v']; lt['d'] += r['d']
        if 'pl' in r: lt.setdefault('pl', collections.Counter()).update(r['pl'])
        for b in ('c1', 'c2'):
            if b in r:
                c = lt.setdefault(b, collections.Counter())
                for ci, v in r[b]: c[ci] += v
        for k in ('v2', 'd2'):
            if k in r: lt[k] = lt.get(k, 0) + r[k]
    if 'pl' in lt:
        lt['pl'] = dict(lt['pl'].most_common()); e['parties'] = list(lt['pl'])
    for b in ('c1', 'c2'):
        if b in lt: lt[b] = sorted(lt[b].items(), key=lambda x: -x[1])
    e['lt'] = lt
    json.dump(e, gzip.open(R + e['id'] + '.json.gz', 'wt', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    return {k: e[k] for k in ('id', 'title', 'date', 'type', 'ballots', 'levels')}

def party_election(key, id_, title, date, typ):
    e = new(id_, title, date, typ, {'pl': 'Tarybos (sąrašai)' if typ == 'sav' else 'Partijų sąrašai'})
    for x in rows(key):
        v, d = regvot(x['s']); pl = {}
        for name, votes, pct, seats in good(x['r']):
            k = ab(name); e['partyNames'][k] = re.sub(r'^\d+\.\s*', '', name); pl[k] = pl.get(k, 0) + int(votes)
        e['sav'][sav(x['n'])] = {'v': v, 'd': d, 'pl': dict(sorted(pl.items(), key=lambda a: -a[1]))}
        seats = {ab(n): int(m) for n, _, _, m in good(x['r']) if m}
        if seats: e['sav'][sav(x['n'])]['seats'] = seats
    return e

def cand_election(keys, id_, title, date):
    e = new(id_, title, date, 'prez', {'c1': 'I turas', **({'c2': 'II turas'} if len(keys) > 1 else {})}); idx = {}
    def ci(n):
        n = cap(re.sub(r'\s+', ' ', n.strip()))  # kai kur vardai visi didžiosiomis
        if n not in idx: idx[n] = len(e['cands']); e['cands'].append({'n': n, 'p': None, 'pf': ''})
        return idx[n]
    for b, key in zip(('c1', 'c2'), keys):
        for x in rows(key):
            v, d = regvot(x['s']); s = sav(x['n']); r = e['sav'].setdefault(s, {'v': 0, 'd': 0})
            res = sorted([[ci(n), int(vt)] for n, vt, *_ in good(x['r'])], key=lambda a: -a[1])
            if b == 'c1': r.update(v=v, d=d, c1=res)
            else: r.update(c2=res, v2=r['v'] + v, d2=r['d'] + d)
    return e

index = []
# 2015 m. savivaldybių tarybos + merai (pirmieji tiesioginiai)
e = party_election('2015-savivalda-tarybos', '2015-savivalda', '2015 m. savivaldybių tarybų ir merų rinkimai', '2015-03-01', 'sav')
e['ballots'] = {'pl': 'Tarybos (sąrašai)', 'c2': 'Merai – II turas'}
winners = {sav(r[0]): (r[1], r[2]) for r in src.get('2015-merai', []) if isinstance(r, list) and re.match(r'^\d+\.', str(r[0]))}
cidx = {}
def mci(n, pf=''):
    n = cap(re.sub(r'\s+', ' ', n.strip()))
    if n not in cidx: cidx[n] = len(e['cands']); e['cands'].append({'n': cap(n), 'p': ab(pf) if pf else None, 'pf': pf or ''})
    elif pf and not e['cands'][cidx[n]]['pf']: e['cands'][cidx[n]].update(p=ab(pf), pf=pf)
    return cidx[n]
for s, (n, pf) in winners.items(): mci(n, pf)
for x in rows('2015-merai-2'):
    s = sav(x['n']); v, d = regvot(x['s']); r = e['sav'].setdefault(s, {'v': 0, 'd': 0})
    r['c2'] = sorted([[mci(n), int(vt)] for n, vt, *_ in good(x['r'])], key=lambda a: -a[1]); r['v2'] = r['v'] + v; r['d2'] = r['d'] + d
for s, (n, pf) in winners.items():
    if s in e['sav']: e['sav'][s]['won'] = cidx[cap(re.sub(r'\s+', ' ', n.strip()))]; e['sav'][s]['wonRound'] = 2 if 'c2' in e['sav'][s] else 1
index.append(finish(e))
index.append(finish(party_election('2011-savivalda', '2011-savivalda', '2011 m. savivaldybių tarybų rinkimai', '2011-02-27', 'sav')))
index.append(finish(cand_election(['2014-prezidentas-1', '2014-prezidentas-2'], '2014-prezidentas', '2014 m. Prezidento rinkimai', '2014-05-11')))
index.append(finish(cand_election(['2009-prezidentas'], '2009-prezidentas', '2009 m. Prezidento rinkimai', '2009-05-17')))
index.append(finish(party_election('2014-ep', '2014-ep', '2014 m. Europos Parlamento rinkimai', '2014-05-25', 'ep')))
index.append(finish(party_election('2009-ep', '2009-ep', '2009 m. Europos Parlamento rinkimai', '2009-06-07', 'ep')))

lst = [x for x in json.load(open(R + 'rinkimai.json', encoding='utf-8')) if x['id'] not in {i['id'] for i in index}] + index
json.dump(sorted(lst, key=lambda x: x['date'], reverse=True), open(R + 'rinkimai.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# istorijos režimo kortelė: santrauka ir 2015 m. merai
D = 'data/istorija-sav.json'; h = json.load(open(D, encoding='utf-8'))
old = {}
for ix in index:
    e = json.load(gzip.open(R + ix['id'] + '.json.gz', 'rt', encoding='utf-8')); y = ix['date'][:4]
    for s, r in e['sav'].items():
        if 'pl' in r:
            tot = sum(r['pl'].values()) or 1; seats = r.get('seats', {})
            old.setdefault(s, {})[f"{y}-{'tarybos' if e['type'] == 'sav' else 'ep'}"] = {'t': round(r['d'] / r['v'] * 100, 1) if r['v'] else None,
                'r': [[e['partyNames'].get(k, k), round(v / tot * 100, 2)] + ([seats[k]] if k in seats else []) for k, v in list(r['pl'].items())[:8]]}
        for b, rn in (('c1', '1'), ('c2', '2')):
            if b in r and e['type'] == 'prez':
                tot = sum(v for _, v in r[b]) or 1
                old.setdefault(s, {})[f'{y}-prez-{rn}'] = {'t': round((r['d'] if b == 'c1' else r['d2'] - r['d']) / (r['v'] if b == 'c1' else r['v2'] - r['v']) * 100, 1),
                    'r': [[e['cands'][ci]['n'], round(v / tot * 100, 2)] for ci, v in r[b][:6]]}
        if e['id'] == '2015-savivalda' and 'c2' in r:
            tot = sum(v for _, v in r['c2']) or 1
            old.setdefault(s, {})['2015-merai-2'] = {'t': round((r['d2'] - r['d']) / (r['v2'] - r['v']) * 100, 1), 'r': [[e['cands'][ci]['n'], round(v / tot * 100, 2)] for ci, v in r['c2']]}
known = set(h.get('pop', {})) | set(h.get('mayors', {}))
miss = sorted(set(old) - known); h['old'] = {k: v for k, v in old.items() if k in known}
for s, (n, pf) in winners.items():
    if s in known: h['mayors'].setdefault(s, {})['2015'] = {'name': cap(n), 'party': pf}
if 'VRK archyvas' not in (h.get('source') or ''): h['source'] = (h.get('source') or '') + ' Rinkimai 2009–2015 – VRK archyvas (archyvas.vrk.lt).'
json.dump(h, open(D, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('rinkimai:', [i['id'] for i in index], '| savivaldybių:', len(h['old']), '| nesutapo:', miss, '| merai 2015:', len(winners))
