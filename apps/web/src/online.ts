import type { Move } from '@capicua/engine';
import { CLOSED, type Config, type Reaction, type Scored, type TableInfo, type ToClient, type ToServer } from '../../server/src/protocol.ts';
import { Playback } from './playback.ts';
import { Chatter } from './reactions.tsx';
import { forgetOnlineStyle } from './tables.tsx';

export type Status =
  | 'connecting' | 'open' | 'retrying'
  /** These end the connection for good. */
  | 'quota' | 'offline' | 'missing' | 'full' | 'elsewhere' | 'broken';

const ENDED: Partial<Record<number, Status>> = {
  [CLOSED.missing]: 'missing', [CLOSED.full]: 'full', [CLOSED.elsewhere]: 'elsewhere',
  [CLOSED.bad]: 'broken', [CLOSED.flood]: 'broken',
};

const tokenKey = (code: string): string => `capicua.seat.${code}`;
export const hasSeat = (code: string): boolean => localStorage.getItem(tokenKey(code)) !== null;
/** Gives up the seat, and the painting chosen for that table. */
function forget(code: string): void {
  localStorage.removeItem(tokenKey(code));
  forgetOnlineStyle(code);
}
export const savedName = (): string => localStorage.getItem('capicua.name') ?? '';

/** One player's connection to an online table. */
export class OnlineTable {
  status: Status = 'connecting';
  table: TableInfo | null = null;
  seat = -1;
  playback: Playback | null = null;
  /** Local time when the current turn runs out. */
  deadline: number | null = null;
  /** Seat that was just played for because its time ran out. */
  auto: number | null = null;
  readonly chat = new Chatter(() => this.emit());

  private ws: WebSocket | null = null;
  private n = 0;
  private answered = -1;
  private tries = 0;
  private stopped = false;
  private listeners = new Set<() => void>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private lateTimer: ReturnType<typeof setTimeout> | undefined;
  private pongTimer: ReturnType<typeof setTimeout> | undefined;
  private heartbeat: ReturnType<typeof setInterval>;

