/**
 * Sound effects for every event: steps, hits, hurts, letters fading, pickups, spells, stairs and endings. The music and
 * the synth live in synth.ts and come from the music pack (music.ts); effects use hz() so they stay in its key.
 */
import { Synth } from './synth.ts';
import { MUSIC } from './music.ts';

const R = MUSIC.root;
export class Sound extends Synth {
  step() { if (!this.ok('step', 0.08)) return; const t = this.ctx!.currentTime; this.hiss(t, 0.05, 900, 0.05, 1.5); }
  bump() { if (!this.ok('bump', 0.15)) return; const t = this.ctx!.currentTime; this.tone('sine', 110, 70, t, 0.1, 0.18); }
  hit(n: number) { if (!this.ok('hit', 0.04)) return; const t = this.ctx!.currentTime; this.hiss(t, 0.1, 1400, 0.4, 0.8); this.tone('triangle', 220 + n * 20, 90, t, 0.14, 0.3); }
  miss() { if (!this.ok('miss', 0.05)) return; const t = this.ctx!.currentTime; this.hiss(t, 0.18, 3000, 0.12, 0.6, 'highpass'); }
  hurt(n: number) { if (!this.ok('hurt', 0.06)) return; const t = this.ctx!.currentTime; this.tone('sawtooth', 150, 60, t, 0.22, 0.25 + Math.min(0.2, n * 0.03)); this.hiss(t, 0.15, 500, 0.3, 1); }
  kill() { const t = this.ctx?.currentTime; if (t === undefined) return; for (let k = 0; k < 6; k++) this.tone('square', 900 - k * 110, 400 - k * 50, t + k * 0.035, 0.08, 0.06, this.fx, true); this.hiss(t, 0.5, 2500, 0.12, 0.5, 'highpass'); }
  pick(gold = false) { const t = this.ctx?.currentTime; if (t === undefined) return; for (const [k, s] of (gold ? [7, 9, 11] : [4, 6]).entries()) this.tone('triangle', this.hz(s), this.hz(s), t + k * 0.06, 0.25, 0.14, this.fx, true); }
  drink() { const t = this.ctx?.currentTime; if (t === undefined) return; for (let k = 0; k < 5; k++) this.tone('sine', 300 + Math.random() * 300, 700, t + k * 0.06, 0.07, 0.1); }
  mantra() { const t = this.ctx?.currentTime; if (t === undefined) return; for (const [k, s] of [0, 2, 4, 7].entries()) this.tone('sine', this.hz(s, R * 2), this.hz(s, R * 2), t + k * 0.09, 1.2, 0.12, this.fx, true, 0.02); this.hiss(t, 1, 6000, 0.05, 0.5, 'highpass'); }
  oil() { const t = this.ctx?.currentTime; if (t === undefined) return; this.hiss(t, 0.5, 700, 0.12, 3); this.tone('sine', 200, 520, t, 0.5, 0.1, this.fx, true); }
  down() { const t = this.ctx?.currentTime; if (t === undefined) return; for (let k = 0; k < 8; k++) this.tone('sine', this.hz(7 - k), this.hz(7 - k), t + k * 0.07, 0.4, 0.09, this.fx, true); this.hiss(t, 0.9, 400, 0.15, 0.8, 'lowpass'); }
  lvl() { const t = this.ctx?.currentTime; if (t === undefined) return; for (const [k, s] of [0, 2, 4, 5, 7].entries()) this.tone('triangle', this.hz(s, R * 2), this.hz(s, R * 2), t + k * 0.08, 0.5, 0.14, this.fx, true); }
  wake() { if (!this.ok('wake', 0.5)) return; const t = this.ctx!.currentTime; this.tone('sine', 420, 560, t, 0.5, 0.06, this.fx, true, 0.15); this.hiss(t, 0.6, 1800, 0.05, 6); }
  dark() { if (!this.ok('dark', 0.3)) return; const t = this.ctx!.currentTime; this.tone('sine', 70, 45, t, 0.6, 0.25); }
  poison() { const t = this.ctx?.currentTime; if (t === undefined) return; this.tone('sawtooth', 300, 200, t, 0.3, 0.08); }
  blink() { const t = this.ctx?.currentTime; if (t === undefined) return; this.tone('sine', 1200, 200, t, 0.3, 0.12, this.fx, true); }
  won() { const t = this.ctx?.currentTime; if (t === undefined) return; for (const [k, s] of [0, 2, 4, 5, 7, 9, 10].entries()) this.tone('triangle', this.hz(s, R * 1.5), this.hz(s, R * 1.5), t + k * 0.12, 1.4, 0.15, this.fx, true); }
  dead() { const t = this.ctx?.currentTime; if (t === undefined) return; for (const [k, s] of [4, 3, 1, 0, -2].entries()) this.tone('sine', this.hz(s, R * 0.75), this.hz(s, R * 0.75) * 0.98, t + k * 0.25, 1, 0.14, this.fx, true); this.hiss(t, 1.5, 300, 0.1, 0.5, 'lowpass'); }
  click() { if (!this.ok('click', 0.05)) return; const t = this.ctx!.currentTime; this.tone('triangle', 880, 660, t, 0.06, 0.1); }
}
