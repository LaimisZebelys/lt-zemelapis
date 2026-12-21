import json, gzip, glob, math, colorsys, random, sys
import cairocffi as cairo
from shapely.geometry import shape, Polygon, MultiPolygon, LineString, box
from shapely.ops import unary_union
from shapely import affinity
R = '/home/claude/lt-zemelapis/'
W, H = 1200, 630
def merc(lon, lat): return lon, math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))
lt = unary_union([shape(f['geometry']).buffer(0) for f in json.load(open(R + 'data/savivaldybes.json'))['features']]).buffer(0.002).buffer(-0.002)
mx0, my0, mx1, my1 = 20.93, merc(0, 53.88)[1], 26.86, merc(0, 56.46)[1]
def make_tf(x0, y0, w, h):
    s = min(w / (mx1 - mx0), h / (my1 - my0)); ox = x0 + (w - s * (mx1 - mx0)) / 2; oy = y0 + (h - s * (my1 - my0)) / 2
    return lambda lon, lat: (ox + (merc(lon, lat)[0] - mx0) * s, oy + (my1 - merc(lon, lat)[1]) * s)
def path(ctx, g, tf):
    polys = g.geoms if hasattr(g, 'geoms') else [g]
    for p in polys:
        if p.geom_type != 'Polygon' or p.is_empty: continue
        for ring in [p.exterior, *p.interiors]:
            pts = list(ring.coords)
            ctx.move_to(*tf(*pts[0]))
            for c in pts[1:]: ctx.line_to(*tf(*c))
            ctx.close_path()
def hexc(h, a=1): h = h.lstrip('#'); return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)
# ---------- sluoksniai ----------
def L_corine(ctx, tf):
    col = {'11': '#e6004d', '12': '#cc4df2', '13': '#a600cc', '14': '#ffa6ff', '21': '#ffffa8', '22': '#f2a64d', '23': '#e6e64d', '24': '#ffe64d',
           '311': '#80ff00', '312': '#00a600', '313': '#4dff00', '32': '#ccf24d', '33': '#e6e6e6', '411': '#a6a6ff', '412': '#4d4dff', '51': '#80f2e6', '52': '#00ccf2'}
    m = json.load(gzip.open(R + 'data/zeme/corine/meta.json.gz')); vals = m['values'][0]
    def c_of(code):
        for k in sorted(col, key=len, reverse=True):
            if code.startswith(k): return col[k]
        return '#888888'
    for fn in glob.glob(R + 'data/zeme/corine/*_*.json.gz'):
        for f in json.load(gzip.open(fn))['features']:
            ctx.new_path(); path(ctx, shape(f['g']), tf); ctx.set_source_rgba(*hexc(c_of(vals[f['p'][0]]), 0.92)); ctx.fill()
def L_tankis(ctx, tf):
    # magma
    stops = [(0, '#000004'), (0.15, '#2c115f'), (0.35, '#721f81'), (0.55, '#b73779'), (0.75, '#f1605d'), (0.9, '#feb078'), (1, '#fcfdbf')]
    def cm(t):
        for (a, ca), (b, cb) in zip(stops, stops[1:]):
            if t <= b:
                u = (t - a) / (b - a); x, y = hexc(ca), hexc(cb); return tuple(x[i] + (y[i] - x[i]) * u for i in range(3))
        return hexc(stops[-1][1])[:3]
    ctx.set_source_rgb(*cm(0.04)); path(ctx, lt, tf); ctx.fill()
    for f in json.load(gzip.open(R + 'data/tem/gyventojai-1km.json.gz'))['features']:
        v = f['properties'].get('v') or 0
        if v <= 0: continue
        t = min(1, math.log10(v + 1) / 3.8)
        ctx.new_path(); path(ctx, shape(f['geometry']), tf); ctx.set_source_rgb(*cm(0.08 + 0.92 * t)); ctx.fill()
