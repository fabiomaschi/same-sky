/** One material for every ball that the Sun lights; small variations are switched on per body. */
import { ShaderMaterial, Vector3, type IUniform } from 'three';
import { BODIES } from '../../astro';
import type { BodyId } from '../../core/types';
import { TEXTURES } from '../../data';
import { FRAGMENT_HEAD, FRAGMENT_TAIL, SUNLIGHT, VERTEX_HEAD, VERTEX_PROJECT } from './glsl';
import type { MapLoader } from './textures';

export type LitBody = Exclude<BodyId, 'sun'>;

export interface PlanetUniforms {
  [name: string]: IUniform;
  sunKm: IUniform<Vector3>;
  occluderKm: IUniform<Vector3>;
  occluderRadiusKm: IUniform<number>;
  radiusKm: IUniform<number>;
  /** Polar radius / equatorial radius. */
  squash: IUniform<number>;
  /** Camera seen from the centre of the ball, km. */
  eyeKm: IUniform<Vector3>;
}

const VERTEX = /* glsl */`
${VERTEX_HEAD}
uniform float radiusKm;
uniform float squash;
varying vec2 vMapUv;
varying vec3 vNormalWorld;
varying vec3 vPointKm;

void main() {
  vMapUv = uv;
  // The ball is a unit sphere, stretched by the model matrix; light needs its true shape.
  mat3 turn = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz));
  vPointKm = turn * (position * vec3(1.0, squash, 1.0)) * radiusKm;
  vNormalWorld = turn * (position / vec3(1.0, squash, 1.0));
  ${VERTEX_PROJECT}
}
`;

