/** Text on top of the 3D picture: a 2D canvas, so that letters stay crisp at any zoom. */
import { conjugate, dot, rotate, DEG } from '../core/vec';
import type { Quat, Vec3 } from '../core/types';
import type { Label } from './layer';
import { INSET_RADIUS, type PaneRect } from './panes';

/** Maps directions to CSS pixels inside a pane and back. */
export interface Projection {
  rect: PaneRect;
  orientation: Quat;
  /** Vertical field of view. */
  fovDeg: number;
}

/** CSS pixels relative to the canvas, or null when behind the camera. */
export function project(p: Projection, direction: Vec3): [x: number, y: number] | null {
  const v = rotate(conjugate(p.orientation), direction);
  if (v[2] > -1e-6) return null;
  const focal = p.rect.height / 2 / Math.tan(p.fovDeg * DEG / 2);
  return [p.rect.x + p.rect.width / 2 - v[0] / v[2] * focal, p.rect.y + p.rect.height / 2 + v[1] / v[2] * focal];
}

/** A solid disc in front of the sky. Labels of things behind it are dropped. */
export interface SkyDisc { direction: Vec3; angularRadius: number }

export const isHidden = (direction: Vec3, discs: readonly SkyDisc[]): boolean =>
  discs.some((d) => dot(d.direction, direction) > Math.cos(d.angularRadius));

export interface PlacedLabel { text: string; star?: number; pane: number; x: number; y: number; width: number; height: number }

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const DEFAULT_SIZE = 12;
const MIN_SIZE = 8;
export const RING_PX = 11;
/** Labels that are already shown win ties, which stops flicker while things move. */
const LOYALTY = 1;

export class LabelOverlay {
  readonly canvas = document.createElement('canvas');
  private readonly g = this.canvas.getContext('2d')!;
  private readonly widths = new Map<string, number>();
  private shown = new Set<string>();
  private nextShown = new Set<string>();
  /** For hit tests. */
  placed: PlacedLabel[] = [];

