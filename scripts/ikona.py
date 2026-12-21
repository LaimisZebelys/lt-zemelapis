import json, math
import cairocffi as cairo
from shapely.geometry import shape, Polygon
from shapely.ops import unary_union
R = '/home/claude/lt-zemelapis/'
lt = unary_union([shape(f['geometry']).buffer(0) for f in json.load(open(R + 'data/savivaldybes.json'))['features']])
lt = max(lt.geoms, key=lambda g: g.area) if hasattr(lt, 'geoms') else lt
merc = lambda lon, lat: (lon, math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))))
def proj(g, S, pad):
    xs, ys = zip(*[merc(*c) for c in g.exterior.coords]); x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    s = (S - 2 * pad) / max(x1 - x0, y1 - y0); ox = (S - s * (x1 - x0)) / 2; oy = (S - s * (y1 - y0)) / 2
    return Polygon([(ox + (x - x0) * s, oy + (y1 - y) * s) for x, y in zip(xs, ys)])
COLS = ['#7cc142', '#d7191c', '#b8621f', '#3a6fe0']
def draw(S, out, bg=True, simplify=None, gapf=0.045, outline=True):
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); ctx = cairo.Context(surf)
    if bg:
        r = S * 0.22; ctx.new_path(); ctx.arc(S - r, r, r, -math.pi / 2, 0); ctx.arc(S - r, S - r, r, 0, math.pi / 2); ctx.arc(r, S - r, r, math.pi / 2, math.pi); ctx.arc(r, r, r, math.pi, 1.5 * math.pi); ctx.close_path()
        ctx.set_source_rgb(0.09, 0.10, 0.12); ctx.fill()
    p = proj(lt.simplify(simplify or 0.02), S, S * 0.09)
    x0, y0, x1, y1 = p.bounds; n = 4; dxy = math.tan(math.radians(18)); gap = max(1.0, S * gapf); yc = S / 2
    edges = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
    for i in range(n):
        a, b = edges[i] + (gap / 2 if i else -S), edges[i + 1] - (gap / 2 if i < n - 1 else -S)
        q = Polygon([(a - (0 - yc) * dxy, 0), (b - (0 - yc) * dxy, 0), (b - (S - yc) * dxy, S), (a - (S - yc) * dxy, S)])
        part = p.intersection(q)
        for g in (part.geoms if hasattr(part, 'geoms') else [part]):
            if g.is_empty or g.geom_type != 'Polygon': continue
            cs = list(g.exterior.coords); ctx.move_to(*cs[0]); [ctx.line_to(*c) for c in cs[1:]]; ctx.close_path()
        h = COLS[i].lstrip('#'); ctx.set_source_rgb(*(int(h[k:k + 2], 16) / 255 for k in (0, 2, 4))); ctx.fill()
    surf.write_to_png(out)
for S in (16, 32, 64, 180, 512): draw(S, f'/home/claude/og/fav-{S}.png', simplify=0.06 if S <= 32 else 0.02, gapf=0.06 if S <= 32 else 0.045)
# peržiūra: visi dydžiai ir naršyklės kortelės imitacija
from PIL import Image, ImageDraw
pv = Image.new('RGB', (900, 300), (32, 33, 36)); d = ImageDraw.Draw(pv)
x = 20
for S in (16, 32, 64, 180):
    im = Image.open(f'/home/claude/og/fav-{S}.png'); pv.paste(im, (x, 40), im); x += S + 40
for k, S in enumerate((16, 32)):
    big = Image.open(f'/home/claude/og/fav-{S}.png').resize((S * 6, S * 6), Image.NEAREST); pv.paste(big, (520 + k * 130 if S == 16 else 640, 40), big)
d.rounded_rectangle((20, 240, 300, 284), 10, fill=(53, 54, 58)); im = Image.open('/home/claude/og/fav-16.png'); pv.paste(im, (34, 254), im)
d.text((60, 255), 'Lietuvos žemėlapis', fill=(230, 230, 230))
pv.save('/home/claude/og/fav-perziura.png')
