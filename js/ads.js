'use strict';

// Carga los anuncios laterales de AdSense. Sólo lo incluye en la página tools/build-site.mjs, y
// sólo si ads.config.json tiene editor y bloques de anuncios.
//
// Los bloques sólo se piden cuando se ven (mismo media query que .ad en css/style.css): pedir un
// anuncio para un hueco oculto da error. Si la ventana se agranda después, se piden entonces.
(() => {
  const wide = matchMedia('(min-width: 1280px) and (min-height: 640px)');
  let loaded = false;

  function load() {
    if (loaded || !wide.matches) return;
    loaded = true;
    for (const _ of document.querySelectorAll('.ad ins.adsbygoogle')) {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    }
  }

  load();
  wide.addEventListener('change', load);
})();
