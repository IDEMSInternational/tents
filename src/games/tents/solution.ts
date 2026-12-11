import { Point } from '@studio/engine/geometry';
import { Puzzle, TENT } from './description';
import { HARD } from './params';
import { SOLVED, solve } from './solver/solver';

/**
 * Solves a puzzle as the original's Solve does (every deduction allowed);
 * returns the solved squares (TREE, TENT or NONTENT), or null if the
 * puzzle has no solution or the solver can't finish it.
 */
export function solvePuzzle(w: number, h: number, puzzle: Puzzle): Uint8Array | null {
  const soln = new Uint8Array(w * h);
  return solve(w, h, puzzle.squares, puzzle.numbers, soln, HARD) === SOLVED ? soln : null;
}

/** The tents of a solved grid, row by row. */
export function tentsOf(squares: ArrayLike<number>, w: number): Point[] {
  const tents: Point[] = [];
  for (let i = 0; i < squares.length; i++) {
    if (squares[i] === TENT) tents.push({ x: i % w, y: Math.floor(i / w) });
  }
  return tents;
}

/**
 * The original's Solve move for a solved grid, e.g. "S;T0,0;T5,0": its
 * tents, row by row. The generator gives it as the puzzle's solution.
 */
export function originalSolveMove(squares: ArrayLike<number>, w: number): string {
  return (
    'S' +
    tentsOf(squares, w)
      .map((p) => `;T${p.x},${p.y}`)
      .join('')
  );
}

/** The tents in a solution given as the original's Solve move, or null if it isn't one. */
export function tentsFromSolveMove(text: string): Point[] | null {
  if (!/^S(;T\d+,\d+)*$/.test(text)) return null;
  return text
    .split(';')
    .slice(1)
    .map((part) => {
      const [x, y] = part.slice(1).split(',').map(Number);
      return { x, y };
    });
}
