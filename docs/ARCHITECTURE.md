# Architecture

A static web app: TypeScript, Three.js, Vite. No backend, no framework, no runtime requests to
third parties. Everything is driven by one plain state object (`SimState`), so a guided tour, the
UI, a shared link and a test all steer the simulation in the same way.

```
 ui/ ──┐                         ┌── astro/  (where is everything? pure functions, no graphics)
 tours/├──► core/store ──► render/ ──┤
 URL ──┘    (SimState)           └── data/   (stars, constellations, places, textures)
```

| Folder | Responsibility | May import |
|---|---|---|
| `src/core` | types, vectors, store, URL state | nothing |
| `src/astro` | positions, orientations, phases, eclipses, visibility. Wraps `astronomy-engine` | core |
| `src/data` | catalogues and assets, with loaders | core |
| `src/render` | Three.js scene, cameras, input | core, astro, data |
| `src/tours` | guided sequences (content + player) | core, astro, ui helpers |
| `src/ui` | panels and controls | core, astro, data, tours |

`src/core/types.ts` documents the frames and units. Read it first.

**Links are untrusted.** `src/core/url.ts` checks every field of a shared link. When you add a field to `SimState`,
add its check there, or links will silently drop it.

**One language per page load.** `src/core/i18n.ts` picks it from `?lang=`, the last choice or the browser, so any
module can hold translated constants. Switching reloads the page and keeps the state, which travels in the link.
Links name their language: place names from another one are looked up again by their coordinates (`localName()` in `src/ui`).

**Dates side by side.** All panes share one clock. A pane with `daysLater` shows another day; ask `paneTime(state, index)`
in the store for the moment that a pane shows, never `state.timeMs`.

**Flashing.** Standing under a daylit sky, days that pass faster than about two per second would flash. `stepsWholeDays()`
in the store then moves time in whole days. Keep this when you touch time or the sky: flashes can trigger seizures.

## Public APIs

### `src/astro/index.ts`
```ts
BODIES: Record<BodyId, BodyInfo>
bodyPosition(body, timeMs): Vec3                 // km, world frame, geometric
bodyOrientation(body, timeMs): Quat              // body-fixed -> world
orbitPath(body, timeMs, samples): Vec3[]         // one orbit around timeMs, relative to its parent
surfaceFrame(body: 'earth'|'moon', latDeg, lonDeg, timeMs):
  { positionKm: Vec3; east: Vec3; north: Vec3; up: Vec3 }        // world frame
directionToAzAlt(frame, dir: Vec3): { azDeg, altDeg }
skyPosition(body, observer: {body:'earth'|'moon', latDeg, lonDeg}, timeMs):
  { azDeg, altDeg, distanceKm, angularDiameterDeg }              // topocentric, no refraction
riseSet(body, {latDeg, lonDeg}, timeMs): { riseMs: number|null; transitMs: number|null; setMs: number|null; transitAltDeg: number|null }
moonPhase(timeMs): { angleDeg; illuminated: 0..1; name: MoonPhaseName; ageDays }
nextMoonPhase(targetAngleDeg: 0|90|180|270, fromMs, direction?: 1|-1): number
seasons(year): { marchEquinox, juneSolstice, septemberEquinox, decemberSolstice }  // ms
findEclipses(fromMs, count, direction?: 1|-1): EclipseEvent[]
  // published times; the renderer corrects for aberration, so the picture matches within seconds
  // { type:'solar'|'lunar', kind:'total'|'annular'|'partial'|'penumbral', peakMs, greatest?: {latDeg, lonDeg}, obscuration }
localSolarEclipse({latDeg, lonDeg}, fromMs): { kind, startMs, peakMs, endMs, obscuration, sunAltDeg, totalStartMs?, totalEndMs? }
orbitState(body: 'earth'|'moon', timeMs): { distanceKm; speedKmS; eccentricity;
  nearest: { ms; km }; farthest: { ms; km };                     // the closest in time, past or future
  position: number }                                             // 0 = nearest point, 0.5 = farthest, 1 = nearest again
tideState(timeMs): { moon; sun; combined; phase; distance; kind: 'spring'|'neap'|'between' }
  // tide-raising strength, mean Moon = 1. combined = moon and sun together; phase and distance = the part of its
  // departure from the average that comes from each cause
sunlight(latDeg, timeMs): { wattsPerM2; distanceFactor; dayLengthHours; noonAltDeg }
  // daily mean above the air; distanceFactor = 1 at the mean distance, 1.034 in January, 0.967 in July
nightOf(latDeg, timeMs): { darkHours; midnight: Vec3; halfAngle }  // dark = Sun 12 degrees or more below the horizon
skyOfNight(latDeg, timeMs): { seen; byDay; never }                // shares of the whole sky during the night of that date
starVisibility(decDeg, latDeg): 'always' | 'rises-and-sets' | 'never'
visibleSkyFraction(latDeg): { always; sometimes; never }         // fractions of the whole celestial sphere
```

