import { TutorialRun } from '@studio/engine/tutorial';
import { BLANK, NONTENT, TENT, TREE } from './description';
import { TentsState, isSolved } from './state';
import { tentsGame as game } from './tents-game';
import { tentsTutorial as tutorial } from './tutorial';

/** Plays the guided steps (all but the last, which the player finishes alone). */
function guidedSteps(): TutorialRun<unknown, TentsState, never, unknown> {
  const run = new TutorialRun(game, tutorial);
  run.move({ kind: 'tent', at: { x: 0, y: 1 } });
  run.next();
  for (const at of [
    { x: 1, y: 1 },
    { x: 0, y: 2 },
    { x: 1, y: 2 },
  ])
    run.move({ kind: 'grass', at });
  run.next();
  for (const at of [
    { x: 1, y: 3 },
    { x: 2, y: 3 },
    { x: 4, y: 3 },
  ])
    run.move({ kind: 'grass', at });
  run.next();
  return run as never;
}

/** Every way of putting the remaining tents on the remaining empty squares. */
function* finishes(state: TentsState): Generator<TentsState> {
  const blanks = [...state.squares.keys()].filter((i) => state.squares[i] === BLANK);
  const trees = state.squares.filter((s) => s === TREE).length;
  const placed = state.squares.filter((s) => s === TENT).length;
  function* choose(from: number, left: number, chosen: number[]): Generator<number[]> {
    if (left === 0) yield chosen;
    else
      for (let k = from; k < blanks.length; k++)
        yield* choose(k + 1, left - 1, [...chosen, blanks[k]]);
  }
  for (const chosen of choose(0, trees - placed, [])) {
    const squares = state.squares.slice();
    for (const i of chosen) squares[i] = TENT;
    yield { ...state, squares };
  }
}

describe('Tents tutorial', () => {
  it('uses a puzzle with exactly one solution, found without guessing', () => {
    const initial = game.newGame(tutorial.params, tutorial.description);
    const solve = game.solve(initial);
    expect(solve?.kind).toBe('solve');
    expect(game.applyMove(initial, solve!)!.completed).toBe(true);
  });

  it('can be played through from start to finish', () => {
    const run = new TutorialRun(game, tutorial);

    // 1: the corner tree's tent, the tree outlined. Other moves are ignored.
    expect(run.hint).toEqual({ square: { x: 0, y: 1 }, gesture: 'tap', outline: { x: 0, y: 0 } });
    expect(run.move({ kind: 'tent', at: { x: 2, y: 0 } })).toBe('refused');
    expect(run.move({ kind: 'tent', at: { x: 0, y: 1 } })).toBe('step-done');
    expect(run.next()).toBe(true);

    // 2: grass round the tent, one swipe each, the tent outlined.
    expect(run.hint).toEqual({ square: { x: 1, y: 1 }, gesture: 'swipe', outline: { x: 0, y: 1 } });
    expect(run.move({ kind: 'grass', at: { x: 2, y: 1 } })).toBe('refused');
    expect(run.move({ kind: 'grass', at: { x: 1, y: 1 } })).toBe('applied');
    expect(run.hint).toEqual({ square: { x: 0, y: 2 }, gesture: 'swipe', outline: { x: 0, y: 1 } });
    expect(run.move({ kind: 'grass', at: { x: 0, y: 2 } })).toBe('applied');
    expect(run.move({ kind: 'grass', at: { x: 1, y: 2 } })).toBe('step-done');
    expect(run.next()).toBe(true);

    // 3: grass on the 0 row, which is outlined (rows come after the 5 columns).
    expect(run.hint).toEqual({ square: { x: 1, y: 3 }, gesture: 'swipe', line: 8 });
    expect(run.move({ kind: 'grass', at: { x: 1, y: 3 } })).toBe('applied');
    expect(run.move({ kind: 'grass', at: { x: 2, y: 3 } })).toBe('applied');
    expect(run.move({ kind: 'grass', at: { x: 4, y: 3 } })).toBe('step-done');
    expect(run.state.squares.filter((s) => s === NONTENT).length).toBe(6);
    expect(run.next()).toBe(true);

    // 4: finish freely.
    expect(run.hint).toBeUndefined();
    expect(run.move({ kind: 'tent', at: { x: 2, y: 0 } })).toBe('applied');
    expect(run.move({ kind: 'tent', at: { x: 3, y: 2 } })).toBe('applied');
    expect(run.move({ kind: 'tent', at: { x: 0, y: 4 } })).toBe('applied');
    expect(run.move({ kind: 'tent', at: { x: 4, y: 4 } })).toBe('step-done');
    expect(run.next()).toBe(false);
  });

  it('leaves a finish that needs the numbers and the pairing of trees with tents', () => {
    const state = guidedSteps().state;
    const all = [...finishes(state)];
    const touches = (s: TentsState) =>
      [...s.squares.keys()].some(
        (i) =>
          s.squares[i] === TENT &&
          [...s.squares.keys()].some(
            (j) =>
              j !== i &&
              s.squares[j] === TENT &&
              Math.abs((i % s.w) - (j % s.w)) <= 1 &&
              Math.abs(Math.floor(i / s.w) - Math.floor(j / s.w)) <= 1,
          ),
      );
    const pairs = (s: TentsState) => isSolved({ ...s, numbers: Int32Array.from(countsOf(s)) });
    const numbersMet = (s: TentsState) => countsOf(s).every((n, line) => n === s.numbers[line]);

    // Exactly one finish keeps every rule.
    expect(all.filter((s) => isSolved(s)).length).toBe(1);
    // Ignoring the numbers, several would do: the numbers are needed.
    expect(all.filter((s) => !touches(s) && pairs(s)).length).toBeGreaterThan(1);
    // Ignoring which tent belongs to which tree, several would do too.
    expect(all.filter((s) => !touches(s) && numbersMet(s)).length).toBeGreaterThan(1);
  });
});

/** The numbers a board's tents would give. */
function countsOf(s: TentsState): number[] {
  const counts = new Array(s.w + s.h).fill(0);
  s.squares.forEach((square, i) => {
    if (square !== TENT) return;
    counts[i % s.w]++;
    counts[s.w + Math.floor(i / s.w)]++;
  });
  return counts;
}
