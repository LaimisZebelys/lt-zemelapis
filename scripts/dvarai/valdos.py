# Didžiųjų giminių valdos – apytiksliai, pagal tarpukario valsčių ribas (data/istorija/tarpukaris.json, k='v')
import json, gzip, shapely
import numpy as np
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
T = json.load(open('../../data/istorija/tarpukaris.json'))
V = {}
for f in T['features']:
    if f['properties'].get('k') == 'v': V.setdefault(f['properties']['n'], []).append(shape(f['geometry']))
G = {'rad': ['Radvilos', '#8e24aa'], 'tis': ['Tiškevičiai', '#1565c0'], 'zub': ['Zubovai', '#e53935'], 'ogi': ['Oginskiai', '#fb8c00'], 'cho': ['Chodkevičiai', '#2e7d32'],
     'val': ['Valstybės (karaliaus) valda', '#ffffff'], 'rop': ['Ropai (von der Ropp)', '#8d6e63'], 'kar': ['Karpiai', '#00acc1'], 'tyz': ['Tyzenhauzai, Pšezdzieckiai', '#d81b60'],
     'gor': ['Gorskiai', '#546e7a'], 'pac': ['Pacai', '#00695c'], 'kom': ['Komarai', '#f06292'], 'vas': ['Vasilčikovai', '#0288d1'], 'bur': ['Burbos', '#512da8'], 'sap': ['Sapiegos', '#283593'], 'olk': ['Olelkaičiai', '#bf360c'], 'ilj': ['Iljiničiai', '#827717']}
