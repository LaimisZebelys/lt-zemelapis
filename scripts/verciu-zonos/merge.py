import json,gzip,glob
Z=json.load(open('zonos.geojson'))
mp={'ukis':'u','gyv':'v','kom':'k','sod':'s','pram':'p'}; key={'v':'gv','k':'kv','s':'sv','p':'pv','u':'uv'}
R=[]
va={int(k):v for k,v in json.load(open('asg2.json')).items()}; va[556]='57.1'
R.append({'tag':'Vilniaus_m_sav','models':json.load(open('vm_models.json')),'asg':va})
for f in sorted(glob.glob('*_res.json')): R.append(json.load(open(f)))
asg={}; 
for r in R:
    for i,z in r['asg'].items(): asg[int(i)]=(z,r['models'])
feats=[]
for i,f in enumerate(Z['features']):
    pr={mp[k]:v for k,v in f['properties'].items()}
    if i in asg:
        z,m=asg[i]; pr['zn']=z
        for g,M in m.items():
            S=M['skl'].get(z)
            if S is None: continue
            val=M['base']*S**M['ez']*M['skf']**M['es']
            pr[key[g]]=int(round(val,-1)) if val<10000 else int(round(val,-2))
    feats.append({'type':'Feature','properties':pr,'geometry':f['geometry']})
gzip.open('/home/claude/lt-zemelapis/data/tem/verciu-zonos.json.gz','wt',compresslevel=9).write(json.dumps({'type':'FeatureCollection','features':feats},separators=(',',':')))
print('savivaldybės',[r['tag'] for r in R],'zonos su numeriais',len(asg))
