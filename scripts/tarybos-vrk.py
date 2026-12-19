#!/usr/bin/env python3
"""Savivaldybių tarybų (2023 m. rinkimai) ir Seimo (2024 m.) sudėtis iš VRK rezultatų puslapių → data/tarybos.json.
Taryba: mandatai pagal sąrašus (rezultataiSavTarNariaiMeraiSavivaldybeje_rpgId-*.html) ir išrinkti nariai
(pirmumo balsų puslapiai – kandidatai, gavę mandatus, paryškinti). Seimas: rezultataiIsrinktiNariai.html (II turas).
Pastaba: tai sudėtis po rinkimų; vėlesni mandatų perėmimai ir frakcijų pokyčiai neatspindėti.
Naudojimas: python3 scripts/tarybos-vrk.py data/tarybos.json
"""
import html, json, os, re, sys, time, urllib.request, concurrent.futures as cf

B = 'https://www.vrk.lt/statiniai/puslapiai/rinkimai'
H = {'User-Agent': 'Mozilla/5.0 (lt-zemelapis duomenu rinkimas)'}
CACHE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '.vrk-cache'); os.makedirs(CACHE, exist_ok=True)

def get(path, js=False):
    p = os.path.join(CACHE, path.replace('/', '_'))
    if os.path.exists(p): b = open(p, 'rb').read()
    else:
        for a in range(4):
            try: b = urllib.request.urlopen(urllib.request.Request(f'{B}/{path}', headers=H), timeout=60).read(); break
            except Exception as e: err = e; time.sleep(2 * (a + 1))
        else: raise err
        open(p, 'wb').write(b)
    return json.loads(b) if js else b.decode('utf-8')

def text(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()
def name_case(s):  # „Mindaugas TARNAUSKAS“ → „Mindaugas Tarnauskas“
    return ' '.join(w if not w.isupper() else '-'.join(x.capitalize() for x in w.split('-')) for w in s.split())

def council(g, vr='1304', rt='1922'):
    gid = g['id']; s = get(f'{vr}/1/{rt}/rezultatai/lt/rezultataiSavTarNariaiMeraiSavivaldybeje_rpgId-{gid}.html')
    part = s[s.find('Tarybos narių rinkimai'):]
    lists = []
    for row in re.findall(r'<tr[^>]*>(.*?)</tr>', part, re.S):
        m = re.search(r'rorgId-(\d+)\.html', row)
        cells = [text(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
        if not m or len(cells) < 9: continue
        seats = int(cells[-1] or 0)
        lists.append({'nr': cells[0], 'name': cells[1], 'pct': float(cells[6].replace(',', '.') or 0), 'seats': seats, 'rorg': m.group(1)})
    mayor = re.search(r'meru išrinktas\s*(?:<[^>]+>\s*)*([^<]+)', s)
    for l in lists:
        if not l['seats']: continue
        pb = get(f"{vr}/1/{rt}/rezultatai/lt/rezultataiSavPartPirmBalsaiApg_rpgId-{gid}_rorgId-{l['rorg']}.html")
        mem = []
        for row in re.findall(r'<tr[^>]*>(.*?)</tr>', pb, re.S):
            if not re.search(r'<(b|strong)\b', row): continue
            cells = [text(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
            if len(cells) < 3 or not cells[0].isdigit(): continue   # antraštės ir „Iš viso“ eilutės
            mem.append(name_case(cells[1]))
        l['members'] = mem
    for l in lists: l.pop('rorg', None)
    return {'name': g['pav'] + ' savivaldybė', 'seats': sum(l['seats'] for l in lists), 'lists': [l for l in lists if l['seats']],
            'mayor1': name_case(text(mayor.group(1))) if mayor else None}

def seimas():
    s = get('1544/2/2148/rezultatai/lt/rezultataiIsrinktiNariai.html')
    rows = []
    for row in re.findall(r'<tr[^>]*>(.*?)</tr>', s, re.S):
        cells = [text(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
        if len(cells) == 3 and cells[0]: rows.append({'name': name_case(cells[0]), 'district': cells[1], 'party': cells[2]})
    parties = {}
    for r in rows: parties.setdefault(r['party'], []).append(r)
    out = [{'name': p, 'seats': len(m), 'members': [{'name': x['name'], 'district': x['district']} for x in sorted(m, key=lambda x: x['name'].split()[-1])]}
           for p, m in parties.items()]
    out.sort(key=lambda x: -x['seats'])
    return {'title': 'Seimas 2024–2028', 'seats': len(rows), 'parties': out}

def main():
    rpg = [g for g in get('1304/1/rpg.json', js=True)['data'] if g.get('rt_id') == '1922']
    with cf.ThreadPoolExecutor(4) as ex: cs = list(ex.map(council, rpg))
    for c in cs: print(c['name'], c['seats'], [(l['name'][:20], l['seats'], len(l['members'])) for l in c['lists']][:3])
    rpg19 = [g for g in get('864/1/rpg.json', js=True)['data'] if g.get('rt_id') == '1506']
    with cf.ThreadPoolExecutor(4) as ex: cs19 = list(ex.map(lambda g: council(g, '864', '1506'), rpg19))
    bad = [(c['name'], l['name']) for c in cs19 for l in c['lists'] if l['seats'] != len(l['members'])]
    print('2019:', len(cs19), sum(c['seats'] for c in cs19), 'neatitikimų', bad[:5])
    sm = seimas(); print('Seimas', sm['seats'], [(p['name'], p['seats']) for p in sm['parties']])
    out = {'source': 'Vyriausioji rinkimų komisija (vrk.lt): 2023-03-05 savivaldybių tarybų rinkimai, 2024 m. Seimo rinkimai',
           'note': 'Sudėtis po rinkimų. Vėlesni mandatų perėmimai, frakcijų ir koalicijų pokyčiai neatspindėti.',
           'councils': {c['name']: c for c in cs}, 'councils2019': {c['name']: c for c in cs19}, 'seimas': sm}
    json.dump(out, open(sys.argv[1], 'w'), ensure_ascii=False, separators=(',', ':'))
    print('ok', os.path.getsize(sys.argv[1]))

if __name__ == '__main__': main()
