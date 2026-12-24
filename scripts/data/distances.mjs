/**
 * Star distances for build-sky.mjs, from the parallaxes in Wikidata (CC0), which quotes the original papers.
 *
 * The parallax is the tiny yearly swing of a star against the far background as the Earth goes around the Sun.
 * Distance is one divided by it, so for far stars, where the swing is hardly larger than the measuring error,
 * the distance is only a rough one. `quality` says so instead of hiding it.
 *
 * Wikidata is edited all the time: a new download may differ a little from the published file.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const STARS_PER_QUERY = 600;

/** The works that Wikidata cites for the parallaxes used here. */
const HIPPARCOS = 'Q28315126'; // van Leeuwen 2007, "Validation of the new Hipparcos reduction"
const GAIA = ['Q98668919', 'Q51905050']; // Gaia EDR3 and Gaia DR2
/** The first Hipparcos catalogue (1997), and the ground-based General Catalogue of Trigonometric Stellar Parallaxes. */
const OLDER = ['Q66310660', 'Q63614970'];

/** Very few stars further than this are bright enough to be seen without a telescope. In light-years. */
const FAR = 5000;
const LIGHT_YEARS_PER_PARSEC = 3.261564;
/** Bright stars blind Gaia: its values for them can be wrong by a factor of ten, with a small stated error. */
const GAIA_BRIGHT_LIMIT = 4;
/** Limits for the error divided by the parallax. */
const PRECISE = 0.1;
const GOOD = 0.15;
/** Above this, one divided by the parallax is more luck than measurement, and tends to come out far too large. */
const USELESS = 0.4;
/** All of Gaia's parallaxes can be off together by a few hundredths of a milliarcsecond, besides their stated errors. */
const GAIA_COMMON_ERROR = 0.04;

/**
 * Stars for which the two satellites are not the best or not the only word. Parallax and its error in milliarcseconds.
 */
const FROM_PAPERS = [
  // Akeson et al. 2021, doi:10.3847/1538-3881/abfaff. A and B orbit each other, so they share one distance.
  { hips: [71683, 71681], parallax: 750.81, error: 0.38 },
  // Joyce et al. 2020, doi:10.3847/1538-4357/abb8db. Betelgeuse is so large and restless that its parallax is blurred.
  { hips: [27989], parallax: 5.95, error: 0.85, rough: true },
  // Oplistilova et al. 2023, doi:10.1051/0004-6361/202245272, table 3: Orion's bright stars, from the Gaia parallax of
  // their faint companions (Mintaka, Alnitak, Hatysa) ...
  { hips: [25930], parallax: 2.6244, error: 0.0538 },
  { hips: [26727], parallax: 2.5876, error: 0.0387 },
  { hips: [26241], parallax: 2.7869, error: 0.0476 },
  // ... and for Alnilam, which has none, from its distance modulus of 7.79 (361 parsecs), an estimate from its spectrum.
  { hips: [26311], parallax: 1000 / 10 ** ((7.79 + 5) / 5), error: 0, rough: true },
  // Deneb: the Hipparcos value, but only as a rough one, because other methods put it almost twice as far away:
  // 802 ± 66 parsecs in Schiller & Przybilla 2008, doi:10.1051/0004-6361:20078590.
  { hips: [102098], parallax: 2.31, error: 0.32, rough: true },
  // Melis et al. 2014, doi:10.1126/science.1256101: 136.2 ± 1.2 parsecs for the Pleiades. Hipparcos is known to be off.
  {
    hips: [17489, 17499, 17531, 17573, 17579, 17588, 17608, 17702, 17847, 17851],
    parallax: 1000 / 136.2, error: (1000 / 136.2) * (1.2 / 136.2),
  },
];

