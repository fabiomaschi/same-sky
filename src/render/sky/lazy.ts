import { Group } from 'three';
import type { FrameContext, Label, SceneLayer } from '../layer';

/** Stands in for a layer whose data is still loading. It stays empty if an optional layer fails to load. */
export class LazyLayer implements SceneLayer {
  readonly object = new Group();
  readonly ready: Promise<void>;
  private inner: SceneLayer | null = null;
  private disposed = false;

  constructor(loading: Promise<SceneLayer>, importance: 'needed' | 'optional' = 'needed') {
    const ready = loading.then((layer) => {
      if (this.disposed) { layer.dispose?.(); return; }
      this.inner = layer;
      this.object.add(layer.object);
    });
    this.ready = importance === 'needed' ? ready : ready.catch((error: unknown) => { console.warn(error); });
  }

  update(ctx: FrameContext): void { this.inner?.update(ctx); }
  labels(ctx: FrameContext): Label[] { return this.inner?.labels?.(ctx) ?? []; }
  dispose(): void {
    this.disposed = true;
    this.inner?.dispose?.();
  }
}
