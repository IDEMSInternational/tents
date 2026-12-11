import { GameSession } from '@studio/engine/game-session';
import { Point } from '@studio/engine/geometry';
import {
  BLANK,
  NONTENT,
  TENT,
  TREE,
  decodeDescription,
  encodeDescription,
  validateDescription,
} from './description';
import { TentsTouch } from './input';
import { decodeParams, encodeParams } from './params';
import { TentsState, findMistakes, isSolved } from './state';
import { tentsGame as game } from './tents-game';
import reference from './testing/reference-puzzles.json';

/**
 * A 4×4 puzzle, with its solution (T tree, ▲ tent):
 *
 *        1 0 1 1
 *     1  ▲ T · ·
 *     1  · · · ▲
 *     0  · · · T
 *     1  · T ▲ ·
 */
const SMALL = 'aiab,1,0,1,1,1,1,0,1';
const SOLUTION: [number, number][] = [
  [0, 0],
  [3, 1],
  [2, 3],
];
const small = () => game.newGame({ w: 4, h: 4, difficulty: 0 }, SMALL);

/** A puzzle written out row by row (T tree, ^ tent, . blank), with the numbers its tents give. */
function board(...rows: string[]): TentsState {
  const w = rows[0].length;
  const h = rows.length;
  const squares = new Uint8Array(w * h);
  const numbers = new Int32Array(w + h);
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      squares[y * w + x] = c === 'T' ? TREE : c === '^' ? TENT : BLANK;
      if (c === '^') {
        numbers[x]++;
        numbers[w + y]++;
      }
    }),
  );
  return {
    w,
    h,
    squares,
    numbers,
    tentative: new Uint8Array(w * h),
    completed: false,
    cheated: false,
  };
}

const tent = (state: TentsState, ...points: [number, number][]) =>
  points.reduce((s, [x, y]) => game.applyMove(s, { kind: 'tent', at: { x, y } })!, state);
const grass = (state: TentsState, ...points: [number, number][]) =>
  points.reduce((s, [x, y]) => game.applyMove(s, { kind: 'grass', at: { x, y } })!, state);
const at = (state: TentsState, x: number, y: number) => state.squares[y * state.w + x];
const point = (state: TentsState, i: number): Point => ({
  x: i % state.w,
  y: Math.floor(i / state.w),
});

describe('Tents descriptions', () => {
  it('reads and writes the original format', () => {
    const { squares, numbers } = decodeDescription(4, 4, SMALL);
    expect([...squares].map((s, i) => (s === TREE ? i : -1)).filter((i) => i >= 0)).toEqual([
      1, 11, 13,
    ]);
    expect([...numbers]).toEqual([1, 0, 1, 1, 1, 1, 0, 1]);
    expect(encodeDescription(squares, numbers)).toBe(SMALL);
    // Long runs of empty squares: "z" is 25 of them, without a tree after.
    expect(encodeDescription(new Uint8Array(36), new Int32Array(12))).toBe('zk' + ',0'.repeat(12));
  });

  it('reads tents and grass given in the text, as the original does', () => {
    // "!" and "-" change the square just written: here the trees at 1 and 11.
    const { squares } = decodeDescription(4, 4, 'a!i-ab,1,0,1,1,1,1,0,1');
    expect([squares[1], squares[11], squares[13]]).toEqual([TENT, NONTENT, TREE]);
    expect(validateDescription(4, 4, 'a!i-ab,1,0,1,1,1,1,0,1')).toBeNull();
    expect(validateDescription(4, 4, '!aiab,1,0,1,1,1,1,0,1')).toBe(
      'Tent or non-tent placed off the grid',
    );
  });

  it('rejects descriptions of the wrong size or with unknown characters', () => {
    expect(validateDescription(4, 4, SMALL)).toBeNull();
    expect(validateDescription(4, 4, 'aiaa,1,0,1,1,1,1,0,1')).toBe('Not enough data to fill grid');
    expect(validateDescription(4, 4, 'aiac,1,0,1,1,1,1,0,1')).toBe('Too much data to fill grid');
    expect(validateDescription(4, 4, 'aiAb,1,0,1,1,1,1,0,1')).toBe(
      'Invalid character in grid specification',
    );
    expect(validateDescription(4, 4, 'aiab,1,0,1,1,1,1,0')).toBe(
      'Not enough numbers given after grid specification',
    );
    expect(validateDescription(4, 4, 'aiab,1,0,1,1,1,1,0,1,2')).toBe(
      'Unexpected additional data at end of game description',
    );
    expect(validateDescription(4, 4, 'aiab,1,0,1,1,1,1,0,1x')).toBe(
      'Unexpected additional data at end of game description',
    );
  });
});

