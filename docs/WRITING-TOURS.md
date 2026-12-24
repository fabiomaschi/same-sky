# Writing your own tour

A tour is a list of **steps**. Each step says a few sentences and tells the simulation what to
show: where the camera is, what time it is, which lines and names are visible. You do not need to
draw anything. If you can edit a text file, you can write a tour.

## 1. Start the app

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev
```

Open the address it prints. The page reloads by itself each time you save a file.

## 2. Create a file

Make `src/tours/content/venus.ts`:

```ts
import type { Tour } from '../../core/types';
import { PARIS, around, lookFrom } from './views';

export const venus: Tour = {
  id: 'venus',
  title: 'Meet the evening star',
  summary: 'The brightest "star" in the evening is not a star.',
  minutes: 2,
  steps: [
    {
      title: 'What is that bright dot?',
      text: 'After sunset, one dot shines brighter than all the stars. It is **Venus**, a planet!',
      time: '2028-03-01T18:30:00Z',
      layout: 'single',
      panes: [{ id: 'main', view: lookFrom(PARIS, 250, 25, 60) }],
    },
    {
      title: 'A world next door',
      text: 'Venus is about as big as the Earth. It shines because its white clouds reflect sunlight. **Try it:** drag to look at it from all sides.',
      panes: [{ id: 'main', view: around('venus', 20_000, 60, 10) }],
    },
  ],
};
```

Then add it to the list in `src/tours/index.ts`:

```ts
import { venus } from './content/venus';

export const TOURS: Tour[] = [whereAreWe, /* … */ tides, venus];
```

It now appears in the Tours menu. To jump straight to a step while you work on it, open the
browser console and type `app.player.start('venus', 1)` (the first step is number 0).

## 3. What a step can say

Only `title` and `text` are required. **Everything else keeps the value of the step before** (except
`highlight`), so write down only what changes. The first step must set `time` and `panes`.

| Field | Meaning |
|---|---|
| `title`, `text` | `**bold**` works in the text; an empty line (`\n\n`) starts a new paragraph |
| `time` | The moment to show, in UTC: `'2027-08-02T10:05:00Z'` |
| `playing`, `rate` | `playing: true` runs the clock; `rate` is simulated seconds per real second (`2 * DAY` = two days per second, negative = backwards) |
| `stopAt` | The clock pauses here. Every running step needs one |
| `layout`, `panes` | `'single'` (1 view), `'inset'` (2, the second one small in the bottom right corner, where it covers part of the first), `'columns'` (2 or 3 side by side) |
| `layers` | Switch things on and off, e.g. `{ shadowCones: true, starNames: false }`. All names are in `Layers` in `src/core/types.ts` |
| `bodyScale` | Draws planets and moons bigger, so they can be found in space. Say so in the text! `1` is true size |
| `highlight` | Points at one constellation by drawing it brighter: `'Ori'` is Orion, `'UMa'` the Great Bear. The short names are in `public/data/constellations.json`. It lasts for this step only |
| `transitionMs` | How long the camera flies. `0` jumps, which is better for very different views |

Shorthands for views, from `src/tours/content/views.ts`:

| Shorthand | You are… |
|---|---|
| `lookFrom(PARIS, 180, 30, 70)` | standing in Paris, looking south (0 = north, 90 = east, 180 = south, 270 = west), 30° above the horizon, seeing 70° of sky |
| `trackFrom(PARIS, 'moon', 1.5)` | following the Moon with a telescope that sees 1.5° |
| `around('earth', 40_000, 90, 20)` | in space, 40,000 km from the centre of the Earth. 0 = on the sunny side, 90 = from the side, 180 = on the night side; then the angle above |
| `starsAround(PARIS, { arrangement: 'space', distanceLy: 1500, azimuthDeg: 60 })` | outside the stars, looking back. The endless horizon plane of Paris cuts them in two. `arrangement: 'dome'` puts them all on one ball, `'space'` at their real distances; `colorBy: 'now'` or `'ever'` chooses the colours |

For another city, write `{ placeName: 'Lima', latDeg: -12.05, lonDeg: -77.04 }` instead of `PARIS`
(south and west are negative).

A pane can have a `title`. For a view from the ground or of the stars, it must contain the name of the place
(`'Paris, looking south'`). To hide or show something in one pane only, give that pane its own `layers`.

**Finding a good view.** Move around in the app until the picture is right, then type
`app.store.get()` in the browser console. It shows the exact time and view, ready to copy.

## 4. What makes a good step

- One idea per step, in two to five short sentences. If it needs more, make two steps.
- Let the picture prove the sentence. If the reader cannot see it, change one of the two.
- Name the mistake that many people make, and show why it is one: "It is **not** the shadow of the Earth."
- Invite people to touch: "**Try it:** drag…". They can move the camera and the clock during a step,
  and the next step tidies up.

## 5. A second language (welcome, but optional)

The app speaks English and French. A tour in one language is fine: write the English as plain text, as above,
and someone else can translate it later. If you do know both, wrap each text in `t()`:

```ts
import { t } from '../../core/i18n';

title: t({ en: 'A world next door', fr: 'Un monde voisin' }),
```

Settle the first language before you translate, and translate the idea, not the words. To see the result, add
`?lang=fr` to the address, before any `#`. French needs more room, so look at it on a narrow window too.

While a tour has no French, add its `id` to `ENGLISH_ONLY` in `tests/tours/french.test.ts`. That test also
checks the French quotes, apostrophes and no-break spaces (type them as `\u00a0`, or copy one).

## 6. Check it

```sh
npm test
```

This checks each tour in the list: dates, layouts, text lengths. It cannot know whether
your *facts* are right. The tours that come with the app also prove their claims in
`tests/tours/facts.test.ts` ("the Moon is above the horizon", "it is dark in Cape Town"). Please add
a test for each claim that depends on a date or a place. Copy one that looks similar, or ask for help in
your pull request.

One trap: times are in **UTC**, not in local time.
