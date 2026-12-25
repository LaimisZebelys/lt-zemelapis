# Amžiaus piramidės: nuolatiniai gyventojai metų pradžioje pagal 5 m. amžiaus grupes ir lytį (VDA, S3R167_M3010203)
# Lietuvai, apskritims ir savivaldybėms → data/demografija/piramides.json (raktai kaip app.js _k)
import re, json, sys, urllib.request, collections
U = 'https://osp-rs.stat.gov.lt/ords/ipospp/ospp/rest_xml/'
src = sys.argv[1] if len(sys.argv) > 1 else None
s = open(src).read() if src else urllib.request.urlopen(U + 'data/S3R167_M3010203?startPeriod=2016', timeout=600).read().decode()
ds = urllib.request.urlopen(U + 'datastructure/LSD/M3010203?references=children', timeout=120).read().decode()
cl = re.search(r'<str:Codelist[^>]*id="[^"]*avivaldyb[^"]*".*?</str:Codelist>', ds, re.S).group(0)
names = dict(re.findall(r'<str:Code id="([^"]+)".*?<com:Name xml:lang="lt">([^<]+)', cl, re.S))
norm = lambda t: re.sub(r'\s+', ' ', t.lower()).strip()
def key(c):
    n = names.get(c, '')
    if c == '00': return 'LT'
    if c.startswith('LT'): return None
    if n.endswith('apskritis'): return norm(n)
    return norm(n).replace(' sav.', '').replace(' m.', ' miesto').replace(' r.', ' rajono')
G = ['g000g004', 'g005g009', 'g010g014', 'g015g019', 'g020g024', 'g025g029', 'g030g034', 'g035g039', 'g040g044', 'g045g049', 'g050g054', 'g055g059', 'g060g064', 'g065g069', 'g070g074', 'g075g079', 'g080g084', 'g085']
D = collections.defaultdict(lambda: collections.defaultdict(lambda: [[0] * 18, [0] * 18]))
for o in re.findall(r'<g:Obs>(.*?)</g:Obs>', s, re.S):
    kv = dict(re.findall(r'<g:Value id="([^"]+)" value="([^"]*)"', o.split('<g:ObsValue')[0]))
    v = re.search(r'<g:ObsValue value="([^"]+)"', o)
    if not v or v.group(1) in ("NaN", "") or kv.get('Lytis') not in ('1', '2') or kv.get('Demogr_amziaus_grM1412') not in G: continue
    k = key(kv['savivaldybesRegdb'])
    if not k: continue
    D[kv['LAIKOTARPIS']][k][int(kv['Lytis']) - 1][G.index(kv['Demogr_amziaus_grM1412'])] = int(float(v.group(1)))
ys = sorted(D); y = ys[-1]; y0 = str(int(y) - 10) if str(int(y) - 10) in D else ys[0]
lt = D[y]['LT']; print('metai', y, y0, 'vienetų', len(D[y]), 'LT vyrai', sum(lt[0]), 'moterys', sum(lt[1]))
out = {'y': y, 'y0': y0, 'g': ['0–4', '5–9', '10–14', '15–19', '20–24', '25–29', '30–34', '35–39', '40–44', '45–49', '50–54', '55–59', '60–64', '65–69', '70–74', '75–79', '80–84', '85+'],
       'src': f'Valstybės duomenų agentūra, nuolatiniai gyventojai metų pradžioje (S3R167_M3010203), CC BY 4.0',
       'd': {k: {'m': v[0], 'f': v[1], 'm0': D[y0][k][0], 'f0': D[y0][k][1]} for k, v in D[y].items()}}
json.dump(out, open('data/demografija/piramides.json', 'w'), ensure_ascii=False, separators=(',', ':'))
