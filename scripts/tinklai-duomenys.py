# Inžineriniai tinklai iš INSPIRE geoportalo (us darbo sritis, georeferencinio pagrindo kadastras GRPK ir AAA):
# elektros linijos (įtampa, antžeminė / požeminė), dujotiekiai ir naftotiekiai, elektros linijų atramos,
# nuotekų valymo įrenginiai, sąvartynai, atliekų surinkimo aikštelės, atliekų tvarkymo vietos.
# Naudojimas: python3 scripts/tinklai-duomenys.py [cache_dir]  →  data/tinklai/*.json.gz
import json, gzip, os, sys, urllib.request, re
BASE = 'https://www.inspire-geoportal.lt/geoserver/us/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326'
CACHE = sys.argv[1] if len(sys.argv) > 1 else '.tinklai-cache'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'tinklai')
os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
H = {'User-Agent': 'curl/8 (lt-zemelapis)'}
def get(name, start=0, n=20000):
    p = os.path.join(CACHE, f'{name}_{start}.json')
    if not os.path.exists(p):
        url = f'{BASE}&typeNames={name}&count={n}&startIndex={start}&sortBy=gml_id'
        open(p, 'wb').write(urllib.request.urlopen(urllib.request.Request(url, headers=H), timeout=600).read())
    return json.load(open(p))['features']
def all_of(name):
    out, s = [], 0
    while True:
        fs = get(name, s); out += fs
        if len(fs) < 20000: return out
        s += 20000
def rnd(o, d=5):
    if isinstance(o, float): return round(o, d)
    if isinstance(o, (list, tuple)): return [rnd(x, d) for x in o]
    return o
def feat(g, p): return {'type': 'Feature', 'geometry': {'type': g['type'], 'coordinates': rnd(g['coordinates'])}, 'properties': p}
def save(name, feats):
    path = os.path.join(OUT, name + '.json.gz')
    with gzip.open(path, 'wt', compresslevel=9) as f: json.dump({'type': 'FeatureCollection', 'features': feats}, f, separators=(',', ':'), ensure_ascii=False)
    print(name, len(feats), 'objektų,', os.path.getsize(path) // 1024, 'KB')
kind = lambda f: f['properties'].get('gml_id', '')
# elektra: v – įtampa kV, u – 1 požeminė
save('elektra', [feat(f['geometry'], {'v': f['properties'].get('operatingvoltage'), 'u': 1 if '_pozem_' in kind(f) else 0})
                 for f in all_of('US.ElectricityNetwork') if f.get('geometry')])
# dujos / nafta: t – dujos | nafta | dyzelinas
def gas_t(g): return 'dyzelinas' if '_dyzel_' in g else 'nafta' if 'NAFTA' in g else 'dujos'
save('dujos', [feat(f['geometry'], {'t': gas_t(kind(f)), 'u': 1 if '_pozem_' in kind(f) else 0})
               for f in all_of('US.OilGasChemicalsNetwork') if f.get('geometry')])
# elektros linijų atramos (tik taškai)
save('atramos', [feat(f['geometry'], {}) for f in all_of('US.UtilityNetwork') if f.get('geometry')])
# aplinkosaugos objektai: t – valymas | savartynas | aikstele | atliekos, n – pavadinimas
def env_t(g):
    if 'valdymo_irenginiai' in g: return 'valymas'
    if 'savartynai' in g: return 'savartynas'
    if 'surinkimo_aiksteles' in g: return 'aikstele'
    return 'atliekos'
save('aplinka', [feat(f['geometry'], {'t': env_t(kind(f)), **({'n': f['properties']['name'].strip()} if f['properties'].get('name') else {})})
                 for f in all_of('US.EnvironmentalManagementFacility') if f.get('geometry')])
