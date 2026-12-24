import { describe, expect, it } from 'vitest';
import { BODIES } from '../src/astro';
import { defaultState, MAX_TIME, stepsWholeDays, Store } from '../src/core/store';
import { BODY_IDS, type BodyId, type SimState, type SurfaceView, type Viewpoint } from '../src/core/types';
import { decodeState, encodeState } from '../src/core/url';

const radii = Object.fromEntries(BODY_IDS.map((id) => [id, BODIES[id].radiusKm])) as Record<BodyId, number>;
const translated = () => 'translated';
const link = (value: unknown) => '#s=' + encodeURIComponent(JSON.stringify(value));
const decode = (value: unknown) => decodeState(link(value), radii, translated);

const zurich: SurfaceView = {
  kind: 'surface', body: 'earth', latDeg: 47.4, lonDeg: 8.5, placeName: 'Zurich', lookAzDeg: 180, lookAltDeg: 30, fovDeg: 60,
};
const orbit = defaultState().panes[0]!.view;
const views: Viewpoint[] = [
  orbit, zurich, { ...zurich, track: 'moon' },
  { kind: 'free', positionKm: [1e8, 5, -3], orientation: [0, 0, 0, 1], fovDeg: 50 },
  { kind: 'galaxy', distanceLy: 100_000, azimuthDeg: 10, elevationDeg: 40, fovDeg: 50 },
  {
    kind: 'stars', latDeg: 47.4, lonDeg: 8.5, placeName: 'Zurich', arrangement: 'space', colorBy: 'now', frame: 'stars',
    distanceLy: 3000, azimuthDeg: 20, elevationDeg: 15, fovDeg: 45,
  },
];
const withView = (view: unknown) => ({ panes: [{ id: 'main', view }] });

describe('shareable links', () => {
  it('round-trip every kind of view', () => {
    for (const view of views) {
      const state: SimState = { ...defaultState(), panes: [{ id: 'main', title: 'Hi', view, layers: { ground: false }, daysLater: 183 }] };
      expect(decodeState(encodeState(state), radii, translated)).toEqual(state);
    }
  });

  it('are rejected when a value has the wrong type', () => {
    for (const hash of ['', '#', '#s=', '#s=%', '#s=null', '#s=[]', '#s=[]x']) expect(decodeState(hash, radii, translated), hash).toBeNull();
    const bad: unknown[] = [
      { timeMs: 'soon' }, { timeMs: null }, { rate: 'fast' }, { bodyScale: 'big' }, { selected: 'pluto' }, { playing: 1 },
      { layers: { stars: 'yes' } }, { panes: [] }, { panes: [null] }, { panes: Array(9).fill({ id: 'a', view: orbit }) },
      withView(undefined), withView({ kind: 'evil', fovDeg: 40 }), withView({ kind: 'orbit' }),
      withView({ ...orbit, target: 'pluto' }), withView({ ...orbit, distanceKm: undefined }),
      withView({ ...zurich, body: 'pluto' }), withView({ ...zurich, track: 'pluto' }), withView({ ...zurich, latDeg: null }),
      withView({ kind: 'free', fovDeg: 50 }), withView({ ...views[3], orientation: [0, 0, 0, 0] }),
      withView({ ...views[3], positionKm: [1, 2] }), withView({ ...views[5], arrangement: 'cube' }), { selectedStar: 'Vega' },
      { lang: 1 },
    ];
    for (const value of bad) expect(decode(value), JSON.stringify(value)).toBeNull();
  });

  it('bring numbers back into range', () => {
    expect(decode({ timeMs: 1e18 })!.timeMs).toBe(MAX_TIME);
    expect(decode({ ...withView(orbit), activePane: 9, layout: 'columns' })).toMatchObject({ activePane: 0, layout: 'single' });
    expect(decode({ activePane: 3 })).toEqual({});
    expect(decode(withView({ ...zurich, latDeg: 999, lonDeg: 1e9, fovDeg: 1e-9 }))!.panes![0]!.view)
      .toMatchObject({ latDeg: 90, fovDeg: 0.3, lonDeg: 1e9 % 360 - 360 * Math.round((1e9 % 360) / 360) });
    const inside = decode(withView({ ...orbit, target: 'jupiter', distanceKm: -5 }))!.panes![0]!.view;
    expect(inside.kind === 'orbit' && inside.distanceKm).toBeGreaterThan(radii.jupiter);
  });

  it('select a body or a star, never both', () => {
    expect(decode({ selected: 'mars', selectedStar: 91262 })).toEqual({ selected: null, selectedStar: 91262 });
  });

  it('from another language get the names of ours, and lose their titles', () => {
    const panes = [{ id: 'main', title: 'Zurich (sud)', view: zurich }, { id: 'pane-1', title: 'Vu de loin', view: orbit }];
    const read = (lang?: string) => decode({ panes, lang })!.panes;
    expect(read('fr')).toEqual([{ id: 'main', view: { ...zurich, placeName: 'translated' } }, { id: 'pane-1', view: orbit }]);
    expect(read('en')).toEqual(panes);
    expect(read()).toEqual(panes);
  });

  it('ignore fields nobody knows', () => {
    expect(decode({ evil: 1, layers: { evil: true, stars: false } })!.layers).not.toHaveProperty('evil');
  });
});

describe('the clock', () => {
  const make = (patch: Partial<SimState>) => new Store({ ...defaultState(), timeMs: 0, playing: true, ...patch });

  it('advances at the chosen rate, only while playing', () => {
    const store = make({ rate: 60 });
    store.tick(1000);
    expect(store.get().timeMs).toBe(60_000);
    store.set({ playing: false });
    store.tick(1000);
    expect(store.get().timeMs).toBe(60_000);
  });

  it('moves in whole days under a fast daylight sky, at the right average speed', () => {
    for (const direction of [1, -1]) {
      const store = make({ rate: direction * 604_800, panes: [{ id: 'main', view: zurich }] });
      for (let i = 0; i < 600; i++) {
        store.tick(1000 / 60);
        expect(Math.abs(store.get().timeMs % 86_400_000)).toBe(0);
      }
      expect(Math.abs(store.get().timeMs / 86_400_000 - direction * 70)).toBeLessThanOrEqual(1);
    }
  });

  it('flows smoothly where nothing flashes', () => {
    const fast = { ...defaultState(), rate: 604_800 };
    expect(stepsWholeDays(fast)).toBe(true); // so close, the spinning Earth would flicker
    const moonAndEarth = { ...fast.panes[0]!.view, distanceKm: 1_150_000 };
    expect(stepsWholeDays({ ...fast, ...withView(moonAndEarth) } as typeof fast)).toBe(false);
    const ground = { ...fast, panes: [{ id: 'main', view: zurich }] };
    expect(stepsWholeDays(ground)).toBe(true);
    expect(stepsWholeDays({ ...fast, ...withView(views.find((view) => view.kind === 'stars')) } as typeof fast)).toBe(true); // the horizon would whirl
    expect(stepsWholeDays({ ...ground, rate: 86_400 })).toBe(false);
    expect(stepsWholeDays({ ...ground, layers: { ...ground.layers, atmosphere: false } })).toBe(false);
  });
});
