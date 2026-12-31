import { DurableObject } from 'cloudflare:workers';
import {
  applyMove, buildRules, chooseMove, createMatch, cryptoRand, isLegal, redact, startHand, viewFor, withStyle,
  type GameEvent, type Move, type State,
} from '@capicua/engine';
import type { Env } from './index.ts';
import { parse } from './messages.ts';
import { CLOSED, TO_PARTNER, type Config, type Scored, type Step, type TableInfo, type ToClient, type ToServer } from './protocol.ts';

interface Player {
  name: string;
  token: string;
  /** Ran out of time and has not moved since; their turns are kept short. */
  idle: boolean;
  /** Sat down during a hand. A bot finishes it, so nobody can sit down to look at a second hand. */
  waiting: boolean;
}

interface Data {
  /** Goes up with every change, so the newest copy can be recognised. */
  v: number;
  code: string;
  config: Config;
  host: number;
  seats: (Player | null)[];
  match: State | null;
  /** Counts moves; clients quote it back so stale messages are ignored. */
  n: number;
  log: Scored[];
  /** When the current turn runs out, in epoch milliseconds. */
  deadline: number | null;
}

/** Kept on each socket. It survives hibernation without a database write. */
interface Attached { seat: number; code: string; fresh: boolean; since: number; data: Data | null }

const KEEP_SECONDS = 24 * 60 * 60;
const ATTACH_MAX = 15_000;
const SOCKETS_MAX = 12;
const IDLE_SECONDS = 6;
const AWAY_SECONDS = 15;

/**
 * One table. Built to stay inside Cloudflare's free plan:
 * no timers, one row written per hand, and bots answer inside the message that woke them.
 */
