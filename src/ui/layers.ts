import type { Layers } from '../core/types';
import type { State, UiContext } from './context';
import { h, setAttr, setText, uniqueId } from './dom';
import { formatNumber, logScale } from './format';
import type { Panel } from './panels';
import { S } from './strings';

const GROUPS: Record<keyof typeof S.layers.groups, (keyof Layers)[]> = {
  sky: ['stars', 'starNames', 'constellationLines', 'constellationNames', 'milkyWay'],
  guides: ['ecliptic', 'equatorialGrid'],
  ground: ['atmosphere', 'ground', 'horizonGrid', 'starTrails'],
  space: ['orbits', 'bodyLabels', 'orbitMarks', 'shadowCones', 'earthAxis', 'tides'],
};

/** The engine enlarges planets up to this, the Sun, the Earth and the Moon less (render/solid/scale.ts). */
const sizeScale = logScale(1, 1500);

/** What the active view shows: the common setting unless that view has its own. */
export const layerShown = (state: State, layer: keyof Layers): boolean =>
  state.panes[state.activePane]?.layers?.[layer] ?? state.layers[layer];

/** Switches a layer everywhere. Settings that single views had of their own give way to the visitor's wish. */
export function toggleLayer(ctx: UiContext, layer: keyof Layers): void {
  const state = ctx.store.get();
  const on = !layerShown(state, layer);
  ctx.store.set({
    layers: { ...state.layers, [layer]: on },
    panes: state.panes.map((pane) => {
      if (pane.layers?.[layer] === undefined) return pane;
      const { [layer]: _overruled, ...rest } = pane.layers;
      return { ...pane, layers: rest };
    }),
  });
}

export function createLayersPanel(ctx: UiContext): Panel {
  const groups = (Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((group) =>
    h('fieldset', {}, {}, h('legend', {}, {}, S.layers.groups[group]), ...GROUPS[group].map((layer) => {
      const [name, explanation] = S.layers.items[layer];
      const input = h('input', { type: 'checkbox', role: 'switch' }, { change: () => { toggleLayer(ctx, layer); } });
      ctx.onChange((state) => {
        const on = layerShown(state, layer);
        if (input.checked !== on) input.checked = on;
      });
      return h('label', { class: 'switch' }, {},
        h('span', {}, {}, name, explanation && h('small', {}, {}, explanation)), input);
    })));
  return { title: S.layers.title, body: h('div', {}, {}, ...groups, sizeSlider(ctx)) };
}

function sizeSlider(ctx: UiContext): HTMLElement {
  const id = uniqueId('size');
  const value = h('output', { for: id });
  const hint = h('p', { class: 'note' });
  const input = h('input', { type: 'range', id, min: 0, max: 1, step: 0.01 }, {
    input: () => {
      const scale = sizeScale.toValue(Number(input.value));
      // Round, so the label states exactly what is drawn.
      ctx.store.set({ bodyScale: scale < 10 ? Math.round(scale * 2) / 2 : Number(scale.toPrecision(2)) });
    },
  });
  ctx.onChange(({ bodyScale }) => {
    const text = bodyScale === 1 ? S.layers.sizeTrue : S.layers.sizeScaled(formatNumber(bodyScale));
    setText(value, text);
    setText(hint, bodyScale === 1 ? S.layers.sizeHintTrue : S.layers.sizeHintScaled);
    setAttr(input, 'aria-valuetext', text);
    const position = sizeScale.toFraction(bodyScale).toFixed(2);
    if (document.activeElement !== input && input.value !== position) input.value = position;
  });
  return h('div', { class: 'slider size' }, {}, h('label', { for: id }, {}, S.layers.size), input, value, hint);
}
