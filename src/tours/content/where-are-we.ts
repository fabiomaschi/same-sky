import { t } from '../../core/i18n';
import type { Tour } from '../../core/types';
import { PARIS, around, lookFrom } from './views';

export const whereAreWe: Tour = {
  id: 'where-are-we',
  title: t({ en: 'Where are we?', fr: 'Où sommes-nous ?' }),
  summary: t({
    en: 'From a city street to the whole Milky Way in seven jumps.',
    fr: 'D’une rue de Paris à la Voie lactée tout entière, en sept bonds.',
  }),
  minutes: 3,
  steps: [
    {
      title: t({ en: 'Here, on the ground', fr: 'Ici, les pieds sur terre' }),
      text: t({
        en: 'It is a clear winter evening in **Paris**. The ground looks flat, and the sky looks like a big dark dome over our heads.\n\nLet us climb out of it. Each time you press **Next**, we fly much, much farther away.',
        fr: 'C’est une belle soirée d’hiver à **Paris**. Le sol paraît plat, et le ciel ressemble à un grand dôme sombre au-dessus de nos têtes.\n\nSortons-en ! Chaque fois que vous appuyez sur **Suivant**, nous nous envolons beaucoup, beaucoup plus loin.',
      }),
      time: '2027-01-08T20:45:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: lookFrom(PARIS, 160, 25) }],
      layers: { bodyLabels: true, orbits: false },
    },
    {
      title: t({ en: 'The Earth is a ball', fr: 'La Terre est une boule' }),
      text: t({
        en: 'Our home is a ball of rock about **12,700 km** wide. Flying once around it in an airliner takes about two days.\n\nThe Sun lights one half: day over there, night over here. **Try it:** drag to spin around the Earth.',
        fr: 'Notre maison est une boule de roche d’environ **12 700 km** de large. Un avion de ligne mettrait à peu près deux jours pour en faire le tour.\n\nLe Soleil en éclaire une moitié : là-bas il fait jour, ici il fait nuit. **Essayez :** faites glisser l’image pour tourner autour de la Terre.',
      }),
      time: '2027-01-08T12:00:00Z',
      panes: [{ id: 'main', view: around('earth', 32_000, 50, 20) }],
      layers: { starNames: false, constellationLines: false },
      transitionMs: 4000,
    },
    {
      title: t({ en: 'The Moon is far away', fr: 'La Lune est loin' }),
      text: t({
        en: 'The Moon is about **384,000 km** away. That is 30 Earths in a row! If the Earth were a basketball, the Moon would be a tennis ball seven metres away. Even light, the fastest thing there is, needs more than one second to get there.\n\nThis picture is true to scale. No human has ever travelled farther from home than a trip around the Moon.',
        fr: 'La Lune se trouve à environ **384 000 km**. Il faudrait aligner 30 Terres pour l’atteindre ! Si la Terre était un ballon de basket, la Lune serait une balle de tennis à sept mètres de là. Même la lumière met plus d’une seconde à y arriver.\n\nCette image est à l’échelle. Aucun être humain n’est jamais allé plus loin que les environs de la Lune.',
      }),
      time: '2027-01-15T12:00:00Z',
      panes: [{ id: 'main', view: around('earth', 1_050_000, 0, 60) }],
      layers: { orbits: true },
      transitionMs: 4000,
    },
    {
      title: t({ en: 'The Sun, our star', fr: 'Le Soleil, notre étoile' }),
      text: t({
        en: 'The Sun is about **150 million km** away. Its light takes a little more than eight minutes to reach us, so you always see the Sun as it was eight minutes ago.\n\nThe planets are drawn far too big here. At true size, you could not find them.',
        fr: 'Le Soleil est à environ **150 millions de km**. Sa lumière met un peu plus de huit minutes à nous parvenir : vous le voyez donc toujours tel qu’il était il y a huit minutes.\n\nIci, les planètes sont dessinées beaucoup trop grosses. À leur vraie taille, vous ne les trouveriez pas.',
      }),
      panes: [{ id: 'main', view: around('sun', 520_000_000, 60, 35, { frame: 'inertial' }) }],
      bodyScale: 800,
      transitionMs: 4000,
    },
    {
      title: t({ en: 'The whole solar system', fr: 'Tout le Système solaire' }),
      text: t({
        en: 'Eight planets travel around the Sun. **Neptune**, the last one, is 30 times farther from the Sun than we are. Sunlight needs about four hours to get there.\n\nOur whole Earth is now lost close to the Sun, in the middle of the picture. (The planets are drawn much too big, or you could not see them.)',
        fr: 'Huit planètes tournent autour du Soleil. **Neptune**, la dernière, est 30 fois plus loin du Soleil que nous. La lumière met environ quatre heures pour aller jusque-là.\n\nNotre Terre tout entière est maintenant perdue près du Soleil, au milieu de l’image. (Les planètes sont dessinées beaucoup trop grosses, sinon on ne les verrait pas.)',
      }),
      panes: [{ id: 'main', view: around('sun', 13_000_000_000, 60, 40, { frame: 'inertial' }) }],
      bodyScale: 2000,
      transitionMs: 4000,
    },
    {
      title: t({ en: 'The Milky Way', fr: 'La Voie lactée' }),
      text: t({
        en: 'The Sun is one star among more than **100 billion** in a giant disc called the Milky Way. Light needs about 100,000 years to cross it.\n\nWe live about halfway out from the centre. Almost every star you can see without a telescope is close to the little marker.',
        fr: 'Le Soleil est une étoile parmi plus de **100 milliards** d’autres, dans un disque géant appelé la Voie lactée. La lumière met environ 100 000 ans à le traverser.\n\nNous habitons à peu près à mi-chemin entre le centre et le bord. Presque toutes les étoiles visibles sans télescope sont tout près du petit repère.',
      }),
      panes: [{ id: 'main', view: { kind: 'galaxy', distanceLy: 130_000, azimuthDeg: 30, elevationDeg: 45, fovDeg: 45 } }],
      transitionMs: 2500,
    },
    {
      title: t({ en: 'And back home', fr: 'Retour à la maison' }),
      text: t({
        en: 'Back to the same street. The pale band called the Milky Way is that giant disc, **seen from the inside**.\n\nNow you know where we are. Pick another tour, or leave this one and fly wherever you like.',
        fr: 'Nous revoilà dans la même rue. La bande pâle qu’on appelle la Voie lactée, c’est ce disque géant **vu de l’intérieur**.\n\nVous savez maintenant où nous sommes. Choisissez une autre visite, ou quittez celle-ci et volez où bon vous semble.',
      }),
      time: '2027-01-08T20:45:00Z',
      panes: [{ id: 'main', view: lookFrom(PARIS, 160, 35, 90) }],
      layers: { orbits: false, starNames: true, constellationLines: true },
      bodyScale: 1,
      transitionMs: 2500,
    },
  ],
};