describe('Tents rules', () => {
  it('is solved by the tents alone, whatever the grass', () => {
    let state = tent(small(), [0, 0], [3, 1]);
    expect(state.completed).toBe(false);
    state = grass(state, [1, 1], [2, 2]);
    state = tent(state, [2, 3]);
    expect(state.completed).toBe(true);
    expect(state.cheated).toBe(false);
  });

  it('needs every tree paired with a tent of its own, not just a tent next to it', () => {
    // As many tents as trees, the numbers met, no tents touching, and both trees have
    // a tent beside them: but they share it, and the other tent has no tree.
    const shared = board('T^T..', '.....', '....^');
    expect(isSolved(shared)).toBe(false);
    expect([...findMistakes(shared).unpaired]).toEqual([14]); // the tent with no tree
    // Other ways to get it wrong, then right.
    expect(isSolved(board('T^T..', '..^..', '.....'))).toBe(false); // touching diagonally
    expect(isSolved(board('T^T..', '.....', '..^..'))).toBe(false); // (2, 2) is next to no tree
    expect(isSolved(board('T^^T.', '.....', '.....'))).toBe(false); // touching side by side
    expect(isSolved(board('T^T.^', '.....', '.....'))).toBe(false); // (4, 0) is next to no tree
    expect(isSolved(board('T^.T.', '.....', '...^.'))).toBe(false); // (3, 2) is two below its tree
    expect(isSolved(board('T^.T.', '...^.', '.....'))).toBe(true);
  });

  it('flags tents that touch, even diagonally', () => {
    const state = tent(small(), [0, 0], [1, 1], [3, 1]);
    expect([...findMistakes(state).touching].sort((a, b) => a - b)).toEqual([0, 5]);
  });

  it('flags numbers with too many tents, or too few once there is no room left', () => {
    let state = tent(small(), [0, 1], [3, 1]); // row 1's number is 1
    expect([...findMistakes(state).numbers]).toEqual([4 + 1]);
    state = grass(small(), [0, 0], [2, 0], [3, 0]); // row 0 needs a tent: no blank square left
    expect([...findMistakes(state).numbers]).toEqual([4 + 0]);
  });

  it('flags a tree only once the squares round it leave no room for its tent', () => {
    let state = grass(small(), [0, 0], [2, 0]);
    expect(findMistakes(state).unpaired.size).toBe(0); // (1, 1) is still free
    state = grass(state, [1, 1]);
    expect([...findMistakes(state).unpaired].map((i) => point(state, i))).toEqual([{ x: 1, y: 0 }]);
  });

  it('flags nothing on a correct but unfinished board, and nothing on the solution', () => {
    expect(findMistakes(small()).unpaired.size).toBe(0);
    const solved = tent(small(), ...SOLUTION);
    const mistakes = findMistakes(solved);
    expect([mistakes.touching.size, mistakes.unpaired.size, mistakes.numbers.size]).toEqual([
      0, 0, 0,
    ]);
  });
});

