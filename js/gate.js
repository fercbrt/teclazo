'use strict';

// Teclazo necesita un teclado físico. En móviles y tablets se tapa el juego con un aviso, en
// español o en inglés según el idioma del navegador, que invita a jugar desde un ordenador. Quien
// tenga un teclado conectado (una tablet con funda-teclado, por ejemplo) puede seguir igualmente.
(() => {
  const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  const mobile = navigator.userAgentData?.mobile === true || /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (!touchOnly && !mobile) return;
  try {
    if (sessionStorage.getItem('teclazo.gate') === 'skip') return;
  } catch {}

  const TEXT = {
    es: {
      title: 'Se juega con teclado',
      body: 'Teclazo es un juego de mecanografía: para derribar las naves hay que escribir sus palabras en un teclado físico. Entra desde un ordenador para jugar.',
      skip: 'Tengo un teclado conectado: jugar igualmente',
    },
    en: {
      title: 'Keyboard required',
      body: 'Teclazo is a typing game: you shoot down the ships by typing their words on a physical keyboard. Visit from a computer to play.',
      skip: 'I have a keyboard connected: play anyway',
    },
  };
  const lang = (navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en';
  const T = TEXT[lang];

  const gate = document.getElementById('gate');
  gate.lang = lang;
  gate.querySelector('.gate-title').textContent = T.title;
  gate.querySelector('.gate-body').textContent = T.body;
  const skip = gate.querySelector('.gate-skip');
  skip.textContent = T.skip;
  skip.addEventListener('click', () => {
    try {
      sessionStorage.setItem('teclazo.gate', 'skip');
    } catch {}
    gate.hidden = true;
  });
  gate.hidden = false;
})();
