import pymupdf, json, re, sys, os, subprocess, statistics, warnings, math
warnings.filterwarnings('ignore')
import numpy as np, cv2
from shapely.geometry import shape, Point
from shapely.ops import transform as stf
from pyproj import Transformer
from collections import Counter, defaultdict
fn, sav = sys.argv[1], sys.argv[2]   # pdf, savivaldybės pavadinimo pradžia
tag = os.path.basename(fn).split('-',1)[-1].replace('_2025.pdf','')
d = pymupdf.open(fn)
num = lambda s: float(s.replace(',','.'))
GR = {'GYVENAMŲJŲ':'v','KOMERCINĖS':'k','MĖGĖJŲ SODŲ':'s','PRAMONĖS':'p','ŽEMĖS ŪKIO':'u'}
ZR = r'\d{1,2}\.\d{1,3}(?:\.\d{1,2})?'
def bars(p):
    W=p.get_text('words'); labs=[w for w in W if re.fullmatch(ZR,w[4])]
    if not labs: return {}
    ly=min(w[1] for w in labs)
    R=[x['rect'] for x in p.get_drawings() if x.get('fill') and 1<x["rect"].width<420 and x['rect'].height>0.3 and ly-260<x['rect'].y1<ly+2]
    top=min(r.y0 for r in R)
    ax=sorted((num(w[4]),(w[1]+w[3])/2) for w in W if w[0]<95 and re.fullmatch(r'\d+,\d+',w[4]) and top-25<(w[1]+w[3])/2<ly)
    (v0,y0),(v1,y1)=ax[0],ax[-1]; yb=statistics.median(r.y1 for r in R); y1=yb-(y0-y1); y0=yb
    return {w[4]:round(v0+(y0-min(R,key=lambda r:abs((r.x0+r.x1)/2-(w[0]+w[2])/2)).y0)/(y0-y1)*(v1-v0),3) for w in labs}
def curves(p):
    out=[]
    W=p.get_text('words')
    for c in [x for x in p.get_drawings() if len(x['items'])>8 and not x.get('fill')]:
        pts=[(i[1].x,i[1].y) for i in c['items'] if i[0]=='l']+[(c['items'][-1][2].x,c['items'][-1][2].y)]
        ymax=max(y for _,y in pts); cy0=min(y for _,y in pts)-120; cy1=ymax+200
        yt=sorted((num(w[4]),(w[1]+w[3])/2) for w in W if w[0]<100 and re.fullmatch(r'\d+,\d',w[4]) and cy0<w[1]<cy1)
        cand=[w for w in W if re.fullmatch(r'\d+(,\d+)?',w[4]) and w[1]>ymax+5 and w[0]>95]
        if len(yt)<2 or not cand: continue
        y0=min(round(w[1]) for w in cand); xt=sorted((num(w[4]),(w[0]+w[2])/2) for w in cand if abs(w[1]-y0)<3)
        fy=lambda y: yt[0][0]+(yt[0][1]-y)/(yt[0][1]-yt[-1][1])*(yt[-1][0]-yt[0][0])
        fx=lambda x: xt[0][0]+(x-xt[0][1])/(xt[-1][1]-xt[0][1])*(xt[-1][0]-xt[0][0])
        out.append(sorted((fx(x),fy(y)) for x,y in pts))
    return out
def at(P,a):
    for (x0,y0),(x1,y1) in zip(P,P[1:]):
        if x0<=a<=x1: return y0+(y1-y0)*(a-x0)/(x1-x0)
    return P[0][1] if a<P[0][0] else P[-1][1]
# --- modeliai
models={}
vrv=[i for i,p in enumerate(d) if 'VRV=' in p.get_text()]
for i,g in zip(vrv,['v','k','s','p','u']):
    t=d[i].get_text().replace('\n',' ')
    m=re.search(r'VRV=(.*?)(?:× Ku|\+ RP|Trumpin)',t)
    if not g or not m: continue
    f=m.group(1)
    es=re.search(r'ŽBpl_SKF\^\(([\d,]+)\)',f); ez=re.search(r'Zona_SKL\^\(([\d,]+)\)',f); base=re.search(r'\(\s*([\d]+)\s*×\s*\(ŽBpl_RKS',f)
    if not(es and ez and base): print('formulė?',g,f[:120]); continue
    S=bars(d[i]); C=curves(d[i]) or (curves(d[i+1]) if i+1<len(d) else [])
    A={'v':10,'k':10,'p':10,'s':6,'u':1}[g]
    skf=at(C[0],A) if C else 1.0
    models[g]={'skl':S,'skf':round(skf,3),'es':num(es.group(1)),'ez':num(ez.group(1)),'base':int(base.group(1)),'A':A}
    print(g,len(S),'skf',round(skf,3),'base',base.group(1))
