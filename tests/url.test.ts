import { describe, expect, it } from 'vitest';
import { defaultState, MAX_TIME, Store } from '../src/core/store';
import { decodeState, encodeState } from '../src/core/url';

const link = (value: unknown) => '#s=' + encodeURIComponent(JSON.stringify(value));

describe('shareable links', () => {
  it('round-trips the state', () => {
    const state = defaultState();
    expect(decodeState(encodeState(state))).toEqual(state);
  });
  it('rejects malformed links instead of crashing', () => {
    for (const hash of ['', '#', '#s=', '#s=%', '#s=null', '#s=[]x', link({ timeMs: 'soon' }), link({ rate: 'fast' }),
      link({ panes: [] }), link({ panes: [{ id: 'a', view: { kind: 'evil' } }] }), link({ panes: [null] })]) {
      expect(decodeState(hash), hash).toBeNull();
    }
  });
  it('clamps values that are out of range', () => {
    expect(decodeState(link({ timeMs: 1e18 }))!.timeMs).toBe(MAX_TIME);
    expect(decodeState(link({ panes: defaultState().panes, activePane: 9 }))!.activePane).toBe(0);
  });
});

describe('store', () => {
  it('advances time at the chosen rate, only while playing', () => {
    const store = new Store({ ...defaultState(), timeMs: 0, rate: 60, playing: true });
    store.tick(1000);
    expect(store.get().timeMs).toBe(60_000);
    store.set({ playing: false });
    store.tick(1000);
    expect(store.get().timeMs).toBe(60_000);
  });
});
