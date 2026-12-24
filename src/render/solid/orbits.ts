/** The paths of the planets around the Sun and of the Moon around the Earth. */
import { Group } from 'three';
import { BODIES, bodyPosition, orbitPath } from '../../astro';
import { add, sub } from '../../core/vec';
import { BODY_IDS, type BodyId, type Vec3 } from '../../core/types';
import { isBeyondSolarSystem } from '../camera';
import type { FrameContext, SceneLayer } from '../layer';
import { bodiesInView } from './in-view';
import { smoothstep } from './smoothstep';
import { SpaceLine } from './space-line';

const SEGMENTS = 360;
const DAY_MS = 86_400_000;
/**
 * How long a computed path stays good. Planets repeat theirs almost perfectly; the Moon's orbit
 * wobbles so much that it is worth a fresh one every few days.
 */
const MAX_AGE_MS = { planet: 20 * 365 * DAY_MS, moon: 3 * DAY_MS };

interface Orbit { id: BodyId; parent: BodyId; line: SpaceLine; path: Vec3[]; pathTimeMs: number }

export class OrbitsLayer implements SceneLayer {
  readonly object = new Group();
  private readonly orbits: Orbit[] = [];

  constructor() {
    for (const id of BODY_IDS) {
      const { parent, color } = BODIES[id];
      if (!parent) continue;
      const line = new SpaceLine(SEGMENTS + 2, color, 1.3);
      this.orbits.push({ id, parent, line, path: [], pathTimeMs: -Infinity });
      this.object.add(line.mesh);
    }
  }

  update(ctx: FrameContext): void {
    this.object.visible = ctx.layers.orbits && !ctx.surface && !isBeyondSolarSystem(ctx.pane.view);
    if (!this.object.visible) return;
    const all = bodiesInView(ctx);
    // Among a planet and its moons the paths of all other planets would only be stray lines in the sky.
    const nearestPlanetKm = Math.min(...this.orbits.map(({ id }) => all[id].distanceKm));
    for (const orbit of this.orbits) {
      const { id, parent, line } = orbit;
      // Close to a body its own path is just a line across the picture.
      const opacity = id === 'moon'
        ? smoothstep(60_000, 200_000, all.earth.distanceKm)
        : smoothstep(12, 60, all[id].distanceKm / BODIES[id].radiusKm)
          * (nearestPlanetKm === all[id].distanceKm ? 1 : smoothstep(4e6, 2.5e7, nearestPlanetKm));
      line.update(ctx, 0.8 * opacity);
      if (line.mesh.visible) trace(orbit, sub(bodyPosition(parent, ctx.timeMs), ctx.cameraKm), all[id].offsetKm, ctx.timeMs);
    }
  }

  dispose(): void { for (const { line } of this.orbits) line.dispose(); }
}

/** Lay the line from the body backwards along its path, once around. */
function trace(orbit: Orbit, parentOffset: Vec3, bodyOffset: Vec3, timeMs: number): void {
  const { id } = orbit;
  if (Math.abs(timeMs - orbit.pathTimeMs) > (id === 'moon' ? MAX_AGE_MS.moon : MAX_AGE_MS.planet)) {
    orbit.path = orbitPath(id, timeMs, SEGMENTS + 1);
    orbit.pathTimeMs = timeMs;
  }
  // The middle of the path is where the body was at pathTimeMs, and points are equally spaced in time.
  const turns = (timeMs - orbit.pathTimeMs) / (BODIES[id].orbitalPeriodDays * DAY_MS);
  const position = (((0.5 + turns) % 1 + 1) % 1) * SEGMENTS;
  const behind = Math.floor(position), fraction = position - behind;
  orbit.line.setPoints(
    // Starts at the exact position, so the line always passes through the body.
    (i) => (i === 0 || i === SEGMENTS + 1 ? bodyOffset : add(parentOffset, orbit.path[(behind - i + 1 + SEGMENTS) % SEGMENTS])),
    (i) => 1 - 0.9 * Math.min(1, Math.max(0, i - 1 + fraction) / SEGMENTS) ** 0.6,
  );
}
