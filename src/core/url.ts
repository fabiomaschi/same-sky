/** Shareable links: the whole simulation state lives in the URL hash. */
import { clampTime } from './store';
import type { SimState } from './types';

const KEYS = ['timeMs', 'playing', 'rate', 'layout', 'panes', 'activePane', 'layers', 'bodyScale', 'selected'] as const;

export function encodeState(state: Readonly<SimState>): string {
  const picked = Object.fromEntries(KEYS.map((k) => [k, state[k]]));
  return '#s=' + encodeURIComponent(JSON.stringify(picked));
}

const VIEW_KINDS = new Set(['orbit', 'surface', 'free', 'galaxy']);

/** Returns null for anything malformed: links come from strangers. */
export function decodeState(hash: string): Partial<SimState> | null {
  if (!hash.startsWith('#s=')) return null;
  try {
    const raw = JSON.parse(decodeURIComponent(hash.slice(3))) as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of KEYS) if (raw[key] !== undefined) out[key] = raw[key];
    const s = out as Partial<SimState>;
    if (s.timeMs !== undefined) {
      if (!Number.isFinite(s.timeMs)) return null;
      s.timeMs = clampTime(s.timeMs);
    }
    if (s.rate !== undefined && !Number.isFinite(s.rate)) return null;
    if (s.panes !== undefined) {
      const ok = Array.isArray(s.panes) && s.panes.length > 0 && s.panes.length <= 4
        && s.panes.every((p) => p && typeof p.id === 'string' && VIEW_KINDS.has(p.view?.kind));
      if (!ok) return null;
      s.activePane = Math.min(Math.max(0, Math.trunc(Number(s.activePane) || 0)), s.panes.length - 1);
    }
    return s;
  } catch {
    return null;
  }
}
