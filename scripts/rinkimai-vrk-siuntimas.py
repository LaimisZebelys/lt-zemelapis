import json,os,sys,time,urllib.request,concurrent.futures as cf
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
B='https://www.vrk.lt/statiniai/puslapiai/rinkimai/1544'
H={'User-Agent':'Mozilla/5.0 (lt-zemelapis duomenu rinkimas)'}
def get(path):
    p=os.path.join(OUT,path.replace('/','_'))
    if os.path.exists(p): return json.load(open(p))
    for a in range(4):
        try:
            r=urllib.request.urlopen(urllib.request.Request(f'{B}/{path}',headers=H),timeout=60)
            d=json.load(r); json.dump(d,open(p,'w'),ensure_ascii=False); return d
        except urllib.error.HTTPError as e:
            if e.code==404: return None
            time.sleep(2*(a+1))
        except Exception: time.sleep(2*(a+1))
    return None
jobs=[]
for tur,rt in [(1,'2150'),(2,'2148')]:
    rpg=get(f'{tur}/rpg.json')['data']; rpl=get(f'{tur}/rpl.json')['data']
    print('turas',tur,'rpg',len(rpg),'rpl',len(rpl),flush=True)
    for g in rpg:
        jobs.append(f'{tur}/{rt}/rezultatai/rezultataiVienmRpg{g["id"]}.json')
        if tur==1: jobs.append(f'{tur}/{rt}/rezultatai/rezultataiDaugmRpg{g["id"]}.json')
    for l in rpl:
        jobs.append(f'{tur}/{rt}/rezultatai/rezultataiVienmRpl{l["id"]}.json')
        if tur==1: jobs.append(f'{tur}/{rt}/rezultatai/rezultataiDaugmRpl{l["id"]}.json')
print('jobs',len(jobs),flush=True)
miss=0
with cf.ThreadPoolExecutor(6) as ex:
    for i,d in enumerate(ex.map(get,jobs)):
        if d is None: miss+=1
        if i%500==0: print(i,flush=True)
print('done, missing',miss)
