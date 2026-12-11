import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { BoardFinger } from '@studio/container/board-finger';
import { placeLabel } from '@studio/container/board-label';
import { BoardLabelView } from '@studio/container/board-label-view';
import { BoardPointer } from '@studio/container/board-pointer';
import { Point } from '@studio/engine/geometry';
import { BLANK, NONTENT, TENT, TREE } from '../description';
import { DEFAULT_SLOP, TentsTouch } from '../input';
import { TentsMove } from '../moves';
import { TentsState, findMistakes } from '../state';
import { TentsHint } from '../tutorial';

/** Boards created so far, for unique ids. */
let boards = 0;

/** Room for the numbers above and left of the grid, in squares. */
const MARGIN = 0.8;

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Board for Tents, drawn as SVG in square units: the grid at (0, 0) to
 * (w, h), each column's number above it and each row's to its left.
 * Emits moves; never changes state itself.
 */
@Component({
  selector: 'tents-board',
  imports: [BoardFinger, BoardLabelView],
  templateUrl: './tents-board.html',
  styleUrl: './tents-board.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TentsBoard {
  readonly state = input.required<TentsState>();
  /** Tutorial guidance: highlights squares, a row or column, and animates the gesture. */
  readonly hint = input<TentsHint | null>(null);
  /** Thinking mode: new tents and grass are tentative, drawn dotted. */
  readonly thinking = input(false);
  /** Show mistakes: touching tents, unpaired trees and tents, and broken numbers, in red. */
  readonly showMistakes = input(false);
  readonly move = output<TentsMove>();

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  /** The finger on the board. */
  private readonly pointer = new BoardPointer<TentsTouch>(() => this.svg().nativeElement);
  /** The id of this board's clip path (unique: the tutorial and the game may both have a board). */
  protected readonly clipId = `tents-paper-${++boards}`;
  /** The square of the swipe in progress, which gains or loses grass when the finger lifts. */
  protected readonly swipe = signal<Point | null>(null);

  protected readonly viewBox = computed(() => {
    const { w, h } = this.state();
    return `${-MARGIN} ${-MARGIN} ${w + MARGIN + 0.1} ${h + MARGIN + 0.1}`;
  });

  protected readonly gridLines = computed(() => {
    const { w, h } = this.state();
    const lines: Segment[] = [];
    for (let x = 1; x < w; x++) lines.push({ x1: x, y1: 0, x2: x, y2: h });
    for (let y = 1; y < h; y++) lines.push({ x1: 0, y1: y, x2: w, y2: y });
    return lines;
  });

  /** Everything on the board, square by square, and the numbers. */
  protected readonly view = computed(() => {
    const state = this.state();
    const { w } = state;
    const mistakes = this.showMistakes() ? findMistakes(state) : null;
    const swipe = this.swipe();
    const swiped = swipe ? swipe.y * w + swipe.x : -1;

    const trees: { x: number; y: number; wrong: boolean }[] = [];
    const tents: { x: number; y: number; wrong: boolean; tentative: boolean }[] = [];
    /** `going`: being swiped away; `coming`: being swiped on (not placed yet). */
    const grass: { x: number; y: number; tentative: boolean; going: boolean; coming: boolean }[] =
      [];

    state.squares.forEach((square, i) => {
      const x = i % w;
      const y = Math.floor(i / w);
      const tentative = state.tentative[i] === 1;
      if (square === TREE) trees.push({ x, y, wrong: !!mistakes?.unpaired.has(i) });
      else if (square === TENT) {
        const wrong = !!mistakes && (mistakes.touching.has(i) || mistakes.unpaired.has(i));
        tents.push({ x, y, wrong, tentative });
      } else if (square === NONTENT) {
        grass.push({ x, y, tentative, going: i === swiped, coming: false });
      } else if (square === BLANK && i === swiped) {
        grass.push({ x, y, tentative: this.thinking(), going: false, coming: true });
      }
    });

    const numbers = Array.from(state.numbers, (n, line) => ({
      n,
      x: line < w ? line + 0.5 : -MARGIN / 2,
      y: line < w ? -MARGIN / 2 : line - w + 0.5,
      broken: !!mistakes?.numbers.has(line),
    }));
    return { trees, tents, grass, numbers };
  });

  /** Hint outlines, and where the animated finger goes. */
  protected readonly hintView = computed(() => {
    const hint = this.hint();
    if (!hint) return null;
    const { w, h } = this.state();
    const centre = { x: hint.square.x + 0.5, y: hint.square.y + 0.5 };
    // A row or column, from its number to the far edge.
    const line =
      hint.line === undefined
        ? null
        : hint.line < w
          ? { x: hint.line, y: -MARGIN, w: 1, h: h + MARGIN }
          : { x: -MARGIN, y: hint.line - w, w: w + MARGIN, h: 1 };
    return {
      square: hint.square,
      outline: hint.outline ?? null,
      line,
      // A swipe: a short stroke across the middle of the square; or a tap on it.
      along:
        hint.gesture === 'swipe'
          ? [
              { x: centre.x - 0.22, y: centre.y },
              { x: centre.x + 0.22, y: centre.y },
            ]
          : null,
      tap: hint.gesture === 'swipe' ? null : centre,
    };
  });

  /** A tutorial note about the hinted square. */
  protected readonly noteLabel = computed(() => {
    const hint = this.hint();
    if (!hint?.note || this.swipe()) return null;
    const { x, y } = hint.square;
    return placeLabel(hint.note, { x, y, w: 1, h: 1 }, this.state());
  });

  protected onPointerDown(event: PointerEvent): void {
    this.pointer.down(
      event,
      (at) => new TentsTouch(this.state(), at, { slop: this.slop(), thinking: this.thinking() }),
    );
  }

  protected onPointerMove(event: PointerEvent): void {
    const touch = this.pointer.move(event);
    // Previewed only if the swipe does something (not on a tent, nor off the grid).
    if (touch?.isSwipe && touch.finish()) this.swipe.set(touch.square);
  }

  protected onPointerUp(event: PointerEvent): void {
    const move = this.pointer.up(event)?.finish();
    this.cancelTouch();
    if (move) this.move.emit(move);
  }

  protected cancelTouch(): void {
    this.pointer.cancel();
    this.swipe.set(null);
  }

  /**
   * How far the finger may wander and still tap, in squares: about 8 pixels
   * (finger jitter), but never so much that a short swipe on a small square
   * can't mark grass.
   */
  private slop(): number {
    const pixelsPerSquare = this.pointer.pixelsPerSquare();
    if (!pixelsPerSquare) return DEFAULT_SLOP;
    return Math.min(Math.max(8 / pixelsPerSquare, 0.1), 0.35);
  }
}
