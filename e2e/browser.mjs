import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

export const SHOTS = process.env.SHOTS;
export const PHONE = { viewport: { width: 375, height: 700 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

export const launch = () => chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

/** Serves the built app the way Cloudflare does: unknown paths get the app, /index.html redirects to /. */
/** `swap(path, dest)` may name another file to answer with, as happens for a moment after a release. */
export async function serveBuild(swap = () => undefined) {
  const root = join(import.meta.dirname, '../apps/web/dist');
  const server = createServer(async (req, res) => {
    const asked = normalize(new URL(req.url, 'http://x').pathname);
    const path = swap(asked, req.headers['sec-fetch-dest']) ?? asked;
    if (path === '/index.html') return res.writeHead(307, { location: '/' }).end();
    const file = await readFile(join(root, path)).catch(() => null);
    res.writeHead(200, { 'content-type': file ? TYPES[extname(path)] ?? 'application/octet-stream' : 'text/html' });
    res.end(file ?? (await readFile(join(root, 'index.html'))));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://localhost:${server.address().port}`, stop: () => { server.closeAllConnections(); server.close(); } };
}

const freePort = () => new Promise((ok) => {
  const probe = createServer();
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => ok(port));
  });
});

/** Runs the Worker locally on ports nobody is using, with its own empty database. */
export async function serveWorker(...vars) {
  const port = await freePort();
  const inspector = await freePort();
  const data = mkdtempSync(join(tmpdir(), 'capicua-'));
  const url = `http://localhost:${port}`;
  const server = await serve('npx', ['wrangler', 'dev', '-c', 'apps/server/wrangler.jsonc', '--port', `${port}`, '--inspector-port', `${inspector}`,
    '--persist-to', data, ...vars.flatMap((v) => ['--var', v])], url);
  const stop = () => {
    server.stop();
    rmSync(data, { recursive: true, force: true });
  };
  return { ...server, stop, url };
}

/** Starts a server and waits until it answers. */
export async function serve(command, args, url) {
  const child = spawn(command, args, { stdio: 'pipe', detached: true });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  let gone = false;
  child.on('exit', () => (gone = true));
  const stop = () => gone || process.kill(-child.pid);
  for (let i = 0; i < 150 && !gone; i++) {
    try {
      if ((await fetch(url)).ok && !gone) return { stop, log: () => log };
    } catch {
      // Not up yet.
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  stop();
  throw new Error(`server did not start:\n${log}`);
}

/** Collects every error the page reports. */
export function watch(page, errors, who) {
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${who}: ${m.text()}`);
  });
}

/**
 * Starts tapping inside the page: whatever is legal, as soon as it is legal, until the match is over.
 * `window.taps` counts taps; `window.wide` turns true if the page ever overflows sideways.
 */
export const autoplay = (page, every = 4) =>
  page.evaluate((every) => {
    window.taps = 0;
    const tap = (el) => {
      window.taps++;
      el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    };
    const timer = setInterval(() => {
      window.wide ||= document.documentElement.scrollWidth > innerWidth;
      if (document.querySelectorAll('.summary .actions button').length === 2) return clearInterval(timer);
      // A picked tile is waiting for its ends to appear; tapping it again would put it back.
      if (document.querySelector('.picked') && !document.querySelector('.ghost')) return;
      const el = document.querySelector('.summary .main') ?? document.querySelector('.ghost') ?? document.querySelector('.hand-tile.can');
      if (el) tap(el);
    }, every);
  }, every);

export const matchOver = (page, timeout) =>
  page.waitForFunction(() => document.querySelectorAll('.summary .actions button').length === 2, null, { timeout, polling: 50 });
