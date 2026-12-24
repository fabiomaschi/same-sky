/** The stars from outside, cut in two by the horizon of a place. One layer per thing to see; stage.ts is shared. */
import type { Constellation, StarCatalog } from '../../data';
import type { Highlight } from '../highlight';
import type { SceneLayer } from '../layer';
import { LazyLayer } from '../sky/lazy';
import { loadMilkyWayTexture } from '../sky/milky-way';
import type { MapLoader } from '../solid/textures';
import { BallLayer } from './ball';
import { CapsLayer } from './caps';
import { FiguresLayer } from './figures';
import { GlobeLayer } from './globe';
import { PlaneLayer } from './plane';
import { StarCloudLayer } from './star-cloud';
import { SunLayer } from './sun';

export { directionTo, stageOf, type Stage } from './stage';
export { starPoint } from './star-cloud';
export { constellationPoint } from './figures';

export function createStarsViewLayers(
  stars: Promise<StarCatalog>, constellations: Promise<Constellation[]>, maps: MapLoader, highlight: Highlight,
): SceneLayer[] {
  return [
    new LazyLayer(loadMilkyWayTexture().then((texture) => new BallLayer(texture)), 'optional'),
    new PlaneLayer(), new CapsLayer(), new GlobeLayer(maps), new SunLayer(),
    new LazyLayer(Promise.all([constellations, stars]).then(([all, catalog]) => new FiguresLayer(all, catalog, highlight))),
    new LazyLayer(stars.then((catalog) => new StarCloudLayer(catalog))),
  ];
}
