/**
 * The engine: one WebGL canvas, one scene, any number of panes.
 *
 * Each frame, for each pane: viewpoint -> camera pose (doubles) -> every layer positions itself
 * relative to that camera -> draw into the pane's rectangle -> labels on a 2D canvas on top.
 */
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { BODIES, directionToAzAlt } from '../astro';
import { loadConstellations, loadStars, starIndexByHip, starName, type Constellation, type StarCatalog } from '../data';
import { paneTime, type Store } from '../core/store';
import { DEG, dot, sub } from '../core/vec';
import type { BodyId, StarsView, Vec3, Viewpoint } from '../core/types';
import { apparentSunPosition } from './apparent';
import { cameraPose, clamp, isBeyondSolarSystem, isUsablePose, orbitViewFrom, type Pose } from './camera';
import {
  anchoredPose, blendStars, blendViews, dominantBody, flightDuration, flightPose, focusOf, smootherstep, type PoseSource,
} from './flight';
import type { Highlight } from './highlight';
import { PaneInput, type InputHost, type Picked } from './input';
import { InsetMask } from './inset-mask';
import { isHidden, LabelOverlay, project, RING_PX, type Projection } from './labels';
import type { FrameContext, Label, SceneLayer } from './layer';
import { locate, type Spot } from './locate';
import { portraitOf } from './navigate';
import { INSET_RADIUS, paneAt, paneRects, type PaneRect } from './panes';
import { bodyUnder, createSolidLayers, MapLoader, solidDiscs } from './solid';
import { createSkyLayers } from './sky';
import { starDirectionIn, starUnder, visibleStar } from './star-pick';
import { constellationPoint, createStarsViewLayers, directionTo, stageOf } from './stars-view';
import { S } from './strings';

const MAX_PIXEL_RATIO = 2;
const FADE_MS = 450;
/** After the user grabs a flying camera it settles onto the nearest proper view this quickly. */
const SETTLE_MS = 350;
/** Flights between two views of the stars. */
const STARS_MS = 1800;
/** Arriving among the stars, the camera glides the last part of the way outwards. */
const ARRIVAL_FROM = 0.35;
/** How close to a star a click has to be, and a hovering mouse, CSS pixels. */
const STAR_REACH_PX = 14, STAR_HOVER_PX = 6, STAR_HOVER_MAG = 3.5;

interface Flight {
  from: Viewpoint | null;
  fromPose: PoseSource;
  fromFocus: BodyId;
  /** Always the object that the store holds; anything else means somebody cut to another view. */
  to: Viewpoint;
  startMs: number;
  durationMs: number;
  /** Fade between two still cameras instead of moving. */
  fadeOnly: boolean;
  finish: () => void;
}

/** What a pane showed in the last frame. */
interface Shown { view: Viewpoint; pose: Pose; projection: Projection; ctx: FrameContext; timeMs: number }

interface Fade { image: HTMLCanvasElement; startMs: number }

const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Views that look alike enough to change without a fade. */
const family = (view: Viewpoint): string =>
  (view.kind === 'orbit' || view.kind === 'free' ? 'space' : view.kind);

export type SkyTarget = { star: number } | { constellation: string };
/** `underGround`: the ground of a surface view hides it, wherever the camera turns. */
export interface TargetSpot extends Spot { underGround: boolean }

export class View3D {
  /**
   * Resolves with the first complete picture. Rejects if a catalogue (stars, constellations) could not
   * be loaded; everything else keeps running. A missing texture is not an error.
   */
  readonly ready: Promise<void>;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  /** Near and far do not cost precision with a logarithmic depth buffer. */
  private readonly camera = new PerspectiveCamera(45, 1, 1e-4, 1e12);
  private readonly solidLayers: SceneLayer[];
  private readonly skyLayers: SceneLayer[];
  private readonly highlight: Highlight = { id: null };
  private catalog: StarCatalog | null = null;
  private constellations: readonly Constellation[] = [];
  private readonly overlay = new LabelOverlay();
  private readonly insetMask = new InsetMask();
  private readonly input: PaneInput;
  private readonly resizeObserver: ResizeObserver;
  private readonly flights = new Map<number, Flight>();
  private readonly fades = new Map<number, Fade>();
  private shown: Shown[] = [];
  private width = 0;
  private height = 0;
  private assetsLoaded = false;
  private framesUntilReady = 2;
  private contextLost = false;
  private missing: string[] = [];
  private settleReady: () => void = () => {};