/** Rows of [hip, parallax, error, source]. */
async function download(hips) {
  const rows = [];
  for (let i = 0; i < hips.length; i += STARS_PER_QUERY) {
    const query = `SELECT ?hip ?parallax ?upper ?source WHERE {
      VALUES ?hip { ${hips.slice(i, i + STARS_PER_QUERY).map((hip) => `"HIP ${hip}"`).join(' ')} }
      VALUES ?source { ${[HIPPARCOS, ...GAIA, ...OLDER].map((id) => `wd:${id}`).join(' ')} }
      ?star wdt:P528 ?hip ; p:P2214 ?statement .
      ?statement psv:P2214 ?value ; prov:wasDerivedFrom/pr:P248 ?source .
      ?value wikibase:quantityAmount ?parallax ; wikibase:quantityUpperBound ?upper .
    }`;
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'star-distance-build-script/1.0' },
      body: new URLSearchParams({ query }),
    });
    if (!response.ok) throw new Error(`${ENDPOINT}: HTTP ${response.status}`);
    const { results } = await response.json();
    for (const { hip, parallax, upper, source } of results.bindings) {
      const value = Number(parallax.value);
      rows.push([Number(hip.value.slice('HIP '.length)), value, Number(upper.value) - value, source.value.split('/').pop()]);
    }
  }
  return rows;
}

const byPrecision = (a, b) => a.relativeError - b.relativeError;

/**
 * Hipparcos where it is precise, otherwise the more precise of Hipparcos and Gaia. If neither is of use, any other
 * value, which then counts as rough: the older catalogues, and Gaia for the bright stars.
 */
function bestMeasurement(star, rows) {
  const measurements = rows.map(([, parallax, statedError, source]) => {
    const error = GAIA.includes(source) ? Math.hypot(statedError, GAIA_COMMON_ERROR) : statedError;
    return { source, parallax, error, relativeError: parallax > 0 ? error / parallax : Infinity };
  });
  const trusted = measurements
    .filter(({ source }) => source === HIPPARCOS || (GAIA.includes(source) && star.mag >= GAIA_BRIGHT_LIMIT))
    .sort(byPrecision);
  const best = trusted.find((m) => m.source === HIPPARCOS && m.relativeError < PRECISE) ?? trusted[0];
  if (best?.relativeError <= USELESS) return best;
  const [other] = measurements.filter((m) => m.relativeError <= USELESS).sort(byPrecision);
  return other && { ...other, rough: true };
}

/** Even a useless parallax says that the star is not closer than this. In light-years. */
function closestPossible(rows) {
  const [best] = rows.filter(([, , , source]) => !OLDER.includes(source)).sort((a, b) => a[2] - b[2]);
  if (!best) return 0;
  const [, parallax, error] = best;
  return Math.min(FAR, (1000 / (Math.max(parallax, 0) + 2 * error)) * LIGHT_YEARS_PER_PARSEC);
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

const roundDistance = (ly) => Number(ly.toFixed(ly < 10 ? 2 : ly < 100 ? 1 : 0));

/** Adds `ly` and `quality` (0 good, 1 rough, 2 unknown) to every star ({ hip, mag, bv }). */
export async function addDistances(stars, cacheFile) {
  if (!existsSync(cacheFile)) {
    mkdirSync(dirname(cacheFile), { recursive: true });
    writeFileSync(cacheFile, JSON.stringify(await download(stars.map((star) => star.hip))));
  }
  const rowsByHip = Map.groupBy(JSON.parse(readFileSync(cacheFile, 'utf8')), ([hip]) => hip);
  const papers = new Map(FROM_PAPERS.flatMap(({ hips, ...value }) => hips.map((hip) => [hip, value])));

  const unmeasured = [];
  for (const star of stars) {
    const paper = papers.get(star.hip);
    const best = paper
      ? { ...paper, relativeError: paper.error / paper.parallax }
      : bestMeasurement(star, rowsByHip.get(star.hip) ?? []);
    if (!best) {
      unmeasured.push(star);
      continue;
    }
    star.ly = roundDistance((1000 / best.parallax) * LIGHT_YEARS_PER_PARSEC);
    star.quality = best.relativeError < GOOD && !best.rough ? 0 : 1;
  }

  // No usable measurement: the middle distance of the 50 stars closest in colour and brightness, among those that are
  // as far as this star must be. It puts the star at a believable depth in 3D and is marked as unknown, so that the app
  // never states it as a fact.
  const measured = stars.filter((star) => star.ly !== undefined);
  for (const star of unmeasured) {
    const closest = closestPossible(rowsByHip.get(star.hip) ?? []);
    const difference = (other) => Math.hypot(other.mag - star.mag, 2 * (other.bv - star.bv));
    const similar = measured
      .filter((other) => other.ly > closest)
      .sort((a, b) => difference(a) - difference(b))
      .slice(0, 50);
    star.ly = roundDistance(median(similar.map((other) => other.ly)));
    star.quality = 2;
  }
}
