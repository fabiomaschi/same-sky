import type { Tour } from '../../core/types';
import { CAPE_TOWN, HOUR, PARIS, around, lookFrom } from './views';

export const seasons: Tour = {
  id: 'seasons',
  title: 'Why are there seasons?',
  summary: 'Summer is not when we are closest to the Sun. So what makes it warm?',
  minutes: 5,
  steps: [
    {
      title: 'A low Sun in December',
      text: 'This is **Paris** on 22 December 2027, when the Sun is at its highest. That is not very high!\n\nThe day is short, too: only about eight hours of daylight.',
      time: '2027-12-22T11:49:00Z',
      layout: 'single',
      panes: [{ id: 'main', title: 'Paris, looking south', view: lookFrom(PARIS, 180, 35, 80) }],
      layers: { orbits: false, constellationLines: false, starNames: false },
    },
    {
      title: 'A high Sun in June',
      text: 'The same place on 21 June, again when the Sun is at its highest. Now it stands **more than three times higher**, and there are sixteen hours of daylight.\n\nHigh Sun and long days make summer. Low Sun and short days make winter. But why does the Sun change its height?',
      time: '2027-06-21T11:52:00Z',
      transitionMs: 0,
      quiz: {
        question: 'What do you think? Why is it warmer in summer?',
        options: [
          { text: 'The Earth is closer to the Sun in summer', correct: false, feedback: 'Surprise: the Earth is closest to the Sun in early January, in the middle of the northern winter!' },
          { text: 'The Earth is tilted', correct: true, feedback: 'Yes! Let us go and look at it from space.' },
          { text: 'The Sun shines more strongly in summer', correct: false, feedback: 'The Sun shines almost the same all year. It is about how its light reaches us.' },
        ],
      },
    },
    {
      title: 'June: the north leans towards the Sun',
      text: 'The Earth spins around a tilted axis: it leans by **23 degrees**. In June, the north leans **towards** the Sun, which is on the left.\n\nWatch one day go by. The North Pole stays in sunshine all the time, while the South Pole stays in the dark.',
      time: '2027-06-21T02:00:00Z',
      rate: 2 * HOUR,
      playing: true,
      stopAt: '2027-06-22T02:00:00Z',
      panes: [{ id: 'main', view: around('earth', 24_000, 90, 0) }],
      layers: { earthAxis: true, bodyLabels: false },
      transitionMs: 0,
    },
    {
      title: 'December: the north leans away',
      text: 'Half a year later, we are on the other side of the Sun. The axis has **not** moved: it still points to the North Star. It only looks flipped because we moved to the other side to keep the Sun on the left.\n\nNow the north leans **away** from the Sun. The north has winter, and the south has summer. In Cape Town, people go to the beach at Christmas!',
      time: '2027-12-22T02:00:00Z',
      rate: 2 * HOUR,
      playing: true,
      stopAt: '2027-12-23T02:00:00Z',
      transitionMs: 0,
    },
    {
      title: 'The same midday, north and south',
      text: 'Around midday on 22 December in two cities. In **Paris**, the Sun is low in the south. In **Cape Town**, it is high in the **north**, almost overhead.\n\nWhen the Sun is high, its light falls straight down and heats the ground well. When it is low, the same light is spread over a larger area.',
      time: '2027-12-22T11:10:00Z',
      playing: false,
      layout: 'columns',
      panes: [
        { id: 'north', title: 'Paris, looking south', view: lookFrom(PARIS, 180, 45, 100) },
        { id: 'south', title: 'Cape Town, looking north', view: lookFrom(CAPE_TOWN, 0, 45, 100) },
      ],
      layers: { earthAxis: false, bodyLabels: true },
      transitionMs: 0,
    },
    {
      title: 'The answer',
      text: 'Around 20 March and 23 September, the axis leans neither towards the Sun nor away from it. Then day and night are about equally long **everywhere on Earth**.\n\n**In one sentence:** we have seasons because the Earth is tilted, not because it comes closer to the Sun.',
      time: '2027-03-20T12:00:00Z',
      rate: 2 * HOUR,
      playing: true,
      stopAt: '2027-03-21T12:00:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: around('earth', 24_000, 90, 0) }],
      layers: { earthAxis: true, bodyLabels: false },
      transitionMs: 0,
      quiz: {
        question: 'It is summer in Paris. Which season is it in Cape Town?',
        options: [
          { text: 'Summer as well', correct: false, feedback: 'If distance made the seasons, it would be. But the tilt favours one half at a time.' },
          { text: 'Winter', correct: true, feedback: 'Yes. When the north leans towards the Sun, the south leans away from it.' },
        ],
      },
    },
  ],
};
