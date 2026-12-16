// Visi išoriniai šaltiniai vienoje vietoje – keisk čia.
window.CONFIG = {
  center: [23.9, 55.25],
  zoom: 6.6,

  basemaps: {
    // OSM savanorių serveris blokuoja užklausas be svetainės adreso (pvz. atidarius failą tiesiai), todėl naudojamas CARTO Voyager.
    osm:   { tiles: ['https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', 'https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', 'https://c.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png'], maxzoom: 19,
             attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, © <a href="https://carto.com/attributions">CARTO</a>' },
    light: { tiles: ['https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', 'https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png'], maxzoom: 19,
             attribution: '© OpenStreetMap, © <a href="https://carto.com/attributions">CARTO</a>' },
    sat:   { tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], maxzoom: 19,
             attribution: 'Vaizdai © Esri, Maxar, Earthstar Geographics' },
    topo:  { tiles: ['https://a.tile.opentopomap.org/{z}/{x}/{y}.png', 'https://b.tile.opentopomap.org/{z}/{x}/{y}.png'], maxzoom: 17,
             attribution: '© OpenStreetMap, SRTM | stilius © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' }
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
