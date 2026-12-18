#!/usr/bin/env python3
"""3D pastatų duomenys: GRPK kontūrai + aukščiai → PMTiles pagal apskritis (data/pastatai/).

Šaltiniai (atsisiųsti į --raw):
  grpk.parquet – GRPK pastatų poligonai (INSPIRE WFS bu:BU.Building_polygon, EPSG:3346), žr. scripts/pastatai-siuntimas.sh
  rc.parquet   – RC pastatų taškai (bu:BU.Building_point): paskirtis (currentuse_title)
  dbsm-lithuania.gpkg – DBSM R2025 (JRC), aukštis kiekvienam pastatui (EPSG:3035)

Aukščio pirmenybė: OSM „height“ → OSM aukštų skaičius × 3 + 1 → DBSM (jei ne numatytoji 2,5 m) → įvertis pagal
paskirtį ir plotą. Atributai: h – aukštis m, s – šaltinis (1 DBSM, 2 OSM, 3 įvertis), u – paskirties kodas, a – plotas m².
Reikia: geopandas, pyogrio, pyproj ir tippecanoe (felt/tippecanoe, palaiko .pmtiles).
"""
import argparse, json, os, re, subprocess, sys
import numpy as np, pandas as pd, geopandas as gpd, pyogrio

USES = [  # RC paskirtis (INSPIRE currentuse_title) → lietuviškas pavadinimas
    ('Single-family', 'Vieno buto gyvenamasis namas'), ('Two-family', 'Dviejų butų gyvenamasis namas'),
    ('Multi-apartment', 'Daugiabutis'), ('Various social groups', 'Gyvenamasis (socialinėms grupėms)'), ('Co-living houses', 'Bendro gyvenimo namas'),
    ('Amateur gardens', 'Sodo namas'), ('Auxiliary farm', 'Pagalbinio ūkio pastatas'), ('Garages', 'Garažas'), ('Other auxiliary', 'Kitas pagalbinis pastatas'),
    ('Production, industry', 'Gamybos, pramonės'), ('Warehousing', 'Sandėliavimo'), ('Animal production', 'Gyvulininkystės'),
    ('Handling of agricultural production', 'Žemės ūkio produkcijos apdorojimo'), ('Plant cultivation', 'Augalininkystės'),
    ('Trade', 'Prekybos'), ('Administrative', 'Administracinis'), ('Services', 'Paslaugų'), ('Science', 'Mokslo, švietimo'),
    ('Culture', 'Kultūros'), ('Culture and education', 'Kultūros ir švietimo'), ('Medical treatment', 'Gydymo'), ('Hotels', 'Viešbučių'),
    ('Catering', 'Maitinimo'), ('Religious', 'Religinis'), ('Sport', 'Sporto'), ('Sports', 'Sporto'), ('Public recreation', 'Poilsio'),
    ('Personal recreation', 'Poilsio (asmeninis)'), ('Transport', 'Transporto'), ('Special', 'Specialiosios paskirties'),
    ('Special services', 'Specialiosios paskirties'), ('Water supply', 'Vandens tiekimo'), ('Sewage', 'Nuotekų'), ('Electricity', 'Elektros'),
    ('Energy', 'Energetikos'), ('Production of renewable energy', 'Atsinaujinančios energijos'), ('Communications (telecommunications)', 'Ryšių'),
    ('Other uses', 'Kita')]
UCODE = {en: i + 1 for i, (en, _) in enumerate(USES)}
# įvertis (m), kai aukštis nežinomas
EST = {'Single-family': 6.5, 'Two-family': 7, 'Multi-apartment': 12, 'Various social groups': 9, 'Co-living houses': 9, 'Amateur gardens': 5,
       'Auxiliary farm': 3.5, 'Garages': 3, 'Other auxiliary': 3.5, 'Production, industry': 8, 'Warehousing': 8, 'Animal production': 6,
       'Handling of agricultural production': 7, 'Plant cultivation': 5, 'Trade': 8, 'Administrative': 10, 'Services': 8, 'Science': 10,
       'Culture': 9, 'Culture and education': 9, 'Medical treatment': 10, 'Hotels': 10, 'Catering': 6, 'Religious': 12, 'Sport': 9, 'Sports': 9}

