/**
 * The sound engine, all live Web Audio, no files. The music comes from the music pack (src/music.ts): its scale, key,
 * tempo, instruments and drum kit. Swap music.ts for another pack to change the whole soundtrack; the game's effects
 * (in audio.ts) use hz() too, so they stay in the same key.
 *
 * Two feels:
 * - 'groove': 16 steps a bar, drums by kit, a bass line, a lead phrase every fourth bar, getting busier with `heat` (0-1);
 * - 'ambient': a held drone and a slow phrase every few seconds with long gaps, for quiet, thoughtful games.
 */
import { MUSIC } from './music.ts';

export type Kit = 'dhol' | 'electro' | 'chip' | 'soft' | 'taiko' | 'none';
export interface Music {
  name: string; mood: string;
  feel: 'groove' | 'ambient';
  /** the scale in semitones above the key note, one octave, e.g. [0, 2, 4, 7, 9] */
  scale: number[];
  /** the key note in Hz (the lead plays around it; the bass two octaves down) */
  root: number;
  bpm: number;
  lead: OscillatorType; bass: OscillatorType;
  /** a held drone on the key note and its fifth, or null for none */
  pad: OscillatorType | null;
  drums: Kit;
  /** echo, 0 (dry) to 1 (a big hall) */
  space: number;
  /** eight scale steps, one for each half bar, for the bass (groove) */
  bassLine: number[];
  /** lead phrases in scale steps; 'groove' plays one every fourth bar, 'ambient' cycles them slowly */
  phrases: number[][];
  /** how much music sits under the effects, 0-1 (about 0.3) */
  level: number;
}

/** when the drums of each kit play, as steps of a 16-step bar */
const PATTERN: Record<Kit, { kick: number[]; snare: number[]; hat: number }> = {
  dhol: { kick: [0, 6, 10], snare: [4, 12], hat: 2 },
  electro: { kick: [0, 8], snare: [4, 12], hat: 2 },
  chip: { kick: [0, 8, 10], snare: [4, 12], hat: 2 },
  soft: { kick: [0, 10], snare: [8], hat: 4 },
  taiko: { kick: [0, 3, 8], snare: [12, 14], hat: 4 },
  none: { kick: [], snare: [], hat: 0 },
};

export class Synth {
  ctx: AudioContext | null = null; music = true; sfx = true;
  /** 0 calm to 1 frantic: groove adds hats, extra kicks and a faster lead as it rises */
  heat = 0;
  protected master!: GainNode; protected fx!: GainNode; protected mus!: GainNode; protected verb!: GainNode; protected noise!: AudioBuffer;
  private timer = 0; private next = 0; private n = 0; private lastT: Record<string, number> = {}; private drone: OscillatorNode[] = [];

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const C = (this.ctx = new AudioContext());
    this.master = C.createGain(); this.master.gain.value = 0.78; const comp = C.createDynamicsCompressor(); this.master.connect(comp); comp.connect(C.destination);
    this.fx = C.createGain(); this.fx.gain.value = this.sfx ? 1 : 0; this.fx.connect(this.master);
    this.mus = C.createGain(); this.mus.gain.value = this.music ? MUSIC.level : 0; this.mus.connect(this.master);
    this.noise = C.createBuffer(1, C.sampleRate, C.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const secs = 1 + MUSIC.space * 2.5, conv = C.createConvolver(), len = Math.floor(C.sampleRate * secs), ir = C.createBuffer(2, len, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < len; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    conv.buffer = ir; this.verb = C.createGain(); this.verb.gain.value = 0.15 + MUSIC.space * 0.35; this.verb.connect(conv); conv.connect(this.master);
    if (MUSIC.pad) this.startDrone(C, MUSIC.pad);
    this.next = C.currentTime + 0.3; this.timer = window.setInterval(() => this.schedule(), 100);
  }
  pause(on: boolean) { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }
  setMusic(on: boolean) { this.music = on; if (this.ctx) this.mus.gain.setTargetAtTime(on ? MUSIC.level : 0, this.ctx.currentTime, 0.3); }
  setSfx(on: boolean) { this.sfx = on; if (this.ctx) this.fx.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05); }

