# Visų rinkimų (scripts/rinkimai-sarasas.json) rezultatai → data/rinkimai/<id>.json.gz ir data/rinkimai/rinkimai.json
# Kitų metų apylinkės priskiriamos 2024 m. apylinkių poligonams pagal būstinės koordinates (x – platuma, y – ilguma).
import json,gzip,os,sys,re,collections
from shapely.geometry import shape, Point
from shapely.strtree import STRtree
RAW,GEO,OUTDIR,LIST=sys.argv[1:5]
E=json.load(open(LIST))
geo=json.loads(gzip.open(GEO).read())
polys=[shape(f['geometry']) for f in geo['features']]; keys=[f['properties']['k'] for f in geo['features']]
savOf={f['properties']['k']:f['properties']['sav'] for f in geo['features']}
apgOf={f['properties']['k']:str(f['properties']['apg']) for f in geo['features']}
tree=STRtree(polys)
byRpl={str(f['properties']['rpl']):f['properties']['k'] for f in geo['features']}
norm=lambda x:re.sub(r'\s+',' ',(x or '').lower().replace('–','-')).strip()
bySavPav={(norm(f['properties']['sav']),norm(f['properties']['pav'])):f['properties']['k'] for f in geo['features']}
byApgNrPav={(str(f['properties']['apg']),str(f['properties']['nr']),norm(f['properties']['pav'])):f['properties']['k'] for f in geo['features']}
def locate(lat,lng):
    p=Point(lng,lat)
    for i in tree.query(p):
        if polys[i].contains(p): return keys[i]
    # artimiausias (būstinė gali būti ant ribos)
    i=tree.nearest(p); return keys[i] if polys[i].distance(p)<0.01 else None
def L(n):
    p=os.path.join(RAW,n)
    if not os.path.exists(p): return None
    d=json.load(open(p)); return d.get('data') if d else None
ABBR=[('socialdemokratų darbo','LSDDP'),('socialdemokrat','LSDP'),('Tėvynės sąjunga','TS-LKD'),('Nemuno','NA'),('Vardan Lietuvos','DSVL'),('Liberalų sąjūdis','LS'),('liberalų sąjūdis','LS'),
 ('valstiečių ir žaliųjų','LVŽS'),('lenkų rinkimų akcija','LLRA-KŠS'),('Laisvės partija','LP'),('Nacionalinis susivienijimas','NS'),
 ('liaudies partija','LLP'),('Darbo partija','DP'),('Krikščionių sąjunga','TK'),('regionų partija','LRP'),('žaliųjų partija','LŽP'),
 ('Tautos ir teisingumo','TTS'),('Laisvė ir teisingumas','LT'),('Centro dešinės','CDS'),('Lietuva visų','LV'),('Lietuva – visų','LV'),
 ('Tvarka ir teisingumas','TT'),('laisvės sąjunga','LLS'),('Lietuvos sąrašas','PLS'),('Centro partija','LCP'),('Rusų aljansas','RA'),('Drąsos kelias','DK'),('Kartų solidarumo','KSS')]
def ab(name):
    if not name: return None
    n=re.sub(r'^\d+\.\s*','',name)
    for k,v in ABBR:
        if k.lower() in n.lower(): return v
    return n
i_=lambda x:int(float(x or 0))
C=lambda bs:[c for c in (bs or []) if c.get('rknd_id')]
P=lambda bs:[b for b in (bs or []) if b.get('rorg_id') and 'iš viso' not in (b.get('partija') or '').lower()]
def tot_row(bs):
    for c in bs or []:
        if c.get('viso_rinkeju'): return c
    return None
def savName(p):
    p=p.strip()
    return p if p.endswith('savivaldybė') else p+' savivaldybė'
