/** What all layers of the stars view share for one pane and one frame. Lengths are light years, from the Earth. */
import { Color, Vector3, type IUniform } from 'three';
import { bodyOrientation, bodyPosition, DARK_SUN_ALT_DEG } from '../../astro';
import { STAR_COLORS } from '../../core/palette';
import { DOME_RADIUS_LY, type StarsView, type Vec3 } from '../../core/types';
import { add, DEG, dot, length, LY_KM, normalize, rotate, scale, sub } from '../../core/vec';
import { smootherstep } from '../flight';
import type { FrameContext } from '../layer';
import { smoothstep } from '../solid/smoothstep';
import { horizonOf, type Horizon } from './halves';

export interface Stage extends Horizon {
  view: StarsView;
  /** Camera to Earth. */
  earth: Vec3;
  distance: number;
  /** North celestial pole. */
  pole: Vec3;
  /** 0 = all stars on one ball … 1 = at their real distances. */
  spread: number;
  /** 0 = colours of this moment … 1 = colours for all times. */
  ever: number;
  /** 0 … 1: colours for the night of this date. */
  night: number;
  /** Camera and Earth see the Sun in this direction. */
  sun: Vec3;
  /** 0 = dark or irrelevant … 1 = the blue sky hides the stars. */
  day: number;
  /** Radius of the drawn part of the horizon plane. */
  plane: number;
  /** Radius of the symbolic Earth. It is always the same size on screen, until it gives way to the galaxy. */
  globe: number;
  /** 0 … 1: how much of the Milky Way is shown from outside. */
  galaxy: number;
  /** Size of a pixel at the Earth. */
  perPx: number;
}

/** Changing the arrangement or the colours takes this long. */
const MORPH_MS = 1500;
/** A pane that was not on screen for this long starts anew instead of morphing. */
const FORGET_MS = 400;

class Dial {
  private from: number;
  private startMs = -Infinity;
  constructor(private target: number) { this.from = target; }
  read(target: number, now: number, instant: boolean): number {
    if (target !== this.target) {
      this.from = this.at(now);
      this.target = target;
      this.startMs = instant ? -Infinity : now;
    }
    return this.at(now);
  }
  private at(now: number): number {
    const e = smootherstep(Math.min(1, (now - this.startMs) / MORPH_MS));
    return this.from + (this.target - this.from) * e;
  }
}

const dials = new Map<string, { spread: Dial; ever: Dial; night: Dial; seenMs: number }>();
const cache = new WeakMap<FrameContext, Stage | null>();

/** Null for every other kind of view. */
export function stageOf(ctx: FrameContext): Stage | null {
  let stage = cache.get(ctx);
  if (stage === undefined) cache.set(ctx, stage = ctx.pane.view.kind === 'stars' ? build(ctx.pane.view, ctx) : null);
  return stage;
}

function build(view: StarsView, ctx: FrameContext): Stage {
  const now = performance.now();
  const spreadTarget = view.arrangement === 'space' ? 1 : 0, everTarget = view.colorBy === 'ever' ? 1 : 0, nightTarget = view.colorBy === 'night' ? 1 : 0;
  let dial = dials.get(ctx.pane.id);
  if (!dial || now - dial.seenMs > FORGET_MS) {
    dials.set(ctx.pane.id, dial = { spread: new Dial(spreadTarget), ever: new Dial(everTarget), night: new Dial(nightTarget), seenMs: now });
  }
  dial.seenMs = now;
  const instant = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spread = dial.spread.read(spreadTarget, now, instant);

  const earth = scale(sub(bodyPosition('earth', ctx.timeMs), ctx.cameraKm), 1 / LY_KM), distance = length(earth);
  const halfHeight = Math.tan(ctx.camera.fov * DEG / 2) * distance;
  const across = halfHeight * Math.min(1.6, ctx.width / ctx.height);
  const horizon = horizonOf(view.latDeg, view.lonDeg, ctx.timeMs);
  const sun = normalize(sub(bodyPosition('sun', ctx.timeMs), bodyPosition('earth', ctx.timeMs)));
  const galaxy = spread * smoothstep(Math.log(6000), Math.log(50_000), Math.log(distance));
  return {
    ...horizon, view, earth, distance, spread, sun, galaxy,
    ever: dial.ever.read(everTarget, now, instant),
    night: dial.night.read(nightTarget, now, instant),
    // From twilight to a Sun just above the horizon. The galaxy is no longer about this moment.
    day: smoothstep(Math.sin(DARK_SUN_ALT_DEG * DEG), 0.02, dot(sun, horizon.up)) * (1 - galaxy),
    pole: rotate(bodyOrientation('earth', ctx.timeMs), [0, 1, 0]),
    plane: Math.exp(Math.log(DOME_RADIUS_LY) * (1 - spread) + Math.log(0.95 * across) * spread),
    globe: Math.min(0.11 * Math.min(halfHeight, 1.2 * across), 0.13 * DOME_RADIUS_LY / Math.max(spread, 0.05)) * (1 - smoothstep(1200, 4000, distance)),
    perPx: halfHeight / (ctx.height / 2),
  };
}

