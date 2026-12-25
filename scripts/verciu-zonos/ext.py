import pymupdf, json, sys
from shapely.geometry import Polygon, mapping, box
from shapely.ops import unary_union
from shapely import make_valid
from shapely.affinity import affine_transform
from pyproj import Transformer
d=pymupdf.open('/mnt/user-data/uploads/f19ed298-Valstybes_teritorijos_2025.pdf')
GR=['ukis','gyv','kom','sod','pram']
def rings(items):
    R=[];cur=[]
    for it in items:
        if it[0]=='l': a,b=it[1],it[2]
        elif it[0]=='c': a,b=it[1],it[4]
        else: continue
        if cur and (abs(cur[-1][0]-a.x)>0.01 or abs(cur[-1][1]-a.y)>0.01):
            R.append(cur);cur=[]
        if not cur: cur=[(a.x,a.y)]
        cur.append((b.x,b.y))
    if cur: R.append(cur)
    return [r for r in R if len(r)>=4]
def poly(items):
    g=None
    for r in rings(items):
        p=make_valid(Polygon(r))
        g=p if g is None else g.symmetric_difference(p)
    return g
zones={}; legends={}
for gi,pn in enumerate(range(71,76)):
    pg=d[pn]; dr=pg.get_drawings()
    leg=[x for x in dr if x['type']=='f' and x['rect'].x0<100 and 15<x['rect'].width<22 and 7<x['rect'].height<12]
    leg.sort(key=lambda x:x['rect'].y0)
    words=pg.get_text('words')
    labs=[]
    for x in leg:
        r=x['rect']; t=' '.join(w[4] for w in sorted(words,key=lambda w:w[0]) if w[0]>r.x1 and w[0]<r.x1+150 and abs((w[1]+w[3])/2-(r.y0+r.y1)/2)<5)
        labs.append(t)
    cmap={tuple(round(c,2) for c in x['fill']):i for i,x in enumerate(leg)}
    legends[GR[gi]]=labs
    for x in dr:
        if x['type'] not in ('fs','f') or x in leg or x['rect'].width>1000 or (x['rect'].x0>1430 and x['rect'].y0>1040): continue
        r=x['rect']; k=(round(r.x0,1),round(r.y0,1),round(r.x1,1),round(r.y1,1),len(x['items']))
        c=min(range(len(leg)),key=lambda i:sum((a-b)**2 for a,b in zip(leg[i]['fill'],x['fill'])))
        if c is None: print('nocolor',x['fill'],file=sys.stderr)
        z=zones.setdefault(k,{'items':x['items']})
        z[GR[gi]]=c
print('zones',len(zones), 'complete', sum(1 for z in zones.values() if all(g in z for g in GR)),file=sys.stderr)
print(json.dumps(legends,ensure_ascii=False,indent=0),file=sys.stderr)
# geometry
P=[]
for k,z in zones.items():
    g=poly(z['items'])
    if g is None or g.is_empty: continue
    P.append((g,{g2:z.get(g2) for g2 in GR}))
U=unary_union([p[0] for p in P]); bx=U.bounds
print('pdf bounds',bx,file=sys.stderr)
# LT bounds in LKS94
sv=json.load(open('/home/claude/lt-zemelapis/data/savivaldybes.json'))
from shapely.geometry import shape
from shapely.ops import transform as stf
T=Transformer.from_crs(4326,3346,always_xy=True)
L=unary_union([stf(T.transform,shape(f['geometry'])) for f in sv['features']]); lb=L.bounds
print('lt bounds',lb,file=sys.stderr)
sx=(lb[2]-lb[0])/(bx[2]-bx[0]); sy=(lb[3]-lb[1])/(bx[3]-bx[1])
print('scale',sx,sy,file=sys.stderr)
json.dump({'P':[(mapping(g),pr) for g,pr in P],'bx':bx,'lb':lb,'leg':legends},open('raw.json','w'))
