import json, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
from skimage.graph import route_through_array
from shapely.geometry import shape, mapping, Polygon, MultiPolygon
from shapely.ops import unary_union
import shapely, pyproj
a=np.array(Image.open('src.png').convert('RGB')).astype(int); H,W=a.shape[:2]
R,G,B=a[...,0],a[...,1],a[...,2]
al=np.array(Image.open('src.png').convert('RGBA'))[...,3]
dark=(al>0)&(R<90)&(G<110)&(B<90)&(G>=R)&(G>=B-5)
khaki=(al>0)&(R>105)&(R<185)&(G>100)&(G<175)&(B>55)&(B<130)&(R>B+25)&(abs(R-G)<25)
wall0=dark|khaki
lb,nn=ndi.label(wall0,np.ones((3,3))); szs=ndi.sum(wall0,lb,range(1,nn+1))
bnd=np.isin(lb,1+np.nonzero(szs>400)[0])
Image.fromarray((bnd*255).astype(np.uint8)).save('/tmp/bnd2.png')
A=np.array(json.load(open('affine.json'))).reshape(2,3)   # px = A·[X,Y,1]
M=np.vstack([A,[0,0,1]]); Minv=np.linalg.inv(M)
tr=pyproj.Transformer.from_crs(4326,3346,always_xy=True); itr=pyproj.Transformer.from_crs(3346,4326,always_xy=True)
d=json.load(open('/home/claude/lt-zemelapis/data/istorija-v2.json'))
lssr=shape(d['lssr'][0]['geometry'])
lssrM=shapely.transform(lssr, lambda c: np.c_[tr.transform(c[:,0],c[:,1])])
U=4  # darbas 4× tankesniame tinklelyje
def to_px(g): return shapely.transform(g, lambda c: (np.c_[c, np.ones(len(c))] @ A.T) * U)
inside=np.zeros((H*U,W*U),np.uint8)
for p in (lssrM.geoms if lssrM.geom_type=='MultiPolygon' else [lssrM]):
    pp=to_px(p); cv2.fillPoly(inside,[np.array(pp.exterior.coords).astype(np.int32)]+[np.array(i.coords).astype(np.int32) for i in pp.interiors],1)
# Dariaus ir Girėno riba – pilka linija, sekama pigiausiu keliu tarp atramos taškų
gray=(abs(R-G)<26)&(abs(G-B)<32)&(R>55)&(R<175)
cost=np.where(gray,1.0,12.0); cost[bnd]=3.0
wp=[(333,92),(350,95),(355,110),(365,119),(385,114),(402,105),(411,90),(421,81),(420,72),(416,66),(414,62)]
path=[]
for (x0,y0),(x1,y1) in zip(wp,wp[1:]):
    p,_=route_through_array(cost,(y0,x0),(y1,x1),fully_connected=True,geometric=True); path+=p
ys,xs=np.nonzero(bnd)
for (x,y) in (wp[0],wp[-1]):
    k=np.argmin((xs-x)**2+(ys-y)**2); p,_=route_through_array(cost,(y,x),(ys[k],xs[k]),fully_connected=True,geometric=True); path+=p; print('galas',(x,y),'→',(xs[k],ys[k]))
dg=np.zeros((H,W),bool); 
for y,x in path: dg[y,x]=True
walls=ndi.binary_dilation(bnd,iterations=1)|ndi.binary_dilation(dg,iterations=1)
wallsU=np.kron(walls,np.ones((U,U),bool))
free=(inside>0)&~wallsU
lab,n=ndi.label(free)
seeds={'Žemaičių':(135,90),'Prisikėlimo':(255,120),'Algimanto':(435,120),'Dariaus ir Girėno':(380,62),'Vyčio':(335,175),'Vytauto':(515,195),
       'Kęstučio':(117,208),'Tauro':(270,303),'Didžiosios Kovos':(410,290),'Dainavos':(343,407)}
