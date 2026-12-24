import type { Viewpoint } from '../core/types';

export interface Motion { dx: number; dy: number; zoom: number }

const REST: Motion = { dx: 0, dy: 0, zoom: 0 };
/** What is left below this is not worth another frame. */
const DONE: Motion = { dx: 0.05, dy: 0.05, zoom: 0.0005 };
const MAX_ZOOM = 4;

/**
 * What the hand asked for and the camera has not done yet. It belongs to one view: when anything
 * else (a tour, a button, a flight) changes that view, the rest of the movement is forgotten.
 */
export class Momentum {
  private rest: Motion = REST;
  private view: Viewpoint | null = null;

  /** Call with the current view before adding or taking. */
  attach(view: Viewpoint | null): void {
    if (view !== this.view) this.rest = REST;
    this.view = view;
  }

  /** The view was changed by this very movement. */
  carryOn(view: Viewpoint | null): void { this.view = view; }

  add({ dx = 0, dy = 0, zoom = 0 }: Partial<Motion>): void {
    this.rest = {
      dx: this.rest.dx + dx, dy: this.rest.dy + dy,
      zoom: Math.min(MAX_ZOOM, Math.max(-MAX_ZOOM, this.rest.zoom + zoom)),
    };
  }

  stop(): void { this.rest = REST; }

  /** Take a share (0..1) of what is left; null when at rest. */
  take(share: number): Motion | null {
    const { rest } = this;
    if (rest.dx === 0 && rest.dy === 0 && rest.zoom === 0) return null;
    const left = (key: keyof Motion): number => (Math.abs(rest[key]) < DONE[key] ? 0 : rest[key] * (1 - share));
    this.rest = { dx: left('dx'), dy: left('dy'), zoom: left('zoom') };
    return { dx: rest.dx * share, dy: rest.dy * share, zoom: rest.zoom * share };
  }
}
