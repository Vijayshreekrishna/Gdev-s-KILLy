/**
 * The camera lens, in one pass after the scene, for a macro look at a tiny boat:
 * - depth of field: sharp at the boat, softly blurred near and far (read from the scene's depth and mip levels),
 *   which is what makes a 40 cm boat in a stream read as small and real;
 * - raindrops on the lens that refract the image and now and then run down; a splash covers it after a fall;
 * - bloom from the small mip levels, a speed blur at the edges, colour grade, vignette, a flash and fine grain;
 * - a gentle fisheye dolly zoom with speed (from Meng To's recipe).
 * The scene is drawn into a linear HDR target with mipmaps and a depth texture; tone mapping and sRGB happen here.
 *
 * With CONFIG.lens 'ascii' the picture is redrawn as monospace letters, in two passes so the letters stay crisp:
 * 1. cells: one fragment per character cell works out the cell's colour (the average over its area, graded, tone
 *    mapped) and its letter (a line character along outlines from depth or strong edges, otherwise by brightness)
 *    into a tiny texture. No depth of field, speed blur, drops or grain here: they only make letters flicker.
 * 2. letters: at the screen's full pixel density, each pixel reads its cell and the glyph atlas, which is drawn at
 *    exactly one cell's size in device pixels, so letters map pixel for pixel like a terminal.
 * The scene itself renders at `sceneScale` (lower on phones, dropped when frames are slow); the letters never blur.
 * THEME.ascii can set the letters, their font, one ink colour, the colour wash and the cell count.
 */
import { CONFIG } from './config.ts';
import { THEME } from './theme.ts';
import { CanvasTexture, NearestFilter, Camera, Color, DepthTexture, FloatType, HalfFloatType, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PerspectiveCamera, Scene, ShaderMaterial, BufferGeometry, Float32BufferAttribute, Vector2, Vector3, WebGLRenderTarget, type WebGLRenderer } from 'three';

/** characters by brightness, dark to light, then the four line characters for edges: | \ - / */
export const RAMP = THEME.ascii?.ramp ?? [' ', '.', ':', ';', 'i', 'o', 'x', '%', '#', '@'], GLYPHS = [...RAMP, '|', '\\', '-', '/'];
export const ASCII = CONFIG.lens === 'ascii';
const INK = THEME.ascii?.ink, FONT = THEME.ascii?.font ?? "'Cascadia Mono', Consolas, 'DejaVu Sans Mono', Menlo, monospace";

/** the glyphs drawn at exactly one cell's size in device pixels (sampled nearest), so letters are crisp at any size */
function glyphAtlas(cw: number, ch: number) {
  const c = document.createElement('canvas'); c.width = cw * GLYPHS.length; c.height = ch; const x = c.getContext('2d')!;
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `${Math.max(6, Math.floor(Math.min(ch * 0.74, cw * 1.55)))}px ${FONT}`; // a monospace letter is about 0.6 em wide
  GLYPHS.forEach((g, i) => x.fillText(g, i * cw + cw / 2, Math.round(ch * 0.54)));
  const t = new CanvasTexture(c); t.minFilter = NearestFilter; t.magFilter = NearestFilter; t.generateMipmaps = false; return t;
}
export const fisheye = (w: number) => ({ spread: 1 + 0.5 * w, curve: 0.22 * w * w });
export function dolly(cam: PerspectiveCamera, subject: Vector3, offset: Vector3, look: Vector3, fov: number, w: number) {
  const { spread, curve } = fisheye(w);
  cam.position.copy(offset).divideScalar(spread).add(subject);
  cam.fov = (2 * Math.atan(Math.tan(((fov / 2) * Math.PI) / 180) * spread * (1 + curve)) * 180) / Math.PI;
  cam.lookAt(look); cam.updateProjectionMatrix();
  return curve;
}

export interface LensLook { curve: number; anchor: Vector2; focus: number; dof: number; drops: number; splash: number; blur: number; bloom: number; grain: number; lift: Color; sat: number; vignette: number; flash: Color; flashAmt: number; time: number }

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const COMMON = /* glsl */ `
  float hash2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
`;

