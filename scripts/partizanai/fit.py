import json, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi, optimize
from shapely.geometry import shape
from shapely.ops import transform as stransform
import pyproj
rgb=np.array(Image.open('src.png').convert('RGB')).astype(int); R,G,B=rgb[...,0],rgb[...,1],rgb[...,2]
dark=(R>60)&(R<175)&(G<110)&(B<90)&(R>G+25)          # ruda išorinė riba
lab,n=ndi.label(dark, structure=np.ones((3,3))); sizes=ndi.sum(dark,lab,range(1,n+1))
bnd=np.isin(lab,1+np.nonzero(sizes>200)[0])
filled=ndi.binary_fill_holes(ndi.binary_closing(bnd,iterations=2))
np.save('bnd.npy',bnd); np.save('filled.npy',filled)
print('ribos px', bnd.sum(), 'vidaus px', filled.sum())
cs,_=cv2.findContours(filled.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
c=max(cs,key=cv2.contourArea)[:,0,:].astype(float)
edge=np.zeros(filled.shape,np.uint8); cv2.polylines(edge,[c.astype(np.int32)],True,1,1)
dt=ndi.distance_transform_edt(1-edge)
d=json.load(open('/home/claude/lt-zemelapis/data/istorija-v2.json'))
g=shape(d['lssr'][0]['geometry']); tr=pyproj.Transformer.from_crs(4326,3346,always_xy=True)
gm=stransform(tr.transform,g); poly=max(gm.geoms,key=lambda p:p.area) if gm.geom_type=='MultiPolygon' else gm
P=np.array(poly.exterior.coords); P=P[::max(1,len(P)//3000)]
minx,miny,maxx,maxy=poly.bounds; x0,y0,x1,y1=c[:,0].min(),c[:,1].min(),c[:,0].max(),c[:,1].max()
s0=(x1-x0)/(maxx-minx); s1=(y1-y0)/(maxy-miny)
def mp6(p,P): a,b,c_,d_,e,f=p; return np.c_[a*P[:,0]+b*P[:,1]+c_, d_*P[:,0]+e*P[:,1]+f]
def cost6(p):
    q=mp6(p,P); return np.mean(ndi.map_coordinates(dt,[np.clip(q[:,1],0,dt.shape[0]-1),np.clip(q[:,0],0,dt.shape[1]-1)],order=1))
p6=[s0,0,x0-minx*s0,0,-s1,y0+maxy*s1]; print('init', cost6(p6))
for _ in range(3): b=optimize.minimize(cost6,p6,method='Nelder-Mead',options={'maxiter':30000,'xatol':1e-11,'fatol':1e-8}); p6=b.x
print('fit', b.fun, 'px; m/px', 1/p6[0])
json.dump(list(p6),open('affine.json','w'))
q=mp6(p6,np.array(poly.exterior.coords))
vis=(rgb*0.6).astype(np.uint8); cv2.polylines(vis,[q.astype(np.int32)],True,(255,0,0),1)
Image.fromarray(vis).resize((1000,766),Image.NEAREST).save('/tmp/fit2.png')
