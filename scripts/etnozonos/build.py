# Pozonių plotai: neklasifikuoti pikseliai (linijos, užrašai, upės, brūkšniuotė) užpildomi pagal suliejimą,
# kiekvienai pozonei paliekama didžiausia dalis, vektorizuojama, pririšama ir apkarpoma Lietuvos kontūru.
import numpy as np, cv2, json, shapely, rasterio.features as rf
from shapely.geometry import shape, mapping, Polygon, MultiPolygon
from shapely.ops import unary_union
from pyproj import Transformer
lab=np.load('/tmp/ez_lab.npy'); lt=np.load('/tmp/ez_lt.npy'); red=np.load('/tmp/ez_red.npy'); K=json.load(open('/tmp/ez_K.json'))
H,W=lab.shape; NK=len(K)
# didžiausia kiekvienos klasės dalis (nuo smulkių triukšmo dėmių)
for i in range(NK):
    m=(lab==i).astype(np.uint8)
    n,l,st,_=cv2.connectedComponentsWithStats(m,connectivity=4)
    if n>1:
        keep=np.zeros(n,bool); big=st[1:,4].max()
        keep[1:]=st[1:,4]>=max(big*0.15,400)
        lab[(m>0)&~keep[l]]=-1
S=7
def blur(x): return cv2.GaussianBlur(x,(0,0),S)
valid=(lab>=0).astype(np.float32); bv=blur(valid)+1e-6
P=np.stack([blur((lab==i).astype(np.float32)) for i in range(NK)])/bv
full=np.where(lab>=0,lab,P.argmax(0)); full[~lt]=-1
# dar kartą: tik didžiausia dalis
for i in range(NK):
    m=(full==i).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(m,connectivity=4)
    if n>2:
        big=st[1:,4].argmax()+1; full[(m>0)&(l!=big)]=-2
