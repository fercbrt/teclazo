'use strict';

const TAU = Math.PI * 2;

const FONT_UI = '"Orbitron", "Segoe UI", system-ui, sans-serif';
const FONT_WORD = '"Share Tech Mono", ui-monospace, "DejaVu Sans Mono", Consolas, monospace';

// Tamaño lógico del lienzo (en píxeles CSS). Lo actualiza Game.resize().
// inset: lo que tapan por cada lado los paneles de anuncios flotantes (0 si no hay);
// cw: el ancho útil que queda entre ellos, donde va todo menos el fondo.
const view = { w: 800, h: 600, dpr: 1, inset: 0, cw: 800 };

const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function wrapAngle(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Quita tildes y diéresis y pasa a minúsculas: así "a" acierta en "á", "n" en "ñ" y "u" en "ü".
function normChar(c) {
  return c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function normWord(w) {
  return Array.from(w, normChar).join('');
}

function polygon(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function uiFont(size, weight = 700, family = FONT_UI) {
  return `${weight} ${size}px ${family}`;
}

// Texto con espaciado entre letras, brillo y alineación. El espaciado se añade también
// tras la última letra, así que se compensa para que el centrado/derecha cuadren.
function drawText(ctx, str, x, y, o = {}) {
  const {
    size = 16, weight = 700, family = FONT_UI, color = '#fff', align = 'left',
    baseline = 'alphabetic', spacing = 0, alpha = 1, glow = 0, glowColor = color,
  } = o;
  ctx.save();
  ctx.font = uiFont(size, weight, family);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.globalAlpha = alpha;
  if (spacing && 'letterSpacing' in ctx) {
    ctx.letterSpacing = spacing + 'px';
    if (align === 'center') x += spacing / 2;
    else if (align === 'right') x += spacing;
  }
  if (glow) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glow;
  }
  ctx.fillText(str, x, y);
  ctx.restore();
}

function measureText(ctx, str, size, weight = 700, spacing = 0, family = FONT_UI) {
  ctx.save();
  ctx.font = uiFont(size, weight, family);
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

const Store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem('teclazo.' + key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem('teclazo.' + key, JSON.stringify(value));
    } catch {
      // sin almacenamiento (modo privado, etc.): no pasa nada
    }
  },
};