  constructor(private readonly host: HTMLElement, private readonly store: Store) {
    this.renderer = new WebGLRenderer({
      antialias: true, logarithmicDepthBuffer: true, stencil: true, powerPreference: 'high-performance',
    });
    this.renderer.autoClear = false;
    this.renderer.setClearColor(0x000000, 1);
    Object.assign(this.renderer.domElement.style, { position: 'absolute', inset: '0', display: 'block' });
    host.append(this.renderer.domElement, this.overlay.canvas);

    const stars = needed(S.couldNotLoad.stars, loadStars()), constellations = needed(S.couldNotLoad.constellations, loadConstellations());
    // Failures are reported through the layers that need the data.
    void stars.then((catalog) => { this.catalog = catalog; }, () => {});
    void constellations.then((all) => { this.constellations = all; }, () => {});
    const maps = new MapLoader(this.renderer.capabilities.getMaxAnisotropy());
    this.solidLayers = createSolidLayers(store, maps);
    this.skyLayers = [
      ...createSkyLayers(stars, constellations, this.highlight),
      ...createStarsViewLayers(stars, constellations, maps, this.highlight),
    ];
    for (const layer of this.layers) this.scene.add(layer.object);

    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(host);
    this.fitCanvas();
    this.input = new PaneInput(host, this.inputHost());

    this.ready = new Promise((resolve, reject) => {
      this.settleReady = () => {
        if (this.missing.length === 0) resolve();
        else reject(new Error(`${S.missing} ${this.missing.join(' ')}`));
      };
    });
    void Promise.allSettled(this.layers.map((l) => l.ready)).then((results) => {
      const reasons = results.flatMap((r) => (r.status === 'rejected' ? [r.reason instanceof Error ? r.reason.message : String(r.reason)] : []));
      this.missing = [...new Set(reasons)];
      this.assetsLoaded = true;
    });
  }

  private get layers(): SceneLayer[] { return [...this.skyLayers, ...this.solidLayers]; }

  /** Rectangles of the current panes in CSS pixels, relative to the host. */
  paneRects(): PaneRect[] {
    const { layout, panes } = this.store.get();
    return paneRects(layout, panes.length, this.width, this.height);
  }

  /* -------------------------------------------------------------------- frame */

  render(): void {
    if (this.contextLost || this.width === 0 || this.height === 0) return;
    const now = performance.now();
    this.input.update(now);
    const rects = this.paneRects();

    this.renderer.setScissorTest(false);
    this.renderer.clear();
    this.renderer.setScissorTest(true);
    this.overlay.begin();
    for (const i of this.flights.keys()) if (i >= rects.length) this.endFlight(i);

    const shown: Shown[] = [];
    rects.forEach((rect, i) => {
      const timeMs = paneTime(this.store.get(), i);
      const { view, pose } = this.currentCamera(i, timeMs, now);
      const before = this.shown[i];
      // A flight that changes scenery, e.g. from space to the ground, dissolves from one to the other.
      if (before && this.flights.has(i) && family(before.view) !== family(view)) this.startFade(i, rect, before.view, before.pose, timeMs, now);

      const inset = i > 0 && this.store.get().layout === 'inset';
      const { labels, projection, ctx } = this.drawPane(i, rect, view, pose, timeMs, inset);
      shown[i] = { view, pose, projection, ctx, timeMs };
      this.drawFade(i, rect, now, inset ? INSET_RADIUS : 0);
      const covered = this.store.get().layout === 'inset' ? rects.slice(i + 1) : [];
      const chosen = this.selectedStar(ctx);
      if (chosen) this.overlay.drawRing(chosen.direction, projection, covered);
      this.overlay.drawLabels(i, chosen ? [...labels.filter((l) => l.star !== chosen.star), chosen] : labels, projection, covered);
      if (inset) this.overlay.drawInsetFrame(rect);
      this.finishFlight(i, now);
    });
    this.shown = shown;

    if (this.assetsLoaded && this.framesUntilReady > 0 && --this.framesUntilReady === 0) this.settleReady();
  }

