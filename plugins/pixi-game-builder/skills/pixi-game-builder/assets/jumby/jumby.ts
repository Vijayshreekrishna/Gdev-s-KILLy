/**
 * One small bridge from any of our games to jumby.games, built on Jumby's official SDK (v1).
 *
 * The Jumby build of a game (vite --mode jumby, see vite-jumby.ts) puts three scripts in index.html: the hosted SDK
 * (window.JumbySDK), jumby-game-id.js (window.JumbyGameId) and jumby-link.js (window.JumbyLink, the start-up and
 * lifecycle calls). Everywhere else (our own site, the dev server, tests) they don't exist, so every call here does
 * nothing and the game keeps its own saves.
 *
 * Use:
 *   await jumby.connect({ pause, resume, mute })  // once at boot; true when running inside the Jumby player
 *   jumby.sync('my-game', S)                       // after connect: cloud save <-> the game's store() data
 *   jumby.ready()                                   // title screen drawn and accepting input
 *   jumby.start()                                   // every time play begins (first play, replay, next level)
 *   jumby.pause() / jumby.resume()                  // the game's own pause menu
 *   jumby.over()                                    // a run / level / match ends
 *   jumby.submitScore('stars', n); await jumby.top('stars', 5)
 *
 * The SDK's lifecycle is strict (loading -> ready -> running <-> paused -> over -> running) and throws on any other
 * order; this bridge tracks the phase itself and only makes legal calls, so a game can call start() / over() freely.
 * The shell's own pause / resume / mute arrive as "game.pause", "game.resume" and "game.audioMute" events; a live preview as "game.preview".
 */
type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
type Handlers = { pause?: () => void; resume?: () => void; mute?: (muted: boolean) => void; preview?: (on: boolean) => void };
type Entry = { rank: number; score: number; player: { playerId: string; displayName: string } };
type Sdk = {
  mode?: 'shell' | 'standalone';
  save: { get<T>(key: string): Promise<T | undefined>; set(key: string, value: Json): Promise<void> };
  leaderboards: { submitScore(id: string, score: number, periodKey?: string): Promise<boolean>; getTopScores(id: string, o?: { periodKey?: string; limit?: number }): Promise<Entry[]>; getPlayerRank(id: string, periodKey?: string): Promise<Entry | null> };
  analytics: { track(name: string, props?: { [k: string]: Json }): Promise<void> };
};
type Link = {
  connect(o: { gameId: string; shellOrigin: string; timeoutMs: number; pause: () => void; resume: () => void; mute: (e: { muted?: boolean }) => void; preview: (e: { preview?: boolean }) => void }): Promise<unknown>;
  loadingStart(): void; loadingProgress(p: number): void; loadingFinished(): void;
  ready(): void; start(): void; pause(): void; resume(): void; over(): void; restart(): void;
};
type Phase = 'off' | 'loading' | 'ready' | 'running' | 'paused' | 'over';
const W = window as unknown as { JumbySDK?: Sdk; JumbyGameId?: string; JumbyLink?: Link };

/** the shell's origin: the local playtest stage (same host as the game) or jumby.games */
function shellOrigin() {
  try { if (document.referrer) { const r = new URL(document.referrer); if (r.protocol === location.protocol && r.hostname === location.hostname) return r.origin; } } catch { /* no referrer */ }
  return 'https://jumby.games';
}

class Bridge {
  /** true when connected to the Jumby player (cloud saves, leaderboards and shell events work) */
  live = false; phase: Phase = 'off'; muted = false; previewing = false;
  private sdk: Sdk | null = null; private link: Link | null = null; private loadingOn = false; private echo = false;

