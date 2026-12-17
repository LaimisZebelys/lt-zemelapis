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
| Reljefas | aukščiai spalvomis (0–300 m gradientas), šešėliavimas, 3D reljefas |
| Ribos | valstybės siena (atskirai įjungiama), apskritys (10), savivaldybės (60), seniūnijos (544); užvedus pele rodomas pavadinimas, paspaudus – kortelė su herbu (Wikidata / Wikimedia Commons), meru ir jo partija (`data/valdzia.json`); koordinatės – skiltyje „Daugiau informacijos“ |
| Oficialios ribos | Registrų centro ribos, kasdien atnaujinamos (raudona punktyrinė linija) |
| Statistika | 10 kategorijų (gyventojai, gimstamumas, kaita ir migracija, ekonomika, darbas, sveikata, švietimas, saugumas, būstas, turizmas ir savivaldybės) – 58 pagrindiniai rodikliai su laikotarpio pasirinkimu; pokyčiams – dvipusė spalvų skalė; 5 didžiausių sąrašas |
| Visi rodikliai | mygtukas atveria skydelį kairėje apačioje: 1 219 VDA rodiklių su paieška, temomis, skaidiniais (lytis, amžius ir kt.) ir laikotarpiais |
| Rinkimai | atskiras meniu: 2024 m. Seimo rinkimai (VRK) – partijų sąrašai, vienmandačių I ir II turai; apylinkės (1 894), apygardos (70) ir savivaldybės; laimėjusi partija / pirmaujantis kandidatas, partijos balsų dalis arba aktyvumas; kortelėje – visi kandidatai su balsais ir išrinktasis; paspaudus – rezultatai kortelėje. Mygtukas „Partijų reitingai“ atveria naujausių apklausų lentelę (`data/rinkimai/apklausos.json`) |
| Braižymas | taškas, linija, poligonas, stačiakampis, apskritimas, laisva ranka, koregavimas; išsaugoma naršyklėje |
| Matavimai | plotas, perimetras, ilgis, apytikslis gyventojų skaičius poligone |
| Koordinatės | WGS84 ir LKS94 (EPSG:3346); kai įjungtas 3D režimas – ir aukštis |
| Ribų koregavimas | kortelėje „Koreguoti ribą“ → tempi taškus → „Išsaugoti“; „Grąžinti originalą“ atstato |
| 3D eksportas | bet kuriam poligonui ar ribai: `.obj` (Blender, Unity, Unreal) ir `.r16` aukščių žemėlapis |
| Import / eksport | GeoJSON |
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
- Rezultatai: `python3 scripts/rinkimai-vrk-siuntimas.py vrk-raw` (≈5 800 VRK JSON failų: abu turai, partijų sąrašai ir kandidatai kiekvienoje apylinkėje ir apygardoje), tada `python3 scripts/rinkimai-vrk-2024.py vrk-raw data/rinkimai/apylinkes.json.gz data/rinkimai/2024-seimas.json.gz`.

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
- Ribų pakeitimai ir brėžiniai saugomi tik toje naršyklėje (localStorage). Paskyros ir bendras saugojimas dar nepadaryti.
- 3D eksporte kol kas tik reljefas, be pastatų. `.r16` failo dydis (taškų skaičius) nurodytas jo pavadinime.

## Kiti žingsniai

1. Automatinis rodiklių atnaujinimas (GitHub Actions kartą per savaitę), didžiųjų lentelių skaidymas.
2. Geoportal.lt WMS: ORT10LT ortofoto, inžineriniai tinklai, Regia sluoksniai su patogia legenda ir iššokančia lentele.
3. Gruntai ir naudingosios iškasenos (LGT), žemės naudojimas (CORINE).
4. Rinkimai (VRK), valdžia (merai, seniūnai), biudžetai.
5. LiDAR reljefas ir pastatų 3D (iš kontūrų ir aukščių), GLB / DXF eksportas.
