import { language } from '../core/i18n';
import { raDecToWorld } from '../core/vec';
import { fetchJson } from './assets';

/** Stars visible to the naked eye, sorted from bright to faint. Index i means the same star in every array. */
export interface StarCatalog {
  count: number;
  /** x, y, z of the unit vector towards each star, world frame (3 numbers per star). */
  directions: Float32Array;
  /** Apparent magnitude: smaller is brighter, 6.5 is about the limit of a sharp eye. */
  magnitudes: Float32Array;
  /** B-V colour index: about -0.3 is blue-white, 0.6 is like the Sun, 1.5 and more is orange-red. */
  colorIndex: Float32Array;
  /** Light years. */
  distancesLy: Float32Array;
  /** How far to trust distancesLy: see DISTANCE_QUALITY. */
  distanceQuality: Uint8Array;
  /** Number in the Hipparcos catalogue. The way to refer to a star in links, tours and code: it never changes. */
  hip: Uint32Array;
  /** Proper names of the famous ones, in the current language, also from bright to faint. */
  names: { index: number; name: string }[];
  /** Catalogue names spelled out: "Epsilon Eridani", "61 Cygni". The same in every language. */
  designations: (string | null)[];
  /** IAU abbreviation of the constellation, known for every star with a designation. */
  constellationIds: (string | null)[];
}

export const DISTANCE_QUALITY = {
  /** Measured, error below 15 %. */
  good: 0,
  /** Measured, error above 15 %. */
  rough: 1,
  /** No useful measurement: a typical distance for a star of this colour and brightness. */
  unknown: 2,
} as const;

/** Layout of public/data/stars.json, written by scripts/data/build-sky.mjs. One column per quantity. */
interface StarFile {
  /** J2000, degrees. */
  ra: number[];
  dec: number[];
  mag: number[];
  bv: number[];
  ly: number[];
  /** One digit per star, see DISTANCE_QUALITY. */
  lyQuality: string;
  hip: number[];
  /** Short designations, "ε Eri" or "61 Cyg"; empty when there is none. */
  desig: string[];
  /** Constellation abbreviation -> Latin genitive, "Eri" -> "Eridani". */
  genitives: Record<string, string>;
  names: [index: number, name: string][];
}

export const GREEK: Record<string, string> = {
  α: 'Alpha', β: 'Beta', γ: 'Gamma', δ: 'Delta', ε: 'Epsilon', ζ: 'Zeta', η: 'Eta', θ: 'Theta', ι: 'Iota', κ: 'Kappa',
  λ: 'Lambda', μ: 'Mu', ν: 'Nu', ξ: 'Xi', ο: 'Omicron', π: 'Pi', ρ: 'Rho', σ: 'Sigma', τ: 'Tau', υ: 'Upsilon', φ: 'Phi',
  χ: 'Chi', ψ: 'Psi', ω: 'Omega',
};

/** French names that differ from the international ones. */
const FRENCH_NAMES: Record<string, string> = {
  Polaris: 'Étoile polaire', Vega: 'Véga', Betelgeuse: 'Bételgeuse', Altair: 'Altaïr', Aldebaran: 'Aldébaran',
  Antares: 'Antarès', Regulus: 'Régulus', Denebola: 'Dénébola', Albireo: 'Albiréo', 'Polaris Australis': 'Étoile polaire australe',
};

/** By Hipparcos number, whatever the current language. */
const englishNames = new Map<number, string>();

/** The proper name in every language, for the search. Empty for most stars. */
export function starNamesInAllLanguages(catalog: StarCatalog, index: number): string[] {
  const english = englishNames.get(catalog.hip[index]!);
  return english ? [english, FRENCH_NAMES[english] ?? english] : [];
}

let catalog: Promise<StarCatalog> | undefined;

/** Loaded once and shared: treat the result as read-only. */
export function loadStars(): Promise<StarCatalog> {
  catalog ??= fetchJson<StarFile>('data/stars.json').then(toCatalog).catch((error: unknown) => {
    catalog = undefined; // let the next call try again
    throw error;
  });
  return catalog;
}

function toCatalog(file: StarFile): StarCatalog {
  const count = file.ra.length;
  const directions = new Float32Array(count * 3);
  file.ra.forEach((ra, i) => directions.set(raDecToWorld(ra, file.dec[i]!), i * 3));
  for (const [index, name] of file.names) englishNames.set(file.hip[index]!, name);
  return {
    count,
    directions,
    magnitudes: Float32Array.from(file.mag),
    colorIndex: Float32Array.from(file.bv),
    distancesLy: Float32Array.from(file.ly),
    distanceQuality: Uint8Array.from(file.lyQuality, Number),
    hip: Uint32Array.from(file.hip),
    names: file.names.map(([index, name]) => ({ index, name: (language === 'fr' && FRENCH_NAMES[name]) || name })),
    designations: file.desig.map((short) => spellOut(short, file.genitives)),
    constellationIds: file.desig.map((short) => short.split(' ')[1] ?? null),
  };
}

/** "α1 Cen" -> "Alpha¹ Centauri". Letters and numbers that are not Greek stay as they are: "61 Cygni". */
function spellOut(short: string, genitives: Record<string, string>): string | null {
  const [label, constellation] = short.split(' ');
  if (!label || !constellation) return null;
  const letter = GREEK[label[0]!];
  const digits = label.slice(1).replace(/\d/g, (digit) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(digit)]!);
  return `${letter ? letter + digits : label} ${genitives[constellation]}`;
}

const indexes = new WeakMap<StarCatalog, { byHip: Map<number, number>; names: Map<number, string> }>();

function indexOf(catalog: StarCatalog): { byHip: Map<number, number>; names: Map<number, string> } {
  let index = indexes.get(catalog);
  if (!index) {
    index = {
      byHip: new Map(Array.from(catalog.hip, (hip, i) => [hip, i])),
      names: new Map(catalog.names.map((entry) => [entry.index, entry.name])),
    };
    indexes.set(catalog, index);
  }
  return index;
}

/** Position of a star in the arrays of the catalogue, -1 when it is not there. */
export const starIndexByHip = (catalog: StarCatalog, hip: number): number => indexOf(catalog).byHip.get(hip) ?? -1;

/** The best name we have: proper name, else designation, else "HIP 12345". */
export const starName = (catalog: StarCatalog, index: number): string =>
  indexOf(catalog).names.get(index) ?? catalog.designations[index] ?? `HIP ${catalog.hip[index]}`;