  constructor() {
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.canvas.width = Math.round(width * pixelRatio);
    this.canvas.height = Math.round(height * pixelRatio);
    this.g.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  begin(): void {
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.placed = [];
    [this.shown, this.nextShown] = [this.nextShown, this.shown];
    this.nextShown.clear();
  }

  /** Fading picture of what a pane showed before a cut. */
  drawSnapshot(image: CanvasImageSource, rect: PaneRect, opacity: number, cornerRadius: number): void {
    this.g.save();
    this.g.beginPath();
    this.g.roundRect(rect.x, rect.y, rect.width, rect.height, cornerRadius);
    this.g.clip();
    this.g.globalAlpha = opacity;
    this.g.drawImage(image, rect.x, rect.y, rect.width, rect.height);
    this.g.restore();
  }

  drawInsetFrame(rect: PaneRect): void {
    const { g } = this;
    g.strokeStyle = 'rgba(190, 205, 235, 0.35)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(rect.x, rect.y, rect.width, rect.height, INSET_RADIUS);
    g.stroke();
  }

  /** A ring around the selected star, with four small ticks so that it reads as a pointer, not as a planet. */
  drawRing(direction: Vec3, projection: Projection, covered: readonly PaneRect[]): void {
    const { g } = this, { rect } = projection, at = project(projection, direction);
    if (!at || !contains(rect, at) || covered.some((c) => contains(c, at))) return;
    g.save();
    g.beginPath();
    g.rect(rect.x, rect.y, rect.width, rect.height);
    g.clip();
    g.translate(...at);
    g.beginPath();
    g.arc(0, 0, RING_PX, 0, 2 * Math.PI);
    for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      g.moveTo(x * RING_PX, y * RING_PX);
      g.lineTo(x * (RING_PX + 5), y * (RING_PX + 5));
    }
    for (const [color, width] of [['rgba(4, 6, 12, 0.7)', 4], ['#7ff0d0', 1.8]] as const) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke();
    }
    g.restore();
  }

  /** `covered`: panes lying on top of this one. */
  drawLabels(pane: number, labels: Label[], projection: Projection, covered: readonly PaneRect[]): void {
    const { g } = this, { rect } = projection;
    const key = (l: Label): string => `${pane}|${l.text}`;
    const rank = (l: Label): number => l.priority + (this.shown.has(key(l)) ? LOYALTY : 0);
    const sorted = labels.map((l) => ({ l, rank: rank(l) })).sort((a, b) => b.rank - a.rank);

    g.save();
    g.beginPath();
    g.rect(rect.x, rect.y, rect.width, rect.height);
    g.clip();
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    const boxes: PlacedLabel[] = [];
    for (const { l } of sorted) {
      const at = project(projection, l.direction);
      if (!at || at[0] < rect.x || at[1] < rect.y || at[0] > rect.x + rect.width || at[1] > rect.y + rect.height) continue;
      const wanted = l.sizePx ?? DEFAULT_SIZE;
      const centered = l.align === 'center', room = rect.width - 8;
      // A long note in a narrow pane goes on two lines. If that is not enough, its letters get smaller.
      const lines = centered && this.measure(l.text, wanted) > room ? halves(l.text) : [l.text];
      const widest = (at: number): number => Math.max(...lines.map((line) => this.measure(line, at)));
      const size = Math.max(MIN_SIZE, Math.min(wanted, wanted * room / widest(wanted)));
      const width = widest(size), lineHeight = size * 1.25, height = lineHeight * lines.length;
      const [dx, dy] = l.offset ?? [centered ? 0 : 9, 0];
      let x = at[0] + dx - (centered ? width / 2 : 0);
      // Default labels switch sides at the right edge instead of being cut off.
      if (!l.offset && !centered && x + width > rect.x + rect.width - 4) x = at[0] - dx - width;
      // Whatever still sticks out, like a centred label in a narrow column, slides back in.
      x = Math.max(rect.x + 4, Math.min(x, rect.x + rect.width - width - 4));
      const y = at[1] + dy;
      const box: PlacedLabel = { text: l.text, star: l.star, pane, x, y: y - height / 2, width, height };
      if (boxes.some((b) => overlaps(b, box, 3)) || covered.some((c) => overlaps(c, box, 2))) continue;
      boxes.push(box);
      this.nextShown.add(key(l));
      g.strokeStyle = 'rgba(4, 6, 12, 0.8)';
      g.fillStyle = l.color;
      lines.forEach((line, i) => {
        const lineX = x + (width - this.measure(line, size)) / 2, lineY = y + (i - (lines.length - 1) / 2) * lineHeight;
        g.font = `${size}px ${FONT}`;
        g.strokeText(line, lineX, lineY);
        g.fillText(line, lineX, lineY);
      });
    }
    g.restore();
    this.placed.push(...boxes);
  }

  private measure(text: string, size: number): number {
    const key = `${size}|${text}`;
    let width = this.widths.get(key);
    if (width === undefined) {
      this.g.font = `${size}px ${FONT}`;
      width = this.g.measureText(text).width;
      this.widths.set(key, width);
    }
    return width;
  }
}

/** Splits a text at the space nearest to its middle. */
export function halves(text: string): string[] {
  const middle = text.length / 2, before = text.lastIndexOf(' ', middle), after = text.indexOf(' ', middle);
  const at = after < 0 || (before >= 0 && middle - before <= after - middle) ? before : after;
  return at < 0 ? [text] : [text.slice(0, at), text.slice(at + 1)];
}

const contains = (r: PaneRect, [x, y]: readonly [number, number]): boolean =>
  x >= r.x && y >= r.y && x <= r.x + r.width && y <= r.y + r.height;

const overlaps = (a: PaneRect, b: PaneRect, margin: number): boolean =>
  a.x < b.x + b.width + margin && b.x < a.x + a.width + margin
  && a.y < b.y + b.height + margin && b.y < a.y + a.height + margin;