const FRAGMENT = /* glsl */`
${FRAGMENT_HEAD}
${SUNLIGHT}
uniform sampler2D map;
uniform vec3 eyeKm;
varying vec2 vMapUv;
varying vec3 vNormalWorld;
varying vec3 vPointKm;

#ifdef IS_EARTH
uniform sampler2D nightMap;
uniform sampler2D cloudMap;

vec3 shade(vec3 normal, vec3 toSun, vec3 toEye, float sunHeight, vec2 sunlight) {
  vec3 ground = texture2D(map, vMapUv).rgb;
  float cloud = texture2D(cloudMap, vMapUv).r;
  float water = smoothstep(0.0, 0.06, ground.b - ground.r) * (1.0 - smoothstep(0.12, 0.3, ground.g));

  float day = max(sunHeight, 0.0) * sunlight.x;
  // The air scatters some light a little way into the night.
  float twilight = 0.05 * smoothstep(-0.14, 0.12, sunHeight) * sunlight.x;
  vec3 color = mix(ground * 1.25, vec3(0.92), cloud * 0.9) * (day * 1.15 + twilight);

  vec3 halfway = normalize(toSun + toEye);
  float glint = pow(max(dot(normal, halfway), 0.0), 140.0) * 0.55 + pow(max(dot(normal, halfway), 0.0), 24.0) * 0.07;
  color += vec3(1.0, 0.93, 0.8) * glint * water * (1.0 - cloud) * day;

  vec3 cities = texture2D(nightMap, vMapUv).rgb;
  // Seen from close by, the glow of a city would be one huge bright pixel of the map.
  float afar = smoothstep(10.0, 250.0, length(eyeKm - vPointKm));
  color += cities * cities * vec3(3.0, 2.4, 1.6) * (1.0 - 0.75 * cloud) * smoothstep(0.03, -0.12, sunHeight) * afar;

  // Looking through more air towards the edge of the disc.
  float edge = pow(1.0 - max(dot(normal, toEye), 0.0), 3.0);
  float lit = smoothstep(-0.12, 0.35, sunHeight) * sunlight.x;
  return color + vec3(0.17, 0.42, 0.95) * (0.045 + edge * 0.75) * lit;
}
#endif

#ifdef IS_MOON
uniform vec3 earthDirection;
/** How full the Earth is in the Moon's sky, 0..1. */
uniform float earthPhase;
/** Grows as the Moon sinks into the shadow, as an eye or a camera would adapt. */
uniform float umbraExposure;

vec3 shade(vec3 normal, vec3 toSun, vec3 toEye, float sunHeight, vec2 sunlight) {
  vec3 ground = pow(texture2D(map, vMapUv).rgb, vec3(1.2));
  float mu0 = max(sunHeight, 0.0), mu = max(dot(normal, toEye), 0.0);
  // Lommel-Seeliger: dusty ground makes the full Moon look like a flat disc, not like a ball.
  float dust = 2.0 * mu0 / max(mu0 + mu, 1e-3);
  float reflected = mix(mu0, dust, 0.7) * 1.3;
  // In the umbra the only light left has been bent through the Earth's air: all its sunrises and sunsets.
  vec3 ember = mix(vec3(1.0, 0.36, 0.14), vec3(0.62, 0.13, 0.04), sunlight.y) * umbraExposure;
  vec3 light = vec3(sunlight.x) + ember * (1.0 - sunlight.x);
  float earthshine = 0.0065 * earthPhase * max(dot(normal, earthDirection), 0.0);
  return ground * (light * reflected + vec3(0.8, 0.95, 1.2) * earthshine);
}
#endif

#ifdef IS_SATURN
uniform sampler2D ringMap;
uniform vec3 pole;
uniform vec2 ringRadiiKm;

/** Shadow of the rings on the clouds. */
float throughRings(vec3 toSun) {
  float along = -dot(vPointKm, pole) / dot(toSun, pole);
  if (along <= 0.0) return 1.0;
  float u = (length(vPointKm + toSun * along) - ringRadiiKm.x) / (ringRadiiKm.y - ringRadiiKm.x);
  return u > 0.0 && u < 1.0 ? 1.0 - 0.85 * texture2D(ringMap, vec2(u, 0.5)).a : 1.0;
}
#endif

#if !defined(IS_EARTH) && !defined(IS_MOON)
vec3 shade(vec3 normal, vec3 toSun, vec3 toEye, float sunHeight, vec2 sunlight) {
  float light = max(sunHeight, 0.0) * sunlight.x * 1.3;
  #ifdef IS_SATURN
    light *= throughRings(toSun);
  #endif
  return texture2D(map, vMapUv).rgb * (light + 0.0015);
}
#endif

void main() {
  vec3 normal = normalize(vNormalWorld);
  vec3 toSun = normalize(sunKm - vPointKm);
  vec3 toEye = normalize(eyeKm - vPointKm);
  gl_FragColor = vec4(shade(normal, toSun, toEye, dot(normal, toSun), sunlightAt(vPointKm)), 1.0);
  ${FRAGMENT_TAIL}
}
`;

export function createPlanetMaterial(id: LitBody, maps: MapLoader): ShaderMaterial & { uniforms: PlanetUniforms } {
  const { color, radiusKm } = BODIES[id];
  const uniforms: PlanetUniforms = {
    map: maps.uniform(id === 'earth' ? TEXTURES.earthDay : TEXTURES[id], color),
    sunKm: { value: new Vector3() },
    sunRadiusKm: { value: BODIES.sun.radiusKm },
    occluderKm: { value: new Vector3() },
    occluderRadiusKm: { value: 0 },
    radiusKm: { value: radiusKm },
    squash: { value: 1 },
    eyeKm: { value: new Vector3() },
  };
  if (id === 'earth') {
    uniforms.nightMap = maps.uniform(TEXTURES.earthNight, 'black');
    uniforms.cloudMap = maps.uniform(TEXTURES.earthClouds, 'black');
  }
  if (id === 'moon') {
    uniforms.earthDirection = { value: new Vector3() };
    uniforms.earthPhase = { value: 0 };
    uniforms.umbraExposure = { value: 0 };
  }
  if (id === 'saturn') uniforms.pole = { value: new Vector3() };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    defines: { [`IS_${id.toUpperCase()}`]: '' },
  });
  return material as ShaderMaterial & { uniforms: PlanetUniforms };
}
