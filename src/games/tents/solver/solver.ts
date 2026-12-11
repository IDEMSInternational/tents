import { BLANK, NONTENT, TENT, TREE } from '../description';
import { HARD } from '../params';

/** What solve found: no solution, exactly one, or not enough to decide (ambiguous or too hard). */
export const IMPOSSIBLE = 0;
export const SOLVED = 1;
export const UNFINISHED = 2;

/** "Not set up yet", in the row deductions (the original's MAGIC). */
const MAGIC = 4;

/** Link directions, as in the original: none, up, left, right, down. */
const N = 0;
const MAXDIR = 5;
const DX = [0, 0, -1, 1, 0];
const DY = [0, -1, 0, 0, 1];
/** The opposite direction (the original's F()). */
const flip = (d: number) => 5 - d;

/**
 * The original's deduction solver (tents_solve in tents.c), ported
 * exactly: it fills `soln` (a copy of `grid`, BLANK or TREE squares) with
 * tents and NONTENTs as far as it can at `difficulty`. A difficulty below
 * Easy (-1) only ties tents to trees, as the original's generator uses it.
 *
 * It ties each tent to its tree as it goes; a tent's tree is uniquely
 * determined in every puzzle the original makes (see the design notes at
 * the top of tents.c), so tying them one obvious step at a time is enough.
 */
