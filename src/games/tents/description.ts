/**
 * A square's contents, numbered as in the original. A puzzle has only
 * BLANK and TREE squares (its text may also place a TENT or NONTENT, as
 * the original's does); the player adds tents and grass (NONTENT).
 */
export const BLANK = 0;
export const TREE = 1;
export const TENT = 2;
/** "No tent here": grass. */
export const NONTENT = 3;

/** A puzzle: its squares, and the numbers round the edge. */
export interface Puzzle {
  /** Each square, indexed y * w + x: BLANK or TREE (or a given TENT or NONTENT). */
  readonly squares: Uint8Array;
  /** How many tents each column (0 to w-1), then each row (w to w+h-1), has. */
  readonly numbers: Int32Array;
}

/**
 * Text form of a puzzle, compatible with the original collection: the
 * squares row by row, then each column's number, then each row's, after
 * commas: "dagieb_a,2,1,1,1,0,2,2,1,0,1,1,2".
 *
 * In the squares part, "_" is a tree, a letter from "a" to "y" is 1 to 25
 * empty squares then a tree, and "z" is 25 empty squares. The text always
 * ends with a tree one past the last square. "!" and "-" turn the square
 * before them into a tent or grass.
 */
export function encodeDescription(squares: ArrayLike<number>, numbers: ArrayLike<number>): string {
  let text = '';
  let run = 0;
  for (let i = 0; i <= squares.length; i++) {
    if (i === squares.length || squares[i] === TREE) {
      text += run === 0 ? '_' : String.fromCharCode(96 + run);
      run = 0;
    } else {
      run++;
      while (run > 25) {
        text += 'z';
        run -= 25;
      }
    }
  }
  for (let i = 0; i < numbers.length; i++) text += `,${numbers[i]}`;
  return text;
}

/** Returns an error message, or null if `text` describes a w × h puzzle. As validate_desc. */
export function validateDescription(w: number, h: number, text: string): string | null {
  let area = 0;
  let p = 0;
  for (; p < text.length && text[p] !== ','; p++) {
    const c = text[p];
    if (c === '_') area++;
    else if (c >= 'a' && c < 'z') area += c.charCodeAt(0) - 97 + 2;
    else if (c === 'z') area += 25;
    else if (c === '!' || c === '-') {
      if (area === 0 || area > w * h) return 'Tent or non-tent placed off the grid';
    } else return 'Invalid character in grid specification';
  }
  if (area < w * h + 1) return 'Not enough data to fill grid';
  if (area > w * h + 1) return 'Too much data to fill grid';

  for (let i = 0; i < w + h; i++) {
    if (p >= text.length) return 'Not enough numbers given after grid specification';
    if (text[p] !== ',') return 'Invalid character in number list';
    p++;
    while (p < text.length && text[p] >= '0' && text[p] <= '9') p++;
  }
  if (p < text.length) return 'Unexpected additional data at end of game description';
  return null;
}

/** Reads a puzzle checked by validateDescription. As new_game. */
export function decodeDescription(w: number, h: number, text: string): Puzzle {
  const squares = new Uint8Array(w * h);
  let i = 0;
  let p = 0;
  while (p < text.length && text[p] !== ',') {
    const c = text[p++];
    let run: number;
    let type = TREE;
    if (c === '_') run = 0;
    else if (c >= 'a' && c < 'z') run = c.charCodeAt(0) - 96;
    else if (c === 'z') {
      run = 25;
      type = BLANK;
    } else {
      run = -1;
      type = c === '!' ? TENT : NONTENT;
    }
    i += run;
    if (i === w * h) break;
    if (type !== BLANK) squares[i++] = type;
  }

  const numbers = new Int32Array(w + h);
  const rest = text.slice(text.indexOf(',') + 1).split(',');
  for (let n = 0; n < w + h; n++) numbers[n] = parseInt(rest[n], 10) || 0;
  return { squares, numbers };
}
