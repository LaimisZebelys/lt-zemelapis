# Klasių rastrai „Žemė“ sluoksniams, kurių objektų per daug parsisiųsti (dirvožemiai, durpžemiai, erozija,
# žemės ūkio naudmenos, kraštovaizdžio elementai). Geoportalas naršyklei neleidžia klausti apie tašką (nėra CORS),
# todėl iš jo WMS paimami vaizdai, kur kiekvienos legendos klasės spalva = klasės numeris (R kanalas, be glotninimo),
# ir išsaugomi kaip pilkumo PNG: data/zeme-r/<id>/<ix>_<iy>.png + meta.json. Programa paspaudus perskaito taško klasę.
# Naudojimas: python3 scripts/zeme-rastrai.py [id ...]
import json, os, sys, io, math, urllib.request, urllib.parse, time
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from shapely.geometry import shape, box
from shapely.ops import unary_union

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'data', 'zeme-r')
BASE = 'https://www.inspire-geoportal.lt/geoserver'
H = {'User-Agent': 'curl/8 (lt-zemelapis)'}
# id: (darbo sritis, sluoksnis, laukas, taisyklės [(klasė, {'eq'|'pre': [...]})], metrai pikseliui, langelis ° (lon, lat))
LAYERS = {
  'soil': ('so', 'SO.SoilBody', 'soilbodylabel', [(1, {'pre': ['ID']}), (2, {'pre': ['RD']}), (3, {'pre': ['JI']}), (4, {'pre': ['PD']}),
           (5, {'pre': ['JD']}), (6, {'pre': ['SD']}), (7, {'pre': ['GL']}), (8, {'pre': ['AD']}), (9, {'pre': ['PR']}), (10, {'else': 1})], 20, (0.5, 0.25)),
  'peat': ('lc', 'LC.LandCoverSurfaces.Peatland_2026', 'class_title', [(1, {'eq': ['drp']})], 20, (0.5, 0.25)),
  'erosion': ('lc', 'LC.LandCoverSurfaces.SoilErosion_2026', 'class_title', [(1, {'eq': ['sle']})], 20, (0.5, 0.25)),
  'agri': ('lc', 'LC.LandCoverSurfaces.AgriculturalArea_2026', 'class_title', [(1, {'eq': ['Arable land']}), (2, {'eq': ['Permanent grassland']}), (3, {'eq': ['Permanent crop']})], 20, (0.5, 0.25)),
  'eco': ('lc', 'LC.LandCoverSurfaces.EcoLandscapeElement_2026', 'class_title', [(1, {'eq': ['Woody']}), (2, {'eq': ['Wet']})], 10, (0.25, 0.125)),
}
X0, Y0 = 20.75, 53.75

def sld(name, field, rules):
    P = f'<PropertyName>{field}</PropertyName>'
    out = []
    for cls, r in rules:
        conds = [f"<PropertyIsLike wildCard='*' singleChar='.' escape='!'>{P}<Literal>{v}*</Literal></PropertyIsLike>" for v in r.get('pre', [])]
        conds += [f'<PropertyIsEqualTo>{P}<Literal>{v}</Literal></PropertyIsEqualTo>' for v in r.get('eq', [])]
        flt = '<ElseFilter/>' if r.get('else') else f"<Filter>{'<Or>' + ''.join(conds) + '</Or>' if len(conds) > 1 else conds[0]}</Filter>"
        out.append(f"<Rule>{flt}<PolygonSymbolizer><Fill><CssParameter name='fill'>#{cls:02x}0000</CssParameter></Fill></PolygonSymbolizer></Rule>")
    return f"<StyledLayerDescriptor version='1.0.0'><NamedLayer><Name>{name}</Name><UserStyle><FeatureTypeStyle>{''.join(out)}</FeatureTypeStyle></UserStyle></NamedLayer></StyledLayerDescriptor>"

def lithuania():
    fc = json.load(open(os.path.join(ROOT, 'data', 'savivaldybes.json')))
    return unary_union([shape(f['geometry']) for f in fc['features']]).buffer(0.01)

def build(lid, lt):
    ws, name, field, rules, mpx, (dx, dy) = LAYERS[lid]
    d = os.path.join(OUT, lid); os.makedirs(d, exist_ok=True)
    w = round(dx * 64000 / mpx)   # 1° ilgumos ≈ 64 km ties 55° pl.
    h = round(dy * 111300 / mpx)
    body = urllib.parse.quote(sld(name, field, rules), safe='')
    cells = []
    for ix in range(int((27.0 - X0) / dx) + 1):
        for iy in range(int((56.6 - Y0) / dy) + 1):
            x0, y0 = X0 + ix * dx, Y0 + iy * dy
            if box(x0, y0, x0 + dx, y0 + dy).intersects(lt): cells.append((ix, iy, x0, y0))
    def one(c):
        ix, iy, x0, y0 = c
        path = os.path.join(d, f'{ix}_{iy}.png')
        if os.path.exists(path) or os.path.exists(path + '.empty'): return
        url = (f'{BASE}/{ws}/wms?service=WMS&version=1.1.1&request=GetMap&layers={name}&styles=&srs=EPSG:4326'
               f'&bbox={x0},{y0},{x0 + dx},{y0 + dy}&width={w}&height={h}&format=image/png&transparent=true&format_options=antialiasing:none&SLD_BODY={body}')
        for a in range(5):
            try:
                raw = urllib.request.urlopen(urllib.request.Request(url, headers=H), timeout=600).read()
                im = Image.open(io.BytesIO(raw)).convert('RGBA'); break
            except Exception as e:
                print(lid, ix, iy, 'bandau dar', e, flush=True); time.sleep(10 * (a + 1))
        else: print(lid, ix, iy, 'NEPAVYKO', flush=True); return
        r, g, b, al = im.split()
        mask = al.point(lambda v: 255 if v > 127 else 0)
        out = Image.composite(r, Image.new('L', im.size, 0), mask)
        if not out.getbbox(): open(path + '.empty', 'w').close(); return
        out.save(path)
    with ThreadPoolExecutor(4) as ex: list(ex.map(one, cells))
    have = sorted(f[:-4] for f in os.listdir(d) if f.endswith('.png'))
    json.dump({'x0': X0, 'y0': Y0, 'dx': dx, 'dy': dy, 'w': w, 'h': h, 'cells': have}, open(os.path.join(d, 'meta.json'), 'w'))
    for f in os.listdir(d):
        if f.endswith('.empty'): os.remove(os.path.join(d, f))
    size = sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d))
    print(lid, 'langelių', len(cells), 'su duomenimis', len(have), 'dydis MB', round(size / 1e6, 1), flush=True)

if __name__ == '__main__':
    lt = lithuania()
    for lid in (sys.argv[1:] or list(LAYERS)): build(lid, lt)
