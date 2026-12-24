import { t } from '../../core/i18n';
import type { Tour } from '../../core/types';
import {
  ATHENS, CAIRO, DAY, LUXOR, MAR_DEL_PLATA, NAIROBI, NEW_DELHI, PARIS, SYDNEY, around, trackFrom,
} from './views';

/** Wide enough for the Sun with some of its corona, or the Moon, plus a margin. */
const TELESCOPE = 1.5;

export const eclipses: Tour = {
  id: 'eclipses',
  title: t({ en: 'Eclipses: when shadows line up', fr: 'Les éclipses : quand les ombres s’alignent' }),
  summary: t({
    en: 'Chase the shadow of the Moon across Egypt, and find out why it does not happen every month.',
    fr: 'Poursuivez l’ombre de la Lune à travers l’Égypte, et découvrez pourquoi cela n’arrive pas tous les mois.',
  }),
  minutes: 12,
  steps: [
    {
      title: t({ en: 'Two balls, two shadows', fr: 'Deux boules, deux ombres' }),
      text: t({
        en: 'Everything in sunshine casts a shadow, and so do the Earth and the Moon. Their shadows are long, dark cones that point away from the Sun. (We colour them red-brown so you can see them. The two balls are drawn 8 times too big.)\n\nWhen one of them passes through the shadow of the other, we get an **eclipse**. There are two kinds. Here comes the first one.',
        fr: 'Tout ce qui est au soleil fait de l’ombre, la Terre et la Lune aussi. Leurs ombres sont de longs cônes sombres qui partent à l’opposé du Soleil. (Ici, l’ombre est colorée en brun-rouge, et les boules sont 8 fois trop grosses.)\n\nQuand l’une passe dans l’ombre de l’autre, c’est une **éclipse**. Il y en a deux sortes. Voici la première.',
      }),
      time: '2027-07-27T12:00:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: around('earth', 900_000, 80, 35) }],
      bodyScale: 8,
      layers: { shadowCones: true, orbits: true, bodyLabels: true, constellationLines: false, starNames: false },
    },
    {
      title: t({ en: 'Solar eclipse: the Moon in front', fr: 'Éclipse de Soleil : la Lune devant' }),
      text: t({
        en: 'On **2 August 2027**, the Moon passes exactly between the Sun and the Earth. Its shadow touches us and races across the Atlantic, North Africa and Arabia.\n\nInside the small dark spot, the Moon covers the whole Sun. That is a **total solar eclipse**. Around the spot, people see only a bite taken out: a partial eclipse.',
        fr: 'Le **2 août 2027**, la Lune passe exactement entre le Soleil et la Terre. Son ombre nous touche et file au-dessus de l’Atlantique, de l’Afrique du Nord et de l’Arabie.\n\nDans la petite tache sombre, la Lune cache le Soleil tout entier : c’est une **éclipse totale de Soleil**. Autour de la tache, on ne voit qu’un Soleil croqué : une éclipse partielle.',
      }),
      time: '2027-08-02T07:45:00Z',
      rate: 1200,
      playing: true,
      stopAt: '2027-08-02T10:06:30Z',
      panes: [{ id: 'main', view: around('earth', 24_000, 15, 18) }],
      layers: { orbits: false, shadowCones: false },
      bodyScale: 1,
      transitionMs: 3500,
    },
    {
      title: t({ en: 'On the ground in Luxor', fr: 'À Louxor, sur le terrain' }),
      text: t({
        en: 'In **Luxor**, Egypt, the Moon slowly covers the Sun. Then day turns into night for more than six minutes.\n\n**Never look at the Sun without real eclipse glasses.** Sunglasses are not enough: even a thin slice of Sun can hurt your eyes for ever. **Never look at the Sun through binoculars, a telescope or a camera, not even with eclipse glasses on.**',
        fr: 'À **Louxor**, en Égypte, la Lune recouvre le Soleil. Il fait nuit pendant plus de six minutes.\n\n**Ne regardez jamais le Soleil sans vraies lunettes d’éclipse.** Des lunettes de soleil ne suffisent pas : même un mince bout de Soleil peut abîmer les yeux à jamais. **Ne regardez jamais le Soleil avec des jumelles, un télescope ou un appareil photo, même avec des lunettes d’éclipse.**',
      }),
      time: '2027-08-02T08:38:00Z',
      rate: 420,
      playing: true,
      stopAt: '2027-08-02T10:05:10Z',
      panes: [{ id: 'main', view: trackFrom(LUXOR, 'sun', TELESCOPE) }],
      layers: { shadowCones: false, bodyLabels: false },
      transitionMs: 0,
    },
    {
      title: t({ en: 'A narrow path', fr: 'Un chemin étroit' }),
      text: t({
        en: 'The same minute in three cities. In **Luxor** the Sun is gone. In **Cairo**, 500 km away, a slice is left. In **Athens**, more than half of the Sun still shines.\n\nThe dark spot of the shadow is only about 260 km wide. Most people on Earth see nothing at all, so some travel far to stand in the path.',
        fr: 'La même minute dans trois villes. À **Louxor**, le Soleil a disparu. Au **Caire**, à 500 km de là, il en reste une tranche. À **Athènes**, plus de la moitié du Soleil brille encore.\n\nLa tache sombre ne mesure qu’environ 260 km de large. La plupart des gens sur Terre ne voient rien du tout : certains voyagent très loin pour se trouver sur le chemin de l’ombre.',
      }),
      time: '2027-08-02T10:05:10Z',
      playing: false,
      layout: 'columns',
      panes: [
        { id: 'luxor', title: t({ en: 'Luxor', fr: 'Louxor' }), view: trackFrom(LUXOR, 'sun', 1) },
        { id: 'cairo', title: t({ en: 'Cairo', fr: 'Le Caire' }), view: trackFrom(CAIRO, 'sun', 1) },
        { id: 'athens', title: t({ en: 'Athens', fr: 'Athènes' }), view: trackFrom(ATHENS, 'sun', 1) },
      ],
      transitionMs: 0,
    },
    {
      title: t({ en: 'A wonderful coincidence', fr: 'Une merveilleuse coïncidence' }),
      text: t({
        en: 'How can the little Moon hide the giant Sun? The Sun is about **400 times wider** than the Moon, but it is also about **400 times farther away**.\n\nSo in our sky, both look the same size. Here they are over Paris on the same day, through the same telescope.\n\n**Try it tonight:** stretch out your arm. Your little finger easily covers the whole Moon!',
        fr: 'Comment la petite Lune peut-elle cacher l’immense Soleil ? Il est environ **400 fois plus large**, mais aussi environ **400 fois plus loin**.\n\nDans notre ciel, ils paraissent donc de la même taille. Les voici à Paris, dans le même télescope.\n\n**Essayez :** bras tendu, votre petit doigt cache toute la Lune !',
      }),
      time: '2027-01-14T14:00:00Z',
      layout: 'columns',
      panes: [
        { id: 'sun', title: t({ en: 'The Sun over Paris', fr: 'Le Soleil au-dessus de Paris' }), view: trackFrom(PARIS, 'sun', 1) },
        { id: 'moon', title: t({ en: 'The Moon over Paris', fr: 'La Lune au-dessus de Paris' }), view: trackFrom(PARIS, 'moon', 1) },
      ],
      layers: { atmosphere: false },
      transitionMs: 0,
    },
    {
      title: t({ en: 'Why not every month?', fr: 'Pourquoi pas tous les mois ?' }),
      text: t({
        en: 'The Moon passes between us and the Sun **every month**, at New Moon. So why is there no eclipse each time?\n\nLook at the New Moon of 6 May 2027. On the left, we float close to it: its shadow passes more than 30,000 km **above** the Earth. Missed! (Both shadows run away from us side by side, like train tracks. They do not touch.) Seen from the Sun, the Moon passes above us too.',
        fr: 'La Lune passe entre nous et le Soleil **tous les mois**, à la nouvelle lune. Et l’éclipse, alors ?\n\nRegardez la nouvelle lune du 6 mai 2027. À gauche, nous flottons tout près d’elle : son ombre passe plus de 30 000 km **au-dessus** de la Terre. Raté ! (Les deux ombres filent côte à côte, comme des rails.) À droite, vue du Soleil, la Lune passe aussi au-dessus de nous.',
      }),
      time: '2027-05-06T10:59:00Z',
      layout: 'columns',
      panes: [
        { id: 'side', title: t({ en: 'Close to the Moon', fr: 'Tout près de la Lune' }), view: around('moon', 60_000, 10, 0, { fovDeg: 30 }), layers: { stars: false, milkyWay: false } },
        { id: 'front', title: t({ en: 'Seen from the Sun', fr: 'Vu du Soleil' }), view: around('earth', 1_000_000, 0, 0, { fovDeg: 6 }), layers: { orbits: false, shadowCones: false, stars: false, milkyWay: false } },
      ],
      layers: { shadowCones: true, orbits: true, atmosphere: true, bodyLabels: true },
      transitionMs: 0,
    },
    {
      title: t({ en: 'A tilted path', fr: 'Un chemin penché' }),
      text: t({
        en: 'The path of the Moon is **tilted by 5 degrees**. So most New Moons pass above or below the line from the Sun to the Earth.\n\nWe look from the Sun now. Watch the Moon pass in front, month after month: above, above, a bit lower… until it hits. That happens only about every six months. Without the tilt, there would be one at **every** New Moon.',
        fr: 'Le chemin de la Lune est **penché de 5 degrés**. La plupart des nouvelles lunes passent donc au-dessus ou au-dessous de la ligne Soleil-Terre.\n\nNous regardons depuis le Soleil. Suivez la Lune, mois après mois : au-dessus, un peu plus bas… et elle touche ! Cela n’arrive que tous les six mois environ. Sans cette inclinaison, il y aurait une éclipse à **chaque** nouvelle lune.',
      }),
      rate: 5 * DAY,
      playing: true,
      stopAt: '2027-08-02T10:06:30Z',
      layout: 'single',
      panes: [{ id: 'front', title: t({ en: 'Seen from the Sun', fr: 'Vu du Soleil' }), view: around('earth', 1_000_000, 0, 0, { fovDeg: 40 }) }],
      layers: { shadowCones: false },
      bodyScale: 2,
    },
    {
      title: t({ en: 'Lunar eclipse: the Moon in our shadow', fr: 'Éclipse de Lune : dans notre ombre' }),
      text: t({
        en: 'Now the second kind. On **31 December 2028**, the Full Moon travels through the shadow of the Earth. This is a **lunar eclipse**.\n\nThe shadow of the Earth is much bigger than the Moon. The Moon needs hours to cross it.',
        fr: 'Voici la deuxième sorte. Le **31 décembre 2028**, la pleine lune traverse l’ombre de la Terre. C’est une **éclipse de Lune**.\n\nL’ombre de la Terre est bien plus large que la Lune. Il lui faut des heures pour la traverser.',
      }),
      time: '2028-12-31T14:00:00Z',
      rate: 1200,
      playing: true,
      stopAt: '2028-12-31T16:52:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: around('moon', 60_000, 60, 15) }],
      layers: { shadowCones: true, orbits: false },
      bodyScale: 1,
      transitionMs: 0,
    },
    {
      title: t({ en: 'The red Moon', fr: 'La Lune rouge' }),
      text: t({
        en: 'The same evening in **New Delhi**. The round edge of our shadow creeps over the Moon. Then, instead of vanishing, the Moon turns **copper red**.\n\nThe air around the Earth bends a little sunlight into the shadow. It is the red light of all the sunrises and sunsets on Earth at once!',
        fr: 'Le même soir, à **New Delhi**. Le bord arrondi de notre ombre avance sur la Lune. Puis, au lieu de disparaître, la Lune devient **rouge cuivré**.\n\nL’air autour de la Terre dévie un peu de lumière du Soleil vers l’intérieur de l’ombre. C’est la lueur rouge de tous les levers et couchers de Soleil de la Terre à la fois !',
      }),
      time: '2028-12-31T14:55:00Z',
      rate: 480,
      playing: true,
      stopAt: '2028-12-31T16:52:00Z',
      panes: [{ id: 'main', view: trackFrom(NEW_DELHI, 'moon', TELESCOPE) }],
      layers: { shadowCones: false, bodyLabels: false },
      transitionMs: 0,
    },
    {
      title: t({ en: 'Half of the world is watching', fr: 'La moitié du monde regarde' }),
      text: t({
        en: 'The same minute in **Nairobi**, **New Delhi** and **Sydney**: everybody sees the red Moon! It really is dark up there, so everyone who has the Moon in the sky can watch.\n\nThat is half of the Earth. A solar eclipse is different: you must stand in the small shadow yourself.\n\nAnd this one is only moonlight. You can safely watch it with your bare eyes, from start to end.',
        fr: 'La même minute à **Nairobi**, **New Delhi** et **Sydney** : tout le monde voit la Lune rouge ! Il fait vraiment sombre là-haut : tous ceux qui ont la Lune dans leur ciel en profitent.\n\nC’est la moitié de la Terre. Pour une éclipse de Soleil, il faut être soi-même dans la petite ombre.\n\nUne éclipse de Lune, elle, se regarde à l’œil nu, sans danger, du début à la fin.',
      }),
      playing: false,
      layout: 'columns',
      panes: [
        { id: 'nairobi', title: 'Nairobi', view: trackFrom(NAIROBI, 'moon', 1) },
        { id: 'delhi', title: 'New Delhi', view: trackFrom(NEW_DELHI, 'moon', 1) },
        { id: 'sydney', title: 'Sydney', view: trackFrom(SYDNEY, 'moon', 1) },
      ],
      transitionMs: 0,
    },
    {
      title: t({ en: 'The ring of fire', fr: 'L’anneau de feu' }),
      text: t({
        en: 'The path of the Moon is not a perfect circle. On **6 February 2027** the Moon is about 45,000 km farther away than in August, so it looks a little smaller.\n\nIt is too small to cover the Sun: a bright ring remains. This **annular eclipse** is seen here from Mar del Plata in Argentina. You need eclipse glasses all the time!',
        fr: 'Le chemin de la Lune n’est pas un cercle parfait. Le **6 février 2027**, la Lune est environ 45 000 km plus loin qu’en août : elle paraît un peu plus petite.\n\nElle ne suffit pas à cacher le Soleil : il reste un anneau brillant. Voici cette **éclipse annulaire** vue de Mar del Plata, en Argentine. Il faut garder ses lunettes d’éclipse tout le temps !',
      }),
      time: '2027-02-06T13:45:00Z',
      rate: 480,
      playing: true,
      stopAt: '2027-02-06T15:28:05Z',
      layout: 'single',
      panes: [{ id: 'main', view: trackFrom(MAR_DEL_PLATA, 'sun', TELESCOPE) }],
      transitionMs: 0,
    },
    {
      title: t({ en: 'Your turn', fr: 'À vous !' }),
      text: t({
        en: '**In one sentence:** a solar eclipse is the shadow of the Moon on the Earth, a lunar eclipse is the shadow of the Earth on the Moon, and the tilted path of the Moon makes both of them rare. Solar eclipses always come at New Moon, lunar eclipses at Full Moon.\n\nLeave the tour and try it: pick your city, and look for the next eclipse above your home.',
        fr: '**En une phrase :** une éclipse de Soleil, c’est l’ombre de la Lune sur la Terre ; une éclipse de Lune, c’est l’ombre de la Terre sur la Lune ; et le chemin penché de la Lune les rend rares. Les éclipses de Soleil tombent toujours à la nouvelle lune, celles de Lune à la pleine lune.\n\nQuittez la visite, choisissez votre ville et cherchez la prochaine éclipse au-dessus de chez vous.',
      }),
      time: '2027-08-02T10:06:30Z',
      playing: false,
      layout: 'single',
      panes: [{ id: 'main', view: around('earth', 24_000, 25, 22) }],
      layers: { shadowCones: true, bodyLabels: true },
      transitionMs: 0,
    },
  ],
};
