// Visi išoriniai šaltiniai vienoje vietoje – keisk čia.
window.CONFIG = {
  center: [23.9, 55.25],
  zoom: 6.6,
  defaultBase: 'sat', // pradinis pagrindas

  basemaps: {
    // Esri plytelės veikia be API rakto. OSM – savanorių serveris, tinka tik nedideliam srautui.
    osm:   { tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'], maxzoom: 19,
             attribution: '© Esri, HERE, Garmin, OpenStreetMap' },
    light: { tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'], maxzoom: 16,
             attribution: '© Esri, HERE, Garmin, OpenStreetMap' },
    dark:  { tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'], maxzoom: 16,
             attribution: '© Esri, HERE, Garmin, OpenStreetMap' },
    sat:   { tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], maxzoom: 19,
             attribution: 'Vaizdai © Esri, Maxar, Earthstar Geographics' },
    topo:  { tiles: ['https://a.tile.opentopomap.org/{z}/{x}/{y}.png', 'https://b.tile.opentopomap.org/{z}/{x}/{y}.png'], maxzoom: 17,
             attribution: '© OpenStreetMap, SRTM | stilius © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' },
    osmorg: { tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], maxzoom: 19,
             attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }
  },

  // Aukščių plytelės (Terrarium formatas). Vėliau – Lietuvos LiDAR DEM.
  dem: { tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], maxzoom: 15, encoding: 'terrarium',
         attribution: 'Aukščiai: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen / AWS Terrain Tiles</a>' },

  // Oficialios Registrų centro ribos (govlt/national-boundaries, CC BY 4.0)
  official: {
    counties: 'https://boundaries.startupgov.lt/pmtiles/counties.pmtiles',
    municipalities: 'https://boundaries.startupgov.lt/pmtiles/municipalities.pmtiles',
    elderships: 'https://boundaries.startupgov.lt/pmtiles/elderships.pmtiles'
  },

  // Sklypai: parsisiųsk parcels.pmtiles (žr. README) ir padėk į data/ aplanką.
  parcels: 'data/parcels.pmtiles',

  // Rodikliai. prop – savybės pavadinimas duomenyse; computed – skaičiuojama naršyklėje.
  indicators: [
    { id: 'gyventojai', label: 'Gyventojų skaičius (2024-01-01)', unit: 'gyv.', prop: 'gyventojai',
      levels: ['savivaldybes', 'apskritys'], source: 'Valstybės duomenų agentūra (OSP), 2024-01-01' },
    { id: 'tankis', label: 'Gyventojų tankis', unit: 'gyv./km²', prop: 'tankis',
      levels: ['savivaldybes', 'apskritys'], source: 'Skaičiuota: gyventojai / ribos plotas' },
    { id: 'plotas', label: 'Plotas', unit: 'km²', prop: 'plotas_km2',
      levels: ['savivaldybes', 'apskritys', 'seniunijos'], source: 'Skaičiuota iš ribų geometrijos' }
  ]
};
