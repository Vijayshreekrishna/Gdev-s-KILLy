/**
 * The picture of a Game, driven by THEME (theme.ts): the course surface and its banks, props, obstacles, barriers,
 * pickups, gates, weather per stretch, the hero and the chase camera, through the Lens (depth of field, drops,
 * bloom). Real photo materials and models (CC0), sky-photo light and reflections, shadows and particles.
 * Everything is built in rule metres inside `root`, scaled by THEME.K, and drawn relative to a floating origin at
 * the hero, so long rides stay precise. It reads the Game and never changes its rules (it only generates the track
 * further ahead).
 */
import {
  BackSide, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, FogExp2, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, ShaderMaterial, SphereGeometry, SpriteMaterial, Sprite, Vector2, Vector3, WebGLRenderer,
  Float32BufferAttribute, type Material, type Object3D, type Texture,
} from 'three';
import { STRETCH, rng, stretchAt, type Ev, type Game, type Gate } from './sim.ts';
import { Path, type Frame } from './path.ts';
import { CH, buildChunk, type Prop } from './stream.ts';
import { air, worldMaterial } from './air.ts';
import { bankMaterial, bedMaterial, clock, fallMaterial, waterMaterial } from './materials.ts';
import { rainMesh, soakU, swirlMaterial } from './boat.ts';
import { ASCII, Lens, dolly } from './lens.ts';
import { THEME, type Hero, type Look } from './theme.ts';
import type { Assets } from './assets.ts';
import { CONFIG } from './config.ts';

export const K = THEME.K, HOVER = THEME.HOVER;
/** The stylised style keeps the same scene but a cleaner lens: less depth of field and grain, a little more colour. */
const STYL = CONFIG.style === 'stylised';
const VIEW = 130, RING = 26, LOOKS = THEME.looks, lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function lookAt(s: number) { const b = stretchAt(s), n = (b + 1) % 3, p = ((s % STRETCH) + STRETCH) % STRETCH; return { b, n, t: s < 0 ? 0 : smooth(STRETCH - 70, STRETCH, p) }; }
/** A soft round puff for mist, spray, snow or dust. */
function puffTexture() { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new CanvasTexture(cv); }

