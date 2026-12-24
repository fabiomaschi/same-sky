import { Vector3 } from 'three';
import type { Vec3 } from '../../core/types';
import { dot } from '../../core/vec';
import type { FrameContext } from '../layer';

const scratch = new Vector3();

export const cameraDirection = (ctx: FrameContext): Vec3 => {
  const v = scratch.set(0, 0, -1).applyQuaternion(ctx.camera.quaternion);
  return [v.x, v.y, v.z];
};

/** Is this direction free of landscape? With the ground switched off, everything is. */
export const isAboveGround = (direction: Vec3, ctx: FrameContext): boolean =>
  !ctx.surface || !ctx.layers.ground || dot(direction, ctx.surface.up) > 0.01;
