/**
 * A small generative composer for Web Audio (no files): chords that change each bar, a bass, soft drums, a drone,
 * and a melody that states a short phrase, repeats it and varies it, so it sounds written rather than random.
 * Each game describes its music as a Theme; `intensity` (0..1, e.g. speed) thickens the drums and melody, and
 * `layers` (0..n) can add instruments one by one (Kora adds one per bird found). Self-contained: copy per game.
 */
export type Wave = OscillatorType;
export type Voice = 'pluck' | 'flute' | 'epiano' | 'bell' | 'marimba' | 'musicbox' | 'oud';
export interface Theme {
  bpm: number; root: number; scale: number[]; beats: number;
  /** One chord per bar, as scale degrees (0-based); the progression loops. */
  chords: number[][];
  lead: { voice: Voice; octave: number; gain: number; density: number; swing?: number };
  counter?: { voice: Voice; octave: number; gain: number; density: number };
  pad?: { wave: Wave; gain: number; cutoff: number };
  bass?: { wave: Wave; gain: number; pattern: string };
  drone?: { notes: number[]; gain: number };
  /** Drum steps per bar (sixteenths, length beats*4): k kick, s snare, h hat, t tabla high, g tabla low, x shaker. Several lines may play together. */
  drums?: { lines: string[]; gain: number; fromIntensity?: number };
  reverb: number;
}
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
function rng(seed: number) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Score {
  intensity = 0.5; layers = 99; private c: AudioContext; private out: GainNode; private wet: GainNode; private noise: AudioBuffer; private th: Theme; private r: () => number;
  private step = 0; private at = 0; private timer = 0; private motif: (number | null)[] = []; private motif2: (number | null)[] = []; private bar = 0; private pads: { o: OscillatorNode[]; g: GainNode } | null = null;
  constructor(c: AudioContext, dest: AudioNode, theme: Theme, seed = 7) {
    this.c = c; this.th = theme; this.r = rng(seed);
    this.out = c.createGain(); this.out.gain.value = 1; this.out.connect(dest);
    const conv = c.createConvolver(), len = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    conv.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = theme.reverb; conv.connect(this.wet); this.wet.connect(dest);
    this.out.connect(conv);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    if (theme.drone) for (const n of theme.drone.notes) { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), l = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(theme.root - 12 + n); f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = theme.drone.gain; l.frequency.value = 0.12 + this.r() * 0.1; lg.gain.value = theme.drone.gain * 0.5; l.connect(lg); lg.connect(g.gain); o.connect(f); f.connect(g); g.connect(this.out); o.start(); l.start(); }
  }
  start() { if (this.timer) return; this.at = this.c.currentTime + 0.1; this.timer = window.setInterval(() => this.tick(), 50); }
  stop() { clearInterval(this.timer); this.timer = 0; }
  setVolume(v: number) { this.out.gain.setTargetAtTime(v, this.c.currentTime, 0.3); this.wet.gain.setTargetAtTime(this.th.reverb * v, this.c.currentTime, 0.3); }
  private note(deg: number, oct: number) { const s = this.th.scale, n = s.length, o = Math.floor(deg / n), k = ((deg % n) + n) % n; return this.th.root + s[k] + 12 * (o + oct); }
  /** A fresh phrase of 8 eighth-note slots over the current chord: chord tones on strong slots, steps between. */
  private phrase(chord: number[], density: number) {
    const p: (number | null)[] = []; let cur = chord[0] + 7;
    for (let i = 0; i < 8; i++) {
      const strong = i % 4 === 0, play = strong ? this.r() < 0.85 : this.r() < density;
      if (!play) { p.push(null); continue; }
      if (strong) { const ct = chord[Math.floor(this.r() * chord.length)] + 7; cur = Math.abs(ct - cur) > 4 ? ct : ct; } else cur += this.r() < 0.5 ? -1 : 1;
      cur = Math.max(3, Math.min(13, cur)); p.push(cur);
    }
    return p;
  }
  private tick() {
    const c = this.c; if (c.state !== 'running') { this.at = c.currentTime + 0.1; return; }
    const th = this.th, sixteenth = 60 / th.bpm / 4, perBar = th.beats * 4;
    while (this.at < c.currentTime + 0.25) {
      const s = this.step % perBar, t = this.at + (s % 2 === 1 && th.lead.swing ? th.lead.swing * sixteenth : 0), chord = th.chords[this.bar % th.chords.length], I = this.intensity;
      if (s === 0) {
        // new bar: chord change on the pad; phrase plan: A A B A' over 4 bars
        if (th.pad && this.layers >= 1) this.padChord(chord, this.at, sixteenth * perBar);
        const pos = this.bar % 4; if (pos === 0 || !this.motif.length) this.motif = this.phrase(chord, th.lead.density); if (pos === 2) this.motif2 = this.phrase(chord, th.lead.density * 1.2);
        if (pos === 3) this.motif = this.motif.map((n, i) => (n !== null && i > 4 && this.r() < 0.5 ? n + (this.r() < 0.5 ? 1 : -1) : n));
      }
      // melody on eighths
      if (s % 2 === 0) {
        const slot = (s / 2) % 8, src = this.bar % 4 === 2 ? this.motif2 : this.motif, n = src[slot];
        if (n !== null && n !== undefined && (slot % 4 === 0 || this.r() < 0.55 + I * 0.45)) this.play(th.lead.voice, hz(this.note(n, th.lead.octave)), t, th.lead.gain * (slot % 4 === 0 ? 1 : 0.75));
        if (th.counter && this.layers >= 3 && slot % 2 === 1 && this.r() < th.counter.density) this.play(th.counter.voice, hz(this.note(chord[Math.floor(this.r() * chord.length)] + 7, th.counter.octave)), t, th.counter.gain);
      }
      // bass
      if (th.bass && this.layers >= 2 && th.bass.pattern[s] && th.bass.pattern[s] !== '.') { const deg = th.bass.pattern[s] === '5' ? chord[0] + 4 : chord[0]; this.bassNote(hz(this.note(deg, -2)), t, sixteenth * 3); }
      // drums, thicker with intensity
      if (th.drums && this.layers >= 4 && I >= (th.drums.fromIntensity ?? 0)) for (const line of th.drums.lines) { const ch = line[s]; if (ch && ch !== '.') this.drum(ch, t, th.drums.gain * (0.6 + 0.4 * I)); }
      this.step++; this.at += sixteenth; if (this.step % perBar === 0) this.bar++;
    }
  }
  private env(g: GainNode, t: number, peak: number, a: number, d: number) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  /** One note on a named instrument. */
  play(v: Voice, f: number, t: number, gain: number) {
    const c = this.c, g = c.createGain(); g.connect(this.out);
    const osc = (type: Wave, fr: number, dest: AudioNode) => { const o = c.createOscillator(); o.type = type; o.frequency.value = fr; o.connect(dest); o.start(t); return o; };
    if (v === 'pluck' || v === 'oud') {
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * (v === 'oud' ? 5 : 8), t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + 0.6); lp.connect(g);
      const a = osc('sawtooth', f, lp), b = osc('triangle', f * 1.003, lp); this.env(g, t, gain, 0.004, v === 'oud' ? 0.9 : 1.3); if (v === 'oud') a.frequency.setValueAtTime(f * 0.97, t), a.frequency.exponentialRampToValueAtTime(f, t + 0.06); a.stop(t + 1.5); b.stop(t + 1.5);
    } else if (v === 'flute') {
      const o = osc('sine', f, g), vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5; vg.gain.value = f * 0.008; vib.connect(vg); vg.connect(o.frequency); vib.start(t + 0.15);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.08); g.gain.setValueAtTime(gain, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.stop(t + 1); vib.stop(t + 1);
      const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); n.buffer = this.noise; nf.type = 'bandpass'; nf.frequency.value = f * 2; nf.Q.value = 2; n.connect(nf); nf.connect(ng); ng.connect(this.out); this.env(ng, t, gain * 0.15, 0.04, 0.2); n.start(t); n.stop(t + 0.3);
    } else if (v === 'epiano') {
      const mod = c.createOscillator(), mg = c.createGain(); mod.frequency.value = f * 2; mg.gain.setValueAtTime(f * 1.5, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.8); mod.connect(mg);
      const o = osc('sine', f, g); mg.connect(o.frequency); mod.start(t); this.env(g, t, gain, 0.005, 1.6); o.stop(t + 1.8); mod.stop(t + 1.8);
    } else if (v === 'bell' || v === 'musicbox') {
      const ratios = v === 'bell' ? [1, 2.76, 5.4] : [1, 3.01, 6.2]; ratios.forEach((k, i) => { const gg = c.createGain(); gg.connect(g); this.env(gg, t, 1 / (i + 1.4), 0.002, (v === 'bell' ? 3 : 1.2) / (i + 1)); const o = osc('sine', f * k, gg); o.stop(t + 3.2); });
      g.gain.value = gain;
    } else if (v === 'marimba') {
      const o = osc('sine', f, g), o2 = osc('sine', f * 4, g); this.env(g, t, gain, 0.003, 0.45); o.stop(t + 0.6); o2.stop(t + 0.1);
    }
  }
  private padChord(chord: number[], t: number, len: number) {
    const c = this.c, th = this.th.pad!, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = th.cutoff; f.connect(g); g.connect(this.out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(th.gain, t + len * 0.3); g.gain.setValueAtTime(th.gain, t + len * 0.8); g.gain.linearRampToValueAtTime(0, t + len * 1.05);
    for (const d of chord) for (const det of [-6, 6]) { const o = c.createOscillator(); o.type = th.wave; o.frequency.value = hz(this.note(d, -1)); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + len * 1.1); }
  }
  private bassNote(f: number, t: number, len: number) { const c = this.c, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; lp.connect(g); g.connect(this.out); const o = c.createOscillator(); o.type = this.th.bass!.wave; o.frequency.value = f; o.connect(lp); this.env(g, t, this.th.bass!.gain, 0.01, len); o.start(t); o.stop(t + len + 0.1); }
  private drum(ch: string, t: number, gain: number) {
    const c = this.c, g = c.createGain(); g.connect(this.out);
    const noise = (type: BiquadFilterType, fr: number, q: number, len: number, peak: number) => { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = this.noise; f.type = type; f.frequency.value = fr; f.Q.value = q; s.connect(f); f.connect(g); this.env(g, t, peak, 0.002, len); s.start(t, this.r() * 0.5); s.stop(t + len + 0.05); };
    const tone = (f0: number, f1: number, len: number, peak: number) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); o.connect(g); this.env(g, t, peak, 0.002, len); o.start(t); o.stop(t + len + 0.05); };
    if (ch === 'k') tone(130, 45, 0.32, gain * 1.2);
    if (ch === 's') noise('bandpass', 1800, 0.8, 0.18, gain * 0.7);
    if (ch === 'h') noise('highpass', 7000, 0.5, 0.05, gain * 0.35);
    if (ch === 'x') noise('highpass', 5000, 1.5, 0.09, gain * 0.3);
    if (ch === 't') tone(620, 480, 0.12, gain * 0.6);
    if (ch === 'g') tone(150, 90, 0.35, gain * 0.9);
  }
}
