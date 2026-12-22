import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/**
 * The Jumby build: adds three scripts to index.html and writes the last two into the output:
 *   - Jumby's hosted SDK (window.JumbySDK)
 *   - jumby-game-id.js (window.JumbyGameId), from gameId in jumby.config.json. `jumby publish` rewrites it; before a
 *     game has an id, the slug stands in
 *   - jumby-link.js (window.JumbyLink), the start-up and lifecycle calls to the SDK. It stays unminified because Jumby's
 *     server-side check looks for jumby.initialize( and jumby.ready( by name, and minifying renames them
 * Use in vite.config.ts:  plugins: mode === 'jumby' ? [jumbyBuild()] : []   with  build.outDir 'dist-jumby'.
 */
export const SDK_URL = 'https://runtime.jumby.app/sdk/v1/jumby-sdk.global.js';
const LINK = `// Start-up and lifecycle calls to the Jumby SDK. The game (src/jumby.ts) decides when to make them.
(() => {
  const jumby = window.JumbySDK;
  if (!jumby) return;
  window.JumbyLink = {
    connect({ gameId, shellOrigin, timeoutMs, pause, resume, mute, preview }) {
      // listen before initialize so the starting mute state arrives too
      jumby.on('game.pause', pause);
      jumby.on('game.resume', resume);
      jumby.on('game.audioMute', mute);
      // live previews (proposed SDK event; older SDKs never send it)
      jumby.on('game.preview', preview);
      return jumby.initialize({ gameId, shellOrigin, timeoutMs });
    },
    loadingStart() { jumby.loadingStart(); },
    loadingProgress(p) { jumby.loadingProgress(p); },
    loadingFinished() { jumby.loadingFinished(); },
    ready() { jumby.ready(); },
    start() { jumby.start(); },
    pause() { jumby.pause(); },
    resume() { jumby.resume(); },
    over() { jumby.over(); },
    restart() { jumby.restart(); },
  };
})();
`;
export function jumbyBuild(configFile = 'jumby.config.json'): Plugin {
  const cfg = JSON.parse(readFileSync(configFile, 'utf8')) as { gameId?: string; slug: string };
  const files: Record<string, string> = { 'jumby-game-id.js': `window.JumbyGameId = ${JSON.stringify(cfg.gameId ?? cfg.slug)};\n`, 'jumby-link.js': LINK };
  return {
    name: 'jumby-build',
    transformIndexHtml: () => [
      { tag: 'script', attrs: { src: SDK_URL }, injectTo: 'head-prepend' },
      { tag: 'script', attrs: { src: './jumby-game-id.js' }, injectTo: 'head' },
      { tag: 'script', attrs: { src: './jumby-link.js' }, injectTo: 'head' },
    ],
    generateBundle() { for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source }); },
    // the dev server hands out the same two files
    configureServer(server) { server.middlewares.use((req, res, next) => { const f = files[(req.url ?? '').split('?')[0].slice(1)]; if (!f) { next(); return; } res.setHeader('content-type', 'text/javascript'); res.end(f); }); },
  };
}
