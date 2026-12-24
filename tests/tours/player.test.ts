import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defaultState, Store } from '../../src/core/store';
import type { OrbitView, Tour, Viewpoint } from '../../src/core/types';
import { TourPlayer, type CameraPilot } from '../../src/tours/player';

const orbit = (azimuthDeg: number): OrbitView =>
  ({ kind: 'orbit', target: 'earth', distanceKm: 30_000, azimuthDeg, elevationDeg: 0, frame: 'sun', fovDeg: 45 });

const tour: Tour = {
  id: 't', title: 'T', summary: '', minutes: 1,
  steps: [
    { title: 'still', text: '', time: '2027-01-01T00:00:00Z', panes: [{ id: 'a', view: orbit(1) }], layers: { ecliptic: true } },
    { title: 'forwards', text: '', rate: 3600, playing: true, stopAt: '2027-01-01T06:00:00Z' },
    { title: 'inherits the end', text: '', highlight: 'Ori', panes: [{ id: 'a', view: orbit(3) }], bodyScale: 5 },
    { title: 'backwards', text: '', rate: -3600, playing: true, stopAt: '2027-01-01T03:00:00Z', layout: 'columns',
      panes: [{ id: 'a', view: orbit(4) }, { id: 'b', view: orbit(5) }] },
  ],
};
const other: Tour = { ...tour, id: 'other' };

let store: Store;
let pointedAt: string | null;
let flights: { view: Viewpoint; pane: number; ms: number; arrive: () => void }[];
let player: TourPlayer;

/** Lets promises and timers settle. */
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const arriveAll = async () => { for (const f of flights.splice(0)) f.arrive(); await settle(); };
const run = (realMs: number) => { for (let t = 0; t < realMs; t += 16) store.tick(16); };

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-05-05T12:00:00Z') });
  store = new Store({ ...defaultState(), timeMs: Date.parse('2020-02-02T00:00:00Z'), playing: false, selected: 'mars' });
  flights = [];
  pointedAt = null;
  const view: CameraPilot = {
    flyTo: (target, { pane = 0, ms = 1500 } = {}) => new Promise((resolve) => {
      flights.push({ view: target, pane, ms, arrive: () => { store.setView(target, pane); resolve(); } });
    }),
    highlightConstellation: (id) => { pointedAt = id; },
  };
  player = new TourPlayer(store, view, [tour, other]);
});
afterEach(() => { vi.useRealTimers(); });

test('applies a step and flies the camera there', async () => {
  player.start('t');
  expect(player.current).toEqual({ tour, index: 0 });
  expect(store.get().timeMs).toBe(Date.parse('2027-01-01T00:00:00Z'));
  expect(store.get().layers.ecliptic).toBe(true);
  expect(flights).toMatchObject([{ view: orbit(1), pane: 0, ms: 1500 }]);
  await arriveAll();
  expect(store.get().panes[0]!.view).toEqual(orbit(1));
  expect(store.get().playing).toBe(false);
});

test('the clock waits for the camera and pauses exactly at stopAt', async () => {
  player.start('t', 1);
  expect(store.get().playing).toBe(false);
  await arriveAll();
  expect(store.get().playing).toBe(true);
  run(10_000);
  expect(store.get()).toMatchObject({ playing: false, timeMs: Date.parse('2027-01-01T06:00:00Z') });
  store.set({ playing: true });
  run(1000);
  expect(store.get().playing).toBe(true);
  expect(store.get().timeMs).toBeGreaterThan(Date.parse('2027-01-01T06:30:00Z'));
});

test('honours stopAt when time runs backwards', async () => {
  player.start('t', 3);
  await arriveAll();
  run(10_000);
  expect(store.get()).toMatchObject({ playing: false, timeMs: Date.parse('2027-01-01T03:00:00Z') });
});

test('dragging the time slider past stopAt is not undone', async () => {
  player.start('t', 1);
  await arriveAll();
  const later = Date.parse('2027-02-01T00:00:00Z');
  store.set({ timeMs: later });
  expect(store.get()).toMatchObject({ playing: true, timeMs: later });
});

test('a flight that never reports back does not block the clock', async () => {
  player.start('t', 1);
  await settle(2100);
  expect(store.get().playing).toBe(true);
});

test('jumping around quickly: only the last step counts', async () => {
  player.start('t', 1);
  player.goTo(3);
  player.goTo(2);
  await arriveAll();
  await settle(5000);
  expect(player.current!.index).toBe(2);
  expect(store.get()).toMatchObject({ playing: false, bodyScale: 5, layout: 'single', timeMs: Date.parse('2027-01-01T06:00:00Z') });
  expect(store.get().panes).toHaveLength(1);
});

test('a step looks the same from both sides, whatever the reader did', async () => {
  const visit = async (go: () => void) => { go(); await arriveAll(); return store.get(); };
  await visit(() => player.start('t', 1));
  const fromBefore = await visit(() => player.next());
  await visit(() => player.next());
  store.setLayers({ stars: false });
  store.setView(orbit(99));
  store.set({ bodyScale: 40, rate: 7 });
  expect(await visit(() => player.previous())).toEqual(fromBefore);
  expect(await visit(() => player.goTo(2))).toEqual(fromBefore);
});

test('stays inside the tour', async () => {
  player.start('t', 99);
  expect(player.current!.index).toBe(3);
  player.next();
  expect(player.current!.index).toBe(3);
  player.goTo(-5);
  player.previous();
  expect(player.current!.index).toBe(0);
  expect(() => { player.start('nope'); }).toThrow(/nope/);
});

test('stop gives back free exploration, also after switching tours', async () => {
  const before = store.get();
  player.start('t', 1);
  await arriveAll();
  player.start('other', 3);
  player.stop();
  expect(player.current).toBeNull();
  await arriveAll();
  await settle(5000);
  expect(store.get()).toEqual(before);
});

test('a live clock is live again after the tour', async () => {
  store.set({ timeMs: Date.now(), playing: true, rate: 1 });
  player.start('t');
  await settle(600_000);
  player.stop();
  expect(store.get()).toMatchObject({ playing: true, rate: 1, timeMs: Date.now() });
});

test('tells listeners about every step and about the end', () => {
  const seen: (number | null)[] = [];
  const unsubscribe = player.subscribe(() => { seen.push(player.current?.index ?? null); });
  player.start('t');
  player.next();
  player.stop();
  unsubscribe();
  player.start('t');
  expect(seen).toEqual([0, 1, null]);
});

test('a highlight lasts for its own step only', () => {
  player.start('t', 2);
  expect(pointedAt).toBe('Ori');
  player.next();
  expect(pointedAt).toBeNull();
  player.previous();
  expect(pointedAt).toBe('Ori');
  player.stop();
  expect(pointedAt).toBeNull();
});
