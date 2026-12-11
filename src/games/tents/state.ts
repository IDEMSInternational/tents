import { Dsf } from '@studio/engine/algorithms/dsf';
import { maximumMatching } from '@studio/engine/algorithms/matching';
import { Size } from '@studio/engine/geometry';
import { BLANK, TENT, TREE } from './description';

/** A position in a game of Tents. Treated as immutable. */
export interface TentsState extends Size {
  /**
   * Each square, indexed y * w + x: a TREE (fixed), or what the player has
   * put there: BLANK, TENT or NONTENT (grass), as in the original.
   */
  readonly squares: Uint8Array;
  /** How many tents each column (0 to w-1), then each row (w to w+h-1), must have. */
  readonly numbers: Int32Array;
  /**
   * 1 for each tent or grass placed in thinking mode (drawn as tentative):
   * part of a hypothesis the player may keep or discard. Tentative tents
   * still count towards the solution.
   */
  readonly tentative: Uint8Array;
  readonly completed: boolean;
  /** True once the player has used "Solve". */
  readonly cheated: boolean;
}

/** The squares next to square i (up, left, right, down), as indices. */
export function neighbours(size: Size, i: number): number[] {
  const { w, h } = size;
  const x = i % w;
  const y = Math.floor(i / w);
  const list: number[] = [];
  if (y > 0) list.push(i - w);
  if (x > 0) list.push(i - 1);
  if (x < w - 1) list.push(i + 1);
  if (y < h - 1) list.push(i + w);
  return list;
}

/** How many tents a column (0 to w-1) or row (w to w+h-1) has, and how many of its squares are blank. */
function lineCounts(state: TentsState, line: number): { tents: number; blanks: number } {
  const { w, h, squares } = state;
  let tents = 0;
  let blanks = 0;
  const count = (i: number) => {
    if (squares[i] === TENT) tents++;
    else if (squares[i] === BLANK) blanks++;
  };
  if (line < w) for (let y = 0; y < h; y++) count(y * w + line);
  else for (let x = 0; x < w; x++) count((line - w) * w + x);
  return { tents, blanks };
}

/** Rule breaks, for "Show mistakes", as the original highlights them. */
export interface Mistakes {
  /** Tents touching another tent, even diagonally (square indices). */
  readonly touching: ReadonlySet<number>;
  /**
   * Trees and tents that can't all be paired up (square indices): a group
   * of tents with too few trees next to them, or of trees with too few
   * tents and empty squares left next to them.
   */
  readonly unpaired: ReadonlySet<number>;
  /**
   * Numbers that are broken (indices into `numbers`): too many tents in the
   * line, or too few even if every blank square in it became a tent.
   */
  readonly numbers: ReadonlySet<number>;
}

/**
 * Finds rule breaks (find_errors in the original's tents.c). Tentative
 * (thinking-mode) tents count like the others. Any filled-in grid that
 * isn't a solution has at least one mistake marked (see the original's
 * notes on find_errors).
 */
export function findMistakes(state: TentsState): Mistakes {
  const { w, h, squares } = state;
  const touching = new Set<number>();
  const unpaired = new Set<number>();
  const numbers = new Set<number>();

  // Tents touching, side by side or diagonally.
  const isTent = (x: number, y: number) => squares[y * w + x] === TENT;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (y + 1 < h && x + 1 < w) {
        if (isTent(x, y) && isTent(x + 1, y + 1)) touching.add(y * w + x).add((y + 1) * w + x + 1);
        if (isTent(x, y + 1) && isTent(x + 1, y)) touching.add((y + 1) * w + x).add(y * w + x + 1);
      }
      if (y + 1 < h && isTent(x, y) && isTent(x, y + 1))
        touching.add(y * w + x).add((y + 1) * w + x);
      if (x + 1 < w && isTent(x, y) && isTent(x + 1, y)) touching.add(y * w + x).add(y * w + x + 1);
    }
  }

  // Numbers that can no longer be met.
  for (let line = 0; line < w + h; line++) {
    const { tents, blanks } = lineCounts(state, line);
    if (tents > state.numbers[line] || tents + blanks < state.numbers[line]) numbers.add(line);
  }

  // Groups of trees and tents joined side by side: a group with more tents than
  // trees has its tents marked. Then, counting blank squares as possible tents,
  // a group with more trees than tents has its trees marked (so trees are only
  // marked once there isn't room left for their tents).
  for (const blankIsTent of [false, true]) {
    const tentLike = (s: number) => s === TENT || (blankIsTent && s === BLANK);
    const joined = (a: number, b: number) =>
      (squares[a] === TREE && tentLike(squares[b])) ||
      (tentLike(squares[a]) && squares[b] === TREE);
    const dsf = new Dsf(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x + 1 < w; x++)
        if (joined(y * w + x, y * w + x + 1)) dsf.merge(y * w + x, y * w + x + 1);
    }
    for (let y = 0; y + 1 < h; y++) {
      for (let x = 0; x < w; x++)
        if (joined(y * w + x, (y + 1) * w + x)) dsf.merge(y * w + x, (y + 1) * w + x);
    }
    const score = new Int32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (squares[i] === TREE) score[dsf.canonify(i)]++;
      else if (tentLike(squares[i])) score[dsf.canonify(i)]--;
    }
    for (let i = 0; i < w * h; i++) {
      const s = score[dsf.canonify(i)];
      if (!blankIsTent && squares[i] === TENT && s < 0) unpaired.add(i);
      if (blankIsTent && squares[i] === TREE && s > 0) unpaired.add(i);
    }
  }

  return { touching, unpaired, numbers };
}

/**
 * True when the tents solve the puzzle (the original's completion check):
 * as many tents as trees, every number met, no two tents touching, and
 * every tree paired with a tent of its own next to it. Grass doesn't matter.
 */
export function isSolved(state: TentsState): boolean {
  const { w, h, squares } = state;
  const tents: number[] = [];
  const trees: number[] = [];
  squares.forEach((s, i) => {
    if (s === TENT) tents.push(i);
    else if (s === TREE) trees.push(i);
  });
  if (tents.length !== trees.length) return false;
  for (let line = 0; line < w + h; line++) {
    if (lineCounts(state, line).tents !== state.numbers[line]) return false;
  }
  for (const i of tents) {
    const x = i % w;
    const y = Math.floor(i / w);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x2 = x + dx;
        const y2 = y + dy;
        if ((dx || dy) && x2 >= 0 && x2 < w && y2 >= 0 && y2 < h && squares[y2 * w + x2] === TENT)
          return false;
      }
    }
  }
  const tentId = new Map(tents.map((i, n) => [i, n]));
  const adjacency = trees.map((i) =>
    neighbours(state, i)
      .filter((n) => squares[n] === TENT)
      .map((n) => tentId.get(n)!),
  );
  return maximumMatching(trees.length, tents.length, adjacency).count === trees.length;
}
