/** Physical facts about the bodies we draw. */
import { t } from '../core/i18n';
import type { BodyId, BodyInfo } from '../core/types';

/**
 * Radii: IAU Working Group on Cartographic Coordinates (2015), equatorial; the Moon's is its mean radius.
 * Periods: sidereal (one full turn with respect to the stars), NASA planetary fact sheets.
 */
export const BODIES: Readonly<Record<BodyId, BodyInfo>> = {
  sun: {
    id: 'sun', name: t({ en: 'Sun', fr: 'Soleil' }), radiusKm: 695_700, parent: null, orbitalPeriodDays: 0, color: '#ffd27a',
    blurb: t({
      en: 'The Sun is a star, just like the ones you see at night, only much closer. About a hundred and nine Earths would fit side by side across it.',
      fr: 'Le Soleil est une étoile, comme celles que vous voyez la nuit, mais beaucoup plus proche. Il faudrait environ cent neuf Terres côte à côte pour le traverser.',
    }),
  },
  mercury: {
    id: 'mercury', name: t({ en: 'Mercury', fr: 'Mercure' }), radiusKm: 2_440.53, parent: 'sun', orbitalPeriodDays: 87.969, color: '#b5a798',
    blurb: t({
      en: 'The smallest planet and the fastest: a year here lasts only 88 days. Afternoons are hot enough to melt lead, yet nights are colder than any place on Earth.',
      fr: 'La plus petite des planètes, et la plus rapide : une année n’y dure que 88 jours. L’après-midi, il y fait assez chaud pour faire fondre du plomb, et pourtant les nuits sont plus froides que n’importe où sur la Terre.',
    }),
  },
  venus: {
    id: 'venus', name: t({ en: 'Venus', fr: 'Vénus' }), radiusKm: 6_051.8, parent: 'sun', orbitalPeriodDays: 224.701, color: '#efd9a7',
    blurb: t({
      en: 'The hottest planet, wrapped in thick clouds that trap heat like a blanket. It spins backwards, so on Venus the Sun rises in the west.',
      fr: 'La planète la plus chaude, enveloppée d’épais nuages qui retiennent la chaleur comme une couverture. Elle tourne à l’envers : sur Vénus, le Soleil se lève à l’ouest.',
    }),
  },
  earth: {
    id: 'earth', name: t({ en: 'Earth', fr: 'Terre' }), radiusKm: 6_378.137, parent: 'sun', orbitalPeriodDays: 365.256, color: '#6fa8ff',
    blurb: t({
      en: 'Our home, and the only place we know of where anything lives. It leans to one side as it circles the Sun, and that lean gives us summer and winter.',
      fr: 'Notre maison, et le seul endroit connu où il y a de la vie. La Terre tourne autour du Soleil en restant penchée, et c’est ce qui nous donne l’été et l’hiver.',
    }),
  },
  moon: {
    id: 'moon', name: t({ en: 'Moon', fr: 'Lune' }), radiusKm: 1_737.4, parent: 'earth', orbitalPeriodDays: 27.3217, color: '#d5d3cd',
    blurb: t({
      en: 'The Moon turns once for every trip around the Earth, so we always see the same side. It does not shine by itself: moonlight is sunlight bouncing off grey dust.',
      fr: 'La Lune fait un tour sur elle-même à chaque tour de la Terre : nous voyons donc toujours la même face. Elle ne brille pas toute seule : le clair de lune, c’est la lumière du Soleil renvoyée par sa poussière grise.',
    }),
  },
  mars: {
    id: 'mars', name: 'Mars', radiusKm: 3_396.19, parent: 'sun', orbitalPeriodDays: 686.98, color: '#e2764a',
    blurb: t({
      en: 'Mars is red because its dust is full of rust. It has Olympus Mons, a volcano about two and a half times as tall as Mount Everest.',
      fr: 'Mars est rouge parce que sa poussière est pleine de rouille. On y trouve Olympus Mons, un volcan environ deux fois et demie plus haut que l’Everest.',
    }),
  },
  jupiter: {
    id: 'jupiter', name: 'Jupiter', radiusKm: 71_492, parent: 'sun', orbitalPeriodDays: 4_332.589, color: '#dcb48c',
    blurb: t({
      en: 'The giant of the family, heavier than all the other planets put together. Its Great Red Spot is a storm wider than the Earth.',
      fr: 'La géante de la famille, plus lourde que toutes les autres planètes réunies. Sa Grande Tache rouge est une tempête plus large que la Terre.',
    }),
  },
  saturn: {
    id: 'saturn', name: t({ en: 'Saturn', fr: 'Saturne' }), radiusKm: 60_268, parent: 'sun', orbitalPeriodDays: 10_759.22, color: '#ead6a0',
    blurb: t({
      en: 'Its rings are made of countless pieces of ice, from tiny grains to chunks as big as a house. They are enormously wide, but in most places only about ten metres thick.',
      fr: 'Ses anneaux sont faits d’innombrables morceaux de glace, du grain minuscule au bloc gros comme une maison. Ils sont immensément larges, mais presque partout épais d’une dizaine de mètres seulement.',
    }),
  },
  uranus: {
    id: 'uranus', name: 'Uranus', radiusKm: 25_559, parent: 'sun', orbitalPeriodDays: 30_685.4, color: '#a5e3e6',
    blurb: t({
      en: 'Uranus is tipped over so far that it rolls around the Sun on its side. Each pole gets about 42 years of sunlight, then about 42 years of darkness.',
      fr: 'Uranus est si penchée qu’elle roule autour du Soleil, couchée sur le côté. Chaque pôle reçoit environ 42 ans de soleil, puis passe environ 42 ans dans la nuit.',
    }),
  },
  neptune: {
    id: 'neptune', name: 'Neptune', radiusKm: 24_764, parent: 'sun', orbitalPeriodDays: 60_189, color: '#5b83f0',
    blurb: t({
      en: 'The farthest planet, with some of the fastest winds in the solar system. One year here lasts 165 Earth years, so nobody could ever have a first birthday party.',
      fr: 'La planète la plus lointaine, avec certains des vents les plus rapides du système solaire. Une année y dure 165 années terrestres : personne ne pourrait y fêter son premier anniversaire !',
    }),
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