  private drawPane(
    index: number, rect: PaneRect, view: Viewpoint, pose: Pose, timeMs: number, inset: boolean,
  ): { labels: Label[]; projection: Projection; ctx: FrameContext } {
    const { renderer, camera, scene } = this;
    const state = this.store.get();
    const aspect = rect.width / rect.height;
    camera.fov = verticalFov(view, pose.fovDeg, aspect);
    camera.aspect = aspect;
    camera.quaternion.set(...pose.orientation);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const ctx: FrameContext = {
      timeMs,
      pane: { ...state.panes[index], view },
      layers: { ...state.layers, ...state.panes[index].layers },
      camera,
      cameraKm: pose.positionKm,
      width: rect.width,
      height: rect.height,
      pixelRatio: renderer.getPixelRatio(),
      bodyScale: state.bodyScale,
      surface: pose.surface && {
        ...pose.surface,
        sunAltDeg: directionToAzAlt(pose.surface, sub(apparentSunPosition(pose.surface.body, timeMs), pose.positionKm)).altDeg,
      },
    };
    for (const layer of this.layers) layer.update(ctx);

    const y = this.height - rect.y - rect.height;
    renderer.setViewport(rect.x, y, rect.width, rect.height);
    renderer.setScissor(rect.x, y, rect.width, rect.height);
    if (inset) this.insetMask.begin(renderer, rect.width, rect.height);
    renderer.render(scene, camera);
    if (inset) this.insetMask.end(renderer);

    const discs = solidDiscs(ctx);
    const labels = [
      ...this.solidLayers.flatMap((l) => l.labels?.(ctx) ?? []),
      ...this.skyLayers.flatMap((l) => l.labels?.(ctx) ?? []).filter((l) => !isHidden(l.direction, discs)),
    ];
    return { labels, ctx, projection: { rect, orientation: pose.orientation, fovDeg: camera.fov } };
  }

  /* --------------------------------------------------------------- pointing out */

  /** The name of the selected star, wherever it can be seen. */
  private selectedStar(ctx: FrameContext): (Label & { star: number }) | null {
    const { selectedStar: star } = this.store.get();
    if (star === null || !this.catalog) return null;
    const index = starIndexByHip(this.catalog, star), direction = visibleStar(ctx, this.catalog, index);
    return direction && {
      star, direction, text: starName(this.catalog, index), color: '#9ff5dc', priority: 130, sizePx: 14, offset: [RING_PX + 8, 0],
    };
  }

  /** Point out one constellation (IAU abbreviation) in every pane that shows the sky, or none. Not part of the state. */
  highlightConstellation(id: string | null): void { this.highlight.id = id; }

  /**
   * Where is a star or a constellation in a pane, as of the last frame? For an arrow at the edge of the picture when
   * it is outside. Null while the data is loading, for an unknown target, and in views without a sky.
   */
  locate(target: SkyTarget, pane = this.store.get().activePane, marginPx?: number): TargetSpot | null {
    const shown = this.shown[pane], direction = shown && this.directionOf(target, shown.ctx);
    if (!direction) return null;
    const { ctx, projection } = shown;
    return {
      ...locate(projection, direction, marginPx),
      underGround: ctx.surface !== null && ctx.layers.ground && dot(direction, ctx.surface.up) < 0,
    };
  }

