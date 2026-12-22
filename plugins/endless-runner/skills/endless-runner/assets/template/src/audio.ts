/**
 * All sound made live with Web Audio, no files: steady rain, the stream's gurgle (faster water sounds brighter),
 * thunder rolls, a tanpura-like drone with soft plucked notes in a monsoon raga (Sa Re Ma Pa ni), and effects.
 */
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export class Sound {
  sfx = true; music = true; speed = 0; rain = 1;
  private c?: AudioContext; private out!: GainNode; private mus!: GainNode; private rainG!: GainNode; private streamG!: GainNode; private streamF!: BiquadFilterNode; private at = 0; private i = 0; private noise!: AudioBuffer;
  /** Browsers only allow sound after a tap or key, so call this from input handlers. */
  start() {
    if (this.c) { if (this.c.state !== 'running') void this.c.resume(); return; }
    if (!window.AudioContext) return;
    const c = (this.c = new AudioContext()); this.out = c.createGain(); this.out.gain.value = 0.8; this.out.connect(c.destination);
    this.mus = c.createGain(); this.mus.gain.value = this.music ? 0.2 : 0; this.mus.connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = this.noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.5 + b * 2.5; }
    const loop = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.out); s.start(0, Math.random() * 2); return [g, fl] as const; };
    [this.rainG] = loop('highpass', 1800, 0.5); [this.streamG, this.streamF] = loop('bandpass', 500, 1.4);
    // drone: Sa, Pa and the octave, slowly breathing like a tanpura
    for (const [f, g] of [[hz(50), 0.05], [hz(57), 0.035], [hz(62), 0.03], [hz(50.06), 0.04]] as const) { const o = c.createOscillator(), v = c.createGain(), lp = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 700; v.gain.value = g; lfo.frequency.value = 0.15 + Math.random() * 0.1; lg.gain.value = g * 0.5; lfo.connect(lg).connect(v.gain); o.connect(lp).connect(v).connect(this.mus); o.start(); lfo.start(); }
    window.setInterval(() => this.band(), 80);
  }
  pause(p: boolean) { if (p) void this.c?.suspend(); else void this.c?.resume(); }
  setMusic(v: boolean) { this.music = v; if (this.c) this.mus.gain.setTargetAtTime(v ? 0.2 : 0, this.c.currentTime, 0.1); }
  /** Call every frame: boat speed (0 on menus), rain amount 0..1. */
  ride(speed: number, rain: number) {
    if (!this.c) return; const t = this.c.currentTime, k = Math.min(1, speed / 3);
    this.rainG.gain.setTargetAtTime(this.sfx ? 0.05 + 0.12 * rain : 0, t, 0.4); this.streamG.gain.setTargetAtTime(this.sfx ? 0.05 + 0.12 * k : 0, t, 0.3);
    this.streamF.frequency.setTargetAtTime(380 + 500 * k + Math.sin(t * 3.1) * 90 + Math.sin(t * 7.3) * 50, t, 0.08); this.speed = speed; this.rain = rain;
  }
  private band() {
    const c = this.c; if (!c || c.state !== 'running') return; const q = 0.42, sc = [0, 2, 5, 7, 10, 12, 14, 17];
    if (this.at < c.currentTime) this.at = c.currentTime + 0.05;
    while (this.at < c.currentTime + 0.3) {
      const i = this.i, t = this.at;
      if ((i * 7) % 11 < 4) { const n = sc[(i * 3 + Math.floor(i / 12)) % sc.length]; this.pluck(hz(62 + n), t, 0.05); if (i % 6 === 0) this.pluck(hz(50 + n), t, 0.03); }
      this.i++; this.at += q;
    }
  }
  /** A plucked string: a bright attack that dies away. */
  private pluck(f: number, t: number, g: number) { const c = this.c!, o = c.createOscillator(), o2 = c.createOscillator(), v = c.createGain(), lp = c.createBiquadFilter(); o.type = 'triangle'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.002; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.8); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.005); v.gain.exponentialRampToValueAtTime(0.0005, t + 1.6); o.connect(lp); o2.connect(lp); lp.connect(v).connect(this.mus); o.start(t); o2.start(t); o.stop(t + 1.7); o2.stop(t + 1.7); }
  private note(f: number, t: number, l: number, g: number, ty: OscillatorType, glide = 0) { const c = this.c!, o = c.createOscillator(), v = c.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * glide), t + l); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0008, t + l); o.connect(v).connect(this.out); o.start(t); o.stop(t + l + 0.02); }
  private hiss(t: number, from: number, to: number, l: number, g: number, type: BiquadFilterType = 'bandpass') { const c = this.c!, s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = 1.2; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + l); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0005, t + l); s.connect(f).connect(v).connect(this.out); s.start(t, Math.random() * 2); s.stop(t + l + 0.02); }
  thunder() { const c = this.c; if (!c || !this.sfx) return; const t = c.currentTime + 0.4 + Math.random() * 1.2; this.hiss(t, 300, 60, 2.8, 0.5, 'lowpass'); this.hiss(t + 0.15, 180, 40, 3.5, 0.35, 'lowpass'); }
  fx(k: string) {
    const c = this.c; if (!c || !this.sfx) return; const t = c.currentTime, N = (f: number, l: number, g: number, d = 0, ty: OscillatorType = 'sine', glide = 0) => this.note(f, t + d, l, g, ty, glide);
    if (k === 'hop') this.hiss(t, 600, 2200, 0.35, 0.12);
    if (k === 'land') this.hiss(t, 1600, 400, 0.25, 0.12);
    if (k === 'petal') { N(1318, 0.5, 0.05); N(1976, 0.6, 0.03, 0.04); }
    if (k === 'fold') [784, 988, 1175, 1568].forEach((f, i) => N(f, 0.6, 0.05, i * 0.07));
    if (k === 'hit') { N(150, 0.25, 0.25, 0, 'triangle', 0.6); this.hiss(t, 2400, 500, 0.4, 0.22); }
    if (k === 'twig') { N(420, 0.08, 0.15, 0, 'square', 0.5); this.hiss(t, 3000, 800, 0.2, 0.15); }
    if (k === 'scrape') this.hiss(t, 900, 500, 0.25, 0.08);
    if (k === 'swirl') this.hiss(t, 300, 1200, 0.9, 0.1);
    if (k === 'drop') this.hiss(t, 2600, 300, 0.7, 0.28);
    if (k === 'crash' || k === 'stuck') { this.hiss(t, 2000, 200, 0.9, 0.3); N(110, 0.5, 0.2, 0, 'triangle', 0.5); }
    if (k === 'gate') [988, 1318, 1568, 1976].forEach((f, i) => N(f, 0.9, 0.05, i * 0.08));
    if (k === 'near') N(1568, 0.8, 0.025, 0, 'sine', 0.99);
    if (k === 'stretch') { N(98, 2.4, 0.16); N(147, 2, 0.07, 0.03, 'triangle'); }
    if (k === 'sink') { [523, 440, 349, 262].forEach((f, i) => N(f, 0.5, 0.08, i * 0.22, 'triangle')); this.hiss(t, 500, 120, 1.6, 0.2); }
    if (k === 'click') N(700, 0.06, 0.06, 0, 'triangle');
  }
}
