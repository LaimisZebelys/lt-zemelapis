# Tarpukario ribų topologijos taisymas (data/istorija/tarpukaris.json vietoje):
# valsčiai atsiųsti po vieną ir supaprastinti atskirai, todėl tarp kaimynų liko ~630 plyšelių ir keli persidengimai –
# priartinus ribos atrodė dvigubos ir „drebančios“. Čia: persidengimai pašalinami, plyšeliai priskiriami kaimynui,
# apskritys sudaromos iš jų valsčių (ribos sutampa tiksliai), tada visa aprėptis supaprastinama kartu.
import json, numpy as np, shapely
from shapely.geometry import shape, mapping, Polygon, MultiPolygon
from shapely.ops import unary_union
P = 'data/istorija/tarpukaris.json'
d = json.load(open(P))
F = d['features']
vi = [i for i, f in enumerate(F) if f['properties']['k'] == 'v']
G = [shape(F[i]['geometry']).buffer(0) for i in vi]
# 1) persidengimai: kiekvienas valsčius be jau apdorotų
acc = None
for k in range(len(G)):
    if acc is not None: G[k] = G[k].difference(acc)
    acc = G[k] if acc is None else acc.union(G[k])
# 2) plyšeliai (vidinės skylės visų valsčių sąjungoje) – kaimynui, su kuriuo bendra riba ilgiausia
u = unary_union(G)
holes = [Polygon(r) for p in getattr(u, 'geoms', [u]) for r in p.interiors]
tree = shapely.STRtree(G)
for h in holes:
    if h.area > 5e-4: continue  # tikri plotai (ežerai ir pan.) paliekami
    cand = tree.query(h.buffer(1e-4))
    if not len(cand): continue
    j = max(cand, key=lambda c: G[c].boundary.intersection(h.buffer(1e-5)).length)
    G[j] = G[j].union(h.buffer(1e-7))
G = [shapely.make_valid(g) for g in G]
def poly(g):
    ps = [p for p in getattr(g, 'geoms', [g]) if isinstance(p, Polygon) and p.area > 1e-7]
    return MultiPolygon(ps) if len(ps) > 1 else ps[0]
G = [poly(g) for g in G]
# 3) apskritys iš valsčių (kur valsčių yra)
ai = [i for i, f in enumerate(F) if f['properties']['k'] == 'a']
AG = {}
for i in ai:
    n = F[i]['properties']['n']
    parts = [G[k] for k, j in enumerate(vi) if F[j]['properties'].get('a') == n]
    AG[i] = poly(shapely.make_valid(unary_union(parts))) if parts else shape(F[i]['geometry']).buffer(0)
# apskritys be valsčių (Klaipėdos kraštas) – be persidengimų su kitomis
withv = unary_union([AG[i] for i in ai if any(F[j]['properties'].get('a') == F[i]['properties']['n'] for j in vi)])
for i in ai:
    if not any(F[j]['properties'].get('a') == F[i]['properties']['n'] for j in vi): AG[i] = poly(shapely.make_valid(AG[i].difference(withv)))
# 4) bendras supaprastinimas (kaimynų ribos lieka bendros)
simp = shapely.coverage_simplify(np.array(G, dtype=object), 0.0004)
for k, j in enumerate(vi): F[j]['geometry'] = mapping(shapely.set_precision(shapely.make_valid(simp[k]), 1e-4))
for i in ai: F[i]['geometry'] = mapping(shapely.set_precision(AG[i].simplify(0.0004), 1e-4))
# 5) užrašų taškai iš naujų plotų
for f in F:
    if f['properties']['k'] in ('ap', 'vp'):
        kk = 'a' if f['properties']['k'] == 'ap' else 'v'
        src = next((x for x in F if x['properties']['k'] == kk and x['properties']['n'] == f['properties']['n']), None)
        if src: f['geometry'] = mapping(shape(src['geometry']).representative_point())
json.dump(d, open(P, 'w'), ensure_ascii=False, separators=(',', ':'))
u2 = unary_union([shape(F[j]['geometry']) for j in vi])
print('plyšelių liko', sum(len(p.interiors) for p in getattr(u2, 'geoms', [u2])))