### `src/data/index.ts`
```ts
loadStars(): Promise<StarCatalog>
  // { count; directions: Float32Array (xyz, world frame); magnitudes: Float32Array;
  //   colorIndex: Float32Array (B-V); names: { index: number; name: string }[];
  //   distancesLy: Float32Array (always > 0); distanceQuality: Uint8Array (0 good, 1 rough, 2 unknown, a guess);
  //   hip: Uint32Array (Hipparcos numbers); designations: (string | null)[] (such as "Epsilon Eridani") }
  // sorted bright -> faint
starIndexByHip(catalog, hip): number                              // -1 when missing
starName(catalog, index): string                                  // proper name, else designation, else "HIP 12345"
loadConstellations(): Promise<Constellation[]>
  // { id; name; lines: Vec3[][] (unit, world frame); center: Vec3 }
loadTideRecord(): Promise<{ station: string; latDeg; lonDeg; days: { ms: number; rangeM: number | null }[] }>
  // measured difference between high and low water, one year, NOAA
searchSky(query, limit?): Promise<SkyMatch[]>                     // stars and constellations; any language, accents optional
PLACES: Place[];  searchPlaces(query, limit?): Place[]
MOON_SITES: { name; latDeg; lonDeg }[]
TEXTURES: { earthDay, earthNight, earthClouds, moon, sun, mercury, ..., saturnRing, milkyWay }  // URLs
```

### `src/render/index.ts`
```ts
class View3D {
  constructor(host: HTMLElement, store: Store)
  readonly ready: Promise<void>                  // first frame with all assets on screen; rejects if the
                                                 // stars cannot be loaded (drawing carries on)
  render(): void                                 // called once per animation frame
  flyTo(view: Viewpoint, opts?: { pane?: number; ms?: number }): Promise<void>
  highlightConstellation(id: string | null): void
  locate(target: { star: number } | { constellation: string }, pane?, marginPx?): TargetSpot | null
                                                 // where it is on screen, or which way to turn
  dispose(): void
}
```
Each pane is drawn with a scissor viewport on one canvas. Things in the scene are `SceneLayer`s
(`src/render/layer.ts`), which is the extension point for anything new you want to draw.

**Precision.** Positions span 1 m to 10¹⁰ km. The camera therefore always sits at the origin:
layers subtract `ctx.cameraKm` in double precision and hand small floats to the GPU, with a
logarithmic depth buffer.

### `src/tours/index.ts`
```ts
TOURS: Tour[]
class TourPlayer { constructor(store: Store, view: View3D); start(tourId, step?); next(); previous(); goTo(i); stop();
  readonly current: { tour: Tour; index: number } | null; subscribe(fn): () => void }
```

### `src/ui/index.ts`
```ts
mountUI(root: HTMLElement, deps: { store: Store; view: View3D; player: TourPlayer }): void
```
