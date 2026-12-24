/** Everything with a surface, and the lines and cones that belong to it. */
import type { Store } from '../../core/store';
import type { SceneLayer } from '../layer';
import { BodiesLayer } from './bodies';
import { DotsLayer } from './dots';
import { EarthAxisLayer } from './earth-axis';
import { OrbitsLayer } from './orbits';
import { PlaceMarkersLayer } from './place-markers';
import { ShadowConesLayer } from './shadow-cones';
import { SunLayer } from './sun';
import { MapLoader } from './textures';

export { solidDiscs } from './in-view';
export { bodyUnder } from './sight';

export function createSolidLayers(store: Store, maxAnisotropy: number): SceneLayer[] {
  const maps = new MapLoader(maxAnisotropy);
  return [
    new SunLayer(maps), new BodiesLayer(maps), new DotsLayer(),
    new OrbitsLayer(), new ShadowConesLayer(), new EarthAxisLayer(),
    new PlaceMarkersLayer(() => store.get().panes),
  ];
}
