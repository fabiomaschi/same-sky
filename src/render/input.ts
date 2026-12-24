/** Mouse, touch and keyboard, translated into the pure moves of navigate.ts. */
import type { BodyId, Vec3, Viewpoint } from '../core/types';
import { clamp } from './camera';
import { drag, glide, zoom } from './navigate';

/** What the input needs from the engine. Coordinates are CSS pixels relative to the host. */
export interface InputHost {
  paneAt(x: number, y: number): number;
  view(pane: number): Viewpoint | null;
  timeMs(): number;
  degPerPx(pane: number): number;
  activePane(): number;
  activate(pane: number): void;
  /** The user takes over the camera: stop any flight. */
  grab(pane: number): void;
  apply(pane: number, view: Viewpoint): void;
  bodyAt(pane: number, x: number, y: number): BodyId | null;
  select(body: BodyId): void;
  visit(body: BodyId, pane: number): void;
}

const CLICK_SLOP_PX = 5;
const DOUBLE_CLICK_MS = 350;
/** Time constant with which the camera catches up with the hand. */
const GLIDE_MS = 70;
const KEY_DRAG_PX_PER_S = 420;
const KEY_ZOOM_PER_S = 1.6;
const MOVE_KEYS: Readonly<Record<string, Vec3>> = {
  KeyW: [0, 0, -1], KeyS: [0, 0, 1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyE: [0, 1, 0], KeyQ: [0, -1, 0],
};

interface Pointer { x: number; y: number }

export class PaneInput {
  private readonly pointers = new Map<number, Pointer>();
  private readonly keys = new Set<string>();
  private readonly instant = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly abort = new AbortController();
  /** Pane that receives the current gesture and what is left of its glide. */
  private pane = 0;
  private pending = { dx: 0, dy: 0, zoom: 0 };
  private travelled = 0;
  private lastClick = { timeMs: -Infinity, x: 0, y: 0 };
  /** Free flight: distances to the nearest ground per second. */
  private speed = 0.6;
  private lastUpdate = performance.now();

  constructor(private readonly host: HTMLElement, private readonly engine: InputHost) {
    host.style.touchAction = 'none';
    host.style.cursor = 'grab';
    const { signal } = this.abort;
    host.addEventListener('pointerdown', this.onDown, { signal });
    host.addEventListener('pointermove', this.onMove, { signal });
    host.addEventListener('pointerup', this.onUp, { signal });
    host.addEventListener('pointercancel', this.onCancel, { signal });
    host.addEventListener('wheel', this.onWheel, { signal, passive: false });
    window.addEventListener('keydown', this.onKeyDown, { signal });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); }, { signal });
    window.addEventListener('blur', () => { this.keys.clear(); }, { signal });
  }

  dispose(): void { this.abort.abort(); }

  /** Once per frame: apply what the hand and the keys asked for. */
  update(now: number): void {
    const seconds = Math.min(now - this.lastUpdate, 100) / 1000;
    this.lastUpdate = now;
    this.applyKeys(seconds);
    const { pending } = this;
    if (pending.dx === 0 && pending.dy === 0 && pending.zoom === 0) return;
    const view = this.engine.view(this.pane);
    const share = this.instant.matches ? 1 : 1 - Math.exp(-seconds * 1000 / GLIDE_MS);
    const settle = (rest: number, done: number): number => (Math.abs(rest) < done ? 0 : rest * (1 - share));
    const step = { dx: pending.dx * share, dy: pending.dy * share, zoom: pending.zoom * share };
    this.pending = { dx: settle(pending.dx, 0.05), dy: settle(pending.dy, 0.05), zoom: settle(pending.zoom, 0.0005) };
    if (!view) return;
    let next = view;
    if (step.dx !== 0 || step.dy !== 0) next = drag(next, step.dx, step.dy, this.engine.degPerPx(this.pane), this.engine.timeMs());
    if (step.zoom !== 0 && next.kind !== 'free') next = zoom(next, Math.exp(step.zoom));
    this.engine.apply(this.pane, next);
  }

  private applyKeys(seconds: number): void {
    if (this.keys.size === 0) return;
    const pane = this.engine.activePane(), view = this.engine.view(pane);
    if (!view) return;
    const move: [number, number, number] = [0, 0, 0];
    for (const key of this.keys) MOVE_KEYS[key].forEach((v, i) => { move[i] += v; });
    if (view.kind === 'free') {
      const step = this.speed * seconds;
      this.engine.apply(pane, glide(view, [move[0] * step, move[1] * step, move[2] * step], this.engine.timeMs()));
      return;
    }
    // Everywhere else W A S D turn the camera and Q E zoom.
    this.retarget(pane);
    this.pending.dx -= move[0] * KEY_DRAG_PX_PER_S * seconds;
    this.pending.dy -= move[2] * KEY_DRAG_PX_PER_S * seconds;
    this.pending.zoom -= move[1] * KEY_ZOOM_PER_S * seconds;
  }

  private retarget(pane: number): void {
    if (pane !== this.pane) this.pending = { dx: 0, dy: 0, zoom: 0 };
    this.pane = pane;
  }

  /** Forget the glide, e.g. when the hand comes down on a turning globe. */
  private hold(pane: number): void {
    this.pane = pane;
    this.pending = { dx: 0, dy: 0, zoom: 0 };
    this.engine.activate(pane);
  }

  private at(e: MouseEvent): Pointer {
    const box = this.host.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }

  private readonly onDown = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const at = this.at(e);
    if (this.pointers.size === 0) {
      const pane = this.engine.paneAt(at.x, at.y);
      if (pane < 0) return;
      this.hold(pane);
      this.travelled = 0;
    }
    this.host.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, at);
    this.host.style.cursor = 'grabbing';
  };

  private readonly onMove = (e: PointerEvent): void => {
    const at = this.at(e), before = this.pointers.get(e.pointerId);
    if (!before) {
      if (e.pointerType === 'mouse') this.showHover(at);
      return;
    }
    const others = [...this.pointers].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    this.pointers.set(e.pointerId, at);
    // Every finger contributes its share, so two fingers moving together drag like one.
    const dx = (at.x - before.x) / this.pointers.size, dy = (at.y - before.y) / this.pointers.size;
    const wasClick = this.travelled <= CLICK_SLOP_PX;
    this.travelled += Math.hypot(dx, dy);
    if (wasClick && this.travelled <= CLICK_SLOP_PX && others.length === 0) return;
    if (wasClick) this.engine.grab(this.pane);
    this.pending.dx += dx;
    this.pending.dy += dy;
    if (others.length === 1) {
      const gap = (p: Pointer): number => Math.max(20, Math.hypot(p.x - others[0].x, p.y - others[0].y));
      this.requestZoom(Math.log(gap(before) / gap(at)));
    }
  };

  private readonly onUp = (e: PointerEvent): void => {
    if (!this.pointers.delete(e.pointerId) || this.pointers.size > 0) return;
    this.host.style.cursor = 'grab';
    if (this.travelled > CLICK_SLOP_PX) return;
    const at = this.at(e), body = this.engine.bodyAt(this.pane, at.x, at.y);
    const { lastClick } = this;
    const isDouble = e.timeStamp - lastClick.timeMs < DOUBLE_CLICK_MS
      && Math.hypot(at.x - lastClick.x, at.y - lastClick.y) < 20;
    this.lastClick = { timeMs: isDouble ? -Infinity : e.timeStamp, ...at };
    if (!body) return;
    if (isDouble) this.engine.visit(body, this.pane);
    else this.engine.select(body);
  };

  private readonly onCancel = (e: PointerEvent): void => {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 0) this.host.style.cursor = 'grab';
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const at = this.at(e), pane = this.engine.paneAt(at.x, at.y);
    if (pane < 0 || this.pointers.size > 0) return;
    this.retarget(pane);
    this.engine.activate(pane);
    this.engine.grab(pane);
    const px = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 18 : e.deltaY;
    // Browsers report a trackpad pinch as a wheel with Ctrl and small steps.
    this.requestZoom(clamp(px, -240, 240) * (e.ctrlKey ? 0.01 : 0.0022));
  };

  private requestZoom(amount: number): void {
    if (this.engine.view(this.pane)?.kind === 'free') this.speed = clamp(this.speed * Math.exp(-amount), 0.02, 8);
    else this.pending.zoom = clamp(this.pending.zoom + amount, -4, 4);
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!(e.code in MOVE_KEYS) || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (!this.keys.has(e.code)) this.engine.grab(this.engine.activePane());
    this.keys.add(e.code);
  };

  private showHover(at: Pointer): void {
    const pane = this.engine.paneAt(at.x, at.y);
    this.host.style.cursor = pane >= 0 && this.engine.bodyAt(pane, at.x, at.y) ? 'pointer' : 'grab';
  }
}

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches('input, select, textarea'));