  async connect(on: Handlers = {}, timeoutMs = 6000): Promise<boolean> {
    const sdk = W.JumbySDK, gameId = W.JumbyGameId, link = W.JumbyLink;
    if (!sdk || !gameId || !link || window.parent === window) return false;
    try {
      await link.connect({
        gameId, shellOrigin: shellOrigin(), timeoutMs,
        // the SDK also hands our own pause / resume reports to these listeners: skip those echoes
        pause: () => { if (!this.echo) on.pause?.(); }, resume: () => { if (!this.echo) on.resume?.(); },
        mute: (e) => { this.muted = !!e.muted; on.mute?.(this.muted); },
        // a live preview on the game's page: play the attract demo, silent, no menus (see the SDK's "game.preview")
        preview: (e) => { this.previewing = !!e.preview; on.preview?.(this.previewing); },
      });
    } catch (e) { console.warn('[jumby] not connected', e); return false; }
    this.sdk = sdk; this.link = link; this.live = sdk.mode === 'shell'; this.phase = 'loading';
    return this.live;
  }
  private call(fn: (l: Link) => void) { if (this.link) { this.echo = true; try { fn(this.link); } catch (e) { console.warn('[jumby]', e); } finally { this.echo = false; } } }
  /** loading progress 0..1 (optional; only before ready) */
  loading(p: number) {
    if (this.phase !== 'loading') return;
    if (!this.loadingOn) { this.loadingOn = true; this.call((s) => s.loadingStart()); }
    this.call((s) => s.loadingProgress(Math.max(0, Math.min(1, p))));
  }
  ready() {
    if (this.phase !== 'loading') return;
    if (this.loadingOn) { this.loadingOn = false; this.call((s) => s.loadingFinished()); }
    this.call((s) => s.ready()); this.phase = 'ready';
  }
  start() {
    if (this.phase === 'ready') { this.call((s) => s.start()); this.phase = 'running'; }
    else if (this.phase === 'over') { this.call((s) => s.restart()); this.phase = 'running'; }
    else if (this.phase === 'paused') this.resume();
  }
  pause() { if (this.phase === 'running') { this.phase = 'paused'; this.call((s) => s.pause()); } }
  resume() { if (this.phase === 'paused') { this.phase = 'running'; this.call((s) => s.resume()); } }
  over() { if (this.phase === 'running' || this.phase === 'paused') { this.call((s) => s.over()); this.phase = 'over'; } }

  /** the cloud save for a key, or undefined (not in Jumby, nothing saved, or it failed) */
  async load<T extends Json>(key: string): Promise<T | undefined> { if (!this.live) return undefined; try { return await this.sdk!.save.get<T>(key); } catch { return undefined; } }
  private timers = new Map<string, number>(); private last = new Map<string, string>();
  /** save to the cloud, at most every 2 s per key (the latest value always goes) */
  save(key: string, value: Json) {
    if (!this.live) return; const s = JSON.stringify(value); if (s === this.last.get(key)) return;
    clearTimeout(this.timers.get(key)); this.timers.set(key, window.setTimeout(() => { this.last.set(key, s); this.sdk!.save.set(key, JSON.parse(s)).catch(() => this.last.delete(key)); }, 2000));
  }
  /**
   * Tie a store() from kit.ts to the cloud: the cloud copy (if any) replaces the local data, and every later save()
   * also goes to the cloud. Local storage keeps working where the browser allows it.
   */
  async sync<T extends object>(key: string, S: { data: T; save: () => void }) {
    if (!this.live) return; const cloud = await this.load<Json>(key);
    if (cloud && typeof cloud === 'object' && !Array.isArray(cloud)) Object.assign(S.data, cloud);
    const local = S.save; S.save = () => { local(); this.save(key, JSON.parse(JSON.stringify(S.data)) as Json); };
  }
  /**
   * send a score; the board keeps each player's best. periodKey: leave out for all time, 'daily' (UTC day) or 'weekly';
   * dated keys such as 'daily:2026-12-21' are for reading only. False when it was not taken (a guest must sign in).
   */
  async submitScore(id: string, score: number, periodKey?: string): Promise<boolean> { if (!this.live || !Number.isFinite(score)) return false; try { return (await this.sdk!.leaderboards.submitScore(id, score, periodKey)) !== false; } catch (e) { console.warn('[jumby] score not posted', e); return false; } }
  /** this player's own place on a board, or null (guest, no score yet, outside Jumby) */
  async rank(id: string, periodKey?: string): Promise<Entry | null> { if (!this.live) return null; try { return await this.sdk!.leaderboards.getPlayerRank(id, periodKey); } catch { return null; } }
  /** the top of a board, or null outside Jumby or when it fails */
  async top(id: string, limit = 5, periodKey?: string): Promise<Entry[] | null> { if (!this.live) return null; try { return await this.sdk!.leaderboards.getTopScores(id, { limit, periodKey }); } catch { return null; } }
  track(name: string, props?: { [k: string]: Json }) { if (this.live) this.sdk!.analytics.track(name, props).catch(() => {}); }
}
export const jumby = new Bridge();
