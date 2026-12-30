import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Writes the service worker, with the list of files it must keep for offline play. */
function serviceWorker(): Plugin {
  let out = 'dist';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(c) {
      out = join(c.root, c.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && !['sw.js', '_headers'].includes(f.name) && !f.name.endsWith('.woff'))
        // Full-size paintings are kept once someone picks them; the small ones and the stickers always.
        .filter((f) => !f.name.endsWith('.webp') || f.name.includes('-small') || f.name.startsWith('sticker-'))
        .map((f) => join(f.parentPath, f.name).slice(out.length))
        .sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
      const source = readFileSync(join(import.meta.dirname, 'src/sw.js'), 'utf8');
      const version = `capicua-${hash.digest('hex').slice(0, 12)}`;
      // Hosts redirect /index.html to /, and a redirected copy cannot answer a page load.
      writeFileSync(join(out, 'sw.js'), source.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files.map((f) => (f === '/index.html' ? '/' : f)))));
    },
  };
}

export default defineConfig({
  plugins: [serviceWorker()],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  server: { proxy: { '/ws': { target: 'http://localhost:8799', ws: true } } },
});
