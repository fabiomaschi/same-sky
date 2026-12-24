import { describe, expect, it } from 'vitest';
import { MOON_SITES, PLACES, searchPlaces } from '../../src/data';

const names = (query: string, limit?: number): string[] => searchPlaces(query, limit).map((place) => place.name);

describe('places', () => {
  it('covers the world', () => {
    expect(PLACES.length).toBeGreaterThanOrEqual(150);
    const between = (south: number, north: number): number =>
      PLACES.filter((place) => place.latDeg >= south && place.latDeg <= north).length;
    expect(between(60, 90)).toBeGreaterThan(8);
    expect(between(-10, 10)).toBeGreaterThan(15);
    expect(between(-60, -20)).toBeGreaterThan(20);
    expect(between(-90, -60)).toBeGreaterThan(2);
  });

  it('has valid coordinates, time zones and unique names', () => {
    for (const place of PLACES) {
      expect(Math.abs(place.latDeg), place.name).toBeLessThanOrEqual(90);
      expect(Math.abs(place.lonDeg), place.name).toBeLessThanOrEqual(180);
      expect(() => new Intl.DateTimeFormat('en', { timeZone: place.timeZone }), place.name).not.toThrow();
    }
    expect(new Set(PLACES.map((place) => place.name)).size).toBe(PLACES.length);
  });

  it('has time zones that fit the longitude', () => {
    const january = new Date('2025-01-15T12:00:00Z');
    for (const { name, latDeg, lonDeg, timeZone } of PLACES) {
      if (Math.abs(latDeg) === 90) continue;
      const offset = new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'longOffset' }).format(january);
      const [, sign, hours, minutes] = /GMT(?:([+-])(\d\d):(\d\d))?/.exec(offset)!;
      const civil = (sign === '-' ? -1 : 1) * (Number(hours ?? 0) + Number(minutes ?? 0) / 60);
      const difference = Math.abs(((civil - lonDeg / 15 + 36) % 24) - 12);
      expect(difference, `${name}: UTC${civil}`).toBeLessThan(3.6);
    }
  });

  it.each([
    'Zurich', 'Geneva', 'Paris', 'London', 'New York', 'Reykjavik', 'Tromsø', 'Longyearbyen', 'Quito', 'Nairobi',
    'Singapore', 'Kampala', 'Sydney', 'Cape Town', 'Buenos Aires', 'Ushuaia', 'McMurdo Station', 'South Pole', 'North Pole',
  ])('includes %s', (name) => expect(names(name)[0]).toBe(name));
});

describe('searchPlaces', () => {
  it('ignores case and accents', () => {
    expect(names('tromso')[0]).toBe('Tromsø');
    expect(names('ZÜRICH')[0]).toBe('Zurich');
    expect(names('sao pau')[0]).toBe('São Paulo');
    expect(names('washington dc')[0]).toBe('Washington, D.C.');
  });

  it('understands French names too', () => {
    expect(names('londres')[0]).toBe('London');
    expect(names('le caire')[0]).toBe('Cairo');
    expect(names('pole nord')[0]).toBe('North Pole');
    expect(names('suisse')).toContain('Geneva');
  });

  it('puts names that start with the query first, then later words, then countries', () => {
    expect(names('pa').slice(0, 3)).toEqual(['Panama City', 'Papeete', 'Paris']);
    expect(names('york')).toContain('New York');
    expect(names('switz').length).toBeGreaterThan(3);
    const chi = names('chi', 20);
    expect(chi[0]).toBe('Chicago');
    expect(chi.indexOf('Santiago')).toBeGreaterThan(chi.indexOf('Ho Chi Minh City'));
  });

  it('respects the limit and copes with odd input', () => {
    expect(names('a', 3)).toHaveLength(3);
    expect(names('', 5)).toEqual(PLACES.slice(0, 5).map((place) => place.name));
    expect(names('xyzzy')).toEqual([]);
    expect(names('(.*')).toHaveLength(10);
  });
});

describe('Moon sites', () => {
  it('includes the six Apollo landings, the south pole and the far side', () => {
    expect(MOON_SITES.filter((site) => site.name.startsWith('Apollo'))).toHaveLength(6);
    expect(MOON_SITES.some((site) => site.latDeg === -90)).toBe(true);
    expect(MOON_SITES.some((site) => Math.abs(site.lonDeg) > 120)).toBe(true);
    for (const site of MOON_SITES) {
      expect(Math.abs(site.latDeg)).toBeLessThanOrEqual(90);
      expect(Math.abs(site.lonDeg)).toBeLessThanOrEqual(180);
    }
  });
});
