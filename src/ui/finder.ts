/** What the visitor is looking for: a star, a constellation or a body. Selecting it, and pointing the camera at it. */
import { BODIES } from '../astro';
import { paneTime, type Store } from '../core/store';
import type { BodyId, Vec3 } from '../core/types';
import { DISTANCE_QUALITY, loadConstellations, loadStars, starIndexByHip, starName, type Constellation, type StarCatalog } from '../data';
import { portraitOf, type View3D } from '../render';
import { aimAt, type SkyTarget } from './aim';
import type { State } from './context';
import { activeView } from './observer';
import { arrange, homeOf, isComparingNights, look, outsideView, standAt } from './presets';
import { figureExtent } from './star-math';

/** `pattern`: the star pattern that was searched for and led here, such as the Pleiades. */
export interface StarTarget { type: 'star'; name: string; pattern?: string; index: number; sky: SkyTarget }
export interface FigureTarget { type: 'constellation'; name: string; pattern?: string; constellation: Constellation; corners: Vec3[]; sky: SkyTarget }
export interface BodyTarget { type: 'body'; name: string; body: BodyId }
export type Target = StarTarget | FigureTarget | BodyTarget;

export class Finder {
  /** Null until the catalogues are loaded. */
  stars: StarCatalog | null = null;
  constellations: Constellation[] = [];
  /** Constellations cannot be selected in the store, and a selected body was not necessarily searched for. */
  private found: FigureTarget | BodyTarget | null = null;
  private star: StarTarget | null = null;
  private starPattern: { hip: number; name: string } | null = null;

  constructor(private readonly store: Store, private readonly view: View3D) {
    Promise.all([loadStars(), loadConstellations()]).then(([stars, constellations]) => {
      this.stars = stars;
      this.constellations = constellations;
      store.set({}); // for whoever waits to show a star from a link
    }).catch(() => { /* main.ts tells the visitor that a part of the sky is missing */ });
    store.subscribe(({ selected, selectedStar }) => {
      const { found } = this;
      if (!found) return;
      const replaced = selectedStar !== null || (found.type === 'body' ? selected !== found.body : selected !== null);
      if (replaced) this.setFound(null);
    });
  }

  private setFound(found: FigureTarget | null): void {
    this.found = found;
    this.view.highlightConstellation(found && found.constellation.id);
  }

  /** The thing to point at, if any. */
  target({ selectedStar }: State): Target | null {
    if (selectedStar === null || !this.stars) return this.found;
    const index = starIndexByHip(this.stars, selectedStar);
    if (index < 0) return null;
    if (this.star?.index !== index) this.star = this.starTarget(this.stars, index);
    return this.star;
  }

  starTarget(stars: StarCatalog, index: number): StarTarget {
    const [x, y, z] = stars.directions.subarray(index * 3, index * 3 + 3);
    const distanceLy = stars.distanceQuality[index] === DISTANCE_QUALITY.unknown ? null : stars.distancesLy[index]!;
    const { starPattern } = this;
    return { type: 'star', name: starName(stars, index), pattern: starPattern?.hip === stars.hip[index] ? starPattern!.name : undefined, index, sky: { direction: [x!, y!, z!], radiusDeg: 0, distanceLy } };
  }

  /* ------------------------------------------------------------------------- choosing */

  goToStar(index: number, pattern?: string): void {
    const { stars } = this;
    if (!stars) return;
    this.starPattern = pattern === undefined ? null : { hip: stars.hip[index]!, name: pattern };
    this.star = null;
    this.store.set({ selectedStar: stars.hip[index]!, selected: null });
    this.point(this.starTarget(stars, index).sky);
  }

  goToConstellation(id: string, pattern?: string): void {
    const constellation = this.constellations.find((candidate) => candidate.id === id);
    if (!constellation) return;
    const corners = constellation.lines.flat();
    const { center, radiusDeg } = figureExtent(corners);
    const found: FigureTarget = {
      type: 'constellation', name: constellation.localName, constellation, corners, pattern,
      sky: { direction: center, radiusDeg, distanceLy: null },
    };
    const { layers, panes } = this.store.get();
    this.setFound(null);
    this.store.set({
      selected: null, selectedStar: null,
      // A figure without its lines and its name would be hard to recognise.
      layers: { ...layers, constellationLines: true, constellationNames: true },
      panes: panes.map((pane) => {
        const { constellationLines: _lines, constellationNames: _names, ...own } = pane.layers ?? {};
        return pane.layers ? { ...pane, layers: own } : pane;
      }),
    });
    this.setFound(found);
    this.point(found.sky);
  }

  goToBody(body: BodyId): void {
    const view = activeView(this.store.get());
    this.setFound(null);
    this.store.set({ selected: body, selectedStar: null });
    this.found = { type: 'body', name: BODIES[body].name, body };
    void this.view.flyTo(view.kind === 'surface' && view.body !== body ? look(view, { track: body }) : portraitOf(body));
  }

  clear(): void {
    this.setFound(null);
    this.store.set({ selected: null, selectedStar: null });
  }

  /* ------------------------------------------------------------------------- pointing */

  /** Turn the current view towards something. */
  point(sky: SkyTarget): void { this.fly(activeView(this.store.get()), sky); }

  lookFromGround(sky: SkyTarget): void {
    const state = this.store.get(), view = activeView(state);
    this.fly(view.kind === 'surface' && view.body === 'earth' ? view : standAt(homeOf(state)), sky);
  }

  showAmongStars(sky: SkyTarget): void {
    const state = this.store.get(), view = activeView(state);
    const outside = view.kind === 'stars' ? view : outsideView(homeOf(state), paneTime(state));
    this.fly({ ...outside, arrangement: sky.distanceLy === null ? 'dome' : 'space' }, sky);
  }

  /** Point the constellation out again after a tour, which shows its own. */
  restoreHighlight(): void { this.view.highlightConstellation(this.found?.type === 'constellation' ? this.found.constellation.id : null); }

  private fly(from: ReturnType<typeof activeView>, sky: SkyTarget): void {
    // Two nights side by side leave no room for a search.
    if (isComparingNights(this.store.get())) this.store.set(arrange('single', this.store.get()));
    const state = this.store.get();
    const { width, height } = this.view.paneRects()[state.activePane]!;
    void this.view.flyTo(aimAt(from, sky, paneTime(state), width / height, homeOf(state)));
  }
}