  private directionOf(target: SkyTarget, ctx: FrameContext): Vec3 | null {
    if (!this.catalog) return null;
    if ('star' in target) {
      const index = starIndexByHip(this.catalog, target.star);
      return index < 0 ? null : starDirectionIn(ctx, this.catalog, index);
    }
    const stage = stageOf(ctx);
    if (stage) {
      const point = constellationPoint(this.constellations, this.catalog, target.constellation, stage);
      return point && directionTo(stage, point);
    }
    return ctx.pane.view.kind === 'galaxy' ? null : this.constellations.find((c) => c.id === target.constellation)?.center ?? null;
  }

  /* ------------------------------------------------------------------- flights */

  /**
   * Move the camera of a pane to a viewpoint. The store holds the target from the start, so it is
   * valid at any moment; the picture catches up. Resolves on arrival, or when the flight is
   * interrupted by the user, by another flight or by a direct change of the view.
   */
  flyTo(view: Viewpoint, opts: { pane?: number; ms?: number } = {}): Promise<void> {
    const pane = opts.pane ?? this.store.get().activePane;
    const state = this.store.get(), timeMs = paneTime(state, pane);
    if (!state.panes[pane]) return Promise.resolve();
    this.endFlight(pane);
    const before = this.shown[pane];
    const from = before ? this.departure(before, timeMs) : null;
    // A copy, so that flying to the view that is already in the store is still recognisable.
    const to = { ...view };
    this.store.setView(to, pane);
    if (!before || !from || opts.ms === 0) return Promise.resolve();

    if (to.kind === 'stars' && !reducedMotion()) return this.flyToStars(pane, before.view, to, opts.ms);
    const target = cameraPose(to, timeMs);
    const fadeOnly = reducedMotion() || (family(view) !== family(before.view) && (isBeyondSolarSystem(view) || isBeyondSolarSystem(before.view)));
    const durationMs = fadeOnly ? 0 : opts.ms ?? flightDuration(from.fromPose(timeMs), from.fromFocus, target, focusOf(to, timeMs), timeMs);
    if (fadeOnly) this.startFade(pane, this.shown[pane].projection.rect, before.view, from.fromPose(timeMs), timeMs, performance.now());
    return new Promise((finish) => {
      this.flights.set(pane, { ...from, to, startMs: performance.now(), durationMs, fadeOnly, finish });
    });
  }

  /** From another view of the stars the camera moves; from anywhere else the scene dissolves while it glides outwards. */
  private flyToStars(pane: number, before: Viewpoint, to: StarsView, ms = STARS_MS): Promise<void> {
    const from: StarsView = before.kind === 'stars' ? before : { ...to, distanceLy: to.distanceLy * ARRIVAL_FROM };
    return new Promise((finish) => {
      this.flights.set(pane, {
        from, fromPose: (t) => cameraPose(from, t), fromFocus: 'earth', to, startMs: performance.now(), durationMs: ms, fadeOnly: false, finish,
      });
    });
  }

  /** Where a flight starts: a live viewpoint, or a frozen camera when interrupted half-way. */
  private departure(shown: Shown, timeMs: number): Pick<Flight, 'from' | 'fromPose' | 'fromFocus'> {
    const { view, pose } = shown;
    if (view.kind !== 'free') return { from: view, fromPose: (t) => cameraPose(view, t), fromFocus: focusOf(view, timeMs) };
    const fromFocus = dominantBody(pose.positionKm, shown.timeMs);
    return { from: null, fromPose: anchoredPose(pose, fromFocus, shown.timeMs), fromFocus };
  }

  private currentCamera(index: number, timeMs: number, now: number): { view: Viewpoint; pose: Pose } {
    const view = this.store.get().panes[index].view;
    const flight = this.flights.get(index);
    if (flight && flight.to !== view) { this.endFlight(index); this.fades.delete(index); }
    const target = cameraPose(view, timeMs);
    if (!isUsablePose(target)) {
      const fallback = portraitOf('earth');
      return { view: fallback, pose: cameraPose(fallback, timeMs) };
    }
    if (!flight || flight.to !== view || flight.fadeOnly) return { view, pose: target };

    const e = smootherstep(clamp((now - flight.startMs) / flight.durationMs, 0, 1));
    if (e >= 1) return { view, pose: target };
    if (flight.from?.kind === 'stars' && view.kind === 'stars') return blendStars(flight.from, view, e, timeMs);
    const blended = flight.from && blendViews(flight.from, view, e, timeMs);
    if (blended) return { view: blended, pose: cameraPose(blended, timeMs) };
    const pose = flightPose(flight.fromPose(timeMs), flight.fromFocus, target, focusOf(view, timeMs), Math.max(e, 1e-6), timeMs);
    return { view: { kind: 'free', positionKm: pose.positionKm, orientation: pose.orientation, fovDeg: pose.fovDeg }, pose };
  }

