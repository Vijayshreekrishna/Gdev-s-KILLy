/**
 * A row of Indian shophouses that tiles seamlessly left to right (period P metres): plastered walls in several colours,
 * rolling shutters (some half open on lit shops), painted shop boards in English and Hindi, windows with grilles and
 * sunshades, balconies with plants and laundry, AC boxes, roof water tanks, an electric pole with sagging wires and a
 * far footpath with a black-and-yellow kerb. Night lights the windows, boards and the street lamp.
 */
import * as THREE from 'three';
import { M, model, paint } from './mat.ts';
import { mesh, group, rbox, cyl, sph, tube, V, rng, fit } from './geo.ts';

export interface Shop { en: string; hi: string; bg: string; fg: string }
export const SHOPS: Shop[] = [
  { en: 'GUPTA GENERAL STORE', hi: 'गुप्ता जनरल स्टोर', bg: '#1a5aa8', fg: '#fff4c0' },
  { en: 'NEW LAXMI MEDICAL', hi: 'न्यू लक्ष्मी मेडिकल', bg: '#2a8a4a', fg: '#ffffff' },
  { en: 'OM SAI MOBILE', hi: 'ओम साई मोबाइल', bg: '#d83a2a', fg: '#fff2a0' },
  { en: 'KRISHNA SWEETS', hi: 'कृष्णा स्वीट्स', bg: '#f0b020', fg: '#7a1a10' },
  { en: 'STAR TAILORS', hi: 'स्टार टेलर्स', bg: '#5a2a8a', fg: '#ffe0f0' },
  { en: 'BALAJI HARDWARE', hi: 'बालाजी हार्डवेयर', bg: '#e86a1a', fg: '#ffffff' },
  { en: 'SHREE PHOTO STUDIO', hi: 'श्री फोटो स्टूडियो', bg: '#1a1a1a', fg: '#f0c040' },
];
const WALLS: [string, string][] = [['yellow_plaster', '#ffffff'], ['blue_plaster_weathered', '#ffffff'], ['red_plaster_weathered', '#ffd8c8'], ['painted_plaster_wall', '#d8f0e0'], ['white_plaster_rough_01', '#f0e0f8'], ['peeling_painted_wall', '#ffffff'], ['white_plaster_rough_01', '#ffe8b0']];

function signboard(s: Shop, w: number, night: boolean) {
  const cv = paint(1024, 160, (c) => {
    c.fillStyle = s.bg; c.fillRect(0, 0, 1024, 160); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, 0, 1024, 14);
    c.fillStyle = s.fg; c.textAlign = 'center'; c.font = 'bold 66px "Arial Black", Arial'; c.fillText(s.en, 512, 80, 980);
    c.font = 'bold 50px "Nirmala UI", "Mangal", sans-serif'; c.fillText(s.hi, 512, 140, 900);
    c.strokeStyle = s.fg; c.lineWidth = 6; c.strokeRect(10, 10, 1004, 140);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.5, clearcoat: 0.4, emissive: night ? new THREE.Color('#ffffff') : new THREE.Color('#000000'), emissiveMap: night ? t : null, emissiveIntensity: night ? 0.6 : 0 });
  return mesh(new THREE.BoxGeometry(w, w * 0.156, 0.06), [M.flat(s.bg), M.flat(s.bg), M.flat(s.bg), M.flat(s.bg), m, M.flat(s.bg)] as unknown as THREE.Material);
}

