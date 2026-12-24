/**
 * Draw order of transparent things, back to front (THREE.Object3D.renderOrder).
 *
 * In a surface view the daytime sky is drawn AFTER the bodies and adds light on top of them: the
 * dark part of a daytime Moon then takes the colour of the sky, exactly as it does outdoors.
 */
export const RENDER_ORDER = {
  milkyWay: -100,
  stars: -90,
  skyLines: -80,
  /** Stars view: the horizon plane and the ball, then lines and stars, which only add light. */
  starStage: -60,
  starCloud: -50,
  orbits: -20,
  bodies: 0,
  /** Light in the eye of the beholder: over other bodies, but cut off by whatever covers the Sun. */
  sunGlow: 5,
  atmosphereRim: 10,
  overlaysInSpace: 20,
  skyAtmosphere: 50,
  ground: 60,
  horizonLines: 70,
} as const;
