import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEXTURES } from '../../src/data';
import { PUBLIC_DIR } from './public-fetch';

const files = readdirSync(PUBLIC_DIR, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
  .map((entry) => join(entry.parentPath, entry.name).slice(PUBLIC_DIR.length));

/** Width and height, from the first "start of frame" segment. */
function jpegSize(data: Buffer): [width: number, height: number] {
  let at = 2;
  while (![0xc0, 0xc1, 0xc2].includes(data[at + 1]!)) at += 2 + data.readUInt16BE(at + 2);
  return [data.readUInt16BE(at + 7), data.readUInt16BE(at + 5)];
}

// That the maps are the right way round is checked by scripts/data/check_textures.py, which can read pixels.
describe('textures', () => {
  it.each(Object.entries(TEXTURES))('%s exists', (name, url) => {
    const path = PUBLIC_DIR + url.slice(import.meta.env.BASE_URL.length);
    expect(existsSync(path)).toBe(true);
    if (name === 'saturnRing') return; // a strip, not a map
    const [width, height] = jpegSize(readFileSync(path));
    expect(width).toBe(height * 2);
    expect(width).toBe(['earthDay', 'earthNight', 'earthClouds', 'moon', 'milkyWay'].includes(name) ? 4096 : 2048);
  });
});

describe('public/', () => {
  it('credits every file', () => {
    const credits = readFileSync(join(PUBLIC_DIR, '../CREDITS.md'), 'utf8');
    for (const file of files) expect(credits, file).toContain(`\`public/${file}\``);
  });

  it('stays small enough for a phone', () => {
    const bytes = files.reduce((sum, file) => sum + statSync(join(PUBLIC_DIR, file)).size, 0);
    expect(bytes).toBeLessThan(20e6);
  });
});
