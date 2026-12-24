import type { Store } from '../core/store';
import type { Tour } from '../core/types';
import type { View3D } from '../render';
import { eclipses } from './content/eclipses';
import { moonPhases } from './content/moon-phases';
import { sameStars } from './content/same-stars';
import { seasons } from './content/seasons';
import { starDistances } from './content/star-distances';
import { tides } from './content/tides';
import { whereAreWe } from './content/where-are-we';
import { TourPlayer as Player } from './player';

/** Shown in this order. To add your own, see docs/WRITING-TOURS.md. */
export const TOURS: Tour[] = [whereAreWe, moonPhases, eclipses, sameStars, starDistances, seasons, tides];

/** Plays the tours listed above. */
export class TourPlayer extends Player {
  constructor(store: Store, view: View3D) { super(store, view, TOURS); }
}

export { mountTourCard } from './card';
