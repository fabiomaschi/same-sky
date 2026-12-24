/** Where each pane goes on the canvas. Pure, so the UI can place titles with the same numbers. */
import type { Layout } from '../core/types';

/** CSS pixels, origin at the top left of the canvas. */
export interface PaneRect { x: number; y: number; width: number; height: number }

const GAP = 2;
/** Room for the time controls below the inset. */
const BOTTOM_BAR = 112;
const MARGIN = 16;
export const INSET_RADIUS = 14;

export function paneRects(layout: Layout, paneCount: number, width: number, height: number): PaneRect[] {
  const full: PaneRect = { x: 0, y: 0, width, height };
  if (layout === 'single' || paneCount <= 1) return [full];

  if (layout === 'inset') {
    const insetWidth = Math.round(Math.min(Math.max(width / 3, 150), width - 2 * MARGIN, 560));
    const insetHeight = Math.round(Math.min(insetWidth * 0.68, Math.max(height - BOTTOM_BAR - MARGIN, 80) * 0.62));
    return [full, {
      x: width - insetWidth - MARGIN,
      y: Math.max(MARGIN, height - insetHeight - BOTTOM_BAR),
      width: insetWidth,
      height: insetHeight,
    }];
  }

  const stacked = layout === 'columns' && height > width;
  const total = stacked ? height : width;
  const size = (total - GAP * (paneCount - 1)) / paneCount;
  return Array.from({ length: paneCount }, (_, i) => {
    // Rounded edges, not rounded sizes: no seams and no overlap at odd widths.
    const start = Math.round(i * (size + GAP)), end = Math.round(i * (size + GAP) + size);
    return stacked
      ? { x: 0, y: start, width, height: end - start }
      : { x: start, y: 0, width: end - start, height };
  });
}

/** Index of the pane under a point; an inset lies on top of the main pane. */
export function paneAt(rects: readonly PaneRect[], x: number, y: number): number {
  for (let i = rects.length - 1; i >= 0; i--) {
    const r = rects[i];
    if (x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height) return i;
  }
  return -1;
}
