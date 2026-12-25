#!/usr/bin/env python3
"""LiDAR (NŽT Lidar_DR_LT, LAZ lapai 1 km², LKS94 / LAS07) → reljefas, pastatų aukščiai ir stogai, medžiai.

Eiga (viskas laikoma ../lt-zemelapis-lidar/, ne repozitorijoje – atsisiuntimo nuorodos asmeninės, jų platinti negalima):
  python3 scripts/lidar.py nuorodos lapai.zip      # geoportal.lt užsakymo Shape failas (lapų schema su nuorodomis)
  python3 scripts/lidar.py siusti                  # LAZ failai pagal nuorodas (tęsia nutrūkusius); ZIP išskleidžiami
  python3 scripts/lidar.py isskleisti              # ranka įkelti ZIP iš zip/ aplanko → laz/
  python3 scripts/lidar.py info [failas.laz]       # taškų skaičius, tankis, klasės, papildomi laukai, metai
  python3 scripts/lidar.py apdoroti                # kiekvienam lapui: DTM/DSM/CHM GeoTIFF, pastatai, medžiai
  python3 scripts/lidar.py zemelapis               # žemėlapiui: reljefas Terrarium PMTiles, pastatai JSON, medžiai PMTiles
  python3 scripts/lidar.py testas                  # sintetinis lapas su tikrais GRPK kontūrais – patikrina visą eigą

Lapo produktai (0,5 m gardelė):
  DTM – žemė (2 kl.), vidurkis langelyje; tuštumos po pastatais užpildomos interpoliacija;
  DSM – aukščiausias taškas (be triukšmo 7/18 kl.); CHM – augmenijos (3–5 kl.) aukštis virš žemės.
Pastatai (GRPK kontūrai iš INSPIRE WFS, raktas – localid): žemės aukštis aplink, karnizo (p10) ir aukščiausio taško (p99)
  aukštis, stogo tipas (plokščias / vienšlaitis / dvišlaitis / keturšlaitis / sudėtingas), nuolydis, kraigo kryptis.
Medžiai: CHM vietiniai maksimumai ≥ 3 m – vieta, aukštis, lajos spindulys.

Šaltinio nurodymas (geoportal.lt sąlygos + NŽT, CC BY 4.0): „Lidar_DR_LT © Nacionalinė žemės tarnyba prie Aplinkos
ministerijos, <atsisiuntimo metai-mėnuo>“ – įrašoma į visų produktų metaduomenis (žr. ATTR).
Reikia: laspy[lazrs], numpy, scipy, rasterio, shapely, geopandas, pyproj, pmtiles; medžiams PMTiles – tippecanoe.
"""
import argparse, csv, glob, io, json, math, os, re, subprocess, sys, time, urllib.request, zipfile
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.environ.get('LIDAR_DIR') or os.path.join(os.path.dirname(ROOT), 'lt-zemelapis-lidar')
RES = 0.5
CRS = 'EPSG:3346'
WFS = ('https://www.inspire-geoportal.lt/geoserver/bu/wfs?service=WFS&version=2.0.0&request=GetFeature'
       '&typeNames=bu:BU.Building_polygon&outputFormat=application/json&srsName=EPSG:3346')
NOISE = (7, 18)
VEG = (3, 4, 5)


def attr(month=None):
    return f"Lidar_DR_LT © Nacionalinė žemės tarnyba prie Aplinkos ministerijos, {month or time.strftime('%Y-%m')}"


def P(*a):
    return os.path.join(WORK, *a)


def log(*a):
    print(*a, flush=True)


