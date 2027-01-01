# Didžiųjų giminių valdos – apytiksliai, pagal tarpukario valsčių ribas (data/istorija/tarpukaris.json, k='v')
import json, gzip, shapely
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
T = json.load(open('../../data/istorija/tarpukaris.json'))
V = {}
for f in T['features']:
    if f['properties'].get('k') == 'v': V.setdefault(f['properties']['n'], []).append(shape(f['geometry']))
G = {'rad': ['Radvilos', '#7b2d8b'], 'tis': ['Tiškevičiai', '#1f6fb2'], 'zub': ['Zubovai', '#c0392b'], 'ogi': ['Oginskiai', '#d4a017'], 'cho': ['Chodkevičiai', '#2e8b57'],
     'val': ['Valstybės (karaliaus) valda', '#6d6d6d'], 'rop': ['Ropai (von der Ropp)', '#8e5a2b'], 'kar': ['Karpiai', '#16a085'], 'tyz': ['Tyzenhauzai, Pšezdzieckiai', '#d35400'],
     'gor': ['Gorskiai', '#5d6d7e'], 'pac': ['Pacai', '#a93226'], 'kom': ['Komarai', '#e84393'], 'vas': ['Vasilčikovai', '#00838f'], 'bur': ['Burbos', '#7cb342']}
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
print('nėra:', miss)
s = json.dumps({'type': 'FeatureCollection', 'features': out}, ensure_ascii=False, separators=(',', ':'))
open('../../data/tem/gimines.gz.json', 'wb').write(gzip.compress(s.encode(), 9)); print(len(out), len(s))
json.dump(G, open('gimines-spalvos.json', 'w'), ensure_ascii=False)
