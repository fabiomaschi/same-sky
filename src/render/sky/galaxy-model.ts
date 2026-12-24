/**
 * A model of the Milky Way as a cloud of points. Pure numbers, no graphics.
 *
 * Frame: src/render/galaxy-frame.ts (+Y = galactic north, +X from the centre towards the Sun).
 * Unit: 1000 light years. Seen from the north the galaxy turns clockwise, and its arms trail.
 *
 * Nobody has ever seen our galaxy from outside. Measured: the distance and place of the Sun, the bar
 * and its angle, and where the arms cross our neighbourhood (radio parallaxes, Reid et al. 2019).
 * Assumed: that the arms are regular spirals on the far side, and every single point drawn here.
 */
import { SUN_TO_GALACTIC_CENTRE_LY } from '../galaxy-frame';
import { S } from '../strings';
import type { Vec3 } from '../../core/types';

export const SUN_RADIUS = SUN_TO_GALACTIC_CENTRE_LY / 1000;
export const DISC_RADIUS = 50;
/** The near end of the bar lies ahead of the line from the Sun to the centre. */
const BAR_ANGLE = (28 * Math.PI) / 180;
const BAR_HALF_LENGTH = 14;
const TAN_PITCH = Math.tan((12 * Math.PI) / 180);

export interface Arm {
  name: string;
  /** Distance from the centre where the arm crosses the line centre-Sun, once and for all turns. */
  radiusAtSun: number;
  /** Galactocentric angles (radians, clockwise from the Sun) between which the arm is drawn. */
  from: number;
  to: number;
  weight: number;
  /** Where to write its name (radians). */
  labelAngle: number;
}

const arm = (name: string, radiusAtSun: number, weight: number, labelAngle: number): Arm => ({
  name, radiusAtSun, weight, labelAngle,
  from: -Math.log(DISC_RADIUS / radiusAtSun) / TAN_PITCH,
  to: -Math.log(13 / radiusAtSun) / TAN_PITCH,
});

export const ARMS: readonly Arm[] = [
  arm(S.arms.scutum, 17.2, 1.25, -0.95),
  arm(S.arms.sagittarius, 22.8, 0.8, -1.35),
  arm(S.arms.perseus, 32.6, 1.2, 0.75),
  arm(S.arms.norma, 44, 0.75, 1.5),
];
/** The short arm we live in, between Sagittarius and Perseus. */
export const ORION_SPUR: Arm = {
  name: S.arms.orion, radiusAtSun: 27.1, from: -0.75, to: 0.5, weight: 0.16, labelAngle: -0.5,
};

export const armRadius = ({ radiusAtSun }: Arm, angle: number): number => radiusAtSun * Math.exp(-angle * TAN_PITCH);
export const armPoint = (a: Arm, angle: number): Vec3 => {
  const r = armRadius(a, angle);
  return [r * Math.cos(angle), 0, r * Math.sin(angle)];
};

/** Repeatable random numbers (mulberry32), so that the galaxy looks the same on every visit. */
export function randomSource(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Particles {
  count: number;
  positions: Float32Array;
  /** Display colour times opacity (premultiplied), then opacity: 0 = pure light, more = hides what is behind. */
  colors: Float32Array;
  /** Diameter in thousands of light years; 0 = a point of light of fixed size on screen. */
  sizes: Float32Array;
}

type Rgb = readonly [number, number, number];
const OLD: Rgb = [1.0, 0.80, 0.55], YOUNG: Rgb = [0.62, 0.76, 1.0], NEBULA: Rgb = [1.0, 0.35, 0.45], NEUTRAL: Rgb = [1, 0.93, 0.84];
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => a[i] * (1 - t) + b[i] * t) as unknown as Rgb;