describe('Tents moves', () => {
  it('puts tents and grass on empty squares, and clears them', () => {
    let state = tent(small(), [0, 0]);
    expect(at(state, 0, 0)).toBe(TENT);
    state = grass(state, [2, 0]);
    expect(at(state, 2, 0)).toBe(NONTENT);
    state = game.applyMove(state, { kind: 'clear', at: { x: 0, y: 0 } })!;
    expect(at(state, 0, 0)).toBe(BLANK);
  });

  it('rejects moves that change nothing, or on trees or off the board', () => {
    const state = tent(small(), [0, 0]);
    expect(game.applyMove(state, { kind: 'tent', at: { x: 0, y: 0 } })).toBeNull();
    expect(game.applyMove(state, { kind: 'grass', at: { x: 0, y: 0 } })).toBeNull();
    expect(game.applyMove(state, { kind: 'clear', at: { x: 2, y: 0 } })).toBeNull();
    expect(game.applyMove(state, { kind: 'tent', at: { x: 1, y: 0 } })).toBeNull(); // a tree
    expect(game.applyMove(state, { kind: 'clear', at: { x: 1, y: 0 } })).toBeNull();
    expect(game.applyMove(state, { kind: 'tent', at: { x: 4, y: 0 } })).toBeNull();
    expect(game.applyMove(state, { kind: 'keep-thoughts' })).toBeNull();
  });

  it('solves with tents in the solution and grass everywhere else, and marks it cheated', () => {
    const before = tent(small(), [1, 1]);
    const move = game.solve(small())!;
    expect(move).toEqual({ kind: 'solve', tents: SOLUTION.map(([x, y]) => ({ x, y })) });
    const state = game.applyMove(before, move)!;
    expect([...state.squares].filter((s) => s === BLANK)).toEqual([]);
    expect(at(state, 1, 1)).toBe(NONTENT);
    expect(state.completed && state.cheated).toBe(true);
    // The generator's solution text gives the same move.
    expect(game.solve(small(), 'S;T0,0;T3,1;T2,3')).toEqual(move);
  });
});

/** A finger touching down at (x, y) (in squares), moving through `path`, and lifting. */
function touch(state: TentsState, start: [number, number], ...path: [number, number][]) {
  const t = new TentsTouch(state, { x: start[0], y: start[1] });
  for (const [x, y] of path) t.moveTo({ x, y });
  return t.finish();
}

describe('Tents taps and swipes', () => {
  it('puts up a tent with a tap on an empty square, and takes it down with another', () => {
    let state = small();
    expect(touch(state, [0.5, 0.5])).toEqual({ kind: 'tent', at: { x: 0, y: 0 } });
    state = game.applyMove(state, touch(state, [0.5, 0.5])!)!;
    expect(touch(state, [0.4, 0.6])).toEqual({ kind: 'clear', at: { x: 0, y: 0 } });
  });

  it('marks grass with a short swipe inside a square, but keeps a wobbly tap a tap', () => {
    const state = small();
    expect(touch(state, [2.3, 2.5], [2.7, 2.5])).toEqual({ kind: 'grass', at: { x: 2, y: 2 } });
    expect(touch(state, [2.5, 2.5], [2.6, 2.55], [2.5, 2.5])).toEqual({
      kind: 'tent',
      at: { x: 2, y: 2 },
    });
  });

  it('acts only on the square where the touch starts, however far it goes', () => {
    expect(touch(small(), [0.5, 2.5], [2.5, 2.5], [3.5, 2.5])).toEqual({
      kind: 'grass',
      at: { x: 0, y: 2 },
    });
  });

  it('ignores trees, and touches that start on the numbers round the grid', () => {
    expect(touch(small(), [1.5, 0.5])).toBeNull(); // a tree
    expect(touch(small(), [0.5, -0.4])).toBeNull(); // column 0's number
    expect(touch(small(), [-0.4, 2.5], [0.5, 2.5])).toBeNull(); // row 2's number
  });

  it('takes grass off with a swipe or a tap, and leaves a tent alone when swiped', () => {
    let state = grass(small(), [2, 2]);
    expect(touch(state, [2.7, 2.5], [2.3, 2.5])).toEqual({ kind: 'clear', at: { x: 2, y: 2 } });
    expect(touch(state, [2.5, 2.5])).toEqual({ kind: 'clear', at: { x: 2, y: 2 } });
    state = tent(state, [0, 0]);
    expect(touch(state, [0.3, 0.5], [0.7, 0.5])).toBeNull();
  });
});

