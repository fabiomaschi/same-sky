/** Everything with a surface, and the lines and cones that belong to it. */
import type { Store } from '../../core/store';
import type { SceneLayer } from '../layer';
import { BodiesLayer } from './bodies';
import { DotsLayer } from './dots';
import { EarthAxisLayer } from './earth-axis';
import { OrbitMarksLayer } from './orbit-marks';
import { OrbitsLayer } from './orbits';
import { PlaceMarkersLayer } from './place-markers';
import { ShadowConesLayer } from './shadow-cones';
import { SunLayer } from './sun';
import type { MapLoader } from './textures';
import { TidesLayer } from './tides';

export { solidDiscs } from './in-view';
export { bodyUnder } from './sight';
export { MapLoader } from './textures';

export function createSolidLayers(store: Store, maps: MapLoader): SceneLayer[] {
  return [
    new SunLayer(maps), new BodiesLayer(maps), new DotsLayer(),
    new OrbitsLayer(), new OrbitMarksLayer(), new ShadowConesLayer(), new EarthAxisLayer(), new TidesLayer(),
    new PlaceMarkersLayer(() => store.get().panes),
  ];
}