# ───────────────────────── nuorodos ir atsisiuntimas ─────────────────────────
def cmd_nuorodos(a):
    import geopandas as gpd
    src = a.failas
    if src.lower().endswith('.csv'):  # geoportal.lt LiDAR_lapai_URL.csv: INDEKSAS, PAVAD, LIDAR_LAZ
        rows = []
        for r in csv.DictReader(open(src, encoding='utf-8-sig')):
            url = next((v for v in r.values() if str(v).startswith('http')), None)
            if not url: continue
            nm = re.sub(r'[^\w.-]+', '_', r.get('INDEKSAS') or os.path.basename(url)).strip('_')
            rows.append({'lapas': re.sub(r'\.(zip|la[sz])$', '', nm, flags=re.I), 'url': url, 'pavad': r.get('PAVAD', '')})
        os.makedirs(P(), exist_ok=True)
        with open(P('nuorodos.csv'), 'w', newline='') as f:
            w = csv.DictWriter(f, fieldnames=['lapas', 'url', 'pavad']); w.writeheader(); w.writerows(rows)
        log(f'{len(rows)} lapai → {P("nuorodos.csv")}. Nuorodos asmeninės – nekelti į repozitoriją.')
        return
    if src.lower().endswith('.zip'):
        gdf = gpd.read_file('zip://' + os.path.abspath(src))
    else:
        gdf = gpd.read_file(src)
    gdf = gdf.to_crs(CRS) if gdf.crs else gdf.set_crs(CRS)
    url_col = next((c for c in gdf.columns if c != 'geometry' and gdf[c].astype(str).str.match(r'https?://').mean() > 0.5), None)
    if not url_col:
        sys.exit(f'Nerastas laukas su nuorodomis. Laukai: {list(gdf.columns)}')
    name_col = next((c for c in gdf.columns if re.search(r'(name|pavad|lapas|tile|nr|id)', c, re.I) and c not in ('geometry', url_col)), None)
    os.makedirs(P(), exist_ok=True)
    rows = []
    for i, r in gdf.iterrows():
        url = str(r[url_col]).strip()
        nm = str(r[name_col]) if name_col else None
        nm = re.sub(r'[^\w.-]+', '_', nm or os.path.basename(url.split('?')[0]) or f'lapas_{i}')
        nm = re.sub(r'\.la[sz]$', '', nm, flags=re.I)
        b = r.geometry.bounds
        year = next((str(r[c]) for c in gdf.columns if re.search(r'(year|metai|data|date)', c, re.I) and c != 'geometry'), '')
        rows.append({'lapas': nm, 'url': url, 'xmin': round(b[0]), 'ymin': round(b[1]), 'xmax': round(b[2]), 'ymax': round(b[3]), 'metai': year})
    with open(P('nuorodos.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    gdf[[c for c in gdf.columns if c != url_col]].to_file(P('lapai.geojson'), driver='GeoJSON')
    log(f'{len(rows)} lapai → {P("nuorodos.csv")} (laukas „{url_col}“). Nuorodos asmeninės – nekelti į repozitoriją.')


def cmd_siusti(a):
    rows = list(csv.DictReader(open(P('nuorodos.csv'))))
    os.makedirs(P('laz'), exist_ok=True)
    for i, r in enumerate(rows, 1):
        dst = P('laz', r['lapas'] + '.laz')
        if os.path.exists(dst) and os.path.getsize(dst) > 0:
            log(f'[{i}/{len(rows)}] {r["lapas"]}: jau yra'); continue
        tmp = dst + '.part'
        have = os.path.getsize(tmp) if os.path.exists(tmp) else 0
        req = urllib.request.Request(r['url'], headers={'Range': f'bytes={have}-'} if have else {})
        t0 = time.time()
        with urllib.request.urlopen(req, timeout=120) as resp, open(tmp, 'ab' if have and resp.status == 206 else 'wb') as f:
            ctype = resp.headers.get('Content-Type', '')
            while True:
                b = resp.read(1 << 20)
                if not b: break
                f.write(b)
        with open(tmp, 'rb') as f: head = f.read(4)
        if head == b'PK\x03\x04':  # geoportal.lt atiduoda ZIP (M1:10 000 lapas, gali būti keli LAZ)
            extract_zip(tmp, r['lapas']); os.remove(tmp); open(dst, 'w').close()  # tuščias žymeklis – lapas jau išskleistas
        elif head == b'LASF':
            os.replace(tmp, dst)
        else:
            sys.exit(f'{r["lapas"]}: gautas ne LAZ failas ({ctype}); gal baigėsi nuorodos galiojimas?')
        log(f'[{i}/{len(rows)}] {r["lapas"]}: {os.path.getsize(dst)/1e6:.0f} MB per {time.time()-t0:.0f} s')


def extract_zip(zfn, base):
    """ZIP → LAZ failai laz/ aplanke (dideli vėliau skaidomi į 1 km lapus)."""
    with zipfile.ZipFile(zfn) as z:
        for n in z.namelist():
            if not n.lower().endswith(('.laz', '.las')): continue
            out = P('laz', re.sub(r'[^\w.-]+', '_', os.path.basename(n)))
            with z.open(n) as src, open(out, 'wb') as d:
                while True:
                    b = src.read(1 << 24)
                    if not b: break
                    d.write(b)
            log(f'   išskleista: {os.path.basename(out)} ({os.path.getsize(out)/1e6:.0f} MB)')


def cmd_isskleisti(a):
    """Jau atsisiųsti ZIP (pvz. įkelti ranka į zip/ aplanką) → laz/."""
    os.makedirs(P('laz'), exist_ok=True)
    for z in sorted(glob.glob(P('zip', '*.zip'))):
        log(os.path.basename(z)); extract_zip(z, os.path.basename(z)[:-4])


SPLIT = 1000.0   # lapo dydis m
BUF = 25.0       # persidengimas, kad pastatai ir reljefas lapų kraštuose būtų vientisi


def split_large(fn):
    """Didelį LAZ (pvz. 5×5 km M1:10 000 lapą) suskaido į 1 km lapus su 25 m persidengimu; originalas perkeliamas į laz/didieji/."""
    import laspy
    with laspy.open(fn) as f:
        h = f.header
        if (h.maxs[0] - h.mins[0]) <= SPLIT * 1.2 and (h.maxs[1] - h.mins[1]) <= SPLIT * 1.2: return False
        base = re.sub(r'\.la[sz]$', '', os.path.basename(fn), flags=re.I)
        log(f'{base}: {h.point_count:,} tšk., skaidoma į {SPLIT:.0f} m lapus…')
        writers = {}
        try:
            for ch in f.chunk_iterator(3_000_000):
                x, y = np.asarray(ch.x), np.asarray(ch.y)
                keys = set()
                for dx in (-BUF, BUF):
                    for dy in (-BUF, BUF):
                        keys |= set(zip(np.floor((x + dx) / SPLIT).astype(int).tolist(), np.floor((y + dy) / SPLIT).astype(int).tolist()))
                for (i, j) in keys:
                    m = (x >= i * SPLIT - BUF) & (x < (i + 1) * SPLIT + BUF) & (y >= j * SPLIT - BUF) & (y < (j + 1) * SPLIT + BUF)
                    if not m.any(): continue
                    w = writers.get((i, j))
                    if w is None:
                        hh = laspy.LasHeader(point_format=h.point_format, version=h.version)
                        hh.scales, hh.offsets = h.scales, h.offsets
                        for v in h.vlrs: hh.vlrs.append(v)
                        w = writers[(i, j)] = laspy.open(P('laz', f'{base}_{i}_{j}.laz'), mode='w', header=hh)
                    w.write_points(ch[m])
        finally:
            for w in writers.values(): w.close()
    os.makedirs(P('laz', 'didieji'), exist_ok=True)
    os.replace(fn, P('laz', 'didieji', os.path.basename(fn)))
    log(f'   → {len(writers)} lapai')
    return True


# ───────────────────────── skaitymas ─────────────────────────
def read_laz(fn, need_extra=False):
    import laspy
    with laspy.open(fn) as f:
        h = f.header
        xs, ys, zs, cs, rn, nr = [], [], [], [], [], []
        for ch in f.chunk_iterator(5_000_000):
            xs.append(np.asarray(ch.x)); ys.append(np.asarray(ch.y)); zs.append(np.asarray(ch.z, dtype=np.float32))
            cs.append(np.asarray(ch.classification, dtype=np.uint8)); rn.append(np.asarray(ch.return_number, dtype=np.uint8)); nr.append(np.asarray(ch.number_of_returns, dtype=np.uint8))
    return dict(x=np.concatenate(xs), y=np.concatenate(ys), z=np.concatenate(zs), c=np.concatenate(cs), r=np.concatenate(rn), n=np.concatenate(nr), header=h)


def cmd_info(a):
    import laspy
    files = [a.failas] if a.failas else sorted(glob.glob(P('laz', '*.la[sz]')))
    for fn in files:
        with laspy.open(fn) as f:
            h = f.header
            extra = [d.name for d in h.point_format.extra_dimensions]
            crs = None
            try: crs = h.parse_crs()
            except Exception: pass
            cls = np.zeros(256, np.int64); zmin, zmax = 1e9, -1e9
            for ch in f.chunk_iterator(5_000_000):
                cls += np.bincount(np.asarray(ch.classification, dtype=np.uint8), minlength=256)
                zmin = min(zmin, float(ch.z.min())); zmax = max(zmax, float(ch.z.max()))
        area = (h.maxs[0] - h.mins[0]) * (h.maxs[1] - h.mins[1])
        log(f'{os.path.basename(fn)}: {h.point_count:,} tšk., {h.point_count/max(area,1):.1f} tšk./m², LAS {h.version}, formatas {h.point_format.id}, '
            f'data {h.creation_date}, CRS {crs.to_epsg() if crs else "nenurodyta (laikoma LKS94)"}')
        log(f'   X {h.mins[0]:.0f}–{h.maxs[0]:.0f}, Y {h.mins[1]:.0f}–{h.maxs[1]:.0f}, Z {zmin:.1f}–{zmax:.1f}')
        log('   klasės: ' + ', '.join(f'{k}: {v:,}' for k, v in enumerate(cls) if v))
        if extra: log(f'   papildomi laukai (ne visos programos juos skaito; čia nesvarbu): {extra}')


# ───────────────────────── gardelė ─────────────────────────
def grid(pts, x0, y1, W, H, sel, how):
    x, y, z = pts['x'][sel], pts['y'][sel], pts['z'][sel]
    ix = ((x - x0) / RES).astype(np.int64); iy = ((y1 - y) / RES).astype(np.int64)
    ok = (ix >= 0) & (ix < W) & (iy >= 0) & (iy < H)
    k = iy[ok] * W + ix[ok]; z = z[ok]
    out = np.full(W * H, np.nan, np.float32)
    if not len(k): return out.reshape(H, W)
    if how == 'mean':
        s = np.bincount(k, z.astype(np.float64), W * H); n = np.bincount(k, None, W * H)
        m = n > 0; out[m] = (s[m] / n[m]).astype(np.float32)
    else:  # max
        o = np.lexsort((z, k)); k, z = k[o], z[o]
        last = np.r_[k[1:] != k[:-1], True]
        out[k[last]] = z[last]
    return out.reshape(H, W)


def fill(a, max_dist=400):
    from rasterio.fill import fillnodata
    m = ~np.isnan(a)
    if m.all() or not m.any(): return a
    b = np.where(m, a, 0).astype(np.float32)
    r = fillnodata(b, mask=m.astype(np.uint8), max_search_distance=max_dist, smoothing_iterations=2)
    r[~m & (r == 0)] = np.nan if not m.any() else r[~m & (r == 0)]
    return r


def write_tif(fn, arr, x0, y1, nodata=np.nan, desc=None):
    import rasterio
    from rasterio.transform import from_origin
    prof = dict(driver='GTiff', height=arr.shape[0], width=arr.shape[1], count=1, dtype='float32', crs=CRS,
                transform=from_origin(x0, y1, RES, RES), nodata=nodata, compress='deflate', predictor=3, tiled=True,
                blockxsize=256, blockysize=256)
    with rasterio.open(fn, 'w', **prof) as d:
        d.write(arr.astype(np.float32), 1)
        d.update_tags(SOURCE=attr(), **({'DESCRIPTION': desc} if desc else {}))


# ───────────────────────── pastatai ─────────────────────────
def footprints(bounds, cache):
    import geopandas as gpd
    if os.path.exists(cache):
        return gpd.read_file(cache)
    x0, y0, x1, y1 = bounds
    feats, start = [], 0
    while True:
        url = f'{WFS}&bbox={x0},{y0},{x1},{y1},EPSG:3346&count=5000&startIndex={start}&sortBy=ogc_fid'
        for t in range(3):
            try:
                with urllib.request.urlopen(url, timeout=120) as r: js = json.load(r); break
            except Exception as e:
                if t == 2: raise
                time.sleep(5)
        fs = js.get('features', []); feats += fs
        if len(fs) < 5000: break
        start += 5000
    gdf = gpd.GeoDataFrame.from_features(feats, crs=CRS)
    if len(gdf):
        gdf = gdf[['localid', 'geometry']]
    else:
        gdf = gpd.GeoDataFrame({'localid': []}, geometry=[], crs=CRS)
    gdf.to_file(cache, driver='GeoJSON')
    return gdf


LAB = {}
ROOF = ['plokščias', 'vienšlaitis', 'dvišlaitis', 'keturšlaitis', 'sudėtingas']


def roof_shape(dsm_cells, mask):
    """Stogo tipas pagal DSM nuolydžius kontūro viduje."""
    gy, gx = np.gradient(dsm_cells, RES)
    slope = np.degrees(np.arctan(np.hypot(gx, gy)))
    inner = mask.copy()
    # be kraštinių langelių (sienos)
    from scipy.ndimage import binary_erosion
    inner = binary_erosion(mask, iterations=2) if binary_erosion(mask, iterations=2).sum() >= 8 else mask
    s = slope[inner]; s = s[np.isfinite(s)]
    if len(s) < 6: return 4, 0.0, None
    steep = np.isfinite(slope) & inner & (slope > 8) & (slope < 70)
    fr = steep.sum() / max(inner.sum(), 1)
    med = float(np.median(slope[steep])) if steep.any() else 0.0
    if fr < 0.35: return 0, float(np.median(s)), None
    # nuolydžio kryptis (aspektas): rodo į kurią pusę leidžiasi; 0° – šiaurė
    asp = (np.degrees(np.arctan2(-gx, gy)) + 360) % 360  # eilutės auga į pietus → gy>0 reiškia kyla į pietus
    asp = asp[steep]
    bins = np.bincount(((asp + 45) % 360 // 90).astype(int), minlength=4) / len(asp)
    o = np.argsort(bins)[::-1]
    if bins[o[0]] > 0.75: t = 1
    elif bins[o[0]] + bins[o[1]] > 0.8 and (o[0] - o[1]) % 2 == 0: t = 2
    elif (bins > 0.12).sum() >= 4: t = 3
    else: t = 4
    ridge = None
    if t == 2:  # kraigas statmenas vyraujančiam nuolydžiui; tiksliau – pagal vidutinę ašį
        a2 = np.radians(asp * 2); ang = (np.degrees(np.arctan2(np.sin(a2).mean(), np.cos(a2).mean())) / 2) % 180
        ridge = round((ang + 90) % 180)
    return t, med, ridge


def buildings(pts, dtm, dsm, x0, y1, bounds, cache):
    from rasterio.features import rasterize
    from rasterio.transform import from_origin
    from scipy.ndimage import binary_dilation, find_objects
    gdf = footprints(bounds, cache)
    if not len(gdf): return []
    H, W = dtm.shape
    tr = from_origin(x0, y1, RES, RES)
    shapes = [(g, i + 1) for i, g in enumerate(gdf.geometry) if g is not None and not g.is_empty]
    lab = rasterize(shapes, out_shape=(H, W), transform=tr, fill=0, dtype='int32', all_touched=False)
    LAB['lab'] = lab
    # pastatų taškai (6 kl.; jei klasifikacijos nėra – visi ne žemės taškai > 2 m)
    x, y, z, c = pts['x'], pts['y'], pts['z'], pts['c']
    ix = ((x - x0) / RES).astype(np.int64); iy = ((y1 - y) / RES).astype(np.int64)
    ok = (ix >= 0) & (ix < W) & (iy >= 0) & (iy < H)
    has6 = (c == 6).any()
    sel = ok & ((c == 6) if has6 else ~np.isin(c, (2,) + NOISE))
    # kontūro vidus be 0,5 m krašto – kad į mažą priestatą nepatektų gretimo aukšto pastato sienos ar stogo krašto taškai
    core = lab.copy()
    for sh in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        core[np.roll(lab, sh, axis=(0, 1)) != lab] = 0
    li = core[iy[sel], ix[sel]]; zz = z[sel]; m = li > 0
    li, zz = li[m], zz[m]
    order = np.argsort(li, kind='stable'); li, zz = li[order], zz[order]
    starts = np.searchsorted(li, np.arange(1, len(shapes) + 2))
    objs = find_objects(lab)
    out = []
    for k in range(1, len(shapes) + 1):
        sl = objs[k - 1] if k - 1 < len(objs) else None
        if sl is None: continue
        zs = zz[starts[k - 1]:starts[k]]
        # žemė: DTM žiede 1–3 m aplink kontūrą
        pad = 8
        ys_, xs_ = slice(max(sl[0].start - pad, 0), min(sl[0].stop + pad, H)), slice(max(sl[1].start - pad, 0), min(sl[1].stop + pad, W))
        mk = lab[ys_, xs_] == k
        ring = binary_dilation(mk, iterations=6) & ~binary_dilation(mk, iterations=2) & (lab[ys_, xs_] == 0)
        gv = dtm[ys_, xs_][ring]; gv = gv[np.isfinite(gv)]
        if not len(gv): gv = dtm[ys_, xs_][mk]; gv = gv[np.isfinite(gv)]
        if not len(gv): continue
        g = float(np.median(gv)); gmin = float(np.percentile(gv, 5))
        lid = gdf.iloc[k - 1]['localid']
        rec = {'id': lid, 'z0': round(g, 2), 'z0min': round(gmin, 2), 'n': int(len(zs)), 'a': round(float(mk.sum() * RES * RES), 1)}
        dens = len(zs) / max(rec['a'], 1)
        if len(zs) < 8 or dens < 0.5:
            rec['q'] = 0  # per mažai taškų (naujas / nugriautas pastatas ar neklasifikuota)
            out.append(rec); continue
        p = np.percentile(zs, [10, 50, 99])
        rec.update(he=round(float(p[0]) - g, 2), hm=round(float(p[1]) - g, 2), h=round(float(p[2]) - g, 2), zt=round(float(p[2]), 2))
        t, sl_deg, ridge = roof_shape(dsm[ys_, xs_].astype(np.float64), mk)
        rec.update(r=t, rs=round(sl_deg), q=1 if dens >= 2 else 2)
        if ridge is not None: rec['rk'] = ridge
        out.append(rec)
    return out


# ───────────────────────── medžiai ─────────────────────────
def vegetation(pts, chm, dtm, x0, y1, footprints_lab, min_h=3.0):
    """Augmenijos klasės (3–5) taškai → medžiai, stulpai, tiltai / kiti statiniai.
    Automatinė NŽT klasifikacija į „aukštą augmeniją“ kartais priskiria ir tiltus, stulpus, žibintus, pastatų kraštus.
    Skiriama pagal: (1) ar lazeris praeina kiaurai (medžio lajoje vienas impulsas duoda kelis atspindžius, plokščiame
    paviršiuje – vieną), (2) paviršiaus nelygumą (laja nelygi, tilto denis lygus), (3) dydį (stulpas – siauras),
    (4) atstumą iki pastato (sienų ir stogų kraštų taškai)."""
    from scipy.ndimage import gaussian_filter, maximum_filter, label, binary_dilation, binary_opening, uniform_filter, find_objects
    from scipy.spatial import cKDTree
    from rasterio.features import shapes
    H, W = chm.shape
    x, y, c, nret = pts['x'], pts['y'], pts['c'], pts['n']
    v = np.isin(c, VEG)
    ix = ((x[v] - x0) / RES).astype(np.int64); iy = ((y1 - y[v]) / RES).astype(np.int64)
    ok = (ix >= 0) & (ix < W) & (iy >= 0) & (iy < H)
    k = iy[ok] * W + ix[ok]
    cnt = np.bincount(k, minlength=W * H).reshape(H, W).astype(np.float32)
    mul = np.bincount(k, (nret[v][ok] > 1).astype(np.float64), minlength=W * H).reshape(H, W).astype(np.float32)
    # 3×3 langelių (1,5 m) vidurkiai – kad pavieniai taškai nelemtų
    cs, ms = uniform_filter(cnt, 3), uniform_filter(mul, 3)
    multi = np.where(cs > 0, ms / np.maximum(cs, 1e-6), 0)
    c0 = np.nan_to_num(chm, nan=0.0)
    m1 = uniform_filter(c0, 3); m2 = uniform_filter(c0 * c0, 3)
    rough = np.sqrt(np.maximum(m2 - m1 * m1, 0))
    high = c0 > 2.0
    inbld = footprints_lab > 0 if footprints_lab is not None else np.zeros_like(high)
    # „pastatų“ (6 kl.) taškai be GRPK kontūro – tiltai, estakados, stogeliai, tribūnos (pvz. pėsčiųjų tiltas į Nemuno salą)
    b = pts['c'] == 6
    bx = ((x[b] - x0) / RES).astype(np.int64); by = ((y1 - y[b]) / RES).astype(np.int64)
    okb = (bx >= 0) & (bx < W) & (by >= 0) & (by < H)
    zt = np.full(W * H, np.nan, np.float32); kk = by[okb] * W + bx[okb]; zz = pts['z'][b][okb]
    if len(kk):
        o = np.lexsort((zz, kk)); kk, zz = kk[o], zz[o]; last = np.r_[kk[1:] != kk[:-1], True]; zt[kk[last]] = zz[last]
    zt = zt.reshape(H, W) - dtm
    b6 = np.nan_to_num(zt, nan=0) > 2.0
    b6 &= ~binary_dilation(inbld, iterations=6)  # stogų iškyšos ir sienų taškai iki 3 m nuo kontūro – ne atskiri statiniai
    b6 = binary_opening(binary_dilation(b6, iterations=1), iterations=1)
    near_bld = binary_dilation(inbld, iterations=4)
    # plokšti, kiaurai nepraleidžiantys augmenijos klasės paviršiai – irgi statiniai
    flat = high & (multi < 0.12) & (rough < 0.35) & ~near_bld
    flat = binary_opening(flat, iterations=2) | b6
    c0 = np.where(b6 & ~high, np.nan_to_num(zt, nan=0), c0)
    objs = []
    lab_f, nf = label(flat)
    for i, sl in enumerate(find_objects(lab_f), 1):
        m = lab_f[sl] == i; a = m.sum() * RES * RES
        if a < 30: continue
        hh = c0[sl][m]; top = float(np.median(hh))
        hs, ws = m.shape; elong = max(hs, ws) / max(1, min(hs, ws))
        for geom, val in shapes(m.astype(np.uint8), mask=m, transform=(RES, 0, x0 + sl[1].start * RES, 0, -RES, y1 - sl[0].start * RES)):
            if val != 1: continue
            from shapely.geometry import shape as shp
            g = shp(geom).simplify(0.4)
            if g.area < 30: continue
            mrr = g.minimum_rotated_rectangle; cc = list(mrr.exterior.coords)
            e1 = math.dist(cc[0], cc[1]); e2 = math.dist(cc[1], cc[2]); Lm, Wm = max(e1, e2), max(min(e1, e2), 0.1)
            # tiltas / estakada – ilgas ir siauras (bent 4 kartus ilgesnis už plotį, ne platesnis nei 35 m)
            kind = 'tiltas' if Lm / Wm >= 4 and 3 <= Wm <= 35 and Lm >= 30 and g.area >= 150 and top >= 3 else 'statinys'
            objs.append({'t': kind, 'h': round(top, 1), 'a': round(g.area), 'g': [[round(px, 2), round(py, 2)] for px, py in g.exterior.coords]})
    # medžiai: laja be plokščių paviršių ir be pastatų kraštų
    near_st = binary_dilation(flat, iterations=4)  # turėklai, tilto kraštai, statinio sienos
    canopy = high & ~flat & ~near_bld & ~near_st
    sm = gaussian_filter(np.where(canopy, c0, 0), 1.0)
    mx = maximum_filter(sm, size=7)
    peaks = (sm == mx) & (sm >= min_h) & canopy
    py, px = np.nonzero(peaks)
    trees = []
    if len(py):
        cy, cx = np.nonzero(canopy)
        d, nn = cKDTree(np.c_[py, px]).query(np.c_[cy, cx], distance_upper_bound=20)
        okk = np.isfinite(d)
        area = np.bincount(nn[okk], minlength=len(py)) * RES * RES
        mfrac = np.bincount(nn[okk], multi[cy[okk], cx[okk]], minlength=len(py)) / np.maximum(np.bincount(nn[okk], minlength=len(py)), 1)
        for i in range(len(py)):
            hx = float(c0[py[i], px[i]]); X = round(x0 + (px[i] + 0.5) * RES, 2); Y = round(y1 - (py[i] + 0.5) * RES, 2)
            # stulpas / žibintas: siauras ir aukštas, lazeris kiaurai beveik nepraeina
            if area[i] < 3.0 or (area[i] < 6 and hx > 3 * math.sqrt(area[i]) and mfrac[i] < 0.2):
                objs.append({'t': 'stulpas', 'h': round(hx, 1), 'x': X, 'y': Y}); continue
            trees.append({'x': X, 'y': Y, 'h': round(hx, 1), 'rl': round(math.sqrt(area[i] / math.pi), 1)})
    return trees, objs


# ───────────────────────── apdorojimas ─────────────────────────
def process_tile(fn, force=False):
    name = re.sub(r'\.la[sz]$', '', os.path.basename(fn), flags=re.I)
    od = P('lapai', name); done = os.path.join(od, 'baigta.json')
    if os.path.exists(done) and not force:
        return json.load(open(done))
    os.makedirs(od, exist_ok=True)
    t0 = time.time()
    pts = read_laz(fn)
    h = pts['header']
    x0 = math.floor(h.mins[0] / RES) * RES; y0 = math.floor(h.mins[1] / RES) * RES
    x1 = math.ceil(h.maxs[0] / RES) * RES; y1 = math.ceil(h.maxs[1] / RES) * RES
    W, H = int(round((x1 - x0) / RES)), int(round((y1 - y0) / RES))
    c = pts['c']
    good = ~np.isin(c, NOISE)
    dtm_raw = grid(pts, x0, y1, W, H, c == 2, 'mean')
    dtm = fill(dtm_raw)
    dsm = grid(pts, x0, y1, W, H, good, 'max')
    dsm = np.where(np.isnan(dsm), dtm, dsm)
    veg = grid(pts, x0, y1, W, H, np.isin(c, VEG), 'max')
    chm = np.clip(np.nan_to_num(veg - dtm, nan=0.0), 0, 80)
    write_tif(os.path.join(od, 'dtm.tif'), dtm, x0, y1, desc='Žemės paviršius (DTM), LAS07, m')
    write_tif(os.path.join(od, 'dsm.tif'), dsm, x0, y1, desc='Paviršius su objektais (DSM), LAS07, m')
    write_tif(os.path.join(od, 'chm.tif'), chm, x0, y1, nodata=None, desc='Augmenijos aukštis virš žemės, m')
    LAB.clear()
    bl = buildings(pts, dtm, dsm, x0, y1, (x0, y0, x1, y1), os.path.join(od, 'grpk.geojson'))
    tr, ob = vegetation(pts, chm, dtm, x0, y1, LAB.get('lab'))
    json.dump(bl, open(os.path.join(od, 'pastatai.json'), 'w'), ensure_ascii=False)
    json.dump(tr, open(os.path.join(od, 'medziai.json'), 'w'))
    json.dump(ob, open(os.path.join(od, 'objektai.json'), 'w'))
    area = (h.maxs[0] - h.mins[0]) * (h.maxs[1] - h.mins[1])
    info = {'lapas': name, 'taskai': int(h.point_count), 'tankis': round(h.point_count / max(area, 1), 1),
            'zeme_dalis': round(float(np.isfinite(dtm_raw).mean()), 3), 'bbox': [x0, y0, x1, y1],
            'pastatai': len(bl), 'pastatai_su_aukstu': sum(1 for b in bl if b.get('q')), 'medziai': len(tr), 'objektai': len(ob),
            'sek': round(time.time() - t0, 1), 'data': str(h.creation_date or '')}
    json.dump(info, open(done, 'w'), ensure_ascii=False, indent=1)
    return info


def cmd_apdoroti(a):
    for fn in sorted(glob.glob(P('laz', '*.la[sz]'))):
        if os.path.getsize(fn) > 0: split_large(fn)
    files = sorted(f for f in glob.glob(P('laz', '*.la[sz]')) if os.path.getsize(f) > 0)
    if not files: sys.exit(f'Nėra LAZ failų: {P("laz")}')
    for i, fn in enumerate(files, 1):
        inf = process_tile(fn, a.is_naujo)
        log(f'[{i}/{len(files)}] {inf["lapas"]}: {inf["tankis"]} tšk./m², pastatų {inf["pastatai_su_aukstu"]}/{inf["pastatai"]}, '
            f'medžių {inf["medziai"]}, {inf["sek"]} s')



def detect_piers(u, z, gz, sz, umin, umax):
    """Atramos iš LiDAR taškų po deniu: siauri (≤ 4 m) vertikalūs taškų stulpai, siekiantys nuo žemės iki denio.
    u – padėtis išilgai tilto, z – taško aukštis, gz – žemė (DTM), sz – denis (DSM). Grąžina [(u, storis)]."""
    clear = sz - gz
    cand = (z > gz + 0.8) & (z < sz - 2.0) & (clear > 4)
    if cand.sum() < 10: return [], None
    edges = np.arange(umin, umax + 1.0, 1.0); nb = len(edges) - 1
    idx = np.clip(np.digitize(u[cand], edges) - 1, 0, nb - 1)
    rel = (z[cand] - gz[cand]) / np.maximum(clear[cand], 1)
    cnt = np.bincount(idx, minlength=nb).astype(float)
    lo = np.full(nb, 1.0); hi = np.zeros(nb); span = np.zeros(nb)
    za = z[cand] - gz[cand]
    for i in np.unique(idx):
        m_ = idx == i
        if m_.sum() >= 4: r = rel[m_]; lo[i] = np.percentile(r, 10); hi[i] = np.percentile(r, 95); span[i] = np.percentile(za[m_], 95) - np.percentile(za[m_], 10)
    s = np.convolve(cnt, [1, 2, 1], 'same') / 4
    peaks = []
    for i in range(nb):
        if s[i] < 4 or s[i] != s[max(0, i - 3):i + 4].max(): continue
        j0, j1 = max(0, i - 1), min(nb, i + 2)
        # stulpas: siekia nuo apačios (≤ 35 % aukščio) iki viršaus (≥ 65 %)
        if lo[j0:j1].min() > 0.25 or hi[j0:j1].max() < 0.3 or span[j0:j1].max() < min(6.0, 0.6 * float(np.median(clear))): continue
        # siauras: už 4–8 m į abi puses taškų gerokai mažiau
        side = np.concatenate([s[max(0, i - 8):max(0, i - 3)], s[min(nb, i + 4):min(nb, i + 9)]])
        if len(side) and side.mean() > 0.35 * s[i]: continue
        w = 1; j = i - 1
        while j >= 0 and s[j] > s[i] / 2: w += 1; j -= 1
        j = i + 1
        while j < nb and s[j] > s[i] / 2: w += 1; j += 1
        peaks.append((edges[i] + 0.5, float(min(4.0, max(1.2, w)))))
    out = []
    for p in peaks:
        if out and p[0] - out[-1][0] < 8:
            if p[1] > out[-1][1]: out[-1] = p
            continue
        out.append(p)
    return out, len(out)

def bridge_slices(o, dsm_ds, dtm_ds, dsm, dtm, step=3.0, pts=None):
    """Tilto poligonas → (juostos, atramos).
    juostos: [(žiedas LKS94, denio viršaus absoliutus aukštis z, aukštis virš žemės h)] – ~3 m skersinės juostos,
    denio profilis išlygintas išilgai tilto (slenkanti mediana + svertinė tiesinė regresija), todėl nėra laiptelių ir išsišokusių plokščių;
    atramos: [(žiedas, atramos viršus z, aukštis virš žemės h)] – kas ~30 m, kur po deniu yra bent 3 m laisvos erdvės."""
    from shapely.geometry import Polygon, box
    from shapely.affinity import rotate
    from shapely import contains_xy
    g0 = Polygon(o['g']).buffer(0)
    if g0.is_empty: return [(o['g'][:-1], None, o['h'])], []
    # kontūras be dantukų: uždarymas ir supaprastinimas (LiDAR kraštai triukšmingi)
    g = g0.buffer(1.5, join_style=2).buffer(-1.5, join_style=2).simplify(0.6)
    if g.is_empty or g.area < 0.5 * g0.area: g = g0
    if g.geom_type != 'Polygon': g = max(g.geoms, key=lambda q: q.area)
    mrr = list(g.minimum_rotated_rectangle.exterior.coords)
    e = [(mrr[i], mrr[i + 1]) for i in range(4)]
    (a, b) = max(e[:2], key=lambda s: math.dist(*s))
    ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    c = g.centroid
    gr = rotate(g, -ang, origin=c)
    x0, y0, x1, y1 = gr.bounds
    n = max(1, int(math.ceil((x1 - x0) / step)))
    def sample(ds, arr, x, y):
        r, cc = ds.index(x, y)
        if 0 <= r < arr.shape[0] and 0 <= cc < arr.shape[1]:
            v = float(arr[r, cc]); return v if np.isfinite(v) and v > -1000 else None
        return None
    S = []  # (k, poligonas pasuktas, z žalias, žemė centre)
    for k in range(n):
        sl = box(x0 + k * (x1 - x0) / n, y0 - 1, x0 + (k + 1) * (x1 - x0) / n, y1 + 1)
        pr = gr.intersection(sl)
        if pr.is_empty or pr.area < 1: continue
        if pr.geom_type != 'Polygon': pr = max(getattr(pr, 'geoms', [pr]), key=lambda q: q.area)
        if pr.geom_type != 'Polygon': continue
        p = rotate(pr, ang, origin=c)
        minx, miny, maxx, maxy = p.bounds
        X, Y = np.meshgrid(np.arange(minx + 0.25, maxx, 0.5), np.arange(miny + 0.25, maxy, 0.5))
        m = contains_xy(p, X.ravel(), Y.ravel())
        zs = [v for v in (sample(dsm_ds, dsm, x, y) for x, y in zip(X.ravel()[m], Y.ravel()[m])) if v is not None]
        pc = p.centroid; gz = sample(dtm_ds, dtm, pc.x, pc.y)
        # denio paviršius – žemesnis DSM kvartilis (be automobilių, žibintų, turėklų)
        S.append([k, pr, p, float(np.percentile(zs, 35)) if zs else None, gz])
    if not S: return [(o['g'][:-1], None, o['h'])], []
    ks = np.array([s[0] for s in S], float); zr = np.array([np.nan if s[3] is None else s[3] for s in S])
    if np.all(np.isnan(zr)):
        return [([(round(px, 2), round(py, 2)) for px, py in list(s[2].exterior.coords)[:-1]], None, o['h']) for s in S], []
    idx = np.where(~np.isnan(zr))[0]
    zr = np.interp(np.arange(len(zr)), idx, zr[idx])
    # 1) slenkanti mediana (~21 m) išmeta pavienius šuolius; 2) lokali tiesinė regresija (±12 m, trikampiai svoriai) – tolygus profilis
    w = 3; zm = np.array([np.median(zr[max(0, i - w):i + w + 1]) for i in range(len(zr))])
    L = 12.0 / step; zs_ = np.empty_like(zm)
    for i in range(len(zm)):
        d = np.abs(ks - ks[i]); wt = np.clip(1 - d / (L + 1), 0, None)
        if (wt > 0).sum() >= 3:
            A = np.vstack([ks - ks[i], np.ones_like(ks)]).T * np.sqrt(wt)[:, None]
            coef = np.linalg.lstsq(A, zm * np.sqrt(wt), rcond=None)[0]; zs_[i] = coef[1]
        else: zs_[i] = zm[i]
    strips, piers = [], []
    for s, z in zip(S, zs_):
        gz = s[4]; h = max(0.3, z - gz) if gz is not None else o['h']
        strips.append(([(round(px, 2), round(py, 2)) for px, py in list(s[2].exterior.coords)[:-1]], round(float(z), 2), round(float(h), 1)))
    # atramos: pirmiausia – rastos LiDAR taškuose po deniu (detect_piers); jei nerasta – kas ~30 m, kur po deniu ≥ 3 m (apytiksliai)
    Ltot = x1 - x0
    found = []
    if pts is not None and len(pts[0]):
        px_, py_, pz_ = pts
        inside = contains_xy(g.buffer(-0.5), px_, py_)
        px_, py_, pz_ = px_[inside], py_[inside], pz_[inside]
        if len(px_) > 50:
            ar = math.radians(ang)
            u = c.x + (px_ - c.x) * math.cos(ar) + (py_ - c.y) * math.sin(ar)
            def smp(ds, arr):
                T = ~ds.transform; cc, rr = T * (px_, py_)
                return arr[np.clip(rr.astype(int), 0, arr.shape[0] - 1), np.clip(cc.astype(int), 0, arr.shape[1] - 1)]
            found, _ = detect_piers(u, pz_, smp(dtm_ds, dtm), smp(dsm_ds, dsm), x0, x1)
    def add_pier(xp, thick, measured):
        i = int(np.argmin([abs((x0 + (s[0] + 0.5) * Ltot / n) - xp) for s in S]))
        pr = S[i][1]; _, py0, _, py1 = pr.bounds; wy = py1 - py0
        if wy < 2: return
        cy = (py0 + py1) / 2; hw = max(0.8, 0.35 * wy)
        ring = rotate(box(xp - thick / 2, cy - hw, xp + thick / 2, cy + hw), ang, origin=c)
        pc = ring.centroid; gz = sample(dtm_ds, dtm, pc.x, pc.y)
        if gz is None: return
        top = float(zs_[i]) - 1.2
        if top - gz < (1.5 if measured else 3): return
        piers.append(([(round(px, 2), round(py, 2)) for px, py in list(ring.exterior.coords)[:-1]], round(top, 2), round(top - gz, 1), measured))
    for xp, th in found: add_pier(xp, th, 1)
    if not found and Ltot > 25:
        cnt = max(1, int(round((Ltot - 16) / 30)))
        for j in range(cnt): add_pier(x0 + 8 + (Ltot - 16) * (j + 0.5) / cnt, 1.4, 0)
    return strips, piers

# ───────────────────────── žemėlapio produktai ─────────────────────────
def merc_bounds(z, x, y):
    n = 2 ** z; R = 6378137.0; s = 2 * math.pi * R / n; o = math.pi * R
    return (x * s - o, o - (y + 1) * s, (x + 1) * s - o, o - y * s)


def terrarium(hm):
    v = np.clip(np.nan_to_num(hm, nan=0.0) + 32768.0, 0, 65535.99)
    r = np.floor(v / 256); g = np.floor(v - r * 256); b = np.floor((v - np.floor(v)) * 256)
    return np.dstack([r, g, b]).astype(np.uint8)


def png(rgb):
    # WebP be nuostolių; aukštis suapvalinamas iki 1/32 m (~3 cm, mažiau nei LiDAR paklaida) – failas ~2,5 karto mažesnis už PNG
    from PIL import Image
    rgb = rgb.copy(); rgb[..., 2] = (np.round(rgb[..., 2].astype(np.int32) / 8) * 8).clip(0, 248).astype(np.uint8)
    bio = io.BytesIO(); Image.fromarray(rgb, 'RGB').save(bio, 'WEBP', lossless=True, method=6); return bio.getvalue()


def dem_pmtiles(tifs, out, zmax=17, zmin=12):
    import rasterio
    from rasterio.warp import reproject, Resampling, transform_bounds
    from rasterio.transform import from_bounds
    from pmtiles.writer import Writer
    from pmtiles.tile import zxy_to_tileid, TileType, Compression
    srcs = [rasterio.open(t) for t in tifs]
    bb = [transform_bounds(s.crs, 'EPSG:4326', *s.bounds) for s in srcs]
    lon0, lat0 = min(b[0] for b in bb), min(b[1] for b in bb); lon1, lat1 = max(b[2] for b in bb), max(b[3] for b in bb)

    def tx(lon, z): return int((lon + 180) / 360 * 2 ** z)
    def ty(lat, z): r = math.radians(lat); return int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** z)
    tiles = {}
    z = zmax
    for x in range(tx(lon0, z), tx(lon1, z) + 1):
        for y in range(ty(lat1, z), ty(lat0, z) + 1):
            mb = merc_bounds(z, x, y)
            dst = np.full((256, 256), np.nan, np.float32)
            for s, b in zip(srcs, bb):
                tb = transform_bounds('EPSG:3857', 'EPSG:4326', *mb)
                if tb[2] < b[0] or tb[0] > b[2] or tb[3] < b[1] or tb[1] > b[3]: continue
                tmp = np.full((256, 256), np.nan, np.float32)
                reproject(rasterio.band(s, 1), tmp, dst_transform=from_bounds(*mb, 256, 256), dst_crs='EPSG:3857',
                          dst_nodata=np.nan, resampling=Resampling.bilinear)
                dst = np.where(np.isnan(dst), tmp, dst)
            if np.isfinite(dst).any(): tiles[(z, x, y)] = dst
    log(f'z{zmax}: {len(tiles)} plytelių')
    for z in range(zmax - 1, zmin - 1, -1):
        parents = {}
        for (cz, cx, cy), a in tiles.items():
            if cz != z + 1: continue
            k = (z, cx // 2, cy // 2)
            p = parents.setdefault(k, np.full((512, 512), np.nan, np.float32))
            p[(cy % 2) * 256:(cy % 2) * 256 + 256, (cx % 2) * 256:(cx % 2) * 256 + 256] = a
        for k, p in parents.items():
            import warnings
            with np.errstate(all='ignore'), warnings.catch_warnings():
                warnings.simplefilter('ignore', RuntimeWarning)
                tiles[k] = np.nanmean(p.reshape(256, 2, 256, 2), axis=(1, 3))
    ids = sorted((zxy_to_tileid(*k), k) for k in tiles)
    with open(out, 'wb') as f:
        w = Writer(f)
        for tid, k in ids:
            a = tiles[k]
            if np.isnan(a).any():  # už lapų ribų – kraštinė reikšmė, kad nebūtų „sienos“ šešėliuose
                a = fill(a, 600); a = np.where(np.isnan(a), np.nanmean(a), a)
            w.write_tile(tid, png(terrarium(a)))
        w.finalize({'tile_type': TileType.WEBP, 'tile_compression': Compression.NONE, 'min_zoom': zmin, 'max_zoom': zmax,
                    'min_lon_e7': int(lon0 * 1e7), 'min_lat_e7': int(lat0 * 1e7), 'max_lon_e7': int(lon1 * 1e7), 'max_lat_e7': int(lat1 * 1e7),
                    'center_zoom': zmax - 2, 'center_lon_e7': int((lon0 + lon1) / 2 * 1e7), 'center_lat_e7': int((lat0 + lat1) / 2 * 1e7)},
                   {'name': 'LiDAR reljefas', 'encoding': 'terrarium', 'attribution': attr(), 'description': 'DTM 0,5 m (Terrarium), aukščiai LAS07'})
    for s in srcs: s.close()
    return len(ids)


def build_trees(dirs, tf):
    """Medžiai žemėlapiui: kamienas (plonas, iki ~40 % aukščio) ir dviejų pakopų laja (plati apačioje, siauresnė viršuje)."""
    feats = []
    hexa = (lambda x, y, r: [[round(a, 7), round(b, 7)] for a, b in (tf.transform(x + r * math.cos(k * math.pi / 3), y + r * math.sin(k * math.pi / 3)) for k in range(7))])
    for d in dirs:
        for t in json.load(open(os.path.join(d, 'medziai.json'))):
            h = t['h']
            if h < 4: continue  # krūmai ir jauni medeliai – nerodomi
            r = max(1.0, min(t['rl'], 12.0))
            parts = [('k', max(0.2, min(0.5, 0.025 * h)), 0.0, 0.42 * h, 16),
                     ('l', r, 0.35 * h, 0.78 * h, 15),
                     ('l', max(0.6, 0.55 * r), 0.78 * h, h, 15)]
            for kind, rr, b, top, mz in parts:
                feats.append({'type': 'Feature', 'tippecanoe': {'minzoom': mz}, 'geometry': {'type': 'Polygon', 'coordinates': [hexa(t['x'], t['y'], rr)]},
                              'properties': {'p': kind, 'b': round(b, 1), 't': round(top, 1), 'h': h, 'rl': t['rl']}})
    gj = P('isvestis', 'medziai.geojson')
    json.dump({'type': 'FeatureCollection', 'features': feats}, open(gj, 'w'))
    if feats and subprocess.run(['which', 'tippecanoe'], capture_output=True).returncode == 0:
        subprocess.run(['tippecanoe', '-o', P('isvestis', 'medziai.pmtiles'), '--force', '-l', 't', '-Z15', '-z16', '-r1', '--no-feature-limit', '--no-tiny-polygon-reduction',
                        '--no-tile-size-limit', '--quiet', '--attribution', attr(), gj], check=True)
    log(f'medžiai: {len(feats) // 3} (po 3 dalis) → medziai.pmtiles')


def cmd_medziai(a):
    """Tik medžių sluoksnis iš jau apdorotų lapų (LAZ iš naujo neskaitomi)."""
    from pyproj import Transformer
    dirs = sorted(d for d in glob.glob(P('lapai', '*')) if os.path.exists(os.path.join(d, 'baigta.json')))
    os.makedirs(P('isvestis'), exist_ok=True)
    build_trees(dirs, Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True))


def build_objects(dirs, tf):
    # kiti objektai, kuriuos automatinė klasifikacija buvo priskyrusi augmenijai ar pastatams be kontūro
    of, bf = [], []  # bf – tiltai ir atramos (atskiras GeoJSON: naršyklė perskaičiuoja aukštį pagal rodomą reljefą)
    from shapely.geometry import Polygon
    for d in dirs:
        fn = os.path.join(d, 'objektai.json')
        if not os.path.exists(fn): continue
        rs = None
        for o in json.load(open(fn)):
            if o['t'] == 'tiltas':
                # tiltas – skaidomas skersai į ~5 m juostas, kiekvienai – savas denio aukštis (iš DSM) virš žemės juostos centre (DTM),
                # todėl denis eina nuo vieno kranto aukščio iki kito, o ne viena plokštuma (žemėlapis su reljefu kelia kiekvieną juostą pagal jos centrą)
                if rs is None:
                    import rasterio
                    rs = (rasterio.open(os.path.join(d, 'dsm.tif')), rasterio.open(os.path.join(d, 'dtm.tif')))
                    rs = rs + (rs[0].read(1), rs[1].read(1))
                    lz = os.path.join(P('laz'), os.path.basename(d) + '.laz'); bp = None
                    if os.path.exists(lz):
                        import laspy
                        las = laspy.read(lz); cl = np.asarray(las.classification)
                        k = ~np.isin(cl, [2, 3, 4, 5, 6, 7, 9, 18])  # be žemės, augmenijos, pastatų ir triukšmo
                        bp = (np.asarray(las.x)[k], np.asarray(las.y)[k], np.asarray(las.z)[k]); del las
                pts = None
                if bp is not None:
                    gx0, gy0, gx1, gy1 = Polygon(o['g']).bounds
                    mm = (bp[0] > gx0) & (bp[0] < gx1) & (bp[1] > gy0) & (bp[1] < gy1)
                    pts = (bp[0][mm], bp[1][mm], bp[2][mm])
                parts, piers = bridge_slices(o, *rs, pts=pts)
                for ring, z, h in parts:
                    ring = [[round(a, 6), round(b, 6)] for a, b in (tf.transform(px, py) for px, py in ring)]; ring.append(ring[0])
                    pr = {'t': 'tiltas', 'h': h, 'hb': round(max(0.0, h - 1.2), 1), 'a': o.get('a')}
                    if z is not None: pr['z'] = z
                    bf.append({'type': 'Feature', 'geometry': {'type': 'Polygon', 'coordinates': [ring]}, 'properties': pr})
                    of.append({'type': 'Feature', 'geometry': {'type': 'Polygon', 'coordinates': [ring]}, 'properties': {k: v for k, v in pr.items() if k != 'z'}})  # senesnėms versijoms
                for ring, z, h, meas in piers:
                    ring = [[round(a, 6), round(b, 6)] for a, b in (tf.transform(px, py) for px, py in ring)]; ring.append(ring[0])
                    bf.append({'type': 'Feature', 'geometry': {'type': 'Polygon', 'coordinates': [ring]}, 'properties': {'t': 'atrama', 'h': h, 'hb': 0, 'z': z, 'm': meas}})
                continue
            if o['t'] == 'stulpas':
                r = 0.25; ring = [(o['x'] - r, o['y'] - r), (o['x'] + r, o['y'] - r), (o['x'] + r, o['y'] + r), (o['x'] - r, o['y'] + r)]
                hb = 0
            else:
                ring = [tuple(p) for p in o['g'][:-1]]
                hb = round(max(0.0, o['h'] - 1.2), 1) if o['t'] == 'tiltas' else 0
            ring = [[round(a, 7), round(b, 7)] for a, b in (tf.transform(px, py) for px, py in ring)]; ring.append(ring[0])
            of.append({'type': 'Feature', 'geometry': {'type': 'Polygon', 'coordinates': [ring]}, 'properties': {'t': o['t'], 'h': o['h'], 'hb': hb, 'a': o.get('a')}})
    # tiltai: absoliutus denio aukštis z (m virš jūros) – naršyklė iš jo atima reljefo aukštį juostos centre, todėl denis tolygus
    def rr(v): return [rr(x) for x in v] if isinstance(v, list) else v
    json.dump({'type': 'FeatureCollection', 'features': bf}, open(P('isvestis', 'tiltai.json'), 'w'), separators=(',', ':'))
    log(f'tiltai: {sum(f["properties"]["t"] == "tiltas" for f in bf)} juostų, {sum(f["properties"]["t"] == "atrama" for f in bf)} atramų (iš jų rastų LiDAR: {sum(f["properties"].get("m", 0) for f in bf)}) → tiltai.json')
    gj2 = P('isvestis', 'objektai.geojson')
    json.dump({'type': 'FeatureCollection', 'features': of}, open(gj2, 'w'))
    if of and subprocess.run(['which', 'tippecanoe'], capture_output=True).returncode == 0:
        subprocess.run(['tippecanoe', '-o', P('isvestis', 'objektai.pmtiles'), '--force', '-l', 'o', '-Z13', '-z16', '--no-feature-limit', '--no-tiny-polygon-reduction',
                        '--no-tile-size-limit', '--quiet', '--attribution', attr(), gj2], check=True)
    import collections
    log(f'kiti objektai: {dict(collections.Counter(f["properties"]["t"] for f in of))} → objektai.pmtiles')


def cmd_objektai(a):
    from pyproj import Transformer
    dirs = sorted(d for d in glob.glob(P('lapai', '*')) if os.path.exists(os.path.join(d, 'baigta.json')))
    build_objects(dirs, Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True))


def cmd_zemelapis(a):
    from pyproj import Transformer
    dirs = sorted(d for d in glob.glob(P('lapai', '*')) if os.path.exists(os.path.join(d, 'baigta.json')))
    if not dirs: sys.exit('Pirmiausia: apdoroti')
    os.makedirs(P('isvestis'), exist_ok=True)
    n = dem_pmtiles([os.path.join(d, 'dtm.tif') for d in dirs], P('isvestis', 'reljefas-lidar.pmtiles'), a.zmax)
    log(f'reljefas: {n} plytelių → {P("isvestis", "reljefas-lidar.pmtiles")}')
    # pastatai: geriausias įrašas kiekvienam localid (lapų kraštuose pastatas gali patekti į du lapus)
    best = {}
    for d in dirs:
        for b in json.load(open(os.path.join(d, 'pastatai.json'))):
            o = best.get(b['id'])
            if not o or b['n'] > o['n']: best[b['id']] = b
    json.dump({'saltinis': attr(), 'laukai': {'z0': 'žemės aukštis LAS07', 'he': 'karnizo aukštis virš žemės', 'h': 'aukščiausias taškas virš žemės',
               'r': ROOF, 'rs': 'stogo nuolydis °', 'rk': 'kraigo kryptis ° nuo šiaurės', 'q': '0 – per mažai taškų, 1 – gerai, 2 – retai'},
               'pastatai': list(best.values())}, open(P('isvestis', 'pastatai-lidar.json'), 'w'), ensure_ascii=False)
    log(f'pastatai: {len(best)} → pastatai-lidar.json (sujungti su scripts/pastatai.py pagal localid)')
    # 3D pastatai žemėlapiui: GRPK kontūrai + LiDAR aukščiai → PMTiles (sluoksnis „b“, kaip pastatai.py)
    import geopandas as gpd, pandas as pd
    parts = [gpd.read_file(os.path.join(d, 'grpk.geojson')) for d in dirs if os.path.exists(os.path.join(d, 'grpk.geojson'))]
    if parts:
        g = pd.concat(parts).drop_duplicates('localid')
        g = gpd.GeoDataFrame(g, crs=CRS)
        rows = {k: v for k, v in best.items() if v.get('q')}
        g = g[g['localid'].isin(rows)].copy()
        for k in ('h', 'he', 'hm', 'z0', 'r', 'rs', 'rk', 'q'):
            g[k] = [rows[i].get(k) for i in g['localid']]
        g['a'] = g.geometry.area.round(1)
        g = g.to_crs('EPSG:4326')
        gj = P('isvestis', 'pastatai-lidar.geojson'); g.rename(columns={'localid': 'id'}).to_file(gj, driver='GeoJSON')
        if subprocess.run(['which', 'tippecanoe'], capture_output=True).returncode == 0:
            subprocess.run(['tippecanoe', '-o', P('isvestis', 'pastatai-lidar.pmtiles'), '--force', '-l', 'b', '-Z13', '-z16', '--no-tile-size-limit',
                            '--no-feature-limit', '--buffer=4', '--quiet', '--attribution', attr(), gj], check=True)
        log(f'3D pastatai: {len(g)} → pastatai-lidar.pmtiles')
    # aprėptis (lapų ribos) – kad žemėlapis žinotų, kur LiDAR duomenys yra
    from shapely.geometry import box, mapping
    from shapely.ops import unary_union, transform as stf
    cov = unary_union([box(*json.load(open(os.path.join(d, 'baigta.json')))['bbox']) for d in dirs])
    tf2 = Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True).transform
    json.dump({'type': 'Feature', 'properties': {'saltinis': attr(), 'lapai': len(dirs)}, 'geometry': mapping(stf(tf2, cov.simplify(1)))}, open(P('isvestis', 'apreptis.geojson'), 'w'))
    tf = Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True)
    build_trees(dirs, tf)
    build_objects(dirs, tf)


