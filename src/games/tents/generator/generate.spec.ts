import { RandomState } from '@studio/engine/random/random-state';
import { referencePuzzlesToCheck } from '@studio/engine/reference-puzzles';
import { decodeDescription } from '../description';
import { decodeParams } from '../params';
import { originalSolveMove, solvePuzzle } from '../solution';
import reference from '../testing/reference-puzzles.json';
import { generateTents } from './generate';

/**
 * The recorded puzzles were generated, and solved, by the original C code
 * (see tools/c-reference). The port must reproduce each one exactly: the
 * puzzle, its solution, and the solver finding that solution from the
 * puzzle alone. `npm test` checks a sample, `npm run test:puzzles` all of them.
 */
describe('Tents matches the original C code', () => {
  for (const ref of referencePuzzlesToCheck(reference)) {
    it(`${ref.params}#${ref.seed}`, () => {
      const { w, h, difficulty } = decodeParams(ref.params);
      const puzzle = generateTents({ w, h, difficulty }, new RandomState(ref.seed));
      expect(puzzle.description).toBe(ref.description);
      expect(puzzle.solution).toBe(ref.solution);
      const solved = solvePuzzle(w, h, decodeDescription(w, h, ref.description));
      expect(solved && originalSolveMove(solved, w)).toBe(ref.solution);
    });
  }
});
