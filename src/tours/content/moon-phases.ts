import { t } from '../../core/i18n';
import type { Tour } from '../../core/types';
import { CAPE_TOWN, DAY, LIBREVILLE, PARIS, around, farSide, lookFrom, moonAllMonth, nearSide, trackFrom } from './views';

/** The Moon drawn bigger, so that its lit half can be seen from far above its orbit. */
const MOON_SCALE = 10;
const fromAbove = around('earth', 1_200_000, 90, 75);
/** Side by side: the Moon goes all the way round, so an inset would cover it in one phase or another. */
const orbitAndFace = [
  { id: 'main', title: t({ en: 'From above', fr: 'Vu d’en haut' }), view: fromAbove },
  moonAllMonth(),
];

export const moonPhases: Tour = {
  id: 'moon-phases',
  title: t({ en: 'Why does the Moon change shape?', fr: 'Pourquoi la Lune change-t-elle de forme ?' }),
  summary: t({
    en: 'Fly around the Moon and above its orbit to find out what really makes the crescents.',
    fr: 'Tournez autour de la Lune, survolez son orbite et découvrez d’où viennent vraiment les croissants.',
  }),
  minutes: 9,
  steps: [
    {
      title: t({ en: 'A Moon with a missing piece', fr: 'Il manque un bout de Lune' }),
      text: t({
        en: 'This is the Moon over **Paris** one evening in January 2027. Only a thin slice is bright. Eleven days later, it will be a full, round disc.\n\nThe Moon makes no light of its own. It is a ball of grey rock, lit by the Sun. So where did the rest go?',
        fr: 'Voici la Lune au-dessus de **Paris**, un soir de janvier 2027. Seule une fine tranche brille. Onze jours plus tard, ce sera un beau disque tout rond.\n\nLa Lune ne produit pas de lumière. C’est une boule de roche grise, éclairée par le Soleil. Alors, où est passé le reste ?',
      }),
      time: '2027-01-11T17:30:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: trackFrom(PARIS, 'moon', 1.4) }],
      layers: { orbits: false, bodyLabels: false, starNames: false, constellationLines: false },
    },
    {
      title: t({ en: 'Half of it is always lit', fr: 'Une moitié toujours éclairée' }),
      text: t({
        en: 'We are close to the Moon now, looking from the side. The Sun lights **one half**. The other half has night.\n\nThis never stops. Half of the Moon is always in sunshine, just like half of the Earth. (Only during a lunar eclipse does the Earth get in the way.)',
        fr: 'Nous voici tout près de la Lune, de profil. Le Soleil en éclaire **une moitié**. Dans l’autre moitié, il fait nuit.\n\nCela ne s’arrête jamais. La moitié de la Lune est toujours au soleil, comme la moitié de la Terre. (Sauf pendant une éclipse de Lune, quand la Terre se met en travers.)',
      }),
      panes: [{ id: 'main', view: around('moon', 8_000, 90, 0) }],
      layers: { orbits: false },
      transitionMs: 3000,
    },
    {
      title: t({ en: 'Walk around it', fr: 'Faisons le tour' }),
      text: t({
        en: 'Now we fly around the Moon. Nothing happens to the Moon itself, but its bright part shrinks to a **crescent**. Only our place has changed!\n\n**Try it:** drag the Moon to turn it from a thin crescent into a full Moon and back.',
        fr: 'Maintenant, nous tournons autour de la Lune. Rien ne change sur la Lune elle-même, mais sa partie brillante se réduit à un **croissant**. C’est seulement nous qui avons bougé !\n\n**Essayez :** faites glisser la Lune pour passer d’un fin croissant à la pleine lune, et retour.',
      }),
      panes: [{ id: 'main', view: around('moon', 8_000, 142, 0) }],
      transitionMs: 6000,
    },
    {
      title: t({ en: 'One month, seen from above', fr: 'Un mois, vu d’en haut' }),
      text: t({
        en: 'Now we look down on the Earth, with the Moon travelling around it. The other picture shows the Moon as we see it **from the Earth**.\n\nOne round takes about a month. Wherever the Moon is, the side that faces the Sun is bright. (The Earth and the Moon are drawn 10 times too big.)',
        fr: 'Nous regardons la Terre d’en haut, et la Lune voyage autour d’elle. L’autre image montre la Lune telle que nous la voyons **depuis la Terre**.\n\nUn tour dure environ un mois. Où que soit la Lune, le côté tourné vers le Soleil est éclairé. (La Terre et la Lune sont dessinées 10 fois trop grosses.)',
      }),
      time: '2027-01-07T20:25:00Z',
      rate: 2.2 * DAY,
      playing: true,
      // Eight hours short of New Moon: later, the Sun peeps into the picture (that day has an eclipse).
      stopAt: '2027-02-06T08:00:00Z',
      layout: 'columns',
      panes: orbitAndFace,
      layers: { orbits: true, bodyLabels: true },
      bodyScale: MOON_SCALE,
      transitionMs: 3000,
    },
    {
      title: t({ en: 'New Moon', fr: 'Nouvelle lune' }),
      text: t({
        en: 'Here the Moon is **between us and the Sun**. Its sunny half faces away from us, so we look at its night side.\n\nThat is a New Moon: it is up there, but we cannot see it.',
        fr: 'Ici, la Lune est **entre nous et le Soleil**. Sa moitié éclairée nous tourne le dos : nous regardons son côté nuit.\n\nC’est la nouvelle lune : elle est bien là-haut, mais nous ne la voyons pas.',
      }),
      time: '2027-01-07T20:25:00Z',
      playing: false,
      panes: orbitAndFace,
    },
    {
      title: t({ en: 'First Quarter', fr: 'Premier quartier' }),
      text: t({
        en: 'One week later, the Moon has done **a quarter** of its trip. We now see it from the side: half bright, half dark.\n\nIt looks like half a Moon, but the name counts the trip, not the shape. In between, the crescent grew a little every night.',
        fr: 'Une semaine plus tard, la Lune a fait **un quart** de son voyage. Nous la voyons maintenant de côté : une moitié claire, une moitié sombre.\n\nOn dirait une demi-lune, mais le nom compte le chemin parcouru, pas la forme. Entre-temps, le croissant a grossi un peu chaque soir.',
      }),
      time: '2027-01-07T20:25:00Z',
      rate: 2 * DAY,
      playing: true,
      stopAt: '2027-01-15T20:35:00Z',
    },
    {
      title: t({ en: 'Full Moon', fr: 'Pleine lune' }),
      text: t({
        en: 'After two weeks, the Moon is on the **far side of the Earth from the Sun**. Now we look straight at its sunny half: a Full Moon!\n\nIt rises when the Sun sets, and it shines all night long.',
        fr: 'Au bout de deux semaines, la Lune est **de l’autre côté de la Terre par rapport au Soleil**. Nous voyons sa moitié éclairée bien en face : c’est la pleine lune !\n\nElle se lève quand le Soleil se couche, et elle brille toute la nuit.',
      }),
      rate: 2 * DAY,
      playing: true,
      stopAt: '2027-01-22T12:17:00Z',
    },
    {
      title: t({ en: 'Last Quarter', fr: 'Dernier quartier' }),
      text: t({
        en: 'Three weeks: three quarters of the trip. Half of the Moon is bright again, but it is **the other half**.\n\nThis Moon rises in the middle of the night. You can often see it in the blue sky on your way to school!',
        fr: 'Trois semaines : les trois quarts du voyage. De nouveau, la moitié de la Lune est claire, mais c’est **l’autre moitié**.\n\nCette Lune-là se lève au milieu de la nuit. On la voit souvent dans le ciel bleu, le matin, sur le chemin de l’école !',
      }),
      rate: 2 * DAY,
      playing: true,
      stopAt: '2027-01-29T10:56:00Z',
    },
    {
      title: t({ en: 'It is not the shadow of the Earth', fr: 'Ce n’est pas l’ombre de la Terre' }),
      text: t({
        en: 'Here are the shadows of the Earth and the Moon. (We colour them red-brown so you can see them.) They point **away from the Sun**, like yours on a sunny day. The half Moon is far off to the side, nowhere near the shadow of the Earth.\n\nThe phase is only **how much of its sunny half we see from here**. When the Moon does cross that shadow, we get a lunar eclipse. That is rare.',
        fr: 'Voici les ombres de la Terre et de la Lune, colorées en brun-rouge. Elles partent **à l’opposé du Soleil**, comme la vôtre. La demi-lune est bien à l’écart de l’ombre de la Terre.\n\nLa phase, c’est seulement **la part de sa moitié éclairée que nous voyons d’ici**. Quand la Lune traverse vraiment cette ombre, c’est une éclipse. C’est rare.',
      }),
      playing: false,
      layers: { shadowCones: true },
    },
    {
      title: t({ en: 'The face we never see', fr: 'La face que nous ne voyons jamais' }),
      text: t({
        en: 'On the left is the side of the Moon that faces us. It is **always the same side**. On the right is the far side, which nobody had seen before a space probe flew there in 1959.\n\nThat is because the Moon spins exactly **once** on each trip around us. Watch one month go by: both sides get two weeks of day and two weeks of night, so there is no "dark side".',
        fr: 'À gauche, le côté tourné vers nous. C’est **toujours le même**. À droite, la face cachée : une sonde l’a vue pour la première fois en 1959.\n\nC’est que la Lune tourne sur elle-même **une fois** par tour autour de nous. Regardez passer un mois : chaque côté a deux semaines de jour et deux semaines de nuit. La face cachée n’est donc pas une face sombre !',
      }),
      time: '2027-01-15T20:35:00Z',
      rate: 2.2 * DAY,
      playing: true,
      stopAt: '2027-02-14T07:59:00Z',
      layout: 'columns',
      panes: [
        { id: 'near', title: t({ en: 'Near side', fr: 'Face visible' }), view: nearSide(0.9) },
        { id: 'far', title: t({ en: 'Far side', fr: 'Face cachée' }), view: farSide(0.9) },
      ],
      layers: { shadowCones: false, orbits: false, bodyLabels: false },
      bodyScale: 1,
      transitionMs: 0,
    },
    {
      title: t({ en: 'Same Moon, three places', fr: 'Une même Lune, trois villes' }),
      text: t({
        en: 'The same evening in three cities. In **Paris**, the bright edge is on the right. In **Libreville**, near the equator, the Moon lies like a boat. In **Cape Town**, the bright edge is on the left.\n\nThe phase is the same for everyone. Only the picture is tilted, because the people are standing at different angles on the round Earth!',
        fr: 'Le même soir, dans trois villes. À **Paris**, le bord brillant est à droite. À **Libreville**, près de l’équateur, la Lune est couchée comme une barque. Au **Cap**, le bord brillant est à gauche.\n\nLa phase est la même pour tout le monde. Seule l’image est penchée, car sur la Terre ronde, chacun se tient sous un autre angle !',
      }),
      time: '2027-12-04T18:20:00Z',
      playing: false,
      layout: 'columns',
      panes: [
        { id: 'north', title: t({ en: 'Paris (north)', fr: 'Paris (nord)' }), view: trackFrom(PARIS, 'moon', 1.1) },
        { id: 'equator', title: t({ en: 'Libreville (equator)', fr: 'Libreville (équateur)' }), view: trackFrom(LIBREVILLE, 'moon', 1.1) },
        { id: 'south', title: t({ en: 'Cape Town (south)', fr: 'Le Cap (sud)' }), view: trackFrom(CAPE_TOWN, 'moon', 1.1) },
      ],
      transitionMs: 0,
    },
    {
      title: t({ en: 'Go and look!', fr: 'À vous de regarder !' }),
      text: t({
        en: 'The Full Moon rises in the east over Paris, just after sunset. You now know why: the Sun has gone down **behind you**, and it shines straight on the side you see.\n\n**In one sentence:** the Sun always lights half of the Moon, and the phase is how much of that half we can see.',
        fr: 'La pleine lune se lève à l’est au-dessus de Paris, juste après le coucher du Soleil. Vous savez maintenant pourquoi : le Soleil s’est couché **derrière vous**, et il éclaire bien en face le côté que vous voyez.\n\n**En une phrase :** le Soleil éclaire toujours la moitié de la Lune, et la phase est la part de cette moitié que nous voyons.',
      }),
      time: '2027-01-22T16:55:00Z',
      rate: 120,
      playing: true,
      stopAt: '2027-01-22T17:20:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: lookFrom(PARIS, 64, 4, 14) }],
      layers: { bodyLabels: true, starNames: true, constellationLines: true },
      transitionMs: 0,
    },
  ],
};
