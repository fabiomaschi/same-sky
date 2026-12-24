import { pick } from '../core/i18n';
import type { Vec3 } from '../core/types';
import { raDecToWorld } from '../core/vec';
import { fetchJson } from './assets';
import { loadStars, type StarCatalog } from './stars';

export interface Constellation {
  /** IAU abbreviation, e.g. "UMa". */
  id: string;
  /** Official Latin name, e.g. "Ursa Major". */
  name: string;
  /** What people call it in the current language: "Great Bear", "Grande Ourse". May be the same as `name`. */
  localName: string;
  englishName: string;
  frenchName: string;
  /** Stick figure: polylines of unit vectors, world frame. Every corner is a star of the catalogue. */
  lines: Vec3[][];
  /** The same corners as `lines`, as indices into the StarCatalog. */
  starIndices: number[][];
  /** Where to write the name. */
  center: Vec3;
}

/** Layout of the entries of public/data/constellations.json, written by scripts/data/build-sky.mjs. */
interface ConstellationEntry {
  id: string;
  name: string;
  englishName: string;
  /** J2000, degrees. */
  center: [raDeg: number, decDeg: number];
  /** Indices into stars.json. */
  lines: number[][];
}

const FRENCH_NAMES: Record<string, string> = {
  And: 'Andromède', Ant: 'Machine pneumatique', Aps: 'Oiseau de paradis', Aqr: 'Verseau', Aql: 'Aigle', Ara: 'Autel',
  Ari: 'Bélier', Aur: 'Cocher', Boo: 'Bouvier', Cae: 'Burin', Cam: 'Girafe', Cnc: 'Cancer', CVn: 'Chiens de chasse',
  CMa: 'Grand Chien', CMi: 'Petit Chien', Cap: 'Capricorne', Car: 'Carène', Cas: 'Cassiopée', Cen: 'Centaure',
  Cep: 'Céphée', Cet: 'Baleine', Cha: 'Caméléon', Cir: 'Compas', Col: 'Colombe', Com: 'Chevelure de Bérénice',
  CrA: 'Couronne australe', CrB: 'Couronne boréale', Crv: 'Corbeau', Crt: 'Coupe', Cru: 'Croix du Sud', Cyg: 'Cygne',
  Del: 'Dauphin', Dor: 'Dorade', Dra: 'Dragon', Equ: 'Petit Cheval', Eri: 'Éridan', For: 'Fourneau', Gem: 'Gémeaux',
  Gru: 'Grue', Her: 'Hercule', Hor: 'Horloge', Hya: 'Hydre', Hyi: 'Hydre mâle', Ind: 'Indien', Lac: 'Lézard', Leo: 'Lion',
  LMi: 'Petit Lion', Lep: 'Lièvre', Lib: 'Balance', Lup: 'Loup', Lyn: 'Lynx', Lyr: 'Lyre', Men: 'Table', Mic: 'Microscope',
  Mon: 'Licorne', Mus: 'Mouche', Nor: 'Règle', Oct: 'Octant', Oph: 'Ophiuchus', Ori: 'Orion', Pav: 'Paon', Peg: 'Pégase',
  Per: 'Persée', Phe: 'Phénix', Pic: 'Peintre', Psc: 'Poissons', PsA: 'Poisson austral', Pup: 'Poupe', Pyx: 'Boussole',
  Ret: 'Réticule', Sge: 'Flèche', Sgr: 'Sagittaire', Sco: 'Scorpion', Scl: 'Sculpteur', Sct: 'Écu de Sobieski',
  Ser: 'Serpent', Sex: 'Sextant', Tau: 'Taureau', Tel: 'Télescope', Tri: 'Triangle', TrA: 'Triangle austral', Tuc: 'Toucan',
  UMa: 'Grande Ourse', UMi: 'Petite Ourse', Vel: 'Voiles', Vir: 'Vierge', Vol: 'Poisson volant', Vul: 'Petit Renard',
};

let constellations: Promise<Constellation[]> | undefined;

/** All 88 constellations. Loaded once and shared: treat the result as read-only. */
export function loadConstellations(): Promise<Constellation[]> {
  constellations ??= Promise.all([fetchJson<{ constellations: ConstellationEntry[] }>('data/constellations.json'), loadStars()])
    .then(([file, stars]) => file.constellations.map((entry) => toConstellation(entry, stars)))
    .catch((error: unknown) => {
      constellations = undefined; // let the next call try again
      throw error;
    });
  return constellations;
}

function toConstellation({ id, name, englishName, center, lines }: ConstellationEntry, stars: StarCatalog): Constellation {
  const frenchName = FRENCH_NAMES[id] ?? name;
  const direction = (index: number): Vec3 => {
    const [x, y, z] = stars.directions.subarray(index * 3, index * 3 + 3);
    return [x!, y!, z!];
  };
  return {
    id, name, englishName, frenchName,
    localName: pick({ en: englishName, fr: frenchName }),
    lines: lines.map((line) => line.map(direction)),
    starIndices: lines,
    center: raDecToWorld(...center),
  };
}
