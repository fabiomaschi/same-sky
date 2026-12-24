import type { Store } from '../core/store';
import type { Tour } from '../core/types';
import type { View3D } from '../render';

export const TOURS: Tour[] = [];

/** STUB, to be replaced by the real player. */
export class TourPlayer {
  current: { tour: Tour; index: number } | null = null;
  constructor(_store: Store, _view: View3D) {}
  start(_tourId: string, _step = 0): void {}
  next(): void {}
  previous(): void {}
  goTo(_index: number): void {}
  stop(): void {}
  subscribe(_fn: () => void): () => void { return () => {}; }
}