# -2 užpildyti artimiausia kaimyne
hole=full==-2
if hole.any():
    _,idx=cv2.distanceTransformWithLabels((~hole&(full>=0)).astype(np.uint8)^1,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    ys,xs=np.nonzero((~hole)&(full>=0)); labs=full[ys,xs]
    # paprasčiau: kartojam suliejimą
    for _ in range(3):
        v=(full>=0).astype(np.float32); Q=np.stack([blur((full==i).astype(np.float32)) for i in range(NK)])
        full[hole]=Q.argmax(0)[hole]
A=np.array(json.load(open('geo.json'))['A']); Ai=np.linalg.inv(np.vstack([A,[0,0,1]]))[:2]
t=Transformer.from_crs(3346,4326,always_xy=True)
def tr(c):
    e=Ai[0,0]*c[:,0]+Ai[0,1]*c[:,1]+Ai[0,2]; n=Ai[1,0]*c[:,0]+Ai[1,1]*c[:,1]+Ai[1,2]
    lo,la=t.transform(e,n); return np.stack([lo,la],1)
t3=Transformer.from_crs(3857,4326,always_xy=True)
r=np.array(json.load(open('../../data/lt-kontura-3857.json'))['r'],float); lo,la=t3.transform(r[:,0],r[:,1]); LT=Polygon(np.c_[lo,la]).buffer(0)
sav=json.load(open('../../data/savivaldybes.json'))['features']
ner=unary_union([shape(f['geometry']) for f in sav if f['properties']['name'].startswith('Neringos')]).intersection(LT)
def vec(mask):
    ps=[shape(g) for g,v in rf.shapes(mask.astype(np.uint8),mask=mask,connectivity=4)]
    g=unary_union(ps); g=shapely.transform(g,tr); return shapely.make_valid(g)
geo=[]
for i,k in enumerate(K):
    g=vec(full==i).buffer(0.002).buffer(-0.002).intersection(LT)
    g=g.difference(ner) if k!='Ia' else ner
    geo.append(g)
# Ia – Neringa; likusios be persidengimų
cov=shapely.coverage_simplify(np.array([shapely.make_valid(g) for g in geo],dtype=object),0.004)
cov=[shapely.make_valid(c) for c in cov]
def polyonly(g):
    ps=[p for p in getattr(g,'geoms',[g]) if isinstance(p,Polygon) and p.area>2e-5]
    return MultiPolygon(ps) if len(ps)>1 else ps[0]
cov=[polyonly(c) for c in cov]
# aukštaitėjimo arealai – brūkšniuotės tankis
dens=cv2.GaussianBlur(red.astype(np.float32),(0,0),9)
hm=(dens>0.08)&lt
n,l,st,_=cv2.connectedComponentsWithStats(hm.astype(np.uint8)); hm=np.isin(l,[j for j in range(1,n) if st[j,4]>800])
hz=polyonly(vec(hm).buffer(0.003).buffer(-0.003).intersection(LT).simplify(0.003))
import pickle; pickle.dump((K,cov,hz),open('/tmp/ez_fin.pkl','wb'))
for k,c in zip(K,cov): print(k, round(c.area*1e3,2))
print('hatch', round(hz.area*1e3,2))
pal=np.array([[79,204,197],[125,254,236],[121,156,255],[1,202,248],[191,165,124],[204,123,123],[176,137,137],[191,156,89],[255,107,1],[255,139,0],[255,138,122],[255,191,115],[199,255,66],[156,222,14],[71,255,13],[133,229,78],[103,253,18],[255,213,90],[255,254,99],[230,230,57],[0,0,0]],np.uint8)
cv2.imwrite('/tmp/ez_full.png',pal[full][::2,::2,::-1])
# neuždengtos Lietuvos dalys (pvz. tanki brūkšniuotė prie Visagino) – kaimynei, su kuria bendra riba ilgiausia
un=LT.difference(unary_union(cov))
for p in getattr(un,'geoms',[un]):
    if not isinstance(p,Polygon) or p.area<1e-6: continue
    j=max(range(NK),key=lambda i: p.buffer(1e-4).intersection(cov[i]).area)
    if p.area>1e-3 and p.centroid.x>26.2 and p.centroid.y>55.3: j=K.index('IVb')  # Visagino kraštas – originale IVb su brūkšniuote
    cov[j]=polyonly(cov[j].union(p.buffer(1e-6)))
    if p.area>1e-4: print('priskirta', K[j], round(p.area*1e3,2))
pickle.dump((K,cov,hz),open('/tmp/ez_fin.pkl','wb'))

# aukštaitėjimo arealai – tik kaimyninėse (II ir IV) zonose, prigludę prie Aukštaitijos (III) ribos: be tarpų ir neperžengia ribos
III=unary_union([c for k,c in zip(K,cov) if k.startswith('III')])
TG=unary_union([c for k,c in zip(K,cov) if k.startswith('II') and not k.startswith('III') or k.startswith('IV')])
d=0.035
band=III.buffer(d).intersection(TG)
h=hz.intersection(TG).union(hz.buffer(d).intersection(band))
h=h.union(III.buffer(0.09).intersection(TG).intersection(h.buffer(0.08)))  # įlankos tarp juostos ir zonos ribos
h=h.buffer(0.03).buffer(-0.03)   # užpildo kišenes ir įlankas
h=h.buffer(-0.01).buffer(0.01)   # nuima siauras atplaišas
h=shapely.make_valid(h).intersection(TG).intersection(LT)
h=unary_union([Polygon(p.exterior) for p in getattr(h,'geoms',[h]) if isinstance(p,Polygon) and p.area>2e-4]).intersection(TG)
hz=polyonly(shapely.make_valid(h.simplify(0.002)))
print('hatch2', round(hz.area*1e3,2), len(getattr(hz,'geoms',[hz])))
pickle.dump((K,cov,hz),open('/tmp/ez_fin.pkl','wb'))
