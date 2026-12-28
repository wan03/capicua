/**
 * Plays bot matches and reports how often the normal bot beats the easy one.
 *   npm run simulate -- [matches=10000] [workers=6]
 */
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { buildRules, GAME_IDS, GAMES, seededRand } from '../packages/engine/src/index.ts';
import { simulate } from '../packages/engine/test/sim.ts';

if (isMainThread) {
  const total = Number(process.argv[2] ?? 10_000);
  const workers = Number(process.argv[3] ?? 6);
  const setups = GAME_IDS.flatMap((id) => GAMES[id].counts.map((n) => ({ id, n })));
  const each = Math.ceil(total / setups.length / 2) * 2;
  const rows: Record<string, unknown>[] = [];
  const queue = [...setups];
  const start = Date.now();
  await Promise.all(Array.from({ length: workers }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { each } });
    const feed = () => { const job = queue.shift(); if (job) w.postMessage(job); else void w.terminate().then(() => done()); };
    w.on('message', (row) => { rows.push(row); feed(); });
    w.on('error', fail);
    feed();
  })));
  console.table(rows.sort((a, b) => String(a.game).localeCompare(String(b.game))));
  console.log(`${rows.length * each} matches in ${((Date.now() - start) / 1000).toFixed(0)} s, no illegal move, no crash`);
} else {
  const { each } = workerData as { each: number };
  parentPort!.on('message', ({ id, n }: { id: (typeof GAME_IDS)[number]; n: number }) => {
    const rules = buildRules(id, n);
    let wins = 0, hands = 0, moves = 0;
    for (let i = 0; i < each; i++) {
      const smart = i % 2;
      // Full state checks on every tenth match; legality is enforced on every move.
      const r = simulate(rules, seededRand(i * 7919 + n), (side) => (side === smart ? 'normal' : 'easy'), i % 10 === 0);
      if (r.winner === smart) wins++;
      hands += r.hands; moves += r.moves;
    }
    const fair = rules.teams ? 50 : 100 / n;
    parentPort!.postMessage({ game: `${id}/${n}`, 'normal wins %': Math.round((100 * wins) / each), 'fair %': Math.round(fair), hands: +(hands / each).toFixed(1), moves: Math.round(moves / each) });
  });
}
