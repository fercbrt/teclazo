// Español: a partir del diccionario de https://github.com/JorgeDuenasLerin/diccionario-espanol-txt
// (0_palabras_todas.txt, versión fijada en SRC_URL). Se descarga solo en src/ la primera vez.
//
// El diccionario trae las entradas (en singular) y, además, todas las formas conjugadas de cada
// verbo. Aquí se deja sólo lo que interesa para el juego: sustantivos, adjetivos, preposiciones,
// artículos, conjunciones e infinitivos. Fuera las conjugaciones, gerundios, participios,
// adverbios, pronombres, interjecciones y demás determinantes.
//
// La categoría de cada palabra sale del léxico de FreeLing (https://github.com/TALP-UPC/FreeLing),
// que da todas las lecturas posibles de cada forma con etiquetas EAGLES: "casa" es sustantivo y
// también forma de "casar", así que se queda. Se descarga sola en src/freeling/ la primera vez.
// Las palabras que FreeLing no conoce (verbos raros, voseo…) se deciden por su morfología.
//
// Además:
// - Sólo palabras sueltas en minúscula de 3 o más letras (fuera nombres propios, siglas,
//   locuciones y palabras con guion) y con una tilde como mucho.
// - Las grafías que sólo se distinguen por la tilde ("sabana"/"sábana") se juntan en una, porque
//   en el juego se teclean igual: gana la que va sin tilde y, si no la hay, la primera del archivo.

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, MIN_LEN, cached, report, writeDict } from './dict-common.mjs';

const SRC_URL = 'https://raw.githubusercontent.com/JorgeDuenasLerin/diccionario-espanol-txt/' +
  '8991d20020f8727a16220cc26c86f80a24ffe63f/data/archive/2024-05-22/0_palabras_todas.txt';
const SRC = path.join(ROOT, 'src', '0_palabras_todas.txt');
const FREELING_DIR = path.join(ROOT, 'src', 'freeling');
const FREELING_URL = 'https://raw.githubusercontent.com/TALP-UPC/FreeLing/master/data/es/dictionary/entries/';
const FREELING_FILES = ['MM.nom', 'MM.adj', 'MM.adv', 'MM.int', 'MM.tanc', 'MM.vaux', 'MM.verb'];

// Sustantivo, adjetivo, preposición, artículo, conjunción o infinitivo
const KEEP_TAG = /^(N|A|SP|DA|C|V.N)/;
const PARTICIPLE_TAG = /^V.P/;
const isPlural = t => (t[0] === 'N' && t[3] === 'P') || (t[0] === 'A' && t[4] === 'P');
// FreeLing etiqueta un/una/unos/unas como determinante indefinido; aquí cuentan como artículos
const ARTICLES = new Set(['el', 'la', 'lo', 'los', 'las', 'un', 'una', 'unos', 'unas']);

const noAcute = w => w.normalize('NFD').replace(/\u0301/g, '').normalize('NFC');
const bare = w => w.normalize('NFD').replace(/[\u0301\u0308]/g, '').normalize('NFC'); // sin tildes ni diéresis

// ---------------------------------------------------------------- FreeLing

async function loadFreeling() {
  const tags = new Map(); // forma → etiquetas de todas sus lecturas
  const pluralLemmas = new Set(); // plurales que son lema ("gafas", "víveres")
  for (const name of FREELING_FILES) {
    const file = await cached(FREELING_URL + name, path.join(FREELING_DIR, name));
    // Cada línea: forma lema etiqueta [lema etiqueta …]
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const [form, ...rest] = line.trim().split(/\s+/);
      if (!form || rest.length < 2) continue;
      let set = tags.get(form);
      if (!set) tags.set(form, (set = new Set()));
      for (let i = 0; i + 1 < rest.length; i += 2) {
        set.add(rest[i + 1]);
        if (rest[i] === form && isPlural(rest[i + 1])) pluralLemmas.add(form);
      }
    }
  }
  return { tags, pluralLemmas };
}

// ---------------------------------------------------------------- conjugaciones

