import { t } from '../../core/i18n';
import type { Tour } from '../../core/types';
import { CAPE_TOWN, DAY, HOUR, PARIS, around, lookFrom } from './views';

export const seasons: Tour = {
  id: 'seasons',
  title: t({ en: 'Why are there seasons?', fr: 'Pourquoi y a-t-il des saisons ?' }),
  summary: t({
    en: 'Summer is not when we are closest to the Sun. So what makes it warm?',
    fr: 'En été, nous ne sommes pas plus près du Soleil. Alors, pourquoi fait-il chaud ?',
  }),
  minutes: 7,
  steps: [
    {
      title: t({ en: 'A low Sun in December', fr: 'En décembre, un Soleil bas' }),
      text: t({
        en: 'This is **Paris** on 22 December 2027, when the Sun is at its highest. That is not very high!\n\nThe day is short, too: only about eight hours of daylight.',
        fr: 'Voici **Paris** le 22 décembre 2027, au moment où le Soleil est au plus haut. Il n’est vraiment pas bien haut !\n\nLa journée est courte, aussi : environ huit heures de jour seulement.',
      }),
      time: '2027-12-22T11:49:00Z',
      layout: 'single',
      panes: [{ id: 'main', title: t({ en: 'Paris, looking south', fr: 'Paris, vers le sud' }), view: lookFrom(PARIS, 180, 35, 80) }],
      layers: { orbits: false, constellationLines: false, starNames: false },
    },
    {
      title: t({ en: 'A high Sun in June', fr: 'En juin, un Soleil haut' }),
      text: t({
        en: 'The same place on 21 June, again when the Sun is at its highest. Now it stands **more than three times higher**, and there are sixteen hours of daylight.\n\nHigh Sun and long days make summer. Low Sun and short days make winter. But why does the Sun change its height?',
        fr: 'Le même endroit le 21 juin, encore au moment où le Soleil est au plus haut. Il monte **plus de trois fois plus haut**, et il fait jour pendant seize heures.\n\nSoleil haut et longues journées : c’est l’été. Soleil bas et courtes journées : c’est l’hiver. Mais pourquoi la hauteur du Soleil change-t-elle ?',
      }),
      time: '2027-06-21T11:52:00Z',
      transitionMs: 0,
    },
    {
      title: t({ en: 'June: the north leans towards the Sun', fr: 'Juin : le nord penche vers le Soleil' }),
      text: t({
        en: 'The Earth spins around a tilted axis: it leans by **23 degrees**. In June, the north leans **towards** the Sun, which is on the left.\n\nWatch one day go by. The North Pole stays in sunshine all the time, while the South Pole stays in the dark.',
        fr: 'La Terre tourne autour d’un axe penché, incliné de **23 degrés**. En juin, le nord penche **vers** le Soleil, qui est à gauche.\n\nRegardez passer une journée. Le pôle Nord reste tout le temps au soleil, et le pôle Sud reste dans la nuit.',
      }),
      time: '2027-06-21T02:00:00Z',
      rate: 2 * HOUR,
      playing: true,
      stopAt: '2027-06-22T02:00:00Z',
      panes: [{ id: 'main', view: around('earth', 24_000, 90, 0) }],
      layers: { earthAxis: true, bodyLabels: false },
      transitionMs: 0,
    },
    {
      title: t({ en: 'December: the north leans away', fr: 'Décembre : tout s’inverse' }),
      text: t({
        en: 'Half a year later, we are on the other side of the Sun. The axis has **not** moved: it still points to the North Star. It only looks flipped because we moved to the other side to keep the Sun on the left.\n\nNow the north leans **away** from the Sun. The north has winter, and the south has summer. In Cape Town, people go to the beach at Christmas!',
        fr: 'Six mois plus tard, nous sommes de l’autre côté du Soleil. L’axe n’a **pas** bougé : il pointe toujours vers l’Étoile polaire. Il paraît retourné, car nous avons changé de côté pour garder le Soleil à gauche.\n\nLe nord penche **à l’opposé** du Soleil. C’est l’hiver au nord et l’été au sud. Au Cap, on va à la plage à Noël !',
      }),
      time: '2027-12-22T02:00:00Z',
      rate: 2 * HOUR,
      playing: true,
      stopAt: '2027-12-23T02:00:00Z',
      transitionMs: 0,
    },
    {
      title: t({ en: 'The same midday, north and south', fr: 'Le même midi, au nord et au sud' }),
      text: t({
        en: 'Around midday on 22 December in two cities. In **Paris**, the Sun is low in the south. In **Cape Town**, it is high in the **north**, almost overhead.\n\nWhen the Sun is high, its light falls straight down and heats the ground well. When it is low, the same light is spread over a larger area.',
        fr: 'Vers midi, le 22 décembre, dans deux villes. À **Paris**, le Soleil est bas, au sud. Au **Cap**, il est haut, au **nord**, presque au-dessus de nos têtes.\n\nQuand le Soleil est haut, sa lumière tombe tout droit et chauffe bien le sol. Quand il est bas, la même lumière s’étale sur une plus grande surface.',
      }),
      time: '2027-12-22T11:10:00Z',
      playing: false,
      layout: 'columns',
      panes: [
        { id: 'north', title: t({ en: 'Paris, looking south', fr: 'Paris, vers le sud' }), view: lookFrom(PARIS, 180, 45, 100) },
        { id: 'south', title: t({ en: 'Cape Town, looking north', fr: 'Le Cap, vers le nord' }), view: lookFrom(CAPE_TOWN, 0, 45, 100) },
      ],
      layers: { earthAxis: false, bodyLabels: true },
      transitionMs: 0,
    },
    {
      title: t({ en: 'Nearest in January', fr: 'Au plus près en janvier' }),
      text: t({
        en: 'And the distance to the Sun? The path of the Earth is not a perfect circle. On **3 January** 2027, we are nearest to the Sun: 147 million kilometres. On 5 July, we are farthest away: 152 million.\n\nNearest in the middle of the northern winter! So it is **not** the distance that makes our summer.',
        fr: 'Et la distance au Soleil ? Le chemin de la Terre n’est pas un cercle parfait. Le **3 janvier** 2027, nous sommes au plus près du Soleil : 147 millions de kilomètres. Le 5 juillet, nous sommes au plus loin : 152 millions.\n\nAu plus près, en plein hiver de l’hémisphère Nord ! Ce n’est donc **pas** la distance qui fait notre été.',
      }),
      time: '2027-01-03T02:00:00Z',
      rate: 11 * DAY,
      playing: true,
      stopAt: '2027-07-05T05:00:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: around('sun', 480_000_000, 0, 60, { frame: 'inertial' }) }],
      layers: { orbits: true, orbitMarks: true, bodyLabels: true },
      transitionMs: 0,
    },
    {
      title: t({ en: 'Does the distance change anything?', fr: 'La distance compte-t-elle ?' }),
      text: t({
        en: 'A little. In January, the Earth as a whole gets **7% more** sunlight than in July. But look what the tilt does: a June day brings Paris **five times** as much sunlight as a December day. The tilt wins easily.\n\nThe distance does change the calendar. Far from the Sun, the Earth travels more slowly, so the northern summer lasts almost **five days longer** than the northern winter.',
        fr: 'Un peu. En janvier, la Terre entière reçoit **7 % de lumière en plus** qu’en juillet. Mais à Paris, une journée de juin apporte **cinq fois** plus de lumière qu’une journée de décembre. L’inclinaison gagne !\n\nLa distance change aussi le calendrier : loin du Soleil, la Terre avance plus lentement, et l’été de l’hémisphère Nord dure presque **cinq jours de plus** que l’hiver.',
      }),
      rate: 11 * DAY,
      playing: true,
      stopAt: '2028-01-05T12:00:00Z',
    },
    {
      title: t({ en: 'The answer', fr: 'La réponse' }),
      text: t({
        en: 'Around 20 March and 23 September, the axis leans neither towards the Sun nor away from it. Then day and night are about equally long **everywhere on Earth**.\n\n**In one sentence:** we have seasons because the Earth is tilted, not because it comes closer to the Sun.',
        fr: 'Vers le 20 mars et le 23 septembre, l’axe ne penche ni vers le Soleil ni à l’opposé. Le jour et la nuit durent alors à peu près autant **partout sur la Terre**.\n\n**En une phrase :** nous avons des saisons parce que la Terre est penchée, et non parce qu’elle se rapproche du Soleil.',
      }),
      time: '2027-03-20T12:00:00Z',
      rate: 2 * HOUR,
      playing: true,
      stopAt: '2027-03-21T12:00:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: around('earth', 24_000, 90, 0) }],
      layers: { earthAxis: true, bodyLabels: false, orbits: false, orbitMarks: false },
      transitionMs: 0,
    },
  ],
};
