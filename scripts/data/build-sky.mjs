/**
 * Rebuilds public/data/stars.json and public/data/constellations.json from d3-celestial
 * (https://github.com/ofrohn/d3-celestial, BSD-3-Clause) and Wikidata (CC0). See CREDITS.md.
 *
 *   node scripts/data/build-sky.mjs
 *
 * Downloads are kept in .cache/. d3-celestial is pinned to one commit; for Wikidata see distances.mjs.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addDistances } from './distances.mjs';

const COMMIT = '7e720a3de062059d4c5400a379146a601d9010e0';
const UPSTREAM = `https://raw.githubusercontent.com/ofrohn/d3-celestial/${COMMIT}/data/`;
const FAINTEST_MAGNITUDE = 6.5;
/** A corner of a stick figure further than this from any star means that the data is wrong. */
const MAX_SNAP_DEG = 0.1;

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const cacheDir = join(root, '.cache/d3-celestial');
const outDir = join(root, 'public/data');

/** Upstream names over 500 stars. These are the ones people ask about, or need to find their way. */
const FAMOUS = new Set(`
  Sirius, Canopus, Arcturus, Rigil Kentaurus, Vega, Capella, Rigel, Procyon, Achernar, Betelgeuse, Hadar, Altair,
  Acrux, Aldebaran, Spica, Antares, Pollux, Fomalhaut, Mimosa, Deneb, Regulus, Adhara, Castor, Gacrux, Shaula,
  Bellatrix, Elnath, Miaplacidus, Alnilam, Alnair, Alnitak, Alioth, Mirfak, Kaus Australis, Dubhe, Wezen, Alkaid,
  Avior, Sargas, Menkalinan, Atria, Alhena, Alsephina, Peacock, Polaris, Mirzam, Alphard, Hamal, Algieba, Diphda,
  Nunki, Menkent, Alpheratz, Mirach, Saiph, Kochab, Tiaki, Rasalhague, Algol, Almach, Denebola, Muhlifain, Naos,
  Aspidiske, Alphecca, Suhail, Mizar, Sadr, Schedar, Eltanin, Mintaka, Caph, Dschubba, Larawag, Merak, Izar, Enif,
  Ankaa, Phecda, Sabik, Scheat, Aludra, Alderamin, Markeb, Aljanah, Markab, Menkar, Zosma, Acrab, Arneb, Gienah,
  Ascella, Zubeneschamali, Unukalhai, Sheratan, Phact, Mahasim, Kraz, Ruchbah, Muphrid, Hassaleh, Lesath,
  Kaus Media, Tarazed, Porrima, Hatysa, Zubenelgenubi, Cebalrai, Cursa, Kornephoros, Rasalgethi, Imai, Rastaban,
  Nihal, Paikauhale, Kaus Borealis, Algenib, Tureis, Alcyone, Vindemiatrix, Deneb Algedi, Fawaris, Tejat, Acamar,
  Gomeisa, Cor Caroli, Sadalsuud, Matar, Algorab, Sadalmelik, Zaurak, Tianguan, Alnasl, Pherkad, Albireo, Dabih,
  Sulafat, Errai, Megrez, Segin, Meissa, Sheliak, Ginan, Thuban, Algedi, Alrescha, Alcor, Polaris Australis, Mira
`.split(',').map((name) => name.trim()));

/** Upstream spelling -> spelling of the IAU Catalog of Star Names. */
const STAR_RENAMES = { Shedar: 'Schedar' };

/** Upstream has the nominative, or an unusual form, of these genitives. */
const GENITIVES = { Cru: 'Crucis', CrA: 'Coronae Australis' };

/** Bayer letters that are damaged or missing upstream. */
const BAYER_FIXES = { undefined3: 'υ3' };

/** Upstream translations that are missing, ambiguous or not what the constellation is usually called. */
const ENGLISH_NAMES = {
  Aqr: 'Water Bearer', Cae: 'Chisel', Cap: 'Sea Goat', Cha: 'Chameleon', Cir: 'Drawing Compass', Cru: 'Southern Cross',
  Eri: 'River', Hyi: 'Water Snake', Lib: 'Scales', Men: 'Table Mountain', Nor: "Carpenter's Square", Oph: 'Serpent Bearer',
  Pic: "Painter's Easel", Pup: 'Stern', Pyx: "Ship's Compass", UMa: 'Great Bear', UMi: 'Little Bear', Vir: 'Maiden',
};

async function upstream(file) {
  const cached = join(cacheDir, file);
  if (!existsSync(cached)) {
    const response = await fetch(UPSTREAM + file);
    if (!response.ok) throw new Error(`${UPSTREAM + file}: HTTP ${response.status}`);
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cached, Buffer.from(await response.arrayBuffer()));
  }
  return JSON.parse(readFileSync(cached, 'utf8'));
}

const round = (value, digits) => Number(value.toFixed(digits));
/** GeoJSON longitudes run from -180 to 180, right ascension from 0 to 360. */
const toRaDec = ([lon, lat]) => [round((lon + 360) % 360, 4), round(lat, 4)];

