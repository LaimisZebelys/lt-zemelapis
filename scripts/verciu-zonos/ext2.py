import pymupdf, json, sys, warnings
warnings.filterwarnings('ignore')
from shapely.geometry import Polygon, mapping, shape
from shapely.ops import unary_union, transform as stf
from shapely import make_valid, STRtree
from pyproj import Transformer
exec(open('ext.py').read().split('zones={}')[0].split('d=pymupdf')[0])
d=pymupdf.open('/mnt/user-data/uploads/f19ed298-Valstybes_teritorijos_2025.pdf')
GR=['ukis','gyv','kom','sod','pram']
src=open('ext.py').read()
exec(src[src.index('def rings'):src.index('zones={}')])
pages={};legends={}
for gi,pn in enumerate(range(71,76)):
    pg=d[pn]; dr=pg.get_drawings()
    leg=[x for x in dr if x['type']=='f' and x['rect'].x0<100 and 15<x['rect'].width<22 and 7<x['rect'].height<12]
    leg.sort(key=lambda x:x['rect'].y0)
    words=pg.get_text('words')
    legends[GR[gi]]=[' '.join(w[4] for w in sorted(words,key=lambda w:w[0]) if w[0]>x['rect'].x1 and w[0]<x['rect'].x1+150 and abs((w[1]+w[3])/2-(x['rect'].y0+x['rect'].y1)/2)<5) for x in leg]
    L=[]
    for x in dr:
        if x['type'] not in ('fs','f') or x in leg or x['rect'].width>1000 or (x['rect'].x0>1430 and x['rect'].y0>1040): continue
        c=min(range(len(leg)),key=lambda i:sum((a-b)**2 for a,b in zip(leg[i]['fill'],x['fill'])))
        g=poly(x['items'])
        if g is None or g.is_empty or g.area<0.01: continue
        L.append((g,c))
    pages[GR[gi]]=L
    print(GR[gi],len(L),len(leg),file=sys.stderr)
base=pages['gyv']
trees={k:(STRtree([g for g,_ in v]),v) for k,v in pages.items()}
out=[]
for g,c in base:
    pt=g.representative_point(); pr={}
    for k,(t,v) in trees.items():
        idx=[i for i in t.query(pt) if v[i][0].contains(pt)]
        # smallest containing (later-drawn zones may sit on top)
        pr[k]=v[min(idx,key=lambda i:v[i][0].area)][1] if idx else None
    out.append((g,pr))
miss={k:sum(1 for _,p in out if p[k] is None) for k in GR}
print('missing',miss,file=sys.stderr)
U=unary_union([g for g,_ in out]); bx=U.bounds
sv=json.load(open('/home/claude/lt-zemelapis/data/savivaldybes.json'))
T=Transformer.from_crs(4326,3346,always_xy=True); Ti=Transformer.from_crs(3346,4326,always_xy=True)
Lt=unary_union([stf(T.transform,shape(f['geometry'])) for f in sv['features']]); lb=Lt.bounds
s=((lb[2]-lb[0])/(bx[2]-bx[0])+(lb[3]-lb[1])/(bx[3]-bx[1]))/2
print('scale',s,file=sys.stderr)
def tf(x,y): 
    X=lb[0]+(x-bx[0])*s; Y=lb[3]-(y-bx[1])*s
    return Ti.transform(X,Y)
feats=[]
for g,pr in out:
    G=stf(lambda x,y,z=None: tf(x,y), g).simplify(0.0004, preserve_topology=True)
    G=make_valid(G)
    if G.geom_type=='GeometryCollection':
        G=unary_union([p for p in G.geoms if p.geom_type in('Polygon','MultiPolygon')])
    if G.is_empty or G.geom_type not in('Polygon','MultiPolygon'): continue
    def rnd(o):
        if isinstance(o,(list,tuple)):
            if o and isinstance(o[0],(int,float)): return [round(o[0],5),round(o[1],5)]
            return [rnd(i) for i in o]
        return o
    gj=mapping(G); gj={'type':gj['type'],'coordinates':rnd(gj['coordinates'])}
    feats.append({'type':'Feature','properties':{k:v for k,v in pr.items()},'geometry':gj})
json.dump({'type':'FeatureCollection','legend':legends,'features':feats},open('zonos.geojson','w'),separators=(',',':'),ensure_ascii=False)
print('feats',len(feats),file=sys.stderr)