def L_ldk(ctx, tf):
    d = json.load(open(R + 'data/istorija-v2.json'))
    pal = ['#e9d8a6', '#d9b26f', '#c99a4b', '#e3c27a', '#b9853b', '#f0dfae', '#cfa461']
    for i, f in enumerate(d['u_g1392']):
        ctx.new_path(); path(ctx, shape(f['geometry']).buffer(0), tf); ctx.set_source_rgb(*hexc(pal[i % len(pal)])[:3]); ctx.fill_preserve()
        ctx.set_source_rgba(0.35, 0.22, 0.08, 0.9); ctx.set_line_width(1.1); ctx.set_dash([4, 3]); ctx.stroke(); ctx.set_dash([])
def L_gamta(ctx, tf):
    ctx.set_source_rgb(*hexc('#0f2a1e')[:3]); path(ctx, lt, tf); ctx.fill()
    for fn, c, a in [('natura', '#2f9e5b', 0.75), ('saugomos', '#7bd389', 0.55)]:
        for f in json.load(gzip.open(R + f'data/tem/{fn}.json.gz'))['features']:
            ctx.new_path(); path(ctx, shape(f['geometry']).buffer(0), tf); ctx.set_source_rgba(*hexc(c, a)); ctx.fill()
    for f in json.load(open('/home/claude/raw/pds_10_01_AM.WaterBodyForWFD_Lake.json'))['features']:
        if not f.get('geometry'): continue
        ctx.new_path(); path(ctx, shape(f['geometry']).buffer(0), tf); ctx.set_source_rgba(*hexc('#4cc9f0', 0.95)); ctx.fill()
    ctx.set_source_rgba(*hexc('#4cc9f0', 0.8)); ctx.set_line_width(0.7)
    for f in json.load(open('/home/claude/raw/pds_10_02_AM.WaterBodyForWFD_River.json'))['features']:
        g = f.get('geometry')
        if not g: continue
        g = shape(g)
        for ln in (g.geoms if hasattr(g, 'geoms') else [g]):
            if ln.geom_type != 'LineString': continue
            cs = list(ln.coords); ctx.move_to(*tf(*cs[0][:2]))
            for c in cs[1:]: ctx.line_to(*tf(*c[:2]))
        ctx.stroke()
def L_kadastras(ctx, tf):
    random.seed(7)
    for f in json.load(gzip.open(R + 'data/tem/kadastro-vietoves.json.gz'))['features']:
        h = random.choice([0.55, 0.6, 0.66, 0.72, 0.5]); l = random.uniform(0.32, 0.6); s = random.uniform(0.45, 0.75)
        ctx.new_path(); path(ctx, shape(f['geometry']).buffer(0), tf); ctx.set_source_rgb(*colorsys.hls_to_rgb(h, l, s)); ctx.fill_preserve()
        ctx.set_source_rgba(0.05, 0.07, 0.12, 0.8); ctx.set_line_width(0.6); ctx.stroke()
def L_rinkimai(ctx, tf):
    col = {'LSDP': '#d7191c', 'TS-LKD': '#0b8f8a', 'NA': '#1f3a93', 'DSVL': '#7b4fb0', 'LS': '#f28e1c', 'LVŽS': '#3a9d23', 'LLRA-KŠS': '#a0522d', 'LP': '#e75ca7'}
    r = json.load(gzip.open(R + 'data/rinkimai/2024-seimas.json.gz'))['apl']
    for f in json.load(gzip.open(R + 'data/rinkimai/apylinkes.json.gz'))['features']:
        res = r.get(f['properties']['k'])
        if not res or not res.get('pl'): continue
        w = max(res['pl'], key=res['pl'].get)
        ctx.new_path(); path(ctx, shape(f['geometry']).buffer(0), tf); ctx.set_source_rgb(*hexc(col.get(w, '#90a4ae'))[:3]); ctx.fill_preserve()
        ctx.set_source_rgba(1, 1, 1, 0.35); ctx.set_line_width(0.4); ctx.stroke()
