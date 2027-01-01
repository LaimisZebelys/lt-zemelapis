# GeoJSON → data/tem/etnozonos.gz.json (k – pozonės kodas, z – zona, n – pavadinimas) ir etnozonos-a.gz.json (aukštaitėjimo arealai)
import pickle, json, gzip
from shapely.geometry import mapping
import shapely
K,cov,hz=pickle.load(open('/tmp/ez_fin.pkl','rb'))
Z={'I':'Mažoji Lietuva','II':'Žemaitija','III':'Aukštaitija','IV':'Dzūkija','V':'Suvalkija'}
N={'Ia':'Kuršių nerijos kopininkų gyvenvietės, žmonių apželdintos didžiosios kopos','Ib':'Nemuno deltos pievininkų įsisavintos užliejamosios pievos, pelkininkų sausintos didžiosios aukštapelkės',
'Ic':'Laukininkų intensyvios žemdirbystės kraštovaizdis','Id':'Paribių sukultūrintos girios su miškininkų sodybomis ir gyvenvietėmis','IIa':'Pakuršės kaimų kraštovaizdis',
'IIb':'Kalvotosios Žemaitijos viensėdžių kraštovaizdis','IIc':'Paprūsės reguliariųjų kaimų kraštovaizdis','IId':'Senosios Žemaitijos žemdirbių suformuotas kraštovaizdis',
'IIIa':'Palatvės (pietinės Žiemgalos) intensyvios žemdirbystės kraštovaizdis','IIIb':'Vidurio lygumų kraštovaizdis – didieji dirbami plotai, gatviniai ir vienkieminiai kiemai',
'IIIc':'Šiaurryčių Aukštaitijos kraštovaizdis','IIId':'Kalvotosios Aukštaitijos nedidelių kaimų ir viensėdžių kraštovaizdis','IVa':'Vilnijos dzūkų gatvinių kaimų ir viensėdžių kraštovaizdis',
'IVb':'Šiaurrytinės Vilnijos mažesnių kaimų ir viensėdžių kraštovaizdis','IVc':'Miškinių dzūkų tarpmiškių gyvenviečių ir girių kraštovaizdis','IVd':'Žemdirbių dzūkų kaimų kraštovaizdis',
'IVe':'Užnemunės dzūkų vienkiemių kraštovaizdis','Va':'Paprūsės zanavykų vienkiemių kraštovaizdis','Vb':'Lygumų kapsų intensyvios žemdirbystės plotai','Vc':'Kalvynų vienkiemių kraštovaizdis'}
def rnd(g): return shapely.set_precision(g,1e-5)
fs=[{'type':'Feature','properties':{'k':k,'z':Z[k.rstrip('abcde')],'n':N[k]},'geometry':mapping(rnd(c))} for k,c in zip(K,cov)]
json.dump(N,open('names.json','w'),ensure_ascii=False)
for fn,fc in [('etnozonos',fs),('etnozonos-a',[{'type':'Feature','properties':{'k':'a','n':'Etnokultūrinių zonų aukštaitėjimo arealai'},'geometry':mapping(rnd(hz))}])]:
    s=json.dumps({'type':'FeatureCollection','features':fc},ensure_ascii=False,separators=(',',':'))
    open(f'../../data/tem/{fn}.gz.json','wb').write(gzip.compress(s.encode(),9)); print(fn,len(s))
