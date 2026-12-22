/** All sound made live with Web Audio: a small looping tune and short effects. No sound files. */
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export class Sound {
  sfx = true; music = true;
  private c?: AudioContext; private out!: GainNode; private mus!: GainNode; private at = 0; private i = 0;
  /** Browsers only allow sound after a tap or key, so call this from input handlers. */
  start() {
    if (this.c) { if (this.c.state !== 'running') void this.c.resume(); return; }
    if (!window.AudioContext) return;
    const c = (this.c = new AudioContext()); this.out = c.createGain(); this.out.gain.value = 0.8; this.out.connect(c.destination);
    this.mus = c.createGain(); this.mus.gain.value = this.music ? 0.25 : 0; this.mus.connect(this.out);
    window.setInterval(() => this.band(), 60);
  }
  pause(p: boolean) { if (p) void this.c?.suspend(); else void this.c?.resume(); }
  setMusic(v: boolean) { this.music = v; if (this.c) this.mus.gain.setTargetAtTime(v ? 0.25 : 0, this.c.currentTime, 0.1); }
  private band() {
    const c = this.c; if (!c || c.state !== 'running') return; const q = 60 / 104 / 2, prog = [0, 5, 7, 3], sc = [0, 2, 4, 7, 9];
    if (this.at < c.currentTime) this.at = c.currentTime + 0.05;
    while (this.at < c.currentTime + 0.25) { const i = this.i, t = this.at, ch = prog[Math.floor(i / 8) % 4]; if (i % 4 === 0) this.note(hz(45 + ch), t, q * 3, 0.18, 'triangle'); if ((i * 7) % 5 < 2) this.note(hz(69 + sc[(i * 3) % 5] + ch), t, q * 1.4, 0.05, 'sine'); this.i++; this.at += q; }
  }
  private note(f: number, t: number, l: number, g: number, ty: OscillatorType, to: AudioNode = this.mus) { const c = this.c!, o = c.createOscillator(), v = c.createGain(); o.type = ty; o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0008, t + l); o.connect(v).connect(to); o.start(t); o.stop(t + l + 0.02); }
  fx(k: string) {
    const c = this.c; if (!c || !this.sfx) return; const t = c.currentTime, N = (f: number, l: number, g: number, d = 0, ty: OscillatorType = 'triangle') => this.note(f, t + d, l, g, ty, this.out);
    if (k === 'catch') { N(880, 0.12, 0.12); N(1320, 0.12, 0.08, 0.05); }
    if (k === 'hit') N(160, 0.35, 0.25, 0, 'sawtooth');
    if (k === 'win') [523, 659, 784, 1046].forEach((f, i) => N(f, 0.3, 0.12, i * 0.1));
    if (k === 'lose') [392, 330, 262].forEach((f, i) => N(f, 0.3, 0.12, i * 0.18));
    if (k === 'task') N(660, 0.18, 0.12);
    if (k === 'click') N(500, 0.06, 0.08);
  }
}