D = [
 ('rad', 'Biržų kunigaikštystė', '1547–1811', ['Biržų', 'Papilio', 'Nemunėlio-Radviliškio', 'Pabiržės'], 'Biržai',
  'Radvilų Biržų–Dubingių šakos privati valda (majoratas), 1547 m. gavusi kunigaikštystės statusą. 1811 m. Dominykas Radvila ją pardavė grafui Mykolui Tiškevičiui – valda tapo Tiškevičių ordinacija.'),
 ('rad', 'Kėdainių valda', 'XVII a.', ['Kedainių'], 'Kėdainiai',
  'Radvilų Biržų–Dubingių šakos valda ir evangelikų reformatų centras; XVII a. Radvilos Kėdainius pavertė vienu svarbiausių savo miestų.'),
 ('tis', 'Biržų ordinacija', '1811–1940', ['Biržų', 'Papilio', 'Nemunėlio-Radviliškio', 'Pabiržės'], 'Astravas',
  'Iš Radvilų 1811 m. nupirkta Biržų valda (pardavimas teisiškai patvirtintas tik 1844 m.). Tiškevičiai rezidavo Astravo dvare prie Širvėnos ežero.'),
 ('tis', 'Raudondvario valda', '1819–XX a. pr.', ['Raudondvario'], 'Raudondvaris',
  'Mykolas Tiškevičius Raudondvarį įsigijo 1819 m.; dvare šeimininkavo keturios Tiškevičių kartos, garsėjo jų biblioteka.'),
 ('tis', 'Palangos ir Kretingos valdos', 'XIX a.–1940', ['Palangos', 'Kretingos'], 'Palanga',
  'Palangą Tiškevičiai įsigijo XIX a. pradžioje, Feliksas Tiškevičius pavertė ją kurortu ir pastatė dabartinius rūmus; Kretingos dvarą Tiškevičiai valdė nuo 1875 m.'),
 ('tis', 'Lentvario ir Trakų Vokės valdos', '1850–1939', ['Trakų'], 'Lentvaris',
  'Lentvario apylinkės ir dvaras 1850–1939 m. priklausė grafams Tiškevičiams; jiems priklausė ir Trakų Vokė bei Užutrakis.'),
 ('val', 'Šiaulių ekonomija', 'XVI a. pab.–1795', ['Šiaulių', 'Meškuičių', 'Kuršėnų', 'Gruzdžių', 'Radviliškio', 'Šiaulėnų', 'Joniškio', 'Žagarės'], 'Šiauliai',
  'Didžiausia LDK valstybinė žemės valda (valdovo stalo valda). XVIII a. ją tvarkė Antanas Tyzenhauzas; 1769 m. įvyko ekonomijos valstiečių sukilimas. 1783 m. ekonomiją sudarė Gruzdžių, Joniškio ir Žagarės gubernijos. Ribos apytikslės.'),
 ('zub', 'Šiaulių valdos', '1795–1940', ['Šiaulių', 'Meškuičių', 'Kuršėnų', 'Gruzdžių', 'Radviliškio', 'Šiaulėnų', 'Joniškio', 'Žagarės'], 'Šiauliai',
  'Jekaterina II Šiaulių ekonomiją padovanojo savo favoritui Platonui Zubovui kaip privačią valdą. Jo valdas paveldėjęs brolis Dmitrijus pradėjo lietuviškąją Zubovų šaką; Zubovai valdė Šiaulius, Bubius, Ginkūnus; nuo 1814 m. Platonas Zubovas gyveno Joniškio dvare.'),
 ('zub', 'Plungės valda', '1806–1873', ['Plungės'], 'Plungė', 'Platonas Zubovas Plungę su visomis valdomis nupirko 1806 m.; 1873 m. Zubovai ją pardavė kunigaikščiui Mykolui Oginskiui.'),
 ('ogi', 'Plungės valda', '1873–1940', ['Plungės'], 'Plungė', 'Mykolas Oginskis Plungę nupirko 1873 m., pastatė dabartinius rūmus ir įsteigė muzikos mokyklą, kurioje mokėsi M. K. Čiurlionis.'),
 ('ogi', 'Rietavo valda', '1812–1940', ['Rietavo'], 'Rietavas', 'Rietavą 1812 m. įsigijo Mykolas Kleopas Oginskis; jo sūnus Irenėjus čia perkėlė giminės rezidenciją. Oginskiai Rietave anksti panaikino baudžiavą, įvedė elektrą, steigė mokyklas.'),
 ('cho', 'Kretingos valda', 'XVII a.', ['Kretingos'], 'Kretinga', 'Jonas Karolis Chodkevičius 1609 m. įkūrė Kretingos miestą ir pranciškonų vienuolyną; vėliau valda perėjo kitoms giminėms, nuo 1875 m. – Tiškevičiams.'),
 ('rop', 'Pakruojo valda', '1786–1940', ['Pakruojo'], 'Pakruojis', 'Pakruojo dvaras 1786 m. kaip kraitis atiteko Vilhelmui fon der Ropui; Ropai jį valdė iki 1940 m. nacionalizacijos.'),
 ('kar', 'Joniškėlio valda', '1723–1940', ['Joniškėlio', 'Linkuvos', 'Klovainių'], 'Joniškėlis', 'Karpiai Joniškėlį įsigijo 1723 m.; XVIII a. jis tapo giminės centru. Karpiams priklausė ir Linkuvos, Klovainių, Naujamiesčio bei kiti dvarai.'),
 ('tyz', 'Rokiškio grafystė', 'XVIII–XX a.', ['Rokiškio'], 'Rokiškis', 'Rokiškio dvarą XVIII a. valdė Tyzenhauzai, XIX a. jis paveldėjimu perėjo Pšezdzieckiams; išliko XIX a. rūmai ir didelis dvaro ansamblis.'),
 ('gor', 'Kelmės valda', 'XVII–XX a.', ['Kelmės'], 'Kelmė', 'Kelmės dvarą kelis šimtmečius valdė Gorskių giminė; dvaro sodyboje dabar Kelmės krašto muziejus.'),
 ('pac', 'Jiezno ir Pažaislio valdos', 'XVII a.', ['Jėzno', 'Pažaislio'], 'Jieznas', 'Jieznas XVII a. priklausė Pacams, kurie pastatė Jiezno bažnyčią; Kristupas Pacas įkūrė ir Pažaislio kamaldulių vienuolyną prie Kauno.'),
 ('val', 'Alytaus ekonomija', '1588–1795', ['Alytaus', 'Kriokalaukio', 'Alovės'], 'Alytus',
  'LDK valstybinė (karaliaus) žemės valda abipus Nemuno nuo Alovės iki Pajevonio ir Prūsijos sienos; pajamos skirtos valdovui išlaikyti. XVIII a. pabaigoje turėjo Alytaus, Bartninkų ir Ščebros gubernijas. Ribos apytikslės.'),
 ('ogi', 'Kruonio valda', '1570–1812', ['Kruonio'], 'Kruonis', 'Kruonis 1570 m. atiteko Oginskiams; 1583 m. Bogdanas Oginskis nustatė dvaro ribas. 1812 m. karo metu dvaro rūmai buvo stipriai apgriauti ir nebeatstatyti.'),
 ('tis', 'Balbieriškio valda', 'XVIII a. pab.–1831', ['Balbieriškio'], 'Balbieriškis', 'Balbieriškį valdė Stanislovas Antanas Tiškevičius, vėliau jo sūnus generolas Tadas – viena didžiausių valdų apylinkėse (Balbieriškis ir 29 kaimai). Po 1831 m. sukilimo Rusijos valdžia ją konfiskavo.'),
 ('tis', 'Seredžiaus valda', 'XVIII–XIX a.', ['Seredžiaus'], 'Seredžius', 'Seredžiaus apylinkės priklausė Tiškevičiams, kol XIX a. pirmoje pusėje jas įsigijo Burbos.'),
 ('bur', 'Seredžiaus (Belvederio) valda', '1835–1940', ['Seredžiaus'], 'Belvederis', 'Seredžiaus apylinkės iš Tiškevičių perėjo Burboms; jie pastatė romantinius Belvederio rūmus su bokštu virš Nemuno slėnio. XX a. pradžioje dvarą valdė Burbaitės-Puzinienės palikuonys.'),
 ('kom', 'Baisogalos valda', '1830–1940', ['Baisogalos'], 'Baisogala', 'Juozapas Komaras apie 1830 m. nupirko Baisogalos dvarą; Komarai valdė jį iki 1940 m., kai sovietai dvarus nacionalizavo. Paskutinis savininkas – Vladislovas Komaras.'),
 ('kom', 'Panemunio valda', 'XIX a.–1940', ['Panemunio'], 'Panemunis', 'Komarai XIX a. perėmė Panemunio, Onuškio, Palėvenės ir Raguvėlės dvarus; jie – Onuškio, Čedasų ir Panemunio bažnyčių fundatoriai.'),
 ('zub', 'Jurbarko ekonomija', '1795–1845', ['Jurbarko'], 'Jurbarkas', 'Po III padalijimo Jekaterina II Jurbarko dvarą padovanojo Platonui Zubovui; jis kūrė naujus Jurbarko ekonomijos raktus ir palivarkus. 1845 m. dvaras atiteko Vasilčikovams.'),
 ('vas', 'Jurbarko valda', '1845–1915', ['Jurbarko'], 'Jurbarkas', '1845 m. caras Nikolajus I Jurbarko dvarą atidavė Valstybės tarybos pirmininkui I. Vasilčikovui; vėliau jį valdė Ilarionas ir Sergejus Vasilčikovai, perstatė rūmus. Rūmai sunyko per Pirmąjį pasaulinį karą (apie 1915 m.).'),
]
# laikotarpiai metais (istoriniam režimui); šimtmečiai – apytiksliai
YR = {'1547–1811': (1547, 1811), 'XVII a.': (1600, 1700), '1811–1940': (1811, 1940), '1819–XX a. pr.': (1819, 1920), 'XIX a.–1940': (1800, 1940), '1850–1939': (1850, 1939),
      'XVI a. pab.–1795': (1589, 1795), '1795–1940': (1795, 1940), '1806–1873': (1806, 1873), '1873–1940': (1873, 1940), '1812–1940': (1812, 1940), '1786–1940': (1786, 1940),
      '1723–1940': (1723, 1940), 'XVIII–XX a.': (1700, 1940), 'XVII–XX a.': (1600, 1940),
      '1588–1795': (1588, 1795), '1570–1812': (1570, 1812), 'XVIII a. pab.–1831': (1780, 1831), 'XVIII–XIX a.': (1700, 1835), '1835–1940': (1835, 1940), '1830–1940': (1830, 1940), 'XIX a.–1940 ': (1830, 1940), '1795–1845': (1795, 1845), '1845–1915': (1845, 1915)}
