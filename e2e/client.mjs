/** A bare player that speaks the table protocol, for tests. */
export class Client {
  constructor(base, path) {
    this.frames = [];
    this.waiting = [];
    this.closed = null;
    this.ws = new WebSocket(`${base.replace('http', 'ws')}/ws/${path}`);
    this.open = new Promise((ok, fail) => {
      this.ws.onopen = ok;
      this.ws.onerror = (e) => fail(new Error(`could not connect: ${e.message ?? e.error ?? 'refused'}`));
    });
    this.open.catch(() => undefined);
    this.done = new Promise((ok) => { this.ws.onclose = (e) => { this.closed = e.code; ok(e.code); this.check(); }; });
    this.ws.onmessage = (e) => {
      if (e.data === 'pong') { this.pong = true; return this.check(); }
      const m = JSON.parse(e.data);
      this.frames.push({ m, raw: e.data, seat: this.seat });
      if (m.t === 'hi') { this.seat = m.seat; this.token = m.token; }
      if (m.t === 'table') { this.table = m.table; this.code = m.table.code; }
      if (m.t === 'sync') { this.n = m.n; this.view = m.view; this.left = m.left; }
      if (m.t === 'steps') { this.n = m.n; this.left = m.left; this.auto = m.auto; this.view = m.steps.at(-1)?.view ?? this.view; }
      this.check();
    };
  }
  check() {
    this.waiting = this.waiting.filter((w) => !w());
  }
  send(m) { this.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  until(test, what = test.toString(), ms = 8000) {
    return new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(new Error(`timed out waiting for ${what}; last messages: ${this.frames.slice(-4).map((f) => f.raw.slice(0, 160)).join(' | ')}`)), ms);
      const w = () => {
        if (!test(this)) {
          if (this.closed === null) return false;
          clearTimeout(timer);
          fail(new Error(`closed (${this.closed}) while waiting for ${what}`));
          return true;
        }
        clearTimeout(timer); ok(this); return true; };
      if (!w()) this.waiting.push(w);
    });
  }
  /** Plays every turn as soon as it comes, until the match ends. */
  autoplay(pick = (legal) => legal.find((m) => m.t === 'play') ?? legal[0], pause = 0) {
    const send = (m) => (pause ? setTimeout(() => this.closed === null && this.send(m), pause) : this.send(m));
    let answered = -1;
    const w = () => {
      if (this.closed !== null || this.view?.phase === 'matchOver') return true;
      if (this.view && answered !== this.n) {
        if (this.view.phase === 'handOver') { answered = this.n; send({ t: 'next', n: this.n }); }
        else if (this.view.turn === this.seat) { answered = this.n; send({ t: 'move', n: this.n, move: pick(this.view.legal) }); }
      }
      return false;
    };
    w();
    this.waiting.push(w);
  }
}

export const config = (game, players = 4, more = {}) => ({ game, players, options: {}, level: 'normal', turnSeconds: 30, ...more });

/** Creates a table and seats `humans` players. */
export async function table(base, cfg, humans) {
  const host = new Client(base, 'new');
  await host.open;
  host.send({ t: 'create', name: 'Ana', config: cfg });
  await host.until((c) => c.table, 'the table');
  const all = [host];
  for (let i = 1; i < humans; i++) {
    const c = new Client(base, host.code);
    await c.open;
    c.send({ t: 'join', name: `P${i}` });
    await c.until((x) => x.table, 'a seat');
    all.push(c);
  }
  return all;
}
