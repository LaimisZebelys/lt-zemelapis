// Brėžinių failai: KML, KMZ (ZIP su KML ir paveikslėliais) ir GeoJSON.
// Formatas suderinamas su Google Earth; mūsų papildomi nustatymai (raštas, linijos tipas, aprašymas) – ExtendedData.
(function () {
  // ---------- ZIP ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const enc = new TextEncoder(), dec = new TextDecoder();

  // be glaudinimo (STORE) – paveikslėliai jau suspausti, o KML mažas
  function zip(files) { // [{name, data: Uint8Array}]
    const parts = [], central = []; let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), n = f.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + n;
    }
    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/vnd.google-earth.kmz' });
  }
  async function unzip(buf) { // → Map(name → Uint8Array)
    const b = new Uint8Array(buf), v = new DataView(buf);
    let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('ne ZIP failas');
    const count = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
    const out = new Map();
    for (let i = 0; i < count; i++) {
      const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true);
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const name = dec.decode(b.subarray(p + 46, p + 46 + nl));
      const start = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
      const raw = b.subarray(start, start + csize);
      if (method === 0) out.set(name, raw.slice());
      else if (method === 8) out.set(name, new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
      p += 46 + nl + xl + cl;
    }
    return out;
  }

  // ---------- spalvos ----------
  const hex2 = n => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
  const kmlColor = (hex, a = 1) => hex2(a * 255) + hex.slice(5, 7) + hex.slice(3, 5) + hex.slice(1, 3); // aabbggrr
  const parseColor = s => { s = (s || '').trim().replace(/^#/, ''); if (s.length !== 8) return null; return { hex: '#' + s.slice(6, 8) + s.slice(4, 6) + s.slice(2, 4), a: parseInt(s.slice(0, 2), 16) / 255 }; };
  const xe = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cdata = s => '<![CDATA[' + String(s).replace(/]]>/g, ']]]]><![CDATA[>') + ']]>';
  const htmlEsc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const coords = cs => cs.map(c => `${+c[0].toFixed(7)},${+c[1].toFixed(7)},0`).join(' ');
  function geomKml(g) {
    if (g.type === 'Point') return `<Point><coordinates>${coords([g.coordinates])}</coordinates></Point>`;
    if (g.type === 'LineString') return `<LineString><tessellate>1</tessellate><coordinates>${coords(g.coordinates)}</coordinates></LineString>`;
    if (g.type === 'MultiPolygon') return `<MultiGeometry>${g.coordinates.map(c => geomKml({ type: 'Polygon', coordinates: c })).join('')}</MultiGeometry>`;
    const [outer, ...holes] = g.coordinates;
    return `<Polygon><tessellate>1</tessellate><outerBoundaryIs><LinearRing><coordinates>${coords(outer)}</coordinates></LinearRing></outerBoundaryIs>${holes.map(h => `<innerBoundaryIs><LinearRing><coordinates>${coords(h)}</coordinates></LinearRing></innerBoundaryIs>`).join('')}</Polygon>`;
  }
  const dataUrlBytes = u => { const s = atob(u.slice(u.indexOf(',') + 1)); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  const extOf = u => (/^data:image\/(\w+)/.exec(u)?.[1] || 'jpg').replace('jpeg', 'jpg');

  // items – mūsų brėžiniai; withImages – KMZ (paveikslėliai files/ aplanke)
  function toKml(items, title, withImages) {
    const files = []; let n = 0;
    const marks = items.map(it => {
      const s = it.style, id = 's' + (++n);
      const imgs = withImages ? (it.images || []).map((im, i) => { const name = `files/${id}-${i + 1}.${extOf(im.data)}`; files.push({ name, data: dataUrlBytes(im.data) }); return name; }) : [];
      const html = (it.desc ? htmlEsc(it.desc).replace(/\n/g, '<br>') : '') + imgs.map(src => `<br><img src="${src}" width="400">`).join('');
      const fillOn = s.pattern !== 'none';
      return {
        style: `<Style id="${id}"><LineStyle><color>${kmlColor(s.stroke)}</color><width>${s.width}</width></LineStyle>` +
          `<PolyStyle><color>${kmlColor(s.fill, fillOn ? s.fillOpacity : 0)}</color><fill>${fillOn ? 1 : 0}</fill><outline>1</outline></PolyStyle>` +
          `<IconStyle><color>${kmlColor(s.stroke)}</color><scale>${+(s.size / 8).toFixed(2)}</scale><Icon><href>https://maps.google.com/mapfiles/kml/shapes/placemark_circle.png</href></Icon></IconStyle></Style>`,
        mark: `<Placemark><name>${xe(it.name)}</name><visibility>${it.visible === false ? 0 : 1}</visibility>` +
          (html ? `<description>${cdata(html)}</description>` : '') + `<styleUrl>#${id}</styleUrl>` +
          `<ExtendedData><Data name="ltz_style"><value>${xe(JSON.stringify(s))}</value></Data>` + (it.desc ? `<Data name="ltz_desc"><value>${xe(it.desc)}</value></Data>` : '') + `</ExtendedData>` +
          geomKml(it.geometry) + `</Placemark>`
      };
    });
    const kml = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xe(title)}</name>\n` +
      marks.map(m => m.style).join('\n') + '\n<Folder><name>' + xe(title) + '</name>\n' + marks.map(m => m.mark).join('\n') + '\n</Folder></Document></kml>\n';
    return { kml, files };
  }
  function toKmz(items, title) {
    const { kml, files } = toKml(items, title, true);
    return zip([{ name: 'doc.kml', data: enc.encode(kml) }, ...files]);
  }

  // ---------- skaitymas ----------
  const kids = (el, tag) => [...el.children].filter(c => c.localName === tag);
  const kid = (el, tag) => kids(el, tag)[0];
  const txt = (el, tag) => (tag ? kid(el, tag) : el)?.textContent?.trim() ?? '';
  const parseCoords = s => s.trim().split(/\s+/).map(t => t.split(',').map(Number)).filter(c => c.length >= 2 && !isNaN(c[0]) && !isNaN(c[1])).map(c => [c[0], c[1]]);
  const closeRing = r => (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) ? [...r, r[0]] : r);
  function geoms(el) {
    const out = [];
    for (const c of el.children) {
      const t = c.localName;
      if (t === 'Point') { const p = parseCoords(txt(c, 'coordinates'))[0]; if (p) out.push({ type: 'Point', coordinates: p }); }
      else if (t === 'LineString') { const cs = parseCoords(txt(c, 'coordinates')); if (cs.length > 1) out.push({ type: 'LineString', coordinates: cs }); }
      else if (t === 'LinearRing') { const cs = closeRing(parseCoords(txt(c, 'coordinates'))); if (cs.length > 3) out.push({ type: 'Polygon', coordinates: [cs] }); }
      else if (t === 'Polygon') {
        const ring = b => closeRing(parseCoords(b.getElementsByTagNameNS('*', 'coordinates')[0]?.textContent || ''));
        const outer = kid(c, 'outerBoundaryIs'); if (!outer) continue;
        const rings = [ring(outer), ...kids(c, 'innerBoundaryIs').map(ring)].filter(r => r.length > 3);
        if (rings.length) out.push({ type: 'Polygon', coordinates: rings });
      }
      else if (t === 'MultiGeometry') out.push(...geoms(c));
    }
    return out;
  }
  function styleFrom(st, base) {
    const s = { ...base };
    if (!st) return s;
    const ls = kid(st, 'LineStyle'), ps = kid(st, 'PolyStyle'), is = kid(st, 'IconStyle');
    if (ls) { const c = parseColor(txt(ls, 'color')); if (c) s.stroke = c.hex; const w = parseFloat(txt(ls, 'width')); if (w > 0) s.width = w; }
    if (ps) {
      const c = parseColor(txt(ps, 'color')); if (c) { s.fill = c.hex; s.fillOpacity = +c.a.toFixed(2); }
      if (txt(ps, 'fill') === '0') s.pattern = 'none';
      if (txt(ps, 'outline') === '0') s.width = 0;
    }
    if (is) { const c = parseColor(txt(is, 'color')); if (c) s.stroke = c.hex; const sc = parseFloat(txt(is, 'scale')); if (sc > 0) s.size = Math.round(sc * 8); }
    return s;
  }
  const mimeOf = n => 'image/' + ({ jpg: 'jpeg', jpeg: 'jpeg', png: 'png', gif: 'gif', webp: 'webp' }[n.split('.').pop().toLowerCase()] || 'jpeg');
  const toDataUrl = (bytes, name) => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(new Blob([bytes], { type: mimeOf(name) })); });

  // → [{name, desc, geometry, style, visible, images}]
  async function parseKml(text, files, defStyle) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('netinkamas KML');
    const all = tag => [...doc.getElementsByTagNameNS('*', tag)];
    const styles = {}; all('Style').forEach(s => { const id = s.getAttribute('id'); if (id) styles['#' + id] = s; });
    const maps = {}; all('StyleMap').forEach(m => { const id = m.getAttribute('id'); const p = kids(m, 'Pair').find(p => txt(p, 'key') === 'normal'); if (id && p) maps['#' + id] = txt(p, 'styleUrl'); });
    const resolve = u => styles[maps[u] || u] || styles['#' + (maps[u] || u).split('#').pop()];
    const out = [];
    for (const pm of all('Placemark')) {
      const ext = {}; pm.getElementsByTagNameNS('*', 'Data').length && [...pm.getElementsByTagNameNS('*', 'Data')].forEach(d => ext[d.getAttribute('name')] = txt(d, 'value'));
      let style = styleFrom(resolve(txt(pm, 'styleUrl')), defStyle);
      style = styleFrom(kid(pm, 'Style'), style);
      if (ext.ltz_style) try { style = { ...style, ...JSON.parse(ext.ltz_style) }; } catch {}
      const rawDesc = txt(pm, 'description');
      const images = [];
      if (files) for (const m of rawDesc.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) {
        const b = files.get(m[1]) || files.get(decodeURIComponent(m[1]));
        if (b) images.push({ id: 'i' + Math.random().toString(36).slice(2, 9), name: m[1].split('/').pop(), data: await toDataUrl(b, m[1]) });
      }
      const desc = ext.ltz_desc ?? (rawDesc ? new DOMParser().parseFromString(rawDesc.replace(/<br\s*\/?>/gi, '\n'), 'text/html').body.textContent.trim() : '');
      const gs = geoms(pm); const name = txt(pm, 'name');
      gs.forEach((g, i) => out.push({ name: gs.length > 1 ? `${name || 'Objektas'} (${i + 1})` : name, desc, geometry: g, style, visible: txt(pm, 'visibility') !== '0', images: i ? [] : images }));
    }
    return out;
  }
  async function readFile(file, defStyle) {
    const n = file.name.toLowerCase(), buf = await file.arrayBuffer();
    const isZip = new Uint8Array(buf, 0, 2)[0] === 0x50 && new Uint8Array(buf, 0, 2)[1] === 0x4b;
    if (n.endsWith('.kmz') || isZip) {
      const files = await unzip(buf);
      const kmlName = files.has('doc.kml') ? 'doc.kml' : [...files.keys()].find(k => k.toLowerCase().endsWith('.kml'));
      if (!kmlName) throw new Error('KMZ faile nėra KML');
      return parseKml(dec.decode(files.get(kmlName)), files, defStyle);
    }
    const text = dec.decode(buf);
    if (n.endsWith('.kml') || /^\s*(<\?xml|<kml)/.test(text)) return parseKml(text, null, defStyle);
    // GeoJSON
    const fc = JSON.parse(text); const out = [];
    const flat = g => !g ? [] : g.type === 'GeometryCollection' ? g.geometries.flatMap(flat) : g.type.startsWith('Multi') ? g.coordinates.map(c => ({ type: g.type.slice(5), coordinates: c })) : [g];
    for (const f of fc.type === 'FeatureCollection' ? fc.features : fc.type === 'Feature' ? [fc] : [{ geometry: fc, properties: {} }]) {
      const p = f.properties || {}; const gs = flat(f.geometry).filter(g => ['Point', 'LineString', 'Polygon'].includes(g.type));
      gs.forEach((g, i) => out.push({ name: (p.name || '') + (gs.length > 1 ? ` (${i + 1})` : ''), desc: p.desc || p.description || '', geometry: g,
        style: { ...defStyle, ...(p.style || {}) }, visible: p.visible !== false, images: [] }));
    }
    return out;
  }

  window.KMLIO = { toKml: (items, title) => toKml(items, title, false).kml, toKmz, readFile, zip, unzip };
})();