export function solve(
  w: number,
  h: number,
  grid: ArrayLike<number>,
  numbers: ArrayLike<number>,
  soln: Uint8Array,
  difficulty: number,
): number {
  const links = new Uint8Array(w * h).fill(N);
  const len = Math.max(w, h);
  const locs = new Int32Array(len);
  const place = new Uint8Array(len);
  const mrows = new Uint8Array(3 * len);
  const trows = new Uint8Array(3 * len);
  const inside = (x: number, y: number) => x >= 0 && x < w && y >= 0 && y < h;

  for (let i = 0; i < w * h; i++) soln[i] = grid[i];

  for (;;) {
    let doneSomething = false;

    // Any tent which has only one unattached tree adjacent to it can be tied to that tree.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (soln[y * w + x] !== TENT || links[y * w + x]) continue;
        let linkd = 0;
        let d = 1;
        for (; d < MAXDIR; d++) {
          const x2 = x + DX[d];
          const y2 = y + DY[d];
          if (inside(x2, y2) && soln[y2 * w + x2] === TREE && !links[y2 * w + x2]) {
            if (linkd) break; // found more than one
            linkd = d;
          }
        }
        if (d === MAXDIR && linkd === 0) {
          return IMPOSSIBLE; // tent cannot link to anything
        } else if (d === MAXDIR) {
          const x2 = x + DX[linkd];
          const y2 = y + DY[linkd];
          links[y * w + x] = linkd;
          links[y2 * w + x2] = flip(linkd);
          doneSomething = true;
        }
      }
    }
    if (doneSomething) continue;
    if (difficulty < 0) break; // don't do anything else!

    // Mark a blank square as NONTENT if it is not orthogonally adjacent to any unmatched tree.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (soln[y * w + x] !== BLANK) continue;
        let canBeTent = false;
        for (let d = 1; d < MAXDIR; d++) {
          const x2 = x + DX[d];
          const y2 = y + DY[d];
          if (inside(x2, y2) && soln[y2 * w + x2] === TREE && !links[y2 * w + x2]) {
            canBeTent = true;
          }
        }
        if (!canBeTent) {
          soln[y * w + x] = NONTENT;
          doneSomething = true;
        }
      }
    }
    if (doneSomething) continue;

    // Mark a blank square as NONTENT if it is (perhaps diagonally) adjacent to any other tent.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (soln[y * w + x] !== BLANK) continue;
        let imposs = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((dy || dx) && inside(x + dx, y + dy) && soln[(y + dy) * w + x + dx] === TENT) {
              imposs = true;
            }
          }
        }
        if (imposs) {
          soln[y * w + x] = NONTENT;
          doneSomething = true;
        }
      }
    }
    if (doneSomething) continue;

    // Any tree which has exactly one {unattached tent, BLANK} adjacent to it must have its tent there.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (soln[y * w + x] !== TREE || links[y * w + x]) continue;
        let linkd = 0;
        let linkd2 = 0;
        let nd = 0;
        for (let d = 1; d < MAXDIR; d++) {
          const x2 = x + DX[d];
          const y2 = y + DY[d];
          if (!inside(x2, y2)) continue;
          const s = soln[y2 * w + x2];
          if (s === BLANK || (s === TENT && !links[y2 * w + x2])) {
            if (linkd) linkd2 = d;
            else linkd = d;
            nd++;
          }
        }
        if (nd === 0) {
          return IMPOSSIBLE; // tree cannot link to anything
        } else if (nd === 1) {
          const x2 = x + DX[linkd];
          const y2 = y + DY[linkd];
          soln[y2 * w + x2] = TENT;
          links[y * w + x] = linkd;
          links[y2 * w + x2] = flip(linkd);
          doneSomething = true;
        } else if (nd === 2 && !DX[linkd] !== !DX[linkd2] && difficulty >= HARD) {
          // Two possible places, diagonally apart rather than on opposite sides of
          // the tree: the other square next to both of them can't be a tent.
          const x2 = x + DX[linkd] + DX[linkd2];
          const y2 = y + DY[linkd] + DY[linkd2];
          if (soln[y2 * w + x2] === BLANK) {
            soln[y2 * w + x2] = NONTENT;
            doneSomething = true;
          }
        }
      }
    }
    if (doneSomething) continue;

    // The numbers round the edge: for each row and column, go through every way
    // of placing its remaining tents, rule out those with adjacent tents, and
    // find the squares that every remaining way agrees on.
    for (let i = 0; i < w + h; i++) {
      let start: number;
      let step: number;
      let lineLen: number;
      let start1: number;
      let start2: number;
      if (i < w) {
        // a column
        start = i;
        step = w;
        lineLen = h;
        start1 = i > 0 ? start - 1 : -1;
        start2 = i + 1 < w ? start + 1 : -1;
      } else {
        // a row
        start = (i - w) * w;
        step = 1;
        lineLen = w;
        start1 = i > w ? start - w : -1;
        start2 = i + 1 < w + h ? start + w : -1;
      }
      if (difficulty < HARD) {
        // Easy doesn't look at the effect of one row on the next.
        start1 = start2 = -1;
      }

      let k = numbers[i];
      let n = 0;
      for (let j = 0; j < lineLen; j++) {
        const s = soln[start + j * step];
        if (s === TENT)
          k--; // one fewer tent to place
        else if (s === BLANK) locs[n++] = j;
      }
      if (n === 0) continue; // nothing left to do here

      // Placing k tents in n squares: the first possibility.
      for (let j = 0; j < n; j++) place[j] = j < k ? TENT : NONTENT;

      // mrow: what every valid possibility so far agrees on, for this line (the
      // first third) and the lines either side (the other two).
      mrows.fill(MAGIC, 0, 3 * lineLen);
      for (;;) {
        // Valid unless it puts two tents next to each other.
        let valid = true;
        for (let j = 0; j + 1 < n; j++) {
          if (place[j] === TENT && place[j + 1] === TENT && locs[j + 1] === locs[j] + 1) {
            valid = false;
            break;
          }
        }

        if (valid) {
          trows.fill(MAGIC, 0, lineLen);
          trows.fill(BLANK, lineLen, 3 * lineLen);
          for (let j = 0; j < n; j++) {
            trows[locs[j]] = place[j];
            if (place[j] === TENT) {
              for (let jj = locs[j] - 1; jj <= locs[j] + 1; jj++) {
                if (jj >= 0 && jj < lineLen) {
                  trows[lineLen + jj] = NONTENT;
                  trows[2 * lineLen + jj] = NONTENT;
                }
              }
            }
          }
          for (let j = 0; j < 3 * lineLen; j++) {
            if (trows[j] === MAGIC) continue;
            if (mrows[j] === MAGIC || mrows[j] === trows[j]) mrows[j] = trows[j];
            else mrows[j] = BLANK; // the possibilities disagree
          }
        }

        // The next combination of k from n: move the rightmost tent that can
        // move one place right, and shunt the tents after it as far left as they go.
        let p = 0;
        let j = n - 1;
        for (; j > 0; j--) {
          if (place[j] === TENT) p++;
          if (place[j] === NONTENT && place[j - 1] === TENT) {
            place[j - 1] = NONTENT;
            place[j] = TENT;
            while (p--) place[++j] = TENT;
            while (++j < n) place[j] = NONTENT;
            break;
          }
        }
        if (j <= 0) break; // we've finished
      }

      // No valid possibility at all: the puzzle is inconsistent.
      if (mrows[locs[0]] === MAGIC) return IMPOSSIBLE;

      for (let j = 0; j < lineLen; j++) {
        for (let whichrow = 0; whichrow < 3; whichrow++) {
          const m = mrows[whichrow * lineLen + j];
          const tstart = whichrow === 0 ? start : whichrow === 1 ? start1 : start2;
          if (tstart >= 0 && m !== MAGIC && m !== BLANK && soln[tstart + j * step] === BLANK) {
            soln[tstart + j * step] = m;
            doneSomething = true;
          }
        }
      }
    }
    if (!doneSomething) break;
  }

  // Solved if every square is filled in and every tree and tent tied.
  for (let i = 0; i < w * h; i++) {
    if (soln[i] === BLANK) return UNFINISHED;
    if (soln[i] !== NONTENT && links[i] === N) return UNFINISHED;
  }
  return SOLVED;
}
