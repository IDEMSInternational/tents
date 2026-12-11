// Draws Tents' app icon: a 2×2 block of the board, a tree with its tent
// beside it on the top row and grass on the bottom row, drawn as on the
// board and in the game's own colours.
//
// Usage: node tools/make-icon.mjs   (then: npm run app-images)
import { resolve } from 'node:path';
import { makeAppIcon } from '../games-common-core/tools/make-app-icon.mjs';

// Colours from theme.scss and tents-board.scss.
const BOARD = '#fffdf8';
const GRID = '#d9d3c5';
const GRASS = '#cfe3b6';
const TUFT = '#5d8f4c';
const LEAVES = '#3f8a4a';
const TRUNK = '#8a5a3b';
const TENT = '#3f6fb5';
const TENT_EDGE = '#2c4f85';
const TENT_DOOR = '#dbe6f5';

/** A tree in the square at (x, y), as on the board. */
function tree(x, y) {
  return `<g transform="translate(${x},${y})">
    <rect x="0.44" y="0.55" width="0.12" height="0.3" rx="0.03" fill="${TRUNK}"/>
    <circle cx="0.5" cy="0.42" r="0.3" fill="${LEAVES}"/>
    <circle cx="0.4" cy="0.36" r="0.1" fill="#ffffff" opacity="0.18"/>
  </g>`;
}

/** A tent in the square at (x, y), as on the board. */
function tent(x, y) {
  return `<g transform="translate(${x},${y})">
    <path d="M0.5 0.2 L0.84 0.8 L0.16 0.8 Z" fill="${TENT}" stroke="${TENT_EDGE}" stroke-width="0.04" stroke-linejoin="round"/>
    <path d="M0.5 0.48 L0.6 0.8 L0.4 0.8 Z" fill="${TENT_DOOR}"/>
  </g>`;
}

/** Grass in the square at (x, y): its fill, and its tuft over the grid. */
function grass(x, y) {
  return `<rect x="${x}" y="${y}" width="1" height="1" fill="${GRASS}"/>`;
}
function tuft(x, y) {
  return `<g transform="translate(${x},${y})" stroke="${TUFT}" stroke-width="0.05" stroke-linecap="round">
    <path d="M0.38 0.66 L0.33 0.44"/><path d="M0.5 0.66 L0.5 0.38"/><path d="M0.62 0.66 L0.67 0.44"/>
  </g>`;
}

/** The icon in board units, centred on the 2×2 block. */
function svg(zoomOut) {
  const half = 1.25 * zoomOut;
  const [cx, cy] = [1, 1];
  const lines = [];
  for (let i = 0; i <= 2; i++) {
    lines.push(`<line x1="${i}" y1="0" x2="${i}" y2="2"/>`, `<line x1="0" y1="${i}" x2="2" y2="${i}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cx - half} ${cy - half} ${2 * half} ${2 * half}">
  <rect x="-5" y="-5" width="12" height="12" fill="${BOARD}"/>
  ${grass(0, 1)}${grass(1, 1)}
  <g stroke="${GRID}" stroke-width="0.025">${lines.join('')}</g>
  ${tuft(0, 1)}${tuft(1, 1)}${tree(0, 0)}${tent(1, 0)}
</svg>`;
}

makeAppIcon(resolve(import.meta.dirname, '..'), svg, BOARD);
