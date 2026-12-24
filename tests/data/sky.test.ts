import { beforeAll, describe, expect, it } from 'vitest';
import { angleBetweenDeg, length, raDecToWorld } from '../../src/core/vec';
import type { Vec3 } from '../../src/core/types';
import { loadConstellations, loadStars, type Constellation, type StarCatalog } from '../../src/data';
import { fetchFromDisk } from './public-fetch';

let stars: StarCatalog;
let constellations: Constellation[];
beforeAll(async () => {
  fetchFromDisk();
  [stars, constellations] = await Promise.all([loadStars(), loadConstellations()]);
});

const directionOf = (index: number): Vec3 => {
  const [x, y, z] = stars.directions.subarray(index * 3, index * 3 + 3);
  return [x!, y!, z!];
};
const star = (name: string): { index: number; direction: Vec3 } => {
  const { index } = stars.names.find((entry) => entry.name === name) ?? expect.fail(`${name} has no name entry`);
  return { index, direction: directionOf(index) };
};

describe('star catalogue', () => {
  it('holds all naked-eye stars, bright to faint', () => {
    expect(stars.count).toBeGreaterThan(8500);
    expect(stars.count).toBeLessThan(9500);
    expect(stars.directions).toHaveLength(stars.count * 3);
    expect(stars.magnitudes).toHaveLength(stars.count);
    expect(stars.colorIndex).toHaveLength(stars.count);
    expect(stars.magnitudes).toEqual(stars.magnitudes.slice().sort());
    expect(stars.magnitudes.at(-1)).toBeCloseTo(6.5, 1);
  });

  it('has unit directions and plausible colours', () => {
    for (let i = 0; i < stars.count; i++) {
      expect(Math.abs(length(directionOf(i)) - 1)).toBeLessThan(1e-6);
    }
    expect(Math.min(...stars.colorIndex)).toBeGreaterThan(-0.5);
    expect(Math.max(...stars.colorIndex)).toBeLessThan(6);
  });

  // J2000 positions and magnitudes from an independent compilation, the HYG database v4.4.
  it.each([
    ['Sirius', 101.2872, -16.7161, -1.44],
    ['Canopus', 95.9879, -52.6957, -0.62],
    ['Rigil Kentaurus', 219.9115, -60.834, -0.01],
    ['Vega', 279.2346, 38.7837, 0.03],
    ['Achernar', 24.4283, -57.2368, 0.45],
    ['Betelgeuse', 88.7929, 7.4071, 0.45],
    ['Rigel', 78.6345, -8.2016, 0.18],
    ['Hadar', 210.9559, -60.373, 0.61],
    ['Acrux', 186.6497, -63.0991, 0.77],
    ['Mimosa', 191.9304, -59.6888, 1.25],
    ['Gacrux', 187.7914, -57.1132, 1.59],
    ['Polaris', 37.9462, 89.2641, 1.97],
  ])('puts %s in the right place', (name, ra, dec, magnitude) => {
    const { index, direction } = star(name);
    expect(angleBetweenDeg(direction, raDecToWorld(ra, dec))).toBeLessThan(0.02);
    expect(Math.abs(stars.magnitudes[index]! - magnitude)).toBeLessThan(0.05);
  });

  it('starts with Sirius, and gives every name to one star', () => {
    expect(star('Sirius').index).toBe(0);
    expect(stars.names.length).toBeGreaterThanOrEqual(100);
    expect(stars.names.length).toBeLessThanOrEqual(150);
    expect(new Set(stars.names.map((entry) => entry.name)).size).toBe(stars.names.length);
    expect(new Set(stars.names.map((entry) => entry.index)).size).toBe(stars.names.length);
  });

  it('knows red stars from blue ones', () => {
    expect(stars.colorIndex[star('Betelgeuse').index]).toBeGreaterThan(1.4);
    expect(stars.colorIndex[star('Rigel').index]).toBeLessThan(0.1);
  });
});

describe('constellations', () => {
  it('has all 88, each with a figure and a label nearby', () => {
    expect(constellations).toHaveLength(88);
    expect(new Set(constellations.map((c) => c.id)).size).toBe(88);
    for (const { name, englishName, lines, center } of constellations) {
      expect(name && englishName, name).toBeTruthy();
      expect(lines.length, name).toBeGreaterThan(0);
      expect(lines.every((line) => line.length >= 2), name).toBe(true);
      expect(Math.min(...lines.flat().map((corner) => angleBetweenDeg(corner, center))), name).toBeLessThan(20);
    }
  });

  it('draws every corner on a star of the catalogue', () => {
    for (const { name, lines } of constellations) {
      for (const [x, y, z] of lines.flat()) {
        let best = -1;
        for (let i = 0; i < stars.count * 3; i += 3) {
          best = Math.max(best, x * stars.directions[i]! + y * stars.directions[i + 1]! + z * stars.directions[i + 2]!);
        }
        expect(best, name).toBeGreaterThan(Math.cos((0.02 * Math.PI) / 180));
      }
    }
  });

  // Corners on *a* star could still be corners on the wrong star: check the well-known shapes by name.
  it.each([
    ['Cru', ['Acrux', 'Mimosa', 'Gacrux', 'Imai']],
    ['Ori', ['Betelgeuse', 'Rigel', 'Bellatrix', 'Saiph', 'Alnitak', 'Alnilam', 'Mintaka', 'Meissa']],
    ['UMa', ['Dubhe', 'Merak', 'Phecda', 'Megrez', 'Alioth', 'Mizar', 'Alkaid']],
    ['Cas', ['Schedar', 'Caph', 'Ruchbah', 'Segin']],
    ['Sco', ['Antares', 'Shaula', 'Sargas', 'Dschubba', 'Acrab', 'Larawag']],
  ])('joins the right stars in %s', (id, names) => {
    const corners = constellations.find((c) => c.id === id)!.lines.flat();
    for (const name of names) {
      const nearest = Math.min(...corners.map((corner) => angleBetweenDeg(corner, star(name).direction)));
      expect(nearest, name).toBeLessThan(0.02);
    }
  });
});
