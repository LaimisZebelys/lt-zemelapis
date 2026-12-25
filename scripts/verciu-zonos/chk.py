import pymupdf,json,re,warnings; warnings.filterwarnings('ignore')
d=pymupdf.open('/mnt/user-data/uploads/bf8ea06c-Vilniaus_m_sav_2025.pdf')
def bars(pn):
    p=d[pn]; W=p.get_text('words')
    labs={w[4]:(w[0]+w[2])/2 for w in W if re.fullmatch(r'57\.\d+',w[4])}
    ax=[(float(w[4].replace(',','.')),(w[1]+w[3])/2) for w in W if w[0]<92 and re.fullmatch(r'\d+,\d',w[4])]
    ax.sort(); (v0,y0),(v1,y1)=ax[0],ax[-1]
    R=[x['rect'] for x in p.get_drawings() if x.get('fill') and 1<x['rect'].width<15 and x['rect'].height>0.3]
    out={z:round(v0+(y0-min(R,key=lambda r:abs((r.x0+r.x1)/2-xc)).y0)/(y0-y1)*(v1-v0),3) for z,xc in labs.items()}
    return out,ax
if __name__=='__main__':
    g,ax=bars(96); print(ax[0],ax[-1], {k:g[k] for k in list(g)[:8]})
    json.dump(g,open('skl_gyv.json','w'))
    a={int(k):v for k,v in json.load(open('asg2.json')).items()}; a[556]='57.1'
    Z=json.load(open('zonos.geojson')); leg=Z['legend']['gyv']; bad=0
    for i,z in sorted(a.items(),key=lambda t:int(t[1].split('.')[1])):
        val=5768*g[z]**1.033; cls=leg[Z['features'][i]['properties']['gyv']]
        lo,hi=[int(x) for x in cls.split(' - ')] if ' - ' in cls else (0,0)
        if not(lo*0.8<=val<=hi*1.2): bad+=1; print(z,i,round(val),cls)
    print('bad',bad)
