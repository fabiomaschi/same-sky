/**
 * Address of a file in public/. Relative to the page, so the site works from any sub-path
 * (GitHub Pages) and never asks a third party for anything.
 */
export const assetUrl = (path: string): string => `${import.meta.env.BASE_URL}${path}`;

export async function fetchJson<T>(path: string): Promise<T> {
  const url = assetUrl(path);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}: HTTP ${response.status}`);
  return (await response.json()) as T;
}