def topo_rgba():
    import numpy as np
    dem = np.load('/home/claude/raw/dem_merc.npy').astype(np.float64)
    gy, gx = np.gradient(dem)
    z = 25.0; slope = np.arctan(z * np.hypot(gx, gy) / 400); aspect = np.arctan2(-gx, gy)
    az, alt = math.radians(315), math.radians(40)
    hs = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect); hs = np.clip(hs, 0, 1)
    stops = [(0, (46, 110, 76)), (40, (90, 150, 80)), (90, (170, 190, 100)), (140, (225, 205, 120)), (190, (200, 150, 90)), (240, (160, 105, 70)), (300, (235, 225, 215))]
    rgb = np.zeros(dem.shape + (3,))
    for (h0, c0), (h1, c1) in zip(stops, stops[1:]):
        m = (dem >= h0) & (dem < h1); t = ((dem - h0) / (h1 - h0))[m][:, None]
        rgb[m] = np.array(c0) + (np.array(c1) - np.array(c0)) * t
    rgb[dem < 0] = stops[0][1]
    shade = 0.45 + 0.75 * hs
    rgb = np.clip(rgb * shade[..., None], 0, 255).astype(np.uint8)
    H, W = dem.shape; buf = np.zeros((H, W, 4), np.uint8); buf[..., 0] = rgb[..., 2]; buf[..., 1] = rgb[..., 1]; buf[..., 2] = rgb[..., 0]; buf[..., 3] = 255
    return buf
def L_topo(ctx, tf):
    buf = topo_rgba(); H, W = buf.shape[:2]
    img = cairo.ImageSurface.create_for_data(bytearray(buf.tobytes()), cairo.FORMAT_ARGB32, W, H, W * 4)
    x0, y0 = tf(20.93, 56.46); x1, y1 = tf(26.86, 53.88)
    ctx.save(); ctx.translate(x0, y0); ctx.scale((x1 - x0) / W, (y1 - y0) / H); ctx.set_source_surface(img, 0, 0)
    ctx.get_source().set_filter(cairo.FILTER_BEST); ctx.paint(); ctx.restore()
