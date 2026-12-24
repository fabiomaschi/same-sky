/** Where in a pane is a direction? If it is outside the picture: which way to turn? */
import { conjugate, DEG, rotate } from '../core/vec';
import type { Vec3 } from '../core/types';
import { project, type Projection } from './labels';

export interface Spot {
  /** Is it in the picture? */
  inside: boolean;
  /** CSS pixels relative to the canvas: the thing itself, or the point at the edge of the pane nearest to it. */
  x: number;
  y: number;
  /** Direction from the middle of the pane, for an arrow: 0 = right, 90 = down (as in CSS rotations). */
  angleDeg: number;
}

/** `marginPx` keeps the edge point, and with it the arrow, clear of the border of the pane. */
export function locate(projection: Projection, direction: Vec3, marginPx = 28): Spot {
  const { rect, orientation } = projection;
  const at = project(projection, direction);
  const centreX = rect.x + rect.width / 2, centreY = rect.y + rect.height / 2;
  if (at && at[0] >= rect.x && at[0] <= rect.x + rect.width && at[1] >= rect.y && at[1] <= rect.y + rect.height) {
    return { inside: true, x: at[0], y: at[1], angleDeg: Math.atan2(at[1] - centreY, at[0] - centreX) / DEG };
  }
  // Which way to turn follows from the direction sideways alone, also for things behind the camera.
  const [vx, vy] = rotate(conjugate(orientation), direction);
  const size = Math.hypot(vx, vy);
  const dx = size > 1e-9 ? vx / size : 1, dy = size > 1e-9 ? -vy / size : 0;
  const reachX = Math.max(rect.width / 2 - marginPx, 1), reachY = Math.max(rect.height / 2 - marginPx, 1);
  const reach = Math.min(reachX / Math.max(Math.abs(dx), 1e-9), reachY / Math.max(Math.abs(dy), 1e-9));
  return { inside: false, x: centreX + dx * reach, y: centreY + dy * reach, angleDeg: Math.atan2(dy, dx) / DEG };
}
