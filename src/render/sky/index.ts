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

/** Says what is missing in words that make sense on screen. */
const needed = <T>(what: string, loading: Promise<T>): Promise<T> =>
  loading.catch((cause: unknown) => { throw new Error(`Could not load the ${what}.`, { cause }); });

export function createSkyLayers(): SceneLayer[] {
  const stars = needed('star catalogue', loadStars());
  const constellations = needed('constellations', loadConstellations());
  return [
    new LazyLayer(loadMilkyWayTexture().then((texture) => new MilkyWayLayer(texture)), 'optional'),
    new LazyLayer(stars.then((catalog) => new StarLayer(catalog))),
    new LazyLayer(stars.then((catalog) => new TrailLayer(catalog))),
    new LazyLayer(constellations.then((all) => new ConstellationLayer(all))),
    new CelestialGridLayer(), new AtmosphereLayer(), new HorizonLayer(), new GroundLayer(), new GalaxyLayer(),
  ];
}
