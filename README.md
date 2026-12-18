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
| Tinklai | meniu „Tinklai“: elektros perdavimo linijos 35–330 kV (antžeminės ir požeminės, spalva pagal įtampą), elektros linijų atramos, dujotiekiai, naftotiekiai ir dyzelino vamzdynai, nuotekų valymo įrenginiai, sąvartynai, atliekų surinkimo aikštelės ir atliekų tvarkymo vietos. Atviri INSPIRE geoportalo duomenys (NŽT GRPK, AAA), paruošti `scripts/tinklai-duomenys.py` → `data/tinklai/` (~1,3 MB) ir piešiami patys (`src/networks.js`); paspaudus – įtampa, tiesimas, atkarpos ilgis. Vandentiekio, nuotekų, šilumos, ryšių ir 0,4–10 kV tinklų duomenys viešai neteikiami |
| Žemė | meniu „Žemė“ su išskleidžiamomis kategorijomis: geologija (paviršiaus nuogulos – gruntai, prekvartero uolienos, geomorfologija, lūžiai), požeminis vanduo, naudingosios iškasenos (karjerų tankumas, durpžemiai), dirvožemiai ir erozija, žemės danga (CORINE, žemės ūkio naudmenos, kraštovaizdžio elementai). Lietuvos INSPIRE geoportalo WMS. Geoportalas nesiunčia CORS antraščių, todėl vaizdas rodomas kaip paveikslėlis per matomą plotą (perpiešiamas sustojus, tik be pakreipimo); geologijai – savi spalvų stiliai (SLD_BODY) ir sava legenda. Paspaudus – informacija lietuviškai iš iš anksto paruoštų duomenų (`data/zeme/`, `scripts/zeme-duomenys.py`; dideli sluoksniai suskaidyti 0,5°×0,25° kvadratais), dideliems sluoksniams – nuoroda į geoportalą. Vertimai – `src/geo-lt.js` |
| 3D pastatai | meniu „Reljefas“ → „3D pastatai“: visi 2 165 267 Lietuvos pastatai (GRPK kontūrai, SSVA, CC BY 4.0, versija 2026-10-30), matomi nuo ~13 mastelio. Aukštis: OSM `height` / aukštų skaičius → DBSM R2025 (JRC; reikšmė 2,5 m laikoma nežinoma) → įvertis pagal RC paskirtį ir plotą. Spalvos pagal aukštį – tas pats spalvų redaktorius. Paspaudus – aukštis, paskirtis, plotas, aukščio šaltinis. 3D reljefo eksportas (.obj) įtraukia pastatus, jei sluoksnis įjungtas (iki 40 km²). Duomenys `data/pastatai/{apskritis}.pmtiles` (~146 MB iš viso, 7–30 MB failai) + `meta.json`; kuriami `scripts/pastatai.py` (`src/buildings.js`) |
| Planai | meniu „Planai“: registruoti teritorijų planavimo dokumentai iš TPDR viešų ArcGIS paslaugų (`tpdr.planuojustatau.lt/arcgis/rest/services/duomenu_viesinimas/`): LR teritorijos bendrasis planas (funkcinio prioriteto zonos, strateginiai objektai, koridoriai), valstybės teritorijos dalių planai, savivaldybių bendrieji planai (funkcinės zonos, prioritetinės plėtros teritorijos, koridoriai ir SŽNS), miestų ir miestelių planai, detalieji planai (reglamentai, statybos zonos, sklypai), specialieji planai ir visų planų ribos. Paspaudus – zonos reglamentas (aukštis, intensyvumas, tankis ir kt.) ir visi toje vietoje galiojantys planai su nuorodomis į dokumentus. Savivaldybės kortelėje: „Daugiau informacijos“ → galiojantys bendrieji planai su nuorodomis, mygtukas „Rodyti bendrąjį planą“ – rodomas tik tos savivaldybės planas (filtras pagal plano pavadinimą ir numerį). Legenda – TPDR (`src/plans.js`) |
| Brėžiniai | taškas, linija, poligonas, stačiakampis, apskritimas, laisva ranka. Užbaigus atsiveria savybės: pavadinimas, linijos spalva, storis ir tipas (ištisinė, brūkšninė, taškinė), užpildo spalva, raštas (vientisas, be užpildo, įstrižas, langeliai, taškeliai, linijos) su reguliuojamu rašto linijų storiu ir tarpais, ryškumas, aprašymas, paveikslėliai. Sąrašas „Mano brėžiniai“ – kiekvienas brėžinys kaip sluoksnis su matomumo varnele; pavadinimai rodomi žemėlapyje. „Keisti formą“ – taškų tempimas. Paspaudus brėžinį žemėlapyje – kortelė su aprašymu ir nuotraukomis. Saugoma naršyklėje (IndexedDB) |
| Matavimai | plotas, perimetras, ilgis, apytikslis gyventojų skaičius poligone |
| Koordinatės | WGS84 ir LKS94 (EPSG:3346); kai įjungtas 3D režimas – ir aukštis |
| Ribų koregavimas | kortelėje „Koreguoti ribą“ → tempi taškus → „Išsaugoti“; „Grąžinti originalą“ atstato |
| 3D eksportas | bet kuriam poligonui ar ribai: `.obj` (Blender, Unity, Unreal) ir `.r16` aukščių žemėlapis |
| Import / eksport | KMZ (su paveikslėliais, atsidaro Google Earth), KML, GeoJSON; importuojami KML / KMZ iš Google Earth ir GeoJSON |
| Sklypai | veikia, kai `data/` aplanke yra `parcels.pmtiles` (žr. žemiau) |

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

