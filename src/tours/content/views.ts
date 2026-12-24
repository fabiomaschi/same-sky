/** Shorthands that keep the tour files readable. They only build the plain objects of core/types.ts. */
import { t } from '../../core/i18n';
import type { BodyId, OrbitView, Pane, StarsView, SurfaceView } from '../../core/types';

interface City { placeName: string; latDeg: number; lonDeg: number }

export const PARIS: City = { placeName: 'Paris', latDeg: 48.857, lonDeg: 2.352 };
export const LIBREVILLE: City = { placeName: 'Libreville', latDeg: 0.416, lonDeg: 9.467 };
export const CAPE_TOWN: City = { placeName: t({ en: 'Cape Town', fr: 'Le Cap' }), latDeg: -33.925, lonDeg: 18.424 };
export const LUXOR: City = { placeName: t({ en: 'Luxor', fr: 'Louxor' }), latDeg: 25.687, lonDeg: 32.64 };
export const CAIRO: City = { placeName: t({ en: 'Cairo', fr: 'Le Caire' }), latDeg: 30.044, lonDeg: 31.236 };
export const ATHENS: City = { placeName: t({ en: 'Athens', fr: 'Athènes' }), latDeg: 37.984, lonDeg: 23.728 };
export const NEW_DELHI: City = { placeName: 'New Delhi', latDeg: 28.614, lonDeg: 77.209 };
export const NAIROBI: City = { placeName: 'Nairobi', latDeg: -1.286, lonDeg: 36.817 };
export const SYDNEY: City = { placeName: 'Sydney', latDeg: -33.869, lonDeg: 151.209 };
export const MAR_DEL_PLATA: City = { placeName: 'Mar del Plata', latDeg: -38.0, lonDeg: -57.55 };
/** A hair away from the pole itself, where every direction would be south. */
export const NORTH_POLE: City = { placeName: t({ en: 'the North Pole', fr: 'Le pôle Nord' }), latDeg: 89.99, lonDeg: 0 };

/** Standing in a city, looking towards a compass direction (0 = N, 90 = E) and height above the horizon. */
export const lookFrom = (city: City, lookAzDeg: number, lookAltDeg: number, fovDeg = 70): SurfaceView =>
  ({ kind: 'surface', body: 'earth', ...city, lookAzDeg, lookAltDeg, fovDeg });

/** Standing in a city, with a telescope (small fovDeg) that follows a body across the sky. */
export const trackFrom = (city: City, track: BodyId, fovDeg: number): SurfaceView =>
  ({ ...lookFrom(city, 0, 0, fovDeg), track });

/** Floating in space around a body. In the 'sun' frame, azimuth 0 is the sunny side. */
export const around = (
  target: BodyId, distanceKm: number, azimuthDeg: number, elevationDeg: number,
  more: Partial<Pick<OrbitView, 'frame' | 'fovDeg'>> = {},
): OrbitView => ({ kind: 'orbit', target, distanceKm, azimuthDeg, elevationDeg, frame: 'sun', fovDeg: 45, ...more });

/** Close to the half of the Moon that faces the Earth, and to the half that faces away. */
export const nearSide = (fovDeg: number): OrbitView => around('moon', 300_000, 0, 0, { frame: 'body', fovDeg });
export const farSide = (fovDeg: number): OrbitView => around('moon', 300_000, 180, 0, { frame: 'body', fovDeg });

/**
 * The Moon as seen from the Earth, for steps where many days pass. From a city the picture would
 * roll from side to side every day; at the pole it stays upright. The Moon spends half of each
 * month below the horizon there, so the ground has to go.
 */
export const moonAllMonth = (): Pane => ({
  id: 'moon-all-month',
  title: t({ en: 'From the Earth', fr: 'Depuis la Terre' }),
  view: trackFrom({ ...NORTH_POLE, placeName: t({ en: 'the Earth', fr: 'la Terre' }) }, 'moon', 0.95),
  layers: {
    ground: false, atmosphere: false, horizonGrid: false, orbits: false, shadowCones: false, bodyLabels: false,
  },
});

/**
 * The stars from outside, cut in two by the horizon of a city. By default all of them on one ball around the
 * Earth, coloured by what is up at this moment, with the camera a little above the horizon.
 */
export const starsAround = (
  city: City, more: Partial<Omit<StarsView, 'kind' | keyof City>> = {},
): StarsView => ({
  kind: 'stars', ...city, arrangement: 'dome', colorBy: 'now', frame: 'stars',
  distanceLy: 330, azimuthDeg: 0, elevationDeg: 18, fovDeg: 45, ...more,
});

export const HOUR = 3600;
export const DAY = 24 * HOUR;
