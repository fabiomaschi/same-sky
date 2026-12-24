import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { NamedView } from '../../src/core/url';

type Module = typeof import('../../src/ui/place-names');
let en: Module, fr: Module;

/** The language is fixed when a module loads, so each language needs its own copy of the modules. */
beforeAll(async () => {
  en = await import('../../src/ui/place-names');
  vi.resetModules();
  vi.stubGlobal('document', {});
  vi.stubGlobal('location', { search: '?lang=fr' });
  fr = await import('../../src/ui/place-names');
});

const at = (placeName: string, latDeg: number, lonDeg: number, body: 'earth' | 'moon' = 'earth'): NamedView =>
  ({ kind: 'surface', body, placeName, latDeg, lonDeg, lookAzDeg: 0, lookAltDeg: 0, fovDeg: 60 });

describe('names from a link in another language', () => {
  it('come from the map', () => {
    expect(fr.localName(at('London', 51.507, -0.128))).toBe('Londres');
    expect(en.localName(at('Le Caire', 30.044, 31.236))).toBe('Cairo');
    expect(fr.localName(at('North Pole', 90, 0))).toBe('Pôle Nord');
    expect(fr.localName(at('Middle of the far side', 0, 180, 'moon'))).toBe('Centre de la face cachée');
  });

  it('are translated when they are not on the map', () => {
    expect(fr.localName(at('My location', 51.507, -0.128))).toBe('Ma position');
    expect(en.localName(at('Centre de l’éclipse', 10, -140))).toBe('Middle of the eclipse');
    expect(fr.localName(at('10.0° N, 140.0° W', 10, -140))).toBe('10,0° N, 140,0° O');
  });

  it('stay when nobody knows better', () => {
    expect(fr.localName(at('Mar del Plata', -38, -57.55))).toBe('Mar del Plata');
    expect(fr.localName(at('Crater X', 45, 45, 'moon'))).toBe('Crater X');
  });
});
