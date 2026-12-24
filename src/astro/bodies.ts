/** Physical facts about the bodies we draw. */
import type { BodyId, BodyInfo } from '../core/types';

/**
 * Radii: IAU Working Group on Cartographic Coordinates (2015), equatorial; the Moon's is its mean radius.
 * Periods: sidereal (one full turn with respect to the stars), NASA planetary fact sheets.
 */
export const BODIES: Readonly<Record<BodyId, BodyInfo>> = {
  sun: {
    id: 'sun', name: 'Sun', radiusKm: 695_700, parent: null, orbitalPeriodDays: 0, color: '#ffd27a',
    blurb: 'The Sun is a star, just like the ones you see at night, only much closer. About a hundred and nine Earths would fit side by side across it.',
  },
  mercury: {
    id: 'mercury', name: 'Mercury', radiusKm: 2_440.53, parent: 'sun', orbitalPeriodDays: 87.969, color: '#b5a798',
    blurb: 'The smallest planet and the fastest: a year here lasts only 88 days. Afternoons are hot enough to melt lead, yet nights are colder than any place on Earth.',
  },
  venus: {
    id: 'venus', name: 'Venus', radiusKm: 6_051.8, parent: 'sun', orbitalPeriodDays: 224.701, color: '#efd9a7',
    blurb: 'The hottest planet, wrapped in thick clouds that trap heat like a blanket. It spins backwards, so on Venus the Sun rises in the west.',
  },
  earth: {
    id: 'earth', name: 'Earth', radiusKm: 6_378.137, parent: 'sun', orbitalPeriodDays: 365.256, color: '#6fa8ff',
    blurb: 'Our home, and the only place we know of where anything lives. It leans to one side as it circles the Sun, and that lean gives us summer and winter.',
  },
  moon: {
    id: 'moon', name: 'Moon', radiusKm: 1_737.4, parent: 'earth', orbitalPeriodDays: 27.3217, color: '#d5d3cd',
    blurb: 'The Moon turns once for every trip around the Earth, so we always see the same side. It does not shine by itself: moonlight is sunlight bouncing off grey dust.',
  },
  mars: {
    id: 'mars', name: 'Mars', radiusKm: 3_396.19, parent: 'sun', orbitalPeriodDays: 686.98, color: '#e2764a',
    blurb: 'Mars is red because its dust is full of rust. It has Olympus Mons, a volcano about two and a half times as tall as Mount Everest.',
  },
  jupiter: {
    id: 'jupiter', name: 'Jupiter', radiusKm: 71_492, parent: 'sun', orbitalPeriodDays: 4_332.589, color: '#dcb48c',
    blurb: 'The giant of the family, heavier than all the other planets put together. Its Great Red Spot is a storm wider than the Earth.',
  },
  saturn: {
    id: 'saturn', name: 'Saturn', radiusKm: 60_268, parent: 'sun', orbitalPeriodDays: 10_759.22, color: '#ead6a0',
    blurb: 'Its rings are made of countless pieces of ice, from tiny grains to chunks as big as a house. They are enormously wide, but in most places only about ten metres thick.',
  },
  uranus: {
    id: 'uranus', name: 'Uranus', radiusKm: 25_559, parent: 'sun', orbitalPeriodDays: 30_685.4, color: '#a5e3e6',
    blurb: 'Uranus is tipped over so far that it rolls around the Sun on its side. Each pole gets about 42 years of sunlight, then about 42 years of darkness.',
  },
  neptune: {
    id: 'neptune', name: 'Neptune', radiusKm: 24_764, parent: 'sun', orbitalPeriodDays: 60_189, color: '#5b83f0',
    blurb: 'The farthest planet, with some of the fastest winds in the solar system. One year here lasts 165 Earth years, so nobody could ever have a first birthday party.',
  },
};

/**
 * How squashed each body is: polar radius = radiusKm * (1 - flattening). Clearly visible on
 * Saturn and Jupiter. Earth's is the WGS84 value. The Moon and the inner planets are treated as spheres.
 */
export const FLATTENING: Readonly<Record<BodyId, number>> = {
  sun: 0, mercury: 0, venus: 0, earth: 1 / 298.257223563, moon: 0,
  mars: 0.00589, jupiter: 0.06487, saturn: 0.09796, uranus: 0.02293, neptune: 0.01708,
};