# ───────────────────────── sintetinis testas ─────────────────────────
def cmd_testas(a):
    """Sintetinis 300×300 m lapas Kauno centre su tikrais GRPK kontūrais: žinomi aukščiai ir stogai → ar atkuriami."""
    import laspy, geopandas as gpd
    from shapely import contains_xy
    global WORK
    WORK = P('testas'); os.makedirs(P('laz'), exist_ok=True)
    rng = np.random.default_rng(7)
    x0, y0, S = 497000.0, 6084000.0, 300.0
    gdf = footprints((x0, y0, x0 + S, y0 + S), P('grpk-testas.geojson'))
    dens = a.tankis
    N = int(S * S * dens)
    x = x0 + rng.random(N) * S; y = y0 + rng.random(N) * S
    ground = 70 + 0.02 * (x - x0) + 3 * np.exp(-(((x - x0 - 150) ** 2 + (y - y0 - 150) ** 2) / 4000))
    z = ground + rng.normal(0, 0.03, N); c = np.full(N, 2, np.uint8)
    truth = {}
    kinds = ['plokščias', 'dvišlaitis', 'keturšlaitis']
    for i, (lid, g) in enumerate(zip(gdf['localid'], gdf.geometry)):
        if g is None or g.area < 30: continue
        inside = contains_xy(g, x, y)
        if not inside.any(): continue
        hb = float(rng.uniform(4, 25)); kind = kinds[i % 3] if g.area > 60 else 'plokščias'
        mrr = g.minimum_rotated_rectangle; cx, cy = mrr.centroid.x, mrr.centroid.y
        co = np.array(mrr.exterior.coords)
        e1, e2 = co[1] - co[0], co[2] - co[1]
        L = max(np.hypot(*e1), np.hypot(*e2)); Wd = min(np.hypot(*e1), np.hypot(*e2))
        ax = e1 if np.hypot(*e1) >= np.hypot(*e2) else e2; ax = ax / np.hypot(*ax)
        u = (x[inside] - cx) * ax[0] + (y[inside] - cy) * ax[1]; v = -(x[inside] - cx) * ax[1] + (y[inside] - cy) * ax[0]
        g0 = float(np.median(ground[inside])); pitch = math.tan(math.radians(30))
        if kind == 'plokščias': roof = np.zeros(inside.sum()); top = 0
        elif kind == 'dvišlaitis': roof = (Wd / 2 - np.abs(v)) * pitch; top = Wd / 2 * pitch
        else: roof = np.minimum(Wd / 2 - np.abs(v), L / 2 - np.abs(u)) * pitch; top = Wd / 2 * pitch
        roof = np.clip(roof, 0, None)
        z[inside] = g0 + hb + roof + rng.normal(0, 0.03, inside.sum()); c[inside] = 6
        ridge = round((math.degrees(math.atan2(ax[0], ax[1]))) % 180)
        truth[lid] = {'h': hb + top, 'he': hb, 'r': kind, 'rk': ridge if kind == 'dvišlaitis' else None}
    # medžiai
    T = []
    for _ in range(40):
        tx_, ty_ = x0 + rng.random() * S, y0 + rng.random() * S
        if any(contains_xy(gg, tx_, ty_) for gg in gdf.geometry): continue
        th, tr_ = rng.uniform(6, 22), rng.uniform(2, 5)
        d = np.hypot(x - tx_, y - ty_); m = (d < tr_) & (c == 2)
        z[m] = ground[m] + th * (1 - (d[m] / tr_) ** 2) ** 0.5; c[m] = 5
        T.append((tx_, ty_, th))
    hdr = laspy.LasHeader(point_format=6, version='1.4'); hdr.offsets = [x0, y0, 0]; hdr.scales = [0.01, 0.01, 0.01]
    las = laspy.LasData(hdr); las.x, las.y, las.z, las.classification = x, y, z, c
    las.return_number = np.ones(N, np.uint8); las.number_of_returns = np.ones(N, np.uint8)
    las.write(P('laz', 'testas.laz'))
    inf = process_tile(P('laz', 'testas.laz'), True)
    log(json.dumps(inf, ensure_ascii=False))
    res = {b['id']: b for b in json.load(open(P('lapai', 'testas', 'pastatai.json')))}
    dh, de, okr, nr, dr = [], [], 0, 0, []
    for lid, t in truth.items():
        b = res.get(lid)
        if not b or not b.get('q'): continue
        dh.append(b['h'] - t['h']); de.append(b['he'] - t['he']); nr += 1
        okr += ROOF[b['r']] == t['r']
        if t['rk'] is not None and 'rk' in b: dr.append(min(abs(b['rk'] - t['rk']), 180 - abs(b['rk'] - t['rk'])))
    dh, de = np.abs(dh), np.abs(de)
    log(f'Pastatai: {nr}/{len(truth)}; aukščio paklaida med. {np.median(dh):.2f} m (p90 {np.percentile(dh, 90):.2f}); '
        f'karnizo med. {np.median(de):.2f} m; stogo tipas teisingas {okr}/{nr}; kraigo kryptis med. {np.median(dr) if dr else float("nan"):.0f}°')
    tt = json.load(open(P('lapai', 'testas', 'medziai.json')))
    from scipy.spatial import cKDTree
    if tt:
        kd = cKDTree([[t['x'], t['y']] for t in tt]); d, j = kd.query([[t[0], t[1]] for t in T])
        hit = d < 2
        log(f'Medžiai: rasta {hit.sum()}/{len(T)} (≤2 m), aukščio paklaida med. {np.median([abs(tt[j[i]]["h"] - T[i][2]) for i in range(len(T)) if hit[i]]):.2f} m; '
            f'iš viso taškų {len(tt)}')
    a.zmax = 17
    cmd_zemelapis(a)
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest='cmd', required=True)
    s = sp.add_parser('nuorodos'); s.add_argument('failas')
    sp.add_parser('siusti'); sp.add_parser('isskleisti'); sp.add_parser('medziai')
    s = sp.add_parser('info'); s.add_argument('failas', nargs='?')
    s = sp.add_parser('apdoroti'); s.add_argument('--is-naujo', action='store_true')
    s = sp.add_parser('zemelapis'); s.add_argument('--zmax', type=int, default=17)
    sp.add_parser('objektai')
    s = sp.add_parser('testas'); s.add_argument('--tankis', type=float, default=8.0)
    a = ap.parse_args()
    globals()['cmd_' + a.cmd](a)


if __name__ == '__main__':
    main()
