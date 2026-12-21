import json, glob, math
from shapely.geometry import shape, mapping
from shapely.ops import transform
from pyproj import Transformer
T = Transformer.from_crs(4326, 3346, always_xy=True).transform
n = 0; ws = []
with open('roadarea.geojsonl', 'w') as o:
    for fn in sorted(glob.glob('p*.json'), key=lambda f: int(f[1:-5])):
        for f in json.load(open(fn))['features']:
            g = shape(f['geometry'])
            if g.is_empty: continue
            gm = transform(T, g)
            a, p = gm.area, gm.length
            w = round(2 * a / p * 2) / 2 if p > 0 else 0   # ≈ plotis juostai (2A/P)
            ws.append(w)
            g = g.simplify(0.0000015, preserve_topology=True)
            o.write(json.dumps({'type': 'Feature', 'properties': {'w': w, 'a': round(a)}, 'geometry': json.loads(json.dumps(mapping(g)), parse_float=lambda x: round(float(x), 6))}, separators=(',', ':')) + '\n'); n += 1
ws.sort(); print(n, 'plotis p10/50/90:', ws[len(ws)//10], ws[len(ws)//2], ws[9*len(ws)//10])
