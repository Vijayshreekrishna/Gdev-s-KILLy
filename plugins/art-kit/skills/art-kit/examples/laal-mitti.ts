/**
 * Laal Mitti: the wrestlers in every pose the bout screen uses (all facing the picture's right; the game mirrors the
 * opponents), the two player wrestlers with a win pose, and a crowd of villagers standing and cheering round the pit.
 */
import type { Sprites, Made } from '@art-kit/main.ts';
import { person, type Person, type Limbs, type Mood } from '@art-kit/lib/people.ts';
import { outline } from '@art-kit/studio.ts';

const M_ = (skin: string, botCol: string, o: Partial<Person> = {}): Person => ({ skin, hair: '#1c1414', style: 'short', top: 'bare', topCol: skin, bottom: 'langot', botCol, muscle: 1.35, ...o });
const W_ = (skin: string, topCol: string, botCol: string, o: Partial<Person> = {}): Person => ({ skin, hair: '#1a1212', style: 'pony', top: 'tshirt', topCol, sleeves: 'short', bottom: 'shorts', botCol, female: true, muscle: 1.2, ...o });

export const CAST: Record<string, Person> = {
  hero_m: M_('#a86a42', '#c8202a', { extras: ['moustache'], w: 1.05 }),
  hero_f: W_('#b27650', '#c8202a', '#1d2a5a'),
  chhotu: M_('#8e5630', '#f2a81c', { h: 0.93, w: 0.94 }),
  bunty: M_('#b07448', '#2a7ab8', { style: 'side', h: 1.02, w: 0.9 }),
  ganna: M_('#7a4626', '#3a8a3a', { w: 1.15, extras: ['moustache'] }),
  rani: W_('#9a5c36', '#2a9a8a', '#3a2a5a', { style: 'bun' }),
  hariya: M_('#8a5634', '#f4eee2', { style: 'bald', old: true, w: 1.1, belly: 0.4, extras: ['bigMoustache'] }),
  laajo: W_('#7e4a2a', '#8a2a6a', '#1a1a1a', { w: 1.12 }),
  jabar: M_('#9e623a', '#e0a020', { w: 1.25, h: 1.05, belly: 0.2, extras: ['bigMoustache'] }),
  munna: M_('#6e3e22', '#c84a1a', { style: 'curly' }),
  teju: M_('#b98050', '#f2f0ea', { w: 1.2, belly: 0.5, extras: ['moustache'] }),
  lakhan: M_('#8a5232', '#5a3a8a', { style: 'side', h: 1.12, w: 0.88 }),
  seema: W_('#a46a40', '#d83a5a', '#222244'),
  kartar: M_('#94603a', '#1f5a3a', { style: 'bald', old: true, w: 1.15, belly: 0.3, extras: ['bigMoustache'] }),
  bhuri: W_('#8a5634', '#6a4a2a', '#3a2a1a', { style: 'bun', w: 1.2, h: 1.02 }),
  hathi: M_('#7a4a2c', '#4a4a4a', { style: 'bald', w: 1.45, belly: 0.8, h: 1.08, extras: ['bigMoustache'] }),
  arjun: M_('#a06438', '#1a6ac8', { w: 1.08, extras: ['stubble'] }),
  sukhi: W_('#9a6038', '#e0702a', '#1a1a3a'),
  pinda: M_('#6a3a20', '#8a1a1a', { w: 1.3, belly: 0.3, extras: ['moustache'] }),
  mehar: M_('#b07a4e', '#2a2a2a', { style: 'side', w: 1.05, extras: ['stubble'] }),
  balbir: M_('#8e5a36', '#f2f2ee', { style: 'bald', old: true, w: 1.2, belly: 0.5, extras: ['bigMoustache'] }),
  bulbul: W_('#b88058', '#4ac0d8', '#2a2a5a', { w: 0.92 }),
  bijli: M_('#a56a40', '#f2c020', { w: 1.22, h: 1.08, extras: ['bigMoustache'] }),
};
/** limb angles in the picture plane (+ toward the opponent on the right) */
const POSES: Record<string, { lim: Limbs; mood: Mood }> = {
  stance: { mood: 'cross', lim: { lean: 20, la: [66, 74], ra: [56, 70], ll: [-32, -14], rl: [30, 2] } },
  attack: { mood: 'cross', lim: { lean: 30, la: [86, 94], ra: [78, 90], ll: [-40, -24], rl: [34, 18] } },
  guard: { mood: 'calm', lim: { lean: 2, la: [34, 162], ra: [44, 170], ll: [-30, -8], rl: [30, 8] } },
  hurt: { mood: 'cross', lim: { lean: -20, la: [-64, -104], ra: [54, 18], ll: [-12, -4], rl: [22, 34] } },
  win: { mood: 'happy', lim: { la: [-152, -170], ra: [152, 170], ll: [-9, -4], rl: [9, 4] } },
};
const PPM = 180, VIEW = { el: 6 };
const shot = (name: string, p: Person, pose: keyof typeof POSES): Made => {
  const o = person(p, POSES[pose].mood, { kind: 'stand', lim: POSES[pose].lim }); o.rotation.y = 0.42;
  return { name, obj: outline(o, 0.008), ppm: PPM, view: VIEW, shadow: 0, light: 'studio' };
};

