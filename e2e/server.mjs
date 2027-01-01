/** Tests the table server over real WebSockets. Memory is wiped after every message, as hibernation would. */
import { Client, config, table } from './client.mjs';
import { serveWorker } from './browser.mjs';

const server = await serveWorker('FORGET:1', 'STATS:1', `KEEP_SECONDS:${process.env.KEEP ?? 2}`);
const BASE = server.url;

const expect = (ok, what) => { if (!ok) throw new Error(what); };
const start = async (all) => {
  all[0].send({ t: 'start' });
  await Promise.all(all.map((c) => c.until((x) => x.view, 'the first hand')));
};
const mover = async (all) => {
  await Promise.all(all.map((c) => c.until((x) => x.n === Math.max(...all.map((y) => y.n)), 'everyone in step')));
  return all.find((c) => c.view.phase === 'play' && c.view.turn === c.seat);
};
/** Asks to join and returns the code the table closes with. */
const refused = async (code) => {
  const c = new Client(BASE, code);
  await c.open;
  c.send({ t: 'join', name: 'x' });
  return c.done;
};
const stats = (code) => fetch(`${BASE}/ws/${code}`).then((r) => r.json());

/** Looks through everything a player was sent for something they should not know. */
function audit(all) {
  const tokens = all.map((c) => c.token);
  let frames = 0;
  for (const c of all) for (const { m, raw } of c.frames) {
    frames++;
    for (const [i, token] of tokens.entries()) expect(i === all.indexOf(c) || !raw.includes(token), 'a frame carries another player\'s token');
    for (const s of m.t === 'steps' ? m.steps : m.t === 'sync' ? [{ events: [], view: m.view }] : []) {
      expect(s.view.seat === c.seat, 'a view for another seat');
      expect(!('hands' in s.view) && typeof s.view.boneyard === 'number', 'a view with hidden tiles');
      expect((s.view.result !== null) === (s.view.phase !== 'play'), 'hands shown before the hand was over');
      for (const e of s.events) expect(e.t !== 'draw' || e.seat === c.seat || e.tile === null, 'another player\'s draw is visible');
    }
  }
  return frames;
}