out = []
miss = set()
for g, n, y, vs, c, d in D:
    geoms = [x for v in vs for x in (V.get(v, []) if v not in ('Joniškio', 'Jonavos') else [max(V[v], key=lambda g: g.centroid.y)])]
    miss |= {v for v in vs if v not in V}
    geom = shapely.make_valid(unary_union(geoms)).simplify(0.003)
    out.append({'type': 'Feature', 'properties': {'k': g, 'g': G[g][0], 'n': n, 'y': y, 'c': c, 'd': d, 'v': ', '.join(v + ' v.' for v in vs), 'y0': YR[y][0], 'y1': YR[y][1]}, 'geometry': mapping(shapely.set_precision(geom, 1e-5))})

# Valdos už dabartinės Lietuvos ribų (LDK teritorijoje): valsčių duomenų nėra – rodomas apskritimas aplink centrą (spindulys km)
LDK = [
 ('rad', 'Nesvyžiaus ordinacija', '1586–1939', (26.6914, 53.2228), 30, 'Nesvyžius', 'Nedaloma Radvilų valda (ordinacija), įsteigta 1586 m.; ją valdė 17 ordinatų iki 1939 m. Pilis – svarbiausia katalikiškos Radvilų šakos rezidencija, dabar UNESCO paveldas. 1813 m. valda buvo konfiskuota, vėliau grąžinta.'),
 ('rad', 'Klecko ordinacija', '1586–XIX a.', (26.6370, 53.0656), 22, 'Kleckas', 'Viena iš trijų 1586 m. Mikalojaus Radvilos Juodojo sūnų įsteigtų Radvilų ordinacijų.'),
 ('ilj', 'Myriaus valda', '1486–1568', (26.4731, 53.4513), 18, 'Myrius', 'Nuo 1486 m. Myrių valdė Jurijus Iljiničius; jo laikais statyta Myriaus pilis. Iljiničių giminei išmirus, valda atiteko Radviloms.'),
 ('rad', 'Myriaus ordinacija', '1568–1828', (26.4731, 53.4513), 18, 'Myrius', 'Radvilų valda su Myriaus pilimi, vėliau paversta ordinacija; 1813 m. konfiskuota, vėliau per paveldėjimą perėjo kitoms giminėms.'),
 ('olk', 'Slucko kunigaikštystė', 'XIV a. pab.–1612', (27.5597, 53.0274), 35, 'Sluckas', 'Gediminaičių Olelkaičių kunigaikščių valda; paskutinei giminės atstovei Sofijai Olelkaitei ištekėjus už Jonušo Radvilos, Sluckas atiteko Radvilams.'),
 ('rad', 'Slucko valda', '1612–1795', (27.5597, 53.0274), 35, 'Sluckas', 'Po Sofijos Olelkaitės vedybų su Jonušu Radvila Sluckas tapo viena žymiausių Radvilų rezidencijų.'),
 ('rad', 'Dubingių valda', 'XVI–XVII a.', (25.4500, 55.0580), 10, 'Dubingiai', 'Radvilų Biržų–Dubingių šakos rezidencija su pilimi ant Asvejos ežero kranto; šakai išmirus (1695 m.) valda perėjo kitiems.'),
 ('rad', 'Koidanavos valda', 'XVII–XVIII a.', (27.1333, 53.6833), 15, 'Koidanava (Dziaržynskas)', 'Viena žymiausių Radvilų rezidencijų.'),
 ('sap', 'Ružanų valda', '1598–1831', (24.8860, 52.8660), 20, 'Ružanai', '1598 m. Leonas Sapiega nupirko Ružanus ir įkūrė giminės rezidenciją; 1784–1786 m. pilis perstatyta į prabangius baroko rūmus. Pabaigos data apytikslė.'),
 ('sap', 'Slanimo seniūnija', 'XVII a.', (25.3192, 53.0933), 20, 'Slanimas', 'Leono Sapiegos svarbiausia rezidencija – Slanimas (valdė Slanimo seniūniją).'),
 ('sap', 'Alšėnų valda', 'XVII a.', (26.0100, 54.2590), 12, 'Alšėnai', 'Sapiegos apie 1610 m. pastatė Alšėnų pilį; XVIII a. pradžioje ją nuniokojo švedai.'),
 ('ogi', 'Slanimo rezidencija', '1761–1795', (25.3192, 53.0933), 20, 'Slanimas', 'Mykolas Kazimieras Oginskis Slanime įkūrė savo rezidenciją su teatru; jo lėšomis kastas Oginskio kanalas.'),
 ('ogi', 'Zalesės valda', '1802–1833', (26.5275, 54.4786), 12, 'Zalesė', 'Kompozitoriaus Mykolo Kleopo Oginskio dvaras prie Smurgainių, kur gimė polonezas „Atsisveikinimas su Tėvyne“. Po jo mirties sūnus Irenėjus rezidenciją perkėlė į Rietavą.'),
 ('tis', 'Lahoisko valda', 'XVII a.–1939', (27.8531, 54.2061), 18, 'Lahoiskas', 'Viena pagrindinių Tiškevičių valdų dabartinėje Baltarusijoje.'),
 ('cho', 'Liachavičių valda', '1572–1640', (26.2656, 53.0386), 15, 'Liachavičiai', 'Liachavičių dvaras 1572 m. perėjo Chodkevičiams. Pabaigos data apytikslė.'),
 ('val', 'Gardino ekonomija', '1589–1795', (23.8299, 53.6779), 22, 'Gardinas', 'LDK valstybinė žemės valda abipus Nemuno; buvo LDK ekonomijų centras, labiausiai supramoninta – A. Tyzenhauzas čia steigė manufaktūras ir mokyklas. Panaikinta po III padalijimo.'),
 ('val', 'Brastos–Kobrino ekonomija', '1589–1795', (24.0500, 52.1500), 20, 'Brasta, Kobrinas', 'LDK valstybinė žemės valda; 1589 m. sudarytos Brastos ir Kobrino ekonomijos XVIII a. pradžioje sujungtos. Ją nuomojo Chodkevičiai, Sapiegos, Pacai, Oginskiai.'),
 ('val', 'Mogiliavo ekonomija', '1589–1772', (30.3300, 53.9000), 20, 'Mogiliavas', 'Įkurta 1589 m. iš Mogiliavo seniūnijos žemių; pirmasis administratorius – L. Sapiega. 1772 m. prijungta prie Rusijos, Jekaterina II žemes išdalijo artimiesiems.'),
]
YR.update({'1586–1939': (1586, 1939), '1586–XIX a.': (1586, 1850), '1486–1568': (1486, 1568), '1568–1828': (1568, 1828), 'XIV a. pab.–1612': (1395, 1612), '1612–1795': (1612, 1795),
  'XVI–XVII a.': (1500, 1695), 'XVII–XVIII a.': (1600, 1795), '1598–1831': (1598, 1831), '1761–1795': (1761, 1795), '1802–1833': (1802, 1833), 'XVII a.–1939': (1600, 1939), '1572–1640': (1572, 1640),
  '1589–1795': (1589, 1795), '1589–1772': (1589, 1772)})
