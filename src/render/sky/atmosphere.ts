import { BufferAttribute, BufferGeometry, Group, Matrix3, Mesh, Vector3, type IUniform } from 'three';
import { DEG, cross, dot, length, normalize, scale, sub } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import type { FrameContext, SceneLayer } from '../layer';
import { skyConditions } from './conditions';
import { NOISE, SKY_PROJECTION } from './glsl';
import { setAxes } from './lines';
import { disposeAll, ORDER, place, skyMaterial } from './material';
import { interpolate, logIlluminance } from './photometry';

/**
 * How much the eye (or a camera) opens up as daylight fades, by effective altitude of the Sun.
 * The light itself falls by eight orders of magnitude between noon and night.
 */
const EXPOSURE_LOG10: readonly (readonly [number, number])[] = [
  [-18, 3.9], [-15, 3.95], [-12, 3.75], [-9, 3.2], [-6, 2.35], [-3, 1.42], [0, 0.68], [5, 0.3], [15, 0.12], [40, 0],
];
const NOON_EXPOSURE = 17;

/** 0 while any light of the solar disc is left … 1 in totality. */
const totality = (uncovered: number): number => Math.max(0, 1 - uncovered / 0.012) ** 2;

/**
 * The daytime sky: sunlight scattered once by air (Rayleigh), haze (Mie) and filtered by ozone,
 * which gives twilight its blue. The path integrals are smooth, so they are computed per vertex of
 * a dome that is finest near the horizon and near the Sun; the glare around the Sun, which is not
 * smooth, is added per pixel. The dome turns with the azimuth of the Sun.
 */
export class AtmosphereLayer implements SceneLayer {
  readonly object = new Group();
  private readonly axes = new Matrix3();
  private readonly uniforms: Record<string, IUniform> = {
    uAxes: { value: this.axes },
    uSunAlt: { value: 0 },          // radians
    uSunHeight: { value: 0 },       // its sine
    uExposure: { value: 0 },
    uUncovered: { value: 1 },
    uTotality: { value: 0 },
    uMoonlight: { value: 0 },
    uDimming: { value: 1 },
    uDisc: { value: 0.0047 },
    uGlare: { value: 1 },
    uUp: { value: new Vector3() },
    uSun: { value: new Vector3() },
  };

  constructor() {
    const dome = domeGeometry();
    this.object.add(
      place(new Mesh(dome, filterMaterial(this.uniforms)), ORDER.airFilter),
      place(new Mesh(dome, glowMaterial(this.uniforms)), ORDER.airGlow),
    );
  }

  update(ctx: FrameContext): void {
    const sky = skyConditions(ctx);
    this.object.visible = sky.air;
    if (!sky.air) return;
    const u = this.uniforms;
    const up = sky.up, sun = sky.sunDirection;
    const flat = sub(sun, scale(up, dot(sun, up)));
    const towardsSun: Vec3 = length(flat) > 1e-6 ? normalize(flat) : ctx.surface!.north;
    setAxes(this.axes, towardsSun, up, cross(towardsSun, up));
    (u.uUp.value as Vector3).set(...up);
    (u.uSun.value as Vector3).set(...sun);
    u.uSunAlt.value = sky.sunAltDeg * DEG;
    u.uSunHeight.value = Math.sin(sky.sunAltDeg * DEG);
    // Exposure follows the light that is there, so a partial eclipse darkens as slowly as it does in reality.
    u.uExposure.value = NOON_EXPOSURE * 10 ** interpolate(EXPOSURE_LOG10, sky.effectiveAltDeg);
    u.uUncovered.value = sky.uncovered;
    u.uTotality.value = totality(sky.uncovered) * Math.min(1, Math.max(0, (sky.sunAltDeg + 6) / 8));
    u.uMoonlight.value = sky.moonlight * sky.darkness;
    // Next to a bright sky the Moon looks pale: eyes adapted to daylight see it dimmer than at night.
    u.uDimming.value = 1 - 0.35 * Math.min(1, Math.max(0, (logIlluminance(sky.effectiveAltDeg) - 0.5) / 3.5));
    // Through a telescope pointed at the Sun, a filter replaces the glare.
    u.uGlare.value = Math.min(1, ctx.camera.fov / 25) * sky.uncovered;
  }

  dispose(): void { disposeAll(this.object); }
}