/** Camera to a point given relative to the Earth. */
export const fromCamera = (stage: Stage, point: Vec3): Vec3 => add(stage.earth, point);
export const directionTo = (stage: Stage, point: Vec3): Vec3 => normalize(fromCamera(stage, point));

/** Distance at which a star is drawn. The same formula as PLACE_STAR. */
export const drawnDistance = (stage: Stage, distanceLy: number): number =>
  Math.exp(Math.log(DOME_RADIUS_LY) * (1 - stage.spread) + Math.log(distanceLy) * stage.spread);

/** Is a point on the other side of the horizon plane, seen through the drawn part of it? */
export function isBehindPlane(stage: Stage, point: Vec3): boolean {
  const eye = scale(stage.earth, -1), eyeHeight = dot(eye, stage.up), height = dot(point, stage.up);
  if (eyeHeight * height >= 0) return false;
  const hit = add(eye, scale(sub(point, eye), eyeHeight / (eyeHeight - height)));
  return length(hit) < stage.plane;
}

/** GLSL: where a star is drawn, and how much the horizon plane veils it. */
export const PLACE_STAR = /* glsl */ `
uniform vec3 uEarth;
uniform float uSpread, uPlane;
vec3 placeStar(vec3 star, float distanceLy) {
  return star * exp(mix(log(${DOME_RADIUS_LY.toFixed(1)}), log(distanceLy), uSpread));
}
/** The plane is slightly milky: what lies behind it is dimmer. 'point' is relative to the Earth. */
float throughPlane(vec3 point) {
  float eyeHeight = -dot(uEarth, up), height = dot(point, up);
  if (eyeHeight * height >= 0.0) return 1.0;
  vec3 hit = mix(-uEarth, point, eyeHeight / (eyeHeight - height));
  return mix(mix(0.7, 0.9, uSpread), 1.0, smoothstep(0.8, 1.0, length(hit) / uPlane));
}
`;

const color = (hex: string): IUniform<Color> => ({ value: new Color(hex).convertLinearToSRGB() });

/** Uniforms for STAR_SIDE and PLACE_STAR. */
export const stageUniforms = (): Record<string, IUniform> => ({
  up: { value: new Vector3() }, nearPole: { value: new Vector3() }, cosLat: { value: 1 },
  midnight: { value: new Vector3() }, halfNight: { value: 0 }, uNight: { value: 0 }, uDay: { value: 0 },
  uEver: { value: 0 }, uEarth: { value: new Vector3() }, uSpread: { value: 0 }, uPlane: { value: 1 },
  uUpColor: color(STAR_COLORS.now.up), uBelowColor: color(STAR_COLORS.now.below),
  uAlwaysColor: color(STAR_COLORS.ever.always), uSometimesColor: color(STAR_COLORS.ever.sometimes),
  uNeverColor: color(STAR_COLORS.ever.never), uHiddenColor: color(STAR_COLORS.now.hidden),
  uSeenColor: color(STAR_COLORS.night.seen), uByDayColor: color(STAR_COLORS.night.byDay),
});

export function setStageUniforms(u: Record<string, IUniform>, stage: Stage): void {
  u.up.value.set(...stage.up);
  u.nearPole.value.set(...stage.nearPole);
  u.cosLat.value = stage.cosLat;
  u.midnight.value.set(...stage.midnight);
  u.halfNight.value = stage.halfNight;
  u.uEver.value = stage.ever;
  u.uNight.value = stage.night;
  u.uDay.value = stage.day;
  u.uEarth.value.set(...stage.earth);
  u.uSpread.value = stage.spread;
  u.uPlane.value = stage.plane;
}
