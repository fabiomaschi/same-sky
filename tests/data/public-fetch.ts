import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { vi } from 'vitest';

export const PUBLIC_DIR = fileURLToPath(new URL('../../public/', import.meta.url));

/** There is no web server in unit tests: let fetch() read from public/. Call it before using the loaders. */
export function fetchFromDisk(): void {
  vi.stubGlobal('fetch', async (url: string) => {
    const path = PUBLIC_DIR + url.slice(import.meta.env.BASE_URL.length);
    return new Response(await readFile(path, 'utf8'));
  });
}