index=[]
for e in E:
    vr=e['vr']; cands=[]; cidx={}; pnames={}
    def cid(c):
        k=c.get('rknd_id') or c['kandidatas']
        if k not in cidx:
            pf=c.get('iskelusi_partija'); cidx[k]=len(cands)
            cands.append({'n':' '.join(w.capitalize() if w.isupper() and len(w)>1 else w for w in c['kandidatas'].split()) if c['kandidatas'].isupper() else c['kandidatas'],'p':ab(pf),'pf':pf or ('Išsikėlė pats' if e['type']!='prez' else '')})
        return cidx[k]
    apl=collections.defaultdict(lambda:{'v':0,'d':0,'pl':collections.Counter(),'c1':collections.Counter(),'c2':collections.Counter(),'v2':0,'d2':0})
    apg={}; sav=collections.defaultdict(lambda:{'v':0,'d':0,'pl':collections.Counter(),'c1':collections.Counter(),'c2':collections.Counter(),'v2':0,'d2':0})
    lt={'v':0,'d':0,'pl':collections.Counter(),'c1':collections.Counter(),'c2':collections.Counter(),'v2':0,'d2':0}
    ballots=set(); unmapped=0; rplK={}
    for r in e['rounds']:
        t,rt=r['t'],r['rt']
        rpg=L(f'{vr}_{t}_rpg.json') or []; rpl=L(f'{vr}_{t}_rpl.json') or []
        mine={g['id']:g for g in rpg if g.get('rt_id')==rt}
        rpls=[l for l in rpl if l['rpg_id'] in mine] or rpl
        cb='c1' if t==1 else 'c2'
        # senuose failuose rinkėjų skaičius – tik apygardos faile (biuleteniai pagal apylinkę)
        bul={}
        for kind in [k for k in ('Daugm','Vienm') if k in r['kinds']]:
            for gid in mine:
                for b in (L(f'{vr}_{t}_{rt}_rezultatai_rezultataiRpg'.replace('Rpg',kind+'Rpg')+f'{gid}.json') or {}).get('biuleteniai') or []:
                    if b.get('rpl_id') and b.get('viso_rinkeju'): bul[b['rpl_id']]=b
        for l in rpls:
            dm=L(f'{vr}_{t}_{rt}_rezultatai_rezultataiDaugmRpl{l["id"]}.json') if 'Daugm' in r['kinds'] else None
            vm=L(f'{vr}_{t}_{rt}_rezultatai_rezultataiVienmRpl{l["id"]}.json') if 'Vienm' in r['kinds'] else None
            if not dm and not vm: continue
            # 1) tas pats VRK id, 2) savivaldybė + pavadinimas, 3) apygarda + nr + pavadinimas, 4) būstinės vieta
            g=mine.get(l['rpg_id'],{})
            k=byRpl.get(l['id']) or (bySavPav.get((norm(savName(g.get('pav',''))),norm(l['pav']))) if e['type']!='seimas' else None) \
              or (byApgNrPav.get((str(g.get('nr')),str(l['nr']),norm(l['pav']))) if e['type']=='seimas' else None) \
              or (locate(float(l['x']),float(l['y'])) if l.get('x') and l.get('y') else None)
            rplK[l['id']]=k
            tgt=[apl[k]] if k else []
            if k: tgt.append(sav[savOf[k]])
            else: unmapped+=1
            tr=tot_row((vm or {}).get('balsai')) or bul.get(l['id'])
            for T in tgt:
                if tr:
                    if t==1 or not e.get('pl_round2'):
                        if cb=='c1' or 'Vienm' not in r['kinds']: T['v']+=i_(tr['viso_rinkeju']); T['d']+=i_(tr['viso_dalyvavo'])
                        else: T['v2']+=i_(tr['viso_rinkeju']); T['d2']+=i_(tr['viso_dalyvavo'])
                if dm:
                    for b in P(dm.get('balsai')): a=ab(b['partija']); pnames[a]=re.sub(r'^\d+\.\s*','',b['partija']); T['pl'][a]+=i_(b['is_viso'])
                if vm:
                    for c in C(vm.get('balsai')): T[cb][cid(c)]+=i_(c['is_viso'])
            if dm: ballots.add('pl')
            if vm: ballots.add(cb)
        # apygardų / savivaldybių (rpg) oficialūs rezultatai
        for gid,g in mine.items():
            dm=L(f'{vr}_{t}_{rt}_rezultatai_rezultataiDaugmRpg{gid}.json') if 'Daugm' in r['kinds'] else None
            vm=L(f'{vr}_{t}_{rt}_rezultatai_rezultataiVienmRpg{gid}.json') if 'Vienm' in r['kinds'] else None
            if dm:
                for b in P(dm.get('balsai')): lt['pl'][ab(b['partija'])]+=i_(b['is_viso'])
                # VRK procentai skaičiuojami nuo dalyvavusių rinkėjų (su negaliojančiais biuleteniais) – „pd“
                for bb in dm.get('biuleteniai') or []:
                    if not bb.get('rpl_id') or not bb.get('viso_dalyvavo'): continue
                    n=i_(bb['viso_dalyvavo']); lt['pd']=lt.get('pd',0)+n
                    kk=rplK.get(bb['rpl_id'])
                    if kk:
                        apl[kk]['pd']=apl[kk].get('pd',0)+n; ss=sav[savOf[kk]]; ss['pd']=ss.get('pd',0)+n
                    if e['type']=='seimas':
                        rr=apg.setdefault(g['nr'],{'pav':g['pav'],'pl':collections.Counter(),'c1':collections.Counter(),'c2':collections.Counter()}); rr['pd']=rr.get('pd',0)+n
            if vm:
                for c in C(vm.get('balsai')): lt[cb][cid(c)]+=i_(c['is_viso'])
            if e['type']=='seimas':
                rec=apg.setdefault(g['nr'],{'pav':g['pav'],'pl':collections.Counter(),'c1':collections.Counter(),'c2':collections.Counter()})
                if dm:
                    for b in P(dm.get('balsai')): rec['pl'][ab(b['partija'])]+=i_(b['is_viso'])
                if vm:
                    for c in C(vm.get('balsai')): rec[cb][cid(c)]+=i_(c['is_viso'])
                    el=[cid(c) for c in C(vm.get('balsai')) if c.get('rrv_isrinktas')=='T']
                    if el: rec['won']=el[0]; rec['wonRound']=t
            elif e['type']=='sav' and vm:
                s=sav[savName(g['pav'])]
                el=[cid(c) for c in C(vm.get('balsai')) if c.get('rrv_isrinktas')=='T']
                if el: s['won']=el[0]; s['wonRound']=t
    # senesniuose failuose ne visur yra žyma „išrinktas“: išrinktas daugiausia balsų gavęs paskutiniame ture
    for rec in list(apg.values())+(list(sav.values()) if e['type']=='sav' else []):
        if 'won' in rec: continue
        if rec['c2']: rec['won']=rec['c2'].most_common(1)[0][0]; rec['wonRound']=2
        elif rec['c1']: rec['won']=rec['c1'].most_common(1)[0][0]; rec['wonRound']=1  # II turo nebuvo – išrinktas per I turą
    # apygardų dalyvavimas: iš 2024 poligonų (apytiksliai senesniems rinkimams)
    if e['type']=='seimas':
        acc=collections.defaultdict(lambda:[0,0])
        for k,a in apl.items(): x=acc[apgOf[k]]; x[0]+=a['v']; x[1]+=a['d']
        for nr,rec in apg.items(): rec['v'],rec['d']=acc.get(str(nr),[0,0])
    for k,a in apl.items(): lt['v']+=a['v']; lt['d']+=a['d']; lt['v2']+=a['v2']; lt['d2']+=a['d2']
    def fin(x):
        o={}
        for k,v in x.items():
            if isinstance(v,collections.Counter):
                if not v: continue
                o[k]=dict(v) if k=='pl' else sorted([[c,n] for c,n in v.items()],key=lambda z:-z[1])
            elif v or k in('won','wonRound'): o[k]=v
        return o
    out={'apl':{k:fin(v) for k,v in apl.items()},'apg':{str(k):fin(v) for k,v in apg.items()},'sav':{k:fin(v) for k,v in sav.items()},'lt':fin(lt)}
    order=['pl','c1','c2']; bl=[b for b in order if b in ballots]
    labels={'seimas':{'pl':'Partijų sąrašai','c1':'Vienmandatės – I turas','c2':'Vienmandatės – II turas'},
            'sav':{'pl':'Tarybos (sąrašai)','c1':'Merai – I turas','c2':'Merai – II turas'},
            'prez':{'c1':'I turas','c2':'II turas'},'ep':{'pl':'Partijų sąrašai'}}[e['type']]
    levels={'seimas':['apl','apg','sav'],'sav':['apl','sav'],'prez':['apl','sav'],'ep':['apl','sav']}[e['type']]
    parties=[p for p,_ in collections.Counter(out['lt'].get('pl',{})).most_common()]
    meta={'id':e['id'],'title':e['title'],'date':e['date'],'type':e['type'],'ballots':{b:labels[b] for b in bl},'levels':levels}
    res={**meta,'parties':parties,'partyNames':pnames,'cands':cands,**out,'source':'Vyriausioji rinkimų komisija (vrk.lt)',
         'note':e.get('note','')+('Apylinkės rodomos 2024 m. ribose: '+e['date'][:4]+' m. apylinkės priskirtos pagal būstinės vietą. ' if not e['id'].startswith('2024') else '')+'Balsai paštu priskirti rinkėjo apylinkei; užsienio apylinkės – tik Lietuvos sumoje.'}
    s=json.dumps(res,ensure_ascii=False,separators=(',',':')).encode()
    open(os.path.join(OUTDIR,e['id']+'.json.gz'),'wb').write(gzip.compress(s,9))
    index.append(meta)
    totpl=out['lt'].get('pd') or sum(out['lt'].get('pl',{}).values()) or 1
    print(e['id'],'apl',len(out['apl']),'apg',len(out['apg']),'sav',len(out['sav']),'cands',len(cands),'unmapped',unmapped,len(s)//1024,'KB',
          {p:round(v/totpl*100,1) for p,v in list(collections.Counter(out['lt'].get('pl',{})).most_common(4))},
          [(cands[c]['n'],n) for c,n in out['lt'].get('c2',out['lt'].get('c1',[]))[:2]])
json.dump(index,open(os.path.join(OUTDIR,'rinkimai.json'),'w'),ensure_ascii=False,indent=1)