  private finishFlight(index: number, now: number): void {
    const flight = this.flights.get(index);
    if (flight && now - flight.startMs >= (flight.fadeOnly ? FADE_MS : flight.durationMs)) this.endFlight(index);
  }

  private endFlight(index: number): void {
    const flight = this.flights.get(index);
    this.flights.delete(index);
    flight?.finish();
  }

  /** The user grabs the camera: stop here, as close to the current picture as a proper view allows. */
  private interruptFlight(index: number): void {
    const flight = this.flights.get(index), shown = this.shown[index];
    if (!flight || !shown) return;
    const timeMs = paneTime(this.store.get(), index);
    this.endFlight(index);
    if (flight.fadeOnly) return;
    const { pose } = shown, { to } = flight;
    if (shown.view.kind === to.kind && to.kind !== 'free') { this.store.setView(shown.view, index); return; }
    if (to.kind === 'galaxy' || to.kind === 'stars') return;
    if (to.kind === 'free') {
      this.store.setView({ kind: 'free', positionKm: pose.positionKm, orientation: pose.orientation, fovDeg: pose.fovDeg }, index);
      return;
    }
    const view = to.kind === 'orbit'
      ? orbitViewFrom(pose.positionKm, to.target, to.frame, pose.fovDeg, timeMs)
      : orbitViewFrom(pose.positionKm, to.body, 'body', pose.fovDeg, timeMs);
    this.store.setView(view, index);
    this.flights.set(index, {
      from: null, fromPose: anchoredPose(pose, view.target, timeMs), fromFocus: view.target,
      to: view, startMs: performance.now(), durationMs: SETTLE_MS, fadeOnly: false, finish: () => {},
    });
  }

  /* --------------------------------------------------------------------- fades */

  /** Keep a picture of the old scenery and let it dissolve. */
  private startFade(index: number, rect: PaneRect, view: Viewpoint, pose: Pose, timeMs: number, now: number): void {
    // The browser discards the last frame after showing it, so the old scenery is drawn once more.
    this.drawPane(index, rect, view, pose, timeMs, false);
    const ratio = this.renderer.getPixelRatio();
    const image = document.createElement('canvas');
    image.width = Math.round(rect.width * ratio);
    image.height = Math.round(rect.height * ratio);
    image.getContext('2d')!.drawImage(this.renderer.domElement, -rect.x * ratio, -rect.y * ratio);
    this.renderer.clear();
    this.fades.set(index, { image, startMs: now });
  }

  private drawFade(index: number, rect: PaneRect, now: number, cornerRadius: number): void {
    const fade = this.fades.get(index);
    if (!fade) return;
    const opacity = 1 - (now - fade.startMs) / FADE_MS;
    if (opacity > 0) this.overlay.drawSnapshot(fade.image, rect, Math.min(1, opacity), cornerRadius);
    else this.fades.delete(index);
  }

  /* --------------------------------------------------------------------- input */

