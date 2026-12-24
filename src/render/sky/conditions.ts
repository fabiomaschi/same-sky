import { BODIES, bodyOrientation, bodyPosition } from '../../astro';
import { DEG, dot, length, normalize, rotate, scale, sub } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import { apparentSunPosition, moonSunlight, sunCoveredBy } from '../apparent';
import { isBeyondSolarSystem } from '../camera';
import type { FrameContext } from '../layer';
import { effectiveSunAltitude, nakedEyeLimit, telescopeGain } from './photometry';

/** Everything the sky layers have in common for one pane and one frame. */
export interface SkyConditions {
  /** False in the galaxy view, where the sky as seen from here makes no sense. */
  visible: boolean;
  /** True when looking through air: standing on the Earth with the atmosphere switched on. */
  air: boolean;
  /** Unit vector from the camera to the Sun. */
  sunDirection: Vec3;
  sunAltDeg: number;
  /** Part of the solar disc not hidden by the Moon, as seen by the camera. */
  uncovered: number;
  /** Sun altitude that would give the present amount of light without an eclipse. */
  effectiveAltDeg: number;
  /** 0 … 1: light of the Moon in the night sky. */
  moonlight: number;
  /** Faintest magnitude drawn in this pane. */
  limitingMagnitude: number;
  /** 0 by day … 1 in a dark sky. */
  darkness: number;
  /** 0 … 1: the Milky Way needs a really dark sky, without a bright Moon. */
  milkyWay: number;
  /** Opacity factor for what lies below the horizon. 1 when there is no horizon. */
  belowHorizon: number;
  up: Vec3;
  /** Rotation axis of the Earth at this date (unit vector to the north celestial pole). */
  pole: Vec3;
}

/** A clear full Moon hides stars fainter than about magnitude 4.5. */
const MOONLIGHT_LOSS = 1.8;

function compute(ctx: FrameContext): SkyConditions {
  const { surface, layers, timeMs, cameraKm } = ctx;
  const sunKm = surface ? apparentSunPosition(surface.body, timeMs) : bodyPosition('sun', timeMs);
  const sunDirection = normalize(sub(sunKm, cameraKm));
  const pole = rotate(bodyOrientation('earth', timeMs), [0, 1, 0]);
  const base: SkyConditions = {
    visible: !isBeyondSolarSystem(ctx.pane.view),
    air: false,
    sunDirection,
    sunAltDeg: surface?.sunAltDeg ?? 90,
    uncovered: 1,
    effectiveAltDeg: -90,
    moonlight: 0,
    limitingMagnitude: 6.2 + telescopeGain(ctx.camera.fov),
    darkness: 1,
    milkyWay: 1,
    belowHorizon: surface ? 0.4 : 1,
    up: surface?.up ?? [0, 1, 0],
    pole,
  };
  if (!surface && base.visible && layers.atmosphere) return throughThinAir(base, cameraKm, timeMs);
  if (!surface || surface.body !== 'earth' || !layers.atmosphere) return base;

  const moonDirection = normalize(sub(bodyPosition('moon', timeMs), cameraKm));
  const uncovered = 1 - sunCoveredBy('moon', cameraKm, sunKm, timeMs);
  const effectiveAltDeg = effectiveSunAltitude(surface.sunAltDeg, uncovered);

  // Seen from here the Moon is full when it stands opposite the Sun.
  const illuminated = (1 - dot(sunDirection, moonDirection)) / 2;
  const moonHeight = dot(moonDirection, surface.up);
  const moonlight = illuminated ** 2 * Math.sqrt(Math.max(0, moonHeight)) * moonSunlight(timeMs);

  const eye = Math.min(nakedEyeLimit(effectiveAltDeg), 6.5 - MOONLIGHT_LOSS * moonlight);
  return {
    ...base,
    air: true,
    uncovered,
    effectiveAltDeg,
    moonlight,
    limitingMagnitude: eye - 0.3 + telescopeGain(ctx.camera.fov),
    darkness: darknessFor(eye),
    milkyWay: milkyWayFor(eye),
  };
}

/** Height over which the sky turns from black to its colour on the ground, km. */
const AIR_SCALE_KM = 20;

/** On the way down to the ground, or up from it, the stars fade as the daylight around the camera grows. */
function throughThinAir(space: SkyConditions, cameraKm: Vec3, timeMs: number): SkyConditions {
  const fromEarth = sub(cameraKm, bodyPosition('earth', timeMs));
  const air = Math.exp(-Math.max(0, length(fromEarth) - BODIES.earth.radiusKm) / AIR_SCALE_KM);
  if (air < 0.01) return space;
  const sunAltDeg = Math.asin(dot(normalize(fromEarth), space.sunDirection)) / DEG;
  const eye = nakedEyeLimit(sunAltDeg);
  const mix = (inSpace: number, onGround: number): number => inSpace + (onGround - inSpace) * air;
  return {
    ...space,
    limitingMagnitude: mix(space.limitingMagnitude, space.limitingMagnitude + eye - 6.5),
    darkness: mix(1, darknessFor(eye)),
    milkyWay: mix(1, milkyWayFor(eye)),
  };
}

const darknessFor = (eyeLimit: number): number => Math.min(1, Math.max(0, (eyeLimit - 1.5) / 5)) ** 1.5;
const milkyWayFor = (eyeLimit: number): number => Math.max(0, (eyeLimit - 4.2) / 2.3);

const cache = new WeakMap<FrameContext, SkyConditions>();

/** Conditions for this pane and frame. Every layer asks; the work is done once. */
export function skyConditions(ctx: FrameContext): SkyConditions {
  let sky = cache.get(ctx);
  if (!sky) cache.set(ctx, sky = compute(ctx));
  return sky;
}

/** Point on the great circle around `pole` that is closest to `direction`. */
export const nearestOnCircle = (pole: Vec3, direction: Vec3): Vec3 =>
  normalize(sub(direction, scale(pole, dot(pole, direction))));
