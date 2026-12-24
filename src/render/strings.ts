/** Everything written into the scene. Names of bodies, places, stars and constellations come with their data. */
import { inPlace } from '../core/english';
import type { OrbitingBody } from '../astro';
import { a, de } from '../core/french';
import { dateText, locale, pick } from '../core/i18n';

/** Light years, km and so on: digits grouped as the language does it. */
const digits = (value: number): string => value.toLocaleString(locale);

const million = (km: number): string => (km / 1e6).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const hundreds = (km: number): string => digits(Math.round(km / 100) * 100);
const date = (ms: number): string => dateText(new Date(ms).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }));
const dated = (text: string, ms: number | null): string => (ms === null ? text : `${text} (${date(ms)})`);

const en = {
  compass: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
  compassLetters: { north: 'N', east: 'E', south: 'S', west: 'W' },
  zenith: 'Zenith',
  northCelestialPole: 'North celestial pole',
  southCelestialPole: 'South celestial pole',
  celestialEquator: 'Celestial equator',
  ecliptic: 'Ecliptic (path of the Sun)',

  equator: 'Equator',
  tropicOfCancer: 'Tropic of Cancer',
  tropicOfCapricorn: 'Tropic of Capricorn',
  arcticCircle: 'Arctic Circle',
  antarcticCircle: 'Antarctic Circle',
  northPole: 'North Pole',
  southPole: 'South Pole',
  shadowOf: { earth: 'Shadow of the Earth', moon: 'Shadow of the Moon' },

  nearest: (orbit: OrbitingBody, km: number, ms: number | null): string => dated(`Nearest: ${en.distanceNow(orbit, km)}`, ms),
  farthest: (orbit: OrbitingBody, km: number, ms: number | null): string => dated(`Farthest: ${en.distanceNow(orbit, km)}`, ms),
  distanceNow: (orbit: OrbitingBody, km: number): string => (orbit === 'earth' ? `${million(km)} million km` : `${hundreds(km)} km`),

  highTide: 'High tide',
  lowTide: 'Low tide',
  pullOf: { moon: 'Pull of the Moon', sun: 'Pull of the Sun' },
  tideNote: (times: number): string => `A model without continents, the tide drawn ${digits(times / 1e6)} million times too high`,

  youAreHereSun: 'You are here (the Sun)',
  youAreHere: 'You are here',
  galacticCentre: 'Sagittarius A* (central black hole)',
  galaxyNote: 'Artist-style model, not a photo: nobody has seen our galaxy from outside',
  arms: {
    scutum: 'Scutum–Centaurus Arm', sagittarius: 'Sagittarius–Carina Arm', perseus: 'Perseus Arm',
    norma: 'Norma–Outer Arm', orion: 'Orion Spur',
  },
  visibleStarsBubble: 'All the stars you can see without a telescope',

  horizonOf: (place: string): string => `Horizon of ${place}`,
  horizonFromBelow: (place: string): string => `Horizon of ${place}, from below`,
  upIn: (place: string): string => `Up ${inPlace(place)}`,
  symbolicEarth: 'Earth (not to scale)',
  lightYears: (ly: number): string => `${digits(ly)} light ${ly === 1 ? 'year' : 'years'}`,
  axisNorth: 'Earth’s axis, north',
  axisSouth: 'Earth’s axis, south',
  alwaysUp: 'Always up',
  neverUp: 'Never seen',

  missing: 'Part of the sky is missing.',
  couldNotLoad: { stars: 'Could not load the star catalogue.', constellations: 'Could not load the constellations.' },
};

const fr: typeof en = {
  compass: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'],
  compassLetters: { north: 'N', east: 'E', south: 'S', west: 'O' },
  zenith: 'Zénith',
  northCelestialPole: 'Pôle Nord céleste',
  southCelestialPole: 'Pôle Sud céleste',
  celestialEquator: 'Équateur céleste',
  ecliptic: 'Écliptique (chemin du Soleil)',

  equator: 'Équateur',
  tropicOfCancer: 'Tropique du Cancer',
  tropicOfCapricorn: 'Tropique du Capricorne',
  arcticCircle: 'Cercle polaire arctique',
  antarcticCircle: 'Cercle polaire antarctique',
  northPole: 'Pôle Nord',
  southPole: 'Pôle Sud',
  shadowOf: { earth: 'Ombre de la Terre', moon: 'Ombre de la Lune' },

  nearest: (orbit, km, ms) => dated(`Au plus près\u00a0: ${fr.distanceNow(orbit, km)}`, ms),
  farthest: (orbit, km, ms) => dated(`Au plus loin\u00a0: ${fr.distanceNow(orbit, km)}`, ms),
  distanceNow: (orbit, km) => (orbit === 'earth' ? `${million(km)} millions de km` : `${hundreds(km)} km`),

  highTide: 'Marée haute',
  lowTide: 'Marée basse',
  pullOf: { moon: 'Attraction de la Lune', sun: 'Attraction du Soleil' },
  tideNote: (times) => `Modèle sans continents, marée exagérée ${digits(times / 1e6)} millions de fois`,

  youAreHereSun: 'Vous êtes ici (le Soleil)',
  youAreHere: 'Vous êtes ici',
  galacticCentre: 'Sagittarius A* (trou noir central)',
  galaxyNote: 'Modèle artistique, pas une photo\u00a0: personne n’a jamais vu notre galaxie de l’extérieur',
  arms: {
    scutum: 'Bras Écu-Centaure', sagittarius: 'Bras Sagittaire-Carène', perseus: 'Bras de Persée',
    norma: 'Bras de la Règle et du Cygne', orion: 'Bras d’Orion',
  },
  visibleStarsBubble: 'Toutes les étoiles visibles sans télescope',

  horizonOf: (place) => `Horizon ${de(place)}`,
  horizonFromBelow: (place) => `Horizon ${de(place)}, vu d’en dessous`,
  upIn: (place) => `Vers le haut, ${a(place)}`,
  symbolicEarth: 'Terre (pas à l’échelle)',
  lightYears: (ly) => `${digits(ly)} ${ly < 2 ? 'année-lumière' : 'années-lumière'}`,
  axisNorth: 'Axe de la Terre, nord',
  axisSouth: 'Axe de la Terre, sud',
  alwaysUp: 'Toujours visibles',
  neverUp: 'Jamais visibles',

  missing: 'Il manque une partie du ciel.',
  couldNotLoad: {
    stars: 'Impossible de charger le catalogue des étoiles.', constellations: 'Impossible de charger les constellations.',
  },
};

/** For the tests: every language, side by side. */
export const TEXTS = { en, fr };
export const S = pick(TEXTS);
