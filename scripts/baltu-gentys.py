# Baltų gentys ir kaimynai apie 1200 m. (prieš Lietuvos valstybę) – apytikslės ribos istoriniam režimui.
# Ribos sudarytos iš genčių sėklų (Voronojaus) pagal paplitusias schemas (VLE, M. Gimbutienė, archeologinės kultūros),
# apkarpytos sausuma iš data/istorija-v2.json. Įrašoma į data/istorija-v2.json kaip rinkinys 'g1200'.
import json
from shapely.geometry import shape, box, mapping, MultiPoint, Point
from shapely.ops import unary_union, voronoi_diagram
D = 'data/istorija-v2.json'
d = json.load(open(D))
B = box(16.5, 52.4, 31.5, 59.2).difference(box(16.0, 55.6, 19.9, 60.0))  # be Skandinavijos ir Gotlando
land = unary_union([shape(f['geometry']).buffer(0).intersection(B) for k in ['1279', '1300', '1400', 'g1263'] for f in d[k]
                    if not f['properties'].get('edge') and shape(f['geometry']).intersects(B)]).buffer(0.01).buffer(-0.01)
# gentis: (pavadinimas, spalva, baltai?, aprašas, sėklos)
T = [
 ('Lietuviai', '#f2b705', 1, 'Lietuvos žemė (tarp Neries ir Nemuno), Deltuva, Upytė, Nalšia – būsimos valstybės branduolys. Lietuva pirmą kartą paminėta 1009 m.',
   [(24.9, 54.75), (24.3, 54.6), (25.3, 54.45), (25.1, 55.1), (24.4, 55.65), (25.9, 55.15), (26.3, 54.8), (24.0, 55.3), (25.6, 54.1)]),
 ('Žemaičiai', '#e07b39', 1, 'Žemaitija – Medininkai, Karšuva, Ceklis (dalis), Raseiniai. Saulės (1236) ir Durbės (1260) mūšių nugalėtojai.',
   [(22.3, 55.75), (22.9, 55.45), (22.0, 55.3), (23.3, 55.6), (22.7, 56.0)]),
 ('Kuršiai', '#c0504d', 1, 'Baltijos pajūris nuo Klaipėdos iki Ventos ir Kuršo pusiasalio. Garsūs jūreiviai ir „vikingai“.',
   [(21.3, 56.6), (21.3, 55.95), (21.25, 55.55), (21.7, 57.0), (22.2, 56.4)]),
 ('Žiemgaliai', '#9bbb59', 1, 'Lielupės baseinas, Joniškio–Pakruojo kraštas. Kartu su žemaičiais kovojo Saulės mūšyje.',
   [(23.6, 56.45), (24.1, 56.6), (23.8, 56.15), (23.2, 56.25), (24.4, 56.3)]),
 ('Sėliai', '#4bacc6', 1, 'Kairysis Dauguvos krantas – Rokiškio, Zarasų, Biržų kraštas ir Latvijos Sėla.',
   [(25.4, 56.3), (25.7, 55.9), (26.1, 56.15), (25.0, 56.1), (26.3, 55.75)]),
 ('Latgaliai', '#8064a2', 1, 'Rytų Latvija ir Dauguvos dešinysis krantas. Vėliau – latvių tautos dalis.',
   [(26.6, 56.75), (27.3, 56.3), (25.9, 57.1), (26.8, 57.4), (27.7, 56.8)]),
 ('Skalviai', '#c8a2c8', 1, 'Žemutinis Nemunas abipus upės – Ragainė, Tilžė, Rambynas.',
   [(21.95, 55.05), (22.3, 55.1), (21.6, 55.2)]),
 ('Nadruviai', '#d4a373', 1, 'Tarp Nemuno ir Prieglaus – Įsruties, Gumbinės kraštas.',
   [(21.9, 54.6), (22.35, 54.5), (21.5, 54.75)]),
 ('Prūsai', '#7f9fbf', 1, 'Sembos, Notangos, Varmės, Pagudės, Pamedės, Bartos, Galindos žemės tarp Vyslos ir Nemuno. XIII a. užkariauti Kryžiuočių ordino.',
   [(20.4, 54.85), (20.6, 54.4), (20.2, 54.1), (19.6, 54.1), (19.3, 53.75), (21.4, 53.75), (21.2, 54.2), (20.6, 53.6)]),
 ('Jotvingiai (sūduviai, dainaviai)', '#7fb069', 1, 'Sūduva, Dainava ir Jotva – nuo Nemuno vidurupio iki Narevo. Ilgiausiai kovoję su lenkais ir rusais.',
   [(22.9, 54.25), (23.4, 54.0), (23.9, 53.75), (22.6, 53.55), (23.3, 53.5), (24.3, 54.1), (22.4, 54.0)]),
 ('Lyviai (finai)', '#a6a6a6', 0, 'Finougrų gentis Rygos įlankos pakrantėse ir Kuršo šiaurėje.',
   [(24.4, 57.2), (22.5, 57.6), (24.2, 56.95), (23.3, 57.25)]),
 ('Estai (finai)', '#b8b8b8', 0, '', [(25.5, 58.5), (26.8, 58.4), (24.2, 58.7), (27.4, 57.9)]),
 ('Polocko ir kitos rusų kunigaikštystės', '#9e8f7a', 0, 'Rytų slavai (krivičiai, dregovičiai) – Polockas, Minskas, Naugardukas, Pskovas.',
   [(28.6, 55.5), (27.5, 54.4), (29.8, 55.3), (26.0, 53.4), (27.6, 53.4), (28.3, 57.3), (29.5, 54.0), (30.8, 56.2), (24.6, 52.7), (29.8, 52.8)]),
 ('Lenkų kunigaikštystės (Mazovija, Pamarys)', '#b5524f', 0, '', [(20.8, 52.5), (19.2, 52.7), (17.6, 54.1), (18.2, 53.1), (22.3, 52.75), (17.2, 52.4)]),
]
pts, owner = [], []
for i, t in enumerate(T):
    for p in t[4]: pts.append(Point(p)); owner.append(i)
vd = voronoi_diagram(MultiPoint(pts), envelope=B.buffer(2))
cells = {}
for cell in vd.geoms:
    for j, p in enumerate(pts):
        if cell.contains(p): cells.setdefault(owner[j], []).append(cell); break
feats = []
for i, t in enumerate(T):
    g = unary_union(cells.get(i, [])).intersection(land).intersection(B)
    g = g.simplify(0.01)
    if g.is_empty: continue
    feats.append({'type': 'Feature', 'properties': {'n': t[0], 'lt': 6 if t[2] else 7, 'c': t[1], 'd': t[3]}, 'geometry': mapping(g)})
    print(t[0], round(g.area, 2))
def r(o):
    if isinstance(o, float): return round(o, 3)
    if isinstance(o, (list, tuple)): return [r(x) for x in o]
    if isinstance(o, dict): return {k: r(v) for k, v in o.items()}
    return o
d['g1200'] = r(feats)
json.dump(d, open(D, 'w'), ensure_ascii=False, separators=(',', ':'))
