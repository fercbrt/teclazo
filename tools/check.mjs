// Comprobaciones rápidas antes de publicar (las lanza también la CI): npm run check
// - todos los scripts de js/ se cargan sin errores de sintaxis, en el orden de index.html;
// - los diccionarios generados están y traen palabras para los tres modos de juego.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
const fail = msg => {
  console.error(`✗ ${msg}`);
  process.exitCode = 1;
};

// Sintaxis de cada archivo de js/, esté o no en index.html (js/ads.js lo añade la build)
for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js'))) {
  try {
    new vm.Script(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), { filename: f });
  } catch (e) {
    fail(`js/${f}: ${e.message}`);
  }
}

// Los diccionarios, cargados como en el navegador (sin game.js, que necesita el DOM)
const ctx = vm.createContext({});
for (const f of scripts.filter(f => /(util|keyboard|words|dict-\w+)\.js$/.test(f))) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
}
const dicts = vm.runInContext('DICTS', ctx);
for (const lang of ['es', 'en']) {
  const d = dicts[lang];
  if (!d) {
    fail(`falta el diccionario ${lang} (node tools/build-dict.mjs ${lang})`);
    continue;
  }
  const count = s => (s ? s.split(' ').length : 0);
  const total = Object.values(d.byLen).reduce((n, s) => n + count(s), 0);
  const [left, right] = [count(d.left), count(d.right)];
  if (total < 10000 || left < 500 || right < 100) fail(`diccionario ${lang} demasiado pequeño: ${total} / ${left} / ${right}`);
  else console.log(`✓ diccionario ${lang}: ${total} palabras (${left} con la izquierda, ${right} con la derecha)`);
}

// Enlaces internos de las páginas: cada uno debe llevar a un .html que exista (los enlaces van sin
// extensión, como los sirve Cloudflare) y cada página debe estar en sitemap.xml
const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
for (const page of pages) {
  const src = fs.readFileSync(path.join(ROOT, page), 'utf8');
  for (const [, href] of src.matchAll(/href="([^"#:]*)(?:#[^"]*)?"/g)) {
    if (!href || href === './' || /\.(css|svg|xml|txt)$/.test(href) || href.startsWith('//')) continue;
    if (!pages.includes(`${href}.html`)) fail(`${page}: enlace roto a "${href}"`);
  }
  const url = page === 'index.html' ? '' : page.replace(/\.html$/, '');
  if (!sitemap.includes(`<loc>https://teclazo.fercbrt.es/${url}</loc>`)) fail(`${page} no está en sitemap.xml`);
}
if (!process.exitCode) console.log(`✓ ${pages.length} páginas con enlaces internos válidos y en sitemap.xml`);

if (!process.exitCode) console.log(`✓ ${scripts.length} scripts de index.html y js/ sin errores de sintaxis`);
