import { h, s, setAttr, uniqueId } from './dom';

export interface Tick { fraction: number; label?: string; strong?: boolean }

/**
 * A slider drawn as an engraved scale with a needle. A native range input underneath provides
 * keyboard control and screen reader support; pointer input is handled here because some touch
 * browsers only react when the tiny thumb itself is grabbed.
 */
export function createRuler(options: {
  label: string; hint: string; onInput(fraction: number): void;
  /** Keyboard step and page step, as fractions. */
  step: number;
}) {
  const id = uniqueId('ruler');
  const input = h('input', {
    type: 'range', id, min: 0, max: 1, step: 'any', 'aria-label': options.label, class: 'ruler-input',
  }, {
    keydown: (event) => {
      const big = options.step * 6;
      const moves: Record<string, number> = {
        ArrowLeft: -options.step, ArrowDown: -options.step, ArrowRight: options.step, ArrowUp: options.step,
        PageDown: -big, PageUp: big,
      };
      const now = Number(input.value);
      const target = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : now + (moves[event.key] ?? NaN);
      if (Number.isNaN(target)) return;
      event.preventDefault();
      options.onInput(Math.min(1, Math.max(0, target)));
    },
    // Assistive technology changes the value without any key press.
    input: () => { options.onInput(Number(input.value)); },
  });
  const needle = h('div', { class: 'ruler-needle' });
  const band = h('div', { class: 'ruler-band' });
  const marks = s('svg', { class: 'ruler-marks', 'aria-hidden': 'true' });
  const labels = h('div', { class: 'ruler-labels', 'aria-hidden': 'true' });

  const el = h('div', { class: 'ruler', title: options.hint }, {
    pointerdown: (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      el.setPointerCapture(event.pointerId);
      input.focus({ preventScroll: true });
      seek(event);
    },
    pointermove: (event) => { if (el.hasPointerCapture(event.pointerId)) seek(event); },
  }, band, marks, labels, input, needle);

  function seek(event: PointerEvent): void {
    const box = el.getBoundingClientRect();
    options.onInput(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)));
  }

  return {
    el,
    setValue(fraction: number, text: string): void {
      // Fine enough to tell 23:59 from midnight on the scale of a year.
      const value = fraction.toFixed(7);
      if (input.value !== value) input.value = value;
      setAttr(input, 'aria-valuetext', text);
      const position = `${(fraction * 100).toFixed(2)}%`;
      if (needle.style.left !== position) needle.style.left = position;
    },
    setHint(hint: string): void { setAttr(el, 'title', hint); },
    setBand(background: string): void { if (band.style.background !== background) band.style.background = background; },
    setMarks(ticks: Tick[], dots: number[] = []): void {
      const at = (fraction: number): string => `${(fraction * 100).toFixed(3)}%`;
      marks.replaceChildren(
        ...ticks.map(({ fraction, label, strong }) => s('line', {
          x1: at(fraction), x2: at(fraction), y1: 10, y2: label || strong ? 17 : 14,
        })),
        ...dots.map((fraction) => s('circle', { cx: at(fraction), cy: 4, r: 3 })),
      );
      labels.replaceChildren(...ticks.filter((t) => t.label).map(({ fraction, label }) => {
        const text = h('span', {}, {}, label);
        text.style.left = at(fraction);
        return text;
      }));
    },
  };
}
