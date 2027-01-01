# Etnokultūrinių zonų paveikslėlio pririšimas: šalies kontūro sutapdinimas (ECC, afininė) LKS94 koordinatėse
import numpy as np, cv2, json
from pyproj import Transformer
land=np.load('/tmp/ez_land.npy'); H,W=land.shape
import sys
ref=np.array(cv2.imread('/tmp/ez_ref.png'))
land[:, 1966:]=False
k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))
m=cv2.morphologyEx(land.astype(np.uint8),cv2.MORPH_OPEN,k)
n,l,st,_=cv2.connectedComponentsWithStats(m); big=st[1:,4].argmax()+1; m=(l==big).astype(np.uint8)
m=cv2.erode(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(int(sys.argv[1]) if len(sys.argv)>1 else 9,)*2))
t3=Transformer.from_crs(3857,3346,always_xy=True); t4=Transformer.from_crs(4326,3346,always_xy=True)
r=np.array(json.load(open('../../data/lt-kontura-3857.json'))['r'],float)
E,N=t3.transform(r[:,0],r[:,1])
CP={'Klaipėda':((21.1443,55.7033),(298,383)),'Vilnius':((25.2797,54.6872),(1503,918)),'Biržai':((24.7500,56.2000),(1337,156)),
    'Druskininkai':((23.9700,54.0150),(1115,1270)),'Zarasai':((26.2480,55.7310),(1773,381))}
src=np.array([t4.transform(*v[0]) for v in CP.values()]); dst=np.array([v[1] for v in CP.values()],float)
A0,_=cv2.estimateAffine2D(src.astype(np.float32),dst.astype(np.float32))
# target: LT kaukė piešiama paveikslėlio pikseliais per A0; ieškome korekcijos
def render(A):
    p=(A[:,:2]@np.stack([E,N])+A[:,2:]).T
    t=np.zeros((H,W),np.uint8); cv2.fillPoly(t,[np.round(p).astype(np.int32)],1); return t
t=render(A0)
warp=np.eye(2,3,dtype=np.float32)
crit=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,300,1e-7)
a=cv2.GaussianBlur(m.astype(np.float32),(0,0),6); b=cv2.GaussianBlur(t.astype(np.float32),(0,0),6)
cc,warp=cv2.findTransformECC(a,b,warp,cv2.MOTION_AFFINE,crit,None,5)
# warp: image(x) ~ t(warp·x)  => tikrasis A = inv(warp)∘A0
Wf=np.vstack([warp,[0,0,1]]); A=(np.linalg.inv(Wf)@np.vstack([A0,[0,0,1]]))[:2]
print('cc',cc)
for k,v in CP.items():
    e,n_=t4.transform(*v[0]); print(k, np.round(A@[e,n_,1]-v[1],1))
t2=render(A)
ov=ref.copy(); cs,_=cv2.findContours(t2,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); cv2.drawContours(ov,cs,-1,(255,0,255),2)
cv2.imwrite('/tmp/ez_ov.png',ov[::2,::2])
json.dump({'A':A.tolist()},open('geo.json','w'))
