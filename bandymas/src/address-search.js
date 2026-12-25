// Adresų paieška: Registrų centro adresų registras (INSPIRE AD), rodyklė data/adresai/ (žr. scripts/adresai.py).
// Pavadinimai įkeliami tik atidarius paiešką; namų numeriai – iš nedidelių dalių pagal gatvės kodą.
window.AddressSearch = function ({ map, esc, showCard, pointRows, button }) {
  const BASE = new URL('data/adresai/', document.baseURI).href;
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.,;()"„“]/g, ' ').replace(/\s+/g, ' ').trim();
  // linksnių galūnės: „Kaunas“ randa „Kauno m.“, „Vilnius“ – „Vilniaus m.“, „Apikartai“ – „Apikartų k.“
  const ENDS = ['iaus', 'ius', 'aus', 'iai', 'ai', 'iu', 'io', 'ia', 'os', 'es', 'as', 'is', 'ys', 'us', 'u', 'a', 'e', 'o', 'i', 'y'];
  const stem = w => { if (w.length < 5) return w; for (const e of ENDS) if (w.endsWith(e) && w.length - e.length >= 3) return w.slice(0, -e.length); return w; };
  const hit = (t, ws) => { const st = stem(t); return ws.some(w => w.startsWith(t) || (st !== t && w.startsWith(st))); };
  const box = document.createElement('div');
  box.id = 'addrBox'; box.hidden = true;
  box.innerHTML = `<div class="srch-tabs" role="tablist"><button data-m="addr" class="on" role="tab">Adresas</button><button data-m="cad" role="tab">Kadastro nr.</button></div><div class="srch-row"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
    <input type="search" id="addrQ" placeholder="Adresas, gatvė ar gyvenvietė, pvz. Laisvės al. 50 Kaunas" autocomplete="off" spellcheck="false" aria-label="Adreso paieška">
    <button class="iconbtn" id="addrX" aria-label="Uždaryti paiešką">×</button></div>
    <ul id="addrRes" role="listbox"></ul><p class="srch-note" id="addrNote"></p>`;
  document.body.appendChild(box);
  const q = box.querySelector('#addrQ'), ul = box.querySelector('#addrRes'), note = box.querySelector('#addrNote');
  // paieškos būdas: adresas arba kadastro numeris (įvedus numerį – persijungia savaime)
  const PH = { addr: 'Adresas, gatvė ar gyvenvietė, pvz. Laisvės al. 50 Kaunas', cad: 'Kadastro numeris, pvz. 1901/0123:456' };
  let mode = 'addr';
  const setMode = m => { mode = m; box.querySelectorAll('.srch-tabs button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); q.placeholder = PH[m]; q.inputMode = m === 'cad' ? 'numeric' : 'text'; };
  box.querySelectorAll('.srch-tabs button').forEach(b => b.onclick = () => { setMode(b.dataset.m); cur = []; ul.innerHTML = ''; note.textContent = ''; q.focus(); if (q.value.trim()) q.dispatchEvent(new Event('input')); });
  // 4400/0123:456, 4400-0123-456, 4400 0123 456, 440001230456
  const parseCad = s => { const t = s.trim(); let m = t.match(/^(\d{4})\s*[\/\-\s]\s*(\d{1,4})\s*[:\-\s\/]\s*(\d{1,4})$/) || t.match(/^(\d{4})(\d{4})(\d{4})$/);
    return m ? { v: m[1], b: m[2].padStart(4, '0'), n: +m[3] } : null; };
  const looksCad = s => /^\d{4}\s*[\/\-]\s*\d/.test(s.trim()) || /^\d{12}$/.test(s.trim());
  const cadShard = {};
  const getCad = v => cadShard[v] || (cadShard[v] = fetch(new URL('data/kadastras/' + v + '.txt', document.baseURI).href).then(r => r.ok ? r.text() : '').catch(() => { delete cadShard[v]; return ''; }));
  async function findCad(c) {
    const txt = await getCad(c.v); if (!txt) return { err: `Kadastro vietovės ${c.v} nerasta. Patikrink pirmus 4 skaitmenis.` };
    const lines = txt.split('\n'), [bx, by] = lines[0].split(' ').map(Number);
    const ln = lines.find(l => l.startsWith(c.b + ' '));
    if (!ln) return { err: `Vietovėje ${c.v} bloko ${c.b} nerasta.` };
    let nr = 0, near = null;
    for (const t of ln.split(' ').slice(1)) { const [d, dx, dy] = t.split(',').map(Number); nr += d;
      if (nr === c.n) return { ll: [(bx + dx) / 1e4, (by + dy) / 1e4] };
      if (!near || Math.abs(nr - c.n) < Math.abs(near - c.n)) near = nr; }
    return { err: `Sklypo ${c.v}/${c.b}:${String(c.n).padStart(4, '0')} rodyklėje nėra` + (near != null ? ` (artimiausias bloke – :${String(near).padStart(4, '0')}).` : '.') };
  }
  function cadRender() {
    const c = parseCad(q.value);
    if (!c) { cur = []; ul.innerHTML = ''; note.textContent = q.value.trim() ? 'Formatas: 4 skaitmenys (vietovė) / blokas : sklypo nr., pvz. 1901/0123:456.' : ''; return; }
    const lab = `${c.v}/${c.b}:${String(c.n).padStart(4, '0')}`;
    cur = [{ cad: c, lab }]; sel = 0;
    ul.innerHTML = `<li role="option" data-i="0" class="on"><b>Sklypas ${esc(lab)}</b><small>Kadastro numeris · Enter – rasti žemėlapyje</small></li>`; note.textContent = '';
  }
  async function goCad(r) {
    note.textContent = 'Ieškoma…';
    const f = await findCad(r.cad);
    if (f.err) { note.textContent = f.err + (/^\d{12}$/.test(q.value.trim()) ? ' Jei tai unikalus numeris – įvesk kadastro numerį (jis yra registro išraše).' : ''); return; }
    note.textContent = '';
    if (!marker) { const el = document.createElement('div'); el.className = 'addr-pin'; marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }); }
    marker.setLngLat(f.ll).addTo(map);
    window.ltOpenParcelAt?.(f.ll, { cad: r.lab, label: 'Rasta pagal kadastro nr. ' + esc(r.lab) });
    if (window.innerWidth <= 700) close();
  }
  let D = null, loading = null, idx = [], shard = {}, marker = null, sel = -1, cur = [];
  function load() {
    if (loading) return loading;
    note.textContent = 'Įkeliamas adresų registras…';
    loading = fetch(BASE + 'vardai.json').then(r => r.json()).then(d => {
      D = d; const G = new Map(d.gyv.map(g => [g[0], g]));
      for (const g of d.gyv) { const mun = d.sav[g[2]] || ''; idx.push({ t: 'v', code: g[0], name: g[1], sub: mun, w: norm(g[1] + ' ' + mun).split(' '), gw: norm(g[1]).split(' '), n: g[3], x: g[4] / 1e5, y: g[5] / 1e5, nr: g[6] }); }
      for (const s of d.gat) { const g = G.get(s[2]); if (!g) continue; const mun = d.sav[g[2]] || '';
        idx.push({ t: 's', code: s[0], name: s[1], sub: g[1] + (mun && !mun.startsWith(g[1].split(' ')[0]) ? ', ' + mun : ''), w: norm(s[1] + ' ' + g[1] + ' ' + mun).split(' '), sw: norm(s[1]).split(' '), gw: norm(g[1]).split(' '), n: s[3], nr: 1 }); }
      note.textContent = ''; return d;
    }).catch(() => { note.textContent = 'Adresų rodyklės įkelti nepavyko.'; loading = null; });
    return loading;
  }
  const getShard = i => shard[i] || (shard[i] = fetch(BASE + 's/' + i + '.json').then(r => r.json()));
  function parse(s) {
    const toks = norm(s).split(' ').filter(Boolean); let nr = null;
    for (let i = toks.length - 1; i >= 0; i--) if (/^\d+[a-z]?$/.test(toks[i]) && toks.length > 1) { nr = toks.splice(i, 1)[0]; break; }
    return { toks, nr };
  }
  function search(s) {
    const { toks, nr } = parse(s); if (!toks.length) return [];
    const out = [];
    for (const e of idx) {
      if (nr && !e.nr) continue;
      let ok = true, inName = 0, inSett = 0;
      for (const t of toks) { if (!hit(t, e.w)) { ok = false; break; } if (hit(t, e.sw || e.gw)) inName++; else if (hit(t, e.gw)) inSett++; }
      if (!ok) continue;
      const first = hit(toks[0], [(e.sw || e.gw)[0]]) ? 1 : 0;
      out.push({ e, nr, s: inName * 10 + inSett * 6 + first * 5 + Math.log10(e.n + 1) + (nr ? (e.t === 's' ? 3 : 0) : (e.t === 'v' ? 4 : 0)) });
    }
    out.sort((a, b) => b.s - a.s); return out.slice(0, 8);
  }
  function render() {
    ul.innerHTML = cur.map((r, i) => `<li role="option" data-i="${i}" class="${i === sel ? 'on' : ''}"><b>${esc(r.e.name)}${r.nr ? ' ' + esc(r.nr.toUpperCase()) : ''}</b><small>${esc(r.e.sub)}${r.e.t === 'v' ? ` · ${r.e.n} adr.` : ''}</small></li>`).join('');
    note.textContent = q.value.trim() && !cur.length && D ? 'Nieko nerasta. Pabandyk be trumpinių arba su gyvenvietės pavadinimu.' : '';
  }
  let tmr = 0;
  q.addEventListener('input', () => { clearTimeout(tmr);
    if (mode === 'addr' && looksCad(q.value)) setMode('cad');
    if (mode === 'cad') { tmr = setTimeout(cadRender, 80); return; }
    tmr = setTimeout(async () => { await load(); cur = search(q.value); sel = cur.length ? 0 : -1; render(); }, 120); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!cur.length) return; sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + cur.length) % cur.length; render(); e.preventDefault(); }
    else if (e.key === 'Enter') { if (mode === 'cad') { clearTimeout(tmr); cadRender(); } if (cur[sel]) go(cur[sel]); e.preventDefault(); }
    else if (e.key === 'Escape') close();
  });
  ul.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li && cur[+li.dataset.i]) go(cur[+li.dataset.i]); });
  box.querySelector('#addrX').onclick = close;
  async function go(r) {
    if (r.cad) return goCad(r);
    const e = r.e;
    if (e.t === 'v' && !r.nr) return place(e.x, e.y, e.name, e.sub, null, 13.5, e.n + ' adresų');
    const key = (e.t === 's' ? 's' : 'v') + e.code;
    const rows = (await getShard(e.code % D.n))[key] || [];
    if (!rows.length) { note.textContent = 'Adresų nerasta.'; return; }
    let hit = null;
    let near = '';
    if (r.nr) {
      const n = r.nr.toLowerCase(), num = parseInt(n);
      hit = rows.find(a => a[0].toLowerCase() === n) || rows.find(a => new RegExp('^' + num + '\\D').test(a[0].toLowerCase()) && !/\d/.test(n.slice(String(num).length)));
      if (!hit) { const c = rows.filter(a => !isNaN(parseInt(a[0]))).sort((a, b) => Math.abs(parseInt(a[0]) - num) - Math.abs(parseInt(b[0]) - num))[0];
        if (c) { hit = c; near = `Numerio ${r.nr.toUpperCase()} registre nėra – rodomas artimiausias: ${c[0]}.`; } }
    }
    if (!hit) { // visa gatvė: centras ir mastelis pagal namus
      const xs = rows.map(a => a[1] / 1e5), ys = rows.map(a => a[2] / 1e5);
      map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 80, maxZoom: 17 });
      note.textContent = r.nr ? `Numerio ${r.nr.toUpperCase()} nerasta – parodyta visa gatvė.` : '';
      list(e, rows); return;
    }
    const nm = e.t === 's' ? e.name + ' ' + hit[0] : e.name + ' ' + hit[0];
    place(hit[1] / 1e5, hit[2] / 1e5, nm, e.sub, hit[3], 17.5, null, near);
  }
  function list(e, rows) {
    ul.innerHTML = `<li class="srch-head">${esc(e.name)} – ${rows.length} adr.</li>` + rows.slice(0, 400).map((a, i) => `<li class="srch-nr" data-k="${i}">${esc(a[0])}</li>`).join('');
    ul.onclick = ev => { const li = ev.target.closest('li.srch-nr'); if (!li) return; const a = rows[+li.dataset.k]; place(a[1] / 1e5, a[2] / 1e5, e.name + ' ' + a[0], e.sub, a[3], 17.5); };
    cur = [];
  }
  function place(x, y, title, sub, post, z, extra, warn) {
    if (!marker) { const el = document.createElement('div'); el.className = 'addr-pin'; marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }); }
    marker.setLngLat([x, y]).addTo(map);
    // konkretus namas → atidaroma jo sklypo kortelė (su paketais, 3D ir kt.); gyvenvietė ar gatvė – tik adreso kortelė
    if (z >= 17 && window.ltOpenParcelAt) {
      window.ltOpenParcelAt([x, y], { zoom: z, label: `Adresas: <b>${esc(title)}</b>, ${esc(sub)}${post ? ' · LT-' + String(post).padStart(5, '0') : ''}${warn ? `<br><small>${esc(warn)}</small>` : ''}`,
        onFail: () => setTimeout(() => showCard(`<p class="eyebrow">Adresas</p><h3>${esc(title)}</h3><p class="muted">${esc(sub)}</p><p class="hint">Sklypo šioje vietoje nerasta – galbūt adresas yra ant valstybinės žemės be suformuoto sklypo.</p>${pointRows({ lng: x, lat: y })}`), 50) });
      if (window.innerWidth <= 700) close(); return;
    }
    map.flyTo({ center: [x, y], zoom: Math.max(map.getZoom(), z), speed: 1.6 });
    showCard(`<p class="eyebrow">Adresas</p><h3>${esc(title)}</h3><p class="muted">${esc(sub)}${post ? ' · LT-' + String(post).padStart(5, '0') : ''}${extra ? ' · ' + esc(extra) : ''}</p>${warn ? `<p class="hint">${esc(warn)}</p>` : ''}${pointRows({ lng: x, lat: y })}
      <p class="note">Šaltinis: Registrų centro adresų registras (INSPIRE, ${'2026-11'}).</p>`);
    if (window.innerWidth <= 700) close();
  }
  function open(m) { if (m === 'addr' || m === 'cad') setMode(m); box.hidden = false; button?.setAttribute('aria-pressed', 'true'); q.focus(); q.select(); load(); }
  function close() { box.hidden = true; button?.setAttribute('aria-pressed', 'false'); }
  if (button) button.onclick = e => { e.stopPropagation(); box.hidden ? open() : close(); };
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); open(); } });
  // pasirinkto adreso smeigtukas dingsta, kai paspaudžiama kitur žemėlapyje
  map.on('click', e => { if (e.originalEvent?.type) marker?.remove(); });
  // kitiems moduliams: kadastro numeris → vieta ({ ll, lab } arba { err })
  const findCadStr = async str => { const c = parseCad(str); if (!c) return { err: 'Netinkamas kadastro numerio formatas.' }; const lab = `${c.v}/${c.b}:${String(c.n).padStart(4, '0')}`; return { ...(await findCad(c)), lab }; };
  return { open, close, clearMarker: () => marker?.remove(), findCad: findCadStr };
};