// Terminaciones verbales regulares sin tildes, por conjugación: presente, pretéritos, futuro,
// condicional, subjuntivos, imperativo, voseo, gerundio y participio.
const ER_IR_COMMON = [
  'o', 'es', 'e', 'en', 'ia', 'ias', 'iamos', 'iais', 'ian', 'i', 'iste', 'io', 'imos', 'isteis', 'ieron',
  'a', 'as', 'amos', 'ais', 'an', 'iera', 'ieras', 'ieramos', 'ierais', 'ieran', 'iese', 'ieses',
  'iesemos', 'ieseis', 'iesen', 'iere', 'ieres', 'ieremos', 'iereis', 'ieren', 'iendo', 'ido',
  // leyó, oyera, huyendo
  'yo', 'yeron', 'yera', 'yeras', 'yeramos', 'yerais', 'yeran', 'yese', 'yeses', 'yesemos', 'yeseis',
  'yesen', 'yere', 'yeres', 'yeremos', 'yereis', 'yeren', 'yendo',
];
const ENDINGS = {
  ar: [
    'o', 'as', 'a', 'amos', 'ais', 'an', 'aba', 'abas', 'abamos', 'abais', 'aban', 'e', 'aste',
    'asteis', 'aron', 'are', 'aras', 'ara', 'aremos', 'areis', 'aran', 'aria', 'arias', 'ariamos',
    'ariais', 'arian', 'es', 'emos', 'eis', 'en', 'aramos', 'arais', 'ase', 'ases', 'asemos', 'aseis',
    'asen', 'ares', 'aren', 'ad', 'ando', 'ado',
  ],
  er: [...ER_IR_COMMON, 'emos', 'eis', 'ere', 'eras', 'era', 'eremos', 'ereis', 'eran', 'eria',
    'erias', 'eriamos', 'eriais', 'erian', 'ed'],
  ir: [...ER_IR_COMMON, 'is', 'ire', 'iras', 'ira', 'iremos', 'ireis', 'iran', 'iria', 'irias',
    'iriamos', 'iriais', 'irian', 'id',
    // -uir: incluyo, incluyan
    'yes', 'ye', 'yen', 'ya', 'yas', 'yamos', 'yais', 'yan'],
};

// Pretéritos (y subjuntivos que salen de ellos) sin la i tras j, ñ o ll: dijeron, bruñera, bulleron
const PRETERITE_NO_I = ['eron', 'era', 'eras', 'eramos', 'erais', 'eran', 'ese', 'eses', 'esemos', 'eseis',
  'esen', 'ere', 'eres', 'eremos', 'ereis', 'eren', 'endo'];
const PRETERITE = ['e', 'iste', 'o', 'imos', 'isteis', 'ieron', 'iera', 'ieras', 'ieramos', 'ierais', 'ieran',
  'iese', 'ieses', 'iesemos', 'ieseis', 'iesen', 'iere', 'ieres', 'ieremos', 'iereis', 'ieren', ...PRETERITE_NO_I];

// Raíces irregulares, cada una sólo con las terminaciones y en el contexto en que aparece: así
// no se toman por conjugaciones sustantivos como "revistera" (no es de "revestir"), "ludria"
// (no es de "luir") o "hico" (no es de "hacer").
const IRREGULAR = [
  // conozco, parezcan, pongáis, salgo, traigo, oigas: 1.ª persona del presente y subjuntivo
  {
    classes: ['er', 'ir'], endings: ['o', 'a', 'as', 'amos', 'ais', 'an'],
    swaps: [['zc', 'c', /[aeiou]zc$/], ['g', '', /[nl]g$/], ['ig', '', /[ao]ig$/]],
  },
  // Pretéritos fuertes (puso, tuvo, anduvo, condujo, dijo, trajo, hizo, vino, supo, cupo, quiso).
  // Los verbos base ya los conoce FreeLing: aquí sólo hacen falta sus derivados (rehízo, coprodujo).
  {
    classes: ['ar', 'er', 'ir'], endings: PRETERITE,
    swaps: [['us', 'on'], ['uv', 'en'], ['uv', ''], ['uj', 'uc'], ['ij', 'ec'], ['aj', 'a'], ['ic', 'ac'],
      ['iz', 'ac'], ['in', 'en'], ['up', 'ab'], ['is', 'er']],
    result: /.(hac|fac|pon|ten|dec|tra|ven|sab|cab|quer|and|est|duc)$/,
  },
  // bruñera, tañeron, bulleran: -ñir, -ñer, -llir
  { classes: ['er', 'ir'], endings: PRETERITE_NO_I, needs: /.(ñ|ll)$/ },
  // Futuro y condicional con -dr-: pondrás, saldría, vendré
  {
    classes: ['er', 'ir'], needs: /[nl]$/,
    endings: ['dre', 'dras', 'dra', 'dremos', 'dreis', 'dran', 'dria', 'drias', 'driamos', 'driais', 'drian'],
  },
];

