# Spalvų klasifikavimas: kiekvienas pikselis – artimiausia legendos spalva; po to suliejimas ir didžiausia dalis kiekvienai pozonei
import numpy as np, cv2, json
a=cv2.imread('/tmp/ez_ref.png')[:,:,::-1].astype(np.float32); H,W,_=a.shape
C={'Ia':(79,204,197),'Ib':(125,254,236),'Ic':(121,156,255),'Id':(1,202,248),'IIa':(191,165,124),'IIb':(204,123,123),'IIc':(176,137,137),'IId':(191,156,89),
   'IIIa':(255,107,1),'IIIb':(255,139,0),'IIIc':(255,138,122),'IIId':(255,191,115),'IVa':(199,255,66),'IVb':(156,222,14),'IVc':(71,255,13),'IVd':(133,229,78),'IVe':(103,253,18),
   'Va':(255,213,90),'Vb':(255,254,99),'Vc':(230,230,57)}
K=list(C); P=np.array([C[k] for k in K],np.float32)
d=np.stack([np.linalg.norm(a-p,axis=-1) for p in P]); lab=d.argmin(0); lab[d.min(0)>26]=-1
A=np.array(json.load(open('geo.json'))['A'])
from pyproj import Transformer
t3=Transformer.from_crs(3857,3346,always_xy=True)
r=np.array(json.load(open('../../data/lt-kontura-3857.json'))['r'],float); E,N=t3.transform(r[:,0],r[:,1])
p=(A[:,:2]@np.stack([E,N])+A[:,2:]).T
lt=np.zeros((H,W),np.uint8); cv2.fillPoly(lt,[np.round(p).astype(np.int32)],1)
lt=cv2.dilate(lt,np.ones((15,15),np.uint8)).astype(bool)
lab[~lt]=-1
# brūkšniuotė (tamsiai raudona)
red=(a[:,:,0]>120)&(a[:,:,0]<200)&(a[:,:,1]<80)&(a[:,:,2]<80)
np.save('/tmp/ez_red.npy',red&lt)
np.save('/tmp/ez_lab.npy',lab); np.save('/tmp/ez_lt.npy',lt)
print({k:int((lab==i).sum()) for i,k in enumerate(K)}, int((lab<0).sum()))
json.dump(K,open('/tmp/ez_K.json','w'))
pal=np.vstack([P,[[0,0,0]]]).astype(np.uint8); cv2.imwrite('/tmp/ez_lab.png',pal[lab][::2,::2,::-1])
