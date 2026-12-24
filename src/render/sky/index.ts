/** The sky: stars, Milky Way, grids, air and ground, and the galaxy from outside. */
import { loadConstellations, loadStars } from '../../data';
import type { SceneLayer } from '../layer';
import { AtmosphereLayer } from './atmosphere';
import { CelestialGridLayer } from './celestial-grid';
import { ConstellationLayer } from './constellations';
import { GalaxyLayer } from './galaxy';
import { GroundLayer } from './ground';
import { HorizonLayer } from './horizon';
import { LazyLayer } from './lazy';
import { loadMilkyWayTexture, MilkyWayLayer } from './milky-way';
import { StarLayer } from './stars';
import { TrailLayer } from './trails';

export { skyConditions, type SkyConditions } from './conditions';

export function createSkyLayers(): SceneLayer[] {
  return [
    new LazyLayer(loadMilkyWayTexture().then((texture) => new MilkyWayLayer(texture))),
    new LazyLayer(loadStars().then((catalog) => new StarLayer(catalog))),
    new LazyLayer(loadStars().then((catalog) => new TrailLayer(catalog))),
    new LazyLayer(loadConstellations().then((all) => new ConstellationLayer(all))),
    new CelestialGridLayer(), new AtmosphereLayer(), new HorizonLayer(), new GroundLayer(), new GalaxyLayer(),
  ];
}
