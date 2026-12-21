// Prepara en dist/ la web que se publica: las páginas .html, sitemap, robots, favicon, css/ y js/.
// Uso: node tools/build-site.mjs   (o npm run build)
//
// Los anuncios salen de ads.config.json. Con el editor ("client": "ca-pub-…") y los dos bloques
// ("slots") rellenos, se meten en index.html el script de AdSense, los dos laterales y js/ads.js.
// Si faltan los bloques, la página se publica sin anuncios, pero con el editor ya va la etiqueta
// google-adsense-account que asocia el sitio a la cuenta. El index.html del repo nunca lleva anuncios,
// así que al jugar en local no se piden.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const FILES = [
  ...fs.readdirSync(ROOT).filter(f => f.endsWith('.html')),
  'sitemap.xml',
  'robots.txt',
  'favicon.svg',
  'css',
  'js',
];

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'ads.config.json'), 'utf8'));
const { client = '', slots = {} } = config;

if (client && !/^ca-pub-\d{16}$/.test(client)) {
  throw new Error(`ads.config.json: "client" debe ser ca-pub- y 16 cifras (hay "${client}")`);
}
for (const [side, slot] of Object.entries(slots)) {
  if (slot && !/^\d{10}$/.test(slot)) throw new Error(`ads.config.json: el bloque "${side}" debe tener 10 cifras`);
}
const ads = Boolean(client && slots.left && slots.right);

fs.rmSync(DIST, { recursive: true, force: true });
for (const f of FILES) fs.cpSync(path.join(ROOT, f), path.join(DIST, f), { recursive: true });

// Sin data-ad-format: el tamaño del bloque lo fija el CSS (.ad ins.adsbygoogle)
const aside = (side, label) => `<aside class="ad ad-${side}" aria-label="${label}">
    <ins class="adsbygoogle" data-ad-client="${client}" data-ad-slot="${slots[side]}"></ins>
  </aside>`;

const accountMeta = `<meta name="google-adsense-account" content="${client}">`;
const markers = ads
  ? {
      head: `${accountMeta}\n  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script>`,
      left: aside('left', 'Publicidad'),
      right: aside('right', 'Publicidad'),
      script: '<script src="js/ads.js"></script>',
    }
  : client
    ? { head: accountMeta }
    : {};

const indexFile = path.join(DIST, 'index.html');
let html = fs.readFileSync(indexFile, 'utf8');
for (const name of ['head', 'left', 'right', 'script']) {
  const marker = new RegExp(`^([ \\t]*)<!-- ads:${name} -->\\n`, 'm');
  if (!marker.test(html)) throw new Error(`index.html: falta el marcador <!-- ads:${name} -->`);
  html = html.replace(marker, (_, indent) => (markers[name] ? `${indent}${markers[name]}\n` : ''));
}
if (ads) html = html.replace('<body>', '<body class="ads">');
fs.writeFileSync(indexFile, html);
if (!ads) fs.rmSync(path.join(DIST, 'js', 'ads.js'));

console.log(`dist/ listo ${ads ? `con anuncios (${client})` : 'sin anuncios'}`);
