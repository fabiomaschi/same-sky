import type { Store } from '../core/store';
import type { Viewpoint } from '../core/types';

/** STUB, to be replaced by the real engine. */
export class View3D {
  readonly ready: Promise<void> = Promise.resolve();
  constructor(_host: HTMLElement, private store: Store) {}
  render(): void {}
  async flyTo(view: Viewpoint, opts: { pane?: number; ms?: number } = {}): Promise<void> {
    this.store.setView(view, opts.pane);
  }
  dispose(): void {}
}
