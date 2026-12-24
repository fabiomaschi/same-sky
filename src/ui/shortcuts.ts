import type { UiContext } from './context';
import { toggleLayer } from './layers';
import { flyToTrack } from './look';
import { toggleOutside } from './outside';
import type { PanelHost } from './panels';
import { resetView } from './presets';
import { changeSpeed } from './speed';
import { goToNow, stepTime } from './timebar';
import { toggleFullscreen } from './topbar';

const TYPING = 'input, select, textarea, [contenteditable]';
const CONTROLS = 'button, a, summary, [role=tab]';

/** W A S D Q E steer the camera (render/input.ts) and Page Up / Page Down turn the pages of a tour. */
export function bindShortcuts(
  ctx: UiContext, actions: { panels: PanelHost; find(): void; openHelp(): void; dismissWelcome(): void },
): void {
  const { store } = ctx;
  const step = (unit: 'hour' | 'day', direction: 1 | -1): void => { store.set({ timeMs: stepTime(store.get(), unit, direction) }); };
  const speed = (direction: 1 | -1): void => { store.set({ rate: changeSpeed(store.get().rate, direction), playing: true }); };

  const keys: Record<string, (event: KeyboardEvent) => void> = {
    ' ': () => { store.set({ playing: !store.get().playing }); },
    arrowleft: (event) => { step(event.shiftKey ? 'day' : 'hour', -1); },
    arrowright: (event) => { step(event.shiftKey ? 'day' : 'hour', 1); },
    arrowup: () => { speed(1); },
    arrowdown: () => { speed(-1); },
    r: () => { store.set({ rate: -store.get().rate, playing: true }); },
    n: () => { goToNow(ctx); },
    c: () => { toggleLayer(ctx, 'constellationLines'); },
    l: () => { toggleLayer(ctx, 'starNames'); },
    g: () => { toggleLayer(ctx, 'ground'); },
    b: () => { toggleLayer(ctx, 'atmosphere'); },
    m: () => { flyToTrack(ctx, 'moon'); },
    f: toggleFullscreen,
    t: () => { if (!ctx.player.current) actions.panels.toggle('tours'); },
    home: () => { actions.panels.close(); resetView(ctx); },
    o: () => { if (!ctx.player.current) toggleOutside(ctx); },
    '/': () => { if (!ctx.player.current) actions.find(); },
    '?': actions.openHelp,
    escape: () => { actions.panels.close(); actions.dismissWelcome(); },
  };

  // Clicking a button leaves the focus on it. Space should then still pause time, and press the
  // button only for someone who arrived there by keyboard.
  let keyboardFocus = false;
  addEventListener('pointerdown', () => { keyboardFocus = false; }, true);
  addEventListener('keydown', (event) => { if (event.key === 'Tab') keyboardFocus = true; }, true);

  addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    const target = event.target instanceof Element ? event.target : document.body;
    if (target.matches(TYPING)) return;
    if (event.key === ' ' && target.matches(CONTROLS)) {
      if (keyboardFocus) return;
      (target as HTMLElement).blur();
    }
    const action = keys[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    action(event);
  });
}
