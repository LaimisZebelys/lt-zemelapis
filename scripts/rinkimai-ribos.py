import json,gzip,sys
from shapely.geometry import shape, mapping, Polygon, MultiPolygon
from shapely.ops import unary_union
SRC=sys.argv[1]; OUT=sys.argv[2]
d=json.load(open(SRC))
def dec(s,prec=5):
    idx=lat=lng=0; out=[]
    while idx<len(s):
        vals=[]
        for _ in (0,1):
            shift=res=0
            while True:
                b=ord(s[idx])-63; idx+=1; res|=(b&0x1f)<<shift; shift+=5
                if b<0x20: break
            vals.append(~(res>>1) if res&1 else res>>1)
        lat+=vals[0]; lng+=vals[1]; out.append((lng/10**prec,lat/10**prec))
    return out
def geom(g):
    if g['type']=='Polygon': return Polygon(dec(g['coordinates'][0]),[dec(r) for r in g['coordinates'][1:]])
    return MultiPolygon([Polygon(dec(p[0]),[dec(r) for r in p[1:]]) for p in g['coordinates']])
def rnd(gj):
    def r(c):
        if isinstance(c[0],(int,float)): return [round(c[0],5),round(c[1],5)]
        return [r(x) for x in c]
    gj['coordinates']=r(gj['coordinates']); return gj
apl=[];by={}
for f in d['features']:
    p=f['properties']; g=geom(f['geometry']).buffer(0)
    gs=g.simplify(0.00015,preserve_topology=True)
    apl.append({'type':'Feature','properties':{'k':p['index'],'apg':int(p['apg_nr']),'nr':int(p['apl_nr']),'pav':p['pavad'],'sav':p['sav_pav'],'rpl':p['rpl_id'],'apl_id':int(p['apl_id']) if p['apl_id'] else None,'bust':p['bustine']},'geometry':rnd(mapping(gs))})
    by.setdefault(int(p['apg_nr']),{'pav':p['apg_pav'],'rpg':p['rpg_id'],'g':[]})['g'].append(g)
apg=[]
for nr,v in sorted(by.items()):
    u=unary_union(v['g']).buffer(0.00005).buffer(-0.00005).simplify(0.0003,preserve_topology=True)
    apg.append({'type':'Feature','properties':{'apg':nr,'pav':v['pav'],'rpg':v['rpg']},'geometry':rnd(mapping(u))})
for name,fc in [('apylinkes',apl),('apygardos',apg)]:
    s=json.dumps({'type':'FeatureCollection','features':fc},ensure_ascii=False,separators=(',',':')).encode()
    open(f'{OUT}/{name}.json.gz','wb').write(gzip.compress(s,9))
    print(name,len(fc),len(s)//1024,'KB raw')
