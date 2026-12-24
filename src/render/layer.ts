import type { Object3D, PerspectiveCamera } from 'three';
import type { Layers, Pane, Vec3 } from '../core/types';

/** Everything a layer needs to know about the pane that is about to be drawn. */
export interface FrameContext {
  timeMs: number;
  pane: Pane;
  /** Pane overrides already merged in. */
  layers: Layers;
  /** Sits at the origin of the Three.js scene; its rotation is set. */
  camera: PerspectiveCamera;
  /** Camera position in the world frame. Subtract it, in doubles, from every position you draw. */
  cameraKm: Vec3;
  /** Pane size in CSS pixels. */
  width: number;
  height: number;
  pixelRatio: number;
  bodyScale: number;
  /** Only for surface views. */
  surface: { east: Vec3; north: Vec3; up: Vec3; sunAltDeg: number; body: 'earth' | 'moon' } | null;
}

export interface Label {
  text: string;
  /** Unit direction from the camera (world axes). */
  direction: Vec3;
  color: string;
  /** Higher wins when labels collide. Bodies ~100, cardinal points ~90, constellations ~40, stars ~10. */
  priority: number;
  sizePx?: number;
  /** Shift from the anchor, px. Default: just right of it, or none when centred. */
  offset?: [number, number];
  /** Which part of the text sits on the anchor. Default 'left'. */
  align?: 'left' | 'center';
  /** Hipparcos number: clicking the label selects this star. */
  star?: number;
}

/**
 * Extension point: implement this and register it in the engine to draw something new.
 * Set renderOrder from RENDER_ORDER in order.ts when drawing order matters.
 * update() runs once per pane and per frame. Set object.visible = false when not applicable.
 */
export interface SceneLayer {
  readonly object: Object3D;
  /** Resolves when the layer can be drawn. If it rejects, so does View3D.ready, with the same message. */
  readonly ready?: Promise<void>;
  update(ctx: FrameContext): void;
  labels?(ctx: FrameContext): Label[];
  dispose?(): void;
}
