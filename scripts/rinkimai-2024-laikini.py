# Laikini 2024 m. Seimo rinkimų (daugiamandatės) duomenys iš bucaneer/rinkimai data.csv (VRK duomenys apylinkėmis).
import csv,json,gzip,sys,collections
SRC,GEO,OUT=sys.argv[1:4]
rows=list(csv.reader(open(SRC,encoding='utf-8')))
hdr=rows[0]
col={h:i for i,h in enumerate(hdr)}
parties=sorted({h.split('|')[0] for h in hdr[1:] if h.endswith('|2024_LRS') and h.split('|')[0] not in('TURNOUT','VOTERS','lrecon','galtan')})
geo=json.loads(gzip.open(GEO).read())
props={f['properties']['k']:f['properties'] for f in geo['features']}
apl={};miss=0
for r in rows[1:]:
    k=r[0]
    if k not in props: miss+=1; continue
    t=r[col['TURNOUT|2024_LRS']]; v=r[col['VOTERS|2024_LRS']]
    if not t or not v: continue
    v=float(v); t=float(t); part=v*t/100
    pct={p:float(r[col[p+'|2024_LRS']]) for p in parties if r[col[p+'|2024_LRS']] not in('',None)}
    apl[k]={'v':round(v),'d':round(part),'pct':pct}
print('apl',len(apl),'missing',miss,'parties',parties)
def agg(keyf):
    acc=collections.defaultdict(lambda:{'v':0,'d':0,'votes':collections.Counter()})
    for k,a in apl.items():
        g=keyf(props[k]); x=acc[g]; x['v']+=a['v']; x['d']+=a['d']
        for p,pc in a['pct'].items(): x['votes'][p]+=pc*a['d']/100
    out={}
    for g,x in acc.items():
        tot=sum(x['votes'].values()) or 1
        out[g]={'v':x['v'],'d':x['d'],'pct':{p:round(c/tot*100,2) for p,c in x['votes'].items()}}
    return out
res={'apl':apl,'apg':agg(lambda p:str(p['apg'])),'sav':agg(lambda p:p['sav']),'lt':agg(lambda p:'LT')['LT']}
meta={'id':'2024-seimas-daugm','title':'2024 m. Seimo rinkimai','sub':'Daugiamandatė apygarda (partijų sąrašai)','date':'2024-10-13','parties':parties,
 'note':'Laikini duomenys: partijų sąrašų rezultatai apylinkėse (VRK, per bucaneer/rinkimai); apygardų ir savivaldybių rezultatai apskaičiuoti iš apylinkių. Balsai paštu ir užsienyje neįtraukti.',
 'source':'VRK; apylinkių duomenys – github.com/bucaneer/rinkimai'}
s=json.dumps({**meta,**res},ensure_ascii=False,separators=(',',':')).encode()
open(OUT,'wb').write(gzip.compress(s,9)); print(len(s)//1024,'KB')
print('LT',res['lt'])
