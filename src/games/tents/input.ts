import { Point, squareAt } from '@studio/engine/geometry';
import { BLANK, NONTENT, TREE } from './description';
import { TentsMove } from './moves';
import { TentsState } from './state';

/**
 * How far (in squares) the finger may wander and still make a tap. Further
 * makes a swipe, which marks the square as grass.
 */
export const DEFAULT_SLOP = 0.25;

/**
 * One touch on the board, which acts on the square where it starts only.
 * A tap on an empty square puts up a tent; a tap on a tent or on grass
 * clears it. A short swipe marks an empty square as grass ("no tent
 * here"), or clears grass. A touch that starts on the numbers round the
 * grid does nothing. Positions are in squares.
 *
 * In thinking mode, new tents and grass are tentative (drawn dotted), and
 * sure ones are protected: they can't be tapped or swiped away, so
 * discarding a hypothesis never loses work the player was sure of.
 */
export class TentsTouch {
  private readonly state: TentsState;
  private readonly start: { x: number; y: number };
  private readonly slop: number;
  private readonly thinking: boolean;
  /** The square the touch acts on. */
  readonly square: Point;
  /** True once the finger has moved further than the slop from where it touched down. */
  private moved = false;
  /** True if the touch started off the grid (on the numbers round it): it does nothing. */
  private readonly offGrid: boolean;

  /**
   * `slop`: how far (in squares) the finger may move and still tap, see
   * DEFAULT_SLOP. `thinking`: thinking mode.
   */
  constructor(
    state: TentsState,
    start: { x: number; y: number },
    { slop = DEFAULT_SLOP, thinking = false } = {},
  ) {
    this.state = state;
    this.start = start;
    this.slop = slop;
    this.thinking = thinking;
    this.square = squareAt(state, start.x, start.y);
    this.offGrid = start.x < 0 || start.y < 0 || start.x >= state.w || start.y >= state.h;
  }

  /** Follows the finger. */
  moveTo(p: { x: number; y: number }): void {
    if (Math.hypot(p.x - this.start.x, p.y - this.start.y) > this.slop) this.moved = true;
  }

  /** True once the finger has moved beyond the slop: a swipe, not a tap. */
  get isSwipe(): boolean {
    return this.moved;
  }

  /** The move this touch makes when released, or null if it would do nothing. */
  finish(): TentsMove | null {
    const at = this.square;
    const i = at.y * this.state.w + at.x;
    const square = this.state.squares[i];
    if (this.offGrid || square === TREE) return null;
    const sure = square !== BLANK && !this.state.tentative[i];
    if (this.thinking && sure) return null; // protected while thinking
    const tentative = this.thinking ? { tentative: true } : {};
    if (this.isSwipe) {
      if (square === BLANK) return { kind: 'grass', at, ...tentative };
      return square === NONTENT ? { kind: 'clear', at } : null; // a swipe leaves a tent alone
    }
    return square === BLANK ? { kind: 'tent', at, ...tentative } : { kind: 'clear', at };
  }
}
