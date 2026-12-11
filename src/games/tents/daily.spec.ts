import { dailyPuzzle } from '@studio/engine/daily';
import { GameSession } from '@studio/engine/game-session';
import { tentsGame } from './tents-game';

describe('Tents daily puzzles', () => {
  // A promise to players: everyone gets the same puzzle on the same day,
  // whatever the version. If this fails, the generator, the schedule or
  // the date rule has changed the daily puzzles.
  it.each([
    ['2026-12-14', 0, '6x6de:abda_egi,2,1,1,1,0,2,2,0,3,0,1,1'], // Monday, Easy
    ['2026-12-14', 1, '8x8de:abcddibiabj_e,1,3,1,2,2,0,3,0,2,2,1,2,1,1,2,1'], // Monday, Medium
    ['2026-12-14', 2, '6x6dt:_aamcahb,2,1,1,1,1,1,2,1,1,1,0,2'], // Monday, Hard
    ['2026-12-17', 1, '10x10de:eamdbcgcabhbdgc_bgaad,2,2,2,2,3,1,2,2,1,3,1,3,1,1,4,0,3,2,1,4'], // Thursday, Medium
    ['2026-12-17', 2, '8x8dt:jba_bhbaik_cc,2,1,3,0,2,1,2,1,1,3,1,1,2,1,2,1'], // Thursday, Hard
    ['2026-12-20', 0, '8x8de:acbiccddlbb_g,1,3,1,3,1,0,3,0,3,1,1,2,1,1,2,1'], // Sunday, Easy
    [
      '2026-12-20',
      1,
      '12x12de:bead_bdjghhecb_cc_ipajccb_caa,2,4,2,2,2,2,2,4,1,2,3,2,5,1,3,1,2,2,2,2,1,4,2,3',
    ], // Sunday, Medium
    ['2026-12-20', 2, '10x10dt:aaadheac_ecgc_breadh_,3,1,3,1,2,1,3,1,3,2,5,0,3,1,1,2,3,0,4,1'], // Sunday, Hard
  ])('%s at level %i is always %s', (date, level, expected) => {
    const puzzle = dailyPuzzle('tents', tentsGame.daily!, date, level)!;
    const session = new GameSession(tentsGame, puzzle.params, puzzle.seed);
    expect(`${tentsGame.encodeParams(session.params)}:${session.description}`).toBe(expected);
  });

  it('numbers the puzzles from the first day, Friday 11 December 2026', () => {
    expect(dailyPuzzle('tents', tentsGame.daily!, '2026-12-11', 0)?.number).toBe(1);
  });
});