/** Upper half of a sphere, x towards the Sun's azimuth. Attribute `position` is a unit vector. */
function domeGeometry(rows = 56, columns = 72): BufferGeometry {
  const positions: number[] = [], index: number[] = [];
  for (let r = 0; r <= rows; r++) {
    // The first row dips just below the horizon to leave no gap.
    const alt = r === 0 ? -0.4 * DEG : (Math.PI / 2) * ((r - 1) / (rows - 1)) ** 2.2;
    for (let c = 0; c <= columns; c++) {
      const s = (c / columns) * 2 - 1;
      const az = Math.PI * Math.sign(s) * Math.abs(s) ** 1.4;
      positions.push(Math.cos(alt) * Math.cos(az), Math.sin(alt), Math.cos(alt) * Math.sin(az));
      if (r < rows && c < columns) {
        const i = r * (columns + 1) + c, up = i + columns + 1;
        index.push(i, i + 1, up, i + 1, up + 1, up);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  return geometry;
}

/** Heights in km, coefficients per km for red, green and blue light. */
const AIR = /* glsl */ `
const float GROUND = 6371.0, TOP = 6471.0;
const vec3 RAYLEIGH = vec3(5.8e-3, 13.5e-3, 33.1e-3);
const float MIE = 2.0e-3;
const vec3 OZONE = vec3(0.65e-3, 1.88e-3, 0.085e-3);

/** Amount of air, haze and ozone at a height. */
vec3 density(float height) {
  height = max(height, 0.0);
  return vec3(exp(-height / 8.0), exp(-height / 1.2), max(0.0, 1.0 - abs(height - 25.0) / 15.0));
}
vec3 opticalDepth(vec3 amount) {
  return RAYLEIGH * amount.x + MIE * 1.1 * amount.y + OZONE * amount.z;
}
/** Distance from p to the top of the atmosphere along d. */
float pathLength(vec3 p, vec3 d) {
  float b = dot(p, d);
  return -b + sqrt(max(0.0, b * b - dot(p, p) + TOP * TOP));
}
/** What is left of sunlight that reaches p. Zero in the shadow of the Earth. */
vec3 sunlight(vec3 p, vec3 sun) {
  float b = dot(p, sun);
  float closest = sqrt(max(0.0, dot(p, p) - b * b));
  float lit = b > 0.0 ? 1.0 : smoothstep(GROUND - 2.0, GROUND + 6.0, closest);
  if (lit == 0.0) return vec3(0.0);
  float total = pathLength(p, sun), dt = total / 10.0;
  vec3 amount = vec3(0.0);
  for (int i = 0; i < 10; i++) amount += density(length(p + sun * (float(i) + 0.5) * dt) - GROUND) * dt;
  return lit * exp(-opticalDepth(amount));
}
`;

const filterMaterial = (uniforms: Record<string, IUniform>) => skyMaterial({
  blend: 'filter',
  front: true,
  uniforms,
  vertexShader: /* glsl */ `
    ${SKY_PROJECTION}
    ${AIR}
    uniform mat3 uAxes;
    varying vec3 vDirection, vTransmitted;
    void main() {
      vec3 p = vec3(0.0, GROUND + 0.05, 0.0), d = normalize(vec3(position.x, max(position.y, 0.0), position.z));
      float total = pathLength(p, d);
      vec3 amount = vec3(0.0);
      for (int i = 0; i < 32; i++) {
        float t0 = float(i) / 32.0, t1 = float(i + 1) / 32.0;
        t0 *= t0 * total; t1 *= t1 * total;
        amount += density(length(p + d * 0.5 * (t0 + t1)) - GROUND) * (t1 - t0);
      }
      vTransmitted = exp(-opticalDepth(amount));
      vDirection = uAxes * position;
      gl_Position = projectSky(vDirection);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uSun;
    uniform float uDimming, uDisc;
    varying vec3 vDirection, vTransmitted;
    void main() {
      // Softened: the true filter would leave the rising Moon too dark for a screen.
      vec3 filtered = pow(vTransmitted, vec3(0.42));
      float fromSun = length(normalize(vDirection) - uSun);
      float dimming = mix(1.0, uDimming, smoothstep(uDisc * 1.02, uDisc * 1.5, fromSun));
      gl_FragColor = vec4(filtered * dimming, 1.0);
    }`,
});

const glowMaterial = (uniforms: Record<string, IUniform>) => skyMaterial({
  blend: 'veil',
  front: true,
  uniforms,
  vertexShader: /* glsl */ `
    ${SKY_PROJECTION}
    ${AIR}
    uniform mat3 uAxes;
    uniform float uSunAlt;
    varying vec3 vDirection, vRayleigh, vMie;
    const int STEPS = 28;
    void main() {
      vec3 p = vec3(0.0, GROUND + 0.05, 0.0), d = normalize(vec3(position.x, max(position.y, 0.0), position.z));
      vec3 sun = vec3(cos(uSunAlt), sin(uSunAlt), 0.0);
      float total = pathLength(p, d);
      vec3 amount = vec3(0.0);
      vRayleigh = vec3(0.0);
      vMie = vec3(0.0);
      float t0 = 0.0;
      for (int i = 0; i < STEPS; i++) {
        float s = float(i + 1) / float(STEPS), t1 = s * s * total, dt = t1 - t0;
        vec3 q = p + d * 0.5 * (t0 + t1);
        vec3 here = density(length(q) - GROUND) * dt;
        amount += here;
        vec3 light = sunlight(q, sun) * exp(-opticalDepth(amount - 0.5 * here));
        vRayleigh += light * RAYLEIGH * here.x;
        vMie += light * MIE * here.y;
        t0 = t1;
      }
      vDirection = uAxes * position;
      gl_Position = projectSky(vDirection);
    }`,
  fragmentShader: /* glsl */ `
    ${NOISE}
    uniform vec3 uUp, uSun;
    uniform float uSunHeight, uExposure, uUncovered, uTotality, uMoonlight, uGlare;
    varying vec3 vDirection, vRayleigh, vMie;
    float henyeyGreenstein(float mu, float g) {
      return 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
    }
    void main() {
      vec3 d = normalize(vDirection);
      float mu = dot(d, uSun), height = max(dot(d, uUp), 0.0);
      // Light scattered more than once comes from all sides: part of the phase function is flat.
      float rayleighPhase = 0.0597 * (1.0 + mu * mu) * 0.8 + 0.035;
      vec3 light = vRayleigh * rayleighPhase + vMie * (0.75 * henyeyGreenstein(mu, 0.72) + 0.02);
      light *= uUncovered * uExposure;
      // Glare in air and eye, kept below the brightness of the disc so that an eclipsed Sun stays readable.
      float fromSun = degrees(length(d - uSun));
      vec3 glare = (vMie + 0.002) * 14.0 * uGlare * (2.5 * exp(-fromSun / 0.7) + exp(-fromSun / 2.5) + 0.35 * exp(-fromSun / 9.0)) * min(uExposure, 40.0) / 13.0;
      // The part of the sky lit only by the rest of the sky: blue, and most of the light once the Sun is down.
      float dusk = smoothstep(0.10, -0.10, uSunHeight), deep = smoothstep(-0.10, -0.26, uSunHeight);
      light *= mix(vec3(1.0), vec3(0.44, 1.0, 1.22), dusk * (1.0 - 0.5 * exp(-height * 9.0)));
      light += uUncovered * dusk * (1.0 - deep) * vec3(0.012, 0.032, 0.085) * (1.0 + exp(-height * 4.0));
      vec3 color = pow(1.0 - exp(-light), vec3(1.0 / 2.2));
      color = clamp(mix(vec3(dot(color, vec3(0.2, 0.7, 0.1))), color, 1.35), 0.0, 1.0);
      color = 1.0 - (1.0 - color) * exp(-glare);

      // In totality we stand in a shadow some 200 km wide and see sunlit air beyond it all around.
      vec3 eclipsed = mix(vec3(0.055, 0.085, 0.175), vec3(0.09, 0.12, 0.20), exp(-height * 4.0));
      eclipsed += vec3(0.80, 0.43, 0.10) * exp(-height * 13.0) + vec3(0.16, 0.13, 0.08) * exp(-height * 5.0);
      color = mix(color, eclipsed, uTotality);

      // Airglow, starlight and moonlight keep even the darkest sky from being black.
      vec3 night = vec3(0.016, 0.023, 0.042) * (1.0 + 1.2 * exp(-height * 5.0));
      night += uMoonlight * vec3(0.045, 0.075, 0.135) * (1.0 + 0.6 * exp(-height * 4.0));
      gl_FragColor = vec4(dither(max(color, night)), 1.0);
    }`,
});
