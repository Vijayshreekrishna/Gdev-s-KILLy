/**
 * Air for every world material: distance haze that glows toward the light, plus mist that pools low (in the stream
 * valley and the far gorge). three's fog chunks are replaced once; materials share the uniforms through
 * `worldMaterial()`, custom shaders include the fog chunks and call `shareAir()`.
 */
import { Color, ShaderChunk, Vector3, type Material } from 'three';

export const air = {
  uSunDir: { value: new Vector3(0, 0.5, -1).normalize() },
  uSunGlow: { value: new Color('#000') },
  uMistColor: { value: new Color('#ccd') },
  uMist: { value: 0.5 },
  uMistY: { value: -4 },
};

ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogDir;\n#endif';
ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
 uniform vec3 fogColor; uniform float fogDensity; varying float vFogDepth; varying vec3 vFogDir;
 uniform vec3 uSunDir, uSunGlow, uMistColor; uniform float uMist, uMistY;
#endif`;
ShaderChunk.fog_fragment = `#ifdef USE_FOG
 { vec3 fd = normalize(vFogDir); float sunF = pow(max(dot(fd, uSunDir), 0.0), 5.0);
   float haze = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
   float wy = cameraPosition.y + vFogDir.y;
   float mist = uMist * exp(-max(0.0, wy - uMistY) / 2.5) * (1.0 - exp(-vFogDepth / 30.0));
   gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor + uSunGlow * sunF, clamp(haze, 0.0, 1.0));
   gl_FragColor.rgb = mix(gl_FragColor.rgb, uMistColor + uSunGlow * sunF * 0.5, clamp(mist, 0.0, 0.9)); }
#endif`;

type Shader = { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string };
export function shareAir(u: Record<string, { value: unknown }>) { Object.assign(u, air); return u; }
/** Give a built-in material the shared air, plus optional shader edits of your own. */
export function worldMaterial<M extends Material>(m: M, extra?: (shader: Shader) => void, key = ''): M {
  m.onBeforeCompile = (sh) => { shareAir(sh.uniforms as never); extra?.(sh as never); };
  m.customProgramCacheKey = () => `air${key}${extra ? '+' + extra.toString().length : ''}`;
  return m;
}

export const NOISE_GLSL = /* glsl */ `
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm3(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s / 0.875; }
`;