  private inputHost(): InputHost {
    return {
      paneAt: (x, y) => paneAt(this.paneRects(), x, y),
      view: (i) => this.store.get().panes[i]?.view ?? null,
      timeMs: (i) => paneTime(this.store.get(), i),
      degPerPx: (i) => {
        const p = this.shown[i]?.projection;
        return p ? p.fovDeg / p.rect.height : 0.06;
      },
      activate: (i) => { if (this.store.get().activePane !== i) this.store.set({ activePane: i }); },
      activePane: () => this.store.get().activePane,
      grab: (i) => { this.interruptFlight(i); },
      apply: (i, view) => {
        const flight = this.flights.get(i);
        // A settling camera keeps settling while the user already moves it.
        if (flight) flight.to = view;
        this.store.setView(view, i);
      },
      pickAt: (i, x, y, hovering) => this.pickAt(i, x, y, hovering),
      select: (pick) => {
        this.store.set('body' in pick ? { selected: pick.body, selectedStar: null } : { selected: null, selectedStar: pick.star });
      },
      visit: (body, pane) => { this.store.set({ selected: body, selectedStar: null }); void this.flyTo(portraitOf(body), { pane }); },
    };
  }

  /** Body, star, or the name of one under a point. */
  private pickAt(pane: number, x: number, y: number, hovering: boolean): Picked | null {
    const shown = this.shown[pane];
    if (!shown || shown.view.kind === 'galaxy') return null;
    const { ctx, projection } = shown;
    const label = this.overlay.placed.find((l) =>
      l.pane === pane && x >= l.x - 4 && x <= l.x + l.width + 4 && y >= l.y - 4 && y <= l.y + l.height + 4);
    const named = label && Object.values(BODIES).find((b) => b.name === label.text);
    if (named) return { body: named.id };
    if (label?.star) return { star: label.star };

    const body = stageOf(ctx) ? this.symbolicEarthAt(shown, x, y) : bodyUnder(ctx, x, y, (b) => project(projection, b.direction));
    if (body) return { body };
    if (!this.catalog) return null;
    const star = starUnder(
      ctx, this.catalog, x, y, hovering ? STAR_HOVER_PX : STAR_REACH_PX, (direction) => project(projection, direction),
      hovering ? STAR_HOVER_MAG : undefined,
    );
    return star < 0 ? null : { star: this.catalog.hip[star] };
  }

  private symbolicEarthAt({ ctx, projection }: Shown, x: number, y: number): BodyId | null {
    const stage = stageOf(ctx), at = stage && project(projection, directionTo(stage, [0, 0, 0]));
    return at && Math.hypot(at[0] - x, at[1] - y) < stage.globe / stage.perPx ? 'earth' : null;
  }

  /* ----------------------------------------------------------------- lifecycle */

  private readonly resize = (): void => {
    this.fitCanvas();
    // Resizing empties the canvas, and the browser shows it before the next animation frame.
    this.render();
  };

  private fitCanvas(): void {
    this.width = this.host.clientWidth;
    this.height = this.host.clientHeight;
    const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height);
    this.overlay.resize(this.width, this.height, ratio);
  }

  private readonly onContextLost = (event: Event): void => {
    // Without this the browser never gives the context back.
    event.preventDefault();
    this.contextLost = true;
  };

  private readonly onContextRestored = (): void => { this.contextLost = false; };

  dispose(): void {
    this.input.dispose();
    this.resizeObserver.disconnect();
    for (const i of [...this.flights.keys()]) this.endFlight(i);
    for (const layer of this.layers) layer.dispose?.();
    this.insetMask.dispose();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.overlay.canvas.remove();
  }
}

/** Says what is missing in words that make sense on screen. */
const needed = <T>(message: string, loading: Promise<T>): Promise<T> =>
  loading.catch((cause: unknown) => { throw new Error(message, { cause }); });

/**
 * A viewpoint's field of view is vertical. In tall panes (phones, columns) that would crop a globe or
 * a telescope view left and right, so there it is measured across the width instead. Wide views from
 * the ground keep their vertical angle: a landscape may be cropped.
 */
export function verticalFov(view: Viewpoint, fovDeg: number, aspect: number): number {
  if (aspect >= 1) return fovDeg;
  const across = 2 * Math.atan(Math.tan(fovDeg * DEG / 2) / aspect) / DEG;
  const weight = view.kind === 'surface' ? clamp((20 - fovDeg) / 15, 0, 1) : 1;
  return Math.min(120, fovDeg + (across - fovDeg) * weight);
}
