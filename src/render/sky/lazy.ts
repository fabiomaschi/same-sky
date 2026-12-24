import { Group } from 'three';
import type { FrameContext, Label, SceneLayer } from '../layer';

/** Stands in for a layer whose data is still loading. */
export class LazyLayer implements SceneLayer {
  readonly object = new Group();
  readonly ready: Promise<void>;
  private inner: SceneLayer | null = null;
  private disposed = false;

  constructor(loading: Promise<SceneLayer>) {
    this.ready = loading.then((layer) => {
      if (this.disposed) { layer.dispose?.(); return; }
      this.inner = layer;
      this.object.add(layer.object);
    });
  }

  update(ctx: FrameContext): void { this.inner?.update(ctx); }
  labels(ctx: FrameContext): Label[] { return this.inner?.labels?.(ctx) ?? []; }
  dispose(): void {
    this.disposed = true;
    this.inner?.dispose?.();
  }
}