REGIONS = {'Alytaus': 'alytaus', 'Kauno': 'kauno', 'Klaipėdos': 'klaipedos', 'Marijampolės': 'marijampoles', 'Panevėžio': 'panevezio',
           'Šiaulių': 'siauliu', 'Tauragės': 'taurages', 'Telšių': 'telsiu', 'Utenos': 'utenos', 'Vilniaus': 'vilniaus'}

def osm_height(s):
    if not isinstance(s, str): return np.nan
    m = re.search(r'height:\s*([\d.]+)', s)
    if m:
        try: return float(m.group(1))
        except ValueError: pass
    m = re.search(r'levels:\s*(\d+)', s)
    return int(m.group(1)) * 3 + 1 if m else np.nan

def estimate(use, area):
    if use in EST: return EST[use]
    return 3 if area < 40 else 5 if area < 150 else 7 if area < 800 else 9

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--raw', required=True); ap.add_argument('--repo', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument('--only', help='tik šios apskritys (id, kableliu)'); ap.add_argument('--work', default='/tmp/pastatai')
    a = ap.parse_args()
    out_dir = os.path.join(a.repo, 'data', 'pastatai'); os.makedirs(out_dir, exist_ok=True); os.makedirs(a.work, exist_ok=True)
    aps = gpd.read_file(os.path.join(a.repo, 'data', 'apskritys.json')).to_crs(3346)
    namecol = 'name' if 'name' in aps.columns else aps.columns[0]
    aps['rid'] = aps[namecol].map(lambda n: next((v for k, v in REGIONS.items() if str(n).startswith(k)), None))
    print('Apskritys:', aps[[namecol, 'rid']].values.tolist(), flush=True)

    g = gpd.read_parquet(os.path.join(a.raw, 'grpk.parquet'))
    g['pt'] = g.geometry.representative_point()
    pts = gpd.GeoDataFrame(g[['ogc_fid']], geometry=g['pt'], crs=3346)
    rid = gpd.sjoin(pts, aps[['rid', 'geometry']], predicate='within', how='left').drop_duplicates('ogc_fid').set_index('ogc_fid')['rid']
    g['rid'] = g.ogc_fid.map(rid)
    # už sienos ribų (pakrantė, pasienis) – artimiausia apskritis
    miss = g.rid.isna()
    if miss.any():
        near = gpd.sjoin_nearest(gpd.GeoDataFrame(g.loc[miss, ['ogc_fid']], geometry=g.loc[miss, 'pt'], crs=3346), aps[['rid', 'geometry']]).drop_duplicates('ogc_fid').set_index('ogc_fid')['rid']
        g.loc[miss, 'rid'] = g.loc[miss, 'ogc_fid'].map(near)
    rc = gpd.read_parquet(os.path.join(a.raw, 'rc.parquet'))[['currentuse_title', 'geometry']]

    meta = {'regions': [], 'uses': {str(UCODE[en]): lt for en, lt in USES}, 'grpk': '2026-10-30', 'count': 0, 'sample': []}
    samples = []
    todo = [r for r in REGIONS.values() if not a.only or r in a.only.split(',')]
    for r in todo:
        sub = g[g.rid == r].copy()
        print(f'{r}: {len(sub)} pastatų', flush=True)
        # paskirtis: RC taškas kontūro viduje (jei keli – dažniausia)
        j = gpd.sjoin(rc, gpd.GeoDataFrame(sub[['ogc_fid']], geometry=sub.geometry, crs=3346), predicate='within')
        use = j.groupby('ogc_fid').currentuse_title.agg(lambda s: s.value_counts().index[0])
        sub['use'] = sub.ogc_fid.map(use)
        # DBSM aukštis: kontūro taškas DBSM poligone
        x0, y0, x1, y1 = gpd.GeoSeries.from_xy([sub.total_bounds[0], sub.total_bounds[2]], [sub.total_bounds[1], sub.total_bounds[3]], crs=3346).to_crs(3035).total_bounds
        d = pyogrio.read_dataframe(os.path.join(a.raw, 'dbsm-lithuania.gpkg'), bbox=(x0 - 500, y0 - 500, x1 + 500, y1 + 500), columns=['height', 'osm_data'])
        d['osm_h'] = d.osm_data.map(osm_height); d = d.drop(columns='osm_data').to_crs(3346)
        jj = gpd.sjoin(gpd.GeoDataFrame(sub[['ogc_fid']], geometry=sub['pt'], crs=3346), d, predicate='within').drop_duplicates('ogc_fid').set_index('ogc_fid')
        sub['dh'] = sub.ogc_fid.map(jj['height']); sub['oh'] = sub.ogc_fid.map(jj['osm_h'])
        del d, jj
        h = np.full(len(sub), np.nan); s = np.zeros(len(sub), dtype=np.int8)
        oh = sub.oh.to_numpy(); ok = np.isfinite(oh) & (oh >= 2) & (oh <= 350); h[ok] = oh[ok]; s[ok] = 2
        dh = sub.dh.to_numpy(); ok2 = ~ok & np.isfinite(dh) & (dh > 2.51); h[ok2] = dh[ok2]; s[ok2] = 1
        rest = ~(ok | ok2)
        h[rest] = [estimate(u, ar) for u, ar in zip(sub.use.to_numpy()[rest], sub['area'].to_numpy()[rest])]; s[rest] = 3
        sub['h'] = np.round(h, 1); sub['s'] = s
        sub['u'] = sub.use.map(UCODE).fillna(0).astype(int)
        print(f'  šaltiniai: OSM {int((s == 2).sum())}, DBSM {int((s == 1).sum())}, įvertis {int((s == 3).sum())}; aukštis med. {np.median(h):.1f}, maks. {np.max(h):.1f}', flush=True)
        samples.append(sub.h.sample(min(len(sub), 1500), random_state=1).tolist())
        # GeoJSONSeq (WGS84) su tippecanoe minzoom pagal plotą
        sub = sub.to_crs(4326)
        path = os.path.join(a.work, r + '.geojsonl')
        with open(path, 'w') as fo:
            for i, (geom, hh, ss, uu, ar) in enumerate(zip(sub.geometry, sub.h, sub.s, sub.u, sub['area'])):
                mz = 15 if ar < 40 else 14 if ar < 120 else 13
                props = {'h': float(hh), 's': int(ss), 'a': int(round(ar))}
                if uu: props['u'] = int(uu)
                fo.write(json.dumps({'type': 'Feature', 'id': i + 1, 'properties': props, 'tippecanoe': {'minzoom': mz},
                                     'geometry': geom.__geo_interface__}, separators=(',', ':')) + '\n')
        pm = os.path.join(out_dir, r + '.pmtiles')
        subprocess.run(['tippecanoe', '-o', pm, '--force', '-l', 'b', '-Z13', '-z15', '--no-tile-size-limit', '--no-feature-limit',
                        '--buffer=4', '--simplification=2', '--quiet', '-n', f'Pastatai: {r}',
                        '-A', 'Pastatai: GRPK (SSVA, CC BY 4.0); aukščiai: DBSM R2025 (JRC), OpenStreetMap', path], check=True)
        os.remove(path)
        b = sub.total_bounds
        meta['regions'].append({'id': r, 'file': r + '.pmtiles', 'bbox': [round(float(x), 5) for x in b], 'count': int(len(sub)),
                                'mb': round(os.path.getsize(pm) / 1e6, 1)})
        meta['count'] += int(len(sub))
        print(f'  → {pm} {os.path.getsize(pm) / 1e6:.1f} MB', flush=True)
    meta['sample'] = [round(x, 1) for x in np.random.default_rng(1).permutation(np.concatenate([np.array(x) for x in samples]))[:6000]]
    mp = os.path.join(out_dir, 'meta.json')
    if a.only and os.path.exists(mp):  # sujungti su anksčiau apdorotomis apskritimis
        old = json.load(open(mp)); keep = [x for x in old['regions'] if x['id'] not in todo]
        meta['regions'] = sorted(keep + meta['regions'], key=lambda x: x['id']); meta['count'] = sum(x['count'] for x in meta['regions'])
    json.dump(meta, open(mp, 'w'), ensure_ascii=False)
    print('meta:', meta['count'], 'pastatų', flush=True)

if __name__ == '__main__':
    main()
