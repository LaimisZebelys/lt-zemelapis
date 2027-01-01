// Kalbos perjungimas LT / EN. Angliškai verčiamas tik sąsajos tekstas (meniu, mygtukai, legendos, dažniausios kortelių eilutės)
// pagal žodyną i18n-en.js – tiksliu teksto atitikmeniu, taip pat ir vėliau programos sukurtiems elementams (MutationObserver).
(function () {
  const q = new URLSearchParams(location.search).get('lang');
  let lang = 'lt'; try { lang = q || localStorage.getItem('ltz-lang') || 'lt'; if (q) localStorage.setItem('ltz-lang', q); } catch { }
  lang = lang === 'en' ? 'en' : 'lt';
  window.LTZ_LANG = lang;
  const me = document.currentScript?.src || '';

  function button() {
    const share = document.getElementById('shareBtn'); if (!share || document.getElementById('langBtn')) return;
    const b = document.createElement('button'); b.id = 'langBtn'; b.className = 'lang-btn'; b.type = 'button';
    b.textContent = lang === 'en' ? 'LT' : 'EN';
    b.title = lang === 'en' ? 'Perjungti į lietuvių kalbą' : 'Switch to English';
    b.setAttribute('aria-label', b.title); b.setAttribute('translate', 'no');
    b.onclick = () => {
      try { localStorage.setItem('ltz-lang', lang === 'en' ? 'lt' : 'en'); } catch { }
      const u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u.toString());
    };
    share.before(b);
  }

  function start(D) {
    document.documentElement.lang = 'en';
    const ATTR = ['title', 'aria-label', 'placeholder'];
    const RX = window.I18N_EN_RX || [];
    const tr = s => { const t = s.replace(/\s+/g, ' ').trim(); if (!t) return null;
      if (D[t]) return s.replace(t.length === s.trim().length ? s.trim() : t, D[t]);
      for (const [r, v] of RX) if (r.test(t)) return s.replace(s.trim(), t.replace(r, v));
      return null; };
    const doText = n => { const p = n.parentElement; if (!p || p.closest('script,style,textarea,[translate=no]')) return; const v = n.nodeValue; if (!v || v.length > 600) return; const r = tr(v); if (r != null && r !== v) n.nodeValue = r; };
    const doEl = el => { for (const a of ATTR) { const v = el.getAttribute?.(a); if (v) { const t = D[v.trim()]; if (t) el.setAttribute(a, t); } } };
    const walk = root => {
      if (root.nodeType === 3) { doText(root); return; }
      if (root.nodeType !== 1) return;
      doEl(root);
      root.querySelectorAll?.('[title],[aria-label],[placeholder]').forEach(doEl);
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) doText(w.currentNode);
    };
    walk(document.body);
    let pend = new Set(), raf = 0;
    const flush = () => { raf = 0; const s = pend; pend = new Set(); for (const n of s) if (n.isConnected) walk(n); };
    new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'childList') m.addedNodes.forEach(n => pend.add(n));
        else if (m.type === 'characterData') pend.add(m.target);
        else if (m.type === 'attributes') pend.add(m.target);
      }
      if (!raf) raf = requestAnimationFrame(flush);
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  }

  const ready = f => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', f) : f();
  ready(button);
  if (lang !== 'en') return;
  const s = document.createElement('script'); s.src = me.replace(/i18n\.js/, 'i18n-en.js');
  s.onload = () => ready(() => start(window.I18N_EN || {}));
  document.head.append(s);
})();
