/** Tapri's people: six kinds of customer and six regulars (Pinky & Bunty are two). */
import type { Person } from '@art-kit/lib/people.ts';
export const KIND_LOOK: Person[] = [
  // student
  { skin: '#c8875a', hair: '#1a120e', style: 'side', top: 'tshirt', topCol: '#3a72d0', bottom: 'jeans', botCol: '#3a4a6a', shoes: '#e8e8e8', extras: ['backpack'], extraCol: '#2a2a32', h: 0.96 },
  // auto driver: khaki uniform, moustache, gamcha
  { skin: '#9a6238', hair: '#120c0a', style: 'short', top: 'uniform', topCol: '#b8a070', bottom: 'trousers', botCol: '#8a7a50', sandals: true, extras: ['moustache', 'gamcha'], w: 1.04 },
  // office babu
  { skin: '#d8a070', hair: '#1a1210', style: 'side', top: 'shirt', topCol: '#dfe6f2', sleeves: 'long', bottom: 'trousers', botCol: '#3a3a44', extras: ['tie', 'glasses', 'pen', 'watch', 'bag'], extraCol: '#7a2a2a' },
  // labourer: vest, lungi, head towel
  { skin: '#7a4a2a', hair: '#0e0a08', style: 'short', top: 'vest', topCol: '#f2efe6', bottom: 'lungi', botCol: '#3a6a8a', sandals: true, extras: ['gamchaHead', 'stubble'], w: 1.02 },
  // havaldar
  { skin: '#b07848', hair: '#120c0a', style: 'short', top: 'uniform', topCol: '#8a7a48', bottom: 'trousers', botCol: '#7a6a40', shoes: '#1a1210', extras: ['policeCap', 'bigMoustache', 'belt'], w: 1.1, belly: 0.6 },
  // aunty in a saree
  { skin: '#c88a60', hair: '#100a08', style: 'bun', top: 'blouse', topCol: '#e8b020', bottom: 'saree', botCol: '#c8307a', border: '#f0c040', sandals: true, extras: ['bindi', 'bangles', 'earrings'], female: true, h: 0.95 },
];
export const REG_LOOK: Person[][] = [
  // Sharma ji: retired, balding, grey, glasses, sweater vest
  [{ skin: '#d09868', hair: '#888', style: 'bald', old: true, top: 'shirt', topCol: '#f0ece0', sleeves: 'long', bottom: 'trousers', botCol: '#6a5a4a', extras: ['glasses', 'moustache', 'sweaterVest', 'pen'], extraCol: '#7a5a3a', belly: 0.4 }],
  // Raju: auto driver, big grin, cap
  [{ skin: '#8a5530', hair: '#100a08', style: 'short', top: 'uniform', topCol: '#c4a868', bottom: 'trousers', botCol: '#8a7a50', sandals: true, extras: ['moustache', 'cap', 'gamcha'], extraCol: '#f0f0e8' }],
  // Havaldar Pandey: bigger belly, big moustache
  [{ skin: '#a87040', hair: '#100a08', style: 'short', top: 'uniform', topCol: '#7f7040', bottom: 'trousers', botCol: '#706238', shoes: '#140e0a', extras: ['policeCap', 'bigMoustache', 'belt', 'watch'], w: 1.16, belly: 1 }],
  // Meera tai: vegetable seller, green saree, older
  [{ skin: '#a8703e', hair: '#222', style: 'bun', old: true, top: 'blouse', topCol: '#c83a2a', bottom: 'saree', botCol: '#2a8a4a', border: '#e8b020', sandals: true, extras: ['bindi', 'bangles', 'earrings'], female: true, h: 0.93, w: 1.05 }],
  // Pinky & Bunty: two college friends
  [{ skin: '#d8a070', hair: '#1a1010', style: 'pony', top: 'kurti', topCol: '#e86a8a', topCol2: '#f0d040', bottom: 'jeans', botCol: '#4a5a7a', shoes: '#f0f0f0', extras: ['earrings', 'phone'], female: true, h: 0.93 },
   { skin: '#b8784a', hair: '#140e0a', style: 'curly', top: 'tshirt', topCol: '#2a9a7a', bottom: 'jeans', botCol: '#2a3448', shoes: '#c83a2a', extras: ['backpack'], extraCol: '#e8a020', h: 0.97 }],
  // Dr. Fernandes: white coat, stethoscope
  [{ skin: '#c89068', hair: '#2a1a14', style: 'short', top: 'coat', topCol: '#f6f6f2', topCol2: '#5a7aa0', bottom: 'trousers', botCol: '#3a3a48', extras: ['stethoscope', 'glasses', 'earrings', 'watch'], female: true }],
];

// A recipe made from the looks above: every customer and regular, standing, in each mood (example for the art kit skill).
import { person, type Mood } from '@art-kit/lib/people.ts';
import type { Sprites, Made } from '@art-kit/main.ts';
const MOODS: Mood[] = ['calm', 'happy', 'cross'];
export const sprites: Sprites = {
  kinds: () => KIND_LOOK.flatMap((p, i) => MOODS.map((m) => ({ name: `kind${i}_${m}`, obj: person(p, m), ppm: 140, view: { el: 8 }, shadow: 0.3, light: 'studio' as const }))) as Made[],
  regulars: () => REG_LOOK.flatMap((ps, i) => ps.map((p, j) => ({ name: `reg${i}${ps.length > 1 ? `_${j}` : ''}`, obj: person(p, 'happy'), ppm: 140, view: { el: 8 }, shadow: 0.3, light: 'studio' as const }))) as Made[],
};
