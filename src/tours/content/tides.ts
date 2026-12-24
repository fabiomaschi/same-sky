import { t } from '../../core/i18n';
import type { Tour } from '../../core/types';
import { DAY, HOUR, around } from './views';

/** High above the north, with the Sun on the left. */
const overTheNorth = around('earth', 45_000, 90, 60);
/** High enough to see the Moon going round. */
const wholeOrbit = around('earth', 1_200_000, 90, 60);
/** The Earth and the Moon drawn bigger, or they would be dots from up there. */
const BODY_SCALE = 10;

export const tides: Tour = {
  id: 'tides',
  title: t({ en: 'Why does the sea go up and down?', fr: 'D’où viennent les marées ?' }),
  summary: t({
    en: 'Two bulges of water, two pullers in the sky, and a question: does the tide follow the phase of the Moon?',
    fr: 'Deux renflements d’eau, deux astres qui tirent, et une question : la marée suit-elle la phase de la Lune ?',
  }),
  minutes: 9,
  steps: [
    {
      title: t({ en: 'Twice up, twice down', fr: 'Deux fois en haut, deux fois en bas' }),
      text: t({
        en: 'On many coasts, the sea rises and falls **twice a day**. This is the tide. Here is the Bay of Fundy in Canada: between low and high tide, the sea can climb 16 metres. That is as high as a five-storey house!\n\nWhat can lift so much water? The answer is up in the sky.',
        fr: 'Sur beaucoup de côtes, la mer monte et descend **deux fois par jour**. C’est la marée. Voici la baie de Fundy, au Canada : entre marée basse et marée haute, l’eau peut monter de 16 mètres. C’est la hauteur d’un immeuble de cinq étages !\n\nQu’est-ce qui peut soulever autant d’eau ? La réponse est là-haut, dans le ciel.',
      }),
      time: '2027-06-09T17:00:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: around('earth', 16_000, -65, 40, { frame: 'body' }) }],
      layers: { orbits: false, bodyLabels: false, constellationLines: false, starNames: false },
    },
    {
      title: t({ en: 'The Moon pulls', fr: 'La Lune tire' }),
      text: t({
        en: 'The Moon pulls on the whole Earth, but not equally. The sea on the near side is closer, so it is pulled more: a **bulge** of water. The far side is pulled less and stays behind a little: a second bulge.\n\nThe drawing makes the bulges 3 million times too high! In a deep ocean without land, the Moon would lift the water by only half a metre or so.',
        fr: 'La Lune attire toute la Terre, mais pas partout aussi fort. Du côté proche, la mer est tirée davantage : un **renflement** d’eau. Le côté opposé, moins tiré, reste un peu en arrière : un second renflement.\n\nLe dessin les montre 3 millions de fois trop hauts ! Dans un océan sans terres, la Lune ne soulèverait l’eau que d’un demi-mètre environ.',
      }),
      panes: [{ id: 'main', view: overTheNorth }],
      layers: { tides: true },
      transitionMs: 3500,
    },
    {
      title: t({ en: 'The Earth turns underneath', fr: 'La Terre tourne dessous' }),
      text: t({
        en: 'The bulges stay in line with the Moon, and the Earth **turns** below them. A beach passes through both bulges in one day: high tide, low tide, high tide, low tide.\n\nThe Moon moves on a little in the meantime. So from one high tide to the next it takes about 12 hours and 25 minutes, and tomorrow everything comes 50 minutes later.',
        fr: 'Les renflements restent alignés avec la Lune, et la Terre **tourne** dessous. En un jour, une plage passe par les deux : marée haute, marée basse, marée haute, marée basse.\n\nPendant ce temps, la Lune avance un peu. D’une marée haute à la suivante, il faut donc environ 12 heures et 25 minutes, et demain, tout viendra 50 minutes plus tard.',
      }),
      rate: 2 * HOUR,
      playing: true,
      stopAt: '2027-06-10T17:50:00Z',
    },
    {
      title: t({ en: 'The Sun pulls as well', fr: 'Le Soleil tire aussi' }),
      text: t({
        en: 'The Sun is a giant, but it is 400 times farther away than the Moon. For the tides, only the **difference** between the near and the far side of the Earth counts, and that shrinks quickly with distance.\n\nSo the Sun manages a bit less than **half** of what the Moon does. The arrows show it: they tell how strongly each one raises the sea.',
        fr: 'Le Soleil est un géant, mais il est 400 fois plus loin que la Lune. Pour les marées, seule compte la **différence** entre le côté proche et le côté lointain de la Terre, et elle diminue très vite avec la distance.\n\nLe Soleil fait donc un peu moins de la **moitié** du travail de la Lune. Les flèches le montrent : elles disent avec quelle force chacun soulève la mer.',
      }),
      playing: false,
    },
    {
      title: t({ en: 'New Moon and Full Moon: big tides', fr: 'Nouvelle et pleine lune : grandes marées' }),
      text: t({
        en: 'At New Moon, Moon and Sun pull **along the same line**. Their bulges add up: high tide is higher, low tide is lower. At Full Moon they stand on opposite sides, and the bulges add up as well.\n\nThis is called a **spring tide**. It has nothing to do with the season: it comes twice a month.',
        fr: 'À la nouvelle lune, la Lune et le Soleil tirent **sur la même ligne**. Leurs renflements s’ajoutent : la mer monte plus haut et descend plus bas. À la pleine lune, ils sont face à face, et les renflements s’ajoutent aussi.\n\nCe sont les marées de **vive-eau**. Elles reviennent deux fois par mois, en toute saison.',
      }),
      time: '2027-07-26T16:55:00Z',
      rate: 0.8 * DAY,
      playing: true,
      stopAt: '2027-08-02T10:06:00Z',
      panes: [{ id: 'main', view: wholeOrbit }],
      layers: { orbits: true, bodyLabels: true },
      bodyScale: BODY_SCALE,
      transitionMs: 3000,
    },
    {
      title: t({ en: 'Half Moon: small tides', fr: 'Demi-lune : petites marées' }),
      text: t({
        en: 'One week later, we see half a Moon. Now the Moon and the Sun pull **across each other**. The Sun fills the valleys between the bulges of the Moon, and the sea goes up and down much less.\n\nThis is a **neap tide**. So yes: the tide really follows the phase of the Moon. But that is not the whole story…',
        fr: 'Une semaine plus tard, nous voyons une demi-lune. La Lune et le Soleil tirent maintenant **à angle droit**. Le Soleil remplit les creux entre les renflements de la Lune, et la mer monte et descend bien moins.\n\nCe sont les marées de **morte-eau**. Alors oui : la marée suit vraiment la phase de la Lune. Mais l’histoire ne s’arrête pas là…',
      }),
      rate: 0.8 * DAY,
      playing: true,
      stopAt: '2027-08-09T04:55:00Z',
    },
    {
      title: t({ en: 'Near Moon, far Moon', fr: 'Lune proche, Lune lointaine' }),
      text: t({
        en: 'The path of the Moon is not a perfect circle. Once a month it comes close, sometimes to 356,000 km. Two weeks later it is far away, up to 407,000 km.\n\nThat sounds like little, but the tides are very sensitive to it: the nearest Moon raises the sea up to **half as much again** as the farthest one.',
        fr: 'Le chemin de la Lune n’est pas un cercle parfait. Une fois par mois, elle s’approche, parfois jusqu’à 356 000 km. Deux semaines plus tard, elle est loin, jusqu’à 407 000 km.\n\nCela paraît peu, mais les marées y sont très sensibles : au plus près, la Lune peut soulever la mer **une fois et demie aussi haut** qu’au plus loin.',
      }),
      time: '2027-08-02T06:00:00Z',
      rate: 1.4 * DAY,
      playing: true,
      stopAt: '2027-08-15T14:00:00Z',
      layers: { orbitMarks: true },
    },
    {
      title: t({ en: 'What the sea really does', fr: 'Ce que fait vraiment la mer' }),
      text: t({
        en: 'We checked with one year of measurements from the harbour of **Boston** in America. Near New and Full Moon, the sea rose by 3.12 metres on average, near the half Moons by only 2.44.\n\nBut with a near Moon it was 3.47 metres, and with a far Moon 2.45. So in Boston, the distance counts even **more** than the phase! On the Atlantic coast of Europe, it is the other way round.',
        fr: 'Vérifions avec un an de mesures dans le port de **Boston**, en Amérique. Vers la nouvelle et la pleine lune, la mer montait en moyenne de 3,12 mètres, et de 2,44 mètres seulement vers les demi-lunes.\n\nMais avec une Lune proche, c’était 3,47 mètres, et avec une Lune lointaine 2,45. À Boston, la distance compte donc encore **plus** que la phase ! Sur la côte atlantique de l’Europe, c’est l’inverse.',
      }),
      playing: false,
    },
    {
      title: t({ en: 'When everything comes together', fr: 'Quand tout tombe en même temps' }),
      text: t({
        en: 'On **2 August 2027**, the Moon is new, and on the very same day it is as near as it gets that month. Phase and distance work together: expect very big tides in the days after. The sea needs a day or so to follow.\n\nAnd because the three line up so exactly, there is a solar eclipse, too!',
        fr: 'Le **2 août 2027**, c’est la nouvelle lune, et le même jour, la Lune est au plus près de tout le mois. Phase et distance travaillent ensemble : attendez-vous à de très grandes marées les jours suivants. La mer met environ un jour à suivre.\n\nEt comme les trois astres s’alignent parfaitement, il y a aussi une éclipse de Soleil !',
      }),
      time: '2027-08-02T10:06:00Z',
    },
    {
      title: t({ en: 'The answer', fr: 'La réponse' }),
      text: t({
        en: 'The real sea is not one smooth bulge. Continents stand in the way, and water sloshes in bays like in a bathtub. So each coast has its own tides: huge ones in the Bay of Fundy, almost none in much of the Mediterranean.\n\n**In one sentence:** the Moon makes the tides, the Sun helps or hinders, and both the phase and the distance of the Moon decide how strong they are.',
        fr: 'La vraie mer n’est pas si lisse. Les continents barrent la route, et l’eau se balance dans les baies comme dans une baignoire. Chaque côte a donc ses marées : immenses à Fundy, très petites dans presque toute la Méditerranée.\n\n**En une phrase :** la Lune fait les marées, le Soleil l’aide ou la gêne, et leur force dépend à la fois de la phase et de la distance de la Lune.',
      }),
      time: '2027-08-02T10:06:00Z',
      rate: 2 * HOUR,
      playing: true,
      stopAt: '2027-08-03T11:00:00Z',
      panes: [{ id: 'main', view: around('earth', 45_000, 60, 35) }],
      layers: { orbits: false, orbitMarks: false, bodyLabels: false },
      bodyScale: 1,
      transitionMs: 3000,
    },
  ],
};
