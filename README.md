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
| Pagrindai | gatvių, šviesus, tamsus, ortofoto (Esri, be API rakto), topografinis (OpenTopoMap), OpenStreetMap |
| Reljefas | aukščiai spalvomis (0–300 m gradientas), šešėliavimas, 3D reljefas |
| Ribos | apskritys (10), savivaldybės (60), seniūnijos (544); užvedus pele rodomas pavadinimas, paspaudus – kortelė |
| Oficialios ribos | Registrų centro ribos, kasdien atnaujinamos (raudona punktyrinė linija) |
| Statistika | choropletas pagal pasirinktą lygį ir rodiklį: gyventojai, tankis, plotas; 5 didžiausių sąrašas |
| Braižymas | taškas, linija, poligonas, stačiakampis, apskritimas, laisva ranka, koregavimas; išsaugoma naršyklėje |
| Matavimai | plotas, perimetras, ilgis, apytikslis gyventojų skaičius poligone |
| Koordinatės | WGS84 ir LKS94 (EPSG:3346); kai įjungtas 3D režimas – ir aukštis |
| Ribų koregavimas | kortelėje „Koreguoti ribą“ → tempi taškus → „Išsaugoti“; „Grąžinti originalą“ atstato |
| 3D eksportas | bet kuriam poligonui ar ribai: `.obj` (Blender, Unity, Unreal) ir `.r16` aukščių žemėlapis |
| Import / eksport | GeoJSON |
| Sklypai | veikia, kai `data/` aplanke yra `parcels.pmtiles` (žr. žemiau) |

## Duomenys ir šaltiniai

- `data/apskritys.json`, `savivaldybes.json`, `seniunijos.json` – OpenStreetMap ribos (ODbL), paimtos iš [seporaitis/lt-geojson](https://github.com/seporaitis/lt-geojson) (2019 m. eksportas) ir supaprastintos su mapshaper. Jos naudojamos spaudimui, statistikai ir koregavimui.
- Gyventojai 2024-01-01 – Valstybės duomenų agentūros rodiklis „Nuolatinių gyventojų skaičius metų pradžioje“ (per Vikipedijos lentelę). Suma 2 886 515 sutampa su oficialiu šalies skaičiumi.
- Apskričių gyventojai – jų savivaldybių suma. Seniūnijų ir nubraižytų poligonų gyventojai – įvertis pagal savivaldybės gyventojų tankį (tolygaus pasiskirstymo prielaida).
- Oficialios ribos – [govlt/national-boundaries](https://github.com/govlt/national-boundaries), Registrų centro duomenys, CC BY 4.0.
- Aukščiai – AWS Terrain Tiles (Terrarium), apie 30 m tikslumo Lietuvoje. Vėliau planuojama naudoti LiDAR DEM.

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
src/terrain-export.js  3D / aukščių eksportas
src/lks94.js           WGS84 → LKS94
src/style.css          išvaizda
data/                  ribos (GeoJSON)
vendor/                MapLibre GL 5.24, Terra Draw 1.40, Turf 7.4, PMTiles 4.5
scripts/serve.mjs      vietinis serveris
```

## Žinomi apribojimai

- OSM plytelių serveris skirtas tik nedideliam naudojimui. Viešai svetainei reikės savo plytelių arba MapTiler / Stadia rakto.
- Ribų pakeitimai ir brėžiniai saugomi tik toje naršyklėje (localStorage). Paskyros ir bendras saugojimas dar nepadaryti.
- 3D eksporte kol kas tik reljefas, be pastatų. `.r16` failo dydis (taškų skaičius) nurodytas jo pavadinime.

## Kiti žingsniai

1. OSP API (`osp-rs.stat.gov.lt/rest_json/data/{kodas}`) – rodiklių katalogas ir automatinis atnaujinimas (gimstamumas, mirtingumas, migracija, atlyginimai, nedarbas).
2. Geoportal.lt WMS: ORT10LT ortofoto, inžineriniai tinklai, Regia sluoksniai su patogia legenda ir iššokančia lentele.
3. Gruntai ir naudingosios iškasenos (LGT), žemės naudojimas (CORINE).
4. Rinkimai (VRK), valdžia (merai, seniūnai), biudžetai.
5. LiDAR reljefas ir pastatų 3D (iš kontūrų ir aukščių), GLB / DXF eksportas.
