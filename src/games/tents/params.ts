import { DailySchedule } from '@studio/engine/daily';
import { CustomField, Preset } from '@studio/engine/puzzle-game';

/**
 * Difficulties: the original's Easy and Tricky, named Easy and Hard here.
 * Easy needs deductions about single trees and tents, and from each row or
 * column's number on its own; Hard also needs a tree's two diagonal spots
 * ruling out the square between them, and a row's number ruling out
 * squares in the rows next to it.
 */
export const EASY = 0;
export const HARD = 1;
export const DIFFICULTIES = ['Easy', 'Hard'];

/** The original's letters for its difficulties in game IDs: Easy, Tricky. */
const DIFFICULTY_LETTERS = 'et';

/**
 * Smallest and largest grid sides offered to players. The original allows
 * 4 upwards; 4×4 and 5×5 have only 3 and 5 tents, too few to be worth a
 * puzzle, and squares get small for a finger above 15.
 */
const MIN_SIDE = 6;
const MAX_SIDE = 15;

export interface TentsParams {
  w: number;
  h: number;
  difficulty: number;
}

/** The original's default puzzle: 8×8, Easy. */
export function defaultParams(): TentsParams {
  return { w: 8, h: 8, difficulty: EASY };
}

export function presets(): Preset<TentsParams>[] {
  return [6, 8, 10, 12, 15].map((n) => ({
    name: `${n}×${n}`,
    params: { w: n, h: n, difficulty: EASY },
  }));
}

export function customFields(params: TentsParams): CustomField[] {
  return [
    { key: 'w', label: 'Width', min: MIN_SIDE, max: MAX_SIDE, value: params.w },
    { key: 'h', label: 'Height', min: MIN_SIDE, max: MAX_SIDE, value: params.h },
  ];
}

export function customParams(values: Readonly<Record<string, number>>): TentsParams {
  return { w: values['w'], h: values['h'], difficulty: EASY };
}

/**
 * The daily puzzles' sizes, Monday to Sunday, growing through the week.
 * Tents has two difficulties for three levels, so (as in Slanted) Easy and
 * Medium are both Easy puzzles, Medium's bigger: Easy 6×6 to 8×8, Medium
 * 8×8 to 12×12, and Hard (Hard puzzles) 6×6 to 10×10. Beat the clock uses
 * the same sizes. Changing this changes the daily puzzles for everyone
 * (see daily.ts in the engine).
 */
// prettier-ignore
const DAILY_LEVELS = [
  { difficulty: EASY, sizes: [6, 6, 7, 7, 7, 8, 8] },
  { difficulty: EASY, sizes: [8, 8, 10, 10, 10, 12, 12] },
  { difficulty: HARD, sizes: [6, 7, 8, 8, 9, 10, 10] },
];

export const daily: DailySchedule<TentsParams> = {
  firstDay: '2026-12-11',
  levels: DAILY_LEVELS.map(({ difficulty, sizes }) =>
    sizes.map((n) => ({ w: n, h: n, difficulty })),
  ),
};

/** Text form, the original's full one: "8x8de". */
export function encodeParams(params: TentsParams): string {
  return `${params.w}x${params.h}d${DIFFICULTY_LETTERS[params.difficulty] ?? '?'}`;
}

/**
 * Reads the text form as the original does, starting from its default
 * puzzle (8×8, Easy), so that a short form such as "10x6" means the same
 * puzzle as there. As in the original, an unknown difficulty letter leaves
 * the difficulty as it was.
 */
export function decodeParams(text: string): TentsParams {
  const params = defaultParams();
  let rest = text;
  const number = (): number => {
    const match = /^\d*/.exec(rest)![0];
    rest = rest.slice(match.length);
    return parseInt(match, 10) || 0;
  };

  params.w = params.h = number();
  if (rest.startsWith('x')) {
    rest = rest.slice(1);
    params.h = number();
  }
  if (rest.startsWith('d')) {
    const difficulty = DIFFICULTY_LETTERS.indexOf(rest[1]);
    if (rest[1] !== undefined && difficulty >= 0) params.difficulty = difficulty;
  }
  return params;
}

/** Turns down sizes outside 6 to 15 (the original allows 4 upwards). */
export function validateParams(params: TentsParams): string | null {
  const { w, h } = params;
  if (!(w >= MIN_SIDE && w <= MAX_SIDE && h >= MIN_SIDE && h <= MAX_SIDE)) {
    return `Width and height must both be between ${MIN_SIDE} and ${MAX_SIDE}`;
  }
  if (!(params.difficulty === EASY || params.difficulty === HARD)) return 'Unknown difficulty';
  return null;
}
