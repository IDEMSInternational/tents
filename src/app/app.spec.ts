import { TestBed } from '@angular/core/testing';
import { BLANK } from '../games/tents/description';
import { App } from './app';

/**
 * Tents in the shared app. The shared screens' own tests are in
 * games-common-core, beside the code in src/container, and run with these.
 */
describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    history.replaceState(null, ''); // the home page
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('renders a Tents board inside the puzzle shell', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Tents');
    expect(element.querySelector('tents-board svg')).toBeTruthy();
    expect(element.querySelectorAll('tents-board .tree').length).toBeGreaterThan(0);
    expect(element.querySelector('puzzle-splash img')?.getAttribute('src')).toBe(
      'studio/idems-games-logo.jpg',
    );
  });

  it('has a Thinking switch whose dotted tents can be kept or discarded', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      screens: {
        endTutorial(): void;
        openFreePlay(): void;
        play(): { move(m: unknown): void; state(): { w: number; squares: Uint8Array } };
      };
    };
    app.screens.endTutorial();
    app.screens.openFreePlay();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const buttons = () =>
      Array.from(element.querySelectorAll('.thinking button')).map((b) => b.textContent?.trim());

    expect(buttons()).toEqual([]); // Keep and Discard appear only while thinking
    (element.querySelector('.thinking input[role="switch"]') as HTMLInputElement).click();
    await fixture.whenStable();
    expect(buttons()).toEqual(['Keep', 'Discard']);

    const state = app.screens.play()!.state();
    const blank = state.squares.indexOf(BLANK);
    const at = { x: blank % state.w, y: Math.floor(blank / state.w) };
    app.screens.play()!.move({ kind: 'tent', at, tentative: true });
    await fixture.whenStable();
    expect(element.querySelector('tents-board .tent.tentative')).toBeTruthy();

    (element.querySelectorAll('.thinking button')[1] as HTMLButtonElement).click(); // Discard
    await fixture.whenStable();
    expect(element.querySelector('tents-board .tent')).toBeNull();
  });
});