LAYERS = [('Žemės danga', L_corine), ('Seimo rinkimai 2024', L_rinkimai), ('Gyventojų tankis', L_tankis), ('Reljefas', L_topo), ('Kadastro vietovės', L_kadastras)]
def render(variant, out, layers=None, gap=7, spread=0, big=False, slide=None):
    global LAYERS
    LAYERS_ = layers or LAYERS
    if variant == 'A': tf = make_tf(40, 20, 1120, 590)
    elif big: tf = make_tf(450, 45, 720, 540)
    else: tf = make_tf(330, 50, 840, 520)
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); ctx = cairo.Context(surf)
    g = cairo.LinearGradient(0, 0, W, H); g.add_color_stop_rgb(0, 0.055, 0.063, 0.075); g.add_color_stop_rgb(1, 0.09, 0.10, 0.12)
    ctx.set_source(g); ctx.paint()
    # pjūviai: įstrižos juostos (kampas ~70°), tarpai 7 px, kiekviena dalis truputį pastumta
    x0, _ = tf(20.93, 56.46); x1, _ = tf(26.86, 56.46)
    ang = math.radians(18); dx_per_y = math.tan(ang)
    n = len(LAYERS_); edges = [x0 + (x1 - x0) * i / n for i in range(n + 1)]

    for i, (name, fn) in enumerate(LAYERS_):
        a, b = edges[i] + (gap / 2 if i else -50), edges[i + 1] - (gap / 2 if i < n - 1 else -50)
        yc = H / 2
        quad = [(a + (0 - yc) * -dx_per_y, 0), (b + (0 - yc) * -dx_per_y, 0), (b + (H - yc) * -dx_per_y, H), (a + (H - yc) * -dx_per_y, H)]
        off = (i - (n - 1) / 2) * 2.5
        sx = (i - (n - 1) / 2) * spread
        sl = slide[i] if slide else 0  # praslydimas išilgai pjūvio
        L = math.hypot(dx_per_y, 1); ux, uy = -dx_per_y / L, 1 / L
        ctx.save(); ctx.translate(sx + ux * sl, (0 if slide else off * (1 if i % 2 else -1)) + uy * sl)
        ctx.new_path(); ctx.move_to(*quad[0]); [ctx.line_to(*q) for q in quad[1:]]; ctx.close_path(); ctx.clip()
        ctx.new_path(); path(ctx, lt, tf); ctx.clip()
        fn(ctx, tf)
        ctx.reset_clip()
        ctx.new_path(); ctx.move_to(*quad[0]); [ctx.line_to(*q) for q in quad[1:]]; ctx.close_path(); ctx.clip()
        ctx.new_path(); path(ctx, lt, tf); ctx.set_source_rgba(1, 1, 1, 0.85); ctx.set_line_width(1.4); ctx.stroke()
        ctx.restore()
        if variant == 'X':
            # užrašas po juosta
            ltp = affinity.affine_transform(lt.simplify(0.01), [1, 0, 0, 1, 0, 0])
            from shapely.ops import transform as _tr
            ltpx = _tr(lambda X, Y, Z=None: tuple(zip(*[tf(x_, y_) for x_, y_ in zip(X, Y)])), lt.simplify(0.01))
            part = ltpx.intersection(Polygon(quad))
            by = part.bounds[3] + 22; bot = part.intersection(box(0, part.bounds[3] - 40, W, part.bounds[3])); cx = bot.centroid.x
            ctx.select_font_face('DejaVu Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL); ctx.set_font_size(12.5)
            ext = ctx.text_extents(name); ctx.move_to(cx - ext[2] / 2, min(by, H - 12)); ctx.set_source_rgba(1, 1, 1, 0.72); ctx.show_text(name)
    if variant == 'C' or variant == 'B':
        fs = 56 if big else 46; ty = 230 if big else 250
        ctx.select_font_face('DejaVu Serif', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); ctx.set_font_size(fs)
        ctx.set_source_rgb(1, 1, 1); ctx.move_to(54, ty); ctx.show_text('Lietuvos'); ctx.move_to(54, ty + fs * 1.15); ctx.show_text('žemėlapis')
        ctx.select_font_face('DejaVu Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL); ctx.set_font_size(17); ctx.set_source_rgba(1, 1, 1, 0.7)
        if big: ctx.set_font_size(21)
        for k, t in enumerate(['Ribos, gamta, gyventojai,', 'istorija, sklypai – viename', 'interaktyviame žemėlapyje']): ctx.move_to(58, (ty + fs * 1.15 + 50 if big else 350) + k * (28 if big else 24)); ctx.show_text(t)
        # juostų sąrašas su spalvų žymekliais (iš kairės į dešinę)
        sw = ['#9be04a', '#d7191c', '#b73779', '#c9b47a', '#4f7ff0']
        ctx.select_font_face('DejaVu Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL); ctx.set_font_size(13.5)
        for k, (nm, _) in enumerate(LAYERS_ if not big else []):
            yy = 440 + k * 21
            ctx.set_source_rgb(*hexc(sw[k])[:3]); ctx.rectangle(58, yy - 10, 10, 10); ctx.fill()
            ctx.set_source_rgba(1, 1, 1, 0.68); ctx.move_to(76, yy); ctx.show_text(nm)
        if variant == 'C':
            ctx.set_source_rgb(*hexc('#f4c430')[:3]); ctx.select_font_face('DejaVu Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); ctx.set_font_size(19)
            if big: ctx.set_font_size(26)
            ctx.move_to(58, 560 if big else 580); ctx.show_text('lt-zemelapis.lt')
    surf.write_to_png(out)
ALL = dict(LAYERS)
ALL['Gamta ir vandenys'] = L_gamta
if 'S' in sys.argv:
    render('C', '/home/claude/og/og-D4.png', [(k, ALL[k]) for k in ['Žemės danga', 'Seimo rinkimai 2024', 'Gyventojų tankis', 'Kadastro vietovės']], gap=14, spread=10, big=True, slide=[-26, 14, -12, 24]); print('ok D4')
    render('C', '/home/claude/og/og-E4.png', [(k, ALL[k]) for k in ['Žemės danga', 'Gyventojų tankis', 'Kadastro vietovės']], gap=16, spread=14, big=True, slide=[-28, 16, -20]); print('ok E4')
if 'D' in sys.argv:
    render('C', '/home/claude/og/og-D3.png', [(k, ALL[k]) for k in ['Žemės danga', 'Seimo rinkimai 2024', 'Gyventojų tankis', 'Kadastro vietovės']], gap=14, spread=10, big=True); print('ok D')
if 'E' in sys.argv:
    render('C', '/home/claude/og/og-E3.png', [(k, ALL[k]) for k in ['Žemės danga', 'Gyventojų tankis', 'Kadastro vietovės']], gap=16, spread=14, big=True); print('ok E')
