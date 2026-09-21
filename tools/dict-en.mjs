// Inglés: a partir de Open English WordNet (https://en-word.net, licencia CC BY 4.0), la versión
// mantenida del WordNet de Princeton. Se descarga sola en src/wordnet/ la primera vez.
//
// WordNet sólo recoge lemas (nada de plurales regulares ni formas conjugadas: ni "cats" ni "ran")
// y los separa por categoría. Para parecerse al diccionario español se queda con:
// - sustantivos, adjetivos y verbos (que en WordNet ya van en su forma base, el "infinitivo");
// - preposiciones, conjunciones y artículos, que WordNet no incluye y van en listas a mano.
// Fuera los adverbios y, como en español, los gerundios: las formas en -ing de un verbo de la
// lista que en WordNet sólo significan "el acto de…" ("pushing", "annotating"). Se quedan las que
// tienen significado propio ("building", "meeting", "evening") y las que son adjetivo
// ("fluctuating"), igual que los adjetivos en -ed ("tired"), como allí "cansado" o "fluctuante".
// Sólo palabras sueltas en minúscula de 3 o más letras: fuera nombres propios (y con ellos los
// meses y días, que en inglés van en mayúscula), locuciones, guiones y apóstrofos. Fuera también
// los números romanos ("xlvi") y las abreviaturas sin vocales ("kph", "rpm").

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT, MIN_LEN, cached, report, writeDict } from './dict-common.mjs';

const OEWN_URL = 'https://github.com/globalwordnet/english-wordnet/releases/download/2025-edition/english-wordnet-2025.xml.gz';
const OEWN_FILE = path.join(ROOT, 'src', 'wordnet', 'english-wordnet-2025.xml.gz');

const words = text => text.trim().split(/\s+/);
const ARTICLES = ['the']; // "a" y "an" no llegan a 3 letras
const PREPOSITIONS = words(`
  about above across after against along alongside amid amidst among amongst around atop before
  behind below beneath beside besides between beyond concerning despite down during except
  excluding following from inside into like minus near off onto opposite outside over past per
  plus regarding round since than through throughout till toward towards under underneath unlike
  until unto upon versus via with within without
`);
const CONJUNCTIONS = words(`
  and but for nor yet because although though while whilst whereas unless until since whether
  once lest than that whenever wherever either neither both
`);

const ROMAN = /^m{0,4}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/;
const NOT_ROMAN = new Set(['mix']);

// Cómo empieza la definición de un gerundio puro: "the act of adding notes", "the removal of…",
// "the sport of gliding on skates", "the deliberate act of…"
const GERUND_HEADS = [
  'act', 'action', 'process', 'activity', 'practice', 'operation', 'procedure', 'work', 'occupation',
  'business', 'art', 'sport', 'pastime', 'technique', 'method', 'making', 'performance', 'removal',
  'use', 'application', 'production', 'creation', 'formation', 'provision', 'utterance', 'taking',
  'giving', 'change', 'movement', 'trade', 'job', 'task', 'exercise', 'profession', 'craft', 'hobby',
  'treatment', 'preparation', 'addition', 'reduction', 'separation', 'transfer', 'attempt', 'instance',
  'event', 'course', 'manner', 'way', 'means',
];
const GERUND_DEF = new RegExp(`^(the |an? |any )?([\\w-]+ ){0,2}(${GERUND_HEADS.join('|')})s? (of|in which|by which|that|to|for)\\b`, 'i');

// ¿Es la forma en -ing de un verbo de la lista? reading → read, skating → skate,
// running → run, lying → lie, picnicking → picnic. Las que también son verbo ("string") no.
function isIngOfVerb(w, verbs) {
  if (!w.endsWith('ing') || verbs.has(w)) return false;
  const stem = w.slice(0, -3);
  return stem.length >= 2 && (
    verbs.has(stem) ||
    verbs.has(stem + 'e') ||
    (stem.at(-1) === stem.at(-2) && verbs.has(stem.slice(0, -1))) ||
    (stem.endsWith('y') && verbs.has(stem.slice(0, -1) + 'ie')) ||
    (stem.endsWith('ck') && verbs.has(stem.slice(0, -1)))
  );
}

export async function buildEn() {
  const xml = zlib.gunzipSync(fs.readFileSync(await cached(OEWN_URL, OEWN_FILE))).toString('utf8');

  // Lema → categorías (n sustantivo, v verbo, a/s adjetivo, r adverbio) y acepciones, en orden
  const entries = new Map();
  for (const [entry] of xml.matchAll(/<LexicalEntry [\s\S]*?<\/LexicalEntry>/g)) {
    const [, form, p] = /<Lemma writtenForm="([^"]*)" partOfSpeech="(\w)"/.exec(entry);
    let e = entries.get(form);
    if (!e) entries.set(form, (e = { pos: new Set(), senses: [] }));
    e.pos.add(p);
    for (const [, synset] of entry.matchAll(/ synset="([^"]+)"/g)) e.senses.push({ pos: p, synset });
  }
  const definitions = new Map();
  for (const [, id, body] of xml.matchAll(/<Synset id="([^"]+)"[^>]*>([\s\S]*?)<\/Synset>/g)) {
    definitions.set(id, (/<Definition>([\s\S]*?)<\/Definition>/.exec(body) || [])[1] || '');
  }
  const verbs = new Set([...entries].filter(([, e]) => e.pos.has('v')).map(([w]) => w));
  const closed = new Set([...ARTICLES, ...PREPOSITIONS, ...CONJUNCTIONS]);

  // Gerundio puro: forma en -ing de un verbo, sin acepción de adjetivo y con todas sus acepciones
  // de sustantivo del tipo "el acto de…"
  const isPureGerund = (w, e) => isIngOfVerb(w, verbs) &&
    !e.pos.has('a') && !e.pos.has('s') &&
    e.senses.every(s => s.pos !== 'n' || GERUND_DEF.test(definitions.get(s.synset) || ''));

  const stats = { format: 0, short: 0, roman: 0, abbrev: 0, adverb: 0, gerund: 0 };
  const result = new Set();
  for (const [w, e] of entries) {
    if (!/^[a-z]+$/.test(w)) stats.format++;
    else if (w.length < MIN_LEN) stats.short++;
    else if (closed.has(w)) result.add(w);
    else if (ROMAN.test(w) && !NOT_ROMAN.has(w)) stats.roman++;
    else if (!/[aeiouy]/.test(w)) stats.abbrev++;
    else if (!['n', 'v', 'a', 's'].some(x => e.pos.has(x))) stats.adverb++;
    else if (isPureGerund(w, e)) stats.gerund++;
    else result.add(w);
  }
  const added = [...closed].filter(w => !result.has(w));
  for (const w of added) result.add(w);

  report('Lemas en WordNet:', entries.size);
  report('Fuera por formato (mayúsculas, espacios…):', stats.format);
  report(`Fuera por tener menos de ${MIN_LEN} letras:`, stats.short);
  report('Fuera por ser número romano:', stats.roman);
  report('Fuera por ser abreviatura (sin vocales):', stats.abbrev);
  report('Fuera por ser sólo adverbio:', stats.adverb);
  report('Fuera por ser gerundio puro ("the act of…"):', stats.gerund);
  report('Añadidas a mano (preposiciones, conj., art.):', added.length);
  writeDict('en', [...result], {
    source: 'Open English WordNet 2025 (https://en-word.net, CC BY 4.0)',
    contents: 'sustantivos, adjetivos, preposiciones, artículos, conjunciones y verbos en forma base',
  });
}
