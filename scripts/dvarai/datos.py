# Dvarų datos iš lt.wikipedia straipsnių (surinkta naršyklėje, žr. README):
# wiki-raw.txt: idx~y0~y1~pavadinimas (1 = toks pat kaip dvaro vardas), atskirta ^
# y0 – ankstyviausi metai sakiniuose apie paminėjimą/įkūrimą/įsigijimą, y1 – sudegimas/nugriovimas/parceliacija.
import json, gzip, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
P = '../../data/tem/dvarai.gz.json'
fc = json.loads(gzip.decompress(open(P, 'rb').read()))
raw = {}
for it in open('wiki-raw.txt').read().strip().split('^'):
    i, y0, y1, t = it.split('~', 3); raw[int(i)] = (int(y0), int(y1), t)
n0 = n1 = 0
for i, f in enumerate(fc['features']):
    p = f['properties']
    for k in ('y0', 'y1', 'yk', 'wt'): p.pop(k, None)
    if i not in raw: p['wt'] = '-'; continue
    y0, y1, t = raw[i]
    p['wt'] = p['n'] if t == '1' else t
    if 1350 <= y0 <= 1914: p['y0'] = y0; p['yk'] = 2; n0 += 1
    if y1 and 1400 <= y1 <= 1940 and (not p.get('y0') or y1 > p['y0']): p['y1'] = y1; n1 += 1
s = json.dumps(fc, ensure_ascii=False, separators=(',', ':'))
open(P, 'wb').write(gzip.compress(s.encode(), 9))
print(len(fc['features']), 'dvarų; su pradžia', n0, 'su pabaiga', n1, 'straipsnių', sum(1 for f in fc['features'] if f['properties']['wt'] != '-'))