names=list(seeds); out=np.zeros_like(lab)
for i,nm in enumerate(names,1):
    x,y=seeds[nm]; l=lab[y*U+U//2,x*U+U//2]
    assert l>0, nm
    assert not np.any(out[lab==l]), ('dvigubas', nm)
    out[lab==l]=i
    print(nm, (lab==l).sum()/U/U)
# likusios dalys ir sienelės – artimiausiai apygardai
dist,idx=ndi.distance_transform_edt(out==0,return_indices=True)
full=out[idx[0],idx[1]]
# už storosios išorinės ribos (Klaipėda, pajūris, Kuršių nerija – žemėlapyje balti, be apygardos) – nepriskiriama
nolab=(lab>0)&(out==0); nl,nn2=ndi.label(nolab); nsz=ndi.sum(nolab,nl,range(1,nn2+1))
bigfree=np.isin(nl,1+np.nonzero(nsz>U*U*60)[0])
# tik vakarų pajūris (rytinė „kilpa“ prie Šalčininkų – tos pačios DK apygardos dalis, piešinio sąsmauka)
bigfree&=(np.arange(W*U)[None,:]<W*U*0.25); full[bigfree]=0
full[ndi.binary_dilation(bigfree,iterations=U*3)&(dist>U*2)]=0
print('nepriskirta px:', bigfree.sum()/U/U)
Image.fromarray(np.where(bigfree[::U,::U][...,None],[255,0,0],a).astype(np.uint8)).resize((W*2,H*2)).save('/tmp/free.png')
# už paveikslėlio žemėlapio ribų (permatomas fonas – Kuršių marios, nerija) apygardos nebuvo – paliekama tuščia
# lyginimas: kiekvienai apygardai – suliejimas, imamas didžiausias
sm=np.stack([cv2.GaussianBlur((full==i).astype(np.float32),(0,0),U*0.9) for i in range(0,len(names)+1)])
lbl=sm.argmax(0)
feats=[]; geoms={}
for i,nm in enumerate(names,1):
    m=(lbl==i).astype(np.uint8)
    cs,hier=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
    polys=[]
    for k,c in enumerate(cs):
        if hier[0][k][3]!=-1 or cv2.contourArea(c)<U*U*4: continue
        holes=[cs[j][:,0,:] for j in range(len(cs)) if hier[0][j][3]==k and cv2.contourArea(cs[j])>U*U*4]
        polys.append(Polygon(c[:,0,:]+0.5,[h+0.5 for h in holes]).buffer(0))
    g=unary_union(polys)
    g=shapely.transform(g, lambda c: (np.c_[c/U, np.ones(len(c))] @ Minv[:2].T))   # px → LKS94
    g=g.simplify(150).intersection(lssrM)
    geoms[nm]=g
emptyU=Polygon()
# tarpai tarp poligonų – į artimiausią
allu=unary_union(list(geoms.values())+[emptyU]); gap=lssrM.difference(allu)
unassigned=[]
for p in getattr(gap,'geoms',[gap]):
    if p.is_empty: continue
    if p.area>20e6: print('be apygardos:', round(p.area/1e6), 'km²', p.centroid); continue
    nm=min(geoms,key=lambda k: geoms[k].distance(p.centroid)); geoms[nm]=unary_union([geoms[nm],p])
SR={'Žemaičių':'Jūros','Kęstučio':'Jūros','Prisikėlimo':'Jūros','Algimanto':'Kalnų','Vyčio':'Kalnų','Vytauto':'Kalnų','Didžiosios Kovos':'Kalnų','Dariaus ir Girėno':'Kalnų','Tauro':'Nemuno','Dainavos':'Nemuno'}
for nm,g in geoms.items():
    gw=shapely.transform(g, lambda c: np.c_[itr.transform(c[:,0],c[:,1])])
    gw=shapely.set_precision(shapely.make_valid(gw),1e-5)
    if gw.geom_type=='GeometryCollection': gw=unary_union([x for x in gw.geoms if x.geom_type in ('Polygon','MultiPolygon')])
    feats.append({'type':'Feature','properties':{'n':nm+' apygarda','sr':SR[nm]+' sritis','lt':5},'geometry':mapping(gw)})
    print(nm, round(g.area/1e6), 'km²', g.geom_type)
json.dump({'type':'FeatureCollection','features':feats},open('partizanai.geojson','w'),ensure_ascii=False)
# peržiūra
vis=(a*0.5).astype(np.uint8); over=np.full_like(vis,255)
cols=[(230,57,70),(42,157,143),(233,196,106),(244,162,97),(38,70,83),(131,56,236),(58,134,255),(255,0,110),(6,214,160),(17,138,178)]
lp=shapely.transform(lssrM, lambda c: (np.c_[c, np.ones(len(c))] @ A.T))
for i,(nm,g) in enumerate(geoms.items()):
    pg=shapely.transform(g, lambda c: (np.c_[c, np.ones(len(c))] @ A.T))
    for p in getattr(pg,'geoms',[pg]):
        m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.array(p.exterior.coords).astype(np.int32)],1)
        for h in p.interiors: cv2.fillPoly(m,[np.array(h.coords).astype(np.int32)],0)
        over[m>0]=cols[i]
outi=cv2.addWeighted(vis,0.5,over,0.5,0)
for p in getattr(lp,'geoms',[lp]): cv2.polylines(outi,[np.array(p.exterior.coords).astype(np.int32)],True,(0,0,0),1)
Image.fromarray(outi).resize((W*2,H*2),Image.LANCZOS).save('/tmp/part.png')
