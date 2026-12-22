/** The shape of a game's theme (see theme.ts). */
import type { BufferGeometry, Group, Material, Object3D } from 'three';
import type { Assets } from './assets.ts';

/** Weather and light for one stretch. */
export interface Look { fog: string; fogD: number; mist: string; mistAmt: number; sun: string; sunI: number; sunDir: [number, number, number]; hemi: string; hemiG: string; hemiI: number; env: number; sky: number; rain: number; exposure: number; lamps: number; sat: number; lift: string }
/** The hero: a group the engine moves and tilts, plus an update for its own animation (flapping, soaking, a tail). */
export interface Hero { group: Group; update(o: { t: number; dt: number; speed: number; vx: number; y: number; vy: number; soak: number; drop: number }): void }
/** Props scattered on the banks: kind, how many per 6 m chunk, distance from the edge, size (rule metres), stretches. */
export interface PropSpec { kind: 'rock' | 'plant' | 'tree' | 'stump' | 'grass' | 'lamp'; count: number; e: [number, number]; pow?: number; scale: [number, number]; grow?: number; stretches?: number[]; onSteps?: boolean; side?: number }
export interface Theme {
  /** World scale (screen metres per rule metre) and how high the hero rides above the surface (rule metres). */
  K: number; HOVER: number; slope: number; fallScale: number; looks: Look[];
  /** 0 flowing water; 1 a wet film over the bed (rainy street); 2 solid ground, water shows only as the still mirror of a fork. */
  surface: { mode: 0 | 1 | 2; color: string; env: string; bedTint: [number, number, number]; bedRough: number; bedScale: number; bankScale: number };
  /** Falling particles: rain, snow or dust. */
  particles: { color: [number, number, number]; fall: number; length: number; width: number; wind: [number, number] };
  bankY: (e: number, side: number, s: number) => number;
  /** Material weights on the banks: mud (by the water), ground, rock, earth, carved stone. */
  weights: (e: number, side: number, s: number, slope: number) => [number, number, number, number, number];
  steps: (s: number) => number;
  props: PropSpec[]; caps: Record<string, number>;
  hero: (a: Assets) => Hero;
  pickup: () => { geometry: BufferGeometry; material: Material; y: number; scale: number };
  heal: () => Object3D;
  obstacle: { sink: number; tall: number };
  barrier: (a: Assets) => Object3D;
  barrierY: number;
  gates: { wall: string; fall: [number, number, number]; plume: string; forkEnd: 'mud' | 'stone'; forkEndColor: string; islandPlants: boolean };
  grass: { low: [number, number, number]; high: [number, number, number] };
  /** Bank colour, the darker tone further out (from..to in rule metres from the edge), wet darkening by the water, and depth-of-field strength. */
  look: { bankTint: [number, number, number]; farTint: [number, number, number]; farFrom: number; farTo: number; wet: number; dof: number };
  ocean: boolean;
  /** Optional: whirlpool height (flying heroes meet vortices in the air), a builder for obstacles of unit radius (with a lift above the surface), and GLSL added to the banks' emission (vMapUv, vBankY in rule metres, vW weights). */
  /** obstacleHeight stretches obstacle models to this height (rule metres), for spires that must reach a flying hero. */
  obstacleHeight?: number; poolY?: number; obstacleBuilder?: (a: Assets) => Object3D; obstacleLift?: number; bankGLSL?: string;
  /** Optional, for CONFIG.lens 'ascii': letters from dark to light (start with ' ' and leave out line characters; the four for
   *  edges are added), their font, one ink colour for every letter (e.g. '#3aff6a' for a green terminal; leave out to keep the
   *  scene's colours), the strength of the colour wash behind letters (0.14), and how many cells fit across the short side (54). */
  ascii?: { ramp?: string[]; font?: string; ink?: string; wash?: number; cells?: number };
}

