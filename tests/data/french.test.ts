import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fetchFromDisk } from './public-fetch';

type Data = typeof import('../../src/data');
type Astro = typeof import('../../src/astro');
let en: { data: Data; astro: Astro }, fr: { data: Data; astro: Astro };

/** The language is fixed when a module loads, so each language needs its own copy of the modules. */
async function load(): Promise<{ data: Data; astro: Astro }> {
  vi.resetModules();
  return { data: await import('../../src/data'), astro: await import('../../src/astro') };
}

beforeAll(async () => {
  fetchFromDisk();
  en = await load();
  vi.stubGlobal('document', {});
  vi.stubGlobal('location', { search: '?lang=fr' });
  fr = await load();
});

describe('French', () => {
  it('translates places', () => {
    const names = fr.data.PLACES.map((place) => place.name);
    expect(names).toEqual(expect.arrayContaining(['Londres', 'Le Caire', 'Pôle Nord', 'Genève', 'Le Cap', 'Zurich']));
    expect(new Set(names).size).toBe(en.data.PLACES.length);
    expect(names.indexOf('Édimbourg')).toBeLessThan(names.indexOf('Fairbanks'));
    expect(fr.data.searchPlaces('London')[0]?.name).toBe('Londres');
  });

  /** Countries and regions that are written the same in both languages. A new one is either added here or translated. */
  const SAME = `Afghanistan, Angola, Bangladesh, Canada, Costa Rica, Cuba, Côte d’Ivoire, France, Gabon, Ghana, Guatemala, Iran,
    Kazakhstan, Kenya, Kiribati, Luxembourg, Madagascar, Maldives, Mali, Nigeria, Pakistan, Panama, Paraguay, Philippines,
    Portugal, Rwanda, Samoa, Sri Lanka, Ukraine, Uruguay, Venezuela, Vietnam, Zimbabwe`.split(/,\s+/);

  it('translates every country', () => {
    const french = new Set(fr.data.PLACES.map((place) => place.country));
    const untranslated = new Set(en.data.PLACES.map((place) => place.country).filter((country) => french.has(country)));
    expect([...untranslated].sort()).toEqual([...SAME].sort());
  });

  it('translates every constellation', async () => {
    const constellations = await fr.data.loadConstellations();
    expect(constellations).toHaveLength(88);
    for (const { name, frenchName, localName } of constellations) {
      expect(frenchName, name).toBeTruthy();
      expect(localName, name).toBe(frenchName);
    }
  });

  it('translates stars, and finds them in both languages', async () => {
    const stars = await fr.data.loadStars();
    expect(fr.data.starName(stars, fr.data.starIndexByHip(stars, 11767))).toBe('Étoile polaire');
    expect((await fr.data.searchSky('Polaris'))[0]).toMatchObject({ type: 'star', hip: 11767, label: 'Étoile polaire' });
    expect((await fr.data.searchSky('Big Dipper'))[0]).toMatchObject({ type: 'constellation', label: 'Grande Casserole' });
    expect(fr.data.distanceText(stars, 0)).toBe('8,6 années-lumière');
  });

  it('translates the Moon sites and the planets', () => {
    expect(fr.data.MOON_SITES).toHaveLength(en.data.MOON_SITES.length);
    const same = fr.data.MOON_SITES.map((site) => site.name).filter((name, i) => name === en.data.MOON_SITES[i]!.name);
    expect(same).toEqual(['Apollo 14, Fra Mauro']);
    expect(fr.astro.BODIES.moon.name).toBe('Lune');
    for (const { id, blurb } of Object.values(fr.astro.BODIES)) {
      expect(blurb, id).not.toBe(en.astro.BODIES[id].blurb);
      expect(blurb, id).not.toMatch(/ [:;!?»]|« |'/); // no-break spaces and ’ instead
    }
  });
});
