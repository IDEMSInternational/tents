import { Point } from '@studio/engine/geometry';
import { BLANK, NONTENT, TENT, TREE } from './description';
import { TentsState, isSolved } from './state';

export type TentsMove =
  /** Put a tent on an empty square (a tap); tentative if `tentative` (thinking mode). */
  | { kind: 'tent'; at: Point; tentative?: boolean }
  /** Mark an empty square as grass, "no tent here" (a swipe); tentative if `tentative`. */
  | { kind: 'grass'; at: Point; tentative?: boolean }
  /** Take a tent or grass off a square. */
  | { kind: 'clear'; at: Point }
  /** Thinking mode: make every tentative tent and grass sure (the hypothesis held). */
  | { kind: 'keep-thoughts' }
  /** Thinking mode: remove every tentative tent and grass (the hypothesis failed). */
  | { kind: 'discard-thoughts' }
  /**
   * Replace everything with the solution, as the original's Solve does:
   * these tents, and grass everywhere else (marks the game as cheated).
   */
  | { kind: 'solve'; tents: readonly Point[] };

/** Applies a move, returning a new state, or null if the move is invalid or changes nothing. */
export function applyMove(state: TentsState, move: TentsMove): TentsState | null {
  const squares = state.squares.slice();
  const tentative = state.tentative.slice();
  const index = (p: Point) =>
    inside(state, p) && squares[p.y * state.w + p.x] !== TREE ? p.y * state.w + p.x : -1;

  switch (move.kind) {
    case 'tent':
    case 'grass': {
      const i = index(move.at);
      if (i < 0 || squares[i] !== BLANK) return null;
      squares[i] = move.kind === 'tent' ? TENT : NONTENT;
      tentative[i] = move.tentative ? 1 : 0;
      break;
    }
    case 'clear': {
      const i = index(move.at);
      if (i < 0 || squares[i] === BLANK) return null;
      squares[i] = BLANK;
      tentative[i] = 0;
      break;
    }
    case 'keep-thoughts':
      if (!tentative.includes(1)) return null;
      tentative.fill(0);
      break;
    case 'discard-thoughts':
      if (!tentative.includes(1)) return null;
      tentative.forEach((t, i) => t && (squares[i] = BLANK));
      tentative.fill(0);
      break;
    case 'solve': {
      squares.forEach((s, i) => s !== TREE && (squares[i] = NONTENT));
      tentative.fill(0);
      for (const p of move.tents) {
        const i = index(p);
        if (i < 0) return null;
        squares[i] = TENT;
      }
      break;
    }
  }

  const next = { ...state, squares, tentative };
  return {
    ...next,
    completed: state.completed || isSolved(next),
    cheated: state.cheated || move.kind === 'solve',
  };
}

function inside(state: TentsState, p: Point): boolean {
  return (
    Number.isInteger(p.x) &&
    Number.isInteger(p.y) &&
    p.x >= 0 &&
    p.y >= 0 &&
    p.x < state.w &&
    p.y < state.h
  );
}
