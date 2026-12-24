/** The sky: stars, Milky Way, grids, air and ground, and the galaxy from outside. */
import type { Constellation, StarCatalog } from '../../data';
import type { Highlight } from '../highlight';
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

export function createSkyLayers(
  stars: Promise<StarCatalog>, constellations: Promise<Constellation[]>, highlight: Highlight,
): SceneLayer[] {
  return [
    new LazyLayer(loadMilkyWayTexture().then((texture) => new MilkyWayLayer(texture)), 'optional'),
    new LazyLayer(stars.then((catalog) => new StarLayer(catalog))),
    new LazyLayer(stars.then((catalog) => new TrailLayer(catalog))),
    new LazyLayer(constellations.then((all) => new ConstellationLayer(all, highlight))),
    new CelestialGridLayer(), new AtmosphereLayer(), new HorizonLayer(), new GroundLayer(), new GalaxyLayer(),
  ];
}