pre=Counter(z.split('.')[0] for m in models.values() for z in m['skl']).most_common(1)[0][0]
zones=sorted({z for m in models.values() for z in m['skl']},key=lambda z:[int(x) for x in z.split('.')[1:]])
print('prefix',pre,'zones',len(zones))
# --- žemėlapis (pirmas didelis paveikslas)
mp=next(i for i,p in enumerate(d) if i>max(vrv) for x in p.get_images(full=True) if x[2]>1000 and x[3]>1000)
x=d[mp].get_images(full=True)[0]; pix=pymupdf.Pixmap(d,x[0]); mpng=f'{tag}_map.png'; pix.save(mpng)
im=cv2.imread(mpng); H,W=im.shape[:2]
def ocr_img(im):
    L=[]
    os.makedirs('crops',exist_ok=True)
    for TH,KX,SC in [(90,9,4),(110,9,4),(70,9,4),(90,9,3),(90,7,5)]:
        blk=((im.max(axis=2)<TH)).astype(np.uint8)*255
        grp=cv2.dilate(blk,cv2.getStructuringElement(cv2.MORPH_RECT,(KX,3)))
        n,lab,st,cen=cv2.connectedComponentsWithStats(grp)
        for i in range(1,n):
            x0,y0,ww,hh,a=st[i]
            if not(18<ww<95 and 8<hh<30): continue
            crop=255-blk[max(0,y0-3):y0+hh+3,max(0,x0-3):x0+ww+3]
            crop=cv2.copyMakeBorder(cv2.resize(crop,None,fx=SC,fy=SC,interpolation=cv2.INTER_CUBIC),20,20,20,20,cv2.BORDER_CONSTANT,value=255)
            cv2.imwrite(f'crops/{tag}.png',crop)
            t=subprocess.run(['tesseract',f'crops/{tag}.png','-','--psm','7','-c','tessedit_char_whitelist=0123456789.'],capture_output=True,text=True).stdout.strip()
            if t in zones: L.append([t,x0+ww/2,y0+hh/2])
    cl=[]
    for t,x_,y_ in L:
        for c in cl:
            if abs(c['x']-x_)<10 and abs(c['y']-y_)<8: c['v'].append(t); break
        else: cl.append({'x':x_,'y':y_,'v':[t]})
    labels=[[Counter(c['v']).most_common(1)[0][0],c['x'],c['y']] for c in cl]
    return labels
labels=ocr_img(im)
print('ocr labels',len(labels),'unique',len({l[0] for l in labels}))
# raudonos ribos bbox
B,G,R=[im[...,k].astype(int) for k in range(3)]
red=(R>170)&(G<90)&(B<90)
red[:int(H*.10),:]=False; red[int(H*.84):,:int(W*.20)]=False; red[int(H*.82):,int(W*.76):]=False
# intarpų (rėmelių) paieška: ilgos tamsios horizontalios ir vertikalios linijos
dk=(im.max(axis=2)<120).astype(np.uint8)
hl=cv2.morphologyEx(dk,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_RECT,(160,1)))
vl=cv2.morphologyEx(dk,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_RECT,(1,120)))
n_,lab_,st_,_=cv2.connectedComponentsWithStats(cv2.dilate(hl|vl,np.ones((5,5),np.uint8)))
insets=[]
for k in range(1,n_):
    x0,y0,ww,hh,a=st_[k]
    if ww>150 and hh>110 and ww<W*.9 and hh<H*.9: insets.append((int(x0),int(y0),int(x0+ww),int(y0+hh)))
print('insets',insets)
for (x0,y0,x1,y1) in insets: red[max(0,y0-3):y1+3,max(0,x0-3):x1+3]=False
ys,xs=np.nonzero(red); px=(xs.min(),xs.max(),ys.min(),ys.max())
T=Transformer.from_crs(4326,3346,always_xy=True)
SV=json.load(open('/home/claude/lt-zemelapis/data/savivaldybes.json'))
V=[f for f in SV['features'] if f['properties']['name'].startswith(sav)][0]
vg=stf(T.transform,shape(V['geometry'])); b=vg.bounds
Z=json.load(open('zonos.geojson'))
vw=shape(V['geometry'])
PM=json.load(open('poly_muni.json')); idx=[int(i) for i,n in PM.items() if n==V['properties']['name']]
P={i:stf(T.transform,shape(Z['features'][i]['geometry'])) for i in idx}
print('national polys',len(P))
from shapely.ops import unary_union
from shapely import make_valid
b=unary_union([make_valid(g) for g in P.values()]).bounds
sx=(b[2]-b[0])/(px[1]-px[0]); sy=(b[3]-b[1])/(px[3]-px[2]); print('m/px',round(sx,2),round(sy,2))

s=max(sx,sy)
def place(ax,ay):
    # ax/ay: 0 – lygiuoti pagal min kraštą, 1 – pagal max kraštą
    ox=b[0]-px[0]*s if ax==0 else b[2]-px[1]*s
    oy=b[3]+px[2]*s if ay==0 else b[1]+px[3]*s
    pl=defaultdict(list)
    for t,x_,y_ in labels:
        if any(a<=x_<=c and b_<=y_<=e for a,b_,c,e in insets): continue
        X=ox+x_*s; Y=oy-y_*s
        hit=[i for i,g in P.items() if g.contains(Point(X,Y))]
        if hit: pl[hit[0]].append(t)
    return pl
