# Lietuvos žemėlapis – pirmasis variantas (v0.1)

Svetainė be serverio logikos: tik HTML, CSS ir JavaScript. Visos bibliotekos įdėtos į `vendor/`, todėl nieko diegti nereikia.

## Paleidimas

Reikia [Node.js](https://nodejs.org) (bet kuri nauja versija).

```
node scripts/serve.mjs
```

Atsidaryk http://localhost:8080. Failo tiesiog atidaryti dvigubu paspaudimu negalima, nes naršyklė neleis įkelti duomenų.

Įkelti į internetą: aplanką galima įdėti į GitHub Pages, Netlify ar Cloudflare Pages tokį, koks yra.

## Kas veikia

| Funkcija | Kaip |
|---|---|
| Pagrindai | ortofoto (Esri), žemėlapis (OpenStreetMap), topografinis (aukščiai spalvomis ir šešėliai iš aukščių duomenų), šviesus, tamsus |
| Reljefas | aukščiai spalvomis (gradientas, keičiamas: 6 paletės, aukščių intervalas, kontrastas, ryškumas), šešėliavimas, 3D reljefas |
| Ribos | valstybės siena (atskirai įjungiama), apskritys (10), savivaldybės (60), seniūnijos (544); užvedus pele rodomas pavadinimas, paspaudus – kortelė su herbu (Wikidata / Wikimedia Commons), meru ir jo partija (`data/valdzia.json`); koordinatės – skiltyje „Daugiau informacijos“ |
| Oficialios ribos | Registrų centro ribos, kasdien atnaujinamos (raudona punktyrinė linija) |
| Statistika | 10 kategorijų (gyventojai, gimstamumas, kaita ir migracija, ekonomika, darbas, sveikata, švietimas, saugumas, būstas, turizmas ir savivaldybės) – 58 pagrindiniai rodikliai su laikotarpio pasirinkimu; pokyčiams – dvipusė spalvų skalė; 5 didžiausių sąrašas. Spalvos – tolydus gradientas (didelių skirtumų rodikliams automatiškai logaritminė skalė), legendoje histograma, mažiausia ir didžiausia reikšmė; mygtukas „Spalvos“ atveria redaktorių (`src/color-scale.js`): 12 vienpusių ir 7 dvipusės paletės, sava paletė, tolydus / klasės (kvantiliai, lygūs intervalai, Jenks, savos ribos – tempiamos legendoje), tiesinė / šaknies / log skalė, kontrastas, išskirčių nukirpimas, rankinės ribos, dvipusės skalės centras, ryškumas, spalvų aklumo peržiūra, PNG eksportas; nustatymai įsimenami kiekvienam rodikliui |
| Visi rodikliai | mygtukas atveria skydelį kairėje apačioje: 1 219 VDA rodiklių su paieška, temomis, skaidiniais (lytis, amžius ir kt.) ir laikotarpiais |
| Rinkimai | atskiras meniu: visi VRK rinkimai nuo 2016 m. – Seimo (2016, 2020, 2024), savivaldybių tarybų ir merų (2019, 2023), Respublikos Prezidento (2019, 2024), Europos Parlamento (2019, 2024). Seimo rinkimuose renkamasi tarp partijų sąrašų ir vienmandačių (I ar II turo), savivaldoje – tarp tarybų sąrašų ir merų turų, prezidento – tarp turų. Lygiai: apylinkės (2024 m. ribose), apygardos (Seimo), savivaldybės; spalvos – laimėjusi partija / pirmaujantis kandidatas, partijos balsų dalis arba aktyvumas; kortelėje – visi kandidatai su balsais ir išrinktasis. Mygtukas „Partijų reitingai“ atveria naujausių apklausų lentelę (`data/rinkimai/apklausos.json`) |
| Tinklai | meniu „Tinklai“: elektros perdavimo linijos 35–330 kV (antžeminės ir požeminės, spalva pagal įtampą), elektros linijų atramos, dujotiekiai, naftotiekiai ir dyzelino vamzdynai, nuotekų valymo įrenginiai, sąvartynai, atliekų surinkimo aikštelės ir atliekų tvarkymo vietos. Atviri INSPIRE geoportalo duomenys (NŽT GRPK, AAA), paruošti `scripts/tinklai-duomenys.py` → `data/tinklai/` (~1,3 MB) ir piešiami patys (`src/networks.js`); paspaudus – įtampa, tiesimas, atkarpos ilgis. Vandentiekio, nuotekų, šilumos, ryšių ir 0,4–10 kV tinklų duomenys viešai neteikiami. Papildomai iš OpenStreetMap (`src/osm-networks.js`): pastotės ir elektrinės (vėjo, saulės), vidutinės ir žemos įtampos linijos bei kabeliai, vamzdynai pagal medžiagą (šiluma, vanduo, nuotekos, dujos), vandenvietės, vandens bokštai, siurblinės, nuotekų valyklos, ryšių bokštai – naršyklė pati užklausia Overpass API (overpass-api.de) matomai vietai nuo 11 mastelio, 0,2°×0,1° langeliais su talpykla (sessionStorage); © OpenStreetMap bendraautoriai (ODbL) |
| Žemė | meniu „Žemė“ su išskleidžiamomis kategorijomis: geologija (paviršiaus nuogulos – gruntai, prekvartero uolienos, geomorfologija, lūžiai), požeminis vanduo, naudingosios iškasenos (karjerų tankumas, durpžemiai), dirvožemiai ir erozija, žemės danga (CORINE, žemės ūkio naudmenos, kraštovaizdžio elementai). Lietuvos INSPIRE geoportalo WMS. Geoportalas nesiunčia CORS antraščių, todėl vaizdas rodomas kaip paveikslėlis per matomą plotą (perpiešiamas sustojus, tik be pakreipimo); geologijai – savi spalvų stiliai (SLD_BODY) ir sava legenda. Paspaudus – informacija lietuviškai iš iš anksto paruoštų duomenų (`data/zeme/`, `scripts/zeme-duomenys.py`; dideli sluoksniai suskaidyti 0,5°×0,25° kvadratais), dideliems sluoksniams – nuoroda į geoportalą. Vertimai – `src/geo-lt.js` Savi stiliai (SLD) visiems klasių sluoksniams; ribos tik priartinus (iki 1:60 000 ryškesnės, iki 1:300 000 blankios, toliau – be ribų). Legendos – atskirame langelyje dešinėje viršuje (`src/legend-dock.js`, bendras su „Tinklai“), su „Kas tai?“ paaiškinimu; suskleidžiamas. Dirvožemiams, durpžemiams, erozijai, naudmenoms ir kraštovaizdžio elementams paspaudus rodoma legendos klasė iš klasių rastrų `data/zeme-r/` (~67 MB, `scripts/zeme-rastrai.py`: geoportalo WMS su klasės numeriu vietoj spalvos, 20 m, kraštovaizdžiui 10 m) – geoportalas naršyklei neleidžia klausti apie tašką. |
| 3D pastatai | meniu „Reljefas“ → „3D pastatai“: visi 2 165 267 Lietuvos pastatai (GRPK kontūrai, SSVA, CC BY 4.0, versija 2026-10-30), matomi nuo ~13 mastelio. Aukštis: OSM `height` / aukštų skaičius → DBSM R2025 (JRC; reikšmė 2,5 m laikoma nežinoma) → įvertis pagal RC paskirtį ir plotą. Spalvos pagal aukštį – tas pats spalvų redaktorius. Paspaudus – aukštis, paskirtis, plotas, aukščio šaltinis. 3D reljefo eksportas (.obj) įtraukia pastatus, jei sluoksnis įjungtas (iki 40 km²). Duomenys `data/pastatai/{apskritis}.pmtiles` (~146 MB iš viso, 7–30 MB failai) + `meta.json`; kuriami `scripts/pastatai.py` (`src/buildings.js`) |
| Planai | meniu „Planai“: registruoti teritorijų planavimo dokumentai iš TPDR viešų ArcGIS paslaugų (`tpdr.planuojustatau.lt/arcgis/rest/services/duomenu_viesinimas/`): LR teritorijos bendrasis planas (funkcinio prioriteto zonos, strateginiai objektai, koridoriai), valstybės teritorijos dalių planai, savivaldybių bendrieji planai (funkcinės zonos, prioritetinės plėtros teritorijos, koridoriai ir SŽNS), miestų ir miestelių planai, detalieji planai (reglamentai, statybos zonos, sklypai), specialieji planai ir visų planų ribos. Paspaudus – zonos reglamentas (aukštis, intensyvumas, tankis ir kt.) ir visi toje vietoje galiojantys planai su nuorodomis į dokumentus. Savivaldybės kortelėje: „Daugiau informacijos“ → galiojantys bendrieji planai su nuorodomis, mygtukas „Rodyti bendrąjį planą“ – rodomas tik tos savivaldybės planas (filtras pagal plano pavadinimą ir numerį). Legenda – TPDR (`src/plans.js`) |
| Brėžiniai | taškas, linija, poligonas, stačiakampis, apskritimas, laisva ranka. Užbaigus atsiveria savybės: pavadinimas, linijos spalva, storis ir tipas (ištisinė, brūkšninė, taškinė), užpildo spalva, raštas (vientisas, be užpildo, įstrižas, langeliai, taškeliai, linijos) su reguliuojamu rašto linijų storiu ir tarpais, ryškumas, aprašymas, paveikslėliai. Sąrašas „Mano brėžiniai“ – kiekvienas brėžinys kaip sluoksnis su matomumo varnele; pavadinimai rodomi žemėlapyje. „Keisti formą“ – taškų tempimas. Paspaudus brėžinį žemėlapyje – kortelė su aprašymu ir nuotraukomis. Saugoma naršyklėje (IndexedDB) |
| Matavimai | plotas, perimetras, ilgis, apytikslis gyventojų skaičius poligone |
| Koordinatės | WGS84 ir LKS94 (EPSG:3346); kai įjungtas 3D režimas – ir aukštis |
| Ribų koregavimas | kortelėje „Koreguoti ribą“ → tempi taškus → „Išsaugoti“; „Grąžinti originalą“ atstato |
| 3D eksportas | bet kuriam poligonui, ribai ar žemės sklypui (sklypo kortelėje): **IFC4** (Revit, ArchiCAD – reljefas kaip `IfcGeographicElement` TERRAIN, pastatai kaip `IfcBuildingElementProxy` su savybėmis „LT_Pastatas“: aukštis, paskirtis, aukščio šaltinis, plotas; vietinės koordinatės + `IfcMapConversion` į LKS94 EPSG:3346, aukščiai LAS07), **DXF R12** (AutoCAD, Civil 3D – absoliučios LKS94 koordinatės, sluoksniai RELJEFAS, PASTATAI, PASTATU_KONTURAI), `.obj` (Blender, Unity, Unreal) ir `.r16` aukščių žemėlapis. Pastatai įtraukiami, kai įjungti „3D pastatai“ (iki 40 km²). Kodas `src/model-export.js`; IFC patikrintas ifcopenshell (0 klaidų), DXF – ezdxf audit |
| Import / eksport | KMZ (su paveikslėliais, atsidaro Google Earth), KML, GeoJSON; importuojami KML / KMZ iš Google Earth ir GeoJSON |
| Sklypai | Registrų centro žemės sklypai (govlt/national-boundaries, CC BY 4.0), matomi nuo 12 mastelio (12–13 mastelyje – supaprastinti kontūrai iš `sklypai-apz-*.pmtiles`, sukurti `scripts/sklypai-apzvalga.py`; paspaudus priartinama), nuo 14 – tikslūs; paspaudus – kadastro Nr., plotas, unikalus Nr., paskirties ir statuso kodai. `data/sklypai/` – 3 PMTiles dalys po ~81–83 MB (kad tilptų GitHub Pages) + `meta.json` |

## Duomenys ir šaltiniai

- `data/apskritys.json`, `savivaldybes.json`, `seniunijos.json` – OpenStreetMap ribos (ODbL), paimtos iš [seporaitis/lt-geojson](https://github.com/seporaitis/lt-geojson) (2019 m. eksportas) ir supaprastintos su mapshaper. Jos naudojamos spaudimui, statistikai ir koregavimui.
- Gyventojai 2024-01-01 (naudojami poligono gyventojų įverčiui) – Valstybės duomenų agentūros rodiklis „Nuolatinių gyventojų skaičius metų pradžioje“ (per Vikipedijos lentelę). Suma 2 886 515 sutampa su oficialiu šalies skaičiumi.
- Apskričių gyventojai – jų savivaldybių suma. Seniūnijų ir nubraižytų poligonų gyventojai – įvertis pagal savivaldybės gyventojų tankį (tolygaus pasiskirstymo prielaida).
- Visi VDA rodikliai – [Lietuvos duomenų portalo API](https://guides.dataportal.gov.lt/lt/docs/api) (Valstybės duomenų agentūra, CC BY 4.0). Paruošti failai guli `data/stat/`: `catalog.json.gz` (sąrašas) ir `t/<lentelė>.json.gz` (vieno rodiklio duomenys, įkeliami tik jį pasirinkus). Savivaldybės ir apskritys susiejamos pagal pavadinimą, seniūnijos – pagal savivaldybę ir pavadinimą.
- Oficialios ribos – [govlt/national-boundaries](https://github.com/govlt/national-boundaries), Registrų centro duomenys, CC BY 4.0.
- Aukščiai – AWS Terrain Tiles (Terrarium), apie 30 m tikslumo Lietuvoje. Vėliau planuojama naudoti LiDAR DEM.

### Rinkimų duomenys

- Ribos: `python3 scripts/rinkimai-ribos.py 2024_LRS_geo.json data/rinkimai` – apylinkės iš [bucaneer/rinkimai](https://github.com/bucaneer/rinkimai) (VRK ribos), apygardos – sujungtos apylinkės.
- Rezultatai: rinkimų sąrašas – `scripts/rinkimai-sarasas.json` (VRK rinkimų ir turų id). `python3 scripts/rinkimai-vrk-siuntimas.py vrk-raw` parsiunčia ≈41 000 VRK JSON failų (visi turai, partijų sąrašai ir kandidatai kiekvienoje apylinkėje ir apygardoje; jau parsiųsti nesiunčiami iš naujo), tada `python3 scripts/rinkimai-vrk-kurimas.py vrk-raw data/rinkimai/apylinkes.json.gz data/rinkimai scripts/rinkimai-sarasas.json` sukuria `data/rinkimai/<id>.json.gz` ir sąrašą `rinkimai.json`.
- Senesnių rinkimų apylinkės priskiriamos 2024 m. poligonams: pagal VRK id, tada pagal savivaldybę ir pavadinimą, apygardą ir numerį, o likusios – pagal būstinės vietą. Užsienio apylinkės įskaičiuojamos tik į Lietuvos sumą.
- 2016 m. VRK archyve vienmandačių I turo rezultatų nėra (vietoj jų grąžinamas II turas), todėl rodomas tik II turas.

### Rodiklių atnaujinimas

```
python3 scripts/stat-update.py
```

Skriptas pats suranda visas VDA lenteles su teritoriniu skaidiniu, parsisiunčia jas ir perrašo `data/stat/`. Užtrunka apie valandą ir reikia kelių GB laikinos vietos (`.stat-cache/`). API nesiunčia CORS antraščių, todėl svetainė naršyklėje jo tiesiogiai kviesti negali – dėl to duomenys paruošiami iš anksto.

Neįtraukta 12 labai didelių lentelių (eksportas pagal prekę ir šalį partnerę, turistai ir nakvynės pagal šalį): suspaustos jos užima 8–55 MB ir naršyklei per sunkios. Ribą keičia `--max-kb`.

### Sklypų atnaujinimas

1. `curl -L -o parcels.pmtiles https://github.com/govlt/national-boundaries/releases/latest/download/parcels.pmtiles` (~245 MB)
2. `pip install pmtiles` ir `python3 scripts/sklypai-dalinti.py parcels.pmtiles data/sklypai` – padalina į dalis < 95 MB (plytelės nekeičiamos).
3. `pip install mapbox-vector-tile shapely` ir `KEEP=none python3 scripts/sklypai-apzvalga.py data/sklypai` – apžvalgos plytelės 12–13 masteliui (~25 min. su 2 branduoliais).
4. Vietoje paleisk `node scripts/serve.mjs` (palaiko Range užklausas).

### Valdžia ir finansai
- Savivaldybės kortelė: taryba (mandatai pagal sąrašus ir išrinkti nariai, VRK 2023-03-05) ir biudžetas (paskutiniai metai: išlaidos pagal funkcijas, pajamų šaltiniai, išlaidos per 6 metus; VDA). `data/tarybos.json` – `scripts/tarybos-vrk.py`, `data/finansai.json` – `scripts/finansai.py`.
- Paspaudus Lietuvoje, kur nėra jokio kito sluoksnio – valstybės kortelė: Seimo sudėtis (2024 m. rinkimai, nariai pagal partijas) ir visos valdžios sektoriaus pajamos, išlaidos, deficitas, išlaidos pagal funkcijas (COFOG).

### Istorija
- Meniu „Istorija“: laikotarpių mygtukai (Senoji Lietuva, Imperijų laikai, Tarpukaris, Okupacija, Nepriklausoma Lietuva). Pasirinkus – laiko juosta dešinėje viršuje (metai, ‹ ›, aprašymas, „Šiuo laikotarpiu“ – mūšiai ir įvykiai). Iki 1918 m. – 36 svarbiausi momentai (sienų pokyčiai, unijos, karai, statutai, padalijimai, sukilimai), nuo 1918 m. – kiekvieni metai. Istoriniame režime paspaudus žemėlapį valstybės kortelė neatidaroma. Ribos (`data/istorija.json`, `scripts/istorija-ribos.py`): iki 1918 m. – A. Ourednik historical-basemaps (GPL-3.0), Lietuvos poligonai neapkarpomi, kaimynai – pasirinktinai; 1918–1940 m. – iš dabartinės sienos, CShapes 2.0 (GPL, Vilniaus kraštas) ir seniūnijų (Klaipėdos kraštas, apytiksliai). Vaivadijos ir gubernijos – užrašais. Sostinės, pilys, mūšiai ir įvykiai su aprašymais – `data/istorija-vietos.json` (49 vietos).
- Meniu „Rinkimai“: mygtukas „Dabartinė valdžia“ atveria valstybės kortelę (Seimas, viešieji finansai).

- Istorija (2026-12-19 vakaras): LDK ir Lenkija rodomos atskirai (1341–1793 m., 11 būsenų, sudaryta iš dabartinių regionų – Natural Earth admin-1, apytiksliai); valdovų kaitos momentai; valdovų sąrašas laiko juostoje su nuorodomis į Vikipediją; XIX a. gubernijų vidinės ribos (apytiksliai iš dabartinių apskričių); okupuotas Vilniaus kraštas – visa 1920 m. Maskvos sutartimi pripažinta, bet Lietuvos nevaldyta teritorija.
- Istorinis režimas, 1990–dabar: paspaudus savivaldybę – to meto gyventojų skaičius (VDA, nuo 1996 m.), meras ir tarybos sudėtis (VRK; 2019–2023 ir 2023–2027 kadencijos). `scripts/istorija-savivaldybes.py` → `data/istorija-sav.json`; 2019 m. tarybos – `scripts/tarybos-vrk.py` (councils2019). Gubernijos – pagal tuometinių apskričių sudėtį iš dabartinių savivaldybių ir seniūnijų.

### Bandomoji versija ir paleidimas
- Bandomoji kopija: `<adresas>/bandymas/` (žr. `scripts/bandymas.py`). Naujas darbas: `python3 scripts/bandymas.py atnaujinti`, keisti `bandymas/src/` ir `bandymas/index.html`, įkelti, patikrinti; tada `python3 scripts/bandymas.py perkelti` ir įkelti. Duomenys (`data/`) bendri.
- Nuorodų peržiūra (Facebook, Messenger): `og.png` ir meta žymos `index.html`.
- Lankytojų skaičiavimas: GoatCounter – `index.html` įrašyti kodą ir nuimti komentarą.
- Pirmo apsilankymo langelis – `src/welcome.js` (praleisti: `?nowelcome`).

## Teminiai sluoksniai (Gamta, Gyvenimas, Istorija, Statistika)

`scripts/teminiai.py` iš INSPIRE geoportalo WFS (GeoJSON, EPSG:4326) paruošia `data/tem/*.json.gz`:
saugomos teritorijos, Natura 2000, gamtos paveldas, UNESCO, potvynių grėsmė, maudyklos, kultūros paveldas (KVR),
švietimo / sveikatos / saugumo įstaigos, priedangos ir sirenos, 2023 m. eismo įvykiai, gyventojai 1 km gardelėje.
Naršyklėje juos rodo `src/themes.js`. Horizontalės skaičiuojamos naršyklėje iš aukščių plytelių (`vendor/maplibre-contour.min.js`).

## Licencija

Projekto kodas platinamas pagal [MIT licenciją](LICENSE).

Ji netaikoma trečiųjų šalių turiniui:

- Bibliotekos ir šriftai aplanke `vendor/` lieka su savo licencijomis.
- Duomenys aplanke `data/` ir iš išorinių paslaugų gaunami sluoksniai platinami pagal jų šaltinių sąlygas (pvz., CC BY 4.0, ODbL, GPL-3.0). Visas sąrašas yra svetainėje: „Apie“ → „Šaltiniai ir licencijos“.
