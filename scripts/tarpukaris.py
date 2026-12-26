# Tarpukario Lietuvos apskritys ir valsčiai (1919–1940) – vektoriai iš geoportal.lt WMS (tarpukario_adm, GetFeatureInfo su geometrija)
# → data/istorija/tarpukaris.json (WGS84, supaprastinta). Apskritims – spalvos indeksas c (kaimynės skiriasi).
import json, urllib.request, collections
from shapely.geometry import shape, mapping
from shapely.ops import transform  # noqa
from pyproj import Transformer
U = 'https://www.geoportal.lt/mapproxy/tarpukario_adm'
x0, y0, x1, y1 = 2300000, 7020000, 2970000, 7570000
got = {}
for i in range(3):
    for j in range(3):
        bx = (x0 + (x1 - x0) * i / 3, y0 + (y1 - y0) * j / 3, x0 + (x1 - x0) * (i + 1) / 3, y0 + (y1 - y0) * (j + 1) / 3)
        for L in ('valsciai_teritorija', 'apskritys_teritorija'):
            u = (f"{U}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS={L}&QUERY_LAYERS={L}&STYLES=&CRS=EPSG:3857&BBOX={','.join(str(round(v)) for v in bx)}"
                 "&WIDTH=512&HEIGHT=512&I=256&J=256&INFO_FORMAT=application/json&FEATURE_COUNT=2000&WITH_GEOMETRY=true&FI_POLYGON_TOLERANCE=600")
            for f in json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=180))['features']:
                got[(L, f['properties']['OBJECTID'])] = f
t = Transformer.from_crs(3857, 4326, always_xy=True).transform
def r(o):
    if isinstance(o, float): return round(o, 4)
    if isinstance(o, (list, tuple)): return [r(x) for x in o]
    return o
ap, vl = [], []
for (L, _), f in got.items():
    g = transform(t, shape(f['geometry']).buffer(0)).simplify(0.0005)
    p = f['properties']
    if L == 'apskritys_teritorija': ap.append((p['Apskritis'], g))
    else: vl.append((p.get('Objekto pavadinimas (vietovardis)') or '', p['Apskritis'], g))
# kaimynių spalvinimas (godus): 9 spalvos
names = [a[0] for a in ap]; adj = collections.defaultdict(set)
for i, (a, g) in enumerate(ap):
    for j, (b, h) in enumerate(ap):
        if i < j and g.buffer(0.002).intersects(h): adj[i].add(j); adj[j].add(i)
col = {}
for i in sorted(range(len(ap)), key=lambda i: -len(adj[i])):
    used = {col[j] for j in adj[i] if j in col}; col[i] = next(c for c in range(9) if c not in used)
feats = [{'type': 'Feature', 'properties': {'k': 'a', 'n': a, 'c': col[i]}, 'geometry': r(mapping(g))} for i, (a, g) in enumerate(ap)]
feats += [{'type': 'Feature', 'properties': {'k': 'v', 'n': n, 'a': a, 'c': col.get(names.index(a), 0) if a in names else 0}, 'geometry': r(mapping(g))} for n, a, g in vl]
# užrašų taškai (kad pavadinimas nesikartotų kiekvienoje plytelėje)
feats += [{'type': 'Feature', 'properties': {'k': 'ap', 'n': a}, 'geometry': r(mapping(g.representative_point()))} for a, g in ap]
feats += [{'type': 'Feature', 'properties': {'k': 'vp', 'n': n}, 'geometry': r(mapping(g.representative_point()))} for n, a, g in vl if n]
json.dump({'type': 'FeatureCollection', 'features': feats}, open('data/istorija/tarpukaris.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('apskritys', len(ap), 'valsčiai', len(vl))
