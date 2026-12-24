import type { Tour } from '../../core/types';
import { PARIS, around, lookFrom } from './views';

export const whereAreWe: Tour = {
  id: 'where-are-we',
  title: 'Where are we?',
  summary: 'From a city street to the whole Milky Way in seven jumps.',
  minutes: 3,
  steps: [
    {
      title: 'Here, on the ground',
      text: 'It is a clear winter evening in **Paris**. The ground looks flat, and the sky looks like a big dark dome over our heads.\n\nLet us climb out of it. Each time you press **Next**, we fly much, much farther away.',
      time: '2027-01-08T20:45:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: lookFrom(PARIS, 160, 25) }],
      layers: { bodyLabels: true, orbits: false },
    },
    {
      title: 'The Earth is a ball',
      text: 'Our home is a ball of rock about **12,700 km** wide. Flying once around it in an airliner takes about two days.\n\nThe Sun lights one half: day over there, night over here. **Try it:** drag to spin around the Earth.',
      time: '2027-01-08T12:00:00Z',
      panes: [{ id: 'main', view: around('earth', 32_000, 50, 20) }],
      layers: { starNames: false, constellationLines: false },
      transitionMs: 4000,
    },
    {
      title: 'The Moon is far away',
      text: 'The Moon is about **384,000 km** away. That is 30 Earths in a row! Even light, the fastest thing there is, needs more than one second to get there.\n\nThis picture is true to scale. No human has ever travelled farther from home than a trip around the Moon.',
      time: '2027-01-15T12:00:00Z',
      panes: [{ id: 'main', view: around('earth', 1_050_000, 0, 60) }],
      layers: { orbits: true },
      transitionMs: 4000,
      quiz: {
        question: 'If the Earth were a basketball, how far away would the Moon be?',
        options: [
          { text: 'About one hand away', correct: false, feedback: 'Many book pictures look like that, because the page is too small. The real gap is 30 Earths wide.' },
          { text: 'About one big step away', correct: false, feedback: 'Farther! Imagine 30 basketballs in a row.' },
          { text: 'At the other end of a classroom', correct: true, feedback: 'Yes, a bit more than 7 metres away. And the Moon would be a tennis ball.' },
        ],
      },
    },
    {
      title: 'The Sun, our star',
      text: 'The Sun is about **150 million km** away. Its light takes a little more than eight minutes to reach us, so you always see the Sun as it was eight minutes ago.\n\nThe planets are drawn far too big here. At true size, you could not find them.',
      panes: [{ id: 'main', view: around('sun', 520_000_000, 60, 35, { frame: 'inertial' }) }],
      bodyScale: 800,
      transitionMs: 4000,
    },
    {
      title: 'The whole solar system',
      text: 'Eight planets travel around the Sun. **Neptune**, the last one, is 30 times farther from the Sun than we are. Sunlight needs about four hours to get there.\n\nOur whole Earth is now lost close to the Sun, in the middle of the picture. (The planets are drawn much too big, or you could not see them.)',
      panes: [{ id: 'main', view: around('sun', 13_000_000_000, 60, 40, { frame: 'inertial' }) }],
      bodyScale: 2000,
      transitionMs: 4000,
    },
    {
      title: 'The Milky Way',
      text: 'The Sun is one star among more than **100 billion** in a giant disc called the Milky Way. Light needs about 100,000 years to cross it.\n\nWe live about halfway out from the centre. Almost every star you can see without a telescope is close to the little marker.',
      panes: [{ id: 'main', view: { kind: 'galaxy', distanceLy: 130_000, azimuthDeg: 30, elevationDeg: 45, fovDeg: 45 } }],
      transitionMs: 2500,
    },
    {
      title: 'And back home',
      text: 'Back to the same street. The pale band called the Milky Way is that giant disc, **seen from the inside**.\n\nNow you know where we are. Pick another tour, or leave this one and fly wherever you like.',
      time: '2027-01-08T20:45:00Z',
      panes: [{ id: 'main', view: lookFrom(PARIS, 160, 35, 90) }],
      layers: { orbits: false, starNames: true, constellationLines: true },
      bodyScale: 1,
      transitionMs: 2500,
      quiz: {
        question: 'Which one is the biggest?',
        options: [
          { text: 'The solar system', correct: false, feedback: 'Big, but light crosses it in hours. The Milky Way takes light 100,000 years.' },
          { text: 'The Milky Way', correct: true, feedback: 'Yes! Our solar system is one tiny speck inside it.' },
          { text: 'The Sun', correct: false, feedback: 'The Sun is a giant next to the Earth, and still only one star of the Milky Way.' },
        ],
      },
    },
  ],
};
