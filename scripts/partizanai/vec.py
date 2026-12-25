import json, numpy as np, cv2
from scipy import ndimage as ndi
from shapely.geometry import shape, mapping, Polygon
from shapely.ops import unary_union
import shapely, pyproj
lab=np.load('lab.npy'); names=json.load(open('names.json')); H,W=lab.shape
A=np.array(json.load(open('affine.json'))).reshape(2,3); M=np.vstack([A,[0,0,1]]); Minv=np.linalg.inv(M)
tr=pyproj.Transformer.from_crs(4326,3346,always_xy=True); itr=pyproj.Transformer.from_crs(3346,4326,always_xy=True)
dj=json.load(open('/home/claude/lt-zemelapis/data/istorija-v2.json'))
lssrM=shapely.transform(shape(dj['lssr'][0]['geometry']), lambda c: np.c_[tr.transform(c[:,0],c[:,1])])
U=4; big=cv2.resize(lab.astype(np.uint8),(W*U,H*U),interpolation=cv2.INTER_NEAREST)
sm=np.stack([cv2.GaussianBlur((big==i).astype(np.float32),(0,0),U*0.9) for i in range(len(names)+1)]); lbl=sm.argmax(0)
geoms={}
for i,nm in enumerate(names,1):
    m=(lbl==i).astype(np.uint8); cs,hier=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE); polys=[]
    for k,c in enumerate(cs):
        if hier[0][k][3]!=-1 or cv2.contourArea(c)<U*U*4: continue
        holes=[cs[j][:,0,:] for j in range(len(cs)) if hier[0][j][3]==k and cv2.contourArea(cs[j])>U*U*4]
        polys.append(Polygon(c[:,0,:]+0.5,[h+0.5 for h in holes]).buffer(0))
    g=unary_union(polys); g=shapely.transform(g, lambda c: (np.c_[c/U, np.ones(len(c))] @ Minv[:2].T))
    geoms[nm]=g.simplify(150).intersection(lssrM)
# tarpai ir persidengimai: tarpai – artimiausiai
allu=unary_union(list(geoms.values())); gap=lssrM.difference(allu)
for p in getattr(gap,'geoms',[gap]):
    if p.is_empty or p.area<1: continue
    nm=min(geoms,key=lambda k: geoms[k].distance(p.centroid)); geoms[nm]=unary_union([geoms[nm],p])
    if p.area>5e6: print('tarpas', round(p.area/1e6), 'km² →', nm, itr.transform(p.centroid.x,p.centroid.y))
SR={'Žemaičių':'Jūros','Kęstučio':'Jūros','Prisikėlimo':'Jūros','Algimanto':'Kalnų','Vyčio':'Kalnų','Vytauto':'Kalnų','Didžiosios Kovos':'Kalnų','Dariaus ir Girėno':'Kalnų','Tauro':'Nemuno','Dainavos':'Nemuno'}
feats=[]
for nm,g in geoms.items():
    gw=shapely.transform(g, lambda c: np.c_[itr.transform(c[:,0],c[:,1])]); gw=shapely.set_precision(shapely.make_valid(gw),1e-5)
    if gw.geom_type=='GeometryCollection': gw=unary_union([x for x in gw.geoms if x.geom_type in ('Polygon','MultiPolygon')])
    feats.append({'type':'Feature','properties':{'n':nm+' apygarda','sr':SR[nm]+' sritis','lt':5},'geometry':mapping(gw)})
    print(nm, round(g.area/1e6), 'km²', gw.geom_type)
tot=sum(g.area for g in geoms.values()); print('iš viso', round(tot/1e6), 'LTSR', round(lssrM.area/1e6))
json.dump({'type':'FeatureCollection','features':feats},open('/home/claude/lt-zemelapis/scripts/partizanai-apygardos.geojson','w'),ensure_ascii=False)