describe('Tents thinking mode', () => {
  /** A touch in thinking mode: a tap, or a short swipe if `swipe`. */
  function think(state: TentsState, x: number, y: number, swipe = false) {
    const t = new TentsTouch(state, { x: x + 0.3, y: y + 0.5 }, { thinking: true });
    if (swipe) t.moveTo({ x: x + 0.7, y: y + 0.5 });
    return t.finish();
  }

  it('makes taps and swipes tentative, and protects sure tents and grass', () => {
    let state = grass(tent(small(), [0, 0]), [2, 0]);
    expect(think(state, 3, 1)).toEqual({ kind: 'tent', at: { x: 3, y: 1 }, tentative: true });
    expect(think(state, 2, 2, true)).toEqual({
      kind: 'grass',
      at: { x: 2, y: 2 },
      tentative: true,
    });
    expect(think(state, 0, 0)).toBeNull(); // a sure tent
    expect(think(state, 2, 0, true)).toBeNull(); // sure grass
    state = game.applyMove(state, think(state, 3, 1)!)!;
    expect(think(state, 3, 1)).toEqual({ kind: 'clear', at: { x: 3, y: 1 } });
  });

  it('places tentative tents and grass that can be kept or discarded', () => {
    let state = tent(small(), [0, 0]);
    state = game.applyMove(state, { kind: 'tent', at: { x: 3, y: 1 }, tentative: true })!;
    state = game.applyMove(state, { kind: 'grass', at: { x: 2, y: 2 }, tentative: true })!;
    const discarded = game.applyMove(state, { kind: 'discard-thoughts' })!;
    expect([at(discarded, 0, 0), at(discarded, 3, 1), at(discarded, 2, 2)]).toEqual([
      TENT,
      BLANK,
      BLANK,
    ]);
    const kept = game.applyMove(state, { kind: 'keep-thoughts' })!;
    expect([at(kept, 3, 1), at(kept, 2, 2)]).toEqual([TENT, NONTENT]);
    expect(kept.tentative.includes(1)).toBe(false);
  });

  it('counts tentative tents towards the solution', () => {
    let state = tent(small(), [0, 0], [3, 1]);
    state = game.applyMove(state, { kind: 'tent', at: { x: 2, y: 3 }, tentative: true })!;
    expect(state.completed).toBe(true);
  });
});

describe('Tents sizes and difficulties', () => {
  it('offers 6×6 to 12×12 in steps of two, at Easy and Hard', () => {
    expect(game.presets().map((p) => p.name)).toEqual(['6×6', '8×8', '10×10', '12×12']);
    expect(game.difficulties).toEqual(['Easy', 'Hard']);
  });

  it('writes the original’s full parameters, and reads its short ones', () => {
    expect(encodeParams(game.defaultParams())).toBe('8x8de');
    expect(encodeParams(decodeParams('10x6'))).toBe('10x6de');
    expect(encodeParams(decodeParams('12'))).toBe('12x12de');
    expect(encodeParams(decodeParams('7x9dt'))).toBe('7x9dt');
    expect(encodeParams(decodeParams('7x9dq'))).toBe('7x9de'); // unknown letter: as before, as in the original
  });

  it('refuses sizes outside 6 to 15', () => {
    expect(game.validateParams(decodeParams('5x8de'))).toBe(
      'Width and height must both be between 6 and 15',
    );
    expect(game.validateParams(decodeParams('8x16dt'))).toBe(
      'Width and height must both be between 6 and 15',
    );
    expect(game.validateParams(decodeParams('6x15dt'))).toBeNull();
  });

  it('generates solvable puzzles for every preset and difficulty, and for custom sizes', () => {
    const sizes = [
      ...game.presets().map((p) => p.params),
      game.customParams({ w: 6, h: 15 }),
      game.customParams({ w: 15, h: 15 }),
    ];
    for (const params of sizes) {
      for (const difficulty of [0, 1]) {
        const session = new GameSession(game, game.withDifficulty!(params, difficulty));
        session.newGame(undefined, '1');
        expect(session.solve(), session.gameId).toBe(true);
        expect(session.isCompleted).toBe(true);
      }
    }
  });

  it('fills custom fields from the current size', () => {
    expect(
      game.customFields(decodeParams('6x9')).map((f) => [f.key, f.value, f.min, f.max]),
    ).toEqual([
      ['w', 6, 6, 15],
      ['h', 9, 6, 15],
    ]);
  });
});

describe('GameSession with Tents', () => {
  it('regenerates the same puzzle from a seed, and supports undo/redo', () => {
    const session = new GameSession(game, decodeParams('8x8de'));
    session.newGame(undefined, '1');
    expect(session.description).toBe(
      reference.find((r) => r.params === '8x8de' && r.seed === '1')!.description,
    );
    expect(session.gameId).toBe('8x8de#1');

    const blank = session.state.squares.indexOf(BLANK);
    const square = { x: blank % 8, y: Math.floor(blank / 8) };
    expect(session.move({ kind: 'tent', at: square })).toBe(true);
    session.undo();
    expect(session.state.squares[blank]).toBe(BLANK);
    session.redo();
    expect(session.state.squares[blank]).toBe(TENT);
  });
});
