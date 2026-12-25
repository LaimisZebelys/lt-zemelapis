// LiDAR bandymas (NŽT Lidar_DR_LT): tikslus reljefas 0,5 m, pastatų aukščiai ir stogai, medžiai.
// Kol kas – keli Kauno lapai (C.lidar). Duomenys paruošti scripts/lidar.py.
(function () {
  const ROOF = ['plokščias', 'vienšlaitis', 'dvišlaitis', 'keturšlaitis', 'sudėtingas'];
  const ROOF_COL = ['#adb5bd', '#ffa94d', '#ff6b6b', '#cc5de8', '#4dabf7'];
  const Q = { 1: 'patikimas', 2: 'retai taškų – apytikslis' };

  // Sujungtas aukščių šaltinis 3D reljefui: LiDAR plytelė, jei yra, kitur – įprastas Terrarium (iki z15; z16 – padidinta z15 ketvirtis)
  function registerProtocol(lidarUrl, fallbackTpl) {
    if (registerProtocol.done) return; registerProtocol.done = true;
    const pm = new pmtiles.PMTiles(lidarUrl);
    const get = async (z, x, y, signal) => {
      const u = fallbackTpl.replace('{z}', z).replace('{x}', x).replace('{y}', y);
      const r = await fetch(u, { signal }); if (!r.ok) throw new Error('dem ' + r.status); return r.blob();
    };
    maplibregl.addProtocol('ltdem', async (params, abort) => {
      const [z, x, y] = params.url.replace('ltdem://', '').split('/').map(Number);
      try { const t = await pm.getZxy(z, x, y); if (t?.data) return { data: t.data }; } catch {}
      if (z <= 15) return { data: await (await get(z, x, y, abort.signal)).arrayBuffer() };
      // z16 už LiDAR ribų: imamas z15 tėvinis plytelės ketvirtis ir padidinamas
      const bmp = await createImageBitmap(await get(15, x >> 1, y >> 1, abort.signal));
      const cv = new OffscreenCanvas(256, 256), c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      c.drawImage(bmp, (x & 1) * 128, (y & 1) * 128, 128, 128, 0, 0, 256, 256);
      return { data: await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer() };
    });
  }

  window.Lidar = function ({ map, cfg, esc, fmt, showCard, before, onBldToggle, demFallback, terrainOff }) {
    if (!cfg) return null;
    const url = f => 'pmtiles://' + new URL(cfg.base + f, document.baseURI).href;
    const ATTR = `LiDAR: Lidar_DR_LT © Nacionalinė žemės tarnyba prie Aplinkos ministerijos, ${cfg.got}`;
    const st = { rel: false, bld: false, med: false };
    let cov = null;
    fetch(cfg.base + 'apreptis.geojson').then(r => r.json()).then(j => { cov = j; }).catch(() => {});  // eksportui reikia iš karto

    function ensureCov() {
      if (map.getSource('lidar-cov')) return;
      map.addSource('lidar-cov', { type: 'geojson', data: new URL(cfg.base + 'apreptis.geojson', document.baseURI).href });
      map.addLayer({ id: 'lidar-cov', type: 'line', source: 'lidar-cov', paint: { 'line-color': '#4dabf7', 'line-width': 1.5, 'line-dasharray': [3, 2], 'line-opacity': 0.9 } });
    }
    let brF = null, rlT = 0, rlKey = '';
    const queueRelevel = () => { clearTimeout(rlT); rlT = setTimeout(relevel, 250); };
    function relevel() {
      if (!brF || !map.getSource('lidar-br')) return;
      const on = !!map.getTerrain?.() && map.getZoom() >= 13.5;
      // be 3D reljefo žemėlapis plokščias – tiltas rodomas kaip žema plokštė ant žemės (kitaip denis kabotų ore virš lygaus paviršiaus), atramos nerodomos
      const flat = !map.getTerrain?.();
      const feats = brF.filter(f => !flat || f.properties.t !== 'atrama').map(f => {
        const p = f.properties; let h = p.h;
        if (flat) return { type: 'Feature', geometry: f.geometry, properties: { ...p, h: 1.2, hb: 0 } };
        if (on && p.z != null) { const e = map.queryTerrainElevation(f._c); if (e != null && isFinite(e)) h = Math.max(0.4, p.z - e); }
        return { type: 'Feature', geometry: f.geometry, properties: { ...p, h: +h.toFixed(2), hb: p.t === 'atrama' ? 0 : +Math.max(0.05, h - 1.2).toFixed(2) } };
      });
      const key = feats.length + ':' + feats.reduce((a, f) => a + f.properties.h, 0).toFixed(1) + on;
      if (key === rlKey) return; rlKey = key;
      map.getSource('lidar-br').setData({ type: 'FeatureCollection', features: feats });
    }
    function ensure(k) {
      ensureCov();
      if (k === 'rel' && !map.getSource('lidar-dem')) {
        map.addSource('lidar-dem', { type: 'raster-dem', url: url(cfg.dem), encoding: 'terrarium', tileSize: 256, attribution: ATTR });
        map.addLayer({ id: 'lidar-hill', type: 'hillshade', source: 'lidar-dem', minzoom: 12,
          paint: { 'hillshade-exaggeration': 0.85, 'hillshade-shadow-color': '#2b2622', 'hillshade-highlight-color': '#ffffff', 'hillshade-illumination-anchor': 'map' } }, before());
      }
      if (k === 'rel' && !map.getSource('lidar-terrain')) {
        registerProtocol(new URL(cfg.base + cfg.dem, document.baseURI).href, demFallback);
        map.addSource('lidar-terrain', { type: 'raster-dem', tiles: ['ltdem://{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 256, maxzoom: 16 });
      }
      if ((k === 'bld' || k === 'med') && !map.getSource('lidar-bld')) {
        map.addSource('lidar-bld', { type: 'vector', url: url(cfg.bld), attribution: ATTR + '; kontūrai – GRPK (SSVA, CC BY 4.0)' });
        map.addSource('lidar-med', { type: 'vector', url: url(cfg.med), attribution: ATTR });
        // aukštis – vidutinis stogo aukštis (šlaitiniams stogams tai pusė tarp karnizo ir kraigo), kaip įprasta LOD1 modeliuose
        map.addLayer({ id: 'lidar-bld', type: 'fill-extrusion', source: 'lidar-bld', 'source-layer': 'b', minzoom: 13,
          paint: { 'fill-extrusion-color': ['match', ['get', 'r'], 0, ROOF_COL[0], 1, ROOF_COL[1], 2, ROOF_COL[2], 3, ROOF_COL[3], ROOF_COL[4]],
            'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, ['coalesce', ['get', 'hm'], ['get', 'h']]], 'fill-extrusion-opacity': 0.92, 'fill-extrusion-vertical-gradient': true } }, before());
        map.addSource('lidar-obj', { type: 'vector', url: url(cfg.obj), attribution: ATTR });
        map.addLayer({ id: 'lidar-obj', type: 'fill-extrusion', source: 'lidar-obj', 'source-layer': 'o', minzoom: 14,
          paint: { 'fill-extrusion-color': ['match', ['get', 't'], 'tiltas', '#ced4da', 'stulpas', '#495057', '#9aa0a6'],
            'fill-extrusion-base': ['get', 'hb'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.95 }, filter: ['!=', ['get', 't'], 'tiltas'] }, before());
        // tiltai ir atramos – atskirai: denio absoliutus aukštis z, o aukštis virš reljefo perskaičiuojamas pagal tai, kas rodoma (juostos centre),
        // todėl denis tolygus net jei rodomo reljefo plytelė kiek skiriasi nuo LiDAR žemės modelio
        map.addSource('lidar-br', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, attribution: ATTR });
        map.addLayer({ id: 'lidar-br', type: 'fill-extrusion', source: 'lidar-br', minzoom: 14,
          paint: { 'fill-extrusion-color': ['match', ['get', 't'], 'atrama', '#9aa1a9', '#d3d8dd'], 'fill-extrusion-base': ['get', 'hb'], 'fill-extrusion-height': ['get', 'h'],
            'fill-extrusion-opacity': 0.97, 'fill-extrusion-vertical-gradient': true } }, before());
        fetch(cfg.base + 'tiltai.json').then(r => r.json()).then(j => {
          brF = j.features.map(f => { const c = f.geometry.coordinates[0].slice(0, -1); f._c = [c.reduce((a, p) => a + p[0], 0) / c.length, c.reduce((a, p) => a + p[1], 0) / c.length]; return f; });
          relevel();
        }).catch(() => {});
        map.on('sourcedata', e => { if (e.sourceId === 'lidar-terrain' && e.tile) queueRelevel(); });
        map.on('terrain', queueRelevel); map.on('moveend', queueRelevel);
        map.addLayer({ id: 'lidar-med', type: 'fill-extrusion', source: 'lidar-med', 'source-layer': 't', minzoom: 14,
          // medis – kamienas (rudas) ir dviejų pakopų laja (žalia, tamsesnė aukštesniems)
          paint: { 'fill-extrusion-color': ['case', ['==', ['get', 'p'], 'k'], '#6b4f3a', ['interpolate', ['linear'], ['get', 'h'], 3, '#8ce99a', 10, '#51cf66', 20, '#2b8a3e', 30, '#1b4d2a']],
            'fill-extrusion-base': ['coalesce', ['get', 'b'], ['*', ['get', 'h'], 0.35]], 'fill-extrusion-height': ['coalesce', ['get', 't'], ['get', 'h']], 'fill-extrusion-opacity': 0.95 } }, before());
      }
    }
    const vis = (id, v) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none');
    function apply() {
      vis('lidar-hill', st.rel); vis('lidar-bld', st.bld); vis('lidar-med', st.med); vis('lidar-obj', st.med); vis('lidar-br', st.med);
      vis('lidar-cov', st.rel || st.bld || st.med);
      legend();
    }
    function legend() {
      if (!(st.rel || st.bld || st.med)) return LegendDock.remove('lidar');
      LegendDock.set('lidar', { match: '^lidar-', title: `LiDAR · ${esc(cfg.name)}`,
        html: `${st.bld ? `<p class="ld-txt">Pastatai pagal stogo tipą:</p><ul class="geo-sw">${ROOF.map((r, i) => `<li><i style="background:${ROOF_COL[i]}"></i>${r}</li>`).join('')}</ul>` : ''}
          ${st.med ? `<p class="ld-txt">Medžiai – kamienas ir laja pagal išmatuotą aukštį ir plotį (tamsesni – aukštesni).</p><ul class="geo-sw"><li><i style="background:#d3d8dd"></i>tiltai, estakados</li><li><i style="background:#9aa1a9"></i>tiltų atramos (rastos LiDAR arba apytiksliai)</li><li><i style="background:#9aa0a6"></i>statiniai, kurių nėra pastatų registre</li><li><i style="background:#495057"></i>stulpai, žibintai</li></ul>` : ''}
          <p class="ld-txt">Mėlyna punktyrinė linija – kur LiDAR duomenys jau paruošti.</p>`,
        about: `Lėktuvu skenuotas taškų debesis (${esc(cfg.year)} m., ~15 tšk./m²), apdorotas mūsų: reljefas 0,5 m, pastatų aukščiai ir stogo forma pagal GRPK kontūrus, medžiai. ${ATTR}. Duomenys klasifikuoti automatiškai – pasitaiko klaidų.` });
    }
    function bind(el, k) {
      if (!el) return;
      el.addEventListener('change', () => {
        st[k] = el.checked; if (el.checked) ensure(k); apply();
        if (k === 'bld') onBldToggle?.(el.checked);
        // tikras 3D reljefas: žemėlapio paviršius iškeliamas pagal LiDAR (realus mastelis, be perdėjimo)
        if (k === 'rel') { if (el.checked) map.setTerrain({ source: 'lidar-terrain', exaggeration: 1 }); else terrainOff?.(); }
        if (el.checked && cov && map.getZoom() < 12) map.fitBounds(turf.bbox(cov), { padding: 40, pitch: 55 });
        else if (el.checked && map.getPitch() < 20 && map.getZoom() >= 13) map.easeTo({ pitch: 55, duration: 800 });
      });
    }
    return {
      bind,
      terrainOn: () => st.rel,
      covers(poly) { try { return !!cov && turf.booleanWithin(turf.bboxPolygon(turf.bbox(poly)), cov); } catch { return false; } },
      coverage: () => cov,
      demUrl: () => new URL(cfg.base + cfg.dem, document.baseURI).href,
      bldUrl: () => new URL(cfg.base + cfg.bld, document.baseURI).href,
      attribution: ATTR,
      click(e) {
        const L = ['lidar-bld', 'lidar-med', 'lidar-obj', 'lidar-br'].filter(id => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none');
        if (!L.length) return false;
        const f = map.queryRenderedFeatures(e.point, { layers: L })[0]; if (!f) return false;
        const p = f.properties, row = (k, v) => v != null && v !== '' ? `<div class="kv"><span>${k}</span><b>${v}</b></div>` : '';
        if (f.layer.id === 'lidar-obj' || f.layer.id === 'lidar-br') {
          const T = { tiltas: ['Tiltas, estakada', 'Denio aukštis išmatuotas LiDAR ir išlygintas išilgai tilto.'], atrama: p.m ? ['Tilto atrama', 'Rasta LiDAR taškuose po tilto deniu – vieta ir storis išmatuoti.'] : ['Tilto atrama (apytiksliai)', 'Po šiuo tiltu atramų LiDAR taškuose nesimato, todėl jos sudėtos apytiksliai kas ~30 m.'], stulpas: ['Stulpas, žibintas ar kitas siauras objektas', 'Aukštas, bet siauras – ne medis.'],
            statinys: ['Statinys, kurio nėra pastatų registre', 'Pvz. stogelis, tribūna, naujas pastatas ar konstrukcija.'] }[p.t] || ['Objektas', ''];
          showCard(`<p class="eyebrow">LiDAR objektas</p><h3>${T[0]}</h3>${row('Aukštis virš žemės', fmt(p.h, 1) + ' m')}${p.a ? row('Plotas', fmt(p.a) + ' m²') : ''}
            <p class="src">${T[1]} Atpažinta automatiškai pagal taškų formą – gali būti klaidų. ${esc(ATTR)}</p>`);
          return true;
        }
        if (f.layer.id === 'lidar-med') {
          showCard(`<p class="eyebrow">Medis (LiDAR)</p><h3>${fmt(p.h, 1)} m aukščio</h3>${row('Lajos skersmuo', `≈ ${fmt(p.rl * 2, 1)} m`)}
            <p class="src">Rastas automatiškai iš augmenijos taškų – medžiai, kurių lajos susiliejusios, gali būti sujungti. ${esc(ATTR)}</p>`);
          return true;
        }
        showCard(`<p class="eyebrow">Pastatas · LiDAR matavimas</p><h3>${fmt(p.h, 1)} m <small>aukščiausias taškas</small></h3>
          ${row('Karnizo aukštis', fmt(p.he, 1) + ' m')}${row('Vidutinis stogo aukštis', fmt(p.hm, 1) + ' m')}
          ${row('Stogas', esc(ROOF[p.r] || '—') + (p.r > 0 && p.rs ? `, nuolydis ≈ ${p.rs}°` : ''))}${p.rk != null ? row('Kraigo kryptis', `${p.rk}° nuo šiaurės`) : ''}
          ${row('Žemės aukštis prie pastato', fmt(p.z0, 2) + ' m <small>LAS07</small>')}${row('Užstatytas plotas', fmt(p.a) + ' m²')}${row('Tikslumas', esc(Q[p.q] || ''))}
          <p class="src">Aukščiai – virš žemės šalia pastato. ${esc(ATTR)}. Kontūras – GRPK (SSVA, CC BY 4.0).</p>`);
        return true;
      }
    };
  };
})();
