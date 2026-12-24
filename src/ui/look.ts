/** Controls for someone standing on the ground: where to look, and through what. */
import type { BodyId } from '../core/types';
import type { UiContext } from './context';
import { h, setAttr, setPressed, setText, uniqueId } from './dom';
import { formatAngle, logScale } from './format';
import { icon } from './icons';
import { activeView } from './observer';
import { toggleOutside } from './outside';
import { look } from './presets';
import { S } from './strings';

const zoomScale = logScale(0.3, 100);

const zoomLevel = (fovDeg: number): string =>
  fovDeg > 20 ? S.look.zoomLevels.eye : fovDeg > 4 ? S.look.zoomLevels.binoculars : S.look.zoomLevels.telescope;

/** Slider from wide-eyed on the left to a strong telescope on the right. */
export function createZoomSlider(ctx: UiContext): HTMLElement {
  const id = uniqueId('zoom');
  const value = h('output', { for: id });
  const input = h('input', { type: 'range', id, min: 0, max: 1, step: 0.005 }, {
    input: () => {
      const view = activeView(ctx.store.get());
      if (view.kind !== 'surface') return;
      void ctx.view.flyTo({ ...view, fovDeg: zoomScale.toValue(1 - Number(input.value)) }, { ms: 0 });
    },
  });
  const el = h('div', { class: 'zoom slider' }, {}, h('label', { for: id }, {}, S.look.zoom), input, value);
  ctx.onChange((state) => {
    const view = activeView(state);
    if (view.kind !== 'surface') return;
    const text = S.look.zoomValue(zoomLevel(view.fovDeg), formatAngle(view.fovDeg));
    setText(value, text);
    setAttr(input, 'aria-valuetext', text);
    const position = (1 - zoomScale.toFraction(view.fovDeg)).toFixed(3);
    if (document.activeElement !== input && input.value !== position) input.value = position;
  });
  return el;
}

export function flyToTrack(ctx: UiContext, body: BodyId): void {
  const view = activeView(ctx.store.get());
  if (view.kind === 'surface') void ctx.view.flyTo(look(view, { track: body }));
}

export function createLookStrip(ctx: UiContext): HTMLElement {
  const turn = (azDeg: number, altDeg: number) => () => {
    const view = activeView(ctx.store.get());
    if (view.kind === 'surface') void ctx.view.flyTo(look(view, { azDeg, altDeg }));
  };
  const button = (label: string, text: string, onClick: () => void): HTMLButtonElement =>
    h('button', { type: 'button', class: 'look-button', 'aria-label': label, title: label }, { click: onClick }, text);

  const follow = (body: BodyId): HTMLButtonElement => {
    const label = S.look.follow(S.theBody[body]);
    return h('button', { type: 'button', class: 'look-button follow', title: label }, {
      click: () => {
        const view = activeView(ctx.store.get());
        if (view.kind !== 'surface') return;
        if (view.track !== body) { flyToTrack(ctx, body); return; }
        const { track: _released, ...free } = view;
        ctx.store.setView(free);
      },
    }, h('span', { class: `dot dot-${body}` }), label);
  };
  const followers: Partial<Record<BodyId, HTMLButtonElement>> = {
    moon: follow('moon'), earth: follow('earth'), sun: follow('sun'),
  };

  const outside = h('button', { type: 'button', class: 'look-button', title: S.outside.enterHint, 'aria-label': S.outside.enter }, {
    click: () => { toggleOutside(ctx); },
  }, icon('globe'), h('span', { class: 'outside-text' }, {}, S.outside.enter));

  const el = h('div', { class: 'look-strip', role: 'group', 'aria-label': S.look.region, hidden: true }, {},
    outside,
    h('div', { class: 'compass' }, {},
      button(S.look.north, S.compassShort.north, turn(0, 25)),
      button(S.look.east, S.compassShort.east, turn(90, 25)),
      button(S.look.south, S.compassShort.south, turn(180, 25)),
      button(S.look.west, S.compassShort.west, turn(270, 25)),
      button(S.look.up, S.look.upShort, turn(0, 90))),
    ...Object.values(followers),
    createZoomSlider(ctx));

  ctx.onChange((state) => {
    const view = activeView(state);
    setAttr(el, 'hidden', view.kind !== 'surface');
    if (view.kind !== 'surface') return;
    setAttr(outside, 'hidden', view.body !== 'earth');
    // From the Moon one looks for the Earth, and the other way round.
    for (const [body, item] of Object.entries(followers)) {
      setAttr(item, 'hidden', view.body === body);
      setPressed(item, view.track === body);
    }
  });
  return el;
}

