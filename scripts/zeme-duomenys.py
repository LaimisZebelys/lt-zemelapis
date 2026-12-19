# Žemės sluoksnių duomenys paspaudimo informacijai: parsiunčia iš INSPIRE geoportalo WFS,
# supaprastina geometriją ir išsaugo data/zeme/<id>.json.gz (kompaktiški laukai).
# Dideli sluoksniai (TILED) skaidomi į 0,5° × 0,25° kvadratus: data/zeme/<id>/meta.json.gz (laukų reikšmės)
# ir data/zeme/<id>/<ix>_<iy>.json.gz (objektai, apkirpti pagal kvadratą); ix = floor((lng-20)/0,5), iy = floor((lat-53)/0,25).
# Naudojimas: python3 scripts/zeme-duomenys.py [cache_dir]
import json, gzip, os, sys, urllib.request, time
from shapely.geometry import shape, mapping, MultiPolygon, Polygon, box
import math, shutil
from shapely.validation import make_valid
BASE = 'https://www.inspire-geoportal.lt/geoserver'
CACHE = sys.argv[1] if len(sys.argv) > 1 else '.zeme-cache'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'zeme')
os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
LAYERS = {  # id: (workspace, layer, laukai, supaprastinimas laipsniais)
  'litho':   ('ge', 'GE.GeologicUnit.LithogeneticUnit', ['material_title', 'eventenvironment_title', 'eventprocess_title', 'oldernamedage_title', 'youngernamedage_title'], 0.0002),
  'bio':     ('ge', 'GE.GeologicUnit.BiostratigraphicUnit', ['material_title', 'eventenvironment_title', 'oldernamedage_title', 'youngernamedage_title'], 0.0003),
  'geom':    ('ge', 'GE.GeomorphologicFeature', ['naturalgeomorphologicfeaturetype_title', 'eventenvironment_title', 'eventprocess_title', 'oldernamedage_title'], 0.0002),
  'gwb':     ('ge_hg', 'GE.GroundWaterbody', ['localid', 'conditionofgroundwaterbody_title', 'mineralization_title'], 0.0005),
  'aquifer': ('ge_hg', 'GE.Aquifer', ['description'], 0.0005),
  'aquitard':('ge_hg', 'GE.Aquitard', ['description'], 0.0005),
  'corine':  ('lc', 'LC.LandCoverSurfaces.CORINE', ['class_href'], 0.0002),
  'mine':    ('mr', 'MR.Mine', ['description', 'relatedactivity_title'], 0.0001),
}
TILED = {'litho', 'geom', 'corine'}
DX, DY, X0, Y0 = 0.5, 0.25, 20.0, 53.0
H = {'User-Agent': 'curl/8 (lt-zemelapis)'}
def fetch(ws, name, start, n=5000):
    p = os.path.join(CACHE, f'{name}_{start}.json')
    if os.path.exists(p): return json.load(open(p))
    url = f'{BASE}/{ws}/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames={name}&outputFormat=application/json&srsName=EPSG:4326&count={n}&startIndex={start}&sortBy=gml_id'
    for a in range(4):
        try:
            d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=H), timeout=300)); break
        except Exception as e:
            print('  retry', e); time.sleep(5 * (a + 1))
    else: raise SystemExit('nepavyko ' + url)
    json.dump(d, open(p, 'w')); return d
def rnd(o):
    if isinstance(o, float): return round(o, 4)  # ~10 m
    if isinstance(o, (list, tuple)): return [rnd(x) for x in o]
    return o
only = sys.argv[2:] or list(LAYERS)
for lid in only:
    ws, name, fields, tol = LAYERS[lid]
    feats, start = [], 0
    while True:
        d = fetch(ws, name, start); fs = d.get('features', [])
        feats += fs; print(lid, start, len(fs), flush=True)
        if len(fs) < 5000: break
        start += 5000
    vals = {f: [] for f in fields}; idx = {f: {} for f in fields}; out = []
    for f in feats:
        if not f.get('geometry'): continue
        g = shape(f['geometry'])
        if not g.is_valid: g = make_valid(g)
        g = g.simplify(tol, preserve_topology=True)
        if g.geom_type == 'GeometryCollection':  # make_valid gali grąžinti mišrią kolekciją – paliekami tik plotai
            polys = [p for x in g.geoms for p in (x.geoms if x.geom_type == 'MultiPolygon' else [x]) if p.geom_type == 'Polygon']
            g = MultiPolygon(polys) if polys else Polygon()
        if g.is_empty or g.geom_type not in ('Polygon', 'MultiPolygon'): continue
        row = []
        for k in fields:
            v = f['properties'].get(k)
            if k == 'class_href' and v: v = v.rsplit('/', 1)[-1]
            v = '' if v is None else str(v)
            if v not in idx[k]: idx[k][v] = len(vals[k]); vals[k].append(v)
            row.append(idx[k][v])
        out.append((g, row))
    def enc(g, row):
        gm = mapping(g)
        return {'b': [round(x, 4) for x in g.bounds], 'g': {'type': gm['type'], 'coordinates': rnd(gm['coordinates'])}, 'p': row}
    def polys(g):
        if g.geom_type == 'GeometryCollection':
            ps = [p for x in g.geoms for p in (x.geoms if x.geom_type == 'MultiPolygon' else [x]) if p.geom_type == 'Polygon']
            return MultiPolygon(ps) if ps else Polygon()
        return g
    dump = lambda path, obj: json.dump(obj, gzip.open(path, 'wt', compresslevel=9), separators=(',', ':'), ensure_ascii=False)
    meta = {'fields': fields, 'values': [vals[k] for k in fields]}
    if lid not in TILED:
        path = os.path.join(OUT, lid + '.json.gz'); dump(path, {**meta, 'features': [enc(g, r) for g, r in out]})
        print(lid, 'objektų', len(out), 'dydis KB', os.path.getsize(path) // 1024, flush=True); continue
    d = os.path.join(OUT, lid); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    if os.path.exists(os.path.join(OUT, lid + '.json.gz')): os.remove(os.path.join(OUT, lid + '.json.gz'))
    tiles = {}
    for g, row in out:
        x0, y0, x1, y1 = g.bounds
        for ix in range(math.floor((x0 - X0) / DX), math.floor((x1 - X0) / DX) + 1):
            for iy in range(math.floor((y0 - Y0) / DY), math.floor((y1 - Y0) / DY) + 1):
                cell = box(X0 + ix * DX, Y0 + iy * DY, X0 + (ix + 1) * DX, Y0 + (iy + 1) * DY)
                c = g if cell.contains(g) else polys(g.intersection(cell))
                if c.is_empty or c.geom_type not in ('Polygon', 'MultiPolygon'): continue
                tiles.setdefault(f'{ix}_{iy}', []).append(enc(c, row))
    for k, fs in tiles.items(): dump(os.path.join(d, k + '.json.gz'), {'features': fs})
    dump(os.path.join(d, 'meta.json.gz'), {**meta, 'tiles': sorted(tiles), 'dx': DX, 'dy': DY, 'x0': X0, 'y0': Y0})
    sizes = [os.path.getsize(os.path.join(d, k + '.json.gz')) for k in tiles]
    print(lid, 'objektų', len(out), 'kvadratų', len(tiles), 'iš viso KB', sum(sizes) // 1024, 'didžiausias KB', max(sizes) // 1024, flush=True)
