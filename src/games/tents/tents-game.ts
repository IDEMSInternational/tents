import { PuzzleGame } from '@studio/engine/puzzle-game';
import { decodeDescription, validateDescription } from './description';
import { generateTents } from './generator/generate';
import { TentsMove, applyMove } from './moves';
import {
  DIFFICULTIES,
  TentsParams,
  customFields,
  customParams,
  daily,
  decodeParams,
  defaultParams,
  encodeParams,
  presets,
  validateParams,
} from './params';
import { solvePuzzle, tentsFromSolveMove, tentsOf } from './solution';
import { TentsState } from './state';

/**
 * Tents: place a tent next to each tree, every tree with a tent of its
 * own, so that no two tents touch (not even diagonally) and each row and
 * column has as many tents as its number.
 */
export const tentsGame: PuzzleGame<TentsParams, TentsState, TentsMove> = {
  id: 'tents',
  name: 'Tents',

  defaultParams,
  presets,
  encodeParams,
  decodeParams,
  validateParams,
  customFields,
  customParams,

  difficulties: DIFFICULTIES,
  difficultyOf: (params) => params.difficulty,
  withDifficulty: (params, difficulty) => ({ ...params, difficulty }),

  generate: generateTents,
  validateDescription: (params, description) =>
    validateDescription(params.w, params.h, description),

  newGame(params, description) {
    const { squares, numbers } = decodeDescription(params.w, params.h, description);
    return {
      w: params.w,
      h: params.h,
      squares,
      numbers,
      tentative: new Uint8Array(squares.length),
      completed: false,
      cheated: false,
    };
  },

  applyMove,
  isCompleted: (state) => state.completed,
  canShowMistakes: true,
  daily,

  solve(initial, solution) {
    const known = solution ? tentsFromSolveMove(solution) : null;
    if (known) return { kind: 'solve', tents: known };
    const solved = solvePuzzle(initial.w, initial.h, initial);
    return solved ? { kind: 'solve', tents: tentsOf(solved, initial.w) } : null;
  },
};
