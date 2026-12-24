import { t } from '../../core/i18n';
import type { Tour } from '../../core/types';
import { CAPE_TOWN, DAY, HOUR, LIBREVILLE, NORTH_POLE, PARIS, around, lookFrom, starsAround } from './views';

/** Towards Orion at 23:00 on a January evening in Paris. */
const orionInParis = [{ id: 'main', title: t({ en: 'Paris, looking south', fr: 'Paris, vers le sud' }), view: lookFrom(PARIS, 180, 29, 64) }];

/** From here the planes of our cities, all near the same meridian, are seen edge-on when a day begins and ends. */
const SIDE_ON = 330;

/** From between the seasons: the summer sky on one side of the ball, the winter sky on the other. */
const nightOfParis = starsAround(PARIS, { colorBy: 'night', distanceLy: 400, azimuthDeg: 0, elevationDeg: 8 });

export const sameStars: Tour = {
  id: 'same-stars',
  title: t({ en: 'Do we all see the same stars?', fr: 'Voyons-nous tous les mêmes étoiles ?' }),
  summary: t({
    en: 'A family question. See the sky of Paris, the equator and Cape Town from outside, cut in two by an endless plane.',
    fr: 'Une question de famille. Voyez de l’extérieur le ciel de Paris, de l’équateur et du Cap, coupé en deux par un plan sans fin.',
  }),
  minutes: 16,
  steps: [
    {
      title: t({ en: 'Three friends look up', fr: 'Trois amis lèvent les yeux' }),
      text: t({
        en: 'The same minute of the same January night. One friend is in **Paris**, one in **Libreville** near the equator, one in **Cape Town**. All three have found **Orion**: look for the three stars in a row.\n\nSo they do share some stars! But compare the pictures. Orion stands up in Paris, lies on its side in Libreville and is upside down in Cape Town.',
        fr: 'La même minute de la même nuit de janvier. Un ami est à **Paris**, un autre à **Libreville**, près de l’équateur, le troisième au **Cap**. Tous les trois ont trouvé **Orion** : cherchez les trois étoiles alignées.\n\nIls partagent donc des étoiles ! Mais comparez les images. Orion est debout à Paris, couché à Libreville et la tête en bas au Cap.',
      }),
      time: '2027-01-08T20:45:00Z',
      layout: 'columns',
      panes: [
        { id: 'north', title: t({ en: 'Paris (north)', fr: 'Paris (nord)' }), view: lookFrom(PARIS, 152, 36, 60) },
        { id: 'equator', title: t({ en: 'Libreville (equator)', fr: 'Libreville (équateur)' }), view: lookFrom(LIBREVILLE, 92, 68, 60) },
        { id: 'south', title: t({ en: 'Cape Town (south)', fr: 'Le Cap (sud)' }), view: lookFrom(CAPE_TOWN, 12, 55, 60) },
      ],
      layers: { constellationLines: true, constellationNames: true, starNames: true, bodyLabels: false },
    },
    {
      title: t({ en: 'Up, up and out', fr: 'Plus haut, toujours plus haut' }),
      text: t({
        en: 'We rise above **Paris**, out past the stars, and look back. Here they all sit on one big ball, with the tiny Earth in the middle.\n\nThe **golden** stars are up in the sky of Paris at this moment. The **blue** ones are under the ground: the Earth itself is in the way.',
        fr: 'Nous nous élevons au-dessus de **Paris**, au-delà des étoiles, et nous nous retournons. Les voici toutes sur une grande boule, avec la petite Terre au milieu.\n\nLes étoiles **dorées** sont dans le ciel de Paris en ce moment. Les **bleues** sont sous le sol : la Terre elle-même les cache.',
      }),
      layout: 'single',
      panes: [{ id: 'main', title: t({ en: 'The sky of Paris, from outside', fr: 'Le ciel de Paris, vu de l’extérieur' }), view: starsAround(PARIS, { frame: 'horizon', azimuthDeg: 332, elevationDeg: 22 }) }],
      layers: { orbits: false, constellationNames: false, starNames: false },
      transitionMs: 5000,
    },
    {
      title: t({ en: 'A flat plane without end', fr: 'Un plan plat et sans fin' }),
      text: t({
        en: 'Now look from the side. The horizon of Paris is a **flat plane that never ends**. It touches the Earth under your feet (we draw the Earth far too big here) and cuts all the stars into two halves.\n\nWherever you stand on Earth, you have such a plane. You see what is above it: 180 degrees of sky, from one side to the other. Half of the stars, and never more at once.',
        fr: 'Regardons maintenant de côté. L’horizon de Paris est un **plan plat qui ne finit jamais**. Il touche la Terre sous vos pieds (nous la dessinons ici beaucoup trop grande) et coupe toutes les étoiles en deux moitiés.\n\nOù que vous soyez sur la Terre, vous avez un tel plan. Vous voyez ce qui est au-dessus : 180 degrés de ciel, d’un bord à l’autre. La moitié des étoiles, jamais plus à la fois.',
      }),
      panes: [{ id: 'main', title: t({ en: 'The horizon of Paris, from the side', fr: 'L’horizon de Paris, vu de côté' }), view: starsAround(PARIS, { frame: 'horizon', azimuthDeg: 332, elevationDeg: 2 }) }],
      transitionMs: 3000,
    },
    {
      title: t({ en: 'The plane sweeps through the stars', fr: 'Le plan balaie les étoiles' }),
      text: t({
        en: 'The stars stand still now, and the Earth **turns**. It carries Paris around, and the plane of Paris swings along with it.\n\nOn one side, the plane uncovers new stars: they turn golden, they **rise**. On the other side, it swallows stars: they **set**. One day, one round.\n\nWatch the **Sun** as well. When it is above the plane, it is day in Paris, and the blue sky hides the stars.',
        fr: 'Les étoiles ne bougent plus, et c’est la Terre qui **tourne**. Elle emporte Paris, et le plan de Paris bascule avec elle.\n\nD’un côté, le plan découvre de nouvelles étoiles : elles deviennent dorées, elles **se lèvent**. De l’autre, il en avale : elles **se couchent**. Un jour, un tour.\n\nRegardez aussi le **Soleil**. Quand il est au-dessus du plan, il fait jour à Paris, et le ciel bleu cache les étoiles.',
      }),
      time: '2027-01-08T20:45:00Z',
      rate: 1.6 * HOUR,
      playing: true,
      stopAt: '2027-01-09T20:41:00Z',
      panes: [{ id: 'main', title: t({ en: 'One day in Paris, from outside', fr: 'Une journée à Paris, vue de l’extérieur' }), view: starsAround(PARIS, { distanceLy: 380, azimuthDeg: SIDE_ON, elevationDeg: 12 }) }],
      transitionMs: 3000,
    },
    {
      title: t({ en: 'Always, sometimes, never', fr: 'Toujours, parfois, jamais' }),
      text: t({
        en: 'After one day, each star has shown what it is for Paris. **Golden:** always above the plane, it never sets. **Blue:** it rises and sets. **Grey:** the plane never reaches it. Paris will never see it.\n\nThe golden stars surround **Polaris**, the North Star. It sits almost exactly above the North Pole.',
        fr: 'Au bout d’un jour, chaque étoile a montré ce qu’elle est pour Paris. **Dorée :** toujours au-dessus du plan, elle ne se couche jamais. **Bleue :** elle se lève et se couche. **Grise :** le plan ne l’atteint jamais. Paris ne la verra jamais.\n\nLes étoiles dorées entourent l’**Étoile polaire**. Elle se trouve presque exactement au-dessus du pôle Nord.',
      }),
      time: '2027-01-08T20:45:00Z',
      rate: 1.6 * HOUR,
      playing: true,
      stopAt: '2027-01-09T20:41:00Z',
      panes: [{ id: 'main', title: t({ en: 'The stars of Paris: always, sometimes, never', fr: 'Les étoiles de Paris : toujours, parfois, jamais' }), view: starsAround(PARIS, { colorBy: 'ever', distanceLy: 380, azimuthDeg: SIDE_ON, elevationDeg: 12 }) }],
      layers: { starNames: true },
    },
    {
      title: t({ en: 'The star above the axis', fr: 'L’étoile au bout de l’axe' }),
      text: t({
        en: 'The thin blue line is the **axis of the Earth**, the line it turns around. Follow it upwards: it leads almost exactly to **Polaris**. They miss each other by only 0.6 degrees, a little more than the width of the full Moon.\n\nThat is why Polaris hardly moves while all the other stars circle around it. It is a lucky chance: the axis sways very slowly, and long ago it pointed at other stars.',
        fr: 'La fine ligne bleue est l’**axe de la Terre**, la ligne autour de laquelle elle tourne. Suivez-la vers le haut : elle mène presque exactement à l’**Étoile polaire**, à 0,6 degré près. C’est à peine plus que la largeur de la pleine Lune.\n\nVoilà pourquoi l’Étoile polaire ne bouge presque pas, alors que toutes les autres tournent autour d’elle. C’est un heureux hasard : l’axe oscille très lentement, et il pointait autrefois vers d’autres étoiles.',
      }),
      time: '2027-01-08T20:45:00Z',
      rate: 1.6 * HOUR,
      playing: true,
      stopAt: '2027-01-09T20:41:00Z',
      panes: [{ id: 'main', title: t({ en: 'Paris, the Earth’s axis and Polaris', fr: 'Paris, l’axe de la Terre et l’Étoile polaire' }), view: starsAround(PARIS, { distanceLy: 380, azimuthDeg: SIDE_ON, elevationDeg: 6 }) }],
      layers: { starNames: true },
    },
    {
      title: t({ en: 'The hidden cap', fr: 'La calotte cachée' }),
      text: t({
        en: 'From below, you see the grey cap: the stars that are hidden from Paris for ever. The **Southern Cross** with its bright star Acrux is one of them. Waiting for another season does not help. You have to travel south.\n\n**The rule:** your latitude tells you how big the cap is. Paris is at 49 degrees north, so the cap reaches 49 degrees out from the south pole of the sky.',
        fr: 'D’en dessous, on voit la calotte grise : les étoiles cachées à Paris pour toujours. La **Croix du Sud**, avec sa brillante étoile Acrux, en fait partie. Inutile d’attendre une autre saison : il faut voyager vers le sud.\n\n**La règle :** votre latitude donne la taille de la calotte. Paris est à 49 degrés nord, donc la calotte s’étend jusqu’à 49 degrés du pôle Sud du ciel.',
      }),
      playing: false,
      panes: [{ id: 'main', title: t({ en: 'Never seen from Paris', fr: 'Jamais vues de Paris' }), view: starsAround(PARIS, { colorBy: 'ever', azimuthDeg: SIDE_ON, elevationDeg: -32 }) }],
      transitionMs: 3500,
    },
    {
      title: t({ en: 'Three friends, three planes', fr: 'Trois amis, trois plans' }),
      text: t({
        en: 'Each friend stands at another place on the ball, so each plane is **tilted** differently, and each one uncovers other stars.\n\nParis never sees the grey stars around the south pole of the sky. Cape Town never sees the ones around the north pole. In Libreville, close to the equator, hardly any grey is left!',
        fr: 'Chaque ami se tient à un autre endroit de la boule : chaque plan est donc **penché** autrement et découvre d’autres étoiles.\n\nParis ne voit jamais les étoiles grises autour du pôle Sud du ciel. Le Cap ne voit jamais celles qui entourent le pôle Nord du ciel. À Libreville, tout près de l’équateur, il ne reste presque plus de gris !',
      }),
      time: '2027-01-08T20:45:00Z',
      rate: 1.6 * HOUR,
      playing: true,
      stopAt: '2027-01-09T20:41:00Z',
      layout: 'columns',
      panes: [
        { id: 'north', title: t({ en: 'Paris (north)', fr: 'Paris (nord)' }), view: starsAround(PARIS, { colorBy: 'ever', azimuthDeg: SIDE_ON, elevationDeg: 0 }) },
        { id: 'equator', title: t({ en: 'Libreville (equator)', fr: 'Libreville (équateur)' }), view: starsAround(LIBREVILLE, { colorBy: 'ever', azimuthDeg: SIDE_ON, elevationDeg: 0 }) },
        { id: 'south', title: t({ en: 'Cape Town (south)', fr: 'Le Cap (sud)' }), view: starsAround(CAPE_TOWN, { colorBy: 'ever', azimuthDeg: SIDE_ON, elevationDeg: 0 }) },
      ],
      layers: { starNames: false },
      transitionMs: 0,
    },
    {
      title: t({ en: 'Two special places', fr: 'Deux endroits particuliers' }),
      text: t({
        en: 'At the **North Pole**, the plane lies flat and only spins on the spot, like a record. No star rises, no star sets. It is always the same half of the sky.\n\nAt the **equator**, the plane stands upright and sweeps over everything. Every star rises and sets there, from Polaris to the Southern Cross.',
        fr: 'Au **pôle Nord**, le plan est couché et tourne sur place, comme un disque. Aucune étoile ne se lève, aucune ne se couche. C’est toujours la même moitié du ciel.\n\nÀ l’**équateur**, le plan est dressé et balaie tout. Chaque étoile s’y lève et s’y couche, de l’Étoile polaire à la Croix du Sud.',
      }),
      time: '2027-01-08T20:45:00Z',
      rate: 1.6 * HOUR,
      playing: true,
      stopAt: '2027-01-09T20:41:00Z',
      panes: [
        { id: 'pole', title: t({ en: 'At the North Pole', fr: 'Le pôle Nord' }), view: starsAround(NORTH_POLE, { azimuthDeg: SIDE_ON, elevationDeg: 8 }) },
        { id: 'equator', title: t({ en: 'Libreville, at the equator', fr: 'Libreville, à l’équateur' }), view: starsAround(LIBREVILLE, { azimuthDeg: SIDE_ON, elevationDeg: 8 }) },
      ],
      transitionMs: 0,
    },
    {
      title: t({ en: 'Back on the ground', fr: 'Retour au sol' }),
      text: t({
        en: 'The same turning, seen from the ground. In **Paris**, the stars circle around Polaris. In **Libreville**, they climb straight up in the east.\n\nIn **Cape Town**, they circle the other way, around a spot without a bright star. People find it with the **Southern Cross** (Crux): its long side points there.',
        fr: 'La même rotation, vue du sol. À **Paris**, les étoiles tournent autour de l’Étoile polaire. À **Libreville**, elles montent tout droit à l’est.\n\nAu **Cap**, elles tournent dans l’autre sens, autour d’un point sans étoile brillante. On le trouve grâce à la **Croix du Sud** : sa grande branche pointe dans sa direction.',
      }),
      time: '2027-01-08T19:30:00Z',
      rate: 0.5 * HOUR,
      playing: true,
      stopAt: '2027-01-09T02:00:00Z',
      layout: 'columns',
      panes: [
        { id: 'north', title: t({ en: 'Paris, looking north', fr: 'Paris, vers le nord' }), view: lookFrom(PARIS, 0, 42, 85) },
        { id: 'equator', title: t({ en: 'Libreville, looking east', fr: 'Libreville, vers l’est' }), view: lookFrom(LIBREVILLE, 90, 32, 85) },
        { id: 'south', title: t({ en: 'Cape Town, looking south', fr: 'Le Cap, vers le sud' }), view: lookFrom(CAPE_TOWN, 180, 36, 85) },
      ],
      layers: { starTrails: true, starNames: true, constellationNames: true },
      transitionMs: 0,
    },
    {
      title: t({ en: 'And the time of year?', fr: 'Et la saison ?' }),
      text: t({
        en: 'That was the place. Now the season. This is **Paris**, late on a January evening, looking south. Orion shines right in front of us.\n\nRemember this picture, then press **Next**.',
        fr: 'Voilà pour l’endroit. Passons à la saison. Voici le ciel de **Paris**, vers le sud, tard un soir de janvier. Orion brille juste devant nous.\n\nRetenez bien cette image, puis appuyez sur **Suivant**.',
      }),
      time: '2027-01-08T22:00:00Z',
      layout: 'single',
      panes: orionInParis,
      layers: { ground: true, atmosphere: true, starTrails: false, starNames: true, constellationNames: true },
      transitionMs: 0,
    },
    {
      title: t({ en: 'Same place, same time, in June', fr: 'Même endroit, même heure, en juin' }),
      text: t({
        en: 'The same spot, looking the same way, at the same time of night. But now it is **June**. (The clock shows one hour more because of summer time.)\n\nOrion is gone, and other stars have taken its place. The red one in the south is **Antares**, in the Scorpion.\n\nSo the season matters too. Where did Orion go?',
        fr: 'Le même endroit, la même direction, à la même heure de la nuit. Mais nous sommes en **juin**. (L’horloge affiche une heure de plus à cause de l’heure d’été.)\n\nOrion a disparu, d’autres étoiles ont pris sa place. La rouge, au sud, c’est **Antarès**, dans le Scorpion.\n\nLa saison compte donc aussi. Où est passé Orion ?',
      }),
      time: '2027-06-08T22:00:00Z',
      panes: orionInParis,
      // Constellation names win over star names, and here it is the star that matters.
      layers: { constellationNames: false },
      transitionMs: 0,
    },
    {
      title: t({ en: 'Orion is up in the daytime', fr: 'Orion est là en plein jour' }),
      text: t({
        en: 'Here is Paris on the same day, at **lunch time**. We have switched off the blue sky. There is Orion, high in the south, and the Sun is close to it!\n\nIn June, Orion crosses the sky together with the Sun. It is there, but the bright blue day hides it.',
        fr: 'Voici Paris le même jour, en **début d’après-midi**. Nous avons éteint le ciel bleu. Orion est là, haut dans le sud, et le Soleil est tout près de lui !\n\nEn juin, Orion traverse le ciel en même temps que le Soleil. Il est là, mais la lumière du jour le cache.',
      }),
      time: '2027-06-08T12:10:00Z',
      panes: [{ id: 'main', title: t({ en: 'Paris at lunch time, without the blue sky', fr: 'Paris en début d’après-midi, sans le ciel bleu' }), view: lookFrom(PARIS, 180, 45, 80) }],
      layers: { atmosphere: false, bodyLabels: true, constellationNames: true },
      transitionMs: 0,
    },
    {
      title: t({ en: 'One night in June, one night in December', fr: 'Une nuit de juin, une nuit de décembre' }),
      text: t({
        en: 'Back outside. **Golden** is everything that Paris can see during one single night, from dusk to dawn. **Blue** is up only while it is bright, like Orion in June. **Grey** never comes up.\n\nIn June, the sky of Paris is really dark for only 4 hours, in December for 13. So a winter night shows more: 79 percent of the whole sky, against 62 percent in June.',
        fr: 'Retour à l’extérieur. En **doré**, tout ce que Paris peut voir en une seule nuit, du crépuscule à l’aube. En **bleu**, ce qui n’est levé que lorsqu’il fait clair, comme Orion en juin. En **gris**, ce qui ne se lève jamais.\n\nEn juin, il ne fait vraiment noir à Paris que pendant 4 heures, contre 13 en décembre. Une nuit d’hiver en montre donc plus : 79 % de tout le ciel, contre 62 % en juin.',
      }),
      time: '2027-06-21T23:51:00Z',
      layout: 'pair',
      panes: [
        { id: 'june', title: t({ en: 'Paris in June: 62%', fr: 'Paris en juin : 62 %' }), view: nightOfParis },
        { id: 'december', title: t({ en: 'Paris in December: 79%', fr: 'Paris en décembre : 79 %' }), view: nightOfParis, daysLater: 183 },
      ],
      layers: { atmosphere: true, bodyLabels: false, constellationNames: false },
      transitionMs: 0,
    },
    {
      title: t({ en: 'The night side looks another way', fr: 'Le côté nuit regarde ailleurs' }),
      text: t({
        en: 'We float between the Sun and the Earth. The stars you see **behind the Earth** are the ones people see at midnight.\n\nWatch the Earth travel around the Sun, from January to June. The night side turns towards other stars. Each star comes back **four minutes earlier** every day: that makes two hours in a month, and a whole day in a year.',
        fr: 'Nous flottons entre le Soleil et la Terre. Les étoiles que vous voyez **derrière la Terre** sont celles que l’on voit à minuit.\n\nRegardez la Terre voyager autour du Soleil, de janvier à juin. Le côté nuit se tourne vers d’autres étoiles. Chaque étoile revient **quatre minutes plus tôt** chaque jour : cela fait deux heures en un mois, et un jour entier en un an.',
      }),
      time: '2027-01-08T12:00:00Z',
      rate: 10 * DAY,
      playing: true,
      stopAt: '2027-06-08T12:00:00Z',
      panes: [{ id: 'main', title: t({ en: 'From the Sun side: the midnight stars are behind the Earth', fr: 'Côté Soleil : les étoiles de minuit sont derrière la Terre' }), view: around('earth', 130_000, 0, 0, { fovDeg: 70 }) }],
      layers: { orbits: false, starNames: false, constellationNames: true, bodyLabels: false },
      transitionMs: 0,
    },
    {
      title: t({ en: 'The answer', fr: 'La réponse' }),
      text: t({
        en: 'So, do we all see the same stars? **No: the plane of your horizon decides which stars you can ever see, and the time of year decides which of those are up at night.**\n\nIt is June now, and our three friends look up again. **Try it:** drag each sky, and find a star that all three can see. (Hint: look for the Scorpion.)',
        fr: 'Alors, voyons-nous tous les mêmes étoiles ? **Non : le plan de votre horizon décide des étoiles que vous pourrez voir un jour, et la saison décide de celles qui sont là la nuit.**\n\nNous sommes en juin, et nos trois amis lèvent de nouveau les yeux. **Essayez :** déplacez chaque ciel et trouvez une étoile que les trois peuvent voir. (Un indice : cherchez le Scorpion.)',
      }),
      time: '2027-06-08T22:00:00Z',
      playing: false,
      layout: 'columns',
      panes: [
        { id: 'north', title: t({ en: 'Paris (north)', fr: 'Paris (nord)' }), view: lookFrom(PARIS, 165, 35, 90) },
        { id: 'equator', title: t({ en: 'Libreville (equator)', fr: 'Libreville (équateur)' }), view: lookFrom(LIBREVILLE, 165, 45, 90) },
        { id: 'south', title: t({ en: 'Cape Town (south)', fr: 'Le Cap (sud)' }), view: lookFrom(CAPE_TOWN, 180, 45, 90) },
      ],
      layers: { starTrails: false, starNames: true, constellationNames: true },
      transitionMs: 0,
    },
  ],
};