const tests = {
  async 'four people finish a match and nobody sees another hand'() {
    const all = await table(BASE, config('mexicano'), 4);
    await start(all);
    const hands = all.flatMap((c) => c.view.mine);
    expect(new Set(hands).size === hands.length, 'two players were shown the same tile');
    all.forEach((c) => c.autoplay());
    await Promise.all(all.map((c) => c.until((x) => x.view.phase === 'matchOver', 'the end', 25_000)));
    expect(new Set(all.map((c) => c.view.winner)).size === 1, 'players disagree on the winner');
    const hands_ = all[0].view.handNumber;
    const { rows, size } = await stats(all[0].code);
    console.log(`      ${audit(all)} frames checked; ${hands_} hands, ${rows} rows written, table is ${size} bytes`);
    expect(rows <= hands_ + 6, `too many rows: ${rows}`);
    expect(size < 8000, 'the table is close to the socket limit');
  },
  async 'a drawing game with bots hides what others draw'() {
    const all = await table(BASE, config('allFives'), 2);
    await start(all);
    all.forEach((c) => c.autoplay());
    await Promise.all(all.map((c) => c.until((x) => x.view.phase === 'matchOver', 'the end', 25_000)));
    audit(all);
  },
  async 'a slam reaches everyone, and only a real one counts'() {
    const all = await table(BASE, config('internacional'), 4);
    await start(all);
    for (const [slam, seen] of [[true, true], ['loud', false], [undefined, false]]) {
      const on = await mover(all);
      const n = on.n;
      const before = all.map((c) => c.frames.length);
      on.send({ t: 'move', n, move: { ...on.view.legal.find((m) => m.t === 'play'), slam } });
      await Promise.all(all.map((c) => c.until((x) => x.n > n, 'the tile')));
      all.forEach((c, i) => {
        const play = c.frames.slice(before[i]).flatMap(({ m }) => m.steps ?? []).flatMap((x) => x.events).find((e) => e.t === 'play');
        expect(play && (play.slam === true) === seen, `slam ${slam} arrived as ${play?.slam}`);
      });
    }
  },
  async 'moves out of turn, illegal, late or malformed change nothing'() {
    const all = await table(BASE, config('internacional'), 4);
    await start(all);
    const on = await mover(all);
    const off = all.find((c) => c !== on);
    const n = on.n;
    off.send({ t: 'move', n, move: { t: 'play', tile: off.view.mine[0], arm: 0 } });
    const stolen = off.view.mine[0];
    on.send({ t: 'move', n, move: { t: 'play', tile: stolen, arm: 0 } });
    on.send({ t: 'move', n: n - 1, move: on.view.legal[0] });
    on.send({ t: 'move', n, move: { t: 'draw' } });
    on.send({ t: 'late', n });
    await on.until((c) => c.frames.filter((f) => f.m.t === 'sync').length === 3, 'three refusals');
    expect(on.n === n && on.view.board.root === null, 'a bad move was accepted');
    on.send({ t: 'move', n, move: on.view.legal[0] });
    await off.until((c) => c.n === n + 1, 'the good move');
    for (const bad of ['{', '[]', '{"t":"move"}', '{"t":"nope"}', '{"t":"join","token":5}', 'x'.repeat(3000)]) {
      const c = new Client(BASE, on.code);
      await c.open;
      c.send(bad);
      expect((await c.done) === 4400, `accepted ${bad.slice(0, 20)}`);
    }
  },
  async 'bad settings are refused'() {
    for (const c of [config('nope'), config('dominicano', 3), { ...config('block'), players: undefined }, config('block', 4, { options: { target: 3 } }), config('block', 4, { turnSeconds: 1 }), config('block', 4, { level: 'x' }),
      ...['nope', 'house', '', '__proto__', 'constructor', 7, null, ['ron'], { id: 'ron' }].map((paint) => config('block', 4, { paint }))]) {
      const x = new Client(BASE, 'new');
      await x.open;
      x.send({ t: 'create', name: 'x', config: c });
      expect((await x.done) === 4400, `accepted ${JSON.stringify(c)}`);
    }
  },
  async 'the painting its creator chose reaches everyone, whenever they arrive'() {
    const all = await table(BASE, config('mexicano', 4, { paint: 'tortuga' }), 2);
    await start(all);
    const late = new Client(BASE, all[0].code);
    await late.open;
    late.send({ t: 'join', name: 'late' });
    await late.until((c) => c.table, 'a seat during the hand');
    // With nobody connected, only the database remembers.
    [...all, late].forEach((c) => c.ws.close());
    await Promise.all([...all, late].map((c) => c.done));
    const back = new Client(BASE, all[1].code);
    await back.open;
    back.send({ t: 'join', name: 'P1', token: all[1].token });
    await back.until((c) => c.table && c.view, 'the table');
    for (const c of [...all, late, back]) expect(c.table.config.paint === 'tortuga', `someone was shown ${c.table.config.paint}`);
    // Pages from before this existed do not send one.
    const [old] = await table(BASE, config('block'), 1);
    expect(!('paint' in old.table.config), 'a painting was made up');
  },
  async 'a lost connection gets its seat and hand back'() {
    const all = await table(BASE, config('dominicano'), 3);
    await start(all);
    const c = all[1];
    const mine = c.view.mine.join();
    c.ws.close();
    await all[0].until((x) => x.table.seats[1].away, 'the others to see it');
    const back = new Client(BASE, c.code);
    await back.open;
    back.send({ t: 'join', name: 'P1', token: c.token });
    await back.until((x) => x.view, 'the table');
    expect(back.seat === 1 && back.view.mine.join() === mine, 'the hand changed');
    const second = new Client(BASE, c.code);
    await second.open;
    second.send({ t: 'join', name: 'P1', token: c.token });
    expect((await back.done) === 4409, 'the first tab stayed');
    await second.until((x) => x.view, 'the second tab');
    const thief = new Client(BASE, c.code);
    await thief.open;
    thief.send({ t: 'join', name: 'x', token: 'f'.repeat(32) });
    await thief.until((x) => x.seat === 3, 'a free seat, not a taken one');
  },
  async 'everyone leaves mid-hand and the table is still there'() {
    const all = await table(BASE, config('venezolano'), 2);
    await start(all);
    const on = (await mover(all)) ?? all[0];
    const n = on.n;
    if (on.view.legal.length) on.send({ t: 'move', n, move: on.view.legal[0] });
    // A bot may have opened the hand, so a tile on the table does not mean this move has landed.
    await Promise.all(all.map((c) => c.until((x) => x.view.board.root !== null && x.n > n, 'the move')));
    await mover(all);
    const before = JSON.stringify([all[0].view.board, all[0].view.mine]);
    all.forEach((c) => c.ws.close());
    await Promise.all(all.map((c) => c.done));
    await new Promise((r) => setTimeout(r, 300));
    const back = new Client(BASE, all[0].code);
    await back.open;
    back.send({ t: 'join', name: 'Ana', token: all[0].token });
    await back.until((x) => x.view, 'the table');
    expect(JSON.stringify([back.view.board, back.view.mine]) === before, 'the position was lost');
  },
  async 'someone who leaves is replaced by a bot, and the host role moves on'() {
    const all = await table(BASE, config('block', 3), 2);
    all[0].send({ t: 'leave' });
    await all[1].until((c) => c.table.seats[0] === null && c.table.host === 1, 'a new host');
    all[1].send({ t: 'sit', seat: 2 });
    await all[1].until((c) => c.seat === 2 && c.table.host === 2, 'the new seat');
    all[1].send({ t: 'start' });
    await all[1].until((c) => c.view, 'the hand');
    all[1].autoplay();
    await all[1].until((c) => c.view.phase === 'matchOver', 'the end', 25_000);
  },
  async 'only the host can start; a full or unknown table says so'() {
    const all = await table(BASE, config('draw', 2), 2);
    all[1].send({ t: 'start' });
    const extra = new Client(BASE, all[0].code);
    await extra.open;
    extra.send({ t: 'join', name: 'x' });
    expect((await extra.done) === 4403, 'a third player sat down at a table for two');
    expect(!all[0].view, 'a guest started the match');
    expect((await refused('ZZZZZZ')) === 4404, 'an unknown code was accepted');
    expect((await fetch(`${BASE}/ws/abc`)).status === 404, 'a malformed code was accepted');
    expect((await fetch(`${BASE}/ws/new`, { headers: { Origin: 'https://example.com' } })).status === 403, 'another site was allowed in');
  },
  async 'anyone may start when the host is away'() {
    const all = await table(BASE, config('block'), 2);
    all[0].ws.close();
    await all[1].until((c) => c.table.seats[0].away, 'the host to be away');
    all[1].send({ t: 'start' });
    await all[1].until((c) => c.view, 'the hand');
  },
  async 'an empty table is deleted later, however it emptied'() {
    const gone = async (code) => (await refused(code)) === 4404;
    const [dropped] = await table(BASE, config('block'), 1);
    dropped.ws.close();
    const left = await table(BASE, config('block'), 2);
    left[0].ws.close();
    await left[1].until((c) => c.table.seats[0].away, 'the first to be away');
    const stray = new Client(BASE, left[0].code);
    await stray.open;
    left[1].send({ t: 'leave' });
    const [busy] = await table(BASE, config('block'), 1);
    expect((await stray.done) === 4404, 'the stray connection was left open');
    await new Promise((r) => setTimeout(r, 1500));
    expect(await gone(dropped.code), 'a dropped table is still there');
    expect(await gone(left[0].code), 'an abandoned table is still there');
    expect(busy.closed === null, 'a table in use was closed');
  },
  async 'connections close promptly from either side'() {
    const from = Date.now();
    const [c] = await table(BASE, config('block'), 1);
    c.ws.close();
    await c.done;
    await refused('ZZZZZZ');
    expect(Date.now() - from < 3000, `closing took ${Date.now() - from} ms`);
  },
  async 'idle connections make way for players'() {
    const all = await table(BASE, config('block'), 2);
    await start(all);
    for (let i = 0; i < 14; i++) {
      const c = new Client(BASE, all[0].code);
      await c.open;
    }
    all[1].ws.close();
    await all[1].done;
    const back = new Client(BASE, all[0].code);
    await back.open;
    back.send({ t: 'join', name: 'P1', token: all[1].token });
    await back.until((c) => c.view, 'the seat');
    expect(all[0].closed === null, 'a seated player was dropped');
    const { open } = await stats(all[0].code);
    expect(open === 12, `${open} connections are open`);
  },
  async 'someone who sits down during a hand sees nothing until the next one'() {
    const all = await table(BASE, config('mexicano'), 2);
    await start(all);
    const late = new Client(BASE, all[0].code);
    await late.open;
    late.send({ t: 'join', name: 'x' });
    await late.until((c) => c.n !== undefined, 'the clock');
    expect(!late.view, 'a hand was shown to a newcomer');
    all.forEach((c) => c.autoplay());
    await late.until((c) => c.view, 'the end of the hand', 20_000);
    expect(late.view.phase !== 'play', 'a live hand was shown to a newcomer');
    late.autoplay();
    await late.until((c) => c.view.phase === 'play' && c.view.turn === c.seat, 'a turn of their own', 20_000);
  },
  async 'coming back to an empty table gives you your full turn'() {
    const [c] = await table(BASE, config('block', 2, { turnSeconds: 15 }), 1);
    await start([c]);
    await c.until((x) => x.view.phase === 'play' && x.view.turn === x.seat, 'a turn');
    await new Promise((r) => setTimeout(r, 2000));
    c.ws.close();
    await c.done;
    const back = new Client(BASE, c.code);
    await back.open;
    back.send({ t: 'join', name: 'Ana', token: c.token });
    await back.until((x) => x.view, 'the table');
    expect(back.left > 14_000, `only ${back.left} ms left`);
  },
  async 'changing seats writes nothing'() {
    const [c] = await table(BASE, config('block'), 1);
    const before = (await stats(c.code)).rows;
    for (let i = 0; i < 40; i++) c.send({ t: 'sit', seat: i % 2 ? 0 : 1 });
    c.send('ping');
    await c.until((x) => x.pong && x.frames.filter((f) => f.m.t === 'hi').length === 41, 'the changes');
    expect((await stats(c.code)).rows === before, 'rows were written');
  },
  async 'reactions, heartbeat and flood'() {
    const all = await table(BASE, config('batida'), 2);
    all[1].send({ t: 'react', id: 'risa' });
    // Aimed at oneself or at an empty chair: nobody hears it.
    all[1].send({ t: 'react', id: 'tomate', to: 1 });
    all[1].send({ t: 'react', id: 'tomate', to: 0 });
    await all[0].until((c) => c.frames.some((f) => f.m.t === 'react' && f.m.seat === 1 && f.m.id === 'tomate'), 'the reactions');
    const heard = all[0].frames.filter((f) => f.m.t === 'react').map((f) => `${f.m.id}>${f.m.to}`).join();
    expect(heard === 'risa>undefined,tomate>0', `heard ${heard}`);
    // The ones for a partner need teams, and reach nobody but the partner's seat.
    all[1].send({ t: 'react', id: 'choque', to: 0 });
    const teams = await table(BASE, config('internacional', 4), 4);
    await start(teams);
    teams[1].send({ t: 'react', id: 'choque', to: 2 });
    teams[1].send({ t: 'react', id: 'choque' });
    teams[1].send({ t: 'react', id: 'choque', to: 3 });
    const said = (c) => c.frames.filter((f) => f.m.t === 'react').map((f) => `${f.m.id}>${f.m.to}`).join();
    await teams[0].until((c) => said(c) !== '', 'the reaction to a partner');
    expect(said(teams[0]) === 'choque>3', `heard ${said(teams[0])}`);
    all[1].send('ping');
    await all[1].until((c) => c.pong, 'pong');
    expect(said(all[0]) === 'risa>undefined,tomate>0', `heard ${said(all[0])}`);
    for (let i = 0; i < 450; i++) all[1].send({ t: 'react', id: 'risa' });
    expect((await all[1].done) === 4429, 'a flood was tolerated');
  },
  async 'when time runs out a tile is played, and the next turn is short'() {
    const all = await table(BASE, config('internacional', 4, { turnSeconds: 15 }), 4);
    await start(all);
    const on = await mover(all);
    const n = on.n;
    const other = all.find((c) => c !== on);
    await new Promise((r) => setTimeout(r, on.left + 100));
    other.send({ t: 'late', n });
    await other.until((c) => c.n === n + 1 && c.auto === on.seat, 'the automatic move');
  },
};

const failed = [];
// `node e2e/server.mjs leaves` runs only the tests with that word in their name.
const only = process.argv[2] ?? '';
await Promise.all(Object.entries(tests).filter(([name]) => name.includes(only)).map(async ([name, run]) => {
  try {
    await run();
    console.log(`ok    ${name}`);
  } catch (e) {
    failed.push(name);
    console.log(`FAIL  ${name}\n      ${e.message}`);
  }
}));
server.stop();
if (failed.length && process.env.LOG) console.log(server.log());
if (failed.length) console.log(server.log().split('\n').filter((l) => /rror/.test(l)).slice(0, 12).join('\n'));
process.exit(failed.length ? 1 : 0);