export function buildGalaxy(seed = 7): Particles {
  const random = randomSource(seed);
  const gauss = (): number => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const positions: number[] = [], colors: number[] = [], sizes: number[] = [];
  const put = (p: Vec3, color: Rgb, light: number, size: number, opacity = 0): void => {
    positions.push(...p);
    colors.push(color[0] * light, color[1] * light, color[2] * light, opacity);
    sizes.push(size);
  };

  /** Around an arm. `offset` shifts across it: dust lies on the inner edge, young stars behind it. */
  const alongArm = (a: Arm, spread: number, height: number, offset = 0): Vec3 => {
    // Even spacing along the arm, a little denser inside.
    const u = random() ** 1.15;
    const inner = armRadius(a, a.to), outer = armRadius(a, a.from);
    const r = inner + (outer - inner) * u;
    const angle = -Math.log(r / a.radiusAtSun) / TAN_PITCH;
    const width = spread * (0.6 + r / 40);
    // Slow waves make the arm lumpy instead of a perfect curve.
    const wobble = 0.7 * Math.sin(angle * 5 + a.radiusAtSun) + 0.5 * Math.sin(angle * 11 + 2 * a.radiusAtSun);
    const radius = r + offset + wobble * 0.55 + gauss() * width;
    const turn = angle + (gauss() * width * 0.8) / r;
    return [radius * Math.cos(turn), gauss() * height, radius * Math.sin(turn)];
  };
  const inDisc = (scaleLength: number, height: number): Vec3 => {
    let r: number;
    do r = -scaleLength * Math.log((1 - random()) * (1 - random())); while (r > DISC_RADIUS * 1.05);
    const angle = random() * 2 * Math.PI;
    return [r * Math.cos(angle), gauss() * height * (1 + r / 60), r * Math.sin(angle)];
  };
  const inBar = (length: number, width: number, height: number): Vec3 => {
    const along = Math.max(-1.2, Math.min(1.2, gauss() * 0.48)) * length;
    const across = gauss() * width;
    return [
      along * Math.cos(BAR_ANGLE) - across * Math.sin(BAR_ANGLE), gauss() * height,
      along * Math.sin(BAR_ANGLE) + across * Math.cos(BAR_ANGLE),
    ];
  };
  const inBulge = (radius: number): Vec3 => [gauss() * radius, gauss() * radius * 0.7, gauss() * radius];
  const allArms = [...ARMS, ORION_SPUR];
  const totalWeight = allArms.reduce((sum, a) => sum + a.weight, 0);
  const pickArm = (): Arm => {
    let left = random() * totalWeight;
    return allArms.find((a) => (left -= a.weight) <= 0) ?? ARMS[0];
  };
  const radiusOf = (p: Vec3): number => Math.hypot(p[0], p[2]);
  const fade = (p: Vec3): number => Math.min(1, Math.max(0, (DISC_RADIUS * 1.08 - radiusOf(p)) / 16));

  // Painted in this order: glow of countless stars, dust in front of it, then single stars.
  for (let i = 0; i < 900; i++) {
    const p = inDisc(10.5, 0.45);
    put(p, blend(OLD, NEUTRAL, Math.min(1, radiusOf(p) / 30)), 0.085 * fade(p), 6 + 5 * random());
  }
  for (let i = 0; i < 3400; i++) {
    const p = alongArm(pickArm(), 1.25, 0.25);
    put(p, blend(NEUTRAL, YOUNG, 0.4 + 0.6 * random()), 0.044 * fade(p), 3.6 + 3.8 * random());
  }
  for (let i = 0; i < 600; i++) put(inBar(BAR_HALF_LENGTH, 1.9, 1.1), OLD, 0.032, 4 + 3 * random());
  for (let i = 0; i < 250; i++) put(inBulge(2.6), blend(OLD, NEUTRAL, 0.35), 0.039, 4 + 3 * random());
  for (let i = 0; i < 5200; i++) {
    const p = alongArm(pickArm(), 0.4, 0.09, -1.5);
    put(p, [0.35, 0.2, 0.12], 0.012 * fade(p), 0.9 + 2 * random(), 0.085 * fade(p));
  }
  for (let i = 0; i < 1300; i++) {
    const p = inDisc(8, 0.08);
    if (radiusOf(p) < 8) continue; // the bar has little gas left
    put(p, [0.35, 0.2, 0.12], 0.008, 1.2 + 2.2 * random(), 0.075 * fade(p));
  }
  for (let i = 0; i < 420; i++) {
    const p = alongArm(pickArm(), 0.4, 0.06, -0.5);
    put(p, NEBULA, 0.16 * fade(p), 0.35 + 0.65 * random() ** 2);
  }
  for (let i = 0; i < 42000; i++) {
    const p = alongArm(pickArm(), 1.15, 0.2);
    put(p, blend(NEUTRAL, YOUNG, random()), (0.10 + 0.55 * random() ** 6) * fade(p), 0);
  }
  for (let i = 0; i < 26000; i++) {
    const p = inDisc(10, 0.55);
    put(p, blend(OLD, NEUTRAL, random()), (0.07 + 0.3 * random() ** 6) * fade(p), 0);
  }
  for (let i = 0; i < 9000; i++) put(inBar(BAR_HALF_LENGTH, 1.7, 1.1), OLD, 0.05 + 0.25 * random() ** 5, 0);
  // Globular clusters and stray stars of the halo.
  for (let i = 0; i < 260; i++) {
    const r = 6 + 40 * random() ** 1.6, up = random() * 2 - 1, turn = random() * 2 * Math.PI, flat = Math.sqrt(1 - up * up);
    put([r * flat * Math.cos(turn), r * up, r * flat * Math.sin(turn)], OLD, 0.25 + 0.3 * random(), 0);
  }

  return {
    count: sizes.length,
    positions: new Float32Array(positions), colors: new Float32Array(colors), sizes: new Float32Array(sizes),
  };
}
