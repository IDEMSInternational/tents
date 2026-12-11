import { maximumMatching } from '@studio/engine/algorithms/matching';
import { GeneratedPuzzle } from '@studio/engine/puzzle-game';
import { RandomState } from '@studio/engine/random/random-state';
import { BLANK, TENT, TREE, encodeDescription } from '../description';
import { EASY, TentsParams } from '../params';
import { originalSolveMove } from '../solution';
import { SOLVED, UNFINISHED, solve } from '../solver/solver';

const DX = [0, 0, -1, 1, 0];
const DY = [0, -1, 0, 0, 1];

/**
 * Makes a puzzle as the original's generator does (new_game_desc in
 * tents.c), ported exactly so that a seed gives the same puzzle: place
 * the tents at random, none touching; place a tree next to each with the
 * shared matching; then keep the grid only if the solver solves it at the
 * difficulty asked for, and not at the one below. There is one tree (and
 * one tent) per five squares. The solution is the original's Solve move:
 * "S;T0,0;T5,0;...".
 */
export function generateTents(params: TentsParams, random: RandomState): GeneratedPuzzle {
  const { w, h } = params;
  // As in the original: a 4×4 can't be harder than Easy (it would loop forever).
  const difficulty = params.difficulty > EASY && w <= 4 && h <= 4 ? EASY : params.difficulty;
  const ntrees = Math.floor((w * h) / 5);
  const grid = new Uint8Array(w * h);
  const numbers = new Int32Array(w + h);
  const soln = new Uint8Array(w * h);
  const order = new Int32Array(w * h);
  const treemap = new Int32Array(w * h);

  for (;;) {
    // Squares to try, shuffled as we go, and an index for each possible tree square.
    for (let i = 0; i < w * h; i++) {
      order[i] = i;
      treemap[i] = -1;
    }

    // Place tents at random without making any two adjacent.
    grid.fill(BLANK);
    let j = ntrees;
    let nr = 0;
    for (let i = 0; j > 0 && i + j <= w * h; i++) {
      const which = i + random.upto(w * h - i);
      const tmp = order[which];
      order[which] = order[i];
      order[i] = tmp;

      const x = order[i] % w;
      const y = Math.floor(order[i] / w);
      let ok = true;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (
            x + dx >= 0 &&
            x + dx < w &&
            y + dy >= 0 &&
            y + dy < h &&
            grid[(y + dy) * w + x + dx] === TENT
          ) {
            ok = false;
          }
        }
      }
      if (ok) {
        grid[order[i]] = TENT;
        for (let d = 1; d < 5; d++) {
          const x2 = x + DX[d];
          const y2 = y + DY[d];
          if (x2 >= 0 && x2 < w && y2 >= 0 && y2 < h && treemap[y2 * w + x2] === -1) {
            treemap[y2 * w + x2] = nr++;
          }
        }
        j--;
      }
    }
    if (j > 0) continue; // couldn't place all the tents

    // The graph for the matching: each tent, and the squares next to it.
    const adjacency: number[][] = [];
    for (let i = 0; i < w * h; i++) {
      if (grid[i] !== TENT) continue;
      const x = i % w;
      const y = Math.floor(i / w);
      const list: number[] = [];
      for (let d = 1; d < 5; d++) {
        const x2 = x + DX[d];
        const y2 = y + DY[d];
        if (x2 >= 0 && x2 < w && y2 >= 0 && y2 < h) list.push(treemap[y2 * w + x2]);
      }
      adjacency.push(list);
    }

    // Place the trees: one next to each tent, all different.
    const matching = maximumMatching(ntrees, nr, adjacency, random);
    if (matching.count < ntrees) continue; // couldn't place all the trees
    for (let i = 0; i < w * h; i++) {
      if (treemap[i] !== -1 && matching.right[treemap[i]] !== -1) grid[i] = TREE;
    }

    // At least one tent or tree in every row and column, which looks better (and
    // gives nothing away: an empty line is obvious from its 0).
    if (hasEmptyLine(grid, w, h)) continue;

    for (let x = 0; x < w; x++) {
      let n = 0;
      for (let y = 0; y < h; y++) if (grid[y * w + x] === TENT) n++;
      numbers[x] = n;
    }
    for (let y = 0; y < h; y++) {
      let n = 0;
      for (let x = 0; x < w; x++) if (grid[y * w + x] === TENT) n++;
      numbers[w + y] = n;
    }

    // Unique, and exactly the difficulty asked for: solvable at it, not at the one below.
    const puzzle = grid.map((s) => (s === TREE ? TREE : BLANK));
    const easier = solve(w, h, puzzle, numbers, soln, difficulty - 1);
    const atLevel = solve(w, h, puzzle, numbers, soln, difficulty);
    if (easier === UNFINISHED && atLevel === SOLVED) break;
  }

  return {
    description: encodeDescription(grid, numbers),
    solution: originalSolveMove(grid, w),
  };
}

function hasEmptyLine(grid: Uint8Array, w: number, h: number): boolean {
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h && grid[y * w + x] === BLANK) y++;
    if (y === h) return true;
  }
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w && grid[y * w + x] === BLANK) x++;
    if (x === w) return true;
  }
  return false;
}
