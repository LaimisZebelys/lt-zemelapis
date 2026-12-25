import json, numpy as np
from shapely.geometry import shape, Point
from shapely.ops import transform as stf
from pyproj import Transformer
import warnings; warnings.filterwarnings('ignore')
T=Transformer.from_crs(4326,3346,always_xy=True)
Z=json.load(open('zonos.geojson'))
S=json.load(open('/home/claude/lt-zemelapis/data/savivaldybes.json'))
V=[f for f in S['features'] if f['properties']['name'].startswith('Vilniaus miesto')][0]
vg=stf(T.transform,shape(V['geometry'])); b=vg.bounds
idx=[i for i,f in enumerate(Z['features']) if shape(V['geometry']).contains(shape(f['geometry']).representative_point())]
P={i:stf(T.transform,shape(Z['features'][i]['geometry'])) for i in idx}
L=json.load(open('vm110.png.json2'))
def run(px0,px1,py0,py1,labels):
    sx=(b[2]-b[0])/(px1-px0); sy=(b[3]-b[1])/(py1-py0)
    res={}
    for t,x,y in labels:
        X=b[0]+(x-px0)*sx; Y=b[3]-(y-py0)*sy
        hit=[i for i,g in P.items() if g.contains(Point(X,Y))]
        if hit: res.setdefault(t,[]).append(hit[0])
    return res
main=[l for l in L if not(l[1]<570 and l[2]<720)]
res=run(24,1157,414,1557,main)
from collections import Counter
cnt=Counter(v for vs in res.values() for v in set(vs))
conf=[i for i,c in cnt.items() if c>1]
print('labels',len(main),'zones assigned',len(res),'polys used',len(cnt),'conflicts',len(conf))
json.dump({'res':res},open('assign.json','w'))
