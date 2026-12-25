import pymupdf,json,re,warnings; warnings.filterwarnings('ignore')
d=pymupdf.open('/mnt/user-data/uploads/bf8ea06c-Vilniaus_m_sav_2025.pdf')
def num(s): return float(s.replace(',','.'))
def bars(p):
    W=p.get_text('words')
    labs=[w for w in W if re.fullmatch(r'57\.\d+',w[4])]
    ly=min(w[1] for w in labs)
    R=[x['rect'] for x in p.get_drawings() if x.get('fill') and 1<x['rect'].width<15 and x['rect'].height>0.3 and ly-250<x['rect'].y1<ly+2]
    top=min(r.y0 for r in R)
    ax=[(num(w[4]),(w[1]+w[3])/2) for w in W if w[0]<95 and re.fullmatch(r'\d+,\d+',w[4]) and top-25<(w[1]+w[3])/2<ly]
    ax.sort(); (v0,y0),(v1,y1)=ax[0],ax[-1]
    import statistics; yb=statistics.median(r.y1 for r in R); y1=yb-(y0-y1); y0=yb
    return {w[4]:round(v0+(y0-min(R,key=lambda r:abs((r.x0+r.x1)/2-(w[0]+w[2])/2)).y0)/(y0-y1)*(v1-v0),3) for w in labs}
def curve(p, at):
    W=p.get_text('words')
    C=[x for x in p.get_drawings() if len(x['items'])>8 and not x.get('fill')]
    c=C[0]; pts=[(i[1].x,i[1].y) for i in c['items'] if i[0]=='l']+[(c['items'][-1][2].x,c['items'][-1][2].y)]
    cy0=min(y for _,y in pts)-120; cy1=max(y for _,y in pts)+200
    yt=[(num(w[4]),(w[1]+w[3])/2) for w in W if w[0]<100 and re.fullmatch(r'\d+,\d',w[4]) and cy0<w[1]<cy1]
    cand=[w for w in W if re.fullmatch(r'\d+(,\d+)?',w[4]) and w[1]>max(y for _,y in pts)+5 and w[0]>95]
    y0=min(round(w[1]) for w in cand); xt=[(num(w[4]),(w[0]+w[2])/2) for w in cand if abs(w[1]-y0)<3]
    yt.sort(); xt.sort()
    fy=lambda y: yt[0][0]+(yt[0][1]-y)/(yt[0][1]-yt[-1][1])*(yt[-1][0]-yt[0][0])
    fx=lambda x: xt[0][0]+(x-xt[0][1])/(xt[-1][1]-xt[0][1])*(xt[-1][0]-xt[0][0])
    P=sorted((fx(x),fy(y)) for x,y in pts)
    for (a,b),(c2,d2) in zip(P,P[1:]):
        if a<=at<=c2: return round(b+(d2-b)*(at-a)/(c2-a),3),P[0],P[-1]
    return round(P[0][1] if at<P[0][0] else P[-1][1],3),P[0],P[-1]
M={'v':(96,97,0.988,1.033,5768,10),'k':(98,98,0.998,1.022,12650,10),'s':(99,99,0.954,1.009,6297,6),'p':(100,100,1.016,1.022,1804,10),'u':(101,102,1.022,0.995,50800,1)}
out={}
for g,(bp,cp,es,ez,base,A) in M.items():
    S=bars(d[bp]); f,a,b=curve(d[cp],A)
    print(g,len(S),'SKF(',A,')=',f,a,b, list(S.items())[:3])
    out[g]={'skl':S,'skf':f,'es':es,'ez':ez,'base':base,'A':A}
json.dump(out,open('vm_models.json','w'))
