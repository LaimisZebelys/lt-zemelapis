// Telefone: paruošti failai (ZIP, DXF, IFC…) nesiunčiami aklai į „Atsisiuntimus“ – parodomas langelis „Siųsti sau“ (sistemos dalinimosi
// meniu: Paštas, Gmail, Drive, iCloud, Messenger…), „Atsisiųsti“ ir „Tęsti kompiuteryje“ (nuoroda, atidaranti tą patį sklypą ir paketą).
// Nuoroda: ?kad=1901/0123:0456&pkg=design arba ?g=<užkoduotas poligonas>&nm=…&pkg=design (savam plotui).
(function () {
  const isPhone = () => matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 820;
  const realDl = (doc, name, blob) => {
    const url = URL.createObjectURL(blob), a = Object.assign(doc.createElement('a'), { href: url, download: name });
    doc.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const mb = b => b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toLocaleString('lt-LT', { maximumFractionDigits: 1 }) + ' MB';
  const escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- poligono kodavimas nuorodai (Google polyline, 1e6) ----------
  const enc = (pts) => { let o = '', px = 0, py = 0; const e = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { o += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } o += String.fromCharCode(v + 63); };
    for (const [x, y] of pts) { const X = Math.round(x * 1e6), Y = Math.round(y * 1e6); e(Y - py); e(X - px); px = X; py = Y; } return o; };
  const dec = (s) => { const pts = []; let i = 0, x = 0, y = 0; const d = () => { let r = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
    while (i < s.length) { y += d(); x += d(); pts.push([x / 1e6, y / 1e6]); } return pts; };
  // žiedai skiriami „~“, poligonai – „!“
  const encGeom = g => { const P = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : null; if (!P) return null; return P.map(p => p.map(r => enc(r)).join('~')).join('!'); };
  const decGeom = s => { const P = s.split('!').map(p => p.split('~').map(dec)); return P.length === 1 ? { type: 'Polygon', coordinates: P[0] } : { type: 'MultiPolygon', coordinates: P }; };

  const SITE = location.origin + location.pathname;
  function continueUrl({ type, props = {}, feature, name }) {
    const p = new URLSearchParams();
    if (props.cadastral_number) p.set('kad', props.cadastral_number);
    else if (feature?.geometry) { let g = feature.geometry; let s = encGeom(g);
      if (s && s.length > 3500 && window.turf) { for (const t of [0.000005, 0.00001, 0.00003, 0.0001]) { s = encGeom(turf.simplify(turf.feature(g), { tolerance: t, highQuality: true }).geometry); if (s.length <= 3500) break; } }
      if (!s || s.length > 3500) return null; p.set('g', s); if (name) p.set('nm', name.slice(0, 80)); }
    else return null;
    if (type) p.set('pkg', type);
    return SITE + '?' + p.toString().replace(/%2F/g, '/').replace(/%3A/g, ':');
  }
  // nuorodos siuntimas sau: sistemos dalinimosi meniu, kitaip – kopijavimas ir laiškas
  async function sendLink(win, url, title) {
    const text = `${title} – atsidaryk kompiuteryje: ${url}`;
    if (win.navigator.share) { try { await win.navigator.share({ title, text: title + ' – atsidaryk kompiuteryje', url }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'abort'; } }
    try { await win.navigator.clipboard.writeText(url); } catch {}
    win.location.href = 'mailto:?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(text);
    return 'mail';
  }

  // ---------- langelis su paruoštais failais ----------
  const CSS = `#dlSheet{position:fixed;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:99999;background:#1f1e1c;color:#f3f0ea;border-radius:16px;padding:14px 14px 12px;box-shadow:0 10px 40px rgba(0,0,0,.45);font:14px/1.4 Inter,system-ui,sans-serif;max-height:70vh;overflow:auto}
#dlSheet h4{margin:0 34px 4px 0;font-size:16px} #dlSheet p{margin:4px 0 8px;color:#cfc9bf;font-size:13px} #dlSheet ul{margin:0 0 8px;padding-left:18px;font-size:13px;color:#e8e3da;word-break:break-all}
#dlSheet .b{display:block;width:100%;margin:6px 0 0;padding:12px;border-radius:11px;border:0;font:600 15px Inter,system-ui,sans-serif;cursor:pointer}
#dlSheet .b1{background:#e8b04b;color:#1d1c1a} #dlSheet .b2{background:#34322e;color:#f3f0ea} #dlSheet .x{position:absolute;top:8px;right:8px;width:34px;height:34px;border:0;border-radius:50%;background:#34322e;color:#f3f0ea;font-size:18px;cursor:pointer}`;
  function sheet(win, name, blob) {
    const d = win.document, q = (win.__dlq ||= []);
    q.push(new win.File([blob], name, { type: blob.type || 'application/octet-stream' }));
    if (!d.getElementById('dlSheetCss')) d.head.insertAdjacentHTML('beforeend', `<style id="dlSheetCss">${CSS}</style>`);
    let el = d.getElementById('dlSheet'); if (!el) { el = d.createElement('div'); el.id = 'dlSheet'; d.body.append(el); }
    const total = q.reduce((a, f) => a + f.size, 0);
    let canFiles = false; try { canFiles = !!win.navigator.canShare?.({ files: q }); } catch {}
    const cont = win.__ltContinue;
    el.innerHTML = `<button class="x" aria-label="Uždaryti">×</button><h4>${q.length > 1 ? `Paruošti ${q.length} failai` : 'Failas paruoštas'} · ${mb(total)}</h4>
      <ul>${q.map(f => `<li>${escH(f.name)}</li>`).join('')}</ul>
      <p>Telefone ${q.length > 1 ? 'šių failų' : 'šio failo'} (DXF, IFC, ZIP ir pan.) atidaryti nepavyks – nusiųsk sau ir atsidaryk kompiuteryje.</p>
      ${canFiles ? `<button class="b b1" data-a="share">Siųsti sau (paštas, Drive, iCloud…)</button>${total > 20 * 1048576 ? '<p>Paštui gali būti per didelis (> 20 MB) – rinkis Google Drive ar iCloud.</p>' : ''}`
        : `<p>Šis telefonas neleidžia tiesiogiai persiųsti tokio tipo failų. Atsisiuntus failas atsidurs „Atsisiuntimuose“ (Failai) – iš ten jį prisegsi prie laiško ar įkelsi į Google Drive.</p>`}
      ${cont ? `<button class="b ${canFiles ? 'b2' : 'b1'}" data-a="cont">Tęsti kompiuteryje (nusiųsti nuorodą)</button>` : ''}
      <button class="b b2" data-a="dl">Atsisiųsti į telefoną</button>`;
    const done = () => { win.__dlq = []; el.remove(); };
    el.onclick = async e => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (e.target.closest('.x')) return done(); if (!a) return;
      if (a === 'dl') { for (const f of q) realDl(d, f.name, f); done(); }
      else if (a === 'share') { try { await win.navigator.share({ files: q, title: q.length > 1 ? 'Failai iš lt-zemelapis.lt' : q[0].name, text: 'Failai iš lt-zemelapis.lt' }); done(); } catch (er) { if (er.name !== 'AbortError') { el.querySelector('p').textContent = 'Nepavyko pasidalinti: ' + (er.message || er.name) + '. Atsisiųsk į telefoną.'; } } }
      else if (a === 'cont') { await cont(); }
    };
  }
  // pakeičia įprastą atsisiuntimą: telefone – langelis tame lange, kuriame žmogus yra (paketo lange arba žemėlapyje)
  addEventListener('pointerdown', () => { window.__dlWin = window; }, true);
  window.ltHandoff = {
    isPhone, continueUrl, sendLink, decGeom, encGeom,
    download(name, content, type) {
      const blob = content instanceof Blob ? content : new Blob([content], { type });
      const lw = window.__dlWin, tw = lw && lw !== window && !lw.closed ? lw : window;   // langas, kurį žmogus palietė paskutinį
      if (!isPhone()) return realDl(tw.document, name, blob);
      sheet(tw, name, blob);
    }
  };
})();
