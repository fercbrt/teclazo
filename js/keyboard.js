'use strict';

// Digitación estándar de mecanografía sobre un teclado QWERTY (la Ñ ocupa el sitio del ";" inglés).
// La mano izquierda cubre de la Q/A/Z a la T/G/B y la derecha de la Y/H/N a la P/Ñ.
const FINGERS = ['pinky', 'ring', 'middle', 'index'];

const FINGER_COLORS = {
  pinky: '255,110,150',
  ring: '255,180,80',
  middle: '120,225,130',
  index: '90,190,255',
};

// Desplazamiento de cada fila respecto a la de arriba, en anchos de tecla
const KEYBOARD_ROWS = [
  { offset: 0, keys: 'qwertyuiop' },
  { offset: 0.25, keys: 'asdfghjklñ' },
  { offset: 0.75, keys: 'zxcvbnm' },
];

const KEY_FINGER = {};
for (const [keys, hand, finger] of [
  ['qaz', 'left', 'pinky'],
  ['wsx', 'left', 'ring'],
  ['edc', 'left', 'middle'],
  ['rfvtgb', 'left', 'index'],
  ['yhnujm', 'right', 'index'],
  ['ik', 'right', 'middle'],
  ['ol', 'right', 'ring'],
  ['pñ', 'right', 'pinky'],
]) {
  for (const k of keys) KEY_FINGER[k] = { hand, finger };
}

// ¿Se escribe entera con esa mano? Recibe la palabra ya normalizada (sin tildes, ñ → n):
// las tildes no hacen falta en el juego, y n y ñ son las dos de la mano derecha.
function typableWith(norm, hand) {
  for (const ch of norm) if (KEY_FINGER[ch]?.hand !== hand) return false;
  return true;
}

function handLetters(hand) {
  return Object.keys(KEY_FINGER).filter(k => k !== 'ñ' && KEY_FINGER[k].hand === hand).join('');
}
