/** "You are here" on the globe for places that other panes are looking from. */
import { BufferGeometry, Color, Float32BufferAttribute, Points, ShaderMaterial, type BufferAttribute } from 'three';
import { bodyOrientation, FLATTENING } from '../../astro';
import { add, dot, latLonToBody, normalize, rotate, scale } from '../../core/vec';
import type { Pane, SurfaceView, Vec3 } from '../../core/types';
import { isBeyondSolarSystem } from '../camera';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, VERTEX_HEAD, VERTEX_PROJECT } from './glsl';
import { bodiesInView } from './in-view';

const COLOR = '#ff5d73';
const RADIUS_PX = 7;
const MAX_MARKERS = 4;

interface Marker { view: SurfaceView; offsetKm: Vec3; /** 0 at the edge of the visible hemisphere and beyond. */ facing: number }

export class PlaceMarkersLayer implements SceneLayer {
  readonly object: Points<BufferGeometry, ShaderMaterial>;
  private readonly position = new Float32BufferAttribute(new Float32Array(MAX_MARKERS * 3), 3) as BufferAttribute;
  private readonly opacity = new Float32BufferAttribute(new Float32Array(MAX_MARKERS), 1) as BufferAttribute;

  constructor(private readonly panes: () => readonly Pane[]) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('opacity', this.opacity);
    this.object = new Points(geometry, new ShaderMaterial({
      uniforms: { sizePx: { value: 1 }, color: { value: new Color(COLOR).convertLinearToSRGB() } },
      vertexShader: `${VERTEX_HEAD} attribute float opacity; uniform float sizePx; varying float vOpacity;
        void main() { vOpacity = opacity; ${VERTEX_PROJECT} gl_PointSize = sizePx; }`,
      fragmentShader: `${FRAGMENT_HEAD} uniform vec3 color; uniform float sizePx; varying float vOpacity;
        void main() {
          #include <logdepthbuf_fragment>
          float r = length(gl_PointCoord - 0.5) * 2.0, soft = 2.0 / sizePx;
          float disc = 1.0 - smoothstep(1.0 - 2.0 * soft, 1.0, r), core = 1.0 - smoothstep(0.62 - soft, 0.62 + soft, r);
          gl_FragColor = vec4(mix(vec3(1.0), color, core), disc * vOpacity);
        }`,
      // The marker is wider than the bulge of the globe under it; hidden places are left out instead.
      transparent: true, depthTest: false, depthWrite: false,
    }));
    this.object.renderOrder = RENDER_ORDER.overlaysInSpace + 1;
    this.object.frustumCulled = false;
  }

  update(ctx: FrameContext): void {
    const markers = this.markers(ctx);
    this.object.visible = markers.length > 0;
    markers.forEach(({ offsetKm, facing }, i) => {
      this.position.setXYZ(i, ...offsetKm);
      this.opacity.setX(i, facing);
    });
    this.position.needsUpdate = this.opacity.needsUpdate = true;
    this.object.geometry.setDrawRange(0, markers.length);
    this.object.material.uniforms.sizePx.value = 2 * RADIUS_PX * ctx.pixelRatio;
  }

  labels(ctx: FrameContext): Label[] {
    return this.markers(ctx).filter((m) => m.facing > 0.5).map(({ view, offsetKm }) => ({
      text: view.placeName, direction: normalize(offsetKm), color: '#ffd9de', priority: 95, sizePx: 13, offset: [RADIUS_PX + 5, 0],
    }));
  }

  private markers(ctx: FrameContext): Marker[] {
    if (ctx.surface || isBeyondSolarSystem(ctx.pane.view)) return [];
    const all = bodiesInView(ctx), seen = new Set<string>(), markers: Marker[] = [];
    for (const { id, view, layers } of this.panes()) {
      // A pane that switches the ground off only borrows the direction: nobody is standing there.
      if (layers?.ground === false) continue;
      if (id === ctx.pane.id || view.kind !== 'surface' || all[view.body].radiusPx < 25) continue;
      const key = `${view.body}|${view.latDeg}|${view.lonDeg}`;
      if (seen.has(key) || markers.length === MAX_MARKERS) continue;
      seen.add(key);
      const globe = all[view.body];
      const spot = latLonToBody(view.latDeg, view.lonDeg);
      const up = rotate(bodyOrientation(view.body, ctx.timeMs), [spot[0], spot[1] * (1 - FLATTENING[view.body]), spot[2]]);
      const offsetKm = add(globe.offsetKm, scale(up, globe.drawnRadiusKm));
      const facing = -dot(normalize(offsetKm), normalize(up));
      if (facing > 0) markers.push({ view, offsetKm, facing: Math.min(1, facing * 8) });
    }
    return markers;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
