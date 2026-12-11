import { Point } from '@studio/engine/geometry';
import { Tutorial } from '@studio/engine/tutorial';
import { NONTENT, TENT } from './description';
import { TentsMove } from './moves';
import { EASY, TentsParams } from './params';
import { TentsState } from './state';

/** Guidance on the board: a square to tap or swipe on, what the step talks about, and an optional note. */
export interface TentsHint {
  square: Point;
  gesture: 'tap' | 'swipe';
  /** A tree or tent the step talks about ("this tree"), outlined on the board. */
  outline?: Point;
  /** A column (0 to w-1) or row (w to w+h-1) the step talks about, outlined with its number. */
  line?: number;
  note?: string;
}

/**
 * The tutorial puzzle, 5×5, made by the original's generator (5x5de, seed
 * 16012218), with its solution (T tree, ▲ tent, g grass after the guided
 * steps):
 *
 *          2 0 1 1 1
 *       1  T T · · ·      step 1: the corner tree's only free square is below it
 *       1  ▲ g · · ·      step 2: no tent touches it: grass all round
 *       1  g g · · ·
 *       0  T g g T g      step 3: the 0 row: grass
 *       2  · · · T ·
 *
 * Solution: tents at (2, 0), (0, 1), (3, 2), (0, 4) and (4, 4). The 13
 * squares left after the guided steps need both the numbers and the
 * pairing of trees with tents: without the numbers they'd have several
 * solutions, and so would they without the pairing (see tutorial.spec.ts).
 */
const DESCRIPTION = '__mbda,2,0,1,1,1,1,1,1,0,2';

/** The corner tree, and the only free square beside it: its tent. */
const CORNER_TREE: Point = { x: 0, y: 0 };
const FIRST_TENT: Point = { x: 0, y: 1 };
/** The empty squares round that tent, marked as grass one at a time. */
const AROUND_TENT: Point[] = [
  { x: 1, y: 1 },
  { x: 0, y: 2 },
  { x: 1, y: 2 },
];
/** The row whose number is 0 (an index into the numbers: rows come after the 5 columns), and its empty squares. */
const ZERO_ROW = 5 + 3;
const IN_ZERO_ROW: Point[] = [
  { x: 1, y: 3 },
  { x: 2, y: 3 },
  { x: 4, y: 3 },
];

const at = (state: TentsState, p: Point) => state.squares[p.y * state.w + p.x];
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const grassOn = (move: TentsMove, squares: Point[]) =>
  move.kind === 'grass' && squares.some((p) => same(p, move.at));

/**
 * Teaches by doing, one action per step. The rules take the first two
 * steps (too many for one): a tent of its own beside each tree and the
 * numbers, then tents never touching. Then grass on a row with 0, and the
 * player finishes the puzzle alone.
 */
export const tentsTutorial: Tutorial<TentsParams, TentsState, TentsMove, TentsHint> = {
  params: { w: 5, h: 5, difficulty: EASY },
  description: DESCRIPTION,
  steps: [
    {
      text:
        'Give every tree a tent of its own, right beside it: above, below, left or right. ' +
        'The numbers say how many tents each row and column has. ' +
        'This tree has only one free square beside it: tap it to put up its tent.',
      hint: { square: FIRST_TENT, gesture: 'tap', outline: CORNER_TREE },
      expect: (move) => move.kind === 'tent' && same(move.at, FIRST_TENT),
      done: (state) => at(state, FIRST_TENT) === TENT,
    },
    {
      text:
        'Tents never touch, not even at the corners. So no tent goes next to this one: ' +
        'swipe a little inside each empty square around it to mark it as grass.',
      hint: (state) => {
        const next = AROUND_TENT.find((p) => at(state, p) !== NONTENT);
        return next && { square: next, gesture: 'swipe', outline: FIRST_TENT };
      },
      expect: (move) => grassOn(move, AROUND_TENT),
      done: (state) => AROUND_TENT.every((p) => at(state, p) === NONTENT),
    },
    {
      text: 'This row’s number is 0: it has no tents. Swipe its empty squares to grass too.',
      hint: (state) => {
        const next = IN_ZERO_ROW.find((p) => at(state, p) !== NONTENT);
        return next && { square: next, gesture: 'swipe', line: ZERO_ROW };
      },
      expect: (move) => grassOn(move, IN_ZERO_ROW),
      done: (state) => IN_ZERO_ROW.every((p) => at(state, p) === NONTENT),
    },
    {
      text: 'Now finish the puzzle yourself.',
      done: (state) => state.completed,
    },
  ],
};