async function building(x0: number, w: number, floors: number, k: number, r: () => number, night: boolean) {
  const g = new THREE.Group(), FH = 3.1, Hh = floors * FH + 0.6, [tex, tint] = WALLS[k % WALLS.length];
  const wall = M.tex(tex, [w / 2.5, Hh / 2.5], tint, { roughness: 1 });
  g.add(mesh(new THREE.BoxGeometry(w, Hh, 3), wall, [x0 + w / 2, Hh / 2, -1.5]));
  // parapet and roof tank
  g.add(mesh(rbox(w + 0.1, 0.18, 0.4, 0.03), M.tex('rough_concrete', [w / 2, 0.2], '#e0dcd0'), [x0 + w / 2, Hh + 0.05, -0.15]));
  if (r() < 0.7) { const tx = x0 + 0.8 + r() * (w - 1.6); g.add(mesh(cyl(0.55, 0.55, 1.1, 32), M.plastic('#1e1e22', 0.6), [tx, Hh + 0.6, -1.4]), mesh(cyl(0.3, 0.55, 0.15, 32), M.plastic('#1e1e22', 0.6), [tx, Hh + 1.2, -1.4])); }
  // ground floor shop
  const sw = w * 0.78, sx = x0 + w / 2, open = r() < 0.75, shop = SHOPS[k % SHOPS.length];
  const F = 0.9; // the shop front stands forward of the wall, with side pillars, so the inside has depth
  for (const sgn of [-1, 1]) g.add(mesh(new THREE.BoxGeometry((w - sw) / 2 + 0.02, 3.3, F), wall, [sx + sgn * (sw / 2 + (w - sw) / 4), 1.65, F / 2]));
  g.add(mesh(new THREE.BoxGeometry(w, 0.75, F), wall, [sx, 2.98, F / 2]));
  if (open) {
    // a lit shop inside: shelves of goods and a counter
    const inner = new THREE.Group();
    inner.add(mesh(new THREE.BoxGeometry(sw, 2.6, 0.05), M.flat(night ? '#6a4a2a' : '#8a6a4a'), [sx, 1.3, 0.03]));
    for (let sy = 0.5; sy < 2.2; sy += 0.45) { inner.add(mesh(new THREE.BoxGeometry(sw - 0.2, 0.04, 0.4), M.flat('#7a5a3a'), [sx, sy, 0.25])); for (let gx = sx - sw / 2 + 0.2; gx < sx + sw / 2 - 0.2; gx += 0.18 + r() * 0.1) inner.add(mesh(rbox(0.12, 0.18 + r() * 0.12, 0.2, 0.02), M.plastic(['#e83a2a', '#f0c020', '#2a8ae8', '#2aa84a', '#f0f0f0', '#e86aa8'][Math.floor(r() * 6)], 0.4), [gx, sy + 0.12, 0.25])); }
    inner.add(mesh(rbox(sw * 0.7, 0.9, 0.5, 0.03), M.tex('wood_table_worn', [2, 1], '#ffffff'), [sx, 0.45, 0.7]));
    if (night) { const l = new THREE.PointLight('#ffd8a0', 3, 3.5); l.position.set(sx, 2.3, 0.6); inner.add(l); }
    else { const l = new THREE.PointLight('#fff0d8', 1.2, 3); l.position.set(sx, 2.2, 0.8); inner.add(l); }
    g.add(inner);
    g.add(mesh(new THREE.BoxGeometry(sw, 0.7, 0.12), M.tex('painted_metal_shutter', [sw / 1.5, 0.5], '#d0d4d8', { metalness: 0.6 }), [sx, 2.25, F + 0.06]));
  } else g.add(mesh(new THREE.BoxGeometry(sw, 2.6, 0.12), M.tex(r() < 0.5 ? 'painted_metal_shutter' : 'rusty_metal_shutter', [sw / 1.5, 2], '#c8ccd0', { metalness: 0.6 }), [sx, 1.3, F + 0.06]));
  const sb = signboard(shop, sw + 0.2, night); sb.position.set(sx, 2.95, F + 0.04); g.add(sb);
  // upper floors
  for (let f = 1; f < floors; f++) {
    const y = f * FH + 0.4, nwin = w > 5 ? 3 : 2, balcony = r() < 0.45;
    g.add(mesh(rbox(w - 0.2, 0.1, 0.5, 0.02), M.tex('rough_concrete', [w / 2, 0.2], '#d8d4c8'), [x0 + w / 2, y + 2.2, 0.2])); // sunshade
    for (let i = 0; i < nwin; i++) {
      const wx = x0 + (w / nwin) * (i + 0.5), lit = night && r() < 0.55;
      g.add(mesh(new THREE.BoxGeometry(1.1, 1.4, 0.06), M.flat('#5a3a22'), [wx, y + 1.25, 0.02]));
      g.add(mesh(new THREE.BoxGeometry(0.95, 1.25, 0.04), lit ? M.glow(r() < 0.5 ? '#e8a050' : '#e0b878', 0.75) : M.glass('#2a3a48', 0.92), [wx, y + 1.25, 0.05]));
      for (let b = -0.36; b <= 0.37; b += 0.12) g.add(mesh(cyl(0.012, 0.012, 1.25, 6), M.darkMetal(0.5), [wx + b, y + 1.25, 0.1]));
      if (!lit && r() < 0.4) g.add(mesh(new THREE.BoxGeometry(0.46, 1.25, 0.03), M.tex('weathered_planks', [0.5, 1], '#8ac8a8'), [wx - 0.25, y + 1.25, 0.12]));
      if (r() < 0.35) g.add(mesh(rbox(0.8, 0.5, 0.45, 0.05), M.plastic('#e8e8e4', 0.4), [wx, y + 0.3, 0.25]));
    }
    if (balcony) {
      const bw = w * 0.6, bx = x0 + w / 2;
      g.add(mesh(rbox(bw, 0.12, 0.9, 0.02), M.tex('rough_concrete', [bw / 2, 0.4], '#d8d4c8'), [bx, y + 0.06, 0.45]));
      g.add(mesh(new THREE.BoxGeometry(bw, 0.05, 0.05), M.darkMetal(0.4), [bx, y + 1.0, 0.88]));
      for (let b = -bw / 2; b <= bw / 2; b += 0.14) g.add(mesh(cyl(0.012, 0.012, 0.9, 6), M.darkMetal(0.4), [bx + b, y + 0.55, 0.88]));
      if (r() < 0.7) { const pl = fit(await model('potted_plant_01'), 0.6, 'y'); pl.position.set(bx - bw / 2 + 0.4, y + 0.12, 0.55); g.add(pl); }
      if (r() < 0.6) { // laundry line
        g.add(mesh(tube([V(bx - bw / 2, y + 1.6, 0.85), V(bx, y + 1.5, 0.85), V(bx + bw / 2, y + 1.6, 0.85)], 0.006, 12), M.darkMetal()));
        for (let i = 0; i < 3; i++) g.add(mesh(new THREE.PlaneGeometry(0.4, 0.55), M.cloth(['#e84a6a', '#2a8ae8', '#f0c040', '#f0f0f0', '#6a2a8a'][Math.floor(r() * 5)]), [bx - bw / 3 + i * (bw / 3), y + 1.27, 0.86]));
      }
    }
  }
  return g;
}