export class World {
  renderer: WebGLRenderer; scene = new Scene(); camera = new PerspectiveCamera(55, 1, 0.03 * K, 400 * K); lens: Lens; calm = 1; onThunder?: () => void; rainAmount = 1; debugCam = 0; private struck = false;
  private a: Assets; private root = new Group(); private game: Game | null = null; private path!: Path; private origin: Frame = { x: 0, y: 0, z: 0, th: 0, rx: 1, rz: 0, fx: 0, fz: -1 };
  private chunks = new Map<number, Group>(); private water: Material; private bed: Material; private banks: Material; private fallMat: ShaderMaterial;
  private inst: Record<string, InstancedMesh[]> = {}; private cap: Record<string, number> = { ...THEME.caps }; private bounce = 0;
  private grassMat: ShaderMaterial; private glowMat: MeshBasicMaterial;
  private sky: Mesh; private skyMat: ShaderMaterial; private sun: DirectionalLight; private hemi: HemisphereLight; private env: Texture; private ocean?: Mesh;
  private boat = new Group(); private hero: Hero; private rain: InstancedMesh;
  private rocks: Object3D[] = []; private twigs: Object3D[] = []; private swirls: Mesh[] = []; private folds: Object3D[] = []; private petals: InstancedMesh; private pick: { y: number; scale: number };
  private falls = new Map<number, Group>(); private gates = new Map<number, Group>(); private puff: Texture; private sprays: Sprite[] = [];
  private time = 0; private w = 0; private flash = new Color(); private flashAmt = 0; private shake = 0; private splash = 0; private roll = 0; private yaw = 0; private pitch = 0; private bolt = 9;
  private camPos = new Vector3(); private camLook = new Vector3(); private camInit = false;
  private m = new Matrix4(); private q = new Quaternion(); private v = new Vector3(); private sv = new Vector3(); private up = new Vector3(0, 1, 0); private zero = new Matrix4().makeScale(0, 0, 0); private f: Frame = { x: 0, y: 0, z: 0, th: 0, rx: 1, rz: 0, fx: 0, fz: -1 };
  constructor(host: HTMLElement, touch: boolean, assets: Assets) {
    this.a = assets;
    // phones: half the grass and plants, the rest as on PC
    if (touch) this.cap = Object.fromEntries(Object.entries(this.cap).map(([k, v]) => [k, k === 'grass' || k === 'plant' ? Math.ceil(v * 0.5) : v]));
    // leave out a decorative stump model too heavy to draw dozens of times (any device)
    { const parts = (assets.models as unknown as Record<string, { geometry: { index: { count: number } | null; attributes: { position: { count: number } } } }[]>).stump ?? []; const tris = parts.reduce((n, p) => n + (p.geometry.index ? p.geometry.index.count : p.geometry.attributes.position.count) / 3, 0); if (tris > 9000) this.cap.stump = 0; }
    // plants: as many per chunk as fit a triangle budget (leafy models are heavy; never fewer than one)
    { const parts = (assets.models as unknown as Record<string, { geometry: { index: { count: number } | null; attributes: { position: { count: number } } } }[]>)['plant'] ?? []; const tris = parts.reduce((n, p) => n + (p.geometry.index ? p.geometry.index.count : p.geometry.attributes.position.count) / 3, 0); if (tris > 0) this.cap['plant'] = Math.min(this.cap['plant'] ?? 0, Math.max(1, Math.floor((touch ? 500000 : 1200000) / (RING * tris)))); }
    this.renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    // the scene renders at a modest pixel ratio; with the letter lens the canvas uses the full one (letters stay crisp) and the scene's share is lens.sceneScale
    const q = Math.min(devicePixelRatio || 1, touch ? 1.1 : 1.3);
    this.renderer.setPixelRatio(ASCII ? Math.min(devicePixelRatio || 1, 2) : q); this.renderer.toneMapping = 4; this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = PCFShadowMap;
    host.append(this.renderer.domElement);
    this.lens = new Lens(this.renderer, 0); this.lens.sceneScale = q;
    this.scene.fog = new FogExp2(LOOKS[0].fog, LOOKS[0].fogD / K);
    this.scene.add(this.root); this.root.scale.setScalar(K); this.boat.scale.setScalar(K);
    // light: the sky photo lights and reflects everything; a sun casts shadows near the hero
    const pm = new PMREMGenerator(this.renderer); this.env = pm.fromEquirectangular(assets.sky).texture; this.scene.environment = this.env;
    this.hemi = new HemisphereLight('#fff', '#333', 0.5); this.sun = new DirectionalLight('#fff', 1.5);
    this.sun.castShadow = true; const sc = this.sun.shadow.camera; sc.left = -4 * K; sc.right = 4 * K; sc.top = 6 * K; sc.bottom = -6 * K; sc.near = 0.5 * K; sc.far = 40 * K; sc.updateProjectionMatrix();
    this.sun.shadow.mapSize.set(touch ? 512 : 1024, touch ? 512 : 1024); this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.01 * K; this.sun.shadow.radius = 3;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    // sky: the photo, fading into the haze toward the horizon
    this.skyMat = new ShaderMaterial({ side: BackSide, depthWrite: false, uniforms: { tSky: { value: assets.sky }, uFog: { value: new Color() }, uGain: { value: 1 }, uFlash: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader: 'uniform sampler2D tSky; uniform vec3 uFog; uniform float uGain, uFlash; varying vec3 vD; void main() { vec3 d = normalize(vD); vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5); vec3 c = texture2D(tSky, uv).rgb * uGain; c = mix(uFog, c, smoothstep(0.02, 0.45, d.y)); c += vec3(0.8, 0.85, 1.0) * uFlash; gl_FragColor = vec4(c, 1.0); }' });
    this.sky = new Mesh(new SphereGeometry(300 * K, 32, 16), this.skyMat); this.sky.renderOrder = 10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    // course materials
    this.water = waterMaterial(this.reflectEnv(pm)); this.bed = bedMaterial(assets); this.banks = bankMaterial(assets); this.fallMat = fallMaterial();
    this.fallMat.uniforms.uTint.value.setRGB(...THEME.gates.fall);
    if (THEME.ocean) { this.ocean = new Mesh(new PlaneGeometry(2400, 2400, 1, 1).rotateX(-Math.PI / 2), this.oceanMaterial(this.water as MeshStandardMaterial)); this.ocean.renderOrder = 1; this.ocean.frustumCulled = false; this.scene.add(this.ocean); }
    // bank props: one instanced mesh per model part, with slots for each of RING chunks
    const T = assets.tex, bark = worldMaterial(new MeshStandardMaterial({ map: T.bark.map, normalMap: T.bark.normal, roughnessMap: T.bark.rough, roughness: 1 }));
    const trunk = new CylinderGeometry(0.2, 0.42, 42, 16, 10, true); trunk.translate(0, 20.5, 0); { const uv = trunk.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.5, uv.getY(i) * 20); }
    const make = (key: string, parts: { geometry: BufferGeometry; material: Material }[], shadow = false) => { const n = RING * (this.cap[key] ?? 0); if (!n) { this.inst[key] = []; return; } this.inst[key] = parts.map((p) => { const im = new InstancedMesh(p.geometry, p.material, n); im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = true; for (let i = 0; i < im.count; i++) im.setMatrixAt(i, this.zero); this.root.add(im); return im; }); };
    for (const p of [...assets.models.bankRock, ...assets.models.obstacle, ...assets.models.plant, ...assets.models.stump, ...assets.models.log]) worldMaterial(p.material);
    make('rock', assets.models.bankRock.slice(0, 6), true);
    make('plant', this.plantParts(), false); make('tree', [{ geometry: trunk, material: bark }], false); make('stump', assets.models.stump, true);
    this.grassMat = this.grassMaterial(); make('grass', [{ geometry: this.grassGeometry(), material: this.grassMat }]);
    this.glowMat = worldMaterial(new MeshBasicMaterial({ color: new Color(6, 3.4, 1.2) }));
    const lamp = new CylinderGeometry(0.035, 0.025, 0.025, 10); lamp.translate(0, 0.012, 0); const flame = new SphereGeometry(0.012, 8, 6); flame.scale(1, 1.8, 1); flame.translate(0, 0.04, 0);
    make('lamp', [{ geometry: lamp, material: worldMaterial(new MeshStandardMaterial({ color: '#8a4a2a', roughness: 0.8 })) }, { geometry: flame, material: this.glowMat }]);
    // pickups, the hero, the falling particles
    const pk = THEME.pickup(); this.pick = pk; this.petals = new InstancedMesh(pk.geometry, worldMaterial(pk.material), 120); this.petals.frustumCulled = false; this.root.add(this.petals);
    this.puff = puffTexture();
    this.hero = THEME.hero(assets); this.boat.add(this.hero.group); this.scene.add(this.boat);
    this.rain = rainMesh(touch ? 550 : 2200, clock.uTime); this.scene.add(this.rain);
    const P = THEME.particles, ru = (this.rain.material as ShaderMaterial).uniforms; ru.uColor.value.setRGB(...P.color); ru.uFall.value = P.fall; ru.uLen.value = P.length; ru.uWidth.value = P.width; ru.uWind.value = P.wind;
    this.resize();
  }
  /** What the surface reflects (THEME.surface.env): a small sky made in code, turned into reflections. */
  private reflectEnv(pm: PMREMGenerator) {
    const s = new Scene(), mat = new ShaderMaterial({ side: BackSide, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; vec3 envColor(vec3 d) { ${THEME.surface.env} } void main() { gl_FragColor = vec4(envColor(normalize(vD)), 1.0); }` });
    s.add(new Mesh(new SphereGeometry(10, 48, 24), mat)); const t = pm.fromScene(s, 0.02).texture; pm.dispose(); return t;
  }
  /** The open sea beside the course: the surface material with flow taken from world position. */
  private oceanMaterial(w: MeshStandardMaterial) {
    const m = w.clone(); m.transparent = false; const prev = w.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { prev.call(w, sh, r); sh.vertexShader = sh.vertexShader.replace('vFlow = aFlow; vFoam = aFoam; vStill = aStill;', `vec4 owp = modelMatrix * vec4(position, 1.0); vFlow = owp.xz / ${K.toFixed(1)}; vFoam = 0.0; vStill = 0.0;`); };
    m.customProgramCacheKey = () => 'ocean'; return m;
  }
  /** Plants sway in the wind. */
  private plantParts() { return this.a.models.plant.map((p) => ({ geometry: p.geometry, material: worldMaterial((p.material as MeshStandardMaterial).clone(), (sh) => { sh.uniforms.uTime = clock.uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec4 wp = instanceMatrix * vec4(position, 1.0); float k = position.y * position.y * 2.0; transformed.x += sin(uTime * 2.3 + wp.x * 1.7 + wp.z) * 0.05 * k; transformed.z += cos(uTime * 1.9 + wp.z * 1.3) * 0.04 * k; }'); }, 'plant') })); }
  /** A tuft of grass blades. */
  private grassGeometry() {
    const r = rng(4), pos: number[] = [], hs: number[] = [];
    for (let b = 0; b < 9; b++) { const a = r() * 6.28, rr = r() * 0.11, ox = Math.cos(a) * rr, oz = Math.sin(a) * rr, h = 0.1 + r() * 0.26, w = 0.007 + r() * 0.006, f = r() * 3.14, px = Math.cos(f) * w, pz = Math.sin(f) * w, lx = (r() - 0.5) * 0.4 * h, lz = (r() - 0.5) * 0.4 * h;
      const bl = [ox - px, 0, oz - pz], br = [ox + px, 0, oz + pz], ml = [ox - px * 0.7 + lx * 0.4, h * 0.5, oz - pz * 0.7 + lz * 0.4], mr = [ox + px * 0.7 + lx * 0.4, h * 0.5, oz + pz * 0.7 + lz * 0.4], tp = [ox + lx, h, oz + lz];
      for (const t of [[bl, br, mr], [bl, mr, ml], [ml, mr, tp]]) for (const p of t) { pos.push(p[0], p[1], p[2]); hs.push(p[1] / 0.32); } }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('aH', new Float32BufferAttribute(hs, 1)); return g;
  }
  private grassMaterial() {
    const [l, h] = [THEME.grass.low, THEME.grass.high].map((c) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`);
    return new ShaderMaterial({ fog: true, side: 2,
      uniforms: Object.assign({ uTime: clock.uTime, uAmb: { value: new Color() }, uSun: { value: new Color() }, fogColor: { value: new Color() }, fogDensity: { value: 0.04 } }, air),
      vertexShader: `#include <fog_pars_vertex>
        attribute float aH; uniform float uTime; uniform vec3 uAmb, uSun; varying vec3 vCol;
        void main() { vec4 wp = instanceMatrix * vec4(position, 1.0); float h = clamp(aH, 0.0, 1.0); vec3 p = position;
          p.x += sin(uTime * 2.6 + wp.x * 3.0 + wp.z * 2.0) * 0.02 * h * h; p.z += cos(uTime * 2.1 + wp.z * 3.0) * 0.015 * h * h;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
          vec3 c = mix(${l}, ${h}, h) * (0.8 + 0.4 * fract(sin(dot(wp.xz, vec2(12.9, 78.2))) * 437.5));
          vCol = c * (uAmb + uSun * (0.4 + 0.6 * h));
          #include <fog_vertex>
        }`,
      fragmentShader: '#include <fog_pars_fragment>\nvarying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 1.0);\n#include <fog_fragment>\n}' });
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h); this.lens.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** the scene's resolution scale (dropped by the game when frames are slow) */
  get quality() { return ASCII ? this.lens.sceneScale : this.renderer.getPixelRatio(); }
  setQuality(scale: number) { if (ASCII) this.lens.sceneScale = scale; else this.renderer.setPixelRatio(scale); this.resize(); }
  reset() { this.game = null; }
  hear(e: Ev) {
    if (e.k === 'land') this.bounce = 1;
    if (e.k === 'hit' || e.k === 'twig') { this.flash.set('#ff5a40'); this.flashAmt = 0.18; this.shake = 0.35; }
    if (e.k === 'crash' || e.k === 'stuck') { this.flash.set('#0b1210'); this.flashAmt = 0.45; this.shake = 0.4; this.splash = 1; }
    if (e.k === 'drop' && this.game?.gates.some((q) => q.kind === 'chute' && Math.abs(q.s - this.game!.s) < 1)) this.splash = Math.max(this.splash, 0.8);
    if (e.k === 'gate') { this.flash.set('#fff6e0'); this.flashAmt = 0.18; }
    if (e.k === 'fold') { this.flash.set('#ffe7a0'); this.flashAmt = 0.15; }
  }
  private begin(g: Game) {
    this.game = g; this.path = new Path(g.track); g.track.fill(VIEW + 200); this.path.extend(VIEW + 20);
    for (const c of this.chunks.values()) this.dropChunk(c); this.chunks.clear();
    for (const m of [...this.falls.values(), ...this.gates.values()]) this.root.remove(m); this.falls.clear(); this.gates.clear();
    for (const list of Object.values(this.inst)) for (const im of list) { for (let i = 0; i < im.count; i++) im.setMatrixAt(i, this.zero); im.instanceMatrix.needsUpdate = true; }
    this.camInit = false;
  }
  private dropChunk(c: Group) { this.root.remove(c); for (const ch of c.children) (ch as Mesh).geometry.dispose(); }
  private addChunk(i: number) {
    const c = buildChunk(this.path, this.game!.track, i * CH), g = new Group();
    const w = new Mesh(c.water, this.water), b = new Mesh(c.bed, this.bed), k = new Mesh(c.banks, this.banks);
    w.renderOrder = 2; b.receiveShadow = k.receiveShadow = true; g.add(b, k, w); g.position.set(c.origin.x, c.origin.y, c.origin.z);
    this.root.add(g); this.chunks.set(i, g); this.placeProps(i, c.props);
  }
  private placeProps(i: number, props: Prop[]) {
    const slot = ((i % RING) + RING) % RING, used: Record<string, number> = {};
    for (const [key, list] of Object.entries(this.inst)) for (const im of list) { for (let j = 0; j < (this.cap[key] ?? 0); j++) im.setMatrixAt(slot * this.cap[key] + j, this.zero); im.instanceMatrix.needsUpdate = true; }
    for (const p of props) {
      const list = this.inst[p.kind], cap = this.cap[p.kind] ?? 0, u = used[p.kind] ?? 0; if (!list?.length || u >= cap) continue; used[p.kind] = u + 1;
      const idx = slot * cap + u, sc = p.tint;
      this.m.compose(this.v.set(p.x, p.y - (p.kind === 'rock' ? 0.15 * sc : 0), p.z), this.q.setFromAxisAngle(this.up, p.ry), this.sv.set(sc, sc, sc));
      if (p.kind === 'rock') { const part = list[p.variant % list.length]; part.setMatrixAt(idx, this.m); part.instanceMatrix.needsUpdate = true; }
      else for (const im of list) { im.setMatrixAt(idx, this.m); im.instanceMatrix.needsUpdate = true; }
    }
  }
  /** Position of (s, x) on the surface, plus a height, in rule metres. */
  private wp(s: number, x: number, up: number, out = new Vector3()) { const f = this.path.at(s, this.f); return out.set(f.x + f.rx * x, f.y + up, f.z + f.rz * x); }
  private puffs(g: Group, color: string, opacity: number) { return (pos: Vector3, size: number) => { const sp = new Sprite(new SpriteMaterial({ map: this.puff, color, transparent: true, opacity, depthWrite: false })); sp.position.copy(pos); sp.scale.setScalar(size); g.add(sp); return sp; }; }
  private fallModel(s: number, h: number, W: number) {
    const g = new Group(), f = this.path.at(s - 0.05), sheet = new PlaneGeometry(W + 0.1, h + 0.08, 1, 1); sheet.translate(0, -h / 2, 0);
    const m = new Mesh(sheet, this.fallMat); m.position.set(f.x, f.y + 0.02, f.z); m.rotation.y = -f.th; m.rotation.x = 0.25; m.renderOrder = 3; g.add(m);
    const puff = this.puffs(g, THEME.gates.plume, 0.35); for (let k = 0; k < 3; k++) puff(this.wp(s + 0.4, (k - 1) * W * 0.3, -h + 0.12), 0.5 + h * 0.6);
    return g;
  }
  private rapidsModel(s: number, h: number, W: number) { const g = new Group(), puff = this.puffs(g, THEME.gates.plume, 0.22); for (let k = 0; k < 3; k++) puff(this.wp(s + 0.6, (k - 1) * W * 0.3, -h * 0.5 + 0.08), 0.35 + h * 0.5); return g; }
  private gateModel(q: Gate) {
    const g = new Group(), W = this.game!.track.width(q.s), T = this.a.tex, G = THEME.gates, drop = 0.9 * THEME.fallScale;
    if (q.kind === 'fork') {
      // the island between the branches, and what ends the still branch
      const fake = q.truth === 0 ? 1 : 0, parts = this.a.models.bankRock;
      for (let s = q.s + 0.6; s < q.s + q.len - 0.3; s += 1.4) { const r = parts[Math.floor(s * 3) % parts.length], sc = 0.3 / Math.max(0.2, r.radius); const mm = new Mesh(r.geometry, r.material); this.wp(s, 0, -0.18, mm.position); mm.scale.set(sc, sc * 0.9, sc * 1.6); mm.rotation.y = -this.path.at(s).th + s; mm.castShadow = true; mm.receiveShadow = true; g.add(mm); }
      const tx = G.forkEnd === 'mud' ? T.mud : T.stone, bank = new Mesh(new BoxGeometry(1.4, 0.3, 0.9), worldMaterial(new MeshStandardMaterial({ map: tx.map, normalMap: tx.normal, roughness: 0.9, color: G.forkEndColor })));
      this.wp(q.s + q.len - 0.6, fake === 0 ? -0.95 : 0.95, 0.0, bank.position); bank.rotation.y = -this.path.at(q.s + q.len).th; g.add(bank);
      if (G.islandPlants) for (let k = 0; k < 3; k++) { const fg = new Group(); for (const p of this.a.models.plant) fg.add(new Mesh(p.geometry, p.material)); this.wp(q.s + 2 + k * 5, (k % 2 ? 0.05 : -0.05), 0.05, fg.position); fg.scale.setScalar(0.45); fg.rotation.y = k * 2; g.add(fg); }
    }
    if (q.kind === 'chute') {
      if (drop > 0) g.add(this.fallModel(q.s, drop, W));
      const parts = this.a.models.obstacle;
      for (const x of [-0.35, 0.35]) { const r = parts[(x > 0 ? 1 : 2) % parts.length], sc = 0.16 / r.radius, mm = new Mesh(r.geometry, r.material); this.wp(q.s, x, -0.12, mm.position); mm.scale.set(sc, sc * 1.6 * THEME.obstacle.tall, sc * 2); mm.castShadow = true; g.add(mm); }
      for (let o = 0; o < 3; o++) {
        const [a, b] = q.opts[o], mid = (a + b) / 2;
        if (o === q.truth) { for (let k = 0; k < 9; k++) { const sp = new Sprite(new SpriteMaterial({ map: this.puff, color: G.plume, transparent: true, opacity: 0.6, depthWrite: false, fog: false })); this.wp(q.s + 0.6 + (k % 3) * 0.12, mid + ((k % 3) - 1) * 0.12, -drop * 0.78 + HOVER * 0.5 + k * 0.22, sp.position); sp.scale.setScalar(0.45 + k * 0.12); sp.userData.rise = k; sp.userData.base = sp.position.y; g.add(sp); this.sprays.push(sp); } }
        else for (let k = 0; k < 3; k++) { const r = parts[(o * 3 + k) % parts.length], sc = 0.2 / r.radius, mm = new Mesh(r.geometry, r.material); this.wp(q.s + 0.35 + k * 0.25, mid + (k - 1) * 0.15, -drop - 0.15, mm.position); mm.scale.setScalar(sc); mm.rotation.y = k * 1.7; g.add(mm); }
      }
    }
    if (q.kind === 'curtain') {
      // a wall across the course with three openings, a curtain falling over each; two are blocked just behind
      const stone = worldMaterial(new MeshStandardMaterial({ map: T.stone.map, normalMap: T.stone.normal, roughnessMap: T.stone.rough, color: G.wall })), f = this.path.at(q.s), wall = new Group();
      const add = (geo: BufferGeometry, x: number, y: number, z: number) => { const uv = geo.attributes.uv, P = geo.attributes.position; for (let i = 0; i < uv.count; i++) { const ax = Math.abs(geo.attributes.normal.getX(i)) > 0.5; uv.setXY(i, (ax ? P.getZ(i) : P.getX(i)) * 1.4, P.getY(i) * 1.4); } const mm = new Mesh(geo, stone); mm.position.set(x, y, z); mm.castShadow = true; mm.receiveShadow = true; wall.add(mm); };
      const H = 0.9 + HOVER, D = q.len, edges = [-W / 2 - 1.5, ...q.opts.flat(), W / 2 + 1.5];
      for (let i = 0; i < edges.length; i += 2) { const a = edges[i], b = edges[i + 1]; if (b - a > 0.01) add(new BoxGeometry(b - a, H, D), (a + b) / 2, H / 2 - 0.1, -D / 2); }
      add(new BoxGeometry(W + 3, 0.35, D), 0, H + 0.05, -D / 2);
      for (let o = 0; o < 3; o++) {
        const [a, b] = q.opts[o], mid = (a + b) / 2, cur = new Mesh(new PlaneGeometry(b - a + 0.04, H - 0.05).translate(0, -(H - 0.05) / 2, 0), this.fallMat); cur.position.set(mid, H - 0.12, 0.03); cur.renderOrder = 3; wall.add(cur);
        if (o !== q.truth) add(new BoxGeometry(b - a + 0.1, H, 0.12), mid, H / 2 - 0.1, -0.32);
        else { const l = new Mesh(new SphereGeometry(0.03, 8, 6), this.glowMat); l.position.set(mid, 0.45 + HOVER * 0.5, -D + 0.1); wall.add(l); const l2 = l.clone(); l2.position.z = -D * 0.5; wall.add(l2); }
      }
      wall.position.set(f.x, f.y, f.z); wall.rotation.y = -f.th; g.add(wall);
    }
    return g;
  }
  /** Draw one frame of `g`. `dt` is real time (0 when paused, so effects freeze too). */
  frame(g: Game, dt: number) {
    if (g !== this.game) this.begin(g);
    this.time += dt; clock.uTime.value = this.time;
    const s = g.s; g.track.fill(s + VIEW + 120); this.path.extend(s + VIEW + 10);
    // weather and light by stretch, blending over the last 70 m
    const { b, n, t } = lookAt(s), A = LOOKS[b], B = LOOKS[n], L = (k: keyof Look) => lerp(A[k] as number, B[k] as number, t), C = (k: keyof Look, out: Color) => out.set(A[k] as string).lerp(new Color(B[k] as string), t);
    const fog = this.scene.fog as FogExp2; C('fog', fog.color); fog.density = L('fogD') / K;
    C('mist', air.uMistColor.value); air.uMist.value = L('mistAmt'); C('sun', air.uSunGlow.value).multiplyScalar(0.25);
    const sunDir = new Vector3(...A.sunDir).normalize().lerp(new Vector3(...B.sunDir).normalize(), t).normalize(); air.uSunDir.value.copy(sunDir);
    C('sun', this.sun.color); this.sun.intensity = L('sunI'); C('hemi', this.hemi.color); C('hemiG', this.hemi.groundColor); this.hemi.intensity = L('hemiI');
    this.scene.environmentIntensity = L('env'); this.renderer.toneMappingExposure = L('exposure');
    this.skyMat.uniforms.uGain.value = L('sky'); this.skyMat.uniforms.uFog.value.copy(fog.color);
    const rainAmt = L('rain'); clock.uRain.value = rainAmt; clock.uFlow.value = g.speed; (this.rain.material as ShaderMaterial).uniforms.uAmt.value = rainAmt;
    this.glowMat.color.setRGB(6, 3.4, 1.2).multiplyScalar(0.3 + 0.7 * L('lamps'));
    const gu = this.grassMat.uniforms; C('hemi', gu.uAmb.value).multiplyScalar(L('hemiI') * 0.9 + L('env') * 0.5); C('sun', gu.uSun.value).multiplyScalar(L('sunI') * 0.35); gu.fogColor.value.copy(fog.color); gu.fogDensity.value = fog.density;
    // lightning now and then in heavy rain
    this.bolt -= dt; let strike = 0; if (this.bolt < 0) { this.bolt = 9 + Math.random() * 20; this.struck = false; } if (this.bolt > 0 && this.bolt < 0.25 && rainAmt > 0.7 && THEME.particles.fall > 5 && dt > 0) { strike = Math.sin(this.bolt * 60) > 0 ? 1 : 0.3; if (!this.struck) { this.struck = true; this.onThunder?.(); } }
    this.rainAmount = rainAmt;
    this.skyMat.uniforms.uFlash.value = strike * 0.6; this.sun.intensity += strike * 4;
    // floating origin at the hero's station
    this.path.at(s, this.origin); this.root.position.set(-this.origin.x * K, -this.origin.y * K, -this.origin.z * K);
    if (this.ocean) this.ocean.position.set(0, -0.01 * K, 0);
    // chunks in view
    const first = Math.floor((s - 8) / CH), last = Math.floor((s + VIEW) / CH); let built = 0;
    for (const [i, c] of this.chunks) if (i < first || i > last) { this.dropChunk(c); this.chunks.delete(i); }
    for (let i = first; i <= last; i++) if (!this.chunks.has(i) && (built < 3 || this.chunks.size < 6)) { this.addChunk(i); built++; }
    // things on the course
    const used = { rock: 0, twig: 0, pool: 0, fold: 0 }; let pi = 0;
    for (const x of g.things) {
      if (x.s < s - 3) continue; if (x.s > s + VIEW - 4) break;
      if (x.kind === 'rock') {
        let m = this.rocks[used.rock]; if (!m) { if (THEME.obstacleBuilder) { m = THEME.obstacleBuilder(this.a); m.userData.r = 1; } else { const parts = this.a.models.obstacle, p = parts[this.rocks.length % parts.length], mm = new Mesh(p.geometry, p.material); mm.userData.r = p.radius; mm.userData.h = p.height; mm.castShadow = true; mm.receiveShadow = true; m = mm; } this.root.add(m); this.rocks.push(m); }
        used.rock++; m.visible = true; const sc = (x.r * 1.2) / (m.userData.r as number); this.wp(x.s, x.x, (THEME.obstacleLift ?? 0) - THEME.obstacle.sink * x.r - 0.05, m.position); if (THEME.obstacleBuilder) { m.scale.setScalar(sc); m.rotation.y = -this.path.at(x.s).th; } else { m.scale.set(sc, THEME.obstacleHeight ? THEME.obstacleHeight / (m.userData.h as number) : sc * THEME.obstacle.tall, sc); m.rotation.y = x.id * 1.37; }
      } else if (x.kind === 'twig' && !x.taken) {
        let m = this.twigs[used.twig]; if (!m) { m = THEME.barrier(this.a); this.root.add(m); this.twigs.push(m); }
        used.twig++; m.visible = true; this.wp(x.s, x.x, THEME.barrierY + Math.sin(this.time * 2 + x.id) * 0.008, m.position); m.scale.set(x.r * 2 + 0.25, 1, 1); m.rotation.set(0, -this.path.at(x.s).th + Math.sin(x.id) * 0.05, Math.sin(this.time * 1.5 + x.id) * 0.03);
      } else if (x.kind === 'pool') {
        let m = this.swirls[used.pool]; if (!m) { m = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), swirlMaterial(clock.uTime)); m.renderOrder = 4; this.root.add(m); this.swirls.push(m); }
        used.pool++; m.visible = true; this.wp(x.s, x.x, THEME.poolY ?? 0.012, m.position); m.scale.setScalar(x.r * 2.1);
      } else if (x.kind === 'petal' && !x.taken && pi < 120) {
        this.wp(x.s, x.x, this.pick.y + Math.sin(this.time * 2.5 + x.id) * 0.006, this.v); this.petals.setMatrixAt(pi++, this.m.compose(this.v, this.q.setFromAxisAngle(this.up, x.id + this.time * 0.6), this.sv.setScalar(this.pick.scale)));
      } else if (x.kind === 'fold' && !x.taken) {
        let m = this.folds[used.fold]; if (!m) { m = THEME.heal(); this.root.add(m); this.folds.push(m); }
        used.fold++; m.visible = true; this.wp(x.s, x.x, this.pick.y + 0.01 + Math.sin(this.time * 3) * 0.01, m.position); m.rotation.y = this.time;
      } else if (x.kind === 'drop' && !this.falls.has(x.id)) { const fm = this.rapidsModel(x.s, x.h * THEME.fallScale + 0.1, g.track.width(x.s)); this.falls.set(x.id, fm); this.root.add(fm); }
    }
    for (const [list, k] of [[this.rocks, used.rock], [this.twigs, used.twig], [this.swirls, used.pool], [this.folds, used.fold]] as const) for (let i = k; i < list.length; i++) list[i].visible = false;
    for (let i = pi; i < 120; i++) this.petals.setMatrixAt(i, this.zero); this.petals.instanceMatrix.needsUpdate = true;
    for (const [id, m] of this.falls) if (!g.things.some((x) => x.id === id)) { this.root.remove(m); this.falls.delete(id); }
    for (const q of g.gates) if (q.s < s + VIEW - 5 && !this.gates.has(q.id)) { const m = this.gateModel(q); this.gates.set(q.id, m); this.root.add(m); }
    for (const [id, m] of this.gates) if (!g.gates.some((q) => q.id === id)) { this.root.remove(m); this.gates.delete(id); }
    this.sprays = this.sprays.filter((sp) => sp.parent?.parent); for (const sp of this.sprays) { const k = sp.userData.rise as number, ph = (this.time * 0.35 + k / 9) % 1; sp.position.y = (sp.userData.base as number) + ph * 0.6; sp.material.opacity = 0.55 * Math.sin(ph * Math.PI); }
    // the hero: rides the surface (or above it), banks with the steering, pitches over falls
    const f = this.path.at(s, this.f), vx = g.vx, v = Math.max(0.3, g.speed);
    this.bounce = Math.max(0, this.bounce - dt * 3.5); this.roll = lerp(this.roll, clamp(-vx * 0.22, -0.38, 0.38) + Math.sin(this.time * 2.3) * 0.04, Math.min(1, dt * 9));
    this.yaw = lerp(this.yaw, Math.atan2(vx, v) * 0.8 + Math.sin(this.time * 0.9) * 0.05, Math.min(1, dt * 5)); this.pitch = lerp(this.pitch, (g.drop > 0 ? 0.45 : g.vy * 0.08) + Math.sin(this.bounce * Math.PI) * 0.14, Math.min(1, dt * 10));
    const sinkY = g.done && g.soak >= 100 ? -0.12 : 0;
    this.boat.position.set(f.x + f.rx * g.x - this.origin.x, f.y - this.origin.y + HOVER + g.y + Math.sin(this.time * 3.1) * 0.004 - 0.02 - Math.sin(this.bounce * Math.PI) * 0.035 - g.soak * 0.0004 + sinkY, f.z + f.rz * g.x - this.origin.z).multiplyScalar(K);
    this.boat.rotation.set(this.pitch, -f.th - this.yaw, this.roll, 'YXZ');
    soakU.value = g.soak / 100; this.boat.visible = !(g.inv > 0 && Math.floor(this.time * 12) % 2 === 0);
    this.hero.update({ t: this.time, dt, speed: g.speed, vx, y: g.y, vy: g.vy, soak: g.soak, drop: g.drop });
    this.sun.target.position.copy(this.boat.position).addScaledVector(new Vector3(f.fx, 0, f.fz), 2 * K); this.sun.position.copy(this.sun.target.position).addScaledVector(sunDir, 20 * K);
    // camera: on the course just behind the hero; widens a little with speed
    const portrait = this.camera.aspect < 1, back = portrait ? 1.45 : 1.05, high = portrait ? 0.75 : 0.5;
    const fc = this.path.at(s - back), cx = Math.max(-0.5, Math.min(0.5, g.x * 0.75)) * Math.min(1, g.track.width(s - back) / 1.8);
    const want = this.v.set(fc.x + fc.rx * cx - this.origin.x, Math.max(fc.y, f.y) - this.origin.y + high + HOVER, fc.z + fc.rz * cx - this.origin.z).multiplyScalar(K);
    const ahead = this.path.at(s + 3.2), look = new Vector3(ahead.x + ahead.rx * g.x * 0.5 - this.origin.x, ahead.y - this.origin.y + 0.05 + HOVER - (g.drop > 0 ? 0.3 : 0), ahead.z + ahead.rz * g.x * 0.5 - this.origin.z).multiplyScalar(K);
    if (!this.camInit) { this.camPos.copy(want); this.camLook.copy(look); this.camInit = true; }
    this.camPos.lerp(want, Math.min(1, dt * 5)); this.camLook.lerp(look, Math.min(1, dt * 6));
    this.shake = Math.max(0, this.shake - dt); const sh = this.shake * this.calm * 0.04 * K; this.camPos.x += (Math.random() - 0.5) * sh; this.camPos.y += (Math.random() - 0.5) * sh;
    this.w = lerp(this.w, clamp((v - 1.3) / 2) * 0.6 * this.calm, Math.min(1, dt * 2));
    if (this.debugCam) { this.camPos.copy(this.boat.position).add(new Vector3(-f.fx * 4 + f.rx * 3, 3.5, -f.fz * 4 + f.rz * 3).multiplyScalar(K)); this.camLook.copy(this.boat.position).addScaledVector(new Vector3(f.fx, 0, f.fz), 4 * K); }
    const curve = dolly(this.camera, this.camPos.clone(), new Vector3(), this.camLook, portrait ? 68 : 55, this.w);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook); this.camera.updateMatrixWorld();
    this.sky.position.copy(this.camera.position);
    if (this.ocean) { this.ocean.position.x = this.camera.position.x; this.ocean.position.z = this.camera.position.z; }
    const ru = (this.rain.material as ShaderMaterial).uniforms; ru.uCam.value = [this.camera.position.x, this.camera.position.y, this.camera.position.z];
    const anchor = this.boat.position.clone().project(this.camera);
    this.flashAmt = Math.max(0, this.flashAmt - dt * 1.6); this.splash = Math.max(0, this.splash - dt * 0.7);
    this.lens.render(this.scene, this.camera, {
      curve, anchor: new Vector2(anchor.x * 0.5 + 0.5, anchor.y * 0.5 + 0.5), focus: this.camera.position.distanceTo(this.boat.position), dof: this.debugCam ? 0 : THEME.look.dof * (STYL ? 0.35 : 1), drops: THEME.particles.fall > 5 ? Math.min(2.2, rainAmt + this.splash * 1.4) : this.splash * 0.6, splash: 0,
      blur: clamp((v - 1.8) / 1.5) * 0.6 * this.calm, bloom: 0.5 + L('lamps') * 0.4 + (STYL ? 0.1 : 0), grain: STYL ? 0.012 : 0.03, lift: C('lift', new Color()), sat: L('sat') * (STYL ? 1.12 : 1), vignette: 0.42, flash: this.flash.clone().lerp(new Color(0.85, 0.9, 1), strike), flashAmt: Math.max(this.flashAmt, strike * 0.25 * this.calm), time: this.time,
    });
  }
}
