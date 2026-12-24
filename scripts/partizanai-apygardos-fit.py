import json, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi, optimize
from shapely.geometry import shape, mapping
from shapely.ops import transform as stransform
import pyproj
a=np.array(Image.open('src.png').convert('RGBA')); rgb=a[...,:3].astype(int); al=a[...,3]
R,G,B=rgb[...,0],rgb[...,1],rgb[...,2]
dark=(al>0)&(R<90)&(G<110)&(B<90)&(G>=R)&(G>=B-5)
lab,n=ndi.label(dark, structure=np.ones((3,3)))
sizes=ndi.sum(dark,lab,range(1,n+1)); big=np.argmax(sizes)+1
bnd=lab==big
filled=ndi.binary_fill_holes(bnd)
np.save('bnd.npy',bnd); np.save('filled.npy',filled)
# išorinis kontūras
cs,_=cv2.findContours(filled.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
c=max(cs,key=cv2.contourArea)[:,0,:].astype(float)
edge=np.zeros(filled.shape,np.uint8); cv2.polylines(edge,[c.astype(np.int32)],True,1,1)
dt=ndi.distance_transform_edt(1-edge)
# LTSR siena
d=json.load(open('/home/claude/lt-zemelapis/data/istorija-v2.json'))
g=shape(d['lssr'][0]['geometry'])
tr=pyproj.Transformer.from_crs(4326,3346,always_xy=True)
gm=stransform(tr.transform,g)
poly=max(gm.geoms,key=lambda p:p.area) if gm.geom_type=='MultiPolygon' else gm
P=np.array(poly.exterior.coords)
P=P[::max(1,len(P)//3000)]
minx,miny,maxx,maxy=poly.bounds
x0,y0,x1,y1=c[:,0].min(),c[:,1].min(),c[:,0].max(),c[:,1].max()
s0=(x1-x0)/(maxx-minx); s1=(y1-y0)/(maxy-miny)
init=[s0, s1, 0.0, x0-minx*s0, y0+maxy*s1]  # px = sx*X + rot*Y + tx ; py = -sy*Y + ty
def mp(p,P):
    sx,sy,rot,tx,ty=p
    return np.c_[sx*P[:,0]+rot*P[:,1]+tx, -sy*P[:,1]+rot*P[:,0]*0+ty]
def cost(p):
    q=mp(p,P); xi=np.clip(q[:,0],0,dt.shape[1]-1); yi=np.clip(q[:,1],0,dt.shape[0]-1)
    return np.mean(ndi.map_coordinates(dt,[yi,xi],order=1))
print('init', cost(init))
best=optimize.minimize(cost,init,method='Nelder-Mead',options={'maxiter':8000,'xatol':1e-9,'fatol':1e-6})
# pilna afininė: 6 parametrai
def mp6(p,P): a,b,c_,d_,e,f=p; return np.c_[a*P[:,0]+b*P[:,1]+c_, d_*P[:,0]+e*P[:,1]+f]
sx,sy,rot,tx,ty=best.x; p6=[sx,rot,tx,0,-sy,ty]
def cost6(p):
    q=mp6(p,P); return np.mean(ndi.map_coordinates(dt,[np.clip(q[:,1],0,dt.shape[0]-1),np.clip(q[:,0],0,dt.shape[1]-1)],order=1))
b6=optimize.minimize(cost6,p6,method='Nelder-Mead',options={'maxiter':20000,'xatol':1e-10,'fatol':1e-7})
print('fit5', best.fun, 'fit6', b6.fun, 'px; mastelis m/px', 1/sx)
json.dump(list(b6.x),open('affine.json','w'))
q=mp6(b6.x,P)
vis=np.dstack([filled*80, bnd*255, np.zeros_like(bnd)]).astype(np.uint8)
cv2.polylines(vis,[q.astype(np.int32)],True,(255,60,60),1)
Image.fromarray(vis).resize((1248,954),Image.NEAREST).save('/tmp/fit.png')