// Cambios ortográficos (busqué → buscar, pagué → pagar, cacé → cazar, venzo → vencer,
// cojo → coger) y vocálicos (cuento → contar, pienso → pensar, pido → pedir, durmió → dormir)
function stemVariants(stems) {
  const out = new Set(stems);
  for (const stem of stems) {
    for (const [from, to] of [['qu', 'c'], ['gu', 'g'], ['c', 'z'], ['z', 'c'], ['j', 'g']]) {
      if (stem.endsWith(from)) out.add(stem.slice(0, -from.length) + to);
    }
  }
  for (const s of [...out]) {
    for (const [from, to] of [['ue', 'o'], ['ie', 'e'], ['i', 'e'], ['u', 'o']]) {
      const i = s.lastIndexOf(from);
      if (i >= 0) out.add(s.slice(0, i) + to + s.slice(i + from.length));
    }
  }
  return out;
}

function makeConjugationTest(verbStems) {
  const isVerb = (classes, stems) => classes.some(cls => [...stemVariants(stems)].some(st => verbStems[cls].has(st)));
  return word => {
    const s = bare(word);
    for (const [cls, endings] of Object.entries(ENDINGS)) {
      for (const e of endings) {
        if (s.endsWith(e) && s.length - e.length >= 2 && isVerb([cls], [s.slice(0, -e.length)])) return true;
      }
    }
    for (const { classes, endings, swaps, needs, result } of IRREGULAR) {
      for (const e of endings) {
        if (!s.endsWith(e) || s.length - e.length < 2) continue;
        const stem = s.slice(0, -e.length);
        if (needs && !needs.test(stem)) continue;
        let stems = swaps
          ? swaps.filter(([from, , when]) => stem.endsWith(from) && (!when || when.test(stem)))
            .map(([from, to]) => stem.slice(0, -from.length) + to)
          : [stem];
        if (result) stems = stems.filter(st => result.test(st));
        if (stems.length && isVerb(classes, stems)) return true;
      }
    }
    return false;
  };
}

// ---------------------------------------------------------------- proceso

