import type { Vec3 } from '../core/types';
import { raDecToWorld } from '../core/vec';
import { fetchJson } from './assets';

export interface Constellation {
  /** IAU abbreviation, e.g. "UMa". */
  id: string;
  /** Official Latin name, e.g. "Ursa Major". */
  name: string;
  /** e.g. "Great Bear". Same as `name` when there is no common translation. */
  englishName: string;
  /** Stick figure: polylines of unit vectors, world frame. Every corner is a star of the catalogue. */
  lines: Vec3[][];
  /** Where to write the name. */
  center: Vec3;
}

type RaDec = [raDeg: number, decDeg: number];

/** Layout of the entries of public/data/constellations.json, written by scripts/data/build-sky.mjs. */
interface ConstellationEntry {
  id: string;
  name: string;
  englishName: string;
  center: RaDec;
  lines: RaDec[][];
}

let constellations: Promise<Constellation[]> | undefined;

/** All 88 constellations. Loaded once and shared: treat the result as read-only. */
export function loadConstellations(): Promise<Constellation[]> {
  constellations ??= fetchJson<{ constellations: ConstellationEntry[] }>('data/constellations.json')
    .then((file) => file.constellations.map(toConstellation))
    .catch((error: unknown) => {
      constellations = undefined; // let the next call try again
      throw error;
    });
  return constellations;
}

const direction = ([ra, dec]: RaDec): Vec3 => raDecToWorld(ra, dec);

const toConstellation = (entry: ConstellationEntry): Constellation => ({
  ...entry,
  lines: entry.lines.map((line) => line.map(direction)),
  center: direction(entry.center),
});
