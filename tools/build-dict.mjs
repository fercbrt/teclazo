// Genera los diccionarios del juego: js/dict-es.js y js/dict-en.js.
// Uso: node tools/build-dict.mjs [es] [en]   (sin argumentos, los dos)
//
// Cada idioma tiene sus reglas y sus fuentes en tools/dict-<idioma>.mjs; las fuentes que hay que
// descargar se guardan en src/ la primera vez.

import { buildEs } from './dict-es.mjs';
import { buildEn } from './dict-en.mjs';

const builders = { es: buildEs, en: buildEn };
const langs = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(builders);

for (const lang of langs) {
  if (!builders[lang]) {
    console.error(`Idioma desconocido: ${lang} (hay: ${Object.keys(builders).join(', ')})`);
    process.exit(1);
  }
  console.log(`\n=== ${lang} ===`);
  await builders[lang]();
}