const CROWD: Person[] = [
  { skin: '#a06438', hair: '#1c1414', style: 'short', top: 'kurta', topCol: '#f2ead8', bottom: 'pyjama', botCol: '#efe6d2', extras: ['moustache'] },
  { skin: '#8a5634', hair: '#1c1414', style: 'bald', top: 'vest', topCol: '#fff', bottom: 'lungi', botCol: '#3a6aa8', old: true, extras: ['gamcha', 'bigMoustache'] },
  { skin: '#b27650', hair: '#1a1212', style: 'long', top: 'kurti', topCol: '#d83a6a', topCol2: '#f2c020', bottom: 'salwar', botCol: '#f2c020', female: true, extras: ['bindi', 'bangles'] },
  { skin: '#7a4626', hair: '#1c1414', style: 'curly', top: 'tshirt', topCol: '#2a9a5a', bottom: 'jeans', botCol: '#2a3a5a' },
  { skin: '#9a5c36', hair: '#1c1414', style: 'short', top: 'shirt', topCol: '#e0a020', bottom: 'trousers', botCol: '#4a3a2a', extras: ['cap'], extraCol: '#c82a2a' },
  { skin: '#b98050', hair: '#1a1212', style: 'bun', top: 'blouse', topCol: '#8a2a8a', bottom: 'saree', botCol: '#2a8a8a', border: '#f2c020', female: true, old: true },
  { skin: '#8e5630', hair: '#1c1414', style: 'side', top: 'tshirt', topCol: '#c8202a', bottom: 'trousers', botCol: '#2a2a3a', h: 0.78 },
  { skin: '#a46a40', hair: '#1c1414', style: 'short', top: 'kurta', topCol: '#4a7ac8', bottom: 'pyjama', botCol: '#f2ead8', extras: ['gamchaHead'] },
];
const CHEER: Limbs = { la: [-150, -168], ra: [150, 168], ll: [-6, -3], rl: [6, 3] };

export const sprites: Sprites = {
  heroes: () => ['hero_m', 'hero_f'].flatMap((k) => (['stance', 'attack', 'guard', 'hurt', 'win'] as const).map((p) => shot(`${k}_${p}`, CAST[k], p))),
  foes: () => Object.keys(CAST).filter((k) => !k.startsWith('hero')).flatMap((k) => (['stance', 'attack', 'guard', 'hurt'] as const).map((p) => shot(`${k}_${p}`, CAST[k], p))),
  crowd: () => CROWD.flatMap((p, i) => [
    { name: `crowd${i}_a`, obj: outline(person(p, 'happy'), 0.008), ppm: 110, view: { el: 4 }, shadow: 0, light: 'studio' as const },
    { name: `crowd${i}_b`, obj: outline(person(p, 'happy', { kind: 'stand', lim: CHEER }), 0.008), ppm: 110, view: { el: 4 }, shadow: 0, light: 'studio' as const },
  ]),
};