export class Lens {
  rt: WebGLRenderTarget; mat: ShaderMaterial;
  /** draw the plain picture even when the lens is 'ascii' (for comparing) */
  raw = false;
  /** scene resolution as a share of CSS pixels (the letters themselves always use the full pixel ratio) */
  sceneScale = 1;
  /** the size of one character cell, in CSS pixels */
  cellCss = new Vector2(10, 17);
  private scene = new Scene(); private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1); private renderer: WebGLRenderer; private quad: Mesh;
  private cells: WebGLRenderTarget | null = null; private cellMat: ShaderMaterial | null = null; private letterMat: ShaderMaterial | null = null; private atlasKey = '';
  constructor(renderer: WebGLRenderer, samples = 0) {
    this.renderer = renderer;
    this.rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, depthTexture: new DepthTexture(4, 4, FloatType) });
    const tri = new BufferGeometry(); tri.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.mat = new ShaderMaterial({
      uniforms: {
        tScene: { value: this.rt.texture }, tDepth: { value: this.rt.depthTexture }, uNear: { value: 0.05 }, uFar: { value: 300 }, uCurve: { value: 0 }, uAnchor: { value: new Vector2(0.5, 0.4) }, uAspect: { value: 1 },
        uFocus: { value: 1 }, uDof: { value: 1 }, uDrops: { value: 1 }, uSplash: { value: 0 }, uBlur: { value: 0 }, uBloom: { value: 0.5 }, uGrain: { value: 0.03 }, uLift: { value: new Color() }, uSat: { value: 1 }, uVig: { value: 0.35 },
        uFlash: { value: new Color() }, uFlashAmt: { value: 0 }, uTime: { value: 0 }, uRes: { value: new Vector2(1, 1) },
      },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D tScene, tDepth; uniform float uNear, uFar, uCurve, uAspect, uFocus, uDof, uDrops, uSplash, uBlur, uBloom, uGrain, uSat, uVig, uFlashAmt, uTime; uniform vec2 uAnchor, uRes; uniform vec3 uLift, uFlash; varying vec2 vUv;
        ${COMMON}
        // drops on the lens: returns a refraction offset and how much of a drop is here
        vec3 drops(vec2 uv, float scale, float t, float amt) {
          vec2 p = uv * vec2(uAspect, 1.0) * scale; vec2 cell = floor(p); vec2 f = fract(p) - 0.5; float h = hash2(cell);
          if (h > amt) return vec3(0.0);
          float life = fract(t * (0.05 + h * 0.1) + h * 9.0); float slide = smoothstep(0.7, 1.0, life) * (life - 0.7) * 6.0;
          vec2 c = vec2(hash2(cell + 3.1) - 0.5, hash2(cell + 7.7) - 0.5 + slide) * 0.6; vec2 d = f - c; float r = 0.12 + h * 0.18;
          float m = smoothstep(r, r * 0.8, length(d * vec2(1.0, 0.85))) * smoothstep(1.0, 0.6, life);
          return vec3(-d * 0.9 / scale, m);
        }
        void main() {
          vec2 d = vUv - uAnchor; vec2 da = d * vec2(uAspect, 1.0); vec2 far = max(uAnchor, 1.0 - uAnchor) * vec2(uAspect, 1.0); float r2 = dot(da, da) / dot(far, far);
          vec2 uv = uAnchor + d * (1.0 + uCurve * r2) / (1.0 + uCurve);
          vec3 dr = drops(vUv, 9.0, uTime, 0.12 * uDrops) + drops(vUv + 0.37, 15.0, uTime * 1.3, 0.09 * uDrops) * 0.8;
          float wet = clamp(dr.z, 0.0, 1.0); uv += dr.xy * wet;
          // depth of field from mip levels
          float z = lin(texture2D(tDepth, uv).r), coc = clamp(abs(z - uFocus) / max(z, 0.05) * 1.5 - 0.08, 0.0, 1.0) * uDof + wet * 0.15;
          vec3 c = textureLod(tScene, uv, coc * 3.5).rgb;
          if (coc > 0.05) { vec2 o = vec2(coc * 0.006, 0.0); c = (c * 2.0 + textureLod(tScene, uv + o, coc * 4.0).rgb + textureLod(tScene, uv - o, coc * 4.0).rgb + textureLod(tScene, uv + o.yx * uAspect, coc * 4.0).rgb + textureLod(tScene, uv - o.yx * uAspect, coc * 4.0).rgb) / 6.0; }
          if (uBlur > 0.0) { float k = uBlur * smoothstep(0.1, 1.0, r2) * 0.04; vec3 acc = c; for (int i = 1; i <= 5; i++) acc += textureLod(tScene, uv - d * k * float(i), 1.5).rgb; c = acc / 6.0; }
          vec3 b = textureLod(tScene, uv, 3.0).rgb * 0.35 + textureLod(tScene, uv, 4.5).rgb * 0.35 + textureLod(tScene, uv, 6.0).rgb * 0.3;
          c += max(b - 1.1, 0.0) * uBloom;
          c *= 1.0 + wet * 0.08;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, uSat); c += uLift * (1.0 - smoothstep(0.0, 0.5, l)) * 0.05;
          c *= 1.0 - uVig * smoothstep(0.3, 1.3, r2);
          c = mix(c, uFlash, uFlashAmt);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += (hash2(vUv * uRes + fract(uTime * 7.31) * 100.0) - 0.5) * uGrain;
        }`,
      depthTest: false, depthWrite: false,
    });
    this.quad = new Mesh(tri, this.mat); this.quad.frustumCulled = false; this.scene.add(this.quad);
    if (ASCII) this.makeLetters();
  }

  private makeLetters() {
    this.cells = new WebGLRenderTarget(4, 4, { minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, depthBuffer: false });
    this.cellMat = new ShaderMaterial({
      uniforms: {
        tScene: { value: this.rt.texture }, tDepth: { value: this.rt.depthTexture }, uNear: { value: 0.05 }, uFar: { value: 300 }, uCurve: { value: 0 }, uAnchor: { value: new Vector2(0.5, 0.4) }, uAspect: { value: 1 },
        uBloom: { value: 0.5 }, uLift: { value: new Color() }, uSat: { value: 1 }, uVig: { value: 0.35 }, uFlash: { value: new Color() }, uFlashAmt: { value: 0 }, uExposure: { value: 1 },
        uGrid: { value: new Vector2(1, 1) }, uCellUv: { value: new Vector2(1, 1) }, uLod: { value: 2 }, uRamp: { value: RAMP.length },
      },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D tScene, tDepth; uniform float uNear, uFar, uCurve, uAspect, uBloom, uSat, uVig, uFlashAmt, uExposure, uLod, uRamp; uniform vec2 uAnchor, uGrid, uCellUv; uniform vec3 uLift, uFlash;
        ${COMMON}
        float lum(vec3 c) { float l = dot(c, vec3(0.299, 0.587, 0.114)); return l / (1.0 + l); }
        // three's ACES filmic curve and sRGB encoding, by hand: tone mapping is off while drawing into a target
        vec3 fitRRT(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
        vec3 aces(vec3 c) {
          const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
          const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
          return clamp(O * fitRRT(I * (c * uExposure / 0.6)), 0.0, 1.0);
        }
        vec3 srgb(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
        void main() {
          // this fragment is one cell; rows count from the top so the grid lines up with the page
          vec2 cell = vec2(floor(gl_FragCoord.x), uGrid.y - 1.0 - floor(gl_FragCoord.y));
          vec2 sUv = vec2((cell.x + 0.5) * uCellUv.x, 1.0 - (cell.y + 0.5) * uCellUv.y);
          vec2 d = sUv - uAnchor; vec2 da = d * vec2(uAspect, 1.0); vec2 far = max(uAnchor, 1.0 - uAnchor) * vec2(uAspect, 1.0); float r2 = dot(da, da) / dot(far, far);
          vec2 uv = uAnchor + d * (1.0 + uCurve * r2) / (1.0 + uCurve);
          vec3 c = textureLod(tScene, uv, uLod).rgb; // the average over the whole cell
          vec3 b = textureLod(tScene, uv, 3.0).rgb * 0.35 + textureLod(tScene, uv, 4.5).rgb * 0.35 + textureLod(tScene, uv, 6.0).rgb * 0.3;
          c += max(b - 1.1, 0.0) * uBloom;
          float lg = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(lg), c, uSat); c += uLift * (1.0 - smoothstep(0.0, 0.5, lg)) * 0.05;
          c *= 1.0 - uVig * smoothstep(0.3, 1.3, r2);
          c = mix(c, uFlash, uFlashAmt);
          vec3 col = clamp(srgb(aces(c)), 0.0, 1.0); float l = dot(col, vec3(0.299, 0.587, 0.114));
          // an edge between neighbouring cells draws a line character along it; flat areas draw by brightness
          vec2 px = uCellUv; float gi;
          float lL = lum(textureLod(tScene, uv - vec2(px.x, 0.0), 1.0).rgb), lR = lum(textureLod(tScene, uv + vec2(px.x, 0.0), 1.0).rgb);
          float lD = lum(textureLod(tScene, uv - vec2(0.0, px.y), 1.0).rgb), lU = lum(textureLod(tScene, uv + vec2(0.0, px.y), 1.0).rgb);
          vec2 gr = vec2(lR - lL, lU - lD); float mag = length(gr);
          // outlines where the depth jumps: flat surfaces have inverse depth changing linearly across the screen, so a bend in it marks a real outline
          float zc = lin(texture2D(tDepth, uv).r), zL = lin(texture2D(tDepth, uv - vec2(px.x, 0.0)).r), zR = lin(texture2D(tDepth, uv + vec2(px.x, 0.0)).r), zD = lin(texture2D(tDepth, uv - vec2(0.0, px.y)).r), zU = lin(texture2D(tDepth, uv + vec2(0.0, px.y)).r);
          vec2 gz = vec2(zR - zL, zU - zD); float ic = 1.0 / zc; vec2 lap = vec2(abs(1.0 / zL + 1.0 / zR - 2.0 * ic), abs(1.0 / zU + 1.0 / zD - 2.0 * ic)) / ic; float dz = max(lap.x, lap.y);
          if (dz > 0.25 && zc < uFar * 0.5 && l > 0.03) gi = uRamp + mod(floor((atan(gz.y, gz.x) + 0.3927) / 0.7854), 4.0);
          else if (mag > 0.7 && l > 0.15) gi = uRamp + mod(floor((atan(gr.y, gr.x) + 0.3927) / 0.7854), 4.0);
          else gi = floor(clamp(pow(l, 1.8) * 1.1, 0.0, 0.999) * uRamp); // a dim cell stays blank or a dot, so shapes stand out
          gl_FragColor = vec4(col, (gi + 0.5) / 32.0);
        }`,
      depthTest: false, depthWrite: false,
    });
    this.letterMat = new ShaderMaterial({
      uniforms: {
        tCells: { value: this.cells.texture }, tGlyph: { value: null }, uGrid: { value: new Vector2(1, 1) }, uCell: { value: new Vector2(10, 17) }, uH: { value: 1 }, uGlyphs: { value: GLYPHS.length },
        uInk: { value: new Color(INK ?? '#ffffff') }, uInkAmt: { value: INK ? 1 : 0 }, uWash: { value: THEME.ascii?.wash ?? 0.14 },
      },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        uniform sampler2D tCells, tGlyph; uniform vec2 uGrid, uCell; uniform float uH, uGlyphs, uInkAmt, uWash; uniform vec3 uInk;
        void main() {
          vec2 q = vec2(gl_FragCoord.x, uH - gl_FragCoord.y); // pixels from the top left
          vec2 cell = floor(q / uCell), local = vec2(fract(q.x / uCell.x), 1.0 - fract(q.y / uCell.y));
          vec4 t = texture2D(tCells, vec2(cell.x + 0.5, uGrid.y - cell.y - 0.5) / uGrid);
          float gi = floor(t.a * 32.0); vec3 col = t.rgb; float l = dot(col, vec3(0.299, 0.587, 0.114));
          float m = texture2D(tGlyph, vec2((gi + local.x) / uGlyphs, local.y)).r;
          vec3 hue = col / max(max(col.r, max(col.g, col.b)), 0.05);
          vec3 ink = mix(mix(hue, vec3(1.0), 0.1), uInk, uInkAmt) * (0.55 + 0.75 * sqrt(l)); // the scene's colour, or one ink (a green terminal)
          gl_FragColor = vec4(ink * m + mix(col, uInk * l, uInkAmt) * uWash, 1.0); // a faint wash of the cell's colour keeps big shapes readable
        }`,
      depthTest: false, depthWrite: false,
    });
  }

  setSize(w: number, h: number) {
    const p = this.renderer.getPixelRatio(), s = ASCII ? this.sceneScale : p, W = Math.max(1, Math.floor(w * s)), H = Math.max(1, Math.floor(h * s));
    this.rt.setSize(W, H); this.mat.uniforms.uAspect.value = w / Math.max(1, h); this.mat.uniforms.uRes.value.set(W, H);
    if (!ASCII || !this.cellMat || !this.letterMat || !this.cells) return;
    // a cell is about 1/cells of the short side, never under 8.5 CSS px wide (phones), in whole device pixels
    const css = Math.min(16, Math.max(8.5, Math.min(w, h) / (THEME.ascii?.cells ?? 54)));
    const cw = Math.max(5, Math.round(css * p)), ch = Math.round(cw * 1.7), DW = Math.max(1, Math.floor(w * p)), DH = Math.max(1, Math.floor(h * p));
    const cols = Math.ceil(DW / cw), rows = Math.ceil(DH / ch);
    this.cellCss.set(cw / p, ch / p); this.cells.setSize(cols, rows);
    const cu = this.cellMat.uniforms; cu.uGrid.value.set(cols, rows); cu.uCellUv.value.set(cw / DW, ch / DH); cu.uAspect.value = w / Math.max(1, h);
    cu.uLod.value = Math.max(0, Math.log2((cw * s) / p) - 0.6);
    const lu = this.letterMat.uniforms; lu.uGrid.value.set(cols, rows); lu.uCell.value.set(cw, ch); lu.uH.value = DH;
    const key = `${cw}x${ch}`; if (key !== this.atlasKey) { (lu.tGlyph.value as CanvasTexture | null)?.dispose(); lu.tGlyph.value = glyphAtlas(cw, ch); this.atlasKey = key; }
  }
  render(scene: Scene, camera: PerspectiveCamera | Camera, look: LensLook) {
    const c = camera as PerspectiveCamera, letters = ASCII && !this.raw && this.cellMat && this.letterMat && this.cells;
    const u = letters ? this.cellMat!.uniforms : this.mat.uniforms;
    u.uNear.value = c.near; u.uFar.value = c.far; u.uCurve.value = look.curve; u.uAnchor.value.copy(look.anchor);
    u.uBloom.value = look.bloom; u.uLift.value.copy(look.lift); u.uSat.value = look.sat; u.uVig.value = look.vignette; u.uFlash.value.copy(look.flash); u.uFlashAmt.value = look.flashAmt;
    if (!letters) { u.uFocus.value = look.focus; u.uDof.value = look.dof; u.uDrops.value = look.drops; u.uSplash.value = look.splash; u.uBlur.value = look.blur; u.uGrain.value = look.grain; u.uTime.value = look.time; }
    else u.uExposure.value = this.renderer.toneMappingExposure;
    this.renderer.setRenderTarget(this.rt); this.renderer.render(scene, camera);
    if (letters) {
      this.quad.material = this.cellMat!; this.renderer.setRenderTarget(this.cells); this.renderer.render(this.scene, this.cam);
      this.quad.material = this.letterMat!; this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.cam);
    } else { this.quad.material = this.mat; this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.cam); }
  }
}
