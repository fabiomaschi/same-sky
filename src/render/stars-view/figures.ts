/** Constellation figures in three dimensions. On the ball they look as from the Earth; in space they fall apart. */
import { Color, Group, InstancedBufferAttribute, Mesh, ShaderMaterial, type InstancedBufferGeometry } from 'three';
import { language } from '../../core/i18n';
import type { Constellation, StarCatalog } from '../../data';
import type { Vec3 } from '../../core/types';
import { add, dot, scale } from '../../core/vec';
import type { Highlight } from '../highlight';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, VERTEX_HEAD } from '../solid/glsl';
import { smoothstep } from '../solid/smoothstep';
import { segmentGeometry, setThickLineUniforms, THICK_LINE_FRAGMENT, THICK_LINE_VERTEX, thickLineUniforms } from '../thick-line';
import { STAR_SIDE } from './halves';
import { directionTo, drawnDistance, isBehindPlane, PLACE_STAR, setStageUniforms, stageOf, stageUniforms, type Stage } from './stage';

/** A star of a figure: direction and distance in light years. */
interface Corner { star: Vec3; distanceLy: number }
interface Figure { constellation: Constellation; lines: Corner[][] }

export class FiguresLayer implements SceneLayer {
  readonly object = new Group();
  private readonly figures: Figure[];
  private readonly all = new FigureLines('#a9bbe6', 1.1);
  private readonly one = new FigureLines('#ffffff', 2.4);
  private shownId: string | null = null;

  constructor(constellations: readonly Constellation[], catalog: StarCatalog, private readonly highlight: Highlight) {
    this.figures = constellations.map((c) => figureOf(c, catalog));
    this.all.set(this.figures);
    this.object.add(this.all.mesh, this.one.mesh);
  }

  update(ctx: FrameContext): void {
    const stage = stageOf(ctx);
    this.object.visible = stage !== null;
    if (!stage) return;
    if (this.highlight.id !== this.shownId) {
      this.shownId = this.highlight.id;
      this.one.set(this.figures.filter((f) => f.constellation.id === this.shownId));
    }
    // In open space the lines run far apart in depth and would soon cover the stars they join.
    const calm = 1 - 0.75 * stage.spread * smoothstep(60, 1000, stage.distance);
    const near = 1 - smoothstep(1200, 3500, stage.distance);
    this.all.update(ctx, stage, ctx.layers.constellationLines ? 0.42 * calm * near : 0);
    this.one.update(ctx, stage, this.shownId === null ? 0 : 0.95);
  }

  labels(ctx: FrameContext): Label[] {
    const stage = stageOf(ctx);
    if (!stage) return [];
    const named = ctx.layers.constellationNames && stage.distance < 1500;
    return this.figures.flatMap(({ constellation: c, lines }) => {
      const highlighted = c.id === this.highlight.id;
      if (!highlighted && !named) return [];
      const middle = middleOf(lines, stage);
      const veiled = isBehindPlane(stage, middle) || (stage.spread < 0.5 && dot(middle, stage.earth) > 0);
      return [{
        // English speakers use the Latin names, French speakers their own.
        text: highlighted || language === 'fr' ? c.localName : c.name, direction: directionTo(stage, middle), align: 'center' as const,
        ...(highlighted ? { color: '#ffffff', priority: 110, sizePx: 15 } : { color: veiled ? '#5f6f94' : '#9fb4e4', priority: veiled ? 15 : 40, sizePx: 11 }),
      }];
    });
  }

  dispose(): void { this.all.dispose(); this.one.dispose(); }
}

class FigureLines {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;

  constructor(color: string, private readonly widthPx: number) {
    this.mesh = new Mesh(segmentGeometry(), new ShaderMaterial({
      uniforms: {
        ...stageUniforms(), ...thickLineUniforms(),
        uColor: { value: new Color(color).convertLinearToSRGB() }, uOpacity: { value: 1 },
      },
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
    }));
    this.mesh.renderOrder = RENDER_ORDER.starCloud - 1;
    this.mesh.frustumCulled = false;
  }

  set(figures: readonly Figure[]): void {
    const starts: number[] = [], ends: number[] = [];
    for (const line of figures.flatMap((f) => f.lines)) {
      line.slice(1).forEach((to, i) => {
        starts.push(...line[i].star, line[i].distanceLy);
        ends.push(...to.star, to.distanceLy);
      });
    }
    this.mesh.geometry.dispose();
    const geometry = this.mesh.geometry = segmentGeometry();
    geometry.setAttribute('start', new InstancedBufferAttribute(new Float32Array(starts), 4));
    geometry.setAttribute('end', new InstancedBufferAttribute(new Float32Array(ends), 4));
    geometry.instanceCount = starts.length / 4;
  }

  update(ctx: FrameContext, stage: Stage, opacity: number): void {
    this.mesh.visible = opacity > 0;
    const { uniforms } = this.mesh.material;
    setStageUniforms(uniforms, stage);
    setThickLineUniforms(uniforms, ctx, this.widthPx);
    uniforms.uOpacity.value = opacity;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const figureOf = (constellation: Constellation, { distancesLy }: StarCatalog): Figure => ({
  constellation,
  lines: constellation.lines.map((line, l) => line.map((star, i) => ({ star, distanceLy: distancesLy[constellation.starIndices[l][i]] }))),
});

/** The middle of the stars of a figure, as drawn, relative to the Earth. */
function middleOf(lines: Corner[][], stage: Stage): Vec3 {
  const points = lines.flat().map(({ star, distanceLy }) => scale(star, drawnDistance(stage, distanceLy)));
  return scale(points.reduce<Vec3>(add, [0, 0, 0]), 1 / points.length);
}

export function constellationPoint(constellations: readonly Constellation[], catalog: StarCatalog, id: string, stage: Stage): Vec3 | null {
  const constellation = constellations.find((c) => c.id === id);
  return constellation ? middleOf(figureOf(constellation, catalog).lines, stage) : null;
}

const VERTEX = /* glsl */ `
${VERTEX_HEAD}
${THICK_LINE_VERTEX}
attribute vec4 start, end;
uniform float uOpacity;
varying float vOpacity;
${STAR_SIDE}
${PLACE_STAR}
void main() {
  vec3 pa = placeStar(start.xyz, start.w), pb = placeStar(end.xyz, end.w);
  vec3 a = mat3(viewMatrix) * (uEarth + pa), b = mat3(viewMatrix) * (uEarth + pb);
  vec2 cut;
  if (!clipSegment(a, b, cut)) { gl_Position = OUTSIDE; return; }
  gl_Position = widenSegment(a, b);
  vOpacity = uOpacity * (corner.x < 0.5 ? starSide(start.xyz).w * throughPlane(pa) : starSide(end.xyz).w * throughPlane(pb));
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */ `
${FRAGMENT_HEAD}
${THICK_LINE_FRAGMENT}
uniform vec3 uColor;
varying float vOpacity;
void main() {
  #include <logdepthbuf_fragment>
  gl_FragColor = vec4(uColor, vOpacity * lineCoverage());
}`;
