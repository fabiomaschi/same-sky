import { t } from '../../core/i18n';
import type { Tour } from '../../core/types';
import { CAPE_TOWN, HOUR, PARIS, lookFrom, starsAround } from './views';

/** Right ascension of Orion's belt: a camera on the other side of the Earth sees Orion as we do. */
const ORION_AZIMUTH = 84;

export const starDistances: Tour = {
  id: 'star-distances',
  title: t({ en: 'How far are the stars?', fr: 'À quelle distance sont les étoiles ?' }),
  summary: t({
    en: 'The sky looks like a dome. Break it open, and fly out until you see the whole Milky Way.',
    fr: 'Le ciel ressemble à un dôme. Faites-le éclater, puis envolez-vous jusqu’à voir toute la Voie lactée.',
  }),
  minutes: 8,
  steps: [
    {
      title: t({ en: 'Lamps on a ceiling?', fr: 'Des lampes au plafond ?' }),
      text: t({
        en: 'A January night in **Paris**. The stars look like little lamps on a big dark dome, all equally far away.\n\nFor thousands of years, many people believed that they really were. There was no way to see the difference. Let us fly out and check!',
        fr: 'Une nuit de janvier à **Paris**. Les étoiles ressemblent à de petites lampes sur un grand dôme sombre, toutes à la même distance.\n\nPendant des milliers d’années, beaucoup de gens ont cru que c’était vrai. Rien ne permettait de voir la différence. Allons vérifier sur place !',
      }),
      time: '2027-01-08T21:30:00Z',
      layout: 'single',
      panes: [{ id: 'main', title: t({ en: 'Paris, looking south', fr: 'Paris, vers le sud' }), view: lookFrom(PARIS, 170, 40, 80) }],
      layers: { orbits: false, bodyLabels: false, starNames: true, constellationLines: true, constellationNames: false },
    },
    {
      title: t({ en: 'The dome from outside', fr: 'Le dôme vu de l’extérieur' }),
      text: t({
        en: 'This is how the sky **feels**: one big ball of stars around us, all at the same distance.\n\nThe golden stars are up in Paris at this moment, the blue ones are below the horizon. Take a good look at this ball. It is about to burst.',
        fr: 'Voilà le ciel tel qu’on le **ressent** : une grande boule d’étoiles autour de nous, toutes à la même distance.\n\nLes étoiles dorées sont dans le ciel de Paris en ce moment, les bleues sont sous l’horizon. Regardez bien cette boule. Elle va éclater.',
      }),
      panes: [{ id: 'main', title: t({ en: 'How it looks from Paris: one big ball', fr: 'Vu de Paris : une grande boule d’étoiles' }), view: starsAround(PARIS, { distanceLy: 380, azimuthDeg: 340, elevationDeg: 15 }) }],
      transitionMs: 5000,
    },
    {
      title: t({ en: 'Every star at its real place', fr: 'Chaque étoile à sa vraie place' }),
      text: t({
        en: 'This is how it **is**. Every star has its own distance. A few are our neighbours, others are hundreds of times farther away.\n\nWe measure in **light years**: the distance that light travels in one year. That is almost 10 million million kilometres!',
        fr: 'Voilà le ciel tel qu’il **est**. Chaque étoile a sa propre distance. Quelques-unes sont nos voisines, d’autres sont des centaines de fois plus loin.\n\nOn compte en **années-lumière** : c’est la distance que la lumière parcourt en un an. Presque 10 000 milliards de kilomètres !',
      }),
      panes: [{ id: 'main', title: t({ en: 'The stars of Paris at their real distances', fr: 'Les étoiles de Paris à leur vraie distance' }), view: starsAround(PARIS, { arrangement: 'space', distanceLy: 1500, azimuthDeg: 340, elevationDeg: 15 }) }],
      // At real distances the lines of the constellations are a tangle of rays.
      layers: { constellationLines: false },
      transitionMs: 5000,
    },
    {
      title: t({ en: 'Neighbours and old light', fr: 'Des voisines et de la vieille lumière' }),
      text: t({
        en: 'Close to home. **Alpha Centauri**, also called Rigil Kentaurus, is the nearest bright star. Even its light needs more than **four years** to reach us.\n\nThe orange star **Arcturus** is 37 light years away. The light that arrives now left it 37 years ago, in 1990. Were you born yet? Looking at the stars means looking into the **past**.',
        fr: 'Tout près de chez nous. **Alpha du Centaure**, aussi appelée Rigil Kentaurus, est la plus proche des étoiles brillantes. Même sa lumière met plus de **quatre ans** à nous parvenir.\n\nL’étoile orange **Arcturus** est à 37 années-lumière. La lumière qui arrive maintenant l’a quittée il y a 37 ans, en 1990. Étiez-vous déjà au monde ? Regarder les étoiles, c’est regarder dans le **passé**.',
      }),
      panes: [{ id: 'main', title: t({ en: 'The nearest stars and the horizon of Paris', fr: 'Les étoiles les plus proches et l’horizon de Paris' }), view: starsAround(PARIS, { arrangement: 'space', distanceLy: 40, azimuthDeg: 60, elevationDeg: 5 }) }],
      transitionMs: 4000,
    },
    {
      title: t({ en: 'Orion, as we know it', fr: 'Orion, comme nous le connaissons' }),
      text: t({
        en: 'Here is **Orion**, with his shoulders, his belt and his feet. We look past the Earth, so he looks just like at home.\n\nHis stars seem to belong together. But do they?',
        fr: 'Voici **Orion**, avec ses épaules, sa ceinture et ses pieds. Nous regardons juste à côté de la Terre : on le voit donc comme depuis chez nous.\n\nSes étoiles ont l’air d’aller ensemble. Mais est-ce vrai ?',
      }),
      panes: [{ id: 'main', title: t({ en: 'Orion above the horizon of Paris', fr: 'Orion au-dessus de l’horizon de Paris' }), view: starsAround(PARIS, { arrangement: 'space', distanceLy: 10, azimuthDeg: ORION_AZIMUTH + 164, elevationDeg: 5, fovDeg: 55 }) }],
      highlight: 'Ori',
      transitionMs: 3000,
    },
    {
      title: t({ en: 'Orion falls apart', fr: 'Orion se défait' }),
      text: t({
        en: 'Now we look at the same stars **from the side**. The figure is gone! Bellatrix, one shoulder, is 250 light years away. Alnitak, at the end of the belt, is five times farther.\n\nA constellation is a pattern that only people near our Sun can see. From another star, the sky has other pictures.',
        fr: 'Regardons les mêmes étoiles **de côté**. La figure a disparu ! Bellatrix, une épaule, est à 250 années-lumière. Alnitak, au bout de la ceinture, est cinq fois plus loin.\n\nUne constellation est un dessin que seuls les voisins du Soleil peuvent voir. Autour d’une autre étoile, le ciel montre d’autres images.',
      }),
      panes: [{ id: 'main', title: t({ en: 'Orion and the horizon of Paris, from the side', fr: 'Orion et l’horizon de Paris, vus de côté' }), view: starsAround(PARIS, { arrangement: 'space', distanceLy: 3500, azimuthDeg: ORION_AZIMUTH - 90, elevationDeg: 5 }) }],
      highlight: 'Ori',
      transitionMs: 7000,
    },
    {
      title: t({ en: 'A tiny bubble', fr: 'Une toute petite bulle' }),
      text: t({
        en: 'We fly out, and out, and out. This giant disc is the **Milky Way**, our galaxy: more than 100 billion stars.\n\nWhere are all the stars that you can see with your eyes? Almost all of them are in the **tiny spot** in the middle of the picture. We only ever see our own little neighbourhood.',
        fr: 'Nous partons loin, loin, très loin. Ce disque géant est la **Voie lactée**, notre galaxie : plus de 100 milliards d’étoiles.\n\nOù sont toutes les étoiles que vous voyez à l’œil nu ? Presque toutes dans la **toute petite tache** au milieu de l’image. Nous ne voyons jamais que notre petit quartier.',
      }),
      panes: [{ id: 'main', title: t({ en: 'The Milky Way, cut by the horizon of Paris', fr: 'La Voie lactée, coupée par l’horizon de Paris' }), view: starsAround(PARIS, { arrangement: 'space', distanceLy: 130_000, azimuthDeg: 150, elevationDeg: 25 }) }],
      transitionMs: 7000,
    },
    {
      title: t({ en: 'One plane through the galaxy', fr: 'Un plan à travers la galaxie' }),
      text: t({
        en: 'Remember that the horizon never ends? The plane of **Paris** cuts through the entire Milky Way. Everything on one side of it is above the ground in Paris, everything on the other side is below.\n\nThe Earth turns, and once a day this plane swings around through the galaxy.',
        fr: 'Vous vous souvenez que l’horizon ne finit jamais ? Le plan de **Paris** coupe toute la Voie lactée. Tout ce qui est d’un côté se trouve au-dessus du sol à Paris, tout le reste est en dessous.\n\nLa Terre tourne, et une fois par jour, ce plan fait un tour à travers la galaxie.',
      }),
      time: '2027-01-08T21:30:00Z',
      rate: 1.6 * HOUR,
      playing: true,
      stopAt: '2027-01-09T21:26:00Z',
      panes: [{ id: 'main', title: t({ en: 'The horizon of Paris in the Milky Way', fr: 'L’horizon de Paris dans la Voie lactée' }), view: starsAround(PARIS, { arrangement: 'space', distanceLy: 130_000, azimuthDeg: 150, elevationDeg: 25 }) }],
    },
    {
      title: t({ en: 'The misty band', fr: 'La bande brumeuse' }),
      text: t({
        en: 'Back on the ground, a July night in **Cape Town**. The pale band across the sky is the rest of that disc: billions of stars, too far away to see one by one.\n\n**In one sentence:** the stars are suns at very different distances, the ones you can count are our neighbours, and the misty band is all the others.',
        fr: 'Retour au sol, une nuit de juillet au **Cap**. La bande pâle qui traverse le ciel, c’est le reste de ce disque : des milliards d’étoiles, trop lointaines pour être vues une par une.\n\n**En une phrase :** les étoiles sont des soleils à des distances très différentes, celles que l’on peut compter sont nos voisines, et la bande brumeuse, ce sont toutes les autres.',
      }),
      time: '2027-07-04T20:00:00Z',
      playing: false,
      panes: [{ id: 'main', title: t({ en: 'Cape Town, looking up', fr: 'Le Cap, vers le haut du ciel' }), view: lookFrom(CAPE_TOWN, 120, 65, 95) }],
      transitionMs: 0,
    },
  ],
};
