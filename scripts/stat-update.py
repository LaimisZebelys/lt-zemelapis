#!/usr/bin/env python3
"""Atnaujina visus VDA rodiklius su teritoriniu skaidiniu iš Lietuvos duomenų portalo API.

Paleidimas (reikia tik Python 3.9+, be papildomų paketų):
    python3 scripts/stat-update.py            # viskas: sąrašas → schemos → pavadinimai → duomenys → data/stat/
    python3 scripts/stat-update.py --max-kb 8000

Tarpiniai failai laikomi aplanke .stat-cache/ (jo į git nekelti), todėl nutrūkus galima paleisti iš naujo.
API: https://api.dataportal.gov.lt (be rakto). Pastaba: API atmeta Python numatytąjį User-Agent, todėl siunčiamas kitas.
"""
import argparse, concurrent.futures as cf, gzip, io, json, os, re, time, unicodedata, urllib.request, zipfile

ORG = '188600177'  # Valstybės duomenų agentūra
API = 'https://api.dataportal.gov.lt'
TB = f'{API}/v1/data/organizations/{ORG}/tables'
H = {'User-Agent': 'curl/8.5.0', 'Content-Type': 'application/json'}
TER = ['administracine_teritorija', 'administracine_teritorija_nuo_2000_m', 'apskritys', 'regionai',
       'administracine_teritorija_seniunijos', 'apskritys_ir_miestai', 'administracinis_teritorinis_vienetas']
SKIP = {'row_id', 'laikotarpis', 'matavimo_vienetai', 'sutartinis_simbolis'}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, '.stat-cache')
OUT = os.path.join(ROOT, 'data', 'stat')


def req(url, body=None, raw=False, timeout=120, tries=4):
    for a in range(tries):
        try:
            r = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=H)
            with urllib.request.urlopen(r, timeout=timeout) as f:
                b = f.read()
            return b if raw else json.loads(b)
        except Exception as e:
            err = e; time.sleep(3 * (a + 1))
    raise err


def jl_load(p):
    return {json.loads(l)['t']: json.loads(l) for l in open(p, encoding='utf-8')} if os.path.exists(p) else {}


def pmap(fn, items, out, workers=8):
    with open(out, 'a', encoding='utf-8') as fo, cf.ThreadPoolExecutor(workers) as ex:
        for i, r in enumerate(ex.map(fn, items)):
            fo.write(json.dumps(r, ensure_ascii=False) + '\n')
            if i % 250 == 0: print(f'  {i}/{len(items)}', flush=True)


def step_schemas():
    tables = req(TB)['data']['tables']
    lt = [t for t in tables if re.match(r'^(s\d|ss|ts)', t) and t.endswith('_lt')]
    p = os.path.join(CACHE, 'schemas.jsonl'); have = jl_load(p)
    todo = [t for t in lt if t not in have or 'err' in have[t]]
    print(f'Lentelių: {len(lt)}, schemų reikia: {len(todo)}')
    def get(t):
        try: return {'t': t, 'f': [(f['name'], f['type']) for f in req(f'{TB}/{t}/schema')['data']['schema']['fields']]}
        except Exception as e: return {'t': t, 'err': str(e)}
    pmap(get, todo, p)
    sel = []
    for r in jl_load(p).values():
        if 'f' not in r: continue
        names = [n for n, _ in r['f']]
        tc = [c for c in TER if c + '_kodas' in names]
        if tc: sel.append({'t': r['t'], 'ter': tc[0], 'f': r['f']})
    print(f'Su teritoriniu skaidiniu: {len(sel)}')
    return sel


def step_meta(sel):
    p = os.path.join(CACHE, 'meta.jsonl'); have = jl_load(p)
    todo = [s['t'] for s in sel if s['t'] not in have or 'err' in have[s['t']]]
    print(f'Pavadinimų reikia: {len(todo)}')
    def go(t):
        code = t[:-3]
        try:
            for x in req(f'{API}/v1/datasets', {'lang': 'lt', 'q': code, 'limit': 5}).get('data', []):
                m = req(f"{API}/v1/datasets/{x['id']}?fields=title&fields=other_identifier&fields=theme&fields=description&lang=lt")
                if any(o.lower() == code.lower() for o in m.get('other_identifier', [])): return {'t': t, 'm': m}
            return {'t': t, 'm': None}
        except Exception as e: return {'t': t, 'err': str(e)}
    pmap(go, todo, p)
    return {k: v.get('m') for k, v in jl_load(p).items()}


def lines(path):
    if open(path, 'rb').read(2) == b'PK':  # didelės lentelės atsiunčiamos kaip ZIP su keliomis dalimis
        z = zipfile.ZipFile(path)
        for n in sorted(z.namelist()):
            with z.open(n) as f:
                yield from io.TextIOWrapper(f, encoding='utf-8')
    else:
        with open(path, encoding='utf-8') as f: yield from f


