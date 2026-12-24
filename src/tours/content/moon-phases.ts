import type { Tour } from '../../core/types';
import { CAPE_TOWN, DAY, LIBREVILLE, PARIS, around, farSide, lookFrom, moonAllMonth, nearSide, trackFrom } from './views';

/** The Moon drawn bigger, so that its lit half can be seen from far above its orbit. */
const MOON_SCALE = 10;
const fromAbove = around('earth', 1_200_000, 90, 75);
/** Side by side: the Moon goes all the way round, so an inset would cover it in one phase or another. */
const orbitAndFace = [
  { id: 'main', title: 'From above', view: fromAbove },
  moonAllMonth(),
];

export const moonPhases: Tour = {
  id: 'moon-phases',
  title: 'Why does the Moon change shape?',
  summary: 'Fly around the Moon and above its orbit to find out what really makes the crescents.',
  minutes: 9,
  steps: [
    {
      title: 'A Moon with a missing piece',
      text: 'This is the Moon over **Paris** one evening in January 2027. Only a thin slice is bright. Eleven days later, it will be a full, round disc.\n\nThe Moon makes no light of its own. It is a ball of grey rock, lit by the Sun. So where did the rest go?',
      time: '2027-01-11T17:30:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: trackFrom(PARIS, 'moon', 1.4) }],
      layers: { orbits: false, bodyLabels: false, starNames: false, constellationLines: false },
      quiz: {
        question: 'What do you think? Why is part of the Moon dark?',
        options: [
          { text: 'The shadow of the Earth falls on it', correct: false, feedback: 'Many people think so! But the Earth is somewhere else entirely. Let us fly there and check.' },
          { text: 'We are looking at the night side of the Moon', correct: true, feedback: 'Exactly. The Moon has day and night, like the Earth. Let us fly there and look.' },
          { text: 'Clouds are hiding it', correct: false, feedback: 'Clouds can hide the Moon, but they do not cut such a neat curve, night after night.' },
        ],
      },
    },
    {
      title: 'Half of it is always lit',
      text: 'We are close to the Moon now, looking from the side. The Sun lights **one half**. The other half has night.\n\nThis never stops. Half of the Moon is always in sunshine, just like half of the Earth. (Only during a lunar eclipse does the Earth get in the way.)',
      panes: [{ id: 'main', view: around('moon', 8_000, 90, 0) }],
      layers: { orbits: false },
      transitionMs: 3000,
    },
    {
      title: 'Walk around it',
      text: 'Now we fly around the Moon. Nothing happens to the Moon itself, but its bright part shrinks to a **crescent**. Only our place has changed!\n\n**Try it:** drag the Moon to turn it from a thin crescent into a full Moon and back.',
      panes: [{ id: 'main', view: around('moon', 8_000, 142, 0) }],
      transitionMs: 6000,
    },
    {
      title: 'One month, seen from above',
      text: 'Now we look down on the Earth, with the Moon travelling around it. The other picture shows the Moon as we see it **from the Earth**.\n\nOne round takes about a month. Wherever the Moon is, the side that faces the Sun is bright. (The Earth and the Moon are drawn 10 times too big.)',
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
      title: 'New Moon',
      text: 'Here the Moon is **between us and the Sun**. Its sunny half faces away from us, so we look at its night side.\n\nThat is a New Moon: it is up there, but we cannot see it.',
      time: '2027-01-07T20:25:00Z',
      playing: false,
      panes: orbitAndFace,
    },
    {
      title: 'First Quarter',
      text: 'One week later, the Moon has done **a quarter** of its trip. We now see it from the side: half bright, half dark.\n\nIt looks like half a Moon, but the name counts the trip, not the shape. In between, the crescent grew a little every night.',
      time: '2027-01-07T20:25:00Z',
      rate: 2 * DAY,
      playing: true,
      stopAt: '2027-01-15T20:35:00Z',
    },
    {
      title: 'Full Moon',
      text: 'After two weeks, the Moon is on the **far side of the Earth from the Sun**. Now we look straight at its sunny half: a Full Moon!\n\nIt rises when the Sun sets, and it shines all night long.',
      rate: 2 * DAY,
      playing: true,
      stopAt: '2027-01-22T12:17:00Z',
    },
    {
      title: 'Last Quarter',
      text: 'Three weeks: three quarters of the trip. Half of the Moon is bright again, but it is **the other half**.\n\nThis Moon rises in the middle of the night. You can often see it in the blue sky on your way to school!',
      rate: 2 * DAY,
      playing: true,
      stopAt: '2027-01-29T10:56:00Z',
    },
    {
      title: 'It is not the shadow of the Earth',
      text: 'Here are the shadows of the Earth and the Moon. (We colour them red-brown so you can see them.) They point **away from the Sun**, like yours on a sunny day. The half Moon is far off to the side, nowhere near the shadow of the Earth.\n\nSometimes the Moon does cross that shadow. That is a lunar eclipse. It is rare and lasts only a few hours.',
      playing: false,
      layers: { shadowCones: true },
      quiz: {
        question: 'So what makes the phases of the Moon?',
        options: [
          { text: 'How much of its sunny half we can see from here', correct: true, feedback: 'Yes! The sunny half is always there. We just see it from different sides.' },
          { text: 'How much of it the Earth covers with its shadow', correct: false, feedback: 'Look again: the shadow of the Earth points away from the Sun and misses the half Moon by far.' },
          { text: 'The Sun shines less on it on some days', correct: false, feedback: 'The Sun always lights one half of the Moon, just as brightly.' },
        ],
      },
    },
    {
      title: 'The face we never see',
      text: 'On the left is the side of the Moon that faces us. It is **always the same side**. On the right is the far side, which nobody had seen before a space probe flew there in 1959.\n\nWatch one month go by. Both sides get two weeks of day and two weeks of night, so there is no "dark side" of the Moon.',
      time: '2027-01-15T20:35:00Z',
      rate: 2.2 * DAY,
      playing: true,
      stopAt: '2027-02-14T07:59:00Z',
      layout: 'columns',
      panes: [
        { id: 'near', title: 'Near side', view: nearSide(0.9) },
        { id: 'far', title: 'Far side', view: farSide(0.9) },
      ],
      layers: { shadowCones: false, orbits: false, bodyLabels: false },
      bodyScale: 1,
      transitionMs: 0,
      quiz: {
        question: 'We always see the same side. Does that mean the Moon does not spin?',
        options: [
          { text: 'Right, it does not spin', correct: false, feedback: 'Try it: walk around a chair while always facing it. You turn around once yourself!' },
          { text: 'It spins exactly once per trip around us', correct: true, feedback: 'Yes. One spin for each trip around the Earth: that keeps the same face towards us.' },
          { text: 'It spins once a day, like the Earth', correct: false, feedback: 'Then we would see all of its sides every day.' },
        ],
      },
    },
    {
      title: 'Same Moon, three places',
      text: 'The same evening in three cities. In **Paris**, the bright edge is on the right. In **Libreville**, near the equator, the Moon lies like a boat. In **Cape Town**, the bright edge is on the left.\n\nThe Moon is the same. The people are standing at different angles on the round Earth!',
      time: '2027-12-04T18:20:00Z',
      playing: false,
      layout: 'columns',
      panes: [
        { id: 'north', title: 'Paris (north)', view: trackFrom(PARIS, 'moon', 1.1) },
        { id: 'equator', title: 'Libreville (equator)', view: trackFrom(LIBREVILLE, 'moon', 1.1) },
        { id: 'south', title: 'Cape Town (south)', view: trackFrom(CAPE_TOWN, 'moon', 1.1) },
      ],
      transitionMs: 0,
      quiz: {
        question: 'There is a Full Moon over Paris tonight. What about Cape Town?',
        options: [
          { text: 'Also a Full Moon', correct: true, feedback: 'Yes. The phase is the same for everyone on Earth. Only the tilt of the picture changes.' },
          { text: 'A New Moon, the opposite', correct: false, feedback: 'Seasons are opposite in the south, but phases are not. We all look at the same side of the same Moon.' },
          { text: 'A half Moon', correct: false, feedback: 'The phase depends on where the Moon is on its trip, and that is the same for all of us.' },
        ],
      },
    },
    {
      title: 'Go and look!',
      text: 'The Full Moon rises in the east over Paris, just after sunset. You now know why: the Sun has gone down **behind you**, and it shines straight on the side you see.\n\n**In one sentence:** the Sun always lights half of the Moon, and the phase is how much of that half we can see.',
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