from shapely.geometry import Point
from pyproj import Transformer
only_pt = []
_t = Transformer.from_crs(4326, 3035, always_xy=True); _i = Transformer.from_crs(3035, 4326, always_xy=True)
for g, n, y, (lo, la), r, c, d in LDK:
    x, yy = _t.transform(lo, la); circ = Point(x, yy).buffer(r * 1000, quad_segs=12)
    geom = shapely.transform(circ, lambda a: np.stack(_i.transform(a[:, 0], a[:, 1]), 1))
    known = n in ('Gardino ekonomija', 'Brastos–Kobrino ekonomija')  # tik žinomo ploto valdos – apskritimu; kitos – tik herbas centre
    (out if known else only_pt).append({'type': 'Feature', 'properties': {'k': g, 'g': G[g][0], 'n': n, 'y': y, 'c': c, 'd': d, 'v': f'apskritimas ~{r} km spinduliu aplink centrą – tikslių ribų nėra' + ' (plotas atitinka žinomą valdos dydį)', 'y0': YR[y][0], 'y1': YR[y][1], 'ldk': 1}, 'geometry': mapping(shapely.set_precision(geom, 1e-4))})
# herbų taškai: kiekvienos valdos centras (ribotoms – vidinis taškas, apskritimams – centras)
for f in only_pt: f['properties']['v'] = 'tikslių ribų ir ploto nėra – rodomas tik valdos centras'
for f in list(out) + only_pt:
    g = shape(f['geometry']); p = g.representative_point() if not f['properties'].get('ldk') else g.centroid
    out.append({'type': 'Feature', 'properties': {**f['properties'], 'pt': 1}, 'geometry': {'type': 'Point', 'coordinates': [round(p.x, 4), round(p.y, 4)]}})
print('nėra:', miss)
s = json.dumps({'type': 'FeatureCollection', 'features': out}, ensure_ascii=False, separators=(',', ':'))
open('../../data/tem/gimines.gz.json', 'wb').write(gzip.compress(s.encode(), 9)); print(len(out), len(s))
json.dump(G, open('gimines-spalvos.json', 'w'), ensure_ascii=False)