  /** true at most once every `gap` seconds per name, so a burst of events does not stack into noise */
  protected ok(k: string, gap: number) { const C = this.ctx; if (!C) return false; if (C.currentTime - (this.lastT[k] ?? -9) < gap) return false; this.lastT[k] = C.currentTime; return true; }
  protected env(g: GainNode, t: number, v: number, a: number, len: number) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + len); }
  protected tone(type: OscillatorType, f0: number, f1: number, t: number, len: number, v: number, out: AudioNode = this.fx, verb = false, a = 0.003) {
    const C = this.ctx!, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
    this.env(g, t, v, a, len); o.connect(g); g.connect(out); if (verb) g.connect(this.verb); o.start(t); o.stop(t + len + 0.05);
  }
  protected hiss(t: number, len: number, f: number, v: number, q = 1, type: BiquadFilterType = 'bandpass', out: AudioNode = this.fx, f1 = f) {
    const C = this.ctx!, s = C.createBufferSource(), fl = C.createBiquadFilter(), g = C.createGain(); s.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f1 !== f) fl.frequency.exponentialRampToValueAtTime(f1, t + len); fl.Q.value = q;
    this.env(g, t, v, 0.004, len); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
  }
  /** the frequency of scale step s (0 = the key note; steps past the scale's length go up an octave; negative go down) */
  hz(s: number, base = MUSIC.root) { const L = MUSIC.scale.length, o = Math.floor(s / L), i = ((s % L) + L) % L; return base * 2 ** (o + MUSIC.scale[i] / 12); }

  /** one drum hit of the pack's kit */
  protected drum(part: 'kick' | 'snare' | 'hat', t: number, v = 1, out: AudioNode = this.mus) {
    const k = MUSIC.drums;
    if (k === 'none') return;
    if (part === 'kick') {
      if (k === 'dhol') { this.tone('sine', 120, 42, t, 0.28, 0.5 * v, out); this.hiss(t, 0.05, 180, 0.2 * v, 1, 'lowpass', out); }
      else if (k === 'electro') this.tone('sine', 160, 38, t, 0.32, 0.55 * v, out);
      else if (k === 'chip') this.tone('square', 180, 45, t, 0.09, 0.22 * v, out);
      else if (k === 'soft') this.tone('sine', 95, 50, t, 0.22, 0.35 * v, out);
      else { this.tone('sine', 80, 40, t, 0.5, 0.6 * v, out); this.hiss(t, 0.2, 120, 0.25 * v, 1, 'lowpass', out); }
    } else if (part === 'snare') {
      if (k === 'dhol') { this.hiss(t, 0.09, 2400, 0.16 * v, 1.2, 'bandpass', out); this.tone('triangle', 380, 300, t, 0.06, 0.08 * v, out); }
      else if (k === 'electro') { this.hiss(t, 0.14, 1500, 0.18 * v, 0.8, 'highpass', out); this.tone('triangle', 220, 180, t, 0.08, 0.1 * v, out); }
      else if (k === 'chip') this.hiss(t, 0.08, 3500, 0.2 * v, 0.7, 'bandpass', out);
      else if (k === 'soft') this.hiss(t, 0.12, 1800, 0.1 * v, 1, 'lowpass', out);
      else { this.tone('triangle', 300, 200, t, 0.08, 0.12 * v, out); this.hiss(t, 0.05, 1200, 0.1 * v, 2, 'bandpass', out); }
    } else {
      const f = k === 'chip' ? 11000 : k === 'soft' ? 6000 : k === 'taiko' ? 5000 : k === 'electro' ? 9000 : 8000;
      this.hiss(t, k === 'electro' ? 0.025 : 0.02, f, (k === 'soft' ? 0.025 : 0.05) * v, k === 'taiko' ? 3 : 1, k === 'taiko' ? 'bandpass' : 'highpass', out);
    }
  }

  private startDrone(C: AudioContext, wave: OscillatorType) {
    const fl = C.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 600; fl.Q.value = 2; const dg = C.createGain(); dg.gain.value = MUSIC.feel === 'ambient' ? 0.16 : 0.07; fl.connect(dg); dg.connect(this.mus); dg.connect(this.verb);
    const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 320; lfo.connect(lg); lg.connect(fl.frequency); lfo.start();
    const r = MUSIC.root / 4;
    for (const [f, det] of [[r, 0], [r, 4], [r * 1.5, -3], [r * 2, 2]] as const) { const o = C.createOscillator(); o.type = wave; o.frequency.value = f; o.detune.value = det; const g = C.createGain(); g.gain.value = 0.25; o.connect(g); g.connect(fl); o.start(); this.drone.push(o); }
  }

  private schedule() {
    const C = this.ctx; if (!C) return;
    if (!this.music) { this.next = Math.max(this.next, C.currentTime + 0.1); return; }
    if (MUSIC.feel === 'ambient') return this.ambient(C);
    const st = 60 / MUSIC.bpm / 4, P = PATTERN[MUSIC.drums], m = this.mus;
    while (this.next < C.currentTime + 0.25) {
      const t = this.next, k = this.n++ % 64, b = k % 16, bar = Math.floor(k / 16);
      if (P.kick.includes(b)) this.drum('kick', t);
      if (P.snare.includes(b)) this.drum('snare', t);
      if (P.hat && this.heat > 0.25 && b % P.hat === P.hat - 1) this.drum('hat', t, 1 + this.heat);
      if (this.heat > 0.55 && (b === 3 || b === 14)) this.drum('kick', t, 0.5);
      const line = MUSIC.bassLine[(bar * 2 + (b >> 3)) % MUSIC.bassLine.length];
      if (b % 4 === 0 || b % 4 === 3) this.tone(MUSIC.bass, this.hz(line, MUSIC.root / 4), this.hz(line, MUSIC.root / 4), t, st * 1.6, 0.11, m);
      if (bar === 3 && b % 2 === 0) {
        const ph = MUSIC.phrases[Math.floor(this.n / 64) % MUSIC.phrases.length], s = ph[(b / 2) % ph.length];
        this.tone(MUSIC.lead, this.hz(s, MUSIC.root * 2), this.hz(s, MUSIC.root * 2), t, st * 1.8, MUSIC.lead === 'sine' || MUSIC.lead === 'triangle' ? 0.08 : 0.035, m, true);
      }
      this.next += st;
    }
  }
  /** a slow phrase with long gaps; a soft pulse under it if the pack has drums */
  private ambient(C: AudioContext) {
    const beat = 60 / MUSIC.bpm;
    while (this.next < C.currentTime + 0.5) {
      const t = this.next, k = this.n++, ph = MUSIC.phrases[Math.floor(k / 4) % MUSIC.phrases.length];
      if (k % 4 < ph.length) {
        const f = this.hz(ph[k % 4], MUSIC.root), o = C.createOscillator(), g = C.createGain(), vib = C.createOscillator(), vg = C.createGain();
        o.type = MUSIC.lead; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + 0.12);
        vib.frequency.value = 5; vg.gain.value = f * 0.008; vib.connect(vg); vg.connect(o.frequency);
        this.env(g, t, MUSIC.lead === 'sine' ? 0.13 : 0.05, 0.15, beat * 1.75); o.connect(g); g.connect(this.mus); g.connect(this.verb); o.start(t); vib.start(t); o.stop(t + beat * 1.9); vib.stop(t + beat * 1.9);
        this.hiss(t, 0.3, f * 2, 0.012, 2, 'bandpass', this.mus);
      }
      if (k % 4 === 0) this.drum('kick', t, 0.5);
      this.next += k % 4 === 3 ? beat * 5 : beat;
    }
  }
}
