// Retai naudojami moduliai kraunami tik prireikus (3D/DXF eksportas, 2D planas): mažiau kodo atidarant svetainę.
(function () {
  const base = (document.currentScript?.src || '').replace(/lazy\.js.*$/, '');
  const FILES = { 'model-export': () => window.modelExport, plan2d: () => window.Plan2D };
  const loading = {};
  function load(name) {
    if (FILES[name]?.()) return Promise.resolve();
    return loading[name] ||= new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = base + name + '.js?v=' + (window.APP_V || '');
      s.onload = () => res(); s.onerror = () => { delete loading[name]; rej(new Error('nepavyko įkelti ' + name)); };
      document.head.append(s);
    });
  }
  window.ltLazy = { need: (...names) => Promise.all(names.map(load)) };
})();