def compact(s, path, meta):
    t, ter = s['t'], s['ter']
    names = [n for n, _ in s['f']]
    val = [n for n, ty in s['f'] if ty in ('double', 'long', 'int', 'float') and n not in SKIP]
    if not val: return None
    vc = val[0]
    dims = [n for n in names if n not in SKIP and n != vc and n != ter and not n.endswith('_kodas') and n not in val[1:]]
    dv = [{} for _ in dims]; per = {}; codes = {}; units = {}; rows = []; tn = {}
    for line in lines(path):
        r = json.loads(line)
        c = r.get(ter + '_kodas'); v = r.get(vc)
        if c is None or (v is None and not r.get('sutartinis_simbolis')): continue
        tn[c] = r.get(ter)
        row = [codes.setdefault(c, len(codes))] + [dv[i].setdefault(r.get(d), len(dv[i])) for i, d in enumerate(dims)]
        row.append(per.setdefault(r.get('laikotarpis'), len(per)))
        ui = units.setdefault(r.get('matavimo_vienetai'), len(units))
        if isinstance(v, float) and v.is_integer(): v = int(v)
        row.append(v)
        if len(units) > 1 or ui: row.append(ui)
        rows.append(row)
    if not rows: return None
    keep = [i for i in range(len(dims)) if len(dv[i]) > 1]; nd = len(dims)
    rows = [[r[0]] + [r[1 + i] for i in keep] + r[1 + nd:] for r in rows]
    m = meta or {}
    o = {'t': t, 'title': m.get('title') or t, 'theme': ((m.get('theme') or [{}])[0].get('tree') or []), 'desc': m.get('description'),
         'ter': ter, 'tn': tn, 'codes': list(codes), 'dims': [{'n': dims[i], 'v': list(dv[i])} for i in keep],
         'const': {dims[i]: next(iter(dv[i])) for i in range(nd) if i not in keep}, 'per': list(per), 'units': list(units), 'rows': rows}
    cs = set(codes); lv = []
    if any(re.fullmatch(r'0[1-9]|10', c) for c in cs): lv.append('apskr')
    if ter == 'administracine_teritorija_seniunijos': lv.append('sen')
    elif any(re.fullmatch(r'\d\d', c) and int(c) > 10 for c in cs): lv.append('sav')
    if cs & {'LT01', 'LT02'}: lv.append('reg')
    return o, lv


def asc(s):
    return re.sub(r'[^a-z0-9]+', '_', unicodedata.normalize('NFKD', s.lower()).encode('ascii', 'ignore').decode()).strip('_')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--max-kb', type=int, default=8000, help='didesnės (suspaustos) lentelės neįtraukiamos – per sunkios naršyklei')
    a = ap.parse_args()
    os.makedirs(os.path.join(CACHE, 'raw'), exist_ok=True); os.makedirs(os.path.join(OUT, 't'), exist_ok=True)
    sel = step_schemas()
    meta = step_meta(sel)
    items = []; skipped = []
    for i, s in enumerate(sel):
        raw = os.path.join(CACHE, 'raw', s['t'] + '.ndjson')
        try:
            b = req(f"{TB}/{s['t']}/export?format=ndjson", {}, raw=True, timeout=3600, tries=2)
            open(raw, 'wb').write(b)
            res = compact(s, raw, meta.get(s['t']))
        except Exception as e:
            print('  klaida', s['t'], e); continue
        finally:
            if os.path.exists(raw): os.remove(raw)
        if not res or not res[1]: continue
        o, lv = res
        gz = gzip.compress(json.dumps(o, ensure_ascii=False, separators=(',', ':')).encode(), 9)
        if len(gz) > a.max_kb * 1024: skipped.append(o['title']); continue
        open(os.path.join(OUT, 't', s['t'] + '.json.gz'), 'wb').write(gz)
        segs = [x.strip() for x in o['title'].split('|')[1:]]
        ps = sorted(map(str, o['per']))
        items.append({'t': s['t'], 'title': o['title'], 'theme': o['theme'], 'lv': lv,
                      'dims': [{'n': d['n'], 'l': next((x for x in segs if asc(x) == d['n']), None), 'v': d['v'][:400]} for d in o['dims']],
                      'per': [ps[0], ps[-1]], 'np': len(ps), 'unit': o['units'][0] if len(o['units']) == 1 else None, 'kb': round(len(gz) / 1024)})
        if i % 50 == 0: print(f'  duomenys {i}/{len(sel)}', flush=True)
    items.sort(key=lambda c: (c['theme'], c['title']))
    cat = {'source': 'Valstybės duomenų agentūra, Lietuvos duomenų portalas (api.dataportal.gov.lt), CC BY 4.0',
           'updated': time.strftime('%Y-%m-%d'), 'n': len(items), 'skipped': skipped, 'items': items}
    open(os.path.join(OUT, 'catalog.json.gz'), 'wb').write(gzip.compress(json.dumps(cat, ensure_ascii=False, separators=(',', ':')).encode(), 9))
    print(f'Paruošta rodiklių: {len(items)}; per dideli ir praleisti: {len(skipped)}')


if __name__ == '__main__':
    main()
