# 2024 m. Seimo rinkimų rezultatai iš VRK JSON → data/rinkimai/2024-seimas.json.gz
import json,gzip,os,sys,re,collections
RAW,GEO,OUT=sys.argv[1:4]
def L(n):
    p=os.path.join(RAW,n); return json.load(open(p))['data'] if os.path.exists(p) else None
ABBR=[('socialdemokrat','LSDP'),('Tėvynės sąjunga','TS-LKD'),('Nemuno','NA'),('Vardan Lietuvos','DSVL'),('Liberalų sąjūdis','LS'),
 ('valstiečių ir žaliųjų','LVŽS'),('lenkų rinkimų akcija','LLRA-KŠS'),('Laisvės partija','LP'),('Nacionalinis susivienijimas','NS'),
 ('liaudies partija','LLP'),('Darbo partija','DP'),('Krikščionių sąjunga','TK'),('regionų partija','LRP'),('žaliųjų partija','LŽP'),
 ('Tautos ir teisingumo','TTS'),('Laisvė ir teisingumas','LT'),('Centro dešinės','CDS'),('Lietuva visų','LV'),('Partija Lietuva – visų','LV')]
def C(bs): return [c for c in bs if c.get('rknd_id')]
def P(bs): return [b for b in bs if b.get('rorg_id') and 'iš viso' not in (b.get('partija') or '').lower()]
def ab(name):
    if not name: return 'IS'
    for k,v in ABBR:
        if k.lower() in name.lower(): return v
    return name
geo=json.loads(gzip.open(GEO).read())
byrpl={str(f['properties']['rpl']):f['properties'] for f in geo['features']}
i=lambda x:int(float(x or 0))
cands=[];cidx={}
def cid(c):
    k=c['rknd_id']
    if k not in cidx: cidx[k]=len(cands); cands.append({'n':c['kandidatas'],'p':ab(c.get('iskelusi_partija')),'pf':c.get('iskelusi_partija') or 'Išsikėlė pats'})
    return cidx[k]
partyNames={}
out={'apl':{},'apg':{},'sav':{},'lt':{}}
rpg1={g['id']:g for g in L('1_rpg.json')}; rpg2={g['id']:g for g in L('2_rpg.json')}
rpl1=L('1_rpl.json'); rpl2={r['id']:r for r in L('2_rpl.json')}
# rpg ids differ per round – map by apygarda number
nr2rpg2={g['nr']:g['id'] for g in rpg2.values()}
for r in rpl1:
    rid=r['id']; rec={}
    dm=L(f'1_2150_rezultatai_rezultataiDaugmRpl{rid}.json'); vm=L(f'1_2150_rezultatai_rezultataiVienmRpl{rid}.json')
    if vm and vm.get('balsai'):
        b0=vm['balsai'][0]; rec.update(v=i(b0.get('viso_rinkeju')),d=i(b0.get('viso_dalyvavo')),g=i(b0.get('galiojanciu')))
        rec['c1']=sorted([[cid(c),i(c['is_viso'])] for c in C(vm['balsai'])],key=lambda x:-x[1])
    if dm and dm.get('balsai'):
        pl={}
        for b in P(dm['balsai']):
            a=ab(re.sub(r'^\d+\.\s*','',b['partija'])); partyNames[a]=re.sub(r'^\d+\.\s*','',b['partija']); pl[a]=pl.get(a,0)+i(b['is_viso'])
        rec['pl']=pl
    # II turas: apylinkės id antrame ture gali skirtis – ieškoma pagal apygardą ir apylinkės numerį
    rec_key=rid
    out['apl'][rec_key]=rec
