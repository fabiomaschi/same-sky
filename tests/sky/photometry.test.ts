import { describe, expect, it } from 'vitest';
import {
  colorTemperature, effectiveSunAltitude, interpolate, nakedEyeLimit, telescopeGain, temperatureToRgb,
} from '../../src/render/sky/photometry';

describe('interpolate', () => {
  const table = [[0, 0], [1, 10], [3, 20]] as const;
  it('is linear between rows and clamped outside', () => {
    expect([-1, 0, 0.5, 1, 2, 3, 9].map((x) => interpolate(table, x))).toEqual([0, 0, 5, 10, 15, 20, 20]);
  });
});

describe('what the eye can see', () => {
  it('shows the first bright stars around -6 degrees and all of them at -18', () => {
    const sirius = -1.46, polaris = 1.98;
    expect(nakedEyeLimit(2)).toBeLessThan(sirius);
    expect(nakedEyeLimit(-6)).toBeGreaterThan(1);
    expect(nakedEyeLimit(-6)).toBeLessThan(polaris);
    expect(nakedEyeLimit(-18)).toBe(6.5);
  });
  it('gains two and a half magnitudes per factor ten in field of view', () => {
    expect(telescopeGain(5.5) - telescopeGain(55)).toBeCloseTo(2.5);
  });
});

describe('daylight during a solar eclipse', () => {
  it('hardly changes while most of the Sun is still visible', () => {
    expect(effectiveSunAltitude(50, 1)).toBe(50);
    expect(effectiveSunAltitude(50, 0.5)).toBeGreaterThan(15);
  });
  it('drops to twilight in totality, dark enough for the brightest stars', () => {
    const totality = effectiveSunAltitude(50, 0);
    expect(totality).toBeLessThan(-3);
    expect(totality).toBeGreaterThan(-9);
    expect(effectiveSunAltitude(50, 0.01)).toBeGreaterThan(totality + 3);
  });
  it('gets darker steadily', () => {
    const steps = [1, 0.6, 0.3, 0.1, 0.03, 0.01, 0.001, 0].map((f) => effectiveSunAltitude(35, f));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeLessThan(steps[i - 1]);
  });
});

describe('star colours', () => {
  it('knows the Sun, a blue star and a red star', () => {
    expect(colorTemperature(0.65)).toBeGreaterThan(5500);
    expect(colorTemperature(0.65)).toBeLessThan(6000);
    const [r1, , b1] = temperatureToRgb(colorTemperature(-0.2)), [r2, , b2] = temperatureToRgb(colorTemperature(1.8));
    expect(b1).toBeGreaterThan(r1);
    expect(r2).toBeGreaterThan(b2);
  });
});