### Sklypų įjungimas

1. Parsisiųsk `parcels.pmtiles`: https://github.com/govlt/national-boundaries/releases/latest/download/parcels.pmtiles (kelių šimtų MB failas)
2. Padėk į `data/parcels.pmtiles`.
3. Paleisk `node scripts/serve.mjs`, nes šis serveris palaiko Range užklausas. Sklypai matosi nuo 14 priartinimo lygio.

Internete failą reikia talpinti ten, kur veikia Range užklausos ir CORS (pvz. Cloudflare R2, S3). Kelią pakeisk `src/config.js` faile.

## Struktūra

```
index.html             puslapis
src/config.js          visi šaltiniai ir rodikliai (čia pridėsi naujus)
src/app.js             žemėlapio logika
src/stat-presets.js    pagrindinių rodiklių kategorijos (čia keisk ar pridėk)
src/stat-catalog.js    statistikos skaičiavimas, kategorijų meniu ir visų rodiklių naršyklė
scripts/stat-update.py rodiklių atnaujinimas iš API
src/terrain-export.js  3D / aukščių eksportas
src/lks94.js           WGS84 → LKS94
src/style.css          išvaizda
data/                  ribos (GeoJSON), data/stat/ – rodikliai
vendor/                MapLibre GL 5.24, Terra Draw 1.40, Turf 7.4, PMTiles 4.5
scripts/serve.mjs      vietinis serveris
```

## Žinomi apribojimai

- OSM plytelių serveris skirtas tik nedideliam naudojimui. Viešai svetainei reikės savo plytelių arba MapTiler / Stadia rakto.
- Ribų pakeitimai (localStorage) ir brėžiniai (IndexedDB) saugomi tik toje naršyklėje; perkelti galima per KMZ failą. Paskyros ir Google Disko sujungimas dar nepadaryti.
- 3D eksporte kol kas tik reljefas, be pastatų. `.r16` failo dydis (taškų skaičius) nurodytas jo pavadinime.

## Kiti žingsniai

1. Automatinis rodiklių atnaujinimas (GitHub Actions kartą per savaitę), didžiųjų lentelių skaidymas.
2. Geoportal.lt WMS: ORT10LT ortofoto, inžineriniai tinklai, Regia sluoksniai su patogia legenda ir iššokančia lentele.
3. Žemės sluoksnių patikra naršyklėje (ar geoportalas leidžia plyteles ir GetFeatureInfo), lietuviški laukų pavadinimai kortelėje.
4. Seniūnai (atviro sąrašo nėra), biudžetai; 2014–2015 m. rinkimai.
5. LiDAR reljefas ir pastatų 3D (iš kontūrų ir aukščių), GLB / DXF eksportas.
