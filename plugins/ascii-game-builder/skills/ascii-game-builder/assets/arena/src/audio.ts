/**
 * Sound effects for every event. Each break plays a pluck one note higher up the scale while the chain lasts, so a
 * long chain climbs like a run. The music and the synth live in synth.ts and come from the music pack (music.ts);
 * set `heat` (0-1) as the game gets harder and a groove gets busier.
 */
import { Synth } from './synth.ts';
import { MUSIC } from './music.ts';

const R = MUSIC.root;
export class Sound extends Synth {
  dash() { if (!this.ok('dash', 0.03)) return; const t = this.ctx!.currentTime; this.hiss(t, 0.16, 600, 0.22, 1.4, 'bandpass', this.fx, 3500); }
  /** a pluck that climbs the scale with the chain */
  kill(combo: number) { if (!this.ok('kill', 0.02)) return; const t = this.ctx!.currentTime, f = this.hz(Math.min(20, combo), R * 1.5); this.tone('triangle', f, f, t, 0.22, 0.2, this.fx, true); this.tone('square', f * 2, f * 2, t, 0.05, 0.05); this.hiss(t, 0.05, 3000, 0.08, 0.8); }
  pellet() { if (!this.ok('pellet', 0.04)) return; const t = this.ctx!.currentTime; this.tone('sine', 1500, 900, t, 0.05, 0.06); }
  refund() { if (!this.ok('refund', 0.05)) return; const t = this.ctx!.currentTime; this.tone('sine', 1800, 2400, t, 0.05, 0.04); }
  multi(n: number) { const t = this.ctx?.currentTime; if (t === undefined) return; for (const [k, s] of [0, 2, 4, 7].slice(0, Math.min(4, n - 1)).entries()) this.tone('triangle', this.hz(s + 7, R * 1.5), this.hz(s + 7, R * 1.5), t + 0.05 + k * 0.05, 0.4, 0.12, this.fx, true); }
  armor() { if (!this.ok('armor', 0.05)) return; const t = this.ctx!.currentTime; this.tone('square', 220, 180, t, 0.12, 0.15); this.tone('sine', 1300, 1250, t, 0.3, 0.1, this.fx, true); }
  boom() { if (!this.ok('boom', 0.05)) return; const t = this.ctx!.currentTime; this.hiss(t, 0.6, 1200, 0.5, 0.7, 'lowpass', this.fx, 90); this.tone('sine', 90, 35, t, 0.5, 0.5); }
  hurt() { const t = this.ctx?.currentTime; if (t === undefined) return; this.tone('sawtooth', 180, 50, t, 0.35, 0.3); this.hiss(t, 0.25, 400, 0.35, 1); }
  shoot() { if (!this.ok('shoot', 0.08)) return; const t = this.ctx!.currentTime; this.tone('square', 600, 300, t, 0.08, 0.05); }
  spawn() { if (!this.ok('spawn', 0.09)) return; const t = this.ctx!.currentTime; this.tone('sine', 300, 600, t, 0.12, 0.03); }
  pick(heal: boolean) { const t = this.ctx?.currentTime; if (t === undefined) return; for (const [k, s] of (heal ? [0, 4, 7, 11] : [7, 11, 14]).entries()) this.tone('triangle', this.hz(s, R * 2), this.hz(s, R * 2), t + k * 0.06, 0.25, 0.12, this.fx, true); }
  wave(boss: boolean) { const t = this.ctx?.currentTime; if (t === undefined) return; if (boss) { const f = R / 2; this.tone('sawtooth', f, f, t, 1.2, 0.18, this.fx, true, 0.1); this.tone('sawtooth', f * 1.06, f * 1.06, t, 1.2, 0.12, this.fx, true, 0.1); this.hiss(t, 1.2, 300, 0.15, 0.6, 'lowpass'); return; } for (const [k, s] of [0, 2, 4, 7].entries()) this.tone('square', this.hz(s, R * 2), this.hz(s, R * 2), t + k * 0.07, 0.18, 0.06, this.fx, true); }
  clear() { const t = this.ctx?.currentTime; if (t === undefined) return; for (const [k, s] of [4, 5, 7, 11, 14].entries()) this.tone('triangle', this.hz(s, R * 1.5), this.hz(s, R * 1.5), t + k * 0.06, 0.5, 0.1, this.fx, true); }
  spell() { const t = this.ctx?.currentTime; if (t === undefined) return; for (const [k, s] of [0, 2, 4, 5, 7, 9, 11, 14].entries()) this.tone('triangle', this.hz(s, R * 1.5), this.hz(s, R * 1.5), t + k * 0.07, 0.9, 0.13, this.fx, true); this.hiss(t, 1, 6000, 0.06, 0.5, 'highpass'); }
  over() { const t = this.ctx?.currentTime; if (t === undefined) return; for (const [k, s] of [7, 5, 4, 1, 0].entries()) this.tone('sawtooth', this.hz(s), this.hz(s) * 0.98, t + k * 0.18, 0.6, 0.09, this.fx, true); this.hiss(t, 1.4, 500, 0.15, 0.5, 'lowpass', this.fx, 80); }
  lesson() { const t = this.ctx?.currentTime; if (t === undefined) return; this.tone('sine', 880, 1320, t, 0.18, 0.08, this.fx, true); }
  click() { if (!this.ok('click', 0.05)) return; const t = this.ctx!.currentTime; this.tone('triangle', 880, 660, t, 0.06, 0.1); }
}