export class Table extends DurableObject<Env> {
  private data: Data | null = null;
  private loaded = false;
  private rows = 0;
  private spent = new Map<WebSocket, { from: number; count: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Answers heartbeats without waking the table.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return Response.json(this.env.STATS ? { rows: this.rows, open: this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN).length, size: JSON.stringify(this.load() ?? '').length } : { ok: true });
    }
    const code = request.headers.get('X-Code')!;
    const fresh = request.headers.get('X-New') === '1';
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    const data = this.load();
    // Connections that never sit down make way, so they cannot keep a player from coming back.
    const open = this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN);
    if (open.length >= SOCKETS_MAX) {
      const oldest = open.filter((ws) => attached(ws).seat < 0).sort((a, b) => attached(a).since - attached(b).since)[0];
      oldest?.close(1013, 'too many connections');
    }
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ seat: -1, code, fresh: fresh && !data, since: Date.now(), data: null } satisfies Attached);
    // An unknown code is refused when the player asks to join: browsers are slow to report a
    // connection that is closed while it is still opening.
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (this.flooding(ws)) return ws.close(CLOSED.flood, 'flood');
    const msg = parse(raw);
    if (!msg) return ws.close(CLOSED.bad, 'bad message');
    this.handle(ws, msg);
    if (this.env.FORGET) this.forget();
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    // Without an answer, the browser waits ten seconds before it lets go.
    ws.close();
    this.gone(ws);
    if (this.env.FORGET) this.forget();
  }
  override async webSocketError(ws: WebSocket): Promise<void> {
    this.gone(ws);
  }

  /** Runs a day after the table opened or the last player left. */
  override async alarm(): Promise<void> {
    // Looking again later, rather than when the last player leaves, also covers a server restart.
    if (this.connected() > 0) return this.cleanUpLater();
    // Connections that never took a seat do not keep a table alive.
    for (const ws of this.ctx.getWebSockets()) ws.close(CLOSED.missing, 'missing');
    await this.ctx.storage.deleteAll();
    this.forget();
  }

  // --- State -------------------------------------------------------------------------------

  private forget(): void {
    this.data = null;
    this.loaded = false;
  }

  /** Finds the newest copy: in memory, on a socket, or in the database. `extra` is a socket that is closing. */
  private load(extra?: WebSocket): Data | null {
    if (this.loaded) return this.data;
    this.loaded = true;
    const found = this.sockets(extra).map((ws) => attached(ws).data);
    // A mistyped code must not write anything, so the database is only created on the first save.
    const sql = this.ctx.storage.sql;
    if (sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'saved'").toArray().length) {
      const row = sql.exec<{ data: string }>('SELECT data FROM saved WHERE id = 1').toArray()[0];
      if (row) found.push(JSON.parse(row.data) as Data);
    }
    this.data = found.reduce<Data | null>((best, d) => (d && (!best || d.v > best.v) ? d : best), null);
    return this.data;
  }

  private write(d: Data): void {
    this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS saved (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
    const c = this.ctx.storage.sql.exec('INSERT OR REPLACE INTO saved (id, data) VALUES (1, ?)', JSON.stringify(d));
    this.rows += c.rowsWritten;
  }

  /** Keeps the table on every seated socket, and in the database when `durable`. */
  private save(d: Data, durable: boolean): void {
    d.v++;
    const seated = this.sockets().filter((ws) => attached(ws).seat >= 0);
    const small = JSON.stringify(d).length < ATTACH_MAX;
    for (const ws of seated) ws.serializeAttachment({ ...attached(ws), data: small ? d : null } satisfies Attached);
    if (durable || !small || seated.length === 0) this.write(d);
  }

  private sockets(extra?: WebSocket): WebSocket[] {
    const open = this.ctx.getWebSockets();
    return extra && !open.includes(extra) ? [...open, extra] : open;
  }
  private socketAt(seat: number, except?: WebSocket): WebSocket | undefined {
    return this.ctx.getWebSockets().find((ws) => ws !== except && ws.readyState === WebSocket.OPEN && attached(ws).seat === seat);
  }

  /** Twenty messages in ten seconds is far more than a player can need. */
  private flooding(ws: WebSocket): boolean {
    const now = Date.now();
    const s = this.spent.get(ws);
    if (!s || now - s.from > 10_000) {
      this.spent.set(ws, { from: now, count: 1 });
      return false;
    }
    return ++s.count > (this.env.STATS ? 400 : 20);
  }

  // --- Messages ----------------------------------------------------------------------------

  private handle(ws: WebSocket, msg: ToServer): void {
    const me = attached(ws);
    const d = this.load();
    if (msg.t === 'create') {
      if (!me.fresh || d) return ws.close(CLOSED.bad, 'cannot create');
      const seats = Array<Player | null>(msg.config.players).fill(null);
      this.data = { v: 0, code: me.code, config: msg.config, host: 0, seats, match: null, n: 0, log: [], deadline: null };
      this.cleanUpLater();
      return this.seat(ws, this.data, 0, msg.name);
    }
    if (!d) return ws.close(CLOSED.missing, 'missing');
    if (msg.t === 'join') return this.join(ws, d, msg.name, msg.token);

    const player = d.seats[me.seat];
    if (!player) return;
    switch (msg.t) {
      case 'sit': return this.move(ws, d, me.seat, msg.seat);
      case 'start': return !d.match && (me.seat === d.host || !this.socketAt(d.host)) ? this.deal(d, null) : undefined;
      case 'react':
        if (msg.to !== undefined && (msg.to === me.seat || msg.to >= d.config.players)) return;
        if (TO_PARTNER.includes(msg.id as 'choque') && (!d.match?.rules.teams || msg.to !== (me.seat + 2) % 4)) return;
        return this.broadcast(() => ({ t: 'react', seat: me.seat, id: msg.id, ...(msg.to === undefined ? {} : { to: msg.to }) }));
      case 'leave': return this.leave(ws, d, me.seat);
      case 'late': return this.late(d, msg.n);
      case 'next':
        if (!d.match || msg.n !== d.n || d.match.phase === 'play') return;
        return this.deal(d, d.match.phase === 'handOver' ? d.match : null);
      case 'move':
        if (!d.match || msg.n !== d.n || !isLegal(d.match, me.seat, msg.move)) return this.sync(ws, d, me.seat);
        player.idle = false;
        return this.play(d, me.seat, msg.move, null);
    }
  }

  private join(ws: WebSocket, d: Data, name: string, token?: string): void {
    if (attached(ws).seat >= 0) return;
    const known = token ? d.seats.findIndex((p) => p?.token === token) : -1;
    if (known >= 0) {
      const old = this.socketAt(known, ws);
      if (old) {
        old.serializeAttachment({ ...attached(old), seat: -1, data: null });
        old.close(CLOSED.elsewhere, 'elsewhere');
      }
      return this.seat(ws, d, known, name);
    }
    const free = d.seats.indexOf(null);
    if (free < 0) return ws.close(CLOSED.full, 'full');
    this.seat(ws, d, free, name);
  }

  private seat(ws: WebSocket, d: Data, seat: number, name: string): void {
    const old = d.seats[seat];
    const player: Player = { name: name || old?.name || `${seat + 1}`, token: old?.token ?? randomToken(), idle: false,
      waiting: old ? old.waiting : d.match?.phase === 'play' };
    d.seats[seat] = player;
    ws.serializeAttachment({ ...attached(ws), seat, fresh: false } satisfies Attached);
    // The clock ran while nobody was here to play against, so start the turn again.
    if (d.deadline && this.connected() === 1) {
      d.deadline = Date.now() + (d.match!.turn === seat ? d.config.turnSeconds : Math.min(AWAY_SECONDS, d.config.turnSeconds)) * 1000;
    }
    this.save(d, !old);
    send(ws, { t: 'hi', seat, token: player.token });
    this.tell(d);
    if (d.match) this.sync(ws, d, seat);
  }

  /** Changes seat before the match starts. */
  private move(ws: WebSocket, d: Data, from: number, to: number): void {
    if (d.match || to >= d.seats.length || d.seats[to] !== null) return;
    d.seats[to] = d.seats[from]!;
    d.seats[from] = null;
    if (d.host === from) d.host = to;
    ws.serializeAttachment({ ...attached(ws), seat: to } satisfies Attached);
    // Not worth a database row: people may change their minds many times.
    this.save(d, false);
    send(ws, { t: 'hi', seat: to, token: d.seats[to]!.token });
    this.tell(d);
  }

  private leave(ws: WebSocket, d: Data, seat: number): void {
    d.seats[seat] = null;
    ws.serializeAttachment({ ...attached(ws), seat: -1, data: null } satisfies Attached);
    ws.close(1000, 'bye');
    if (d.seats.every((p) => p === null)) {
      this.forget();
      this.ctx.waitUntil(this.ctx.storage.deleteAll());
      return;
    }
    if (d.host === seat) d.host = d.seats.findIndex((p) => p !== null);
    // A bot takes over, straight away if it is its turn.
    if (d.match?.phase === 'play' && d.match.turn === seat) this.advance(d, [], null);
    else this.save(d, true);
    if (this.connected() === 0) this.cleanUpLater();
    this.tell(d);
  }

  private gone(ws: WebSocket): void {
    const d = this.load(ws);
    this.spent.delete(ws);
    const { seat } = attached(ws);
    if (!d || seat < 0 || !d.seats[seat] || this.socketAt(seat, ws)) return;
    const empty = this.connected(ws) === 0;
    if (d.match?.phase === 'play' && d.match.turn === seat && d.deadline) {
      d.deadline = Math.min(d.deadline, Date.now() + AWAY_SECONDS * 1000);
    }
    if (empty) {
      // The last copy on a socket is about to go, so this one has to reach the database.
      d.v++;
      this.write(d);
      this.cleanUpLater();
      return;
    }
    this.save(d, false);
    this.tell(d, ws);
    if (d.match?.phase === 'play' && d.match.turn === seat) {
      this.broadcast(() => clock(d), ws);
    }
  }

  private cleanUpLater(): void {
    void this.ctx.storage.setAlarm(Date.now() + Number(this.env.KEEP_SECONDS ?? KEEP_SECONDS) * 1000);
  }

  private connected(except?: WebSocket): number {
    return this.ctx.getWebSockets().filter((ws) => ws !== except && ws.readyState === WebSocket.OPEN && attached(ws).seat >= 0).length;
  }

  // --- Play --------------------------------------------------------------------------------

  private deal(d: Data, from: State | null): void {
    const { state, events } = from
      ? startHand(from, cryptoRand)
      : createMatch(buildRules(d.config.game, d.config.players, d.config.options), cryptoRand);
    const first = !d.match;
    d.match = state;
    d.log = [];
    if (first) this.tell(d);
    this.advance(d, [{ events, state }], null);
  }

  private play(d: Data, seat: number, move: Move, auto: number | null): void {
    const step = applyMove(d.match!, seat, move);
    d.match = step.state;
    this.advance(d, [step], auto);
  }

  /** Lets the bots answer, then sends everyone what happened, each from their own seat. */
  private advance(d: Data, steps: { events: GameEvent[]; state: State }[], auto: number | null): void {
    let s = d.match!;
    while (s.phase === 'play' && (!d.seats[s.turn] || d.seats[s.turn]!.waiting)) {
      const step = botMove(s, d.config.level);
      steps.push(step);
      s = step.state;
    }
    d.match = s;
    d.n++;
    d.log.push(...steps.flatMap((x) => x.events.filter((e) => e.t === 'score')));

    const player = d.seats[s.turn];
    if (s.phase === 'play' && player) {
      const here = this.socketAt(s.turn) !== undefined;
      const seconds = player.idle ? IDLE_SECONDS : here ? d.config.turnSeconds : Math.min(AWAY_SECONDS, d.config.turnSeconds);
      // Leave time for the moves to be shown before the clock counts.
      const events = steps.flatMap((x) => x.events);
      const count = (t: GameEvent['t']): number => events.filter((e) => e.t === t).length;
      d.deadline = Date.now() + seconds * 1000 + count('play') * 1600 + count('pass') * 1100 + count('deal') * 2400
        + events.filter((e) => e.t === 'play' && e.slam).length * 700;
    } else {
      d.deadline = null;
    }
    // One row per hand: if every connection were lost at once, the table goes back to the last score.
    const joining = s.phase === 'play' ? [] : d.seats.flatMap((p, i) => (p?.waiting ? [i] : []));
    for (const i of joining) d.seats[i]!.waiting = false;
    this.save(d, s.phase !== 'play');
    this.broadcast((seat) => joining.includes(seat) ? this.position(d, seat) : d.seats[seat]?.waiting ? clock(d) : ({
      t: 'steps', n: d.n, left: timeLeft(d), auto,
      steps: steps.map((x): Step => ({ events: redact(x.events, seat), view: viewFor(x.state, seat) })),
    }));
  }

  /** Plays for someone whose time has run out. Any player's browser may ask, but only the clock here counts. */
  private late(d: Data, n: number): void {
    const s = d.match;
    if (!s || s.phase !== 'play' || n !== d.n || !d.deadline || Date.now() < d.deadline) return;
    d.seats[s.turn]!.idle = true;
    this.play(d, s.turn, chooseMove(viewFor(s, s.turn), 'normal', cryptoRand), s.turn);
  }

  // --- Sending -----------------------------------------------------------------------------

  private broadcast(make: (seat: number) => ToClient, except?: WebSocket): void {
    for (const ws of this.ctx.getWebSockets()) {
      const { seat } = attached(ws);
      if (ws !== except && seat >= 0) send(ws, make(seat));
    }
  }

  /** Who is sitting where. Tokens stay here. */
  private tell(d: Data, except?: WebSocket): void {
    const table: TableInfo = {
      code: d.code, config: d.config, started: d.match !== null, host: d.host,
      seats: d.seats.map((p, i) => p && { name: p.name, away: this.socketAt(i, except) === undefined }),
    };
    this.broadcast(() => ({ t: 'table', table }), except);
  }

  private sync(ws: WebSocket, d: Data, seat: number): void {
    if (d.match) send(ws, d.seats[seat]?.waiting ? clock(d) : this.position(d, seat));
  }
  private position(d: Data, seat: number): ToClient {
    return { t: 'sync', n: d.n, view: viewFor(d.match!, seat), log: d.log, left: timeLeft(d) };
  }
}

function botMove(s: State, level: Config['level']): { state: State; events: GameEvent[] } {
  const v = viewFor(s, s.turn);
  return applyMove(s, s.turn, withStyle(v, chooseMove(v, level, cryptoRand), cryptoRand));
}

const attached = (ws: WebSocket): Attached =>
  (ws.deserializeAttachment() as Attached | null) ?? { seat: -1, code: '', fresh: false, since: 0, data: null };

const timeLeft = (d: Data): number | null => (d.deadline === null ? null : Math.max(0, d.deadline - Date.now()));

/** Only the turn number and the time left, so any browser can say when time is up. */
const clock = (d: Data): ToClient => ({ t: 'steps', n: d.n, steps: [], left: timeLeft(d), auto: null });

function send(ws: WebSocket, msg: ToClient): void {
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // The socket is closing; its close event will tidy up.
  }
}

const randomToken = (): string =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
