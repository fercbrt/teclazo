// Utilidades comunes para generar los diccionarios del juego (js/dict-<idioma>.js).

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MIN_LEN = 3;

// Las mismas funciones que usa el juego, para normalizar y clasificar las palabras igual que él
const game = vm.createContext({});
for (const f of ['util.js', 'keyboard.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), game);
}
export const { normWord, typableWith } = game;

// Devuelve la ruta del archivo, descargándolo antes si todavía no está en disco
export async function cached(url, file) {
  if (!fs.existsSync(file)) {
    console.log(`Descargando ${path.relative(ROOT, file)}…`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const res = await fetch(url);
    if (!res.ok) throw new Error(`No se pudo descargar ${url} (HTTP ${res.status})`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return file;
}

export function report(label, value) {
  console.log(label.padEnd(44) + String(value).padStart(7));
}

// Escribe js/dict-<lang>.js con las palabras agrupadas por longitud (sin contar tildes) y las
// listas de las que se escriben sólo con la mano izquierda o sólo con la derecha.
export function writeDict(lang, words, { source, contents }) {
  const byLen = {};
  const hands = { left: [], right: [] };
  for (const word of words) {
    const norm = normWord(word);
    (byLen[norm.length] ||= []).push(word);
    for (const hand of ['left', 'right']) if (typableWith(norm, hand)) hands[hand].push(word);
  }
  const lens = Object.keys(byLen).map(Number).sort((a, b) => a - b);
  const out = path.join(ROOT, 'js', `dict-${lang}.js`);

  fs.writeFileSync(out, `// Generado por tools/build-dict.mjs a partir de ${source}: no editar a mano.
// ${words.length} palabras de ${MIN_LEN} o más letras (${contents}),
// agrupadas por longitud sin contar tildes.
'use strict';

DICTS.${lang} = {
  byLen: {
${lens.map(l => `    ${l}: '${byLen[l].join(' ')}',`).join('\n')}
  },
  left: '${hands.left.join(' ')}',
  right: '${hands.right.join(' ')}',
};
`);

  report('Palabras finales:', words.length);
  report('   mano izquierda:', hands.left.length);
  report('   mano derecha:', hands.right.length);
  console.log(`Por longitud: ${lens.map(l => `${l}:${byLen[l].length}`).join(' ')}`);
  console.log(`→ ${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1048576).toFixed(1)} MB)`);
}
