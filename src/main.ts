import './style.css';
import { BODIES } from './astro';
import { APP_NAME } from './core/config';
import { language, t } from './core/i18n';
import { defaultState, Store } from './core/store';
import { BODY_IDS, type BodyId } from './core/types';
import { decodeState } from './core/url';
import { View3D } from './render';
import { TourPlayer } from './tours';
import { localName, mountUI } from './ui';

document.title = APP_NAME;
document.documentElement.lang = language;

const root = document.querySelector<HTMLElement>('#ui')!;
const radiiKm = Object.fromEntries(BODY_IDS.map((id) => [id, BODIES[id].radiusKm])) as Record<BodyId, number>;

const base = defaultState();
const shared = decodeState(location.hash, radiiKm, localName);
const store = new Store({ ...base, ...shared, layers: { ...base.layers, ...shared?.layers } });
const view = createView();
const player = new TourPlayer(store, view);
mountUI(root, { store, view, player });

// Opening a shared link in a tab that already runs the app only changes the hash.
addEventListener('hashchange', () => {
  const link = decodeState(location.hash, radiiKm, localName);
  if (!link) return;
  player.stop();
  store.set({ ...link, layers: { ...base.layers, ...link.layers } });
});

let last = performance.now();
function frame(now: number): void {
  requestAnimationFrame(frame); // first, so that one bad frame cannot stop the ones after it
  // Cap the step so a background tab does not jump ahead when it wakes up.
  store.tick(Math.min(now - last, 250));
  last = now;
  view.render();
}
requestAnimationFrame(frame);

view.ready.catch((error: unknown) => {
  console.error(error);
  showProblem(t({
    en: 'Some of the sky could not be loaded. Please check your connection and reload the page.',
    fr: 'Une partie du ciel n’a pas pu être chargée. Vérifiez votre connexion, puis rechargez la page.',
  }));
});

function createView(): View3D {
  try {
    return new View3D(document.querySelector<HTMLElement>('#view')!, store);
  } catch (error) {
    showProblem(t({
      en: 'This simulation needs 3D graphics (WebGL 2), which this browser does not offer. '
        + 'Please update it, switch on hardware acceleration, or try another browser.',
      fr: 'Cette simulation a besoin de graphismes 3D (WebGL 2), que ce navigateur ne propose pas. '
        + 'Mettez-le à jour, activez l’accélération matérielle ou essayez un autre navigateur.',
    }));
    throw error;
  }
}

function showProblem(message: string): void {
  const box = document.createElement('p');
  box.className = 'problem';
  box.setAttribute('role', 'alert');
  box.textContent = message;
  root.append(box);
}

/** Handy in the browser console, and used by scripts/shot.mjs. */
declare global { interface Window { app: { store: Store; view: View3D; player: TourPlayer } } }
window.app = { store, view, player };
