import './style.css';
import { APP_NAME } from './core/config';
import { defaultState, Store } from './core/store';
import { decodeState } from './core/url';
import { View3D } from './render';
import { TourPlayer } from './tours';
import { mountUI } from './ui';

document.title = APP_NAME;

const base = defaultState();
const shared = decodeState(location.hash);
const store = new Store({ ...base, ...shared, layers: { ...base.layers, ...shared?.layers } });
const view = new View3D(document.querySelector<HTMLElement>('#view')!, store);
const player = new TourPlayer(store, view);
mountUI(document.querySelector<HTMLElement>('#ui')!, { store, view, player });

// Opening a shared link in a tab that already runs the app only changes the hash.
addEventListener('hashchange', () => {
  const link = decodeState(location.hash);
  if (!link) return;
  player.stop();
  store.set({ ...link, layers: { ...base.layers, ...link.layers } });
});

let last = performance.now();
function frame(now: number): void {
  // Cap the step so a background tab does not jump ahead when it wakes up.
  store.tick(Math.min(now - last, 250));
  last = now;
  view.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/** Handy in the browser console, and used by scripts/shot.mjs. */
declare global { interface Window { app: { store: Store; view: View3D; player: TourPlayer } } }
window.app = { store, view, player };
