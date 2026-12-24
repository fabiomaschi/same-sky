/** Rules that every tour must follow. A new tour in TOURS is checked automatically. */
import { describe, expect, test } from 'vitest';
import { defaultState, MAX_TIME, MIN_TIME } from '../../src/core/store';
import { BODY_IDS, DEFAULT_LAYERS, type Viewpoint } from '../../src/core/types';
import { TOURS } from '../../src/tours';
import { splitParagraphs } from '../../src/tours/format';
import { resolveStep } from '../../src/tours/resolve';

const LIMITS = { title: 40, text: 480, question: 110, option: 70, feedback: 130, longestRunS: 25 };
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

function checkView(view: Viewpoint): void {
  expect(view.fovDeg).toBeGreaterThanOrEqual(0.3);
  expect(view.fovDeg).toBeLessThanOrEqual(100);
  if (view.kind === 'orbit') {
    expect(BODY_IDS).toContain(view.target);
    expect(view.distanceKm).toBeGreaterThan(2000);
    expect(Math.abs(view.elevationDeg)).toBeLessThanOrEqual(90);
  } else if (view.kind === 'surface') {
    expect(Math.abs(view.latDeg)).toBeLessThanOrEqual(90);
    expect(Math.abs(view.lonDeg)).toBeLessThanOrEqual(180);
    expect(Math.abs(view.lookAltDeg)).toBeLessThanOrEqual(90);
    expect(view.placeName).not.toBe('');
  }
}

test('ids are unique', () => {
  expect(new Set(TOURS.map((t) => t.id)).size).toBe(TOURS.length);
});

describe.each(TOURS)('$id', (tour) => {
  test('starts from a complete picture', () => {
    const first = tour.steps[0]!;
    expect(first.time).toBeDefined();
    expect(first.panes).toBeDefined();
    expect(tour.summary).not.toBe('');
    expect(tour.minutes).toBeGreaterThan(0);
  });

  test.each(tour.steps.map((step, index) => ({ index, title: step.title, step })))('$index $title', ({ index, step }) => {
    expect(step.title.length).toBeLessThanOrEqual(LIMITS.title);
    expect(step.text.length).toBeLessThanOrEqual(LIMITS.text);
    expect(splitParagraphs(step.text).length).toBeLessThanOrEqual(3);
    expect((step.text.match(/\*\*/g) ?? []).length % 2, 'unbalanced **').toBe(0);
    for (const date of [step.time, step.stopAt]) if (date !== undefined) expect(date).toMatch(ISO_UTC);
    for (const layer of Object.keys(step.layers ?? {})) expect(DEFAULT_LAYERS).toHaveProperty(layer);

    const resolved = resolveStep(tour, index, defaultState());
    expect(resolved.timeMs).toBeGreaterThan(MIN_TIME);
    expect(resolved.timeMs).toBeLessThan(MAX_TIME);
    expect(resolved.panes.length).toBeLessThanOrEqual(3);
    if (resolved.layout === 'single') expect(resolved.panes).toHaveLength(1);
    if (resolved.layout === 'inset') expect(resolved.panes).toHaveLength(2);
    if (resolved.layout === 'columns') expect(resolved.panes.length).toBeGreaterThan(1);
    expect(new Set(resolved.panes.map((p) => p.id)).size).toBe(resolved.panes.length);
    for (const { title, view } of resolved.panes) {
      checkView(view);
      // Otherwise the UI assumes that the reader moved this view elsewhere, and drops the title.
      if (view.kind === 'surface' && title !== undefined) expect(title).toContain(view.placeName);
    }
    if (resolved.panes.length > 1) for (const pane of resolved.panes.slice(1)) expect(pane.title).toBeTruthy();

    if (resolved.stopAtMs === null) {
      expect(resolved.playing, 'a running step needs stopAt').toBe(false);
    } else {
      expect(resolved.playing, 'stopAt needs playing').toBe(true);
      const seconds = (resolved.stopAtMs - resolved.timeMs) / 1000 / resolved.rate;
      expect(seconds, 'stopAt must lie ahead').toBeGreaterThan(2);
      expect(seconds).toBeLessThanOrEqual(LIMITS.longestRunS);
    }

    if (step.quiz) {
      const { question, options } = step.quiz;
      expect(question.length).toBeLessThanOrEqual(LIMITS.question);
      expect(options.length).toBeGreaterThanOrEqual(2);
      expect(options.length).toBeLessThanOrEqual(4);
      expect(options.filter((o) => o.correct)).toHaveLength(1);
      for (const option of options) {
        expect(option.text.length).toBeLessThanOrEqual(LIMITS.option);
        expect(option.feedback.length).toBeGreaterThan(0);
        expect(option.feedback.length).toBeLessThanOrEqual(LIMITS.feedback);
      }
    }
  });
});
