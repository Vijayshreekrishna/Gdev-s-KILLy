/**
 * The realistic materials, built on three's physically based materials so they take light and reflections from the
 * sky photo, then patched for what a monsoon stream needs:
 * - water: flowing ripples and raindrop rings as a moving normal field, foam that breaks up with noise, see-through
 *   when you look down, mirror-like at a glance; the still branch of a fork stops flowing;
 * - stream bed: river pebbles with moving caustic light;
 * - banks: five photo materials blended per vertex (mud, leafy ground, mossy rock, laterite, carved stone), darker
 *   and glossier where wet;
 * - falling water sheets for falls, chutes and curtains.
 */
import { Color, DoubleSide, MeshStandardMaterial, ShaderMaterial, UniformsLib, UniformsUtils, type Texture } from 'three';
import { NOISE_GLSL, shareAir, worldMaterial } from './air.ts';
import type { Assets } from './assets.ts';
import { THEME } from './theme.ts';

export const clock = { uTime: { value: 0 }, uFlow: { value: 1.5 }, uRain: { value: 1 }, uWet: { value: THEME.look.wet } };

const RIPPLE_GLSL = /* glsl */ `
// expanding raindrop rings: returns the slope (d/du, d/dv) of the water at p
vec2 ripples(vec2 p, float t) {
  vec2 cell = floor(p), f = fract(p), g = vec2(0.0);
  float ph = hash12(cell), tt = fract(t * (0.9 + 0.5 * ph) + ph * 7.0);
  vec2 c = vec2(hash12(cell + 7.1), hash12(cell + 3.7)) * 0.6 + 0.2, d = f - c; float r = length(d) + 1e-4;
  float ring = sin((r - tt * 0.45) * 70.0) * smoothstep(0.08, 0.0, abs(r - tt * 0.45)) * (1.0 - tt) * step(0.25, hash12(cell + floor(t * (0.9 + 0.5 * ph) + ph * 7.0)));
  return d / r * ring;
}`;

/** The course surface. THEME.surface.mode: 0 flowing water; 1 a wet film over the bed; 2 only the still mirror of a fork (solid ground elsewhere). */
export function waterMaterial(env: Texture) {
  const m = new MeshStandardMaterial({ color: THEME.surface.color, roughness: 0.035, metalness: 0, transparent: true, envMap: env, envMapIntensity: 1.25 });
  return worldMaterial(m, (sh) => {
    Object.assign(sh.uniforms, clock);
    sh.vertexShader = 'attribute vec2 aFlow; attribute float aFoam; attribute float aStill; varying vec2 vFlow; varying float vFoam; varying float vStill;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlow = aFlow; vFoam = aFoam; vStill = aStill;');
    sh.fragmentShader = 'uniform float uTime, uFlow, uRain; varying vec2 vFlow; varying float vFoam; varying float vStill; float foamMask = 0.0;\n' + NOISE_GLSL + RIPPLE_GLSL + /* glsl */ `
      float waterH(vec2 p) { return fbm3(p) * 0.6 + vnoise(p * 2.7 + vec2(uTime * 0.4, 0.0)) * 0.25; }
      ` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float run = uTime * uFlow * (1.0 - vStill); vec2 fp = vec2(vFlow.x * 4.0, vFlow.y * 1.3 - run * 1.3);
          float streak = fbm3(vec2(vFlow.x * 5.0, vFlow.y * 1.4 - run * 1.4));
          foamMask = ${THEME.surface.mode === 0 ? '1.0' : '0.0'} * smoothstep(0.4, 0.9, vFoam * (0.4 + 1.1 * fbm3(fp * 2.6))) + smoothstep(0.8, 0.95, streak * fbm3(fp * 0.7 + 3.0) * 1.6) * 0.18 * (1.0 - vStill);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.86, 0.84), clamp(foamMask, 0.0, 1.0)); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(roughnessFactor, 0.0, vStill), 0.55, clamp(foamMask, 0.0, 1.0));')
      .replace('#include <normal_fragment_maps>', `
        { float run = uTime * uFlow * (1.0 - vStill); vec2 p = vec2(vFlow.x * 3.0, vFlow.y * 1.6 - run * 1.6); float e = 0.06;
          float h0 = waterH(p), hu = waterH(p + vec2(e, 0.0)), hv = waterH(p + vec2(0.0, e));
          vec2 slope = vec2(hu - h0, hv - h0) / e * mix(0.28, 0.03, vStill);
          slope += (ripples(vFlow * 7.0, uTime) + ripples(vFlow * 11.0 + 3.3, uTime * 1.3) * 0.6) * 0.22 * uRain;
          vec3 mapN = normalize(vec3(-slope, 1.0));
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(vFlow), st1 = dFdy(vFlow); vec3 N = normal;
          vec3 q1p = cross(q1, N), q0p = cross(N, q0); vec3 T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y;
          float det = max(dot(T, T), dot(B, B)), sc = det == 0.0 ? 0.0 : inversesqrt(det);
          normal = normalize(T * (mapN.x * sc) + B * (mapN.y * sc) + N * mapN.z); }`)
      .replace('#include <opaque_fragment>', `{ float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
          diffuseColor.a = clamp(mix(0.74, 0.97, fres) + foamMask * 0.6 + vStill * 0.35, 0.0, 1.0);
          ${THEME.surface.mode === 1 ? 'diffuseColor.a = mix(0.35, 0.9, fres) + vStill * 0.5;' : THEME.surface.mode === 2 ? 'diffuseColor.a = vStill * mix(0.75, 0.97, fres); if (diffuseColor.a < 0.01) discard;' : ''} }
        #include <opaque_fragment>`);
  }, 'water');
}

