/**
 * The paper boat and the small floating things, made in code:
 * - the boat is folded from a sheet of newspaper (a canvas page with columns, a headline and a halftone photo); its
 *   faceted hull darkens and turns glossy from the waterline up as it soaks;
 * - marigold heads, a folded paper scrap that dries the boat, a whirlpool swirl, and the rain.
 */
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, ConeGeometry, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, ShaderMaterial, SphereGeometry, type Texture } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE_GLSL, worldMaterial } from './air.ts';
import { rng } from './sim.ts';

/** A newspaper page. */
export function newspaper(): Texture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d')!, r = rng(42);
  c.fillStyle = '#e9e2d0'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${90 + r() * 60},${80 + r() * 50},${60 + r() * 40},${0.03 + r() * 0.05})`; c.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1); }
  c.fillStyle = '#2a2724'; c.fillRect(24, 22, 464, 34); c.fillStyle = '#e9e2d0'; for (let x = 34; x < 470; x += 26 + r() * 20) c.fillRect(x, 30, 14 + r() * 10, 18);
  c.fillStyle = 'rgba(30,28,26,0.85)'; c.fillRect(24, 64, 464, 3);
  for (let col = 0; col < 4; col++) { const x0 = 24 + col * 118; for (let y = 78; y < 490; y += 9) { if (col === 1 && y > 150 && y < 290) continue; let x = x0; while (x < x0 + 108) { const w = 4 + r() * 16; c.fillStyle = `rgba(40,36,34,${0.55 + r() * 0.3})`; c.fillRect(x, y, Math.min(w, x0 + 108 - x), 3); x += w + 3; } } }
  for (let y = 150; y < 290; y += 5) for (let x = 142; x < 250; x += 5) { const d = 0.5 + 0.5 * Math.sin(x * 0.05 + y * 0.03) * Math.cos(y * 0.04); c.fillStyle = '#2a2724'; c.beginPath(); c.arc(x, y, 0.4 + d * 2.2, 0, 6.28); c.fill(); }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

/** A classic folded paper boat, about 42 cm long, pointing to -z, sitting on y = 0 (the waterline is near y = 0.025). */
export function boatGeometry() {
  const P = {
    tipF: [0, 0.075, -0.21], tipB: [0, 0.075, 0.21],
    blF: [-0.035, 0, -0.12], blB: [-0.035, 0, 0.12], brF: [0.035, 0, -0.12], brB: [0.035, 0, 0.12],
    tlF: [-0.062, 0.07, -0.1], tlB: [-0.062, 0.07, 0.1], trF: [0.062, 0.07, -0.1], trB: [0.062, 0.07, 0.1],
    sF: [0, 0.07, -0.13], sB: [0, 0.07, 0.13], sT: [0, 0.18, 0.005],
  } as Record<string, number[]>;
  const tris: [string, string, string][] = [
    ['blF', 'blB', 'tlB'], ['blF', 'tlB', 'tlF'], ['brF', 'trB', 'brB'], ['brF', 'trF', 'trB'], // sides
    ['blF', 'brF', 'brB'], ['blF', 'brB', 'blB'], // bottom
    ['blF', 'tlF', 'tipF'], ['brF', 'tipF', 'trF'], ['blF', 'tipF', 'brF'], // front point
    ['blB', 'tipB', 'tlB'], ['brB', 'trB', 'tipB'], ['blB', 'brB', 'tipB'], // back point
    ['sF', 'sB', 'sT'], // sail
  ];
  const pos: number[] = [], uv: number[] = [];
  for (const t of tris) for (const k of t) { const p = P[k]; const off = k.startsWith('s') ? 0 : 0; pos.push(p[0] + off, p[1], p[2]); uv.push(0.5 + p[2] * 2.1, 0.15 + (p[1] + Math.abs(p[0]) * 1.4) * 4.2); }
  const sail2 = [P.sF, P.sT, P.sB].flatMap((p) => [p[0] + 0.006, p[1], p[2]]); pos.push(...sail2); uv.push(0.2, 0.3, 0.45, 0.8, 0.7, 0.3);
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
export const soakU = { value: 0 };
/** Paper: soft, faintly translucent; from the waterline up it darkens and turns glossy as the boat soaks. */
export function paperMaterial(page: Texture) {
  const m = new MeshStandardMaterial({ map: page, roughness: 0.92, side: DoubleSide, color: new Color(0.82, 0.8, 0.76) });
  return worldMaterial(m, (sh) => {
    sh.uniforms.uSoak = soakU;
    sh.vertexShader = 'varying float vLocalY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLocalY = position.y;');
    sh.fragmentShader = 'uniform float uSoak; varying float vLocalY; float wetP = 0.0;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n wetP = smoothstep(0.03 + uSoak * 0.14, 0.01 + uSoak * 0.14, vLocalY); diffuseColor.rgb *= mix(1.0, 0.62, wetP) * mix(1.0, 0.9, uSoak);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.35, wetP);');
  }, 'paper');
}

/** A marigold head: two rings of orange petals round a darker heart. */
export function marigoldGeometry() {
  const parts: BufferGeometry[] = [];
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + ring * 0.3, rr = 0.025 + ring * 0.012, p = new SphereGeometry(1, 6, 4).toNonIndexed();
    p.scale(0.012, 0.006, 0.02 - ring * 0.003); p.rotateX(-0.5 + ring * 0.35); p.rotateY(-a); p.translate(Math.sin(a) * rr, 0.012 + (2 - ring) * 0.006, Math.cos(a) * rr); p.deleteAttribute('uv'); parts.push(p);
  }
  const g = mergeGeometries(parts)!; g.computeVertexNormals(); return g;
}
export const marigoldMaterial = () => worldMaterial(new MeshStandardMaterial({ color: '#ff8f12', emissive: new Color('#ff6a00'), emissiveIntensity: 0.35, roughness: 0.6 }));
/** A folded paper scrap with a warm glow: it dries the boat. */
export function foldMesh() {
  const g = new ConeGeometry(0.07, 0.05, 4); g.rotateY(Math.PI / 4); g.translate(0, 0.03, 0);
  return new Mesh(g, worldMaterial(new MeshStandardMaterial({ color: '#f4efe2', emissive: new Color('#ffcf6a'), emissiveIntensity: 0.9, roughness: 0.8 })));
}
/** A whirlpool: a spiral of foam turning on a dark dip. */
export function swirlMaterial(time: { value: number }) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE_GLSL + `uniform float uTime; varying vec2 vUv; void main() { float r = length(vUv); if (r > 1.0) discard; float a = atan(vUv.y, vUv.x);
      float spiral = sin(a * 3.0 + log(r + 0.05) * 9.0 + uTime * 5.0) * 0.5 + 0.5; float foam = smoothstep(0.55, 0.9, spiral * (0.6 + 0.6 * vnoise(vUv * 6.0 + uTime))) * smoothstep(1.0, 0.5, r) * smoothstep(0.05, 0.3, r);
      float dark = smoothstep(0.7, 0.0, r) * 0.45; gl_FragColor = vec4(mix(vec3(0.02, 0.03, 0.02), vec3(0.85, 0.88, 0.86), foam / max(0.001, foam + dark)), clamp(foam * 0.8 + dark, 0.0, 0.9)); }`,
  });
}

/** Rain: thin streaks in a box that follows the camera, falling fast and leaning with the wind. */
export function rainMesh(count: number, time: { value: number }) {
  const g = new PlaneGeometry(1, 1); g.translate(0, 0.5, 0); const r = rng(9), inst = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { inst[i * 4] = r(); inst[i * 4 + 1] = r(); inst[i * 4 + 2] = r(); inst[i * 4 + 3] = r(); }
  g.setAttribute('aSeed', new InstancedBufferAttribute(inst, 4));
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: time, uAmt: { value: 1 }, uCam: { value: [0, 0, 0] }, uWind: { value: [0.6, 0] }, uColor: { value: new Color(0.55, 0.6, 0.62) }, uFall: { value: 7.5 }, uLen: { value: 0.35 }, uWidth: { value: 0.004 } },
    vertexShader: `attribute vec4 aSeed; uniform float uTime, uAmt, uFall, uLen, uWidth; uniform vec3 uCam; uniform vec2 uWind; varying float vA; varying vec2 vUv;
      void main() { vec3 box = vec3(9.0, 7.0, 9.0); float fall = uFall * (1.0 + aSeed.w * 0.27);
        vec3 p = vec3(aSeed.x, 1.0 - fract(aSeed.y + uTime * fall / box.y), aSeed.z) * box - vec3(box.x * 0.5, 2.0, box.z * 0.5);
        p.xz += uWind * (1.0 - p.y / box.y);
        vec3 wp = uCam + vec3(mod(p.x - uCam.x, box.x) - box.x * 0.5, p.y, mod(p.z - uCam.z, box.z) - box.z * 0.5);
        vec3 dir = normalize(vec3(uWind.x / uFall, -1.0, uWind.y / uFall)); vec4 a = viewMatrix * vec4(wp, 1.0), b = viewMatrix * vec4(wp - dir * uLen * (1.0 + aSeed.w * 0.7), 1.0);
        vec2 side = normalize(vec2(-(b.y - a.y), b.x - a.x) + 1e-5) * uWidth * (1.0 + aSeed.x);
        vec4 mv = mix(a, b, position.y); mv.xy += side * position.x * 2.0;
        gl_Position = projectionMatrix * mv; vA = step(aSeed.z, uAmt) * smoothstep(0.3, 1.5, -mv.z) * smoothstep(9.0, 5.0, -mv.z); vUv = vec2(position.x + 0.5, position.y); }`,
    fragmentShader: 'uniform vec3 uColor; varying float vA; varying vec2 vUv; void main() { float e = 1.0 - abs(vUv.x - 0.5) * 2.0; gl_FragColor = vec4(uColor * vA * e * sin(vUv.y * 3.14159), 1.0); }',
  });
  const m = new InstancedMesh(g, mat, count); m.frustumCulled = false; return m;
}
