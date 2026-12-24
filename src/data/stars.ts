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
  /** Proper names of the famous ones, also from bright to faint. */
  names: { index: number; name: string }[];
}

/** Layout of public/data/stars.json, written by scripts/data/build-sky.mjs. One column per quantity. */
interface StarFile {
  /** J2000, degrees. */
  ra: number[];
  dec: number[];
  mag: number[];
  bv: number[];
  names: [index: number, name: string][];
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
  return {
    count,
    directions,
    magnitudes: Float32Array.from(file.mag),
    colorIndex: Float32Array.from(file.bv),
    names: file.names.map(([index, name]) => ({ index, name })),
  };
}