export async function buildEs() {
  const { tags, pluralLemmas } = await loadFreeling();
  const stats = { lines: 0, format: 0, accents: 0, short: 0, merged: 0 };
  const dropped = { conjugation: 0, participle: 0, plural: 0, adverb: 0 };
  const droppedCats = new Map();

  // 1. Limpieza de formato
  const words = [];
  for (const line of fs.readFileSync(await cached(SRC_URL, SRC), 'utf8').split(/\r?\n/)) {
    const w = line.trim().normalize('NFC');
    if (!w) continue;
    stats.lines++;
    if (!/^[a-záéíóúüñ]+$/.test(w)) stats.format++;
    else if ((w.match(/[áéíóú]/g) || []).length > 1) stats.accents++;
    else if (noAcute(w).length < MIN_LEN) stats.short++;
    else words.push(w);
  }
  const inFile = new Set(words);

  // 2. Infinitivos del diccionario, para reconocer sus conjugaciones. El conjugador del
  //    diccionario incluye el gerundio de todos los verbos, así que es verbo el que tiene gerundio
  //    en el archivo, además de los que FreeLing da como infinitivo y los pronominales. Así no
  //    cuentan los sustantivos en -ar/-er/-ir ("collar", "mujer"), que darían falsos positivos.
  const gerunds = new Set(words.filter(w => /(ando|iendo|yendo)$/.test(bare(w))).map(bare));
  const verbStems = { ar: new Set(), er: new Set(), ir: new Set() };
  for (const w of words) {
    const m = /^(.+?)(ar|er|ir|ír)(se)?$/.exec(w);
    if (!m) continue;
    const stem = bare(m[1]);
    const cls = bare(m[2]);
    const hasGerund = cls === 'ar' ? gerunds.has(stem + 'ando') : gerunds.has(stem + 'iendo') || gerunds.has(stem + 'yendo');
    const t = tags.get(w);
    if (m[3] || hasGerund || !t || [...t].some(x => /^V.N/.test(x))) verbStems[cls].add(stem);
  }
  const isConjugation = makeConjugationTest(verbStems);

  // El conjugador del diccionario sólo genera el participio masculino ("ababillado"): un
  // femenino es entrada propia ("cansada", "comida") y un masculino con su femenino, un adjetivo.
  const isAdjectiveParticiple = w => /(ad|id)a$/.test(w) || (/(ad|id)o$/.test(w) && inFile.has(w.slice(0, -1) + 'a'));

  function keep(w) {
    if (ARTICLES.has(w)) return true;
    const t = tags.get(w);
    if (t) {
      const good = [...t].filter(x => KEEP_TAG.test(x));
      // El diccionario no trae plurales: si sólo vale como plural y además es forma verbal (según
      // FreeLing o su morfología), está ahí por el verbo ("barras", de barrar; "desafectas", de
      // desafectar). Los que sólo existen en plural ("gafas") se quedan.
      if (good.length && good.every(isPlural) && !pluralLemmas.has(w) && ([...t].some(x => x[0] === 'V') || isConjugation(w))) {
        dropped.plural++;
        return false;
      }
      if (good.length) return true;
      if ([...t].every(x => PARTICIPLE_TAG.test(x))) {
        if (isAdjectiveParticiple(w)) return true;
        dropped.participle++;
        return false;
      }
      const cat = [...new Set([...t].map(x => (x[0] === 'V' ? 'verbo' : { R: 'adverbio', P: 'pronombre', I: 'interjección', D: 'determinante' }[x[0]] || x[0])))].sort().join('+');
      droppedCats.set(cat, (droppedCats.get(cat) || 0) + 1);
      return false;
    }
    // Desconocida para FreeLing
    if (/(ar|er|ir|ír)(se)?$/.test(w)) return true;
    if (/mente$/.test(w)) {
      dropped.adverb++;
      return false;
    }
    if (/(ad|id)o$/.test(w) && isAdjectiveParticiple(w)) return true;
    if (isConjugation(w)) {
      dropped.conjugation++;
      return false;
    }
    return true;
  }

  // 3. Clasificación y fusión de grafías que sólo cambian en la tilde
  const byKey = new Map();
  for (const w of words) {
    if (!keep(w)) continue;
    const key = noAcute(w);
    const prev = byKey.get(key);
    if (prev === undefined) {
      byKey.set(key, w);
    } else {
      stats.merged++;
      if (/[áéíóú]/.test(prev) && !/[áéíóú]/.test(w)) byKey.set(key, w);
    }
  }

  report('Líneas leídas:', stats.lines);
  report('Fuera por formato (mayúsculas, espacios…):', stats.format);
  report('Fuera por más de una tilde:', stats.accents);
  report(`Fuera por tener menos de ${MIN_LEN} letras:`, stats.short);
  console.log('Fuera según FreeLing:');
  for (const [cat, count] of [...droppedCats].sort((a, b) => b[1] - a[1])) report(`   ${cat}`, count);
  report('   participio (sin femenino)', dropped.participle);
  report('   plural que es forma verbal', dropped.plural);
  console.log('Fuera por morfología (FreeLing no la conoce):');
  report('   conjugación', dropped.conjugation);
  report('   adverbio en -mente', dropped.adverb);
  report('Grafías fundidas (sólo cambia la tilde):', stats.merged);
  writeDict('es', [...byKey.values()], {
    source: 'JorgeDuenasLerin/diccionario-espanol-txt (0_palabras_todas.txt)',
    contents: 'sustantivos, adjetivos, preposiciones, artículos, conjunciones e infinitivos',
  });
}
