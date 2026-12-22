/**
 * People: stylised figures (a big head, about four and a half heads tall) built from smooth parts with cloth, skin and
 * hair materials, and a face painted onto the head (brows, mouth, blush, bindi) around glossy 3D eyes. Outfits cover
 * everyday Indian street wear. Each person can be shot calm, happy or cross, standing or riding.
 */
import * as THREE from 'three';
import { M, paint } from './mat.ts';
import { mesh, group, limb, lathe, sph, cyl, tube, rbox, V } from './geo.ts';

export type Mood = 'calm' | 'happy' | 'cross';
export type Hair = 'short' | 'side' | 'bald' | 'bun' | 'long' | 'pony' | 'curly' | 'none';
export type Top = 'shirt' | 'tshirt' | 'kurta' | 'uniform' | 'vest' | 'blouse' | 'coat' | 'kurti' | 'bare';
export type Bottom = 'trousers' | 'jeans' | 'saree' | 'lungi' | 'pyjama' | 'salwar' | 'langot' | 'shorts';
export type Extra = 'glasses' | 'moustache' | 'bigMoustache' | 'stubble' | 'bindi' | 'tie' | 'backpack' | 'gamcha' | 'gamchaHead' | 'policeCap' | 'cap' | 'stethoscope' | 'bangles' | 'pen' | 'watch' | 'bag' | 'phone' | 'tilak' | 'earrings' | 'sweaterVest' | 'helmet' | 'belt';
export interface Person {
  skin: string; hair: string; style: Hair;
  top: Top; topCol: string; topCol2?: string; sleeves?: 'short' | 'long';
  bottom: Bottom; botCol: string; border?: string;
  shoes?: string; sandals?: boolean;
  extras?: Extra[]; extraCol?: string;
  /** girth, belly, height and age tweak the body */
  w?: number; belly?: number; h?: number; old?: boolean; female?: boolean;
  /** thicker arms and legs (wrestlers) */
  muscle?: number;
}

const darker = (c: string, k: number) => new THREE.Color(c).multiplyScalar(k).getStyle();

