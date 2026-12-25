import json, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
from shapely.geometry import shape, mapping, Polygon
from shapely.ops import unary_union
import shapely, pyproj
rgb=np.array(Image.open('src.png').convert('RGB')); H,W=rgb.shape[:2]
labi=cv2.cvtColor(rgb,cv2.COLOR_RGB2LAB).astype(float)
S={'Žemaičių':(37,87),'Prisikėlimo':(212,137),'Dariaus ir Girėno':(302,70),'Algimanto':(390,112),'Vyčio':(285,150),'Vytauto':(390,180),'Kęstučio':(120,175),'Tauro':(183,290),'Didžiosios Kovos':(333,280),'Dainavos':(300,353)}
REF={'Žemaičių':(254,255,193),'Prisikėlimo':(255,205,242),'Dariaus ir Girėno':(187,255,231),'Algimanto':(255,230,179),'Vyčio':(228,230,207),'Vytauto':(234,252,200),'Kęstučio':(232,254,218),'Tauro':(255,255,186),'Didžiosios Kovos':(188,233,254),'Dainavos':(255,203,179)}
GROUP={'Žemaičių':'yel','Tauro':'yel','Kęstučio':'grn','Vytauto':'grn'}
names=list(S); grp=sorted(set(GROUP.get(n,n) for n in names))
gi={g:i+1 for i,g in enumerate(grp)}
refl=np.array([cv2.cvtColor(np.uint8([[REF[n]]]),cv2.COLOR_RGB2LAB)[0,0].astype(float) for n in names])
d=np.stack([np.linalg.norm(labi-r,axis=2) for r in refl])
k=d.argmin(0); dm=d.min(0)
cls=np.array([gi[GROUP.get(n,n)] for n in names])[k]; cls[dm>9]=0
bnd=np.load('bnd.npy')
A=np.array(json.load(open('affine.json'))).reshape(2,3)
tr=pyproj.Transformer.from_crs(4326,3346,always_xy=True)
dj=json.load(open('/home/claude/lt-zemelapis/data/istorija-v2.json'))
lssrM=shapely.transform(shape(dj['lssr'][0]['geometry']), lambda c: np.c_[tr.transform(c[:,0],c[:,1])])
filled=np.zeros((H,W),np.uint8)
for p in getattr(lssrM,'geoms',[lssrM]):
    q=shapely.transform(p, lambda c: np.c_[c, np.ones(len(c))] @ A.T); cv2.fillPoly(filled,[np.round(np.array(q.exterior.coords)).astype(np.int32)],1)
filled=filled>0
cls[~filled]=0
# vidaus plotas be išorinės ribos – priskirti artimiausią žinomą
inside=filled&~(bnd&ndi.binary_erosion(filled,iterations=4))
_,idx=ndi.distance_transform_edt(cls==0,return_indices=True); full=cls[idx[0],idx[1]]; full[~inside]=0
# triukšmas: modos filtras (5×5) per grupes
oh=np.stack([(full==g).astype(np.float32) for g in range(len(grp)+1)])
oh=np.stack([cv2.blur(o,(5,5)) for o in oh]); full=oh.argmax(0); full[~inside]=0
out=np.zeros((H,W),int)
for i,n in enumerate(names,1):
    x,y=S[n]; g=gi[GROUP.get(n,n)]; lab,_=ndi.label(full==g); l=lab[y,x]; assert l>0,n
    assert not out[lab==l].any(),('dvigubas',n); out[lab==l]=i; print(n,(lab==l).sum())
# likę (kitos tos pačios spalvos salelės) – artimiausiai apygardai
_,idx=ndi.distance_transform_edt(out==0,return_indices=True); out2=out[idx[0],idx[1]]; out2[~filled]=0
np.save('lab.npy',out2)
cols=np.array([(0,0,0),(230,57,70),(255,0,180),(42,157,143),(244,162,97),(120,120,120),(131,200,36),(58,134,255),(233,196,106),(17,90,178),(250,110,60)],np.uint8)
Image.fromarray(cv2.addWeighted(rgb,0.45,cols[out2],0.55,0)).resize((1000,766),Image.NEAREST).save('/tmp/seg.png')
json.dump(names,open('names.json','w'),ensure_ascii=False)
