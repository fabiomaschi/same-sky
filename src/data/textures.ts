import { assetUrl } from './assets';

const texture = (file: string): string => assetUrl(`textures/${file}`);

/**
 * Maps of the sky and of the bodies. Sources and licences: CREDITS.md. Processing: scripts/data/.
 *
 * Body maps are equirectangular, north up, longitude 0 at the centre column and east to the right,
 * which is what the body-fixed frame in core/types.ts expects.
 */
export const TEXTURES = {
  earthDay: texture('earth-day.jpg'),
  /** City lights on black. */
  earthNight: texture('earth-night.jpg'),
  /** Greyscale: white = cloud, black = clear sky. Use it as an alpha map. */
  earthClouds: texture('earth-clouds.jpg'),
  moon: texture('moon.jpg'),
  /** Colour of the Sun through a safe filter, contrast exaggerated so that its rotation can be seen. */
  sun: texture('sun.jpg'),
  mercury: texture('mercury.jpg'),
  /** Cloud tops, not the ground. */
  venus: texture('venus.jpg'),
  mars: texture('mars.jpg'),
  jupiter: texture('jupiter.jpg'),
  saturn: texture('saturn.jpg'),
  /** Radial strip with alpha, linear in radius: left edge = SATURN_RING_KM.inner, right edge = .outer. */
  saturnRing: texture('saturn-ring.png'),
  uranus: texture('uranus.jpg'),
  neptune: texture('neptune.jpg'),
  /**
   * Equirectangular map of the CELESTIAL SPHERE, J2000 equatorial coordinates (not galactic, not ecliptic).
   *   - top row = north celestial pole (Dec +90), bottom row = south celestial pole
   *   - centre column = RA 0h, and RA increases to the LEFT (the sky as seen from inside the sphere)
   *   - so, with v = 0 at the bottom:  u = 0.5 - RA / 360 (wrap to 0..1),  v = 0.5 + Dec / 180
   * This is mirrored with respect to the body maps above. scripts/data/check_textures.py checks it against the
   * galactic centre, the Magellanic Clouds and star clusters.
   * It holds only what the star catalogue does not: faint stars that blend into a glow, and dust.
   */
  milkyWay: texture('milky-way.jpg'),
} as const;

/** Radii that the edges of TEXTURES.saturnRing stand for, from the C ring to just outside the F ring. */
export const SATURN_RING_KM = { inner: 74_500, outer: 140_500 } as const;

export type TextureName = keyof typeof TEXTURES;
