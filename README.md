# Same Sky

An interactive 3D simulation of the Earth, the Moon, the Sun, the planets and the stars, in your browser.
Stand in any city, on the Moon or out in space, move time forwards and backwards, and see why the sky looks the way
it does.

**[Open Same Sky](https://fabiomaschi.github.io/same-sky/)**: nothing to install, no account.

![Orion at the same moment over Paris, Libreville and Cape Town: upright, on its side, upside down](docs/images/same-stars.jpg)

It began with a question at a family table at Christmas: **do we see the same stars all year long, or do they change
from month to month?** And is it the same in the north, at the equator and in the south? The app lets you find out for
yourself, and then explains it. It speaks English and French.

| Gold: the stars above the horizon of Paris. Blue: those hidden by the Earth | The same horizon, continued through the whole Milky Way |
|---|---|
| ![A ball of stars around the Earth, cut in two halves by a flat disc](docs/images/stars-horizon.jpg) | ![The Milky Way from outside, one side gold and the other blue](docs/images/stars-galaxy.jpg) |

| The Moon's shadow near Iceland, 12 August 2026 | The same eclipse, 44 minutes later in Burgos, Spain |
|---|---|
| ![The Earth from space with a small dark spot next to Greenland](docs/images/eclipse-space.jpg) | ![The black disc of the Moon in front of the Sun, above an orange horizon](docs/images/eclipse-ground.jpg) |

![A guided tour: the last quarter Moon, from above and as seen from the Earth](docs/images/moon-phases.jpg)

## What you can do

- **Choose where you stand:** 191 places on Earth, landing sites on the Moon, any planet, free flight, or the Milky Way
  from outside.
- **Control time:** from real time to a month per second, forwards or backwards, between the years 1600 and 2400.
- **See eclipses happen:** shadows are computed from the real geometry, both from space and from the ground.
- **Compare places** side by side, at the same moment.
- **Find** any constellation, planet or named star. The app turns towards it, or tells you when it rises, or that it
  never does where you are.
- **See the stars from outside:** which ones a place on Earth can see now, during one night, or ever, on a globe
  or at their real distances. Put a night in June next to one in December and compare.
- **Click a star** to learn how far away it is and when its light set out.
- **Read the real numbers:** distance and speed of the Earth and the Moon, what makes today's tide strong or weak, and
  how much sunlight a place gets over the year.
- **Take a guided tour:** why the Moon changes shape, how eclipses work, who sees which stars, how far away they are,
  why there are seasons, why the sea goes up and down, and where we are in the Milky Way.
- **Share a link** to exactly what you are looking at.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev
```

`npm run build` writes a static site to `dist/`, which any web server can host. The app loads nothing from third
parties and collects nothing about its visitors.

## Can I trust what I see?

Positions come from [Astronomy Engine](https://github.com/cosinekitty/astronomy), and the tests compare them with
published values from NASA, JPL Horizons and the US Naval Observatory. Some things are simplified on purpose:

- Very fast time moves in whole days when you stand on the ground, because a flashing sky can trigger seizures.
- Planets are shown at their true size unless you enlarge them with the size slider. Distances are always true.
- Star distances are measured values collected by Wikidata. About 3 in 100 are only roughly known or unknown, and the star's card
  says so.
- The tide numbers describe the pull of the Moon and the Sun. The real tide also depends on the shape of the coast: use
  a local tide table before you go to the beach.
- Stars do not drift over the centuries, and air does not bend light at the horizon, so sunrise is a few minutes off
  from almanacs.
- Clouds, twilight colours and the landscape are illustrations.
- The view of the Milky Way from outside is a model. Nobody has ever photographed it from there.

**Never look at the real Sun without certified eclipse glasses, and never through binoculars, a telescope or a camera,
not even with the glasses on.**

## Build on it

The easiest way to contribute is to [write a guided tour](docs/WRITING-TOURS.md): it is mostly text. To add something to
the scene or the interface, start with the [architecture](docs/ARCHITECTURE.md) and
[contributing guide](CONTRIBUTING.md).

## Licence

The code is [MIT](LICENSE). Star data and images have their own licences and authors, listed in
[CREDITS.md](CREDITS.md); please keep those credits when you reuse them.
