import type { Store } from '../core/store';
import type { SimState } from '../core/types';
import type { View3D } from '../render';
import type { TourPlayer } from '../tours';
import type { Finder } from './finder';

export type State = Readonly<SimState>;

export interface UiContext {
  store: Store;
  view: View3D;
  player: TourPlayer;
  finder: Finder;
  /** Runs on every change, so on every frame while time runs. Must be cheap. Also runs once at once. */
  onChange(fn: (state: State) => void): void;
  /** Runs at most four times a second: the place for astronomy. Also runs once at once. */
  onTick(fn: (state: State) => void): void;
  /** Short message at the bottom, also read out by screen readers. */
  toast(message: string): void;
}

const TICK_MS = 250;

export function createSchedule(store: Store): Pick<UiContext, 'onChange' | 'onTick'> {
  const fast: ((state: State) => void)[] = [];
  const slow: ((state: State) => void)[] = [];
  let last = -Infinity;
  let pending = false;

  const tick = (): void => {
    pending = false;
    last = performance.now();
    for (const fn of slow) fn(store.get());
  };
  store.subscribe((state) => {
    for (const fn of fast) fn(state);
    if (pending) return;
    pending = true;
    // Always through a timer: a click that changes the store three times costs one update.
    setTimeout(tick, Math.max(0, last + TICK_MS - performance.now()));
  });
  return {
    onChange(fn) { fast.push(fn); fn(store.get()); },
    onTick(fn) { slow.push(fn); fn(store.get()); },
  };
}