export function bedMaterial(a: Assets) {
  const t = a.tex.bed;
  const m = new MeshStandardMaterial({ map: t.map, normalMap: t.normal, roughnessMap: t.rough, roughness: THEME.surface.bedRough, color: new Color(...THEME.surface.bedTint) });
  return worldMaterial(m, (sh) => {
    Object.assign(sh.uniforms, clock);
    sh.fragmentShader = 'uniform float uTime, uFlow;\n' + NOISE_GLSL + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 p = vMapUv * 1.6 + vec2(0.0, -uTime * uFlow * 0.6); float c = abs(vnoise(p * 3.0) - vnoise(p * 3.0 + vec2(uTime * 0.7, 1.3)));
        totalEmissiveRadiance += diffuseColor.rgb * pow(1.0 - clamp(c * 3.0, 0.0, 1.0), 6.0) * ${THEME.surface.mode === 0 ? '0.35' : '0.0'}; }`);
  }, 'bed');
}

export function bankMaterial(a: Assets) {
  const T = a.tex, m = new MeshStandardMaterial({ map: T.mud.map, normalMap: T.mud.normal, roughnessMap: T.mud.rough, roughness: 1, color: new Color(...THEME.look.bankTint) });
  return worldMaterial(m, (sh) => {
    Object.assign(sh.uniforms, clock);
    const sets = { Grass: T.ground, Rock: T.stone, Lat: T.earth, Stone: T.stone };
    for (const [k, v] of Object.entries(sets)) { sh.uniforms[`t${k}`] = { value: v.map }; sh.uniforms[`n${k}`] = { value: v.normal }; sh.uniforms[`r${k}`] = { value: v.rough }; }
    sh.vertexShader = 'attribute vec4 aW; attribute float aStone; varying vec4 vW; varying float vStone; varying float vBankY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = aW; vStone = aStone; vBankY = (modelMatrix * vec4(position, 1.0)).y / ' + THEME.K.toFixed(1) + ';');
    const decl = Object.keys(sets).map((k) => `uniform sampler2D t${k}, n${k}, r${k};`).join('\n');
    // only read the photo layers that are present here (most pixels use one or two)
    const blend = (s: string, mapName: string, pre: string) => `pick5(${mapName}, ${pre}Grass, ${pre}Rock, ${pre}Lat, ${pre}Stone, vMapUv)`;
    const PICK = `vec4 pick5(sampler2D a, sampler2D b, sampler2D c, sampler2D d, sampler2D e, vec2 uv) { vec4 o = vec4(0.0);
      if (vW.x > 0.02) o += texture2D(a, uv * 0.9) * vW.x; if (vW.y > 0.02) o += texture2D(b, uv * 0.7) * vW.y; if (vW.z > 0.02) o += texture2D(c, uv * 0.5) * vW.z;
      if (vW.w > 0.02) o += texture2D(d, uv * 0.8) * vW.w; if (vStone > 0.02) o += texture2D(e, uv * vec2(1.6, 0.9)) * vStone; return o / max(0.001, (vW.x > 0.02 ? vW.x : 0.0) + (vW.y > 0.02 ? vW.y : 0.0) + (vW.z > 0.02 ? vW.z : 0.0) + (vW.w > 0.02 ? vW.w : 0.0) + (vStone > 0.02 ? vStone : 0.0)); }`;
    sh.fragmentShader = 'uniform float uWet; varying vec4 vW; varying float vStone; varying float vBankY;\n' + NOISE_GLSL + decl + '\n' + PICK + '\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `vec4 texelColor = ${blend('texture2D', 'map', 't')}; diffuseColor *= texelColor;
        diffuseColor.rgb *= mix(1.0, 0.55, vW.x * uWet) * mix(vec3(1.0), vec3(0.78, 0.8, 0.86), vStone);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(${THEME.look.farTint.join(', ')}), smoothstep(${THEME.look.farFrom.toFixed(2)}, ${THEME.look.farTo.toFixed(2)}, abs(vMapUv.x) / ${THEME.surface.bankScale.toFixed(2)}));`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness * ${blend('texture2D', 'roughnessMap', 'r')}.g; roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.45, uWet * (0.4 + 0.6 * vW.x));`)
      .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `vec3 mapN = ${blend('texture2D', 'normalMap', 'n')}.xyz * 2.0 - 1.0;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (THEME.bankGLSL ?? ''));
  }, 'banks');
}

/** A sheet of falling water: streaks rushing down, foam at the foot. uv.y = 1 at the lip, 0 at the foot. */
export function fallMaterial() {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, fog: true,
    uniforms: shareAir(UniformsUtils.merge([UniformsLib.fog, { uTime: clock.uTime, uTint: { value: new Color(0.75, 0.8, 0.78) } }])),
    vertexShader: '#include <fog_pars_vertex>\nvarying vec2 vUv; void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: '#include <fog_pars_fragment>\n' + NOISE_GLSL + `uniform float uTime; uniform vec3 uTint; varying vec2 vUv;
      void main() { float s = fbm3(vec2(vUv.x * 18.0, vUv.y * 2.5 + uTime * 3.5)); float a = smoothstep(0.35, 0.8, s) * 0.6 + 0.08 + smoothstep(0.25, 0.0, vUv.y) * 0.5;
        gl_FragColor = vec4(uTint * (0.8 + 0.4 * s), clamp(a, 0.0, 0.95) * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x));
        #include <fog_fragment>
      }`,
  });
  m.uniforms.uTime = clock.uTime; return m;
}
