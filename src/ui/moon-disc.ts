import { skyPosition } from '../astro';
import { DEG } from '../core/vec';
import { s, setAttr } from './dom';

export interface MoonLook {
  /** Lit fraction of the disc, 0 to 1. */
  illuminated: number;
  /** Direction of the lit side, clockwise from the right. */
  tiltDeg: number;
}

/** Lit part of a disc of radius 1 whose bright side is on the right. The terminator is half an ellipse. */
export function litPath(illuminated: number): string {
  const width = Math.abs(1 - 2 * illuminated).toFixed(4);
  return `M0-1A1 1 0 0 1 0 1A${width} 1 0 0 ${illuminated < 0.5 ? 0 : 1} 0-1Z`;
}

export function createMoonDisc(look: MoonLook = { illuminated: 1, tiltDeg: 0 }): {
  el: SVGSVGElement; set(look: MoonLook): void;
} {
  const lit = s('path', { class: 'moon-lit' });
  const el = s('svg', { class: 'moon-disc', viewBox: '-1.06 -1.06 2.12 2.12', 'aria-hidden': 'true' },
    s('circle', { r: 1, class: 'moon-dark' }), lit);
  const set = ({ illuminated, tiltDeg }: MoonLook): void => {
    setAttr(lit, 'd', litPath(illuminated));
    setAttr(lit, 'transform', `rotate(${tiltDeg.toFixed(1)})`);
  };
  set(look);
  return { el, set };
}

/** North up: the growing Moon is lit on the right. Seen from the south everything is turned by half a circle. */
export function standardTilt(waxing: boolean, hemisphere: 'north' | 'south'): number {
  return waxing === (hemisphere === 'north') ? 0 : 180;
}

/** How the Moon hangs in the sky of a place at this moment, or null while it is below the horizon. */
export function moonTilt(place: { latDeg: number; lonDeg: number }, timeMs: number): number | null {
  const observer = { body: 'earth', latDeg: place.latDeg, lonDeg: place.lonDeg } as const;
  const moon = skyPosition('moon', observer, timeMs);
  if (moon.altDeg < 0) return null;
  const sun = skyPosition('sun', observer, timeMs);
  const turn = (sun.azDeg - moon.azDeg) * DEG, sunAlt = sun.altDeg * DEG, moonAlt = moon.altDeg * DEG;
  // The lit side faces the Sun along the great circle that joins them.
  const right = Math.cos(sunAlt) * Math.sin(turn);
  const up = Math.sin(sunAlt) * Math.cos(moonAlt) - Math.cos(sunAlt) * Math.sin(moonAlt) * Math.cos(turn);
  return Math.atan2(-up, right) / DEG;
}