best=None
for ax in (0,1):
    for ay in (0,1):
        pl_=place(ax,ay); sc=len({Counter(v).most_common(1)[0][0] for v in pl_.values()})
        if best is None or sc>best[0]: best=(sc,pl_,ax,ay)
pl=best[1]; print('align',best[2],best[3],'score',best[0])
asg={i:Counter(v).most_common(1)[0][0] for i,v in pl.items()}
byz=defaultdict(list)
for i,z in asg.items(): byz[z].append(i)
# pasikartojantys – palikti tą, kuriame daugiau balsų
for z,v in byz.items():
    if len(v)>1:
        keep=max(v,key=lambda i:pl[i].count(z))
        for i in v:
            if i!=keep: del asg[i]

# --- antras etapas: intarpai ir kiti žemėlapio puslapiai, georeferuoti pagal jau žinomas zonas
import numpy.linalg as LA
def refine(lbls):
    global asg
    zc={z:i for i,z in asg.items()}
    known=[(x_,y_,P[zc[t]].representative_point()) for t,x_,y_ in lbls if t in zc]
    if len(known)<3: return 0
    A=[];B_=[]
    for x_,y_,p in known: A.append([x_,1,0]); B_.append(p.x); A.append([-y_,0,1]); B_.append(p.y)
    # izotropinis mastelis: X=s*x+ox, Y=-s*y+oy
    sol=LA.lstsq(np.array(A,float),np.array(B_,float),rcond=None)[0]; s_,ox,oy=sol
    if s_<=0: return 0
    # patikslinti: kiek žinomų etikečių patenka į savo poligoną
    def score(s_,ox,oy): return sum(1 for t,x_,y_ in lbls if t in zc and P[zc[t]].contains(Point(ox+s_*x_,oy-s_*y_)))
    bestv=(score(s_,ox,oy),s_,ox,oy)
    for k in range(400):
        ds=1+np.random.normal(0,0.03); dx,dy=np.random.normal(0,s_*15,2)
        c=(bestv[1]*ds,bestv[2]+dx,bestv[3]+dy); v=score(*c)
        if v>bestv[0]: bestv=(v,)+c
    _,s_,ox,oy=bestv
    n=0; unset=[i for i in P if i not in asg]
    for t,x_,y_ in lbls:
        if t in zc: continue
        pt=Point(ox+s_*x_,oy-s_*y_)
        hit=[i for i in unset if P[i].contains(pt)]
        if hit and t not in asg.values(): asg[hit[0]]=t; unset.remove(hit[0]); n+=1
    return n
np.random.seed(1)
if [i for i in P if i not in asg]:
    for (x0,y0,x1,y1) in insets:
        sub=[l for l in labels if x0<=l[1]<=x1 and y0<=l[2]<=y1]
        print('inset refine +',refine(sub))
    for j in range(mp+1,min(mp+6,len(d))):
        imgs=[x for x in d[j].get_images(full=True) if x[2]>1000 and x[3]>1000]
        if not imgs: continue
        pix=pymupdf.Pixmap(d,imgs[0][0]); pix.save(f'{tag}_tmp.png'); im2=cv2.imread(f'{tag}_tmp.png')
        print('page',j+1,'refine +',refine(ocr_img(im2)))
        if not [i for i in P if i not in asg]: break

un=[i for i in P if i not in asg]; miss=[z for z in zones if z not in asg.values()]
# likusiems – pagal nacionalinių klasių rinkinį (u,v,k,s,p), jei vienareikšmiška
cls={i:tuple(Z['features'][i]['properties'][g] for g in ('ukis','gyv','kom','sod','pram')) for i in P}
zc={}
for i,z in asg.items(): zc.setdefault(z,cls[i])
for i in list(un):
    cand=[z for z in zones if zc.get(z)==cls[i]]
    if len(set(cand))==1: asg[i]=cand[0]; un.remove(i)
miss=[z for z in zones if z not in asg.values()]
# keli likę (≤3) – poruoti pagal gyvenamosios žemės klasę ir zonos koeficientą
if 1<len(un)==len(miss)<=3 and 'v' in models:
    ua=sorted(un,key=lambda i:Z['features'][i]['properties']['gyv']); mz=sorted(miss,key=lambda z:models['v']['skl'].get(z,0))
    for i,z in zip(ua,mz): asg[i]=z
    print('paired by value',list(zip(ua,mz))); un=[]; miss=[]
# vienintelis likęs – priskirti
if len(un)==1 and len(miss)==1: asg[un[0]]=miss[0]; un=[]; miss=[]
print('assigned',len(asg),'/',len(P),'unassigned',un,'missing',miss)
asg={int(k):v for k,v in asg.items()}; un=[int(i) for i in un]; px=[int(v) for v in px]
json.dump({'tag':tag,'models':models,'asg':asg,'un':un,'miss':miss,'px':px,'b':b},open(f'{tag}_res.json','w'))
