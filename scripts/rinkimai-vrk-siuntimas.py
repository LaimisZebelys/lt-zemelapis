# Visų VRK rinkimų (nuo 2016 m.) rezultatų siuntimas: apylinkės ir apygardos, visi turai.
import json,os,sys,time,urllib.request,urllib.error,concurrent.futures as cf
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
B='https://www.vrk.lt/statiniai/puslapiai/rinkimai'
H={'User-Agent':'Mozilla/5.0 (lt-zemelapis duomenu rinkimas)'}
E=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'rinkimai-sarasas.json')))
def get(path):
    p=os.path.join(OUT,path.replace('/','_'))
    if os.path.exists(p): return json.load(open(p))
    for a in range(4):
        try:
            d=json.load(urllib.request.urlopen(urllib.request.Request(f'{B}/{path}',headers=H),timeout=60))
            json.dump(d,open(p,'w'),ensure_ascii=False); return d
        except urllib.error.HTTPError as e:
            if e.code==404: json.dump(None,open(p,'w')); return None
            time.sleep(2*(a+1))
        except Exception: time.sleep(2*(a+1))
    return None
jobs=[]
for e in E:
    for r in e['rounds']:
        vr,t,rt=e['vr'],r['t'],r['rt']
        rpg=(get(f'{vr}/{t}/rpg.json') or {}).get('data',[]); rpl=(get(f'{vr}/{t}/rpl.json') or {}).get('data',[])
        mine={g['id'] for g in rpg if g.get('rt_id')==rt}
        rpls=[l for l in rpl if l['rpg_id'] in mine] or rpl
        for k in r['kinds']:
            jobs+= [f'{vr}/{t}/{rt}/rezultatai/rezultatai{k}Rpg{g}.json' for g in mine]
            jobs+= [f'{vr}/{t}/{rt}/rezultatai/rezultatai{k}Rpl{l["id"]}.json' for l in rpls]
        print(e['id'],'turas',t,'rpg',len(mine),'rpl',len(rpls),flush=True)
jobs=list(dict.fromkeys(jobs)); print('jobs',len(jobs),flush=True)
with cf.ThreadPoolExecutor(6) as ex:
    for i,_ in enumerate(ex.map(get,jobs)):
        if i%1000==0: print(i,flush=True)
print('done')