  constructor(private code: string | null, private name: string, private config: Config | null) {
    localStorage.setItem('capicua.name', name);
    this.heartbeat = setInterval(() => { if (!document.hidden) this.ping(); }, 45_000);
    document.addEventListener('visibilitychange', this.wake);
    window.addEventListener('online', this.wake);
    this.connect();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  // --- Actions -----------------------------------------------------------------------------

  move(move: Move): void {
    // One answer per turn, and only to the position on screen.
    if (this.answered === this.n || !this.playback?.current || this.playback.scene.dealing) return;
    this.answered = this.n;
    this.send({ t: 'move', n: this.n, move });
    // Finds out within seconds if the connection died without saying so.
    this.ping();
  }
  next(): void {
    if (this.answered === this.n || !this.playback?.current) return;
    this.answered = this.n;
    this.send({ t: 'next', n: this.n });
    this.ping();
  }
  start(): void { this.send({ t: 'start' }); }
  sit(seat: number): void { this.send({ t: 'sit', seat }); }
  react(id: Reaction, to?: number): void { this.send({ t: 'react', id, ...(to === undefined ? {} : { to }) }); }

  leave(): void {
    this.send({ t: 'leave' });
    // Without a connection the table never hears it, so keep the seat for the link to return to.
    if (this.code && this.ws?.readyState === WebSocket.OPEN) forget(this.code);
    this.stop();
  }
  /** Drops the connection but keeps the seat. */
  stop(): void {
    this.stopped = true;
    clearInterval(this.heartbeat);
    clearTimeout(this.lateTimer);
    clearTimeout(this.pongTimer);
    for (const t of this.timers) clearTimeout(t);
    document.removeEventListener('visibilitychange', this.wake);
    window.removeEventListener('online', this.wake);
    this.playback?.stop();
    this.chat.stop();
    this.ws?.close(1000);
  }

  // --- Connection --------------------------------------------------------------------------

  private send(msg: ToServer): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private connect(): void {
    if (this.stopped) return;
    const path = `/ws/${this.code ?? 'new'}`;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`);
    this.ws = ws;
    let opened = false;
    ws.onopen = () => {
      opened = true;
      if (this.code === null) return this.send({ t: 'create', name: this.name, config: this.config! });
      const token = localStorage.getItem(tokenKey(this.code));
      this.send({ t: 'join', name: this.name, ...(token ? { token } : {}) });
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws || this.stopped) return;
      if (e.data === 'pong') return clearTimeout(this.pongTimer);
      this.receive(JSON.parse(e.data as string) as ToClient);
    };
    ws.onclose = (e) => {
      if (this.ws !== ws || this.stopped) return;
      clearTimeout(this.pongTimer);
      const ended = ENDED[e.code];
      if (ended) {
        if (ended === 'missing' && this.code) forget(this.code);
        return this.set(ended);
      }
      if (opened) this.retry();
      else void this.diagnose(path);
    };
  }

  /** A refused WebSocket says nothing about why, so ask again with a plain request. */
  private async diagnose(path: string): Promise<void> {
    const status = await fetch(path, { cache: 'no-store' }).then((r) => r.status, () => 0);
    if (this.stopped) return;
    if (status === 429 || status === 503) this.set('quota');
    else if (status === 0 && this.tries >= 3 && !this.playback) this.set('offline');
    else this.retry();
  }

  private retry(): void {
    this.set(this.table || this.tries > 0 ? 'retrying' : 'connecting');
    const wait = Math.min(15_000, 500 * 2 ** this.tries++) * (0.8 + Math.random() * 0.4);
    this.later(wait, () => this.connect());
  }
  private later(ms: number, fn: () => void): void {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }
  private set(status: Status): void {
    this.status = status;
    this.emit();
  }

  /** Phones cut connections quietly while asleep, so check as soon as the player is back. */
  private wake = (): void => {
    if (!document.hidden) this.ping();
  };
  private ping(): void {
    const ws = this.ws;
    if (ws?.readyState !== WebSocket.OPEN) return;
    ws.send('ping');
    clearTimeout(this.pongTimer);
    this.pongTimer = setTimeout(() => {
      if (this.ws !== ws || this.stopped) return;
      this.ws = null;
      ws.close();
      this.retry();
    }, 5000);
  }

  // --- Messages ----------------------------------------------------------------------------

  private receive(m: ToClient): void {
    switch (m.t) {
      case 'hi':
        this.seat = m.seat;
        this.answered = -1;
        this.tries = 0;
        this.status = 'open';
        this.token = m.token;
        break;
      case 'table':
        this.table = m.table;
        this.code = m.table.code;
        // After a server restart in the first hand, the table is back in the lobby.
        if (!m.table.started) this.playback = null;
        localStorage.setItem(tokenKey(this.code), this.token);
        if (location.pathname !== `/t/${this.code}`) history.replaceState(null, '', `/t/${this.code}${location.search}`);
        break;
      case 'sync':
        this.n = m.n;
        this.answered = -1;
        this.auto = null;
        this.show(m.view.phase, m.left);
        if (this.playback) this.playback.reset(m.view, m.log);
        else this.playback = new Playback(m.view, m.log);
        break;
      case 'steps': {
        this.n = m.n;
        this.auto = m.auto;
        const last = m.steps.at(-1);
        if (last) {
          if (!this.playback) {
            const first = m.steps[0]!;
            const scores = first.events.filter((e): e is Scored => e.t === 'score');
            this.playback = new Playback(first.view, scores);
            this.playback.scene.redealt = first.events.some((e) => e.t === 'redeal');
            if (first.events.some((e) => e.t === 'deal')) this.playback.deal();
            m.steps.shift();
          }
          this.playback.push(m.steps);
        }
        this.show(last?.view.phase ?? 'play', m.left);
        break;
      }
      case 'react': return this.chat.hear(m.seat, m.id, m.to);
    }
    this.emit();
  }
  private token = '';

  private show(phase: string, left: number | null): void {
    clearTimeout(this.lateTimer);
    this.deadline = left === null ? null : Date.now() + left;
    if (left === null || phase !== 'play') return;
    // When time runs out the table has to be told. Players speak up one after another, so usually only one does.
    const n = this.n;
    const speak = (): void => {
      if (this.n !== n || this.stopped) return;
      this.send({ t: 'late', n });
      this.lateTimer = setTimeout(speak, 4000);
    };
    this.lateTimer = setTimeout(speak, left + 300 + this.seat * 500);
  }
}
