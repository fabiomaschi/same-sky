/**
 * Lines over one year, one value a day, on a single scale. The chart is also a way to travel: it marks the date of the
 * clock, and a click or the arrow keys go to another day. The legend shows the values of that day, or of the day under
 * the pointer, and switches lines on and off.
 */
import { h, s, setAttr, setPressed, setText } from './dom';

export interface Series {
  id: string;
  name: string;
  color: string;
  /** Measurements are dots, everything computed is a line. */
  mark: 'line' | 'dashed' | 'dots';
  /** Hidden until the visitor switches it on. */
  off?: boolean;
}

export interface YearChartOptions {
  label: string;
  series: readonly Series[];
  min: number;
  max: number;
  ticks: readonly { value: number; label: string }[];
  format(value: number): string;
  /** Text for a value that does not exist, e.g. a year without measurements. */
  missing: string;
  onPick(timeMs: number): void;
}

export interface YearData {
  /** Noon of every day. */
  days: readonly number[];
  values: Record<string, readonly (number | null)[]>;
  months: readonly { fraction: number; label: string }[];
}

const WIDTH = 1000, HEIGHT = 400;

export function createYearChart(options: YearChartOptions) {
  const y = (value: number): number => HEIGHT * (1 - (value - options.min) / (options.max - options.min));
  const visible = new Set(options.series.filter(({ off }) => !off).map(({ id }) => id));
  let data: YearData = { days: [], values: {}, months: [] };
  let nowIndex = 0;
  let hovered: number | null = null;

  const lines = options.series.map((series) => {
    const path = s('path', { class: `chart-${series.mark}`, 'vector-effect': 'non-scaling-stroke' });
    path.style.stroke = series.color;
    const swatch = h('span', { class: `chart-key chart-key-${series.mark}` });
    swatch.style.setProperty('--series', series.color);
    const value = h('span', { class: 'chart-value' });
    const button = h('button', { type: 'button', class: 'chart-series' }, {
      click: () => {
        if (!visible.delete(series.id)) visible.add(series.id);
        draw();
      },
    }, swatch, h('span', { class: 'chart-name' }, {}, series.name), value);
    return { ...series, path, button, value };
  });

  const nowLine = h('div', { class: 'chart-now' }), hoverLine = h('div', { class: 'chart-hover', hidden: true });
  const months = h('div', { class: 'chart-months', 'aria-hidden': 'true' });
  const date = h('p', { class: 'chart-date' });
  const plot = h('div', { class: 'chart-plot', role: 'slider', tabindex: 0, 'aria-label': options.label, 'aria-valuemin': 1 }, {
    pointermove: (event) => { hover(indexAt(event)); },
    pointerleave: () => { hover(null); },
    click: (event) => { pick(indexAt(event)); },
    keydown: (event) => {
      const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -30, PageUp: 30, Home: -Infinity, End: Infinity }[event.key];
      if (step === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      pick(nowIndex + step);
    },
  },
  s('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    ...options.ticks.map(({ value }) => s('line', {
      x1: 0, x2: WIDTH, y1: y(value), y2: y(value), class: value === 0 ? 'chart-grid is-zero' : 'chart-grid', 'vector-effect': 'non-scaling-stroke',
    })),
    ...lines.map(({ path }) => path)),
  nowLine, hoverLine);

  const scale = h('div', { class: 'chart-scale', 'aria-hidden': 'true' }, {}, ...options.ticks.map(({ value, label }) => {
    const text = h('span', {}, {}, label);
    text.style.top = `${(100 * y(value) / HEIGHT).toFixed(1)}%`;
    return text;
  }));

  const last = (): number => data.days.length - 1;
  const at = (index: number): string => `${(100 * index / Math.max(1, last())).toFixed(3)}%`;
  function indexAt(event: MouseEvent): number {
    const box = plot.getBoundingClientRect();
    return Math.min(last(), Math.max(0, Math.round((event.clientX - box.left) / box.width * last())));
  }
  function pick(index: number): void {
    const timeMs = data.days[Math.min(last(), Math.max(0, index))];
    if (timeMs !== undefined) options.onPick(timeMs);
  }
  function hover(index: number | null): void {
    hovered = index;
    hoverLine.hidden = index === null;
    if (index !== null) hoverLine.style.left = at(index);
    read();
  }

  let formatDay: (timeMs: number) => string = String;
  /** The values of the day under the pointer, or of the clock. */
  function read(): void {
    const index = hovered ?? nowIndex, timeMs = data.days[index];
    if (timeMs === undefined) return;
    setText(date, formatDay(timeMs));
    const texts = lines.map((line) => {
      const value = data.values[line.id]?.[index];
      const text = value === null || value === undefined ? options.missing : options.format(value);
      setText(line.value, text);
      return `${line.name}: ${text}`;
    });
    if (hovered !== null) return;
    setAttr(plot, 'aria-valuenow', index + 1);
    setAttr(plot, 'aria-valuetext', [formatDay(timeMs), ...texts.filter((_, i) => visible.has(lines[i]!.id))].join(', '));
  }

  function draw(): void {
    for (const { id, path, mark, button } of lines) {
      setPressed(button, visible.has(id));
      setAttr(path, 'visibility', visible.has(id) ? undefined : 'hidden');
      let pen = 'M';
      const d = (data.values[id] ?? []).map((value, i) => {
        if (value === null) { pen = 'M'; return ''; }
        const point = `${(WIDTH * i / Math.max(1, last())).toFixed(1)} ${y(value).toFixed(1)}`;
        // A line of no length with round ends is a dot that keeps its shape when the chart is stretched.
        if (mark === 'dots') return `M${point}h0`;
        const segment = pen + point;
        pen = 'L';
        return segment;
      });
      setAttr(path, 'd', d.join(''));
    }
  }

  return {
    el: h('div', { class: 'chart' }, {},
      date, h('div', { class: 'chart-legend' }, {}, ...lines.map(({ button }) => button)),
      h('div', { class: 'chart-area' }, {}, scale, plot, months)),
    setData(next: YearData, dayText: (timeMs: number) => string): void {
      data = next;
      formatDay = dayText;
      setAttr(plot, 'aria-valuemax', data.days.length);
      months.replaceChildren(...data.months.map(({ fraction, label }) => {
        const text = h('span', {}, {}, label);
        text.style.left = `${(100 * fraction).toFixed(2)}%`;
        return text;
      }));
      draw();
      read();
    },
    /** The day of the clock, counted from 0. */
    setNow(index: number): void {
      if (index === nowIndex && nowLine.style.left) return;
      nowIndex = index;
      nowLine.style.left = at(index);
      read();
    },
  };
}