/** a flat band following points (sashes, ties, straps, pallus) */
function ribbon(pts: THREE.Vector3[], width: number, m: THREE.Material, thick = 0.006, seg = 40) {
  const curve = new THREE.CatmullRomCurve3(pts), pos: number[] = [], idx: number[] = [], up = V(0, 0, 1);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPoint(t), tg = curve.getTangent(t), side = tg.clone().cross(up).normalize(), n = side.clone().cross(tg).normalize();
    for (const [s, d] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) { const q = p.clone().addScaledVector(side, (s * width) / 2).addScaledVector(n, (d * thick) / 2); pos.push(q.x, q.y, q.z); }
    if (i < seg) { const a = i * 4, b = a + 4; for (const [x, y] of [[0, 1], [1, 2], [2, 3], [3, 0]]) idx.push(a + x, b + x, a + y, a + y, b + x, b + y); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const o = new THREE.Mesh(g, m); o.userData.noOutline = true; return o;
}

/** the face, painted on an equirectangular skin texture: yaw/pitch in degrees from the front */
function faceTexture(p: Person, mood: Mood) {
  const W = 1024, H = 512;
  return paint(W, H, (c) => {
    c.fillStyle = p.skin; c.fillRect(0, 0, W, H);
    const at = (yaw: number, pitch: number): [number, number] => [(0.25 + yaw / 360) * W, (0.5 - pitch / 180) * H];
    // soft cheeks, warmer when happy, redder when cross
    for (const s of [-1, 1]) { const [x, y] = at(s * 24, -10); const g = c.createRadialGradient(x, y, 0, x, y, 34); g.addColorStop(0, mood === 'cross' ? 'rgba(220,60,40,0.45)' : mood === 'happy' ? 'rgba(240,110,100,0.42)' : 'rgba(220,120,100,0.22)'); g.addColorStop(1, 'rgba(220,120,100,0)'); c.fillStyle = g; c.fillRect(x - 40, y - 40, 80, 80); }
    if (p.extras?.includes('stubble')) { c.fillStyle = 'rgba(40,30,30,0.22)'; c.beginPath(); const [x, y] = at(0, -24); c.ellipse(x, y, 70, 34, 0, 0, 7); c.fill(); }
    // brows
    const browCol = p.old ? '#d8d8d0' : darker(p.hair, 0.9); c.strokeStyle = browCol; c.lineCap = 'round'; c.lineWidth = p.female ? 7 : 10;
    for (const s of [-1, 1]) {
      const [x0, y0] = at(s * 8, 15), [x1, y1] = at(s * 24, 15);
      const lift = mood === 'happy' ? -10 : 0, inner = mood === 'cross' ? 12 : 0, outer = mood === 'cross' ? -6 : 0;
      c.beginPath(); c.moveTo(x0, y0 + lift + inner); c.quadraticCurveTo((x0 + x1) / 2, y0 + lift - 7, x1, y1 + lift + outer + 4); c.stroke();
    }
    // mouth
    const [mx, my] = at(0, -22);
    c.lineWidth = 6; c.strokeStyle = '#4a1a14';
    if (mood === 'happy') {
      c.fillStyle = '#5a1a18'; c.beginPath(); c.moveTo(mx - 30, my - 6); c.quadraticCurveTo(mx, my + 40, mx + 30, my - 6); c.closePath(); c.fill();
      c.fillStyle = '#fff8ec'; c.beginPath(); c.moveTo(mx - 26, my - 4); c.quadraticCurveTo(mx, my + 6, mx + 26, my - 4); c.lineTo(mx + 22, my + 4); c.quadraticCurveTo(mx, my + 10, mx - 22, my + 4); c.closePath(); c.fill();
      c.fillStyle = '#d86a6a'; c.beginPath(); c.ellipse(mx, my + 20, 13, 7, 0, 0, 7); c.fill();
    } else if (mood === 'cross') {
      c.beginPath(); c.moveTo(mx - 22, my + 10); c.quadraticCurveTo(mx, my - 10, mx + 22, my + 10); c.stroke();
    } else {
      c.beginPath(); c.moveTo(mx - 16, my); c.quadraticCurveTo(mx, my + 7, mx + 16, my); c.stroke();
    }
    if (p.extras?.includes('bindi')) { const [x, y] = at(0, 20); c.fillStyle = '#c8101a'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
    if (p.extras?.includes('tilak')) { const [x, y] = at(0, 22); c.fillStyle = '#e83a10'; c.fillRect(x - 3, y - 18, 6, 26); }
    // laugh / age lines
    if (p.old) { c.strokeStyle = 'rgba(80,40,20,0.25)'; c.lineWidth = 3; for (const s of [-1, 1]) { const [x, y] = at(s * 16, -14); c.beginPath(); c.arc(x, y, 18, s < 0 ? -0.6 : Math.PI - 0.6, s < 0 ? 0.9 : Math.PI + 0.9); c.stroke(); } }
  });
}

/** limb angles as in a flat drawing: degrees from hanging straight down, + to the picture's right ([upper, lower], lower absolute); legs swing partly forward so a stride reads in 3D */
export interface Limbs { la: [number, number]; ra: [number, number]; ll: [number, number]; rl: [number, number]; lean?: number }
export interface Pose { kind: 'stand' | 'ride' | 'sit'; lim?: Limbs; noArms?: boolean }

export function person(p: Person, mood: Mood = 'calm', pose: Pose = { kind: 'stand' }) {
  const root = new THREE.Group(), w = p.w ?? 1, bel = p.belly ?? 0, H = p.h ?? 1, ride = pose.kind === 'ride' || pose.kind === 'sit';
  const skin = M.skin(p.skin), hairM = M.hair(p.old ? '#c8c8c0' : p.hair);
  const topTex = p.top === 'tshirt' || p.top === 'vest' ? undefined : p.top === 'kurta' || p.top === 'kurti' ? 'fabric_pattern_07' : 'fabric_pattern_05';
  const topM = M.cloth(p.topCol, topTex, [3, 3]), botM = p.bottom === 'jeans' ? M.cloth(p.botCol, 'denim_fabric', [3, 3]) : M.cloth(p.botCol, undefined);
  const shoeM = p.sandals ? M.plastic('#3a2418', 0.6) : M.plastic(p.shoes ?? '#2a1a12', 0.4);
  const body = new THREE.Group(); root.add(body);

  // legs and feet (standing) or bent (riding/sitting)
  const hipY = ride ? 0.52 : 0.62, mus = p.muscle ?? 1, legR = 0.066 * mus;
  for (const s of [-1, 1]) {
    const hip = V(s * 0.085, hipY, 0); let knee = ride ? V(s * 0.1, hipY + 0.03, 0.38) : V(s * 0.088, 0.33, 0.01), foot = ride ? V(s * 0.1, 0.08, 0.42) : V(s * 0.09, 0.07, 0.01);
    if (pose.lim) { const a = s < 0 ? pose.lim.ll : pose.lim.rl, d = Math.PI / 180, seg = (o: THREE.Vector3, g: number, l: number) => o.clone().add(V(Math.sin(g * d) * l * 0.7, -Math.cos(g * d) * l, Math.sin(g * d) * l * 0.7)); knee = seg(hip, a[0], 0.29); foot = seg(knee, a[1], 0.27); }
    const bare = p.bottom === 'langot' || p.bottom === 'shorts', legM = p.bottom === 'lungi' || p.bottom === 'langot' ? skin : botM;
    body.add(limb(hip, knee, legR * 1.05, legM, legR * 1.15), limb(knee, foot, legR * 0.85, p.bottom === 'lungi' || bare ? skin : legM, legR));
    if (p.bottom === 'lungi' || p.sandals || bare) body.add(mesh(rbox(0.075, 0.045, 0.15, 0.022), skin, [foot.x, foot.y - 0.035, foot.z + 0.04]));
    if (!bare) body.add(mesh(rbox(p.sandals ? 0.085 : 0.09, p.sandals ? 0.018 : 0.06, p.sandals ? 0.16 : 0.15, p.sandals ? 0.008 : 0.025), shoeM, [foot.x, p.sandals ? 0.009 : foot.y - 0.04, foot.z + 0.035]));
  }
  // skirts: saree, lungi, kurta hem
  const pleat = (g: THREE.BufferGeometry, k: number, n: number) => { const a = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), y = a.getY(i), r = Math.hypot(x, z), ang = Math.atan2(z, x), f = 1 + k * Math.sin(ang * n) * Math.max(0, 1 - y / 0.7); if (r > 0.001) { a.setX(i, x * f); a.setZ(i, z * f); } } g.computeVertexNormals(); return g; };
  if (p.bottom === 'saree' && !ride) {
    const sk = mesh(pleat(lathe([[0.2, 0.01], [0.19, 0.2], [0.165, 0.45], [0.16 + bel * 0.03, 0.62], [0.15, 0.7]]), 0.035, 18), M.cloth(p.botCol, 'fabric_pattern_05', [4, 4]), [0, 0, 0], undefined, [w, 1, 0.82]);
    body.add(sk);
    if (p.border) body.add(mesh(cyl(0.2 * w, 0.202 * w, 0.05, 48, true), M.cloth(p.border), [0, 0.035, 0], undefined, [1, 1, 0.82]));
  }
  if (p.bottom === 'lungi' && !ride) body.add(mesh(pleat(lathe([[0.17, 0.3], [0.165, 0.45], [0.155, 0.64], [0.15, 0.7]]), 0.03, 12), M.cloth(p.botCol, 'fabric_pattern_05', [4, 4]), undefined, undefined, [w, 1, 0.82]));
  if (p.bottom === 'salwar' && !ride) body.add(mesh(lathe([[0.14, 0.1], [0.15, 0.3]]), botM, undefined, undefined, [w, 1, 0.72]));

  // torso
  const long = p.top === 'kurta' || p.top === 'coat' || p.top === 'kurti';
  const prof: [number, number][] = long && !ride ? [[0.19, 0.26], [0.18, 0.45], [0.17 + bel * 0.06, 0.66], [0.18 + bel * 0.1, 0.8], [0.195, 0.95], [0.19, 1.04], [0.14, 1.1], [0.07, 1.14]]
    : [[0.155, hipY - 0.04], [0.165 + bel * 0.05, hipY + 0.06], [0.175 + bel * 0.1, hipY + 0.2], [0.19, 0.95], [0.19, 1.04], [0.14, 1.1], [0.07, 1.14]];
  if (ride) prof.forEach((q) => { if (q[1] > 0.6) q[1] -= 0.1 - (q[1] - 0.6) * 0; });
  const torsoM = p.top === 'vest' ? M.cloth('#f2efe6', 'terry_cloth', [6, 6]) : p.top === 'bare' ? skin : topM;
  const torso = mesh(lathe(prof, 48), torsoM, [0, ride ? -0.1 : 0, 0], undefined, [w * (p.female ? 0.94 : 1), 1, 0.74]);
  if (ride) { torso.position.y = 0; torso.scale.y = 0.9; torso.position.y = 0.05; }
  body.add(torso);
  const ty = ride ? -0.05 : 0; // torso shift for riding
  const zf = (y: number, k = 0.19) => k * 0.74 + 0.004; // front of chest at height y (roughly)
  // hips under a short top
  if (!long && p.bottom !== 'saree' && p.bottom !== 'lungi') body.add(mesh(lathe([[0.15, hipY - 0.1], [0.16, hipY], [0.155, hipY + 0.06]]), botM, [0, 0, 0], undefined, [w, 1, 0.76]));
  if (p.bottom === 'saree' && !ride) body.add(mesh(lathe([[0.15, 0.66], [0.158, 0.74]]), skin, undefined, undefined, [w * 0.94, 1, 0.74])); // a little midriff
  // neck and head
  const headY = 1.32 + ty, headR = 0.158;
  body.add(mesh(cyl(0.05, 0.058, 0.14, 20), skin, [0, 1.18 + ty, 0]));
  const HS = 1.3, head = new THREE.Group(); head.position.set(0, headY + 0.06, 0); head.scale.setScalar(HS); body.add(head);
  const faceM = M.skin(p.skin); const ft = new THREE.CanvasTexture(faceTexture(p, mood)); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8; faceM.map = ft; faceM.color.set('#ffffff');
  const skull = mesh(sph(headR, 64, 48), faceM, [0, 0, 0], undefined, [0.94, 1.04, 0.95]); head.add(skull);
  head.add(mesh(sph(0.1, 32, 24), skin, [0, -0.07, 0.03], undefined, [1, 0.8, 0.95])); // jaw
  for (const s of [-1, 1]) head.add(mesh(sph(0.034, 16, 12), skin, [s * 0.146, -0.01, -0.005], undefined, [0.5, 1, 0.8]));
  head.add(mesh(sph(0.022, 20, 16), M.skin(darker(p.skin, 0.94)), [0, -0.035, 0.15], undefined, [0.9, 1.05, 1.1]));
  // eyes
  for (const s of [-1, 1]) {
    const ex = s * 0.054, ey = 0.012, ez = 0.128;
    if (mood === 'happy') { const arc = mesh(new THREE.TorusGeometry(0.02, 0.0055, 8, 20, Math.PI), M.iris(), [ex, ey - 0.005, ez + 0.012], [0, s * 0.35, 0]); arc.userData.noOutline = true; head.add(arc); continue; }
    const sc = mesh(sph(0.03, 24, 16), M.eye(), [ex, ey, ez], [0, s * 0.35, 0], [1, mood === 'cross' ? 0.85 : 1.15, 0.55]); sc.userData.noOutline = true; head.add(sc);
    const ir = mesh(sph(0.019, 20, 14), M.iris(p.old ? '#3a2a1a' : '#24140c'), [ex - s * 0.002, ey - 0.002, ez + 0.012], undefined, [1, mood === 'cross' ? 0.9 : 1.05, 0.45]); ir.userData.noOutline = true; head.add(ir);
    const hl = mesh(sph(0.0055, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), [ex + 0.006, ey + 0.009, ez + 0.022]); hl.userData.noOutline = true; head.add(hl);
    if (mood === 'cross') { const lid = mesh(sph(0.031, 20, 12, ), M.skin(darker(p.skin, 0.92)), [ex, ey + 0.012, ez + 0.002], [-0.5, s * 0.35, s * 0.45], [1.05, 0.5, 0.6]); lid.userData.noOutline = true; head.add(lid); }
  }
  // hair
  const cap = (t0: number, t1: number, p0 = 0, pl = Math.PI * 2, r = headR * 1.05) => mesh(new THREE.SphereGeometry(r, 48, 24, p0, pl, t0, t1 - t0), hairM, [0, 0, 0], undefined, [0.95, 1.05, 0.97]);
  const back = Math.PI * 0.5 + 0.9; // back arc start (leaves the face clear)
  if (p.style !== 'none' && !p.extras?.includes('policeCap') && !p.extras?.includes('helmet')) {
    if (p.style === 'bald') { head.add(cap(Math.PI * 0.36, Math.PI * 0.62, Math.PI * 0.5 + 1.0, Math.PI * 2 - 2.0)); }
    else {
      head.add(cap(0, Math.PI * (p.style === 'curly' ? 0.4 : 0.34)));
      head.add(cap(Math.PI * 0.3, Math.PI * (p.style === 'long' || p.style === 'bun' || p.style === 'pony' ? 0.7 : 0.62), back - Math.PI * 2 * 0 + 0, Math.PI * 2 - 1.8));
      // hairline / fringe
      if (p.style === 'side') head.add(mesh(sph(0.07, 24, 16), hairM, [-0.05, 0.11, 0.08], [0, 0, 0.4], [1.3, 0.55, 0.9]));
      else if (p.style === 'short' || p.style === 'curly') head.add(mesh(sph(0.06, 24, 16), hairM, [0, 0.12, 0.085], undefined, [1.9, 0.5, 0.8]));
      else { for (const s of [-1, 1]) head.add(mesh(sph(0.07, 24, 16), hairM, [s * 0.06, 0.1, 0.08], [0, 0, s * -0.5], [1.2, 0.5, 0.75])); }
      if (p.style === 'curly') for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; head.add(mesh(sph(0.04, 14, 10), hairM, [Math.cos(a) * 0.12, 0.11 + Math.sin(k * 2.1) * 0.02, Math.sin(a) * 0.11 - 0.01])); }
      if (p.style === 'bun') head.add(mesh(sph(0.07, 24, 16), hairM, [0, 0.04, -0.16]));
      if (p.style === 'pony') { head.add(mesh(sph(0.05, 20, 14), hairM, [0, 0.06, -0.16])); body.add(limb(V(0, headY + 0.08, -0.24), V(0.02, headY - 0.2, -0.24), 0.045, hairM, 0.03)); }
      if (p.style === 'long') { body.add(mesh(rbox(0.36, 0.34, 0.06, 0.03), hairM, [0, headY - 0.14, -0.13])); for (const s of [-1, 1]) body.add(limb(V(s * 0.18, headY + 0.02, -0.02), V(s * 0.17, headY - 0.26, -0.03), 0.045, hairM, 0.035)); }
    }
  }
  // face extras
  const X = p.extras ?? [];
  if (X.includes('moustache') || X.includes('bigMoustache')) {
    const big = X.includes('bigMoustache'), mc = M.hair(p.old ? '#e0e0d8' : darker(p.hair, 0.85));
    const pts = big ? [V(-0.075, -0.035, 0.12), V(-0.05, -0.058, 0.145), V(0, -0.05, 0.16), V(0.05, -0.058, 0.145), V(0.075, -0.035, 0.12)] : [V(-0.045, -0.062, 0.143), V(0, -0.052, 0.158), V(0.045, -0.062, 0.143)];
    const mo = mesh(tube(pts, big ? 0.014 : 0.01, 24), mc); mo.userData.noOutline = true; head.add(mo);
  }
  if (X.includes('glasses')) {
    const gm = M.darkMetal(0.3);
    for (const s of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.034, 0.0045, 8, 32), gm, [s * 0.055, 0.012, 0.158], [0, s * 0.3, 0]); r.userData.noOutline = true; head.add(r); const lens = mesh(new THREE.CircleGeometry(0.032, 24), M.glass('#e8f4ff', 0.18), [s * 0.055, 0.012, 0.157], [0, s * 0.3, 0]); lens.userData.noOutline = true; head.add(lens); }
    head.add(mesh(tube([V(-0.022, 0.016, 0.168), V(0, 0.022, 0.172), V(0.022, 0.016, 0.168)], 0.004, 8), gm));
    for (const s of [-1, 1]) head.add(mesh(tube([V(s * 0.088, 0.016, 0.145), V(s * 0.14, 0.02, 0.04), V(s * 0.145, 0.0, -0.02)], 0.004, 12), gm));
  }
  if (X.includes('earrings')) for (const s of [-1, 1]) head.add(mesh(sph(0.012, 12, 8), M.brass(0.2), [s * 0.15, -0.05, 0]));
  if (X.includes('policeCap')) {
    const cm = M.cloth('#7a6a3a', 'fabric_pattern_05', [3, 3]);
    head.add(mesh(cyl(0.165, 0.15, 0.08, 40), cm, [0, 0.13, -0.01]), mesh(cyl(0.18, 0.17, 0.025, 40), cm, [0, 0.175, -0.01], [-0.12, 0, 0], [1, 1, 1]));
    head.add(mesh(cyl(0.11, 0.11, 0.01, 40, false), M.plastic('#1a1a1a', 0.2), [0, 0.1, 0.11], [0.5, 0, 0], [1, 1, 0.55]));
    head.add(mesh(sph(0.018, 14, 10), M.brass(0.2), [0, 0.14, 0.15]));
  }
  if (X.includes('cap')) { const cm = M.cloth(p.extraCol ?? '#c83a2a'); head.add(cap(0, Math.PI * 0.32, 0, Math.PI * 2, headR * 1.08)); (head.children[head.children.length - 1] as THREE.Mesh).material = cm; head.add(mesh(cyl(0.1, 0.1, 0.012, 32), cm, [0, 0.095, 0.15], [0.35, 0, 0], [1, 1, 0.8])); }
  if (X.includes('gamchaHead')) { const gm = M.canvas(checks('#c82a2a', '#f4ece0'), { roughness: 0.9, sheen: 1 }); head.add(mesh(new THREE.TorusGeometry(0.15, 0.035, 12, 40), gm, [0, 0.07, 0], [Math.PI / 2 - 0.12, 0, 0], [1, 1.06, 1])); }
  if (X.includes('helmet')) head.add(mesh(new THREE.SphereGeometry(headR * 1.18, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), M.plastic(p.extraCol ?? '#d83a2a', 0.25), [0, 0.01, -0.01]));

  // arms
  const sh = 0.205 * w * (1 + (mus - 1) * 0.3), armR = 0.05 * mus;
  const shirtArm = p.top !== 'vest' && p.top !== 'blouse' && p.top !== 'bare', longSl = (p.sleeves ?? (p.top === 'kurta' || p.top === 'coat' || p.top === 'uniform' ? 'long' : 'short')) === 'long';
  for (const s of [-1, 1]) {
    if (pose.noArms) continue;
    const S = V(s * sh, 1.02 + ty, 0); let E = ride ? V(s * (sh + 0.03), 0.84 + ty, 0.2) : V(s * (sh + 0.04), 0.78 + ty, 0.0), Wr = ride ? V(s * (sh - 0.02), 0.84 + ty, 0.42) : V(s * (sh + 0.055), 0.58 + ty, 0.04);
    if (pose.lim) { const a = s < 0 ? pose.lim.la : pose.lim.ra, d = Math.PI / 180; E = S.clone().add(V(Math.sin(a[0] * d) * 0.26, -Math.cos(a[0] * d) * 0.26, 0.03)); Wr = E.clone().add(V(Math.sin(a[1] * d) * 0.25, -Math.cos(a[1] * d) * 0.25, 0.04)); }
    body.add(mesh(sph(armR * 1.2, 20, 14), shirtArm ? topM : skin, S));
    body.add(limb(S, E, armR * (shirtArm ? 1.1 : 0.95), shirtArm ? topM : skin, armR * (shirtArm ? 1.15 : 1)));
    body.add(limb(E, Wr, armR * 0.82, longSl && shirtArm ? topM : skin, armR * 0.92));
    if (!longSl && shirtArm) body.add(mesh(cyl(armR * 1.18, armR * 1.22, 0.05, 20, true), topM, S.clone().lerp(E, 0.75), undefined, [1, 1, 1]).rotateZ(s * 0.15));
    body.add(mesh(sph(0.04, 20, 14), skin, Wr.clone().add(V(0, -0.035, 0)), undefined, [0.85, 1.15, 0.8]));
    if (s > 0 && X.includes('watch')) body.add(mesh(cyl(0.04, 0.04, 0.02, 20), M.steel(0.2), Wr.clone().add(V(0, 0.03, 0))));
    if (X.includes('bangles')) for (let k = 0; k < 3; k++) body.add(mesh(new THREE.TorusGeometry(0.04, 0.005, 6, 20), M.brass(0.2), Wr.clone().add(V(0, 0.02 + k * 0.012, 0)), [Math.PI / 2, 0, 0]));
  }
  // top details
  const chest = (y: number) => zf(y);
  if (p.top === 'shirt' || p.top === 'uniform' || p.top === 'coat') {
    for (const s of [-1, 1]) body.add(mesh(rbox(0.075, 0.012, 0.05, 0.004), topM, [s * 0.045, 1.11 + ty, 0.1], [0.9, 0, s * 0.5]));
    if (p.top !== 'coat') for (let k = 0; k < 4; k++) body.add(mesh(sph(0.007, 8, 6), M.plastic(p.top === 'uniform' ? '#5a4a2a' : '#f0f0f0', 0.3), [0, 1.04 - k * 0.11 + ty, chest(0) + 0.006]));
    body.add(mesh(rbox(0.06, 0.06, 0.006, 0.003), topM, [-0.085, 0.95 + ty, chest(0) - 0.004]));
  }
  if (p.bottom === 'langot') { const lm = M.cloth(p.botCol, 'fabric_pattern_05', [3, 3]); body.add(mesh(cyl(0.162 + bel * 0.05, 0.158 + bel * 0.05, 0.05, 48, true), lm, [0, hipY + 0.05, 0], undefined, [w, 1, 0.77])); body.add(mesh(rbox(0.12, 0.16, 0.014, 0.006), lm, [0, hipY - 0.05, 0.128 + bel * 0.04], [0.12, 0, 0])); body.add(mesh(lathe([[0.15, hipY - 0.11], [0.172, hipY - 0.04], [0.176 + bel * 0.05, hipY + 0.03], [0.172 + bel * 0.05, hipY + 0.07]]), lm, undefined, undefined, [w, 1, 0.8])); }
  if (p.top === 'uniform') { for (const s of [-1, 1]) body.add(mesh(rbox(0.08, 0.012, 0.05, 0.004), topM, [s * 0.15, 1.07 + ty, 0])); }
  if (p.top === 'uniform' || X.includes('belt')) body.add(mesh(cyl(0.163 + bel * 0.06, 0.163 + bel * 0.06, 0.04, 48, true), M.plastic('#3a2414', 0.5), [0, hipY + 0.05, 0], undefined, [w, 1, 0.75]), mesh(rbox(0.05, 0.035, 0.012, 0.004), M.brass(0.25), [0, hipY + 0.05, 0.128 + bel * 0.05]));
  if (p.top === 'kurta' || p.top === 'kurti') { for (let k = 0; k < 3; k++) body.add(mesh(sph(0.007, 8, 6), M.brass(0.3), [0.01, 1.08 - k * 0.05 + ty, chest(0) + 0.004])); }
  if (p.top === 'coat') { for (const s of [-1, 1]) body.add(ribbon([V(s * 0.05, 1.12, 0.11), V(s * 0.08, 0.95, 0.15), V(s * 0.06, 0.7, 0.155)], 0.05, topM)); body.add(mesh(rbox(0.16, 0.6, 0.01, 0.005), M.cloth(p.topCol2 ?? '#6a8aa8'), [0, 0.86, 0.13])); }
  if (X.includes('tie')) body.add(ribbon([V(0, 1.1, 0.142), V(0, 0.98, 0.15), V(0, 0.8, 0.152)], 0.035, M.cloth(p.extraCol ?? '#a02a2a')));
  if (X.includes('sweaterVest')) body.add(mesh(lathe([[0.172 + bel * 0.05, 0.6], [0.182 + bel * 0.1, 0.8], [0.198, 0.95], [0.186, 1.03]], 48), M.cloth(p.extraCol ?? '#6a4a3a', 'terry_cloth', [8, 8]), undefined, undefined, [w * 1.03, 1, 0.78]));
  if (X.includes('pen')) body.add(mesh(cyl(0.005, 0.005, 0.06, 8), M.plastic('#2a4ac8'), [-0.085, 0.99 + ty, chest(0) + 0.003]));
  if (X.includes('gamcha')) body.add(ribbon([V(-0.16, 0.8, 0.12), V(-0.17, 1.0, 0.12), V(-0.13, 1.1, 0.02), V(-0.12, 1.06, -0.12), V(-0.14, 0.86, -0.13)], 0.08, M.canvas(checks('#c82a2a', '#f4ece0'), { roughness: 0.9, sheen: 1 }), 0.008));
  if (X.includes('stethoscope')) { const sm = M.plastic('#2a2a30', 0.3); body.add(mesh(tube([V(-0.08, 0.86, 0.13), V(-0.09, 1.06, 0.1), V(0, 1.13, 0.0), V(0.09, 1.06, 0.1), V(0.07, 0.9, 0.14)], 0.007, 30), sm), mesh(cyl(0.022, 0.022, 0.01, 20), M.steel(0.15), [0.07, 0.88, 0.145], [Math.PI / 2, 0, 0])); }
  if (X.includes('backpack')) { const bm = M.cloth(p.extraCol ?? '#2a3a5a', 'denim_fabric', [3, 3]); body.add(mesh(rbox(0.3, 0.36, 0.16, 0.05), bm, [0, 0.86 + ty, -0.2])); for (const s of [-1, 1]) body.add(ribbon([V(s * 0.1, 0.75, 0.12), V(s * 0.12, 0.95, 0.14), V(s * 0.12, 1.08, 0.04), V(s * 0.11, 1.0, -0.12)], 0.035, bm)); }
  if (X.includes('bag')) { const bm = M.plastic(p.extraCol ?? '#5a3a2a', 0.5); body.add(ribbon([V(-0.14, 1.06, 0.06), V(0, 0.9, 0.15), V(0.17, 0.66, 0.12)], 0.03, bm)); body.add(mesh(rbox(0.2, 0.15, 0.06, 0.02), bm, [0.22 * w, 0.6, 0.06])); }
  if (X.includes('phone')) body.add(mesh(rbox(0.04, 0.075, 0.008, 0.004), M.plastic('#1a1a1e', 0.15), [0.26 * w, 0.58, 0.07], [0.2, 0, 0]));
  if (p.bottom === 'saree' && !ride) { // the pallu over the left shoulder
    const pm = M.cloth(p.botCol, 'fabric_pattern_05', [3, 3]);
    body.add(ribbon([V(0.15, 0.62, 0.13), V(0.08, 0.8, 0.15), V(-0.06, 0.98, 0.15), V(-0.15, 1.08, 0.05), V(-0.16, 1.02, -0.1), V(-0.17, 0.7, -0.14)], 0.14, pm, 0.008));
    if (p.border) body.add(ribbon([V(0.2, 0.6, 0.125), V(0.13, 0.79, 0.158), V(-0.01, 0.97, 0.16), V(-0.1, 1.08, 0.08)], 0.025, M.cloth(p.border), 0.01));
  }
  // dupatta: a scarf over both shoulders, dipping across the chest
  if (p.top === 'kurti' && p.topCol2 && !ride) body.add(ribbon([V(-0.17, 1.24, -0.02), V(-0.13, 1.12, 0.11), V(0, 1.03, 0.16), V(0.13, 1.12, 0.11), V(0.17, 1.24, -0.02)], 0.075, M.cloth(p.topCol2), 0.008));
  root.scale.setScalar(H);
  if (pose.lim) { if (pose.lim.lean) body.rotation.z = -(pose.lim.lean * Math.PI) / 180; root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(root); body.position.y -= b.min.y; }
  return root;
}

/** red-and-white check cloth (gamcha) */
function checks(a: string, b: string) { return paint(128, 128, (c) => { c.fillStyle = b; c.fillRect(0, 0, 128, 128); c.fillStyle = a; c.globalAlpha = 0.85; for (let i = 0; i < 128; i += 32) { c.fillRect(i, 0, 14, 128); c.fillRect(0, i, 128, 14); } }); }
export { ribbon };
void group;