# II turas apylinkėse
for r in rpl2.values():
    vm=L(f'2_2148_rezultatai_rezultataiVienmRpl{r["id"]}.json')
    if not vm or not vm.get('balsai'): continue
    apgnr=rpg2[r['rpg_id']]['nr']
    # suranda I turo apylinkę su tuo pačiu apygardos nr ir apylinkės nr
    m=[x for x in rpl1 if rpg1[x['rpg_id']]['nr']==apgnr and x['nr']==r['nr']]
    if not m: continue
    rec=out['apl'][m[0]['id']]; b0=vm['balsai'][0]
    rec['c2']=sorted([[cid(c),i(c['is_viso'])] for c in C(vm['balsai'])],key=lambda x:-x[1]); rec['d2']=i(b0.get('viso_dalyvavo')); rec['v2']=i(b0.get('viso_rinkeju'))
# apygardos
lt_pl=collections.Counter(); lt=dict(v=0,d=0,g=0)
for gid,g in rpg1.items():
    nr=g['nr']; rec={'pav':g['pav']}
    dm=L(f'1_2150_rezultatai_rezultataiDaugmRpg{gid}.json'); vm=L(f'1_2150_rezultatai_rezultataiVienmRpg{gid}.json')
    if dm and dm.get('balsai'):
        rec['pl']={}
        for b in P(dm['balsai']):
            a=ab(re.sub(r'^\d+\.\s*','',b['partija'])); rec['pl'][a]=rec['pl'].get(a,0)+i(b['is_viso']); lt_pl[a]+=i(b['is_viso'])
    if vm and vm.get('balsai'):
        rec['c1']=sorted([[cid(c),i(c['is_viso'])] for c in C(vm['balsai'])],key=lambda x:-x[1])
        el=[cid(c) for c in C(vm['balsai']) if c.get('rrv_isrinktas')=='T']
        if el: rec['won']=el[0]; rec['wonRound']=1
    # dalyvavimas – suma iš apylinkių
    sub=[out['apl'][x['id']] for x in rpl1 if x['rpg_id']==gid]
    for k in('v','d','g'): rec[k]=sum(s.get(k,0) for s in sub); lt[k]+=rec[k]
    g2=nr2rpg2.get(nr)
    if g2:
        vm2=L(f'2_2148_rezultatai_rezultataiVienmRpg{g2}.json')
        if vm2 and vm2.get('balsai'):
            rec['c2']=sorted([[cid(c),i(c['is_viso'])] for c in C(vm2['balsai'])],key=lambda x:-x[1])
            el=[cid(c) for c in C(vm2['balsai']) if c.get('rrv_isrinktas')=='T']
            if el: rec['won']=el[0]; rec['wonRound']=2
    out['apg'][nr]=rec
# geo raktai ir savivaldybės
apl={}; sav=collections.defaultdict(lambda:{'v':0,'d':0,'g':0,'pl':collections.Counter()})
for rid,rec in out['apl'].items():
    p=byrpl.get(rid)
    if not p: continue
    apl[p['k']]=rec; s=sav[p['sav']]
    for k in('v','d','g'): s[k]+=rec.get(k,0)
    s['pl'].update(rec.get('pl',{}))
out['apl']=apl; out['sav']={k:{**v,'pl':dict(v['pl'])} for k,v in sav.items()}
out['lt']={**lt,'pl':dict(lt_pl)}
parties=[p for p,_ in lt_pl.most_common()]
res={'id':'2024-seimas','title':'2024 m. Seimo rinkimai','date':'2024-10-13','date2':'2024-10-27',
 'parties':parties,'partyNames':partyNames,'cands':cands,**out,
 'source':'Vyriausioji rinkimų komisija (vrk.lt), oficialūs rezultatai',
 'note':'Balsai paštu priskirti rinkėjo apylinkei; užsienio apylinkės įskaičiuotos į 71-ąją (Pasaulio lietuvių) apygardą ir Lietuvos sumą.'}
s=json.dumps(res,ensure_ascii=False,separators=(',',':')).encode()
open(OUT,'wb').write(gzip.compress(s,9))
tot=sum(lt_pl.values())
print('apl',len(apl),'apg',len(out['apg']),'cands',len(cands),len(s)//1024,'KB')
print({p:round(v/tot*100,2) for p,v in lt_pl.most_common(8)})
print('won', sum(1 for r in out['apg'].values() if 'won' in r))