const DEG = Math.PI / 180;
const toVector = ([ra, dec]) => [
  Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG),
];
/** From the chord, because acos loses all precision at the tiny angles that matter here. */
const separationDeg = (a, b) => (2 * Math.asin(Math.min(1, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2))) / DEG;

function buildStars(starFile, nameFile) {
  const stars = starFile.features
    .filter((star) => star.properties.mag <= FAINTEST_MAGNITUDE)
    .map((star) => {
      const bv = Number.parseFloat(star.properties.bv);
      return {
        hip: star.id,
        raDec: toRaDec(star.geometry.coordinates),
        mag: star.properties.mag,
        // A handful have no measured colour: 0.6, the colour of the Sun, looks neutral.
        bv: Number.isFinite(bv) ? bv : 0.6,
      };
    })
    .sort((a, b) => a.mag - b.mag || a.hip - b.hip);

  // Some names occur twice upstream. The sort order makes the brightest star win.
  const missing = new Set(FAMOUS);
  const names = [];
  stars.forEach(({ hip }, index) => {
    const upstreamName = nameFile[hip]?.name;
    const name = STAR_RENAMES[upstreamName] ?? upstreamName;
    if (missing.delete(name)) names.push([index, name]);
  });
  if (missing.size) throw new Error(`No star found for: ${[...missing].join(', ')}`);
  return { stars, names };
}

/** "ε Eri" or "61 Cyg". Greek letters first, then Flamsteed numbers, then the rarely used Latin letters. */
function shortDesignation(entry, genitives) {
  if (!entry || !genitives[entry.c]) return '';
  const bayer = BAYER_FIXES[entry.bayer] ?? entry.bayer;
  const label = /^[α-ω]/.test(bayer) ? bayer : entry.flam || bayer;
  return label ? `${label} ${entry.c}` : '';
}

function buildConstellations(infoFile, lineFile, stars) {
  const starVectors = stars.map((star) => toVector(star.raDec));
  /** Use the exact position of the star that a corner stands for, so that lines end in the middle of the dots. */
  const snap = (id, coordinates) => {
    const corner = toVector(toRaDec(coordinates));
    let best = 0, bestDeg = Infinity;
    starVectors.forEach((vector, i) => {
      const deg = separationDeg(corner, vector);
      if (deg < bestDeg) { best = i; bestDeg = deg; }
    });
    if (bestDeg > MAX_SNAP_DEG) {
      console.warn(`${id}: corner ${toRaDec(coordinates)} is ${bestDeg.toFixed(2)}° from star HIP ${stars[best].hip} (mag ${stars[best].mag})`);
    }
    return best;
  };

  // Serpens is one constellation in two parts and has two entries upstream. Keep the first, "Caput".
  const infos = infoFile.features.filter((f, i, all) => all.findIndex((other) => other.id === f.id) === i);
  return infos.map(({ id, properties, geometry }) => ({
    id,
    name: id === 'Ser' ? 'Serpens' : properties.name,
    englishName: ENGLISH_NAMES[id] ?? properties.en.replace(/\s/g, ' '),
    center: toRaDec(geometry.coordinates),
    /** Corners as indices into the columns of stars.json. */
    lines: lineFile.features
      .filter((feature) => feature.id === id)
      .flatMap((feature) => feature.geometry.coordinates)
      .map((line) => line.map((corner) => snap(id, corner))),
  }));
}

const [starFile, nameFile, infoFile, lineFile] = await Promise.all(
  ['stars.8.json', 'starnames.json', 'constellations.json', 'constellations.lines.json'].map(upstream),
);
const { stars, names } = buildStars(starFile, nameFile);
await addDistances(stars, join(root, '.cache/wikidata/parallaxes.json'));
const genitives = Object.fromEntries(infoFile.features.map(({ id, properties }) => [id, GENITIVES[id] ?? properties.gen]));
const constellations = buildConstellations(infoFile, lineFile, stars);

const source = 'd3-celestial by Olaf Frohn, BSD-3-Clause; distances from Wikidata, CC0. See CREDITS.md. Generated by scripts/data/build-sky.mjs.';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'stars.json'), `${JSON.stringify({
  source,
  ra: stars.map((star) => star.raDec[0]),
  dec: stars.map((star) => star.raDec[1]),
  mag: stars.map((star) => star.mag),
  bv: stars.map((star) => star.bv),
  ly: stars.map((star) => star.ly),
  lyQuality: stars.map((star) => star.quality).join(''),
  hip: stars.map((star) => star.hip),
  desig: stars.map((star) => shortDesignation(nameFile[star.hip], genitives)),
  genitives,
  names,
})}\n`);
writeFileSync(join(outDir, 'constellations.json'), `${JSON.stringify({ source, constellations })}\n`);
console.log(`${stars.length} stars, ${names.length} named, ${constellations.length} constellations`);
