/**
 * Plays many online matches and reports what each one costs.
 *   node e2e/load.mjs [matches=50] [url]
 * Without a url it starts a local server and also reports rows written. With one, read the
 * Durable Objects metrics in the Cloudflare dashboard before and after. A real server allows six
 * new tables a minute from one address and refuses players who are faster than people.
 */
import { config, table } from './client.mjs';
import { serveWorker } from './browser.mjs';

const matches = Number(process.argv[2] ?? 50);
const remote = process.argv[3];
const server = remote ? null : await serveWorker('STATS:1');
const BASE = remote ?? server.url;
const games = ['dominicano', 'boricua200', 'cubano', 'allFives', 'haitian'];
let sent = 0, received = 0, bytes = 0, rows = 0, hands = 0, biggest = 0, connects = 0;
const one = async (i) => {
  const all = await table(BASE, config(games[i % games.length]), 4);
  connects += all.length;
  for (const c of all) {
    const send = c.send.bind(c);
    c.send = (m) => { sent++; send(m); };
  }
  sent += all.length;
  all[0].send({ t: 'start' });
  await all[0].until((c) => c.view);
  all.forEach((c) => c.autoplay(undefined, remote ? 250 : 0));
  await Promise.all(all.map((c) => c.until((x) => x.view?.phase === 'matchOver', 'the end', 100_000)));
  if (server) {
    const s = await fetch(`${BASE}/ws/${all[0].code}`).then((r) => r.json());
    rows += s.rows;
    biggest = Math.max(biggest, s.size);
  }
  hands += all[0].view.handNumber;
  for (const c of all) {
    received += c.frames.length;
    bytes += c.frames.reduce((n, f) => n + f.raw.length, 0);
    c.ws.close();
  }
};
process.on('uncaughtException', (e) => {
  console.error(e.message);
  console.error(server?.log().split('\n').slice(-25).join('\n'));
  server?.stop();
  process.exit(1);
});
const start = Date.now();
const queue = Array.from({ length: matches }, (_, i) => i);
await Promise.all(Array.from({ length: 10 }, async () => { while (queue.length) await one(queue.shift()); }));
const per = (n) => (n / matches).toFixed(1);
// Cloudflare counts 20 incoming messages as one request; each connection is one more.
const requests = connects + sent / 20;
console.log(`${matches} matches with four people in ${((Date.now() - start) / 1000).toFixed(0)} s, ${per(hands)} hands each`);
console.log(`per match: ${per(sent)} messages in, ${per(received)} out, ${(bytes / matches / 1024).toFixed(0)} KB, ${server ? `${per(rows)} rows written, largest table ${biggest} bytes` : ''}`);
console.log(`free plan, matches a day: ${Math.floor(100_000 / (requests / matches))} by requests at 20:1, ${Math.floor(100_000 / ((connects + sent) / matches))} if messages count in full${server ? `, ${Math.floor(100_000 / (rows / matches))} by rows` : ''}`);
server?.stop();
process.exit(0);