export async function shopRow(P: number, seed: number, night: boolean) {
  const r = rng(seed), row = new THREE.Group(), plan: [number, number, number][] = [];
  let x = 0, k = seed % 7; while (x < P - 3.5) { const w = Math.min(P - x, 4 + Math.floor(r() * 3)); plan.push([x, w, 2 + Math.floor(r() * 2)]); x += w; }
  plan[plan.length - 1][1] += P - x;
  // draw one period plus a neighbour on each side so edges tile
  for (const shift of [-P, 0, P]) for (const [i, [bx, bw, fl]] of plan.entries()) { const b = await building(bx + shift, bw, fl, k + i, rng(seed * 31 + i), night); row.add(b); }
  // far footpath and kerb
  for (const shift of [-P, 0, P]) {
    row.add(mesh(new THREE.BoxGeometry(P, 0.18, 1.6), M.tex('concrete_pavement', [P / 1.5, 1], '#d8d0c0'), [shift + P / 2, 0.09, 0.8]));
    for (let kx = 0; kx < P; kx += 0.6) row.add(mesh(new THREE.BoxGeometry(0.6, 0.2, 0.15), M.flat(Math.round(kx / 0.6) % 2 ? '#f0c020' : '#1a1a1a', 0.7), [shift + kx + 0.3, 0.1, 1.6]));
  }
  // a neem tree
  const tx = P * 0.18;
  for (const shift of [-P, 0, P]) {
    const tr = new THREE.Group(), bark = M.flat('#5a4232', 0.95), rr = rng(seed + 5);
    tr.add(mesh(cyl(0.16, 0.26, 4.2, 16), bark, [0, 2.1, 0]), mesh(cyl(0.07, 0.11, 1.8, 10), bark, [-0.5, 3.9, 0], [0, 0, 0.6]), mesh(cyl(0.07, 0.11, 1.8, 10), bark, [0.55, 4.0, 0.1], [0, 0, -0.55]));
    const leafM = [M.food('#3a7a2a', 0.8), M.food('#4a8a32', 0.8), M.food('#2e6a24', 0.8)];
    for (let i = 0; i < 70; i++) { const a = rr() * Math.PI * 2, d = Math.sqrt(rr()), y = 4.6 + (rr() - 0.4) * 2.2; tr.add(mesh(new THREE.IcosahedronGeometry(0.45 + rr() * 0.35, 1), leafM[i % 3], [Math.cos(a) * d * 2.2, y + (1 - d) * 0.6, Math.sin(a) * d * 1.2])); }
    tr.position.set(shift + tx, 0, 1.0); row.add(tr);
  }
  // electric pole with wires that meet at the tile edges
  const px = P * 0.62;
  for (const shift of [-P, 0, P]) {
    row.add(mesh(cyl(0.09, 0.12, 8.5, 16), M.tex('rough_concrete', [0.3, 3], '#c8c0b0'), [shift + px, 4.25, 1.3]));
    row.add(mesh(rbox(1.4, 0.1, 0.1, 0.02), M.darkMetal(), [shift + px, 8.0, 1.3]));
    const lamp = group(mesh(cyl(0.025, 0.025, 1.1, 8), M.darkMetal(), [0.5, 0, 0], [0, 0, Math.PI / 2]), mesh(rbox(0.4, 0.1, 0.2, 0.03), M.paintMetal('#5a5a5a'), [1.05, -0.05, 0]), mesh(rbox(0.32, 0.03, 0.14, 0.01), night ? M.glow('#ffc870', 2.4) : M.glass('#f0f0e0', 0.8), [1.05, -0.1, 0]));
    lamp.position.set(shift + px, 6.8, 1.3); row.add(lamp);
    if (night) { const l = new THREE.SpotLight('#ffb860', 60, 14, 0.9, 0.6); l.position.set(shift + px + 1.05, 6.6, 1.4); l.target.position.set(shift + px + 1.4, 0, 1.2); row.add(l, l.target); }
  }
  for (const [hy, sag] of [[7.9, 0.7], [7.6, 0.9], [7.3, 0.6]] as const) for (const shift of [-P, 0, P]) {
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 20; i++) { const t = i / 20, xx = px - P / 2 + t * P; pts.push(V(shift + xx, hy - sag * 4 * t * (1 - t) + (xx > px ? 0 : 0), 1.3)); }
    row.add(mesh(tube(pts, 0.012, 60), M.rubber('#1a1a1a')));
  }
  return row;
}
export const ROW_FRAME = (P: number) => new THREE.Box3(V(0, 0, -3.2), V(P, 12.6, 1.8));
void sph;
