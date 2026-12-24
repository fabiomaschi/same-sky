# Credits

The code of this project is under the MIT licence. The data and images below are not: each keeps the licence of its
source. All of them may be copied, changed and shared, also commercially, as long as the credit stays with them.

Nobody listed here endorses this project. If you add a file to `public/`, add it here too (a test checks this).

## Stars and constellations

| File | Made from |
|---|---|
| `public/data/stars.json` | `stars.8.json`, `starnames.json` |
| `public/data/constellations.json` | `constellations.json`, `constellations.lines.json` |

- **Source:** [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn, commit `7e720a3`; for the distances,
  see below
- **Licence:** BSD-3-Clause, full text at the end of this file
- **Data behind it:** star positions, magnitudes and colours come from the
  [Extended Hipparcos Compilation](https://cdsarc.cds.unistra.fr/viz-bin/cat/V/137D) (Anderson and Francis, 2012)
- **Changes:** kept stars to magnitude 6.5 and about 150 of the proper names; turned longitudes into right ascensions;
  turned the corners of the constellation figures into references to catalogue stars; joined the two halves of Serpens;
  repaired a few star designations; reworded some English names; added French names. Rebuild with
  `node scripts/data/build-sky.mjs`.

### Star distances

- **Source:** parallaxes from [Wikidata](https://www.wikidata.org/), which quotes the original measurements
- **Licence:** [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
- **Who measured them:** the European Space Agency's Hipparcos mission, mostly in the new reduction by
  [van Leeuwen, 2007](https://doi.org/10.1051/0004-6361:20078357), and its Gaia mission (Gaia Collaboration, DR2 and
  EDR3); for a few stars the General Catalogue of Trigonometric Stellar Parallaxes
- **Corrections for single stars:** Alpha Centauri from [Akeson et al., 2021](https://doi.org/10.3847/1538-3881/abfaff),
  Betelgeuse from [Joyce et al., 2020](https://doi.org/10.3847/1538-4357/abb8db), Mintaka, Alnitak, Alnilam and Hatysa
  from [Oplištilová et al., 2023](https://doi.org/10.1051/0004-6361/202245272), the Pleiades from
  [Melis et al., 2014](https://doi.org/10.1126/science.1256101)
- **Changes:** turned into light-years, with a mark for each star that says how far to trust it. About 40 stars have no
  useful measurement: they get the typical distance of similar stars and are marked as unknown. The rules are in
  `scripts/data/distances.mjs`.

ESA's own catalogues of the two missions are CC BY-NC, which would not allow every use of this project. They were not
copied: the numbers come from Wikidata, whose editors publish them under CC0.

We chose this over the larger [HYG database](https://codeberg.org/astronexus/hyg) because HYG is CC BY-SA: whoever
changes the star file would have to share it under the same licence. HYG was used only to double-check positions.

## Tides

- `public/data/tides.json`: the rise and fall of the sea at Boston on each day of 2025
- **Source:** station 8443970 of the [NOAA Center for Operational Oceanographic Products and
  Services](https://tidesandcurrents.noaa.gov/stationhome.html?id=8443970), verified high and low water
- **Licence:** public domain, as a work of the United States government
- **Changes:** averaged to one value a day, the mean of the high waters minus the mean of the low waters. Rebuild with
  `node scripts/data/build-tides.mjs`.

## Textures from NASA

NASA images are generally
[not subject to copyright in the United States](https://www.nasa.gov/nasa-brand-center/images-and-media/); NASA asks
to be acknowledged as the source.

| File | Source | Credit | Changes |
|---|---|---|---|
| `public/textures/earth-day.jpg` | [Blue Marble: Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/), July 2004, with topography and bathymetry | NASA Earth Observatory, Reto Stöckli | resized |
| `public/textures/earth-night.jpg` | [Black Marble 2016, greyscale](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) | NASA Earth Observatory | resized, brightened, coloured in a warm tone |
| `public/textures/moon.jpg` | [CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/), 2025 colour map | NASA's Scientific Visualization Studio, Ernie Wright; data from the Lunar Reconnaissance Orbiter Camera | resized |
| `public/textures/milky-way.jpg` | [Deep Star Maps 2020](https://science.nasa.gov/svs/deep-star-maps-2020/), version without bright stars | NASA/Goddard Space Flight Center Scientific Visualization Studio, Ernie Wright; Gaia DR2: ESA/Gaia/DPAC | resized, faint stars smoothed into a glow, brightness compressed for screens |

## Textures from Solar System Scope

- **Source:** [Solar Textures](https://www.solarsystemscope.com/textures/) by Solar System Scope (INOVE), based on NASA
  elevation and imagery data
- **Licence:** [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)

| File | Changes |
|---|---|
| `public/textures/earth-clouds.jpg` | resized, greyscale |
| `public/textures/sun.jpg` | resized, much less contrast, new colours |
| `public/textures/mercury.jpg` | resized |
| `public/textures/venus.jpg` | the "atmosphere" map, resized, less saturated |
| `public/textures/mars.jpg` | resized, less saturated, less red |
| `public/textures/jupiter.jpg` | resized |
| `public/textures/saturn.jpg` | resized |
| `public/textures/saturn-ring.png` | cropped and resampled to a strip from 74,500 to 140,500 km |
| `public/textures/uranus.jpg` | re-encoded |
| `public/textures/neptune.jpg` | recoloured from deep blue to the pale blue measured by [Irwin et al., 2024](https://doi.org/10.1093/mnras/stad3761) |

All textures are rebuilt from the originals by `scripts/data/build_textures.py`, which documents every step.

## Made for this project

- `public/favicon.svg`, MIT like the code
- Places and landing sites in `src/data/`: coordinates and time zones are plain facts, collected by hand. Cities were
  checked against [GeoNames](https://www.geonames.org/).

## Licence text: d3-celestial

```
Copyright (c) 2015, Olaf Frohn
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that
the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the
following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the
following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or
promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED
WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A
PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY
DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR
OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH
DAMAGE.
```
