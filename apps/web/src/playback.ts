import { useEffect, useState } from 'preact/hooks';
import type { GameEvent, Tile, View } from '@capicua/engine';
import { PACE, paced, still } from './pace.ts';
import { sound } from './sound.ts';

/** One move and everything that followed from it, with the table as this player then sees it. */
export interface Step { events: GameEvent[]; view: View }

export interface Scene {
  view: View;
  /** Short notes shown beside a player. */
  notes: Record<number, Note>;
  /** Points scored during the current hand. */
  log: Extract<GameEvent, { t: 'score' }>[];
  /** False while moves are still being shown. */
  settled: boolean;
  redealt: boolean;
  shutout: boolean;
  /** What a screen reader should hear. */
  spoken: GameEvent[];
  /** What each player did last, which stays beside them until they act again. */
  last: Record<number, Last>;
  /** The tile on its way to the table. */
  flight: { seat: number; tile: Tile; slam: boolean } | null;
  /** True while the tiles are washed and handed out. */
  dealing: boolean;
  /** How the hand just ended, to announce it over the table. */
  finale: { how: 'capicua' | 'blocked' | 'out'; seat: number | null } | null;
}
export type Last = { t: 'play'; tile: Tile } | { t: 'pass' };
export type Note = { t: 'pass' } | { t: 'drew'; n: number } | { t: 'ceded' } | { t: 'score'; points: number };

/** Shows moves one at a time, at a pace people can follow. The game itself never waits for this. */
export class Playback {
  scene: Scene;
  private queue: Step[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();
  private due: (() => void) | null = null;

  constructor(view: View, log: Scene['log'] = []) {
    this.scene = {
      view, notes: {}, log, settled: true, redealt: false, shutout: false, spoken: [],
      last: lastPlays(view), flight: null, dealing: false, finale: null,
    };
  }

  /** Washes and hands out the tiles before anything else is shown. */
  deal(): void {
    this.set({ dealing: true, last: {}, finale: null, flight: null });
    sound('wash');
    this.wait(still() ? 0 : PACE.deal, () => {
      this.set({ dealing: false });
      this.next();
    });
  }
  /** Someone in a hurry tapped the table during the deal. */
  skipDeal(): void {
    if (!this.scene.dealing || !this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
    this.due?.();
  }

  /** False while a newer position is still on its way to the screen. */
  get current(): boolean {
    return this.queue.length === 0;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.queue = [];
  }
  /** Jumps straight to a position, for example after reconnecting. */
  reset(view: View, log: Scene['log']): void {
    this.stop();
    this.scene = {
      ...this.scene, view, log, notes: {}, settled: true, redealt: false, spoken: [],
      last: lastPlays(view), flight: null, dealing: false, finale: null,
    };
    this.emit();
  }
  push(steps: Step[]): void {
    this.queue.push(...steps);
    if (!this.timer) this.next();
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
  private set(part: Partial<Scene>): void {
    this.scene = { ...this.scene, ...part };
    this.emit();
  }
  private wait(ms: number, then: () => void): void {
    // Catch up quickly when far behind, as after a phone wakes from sleep.
    const rush = this.queue.length > 6 ? 0.1 : 1;
    this.due = then;
    this.timer = setTimeout(() => {
      this.timer = null;
      then();
    }, paced(ms * rush));
  }

  private next(): void {
    const step = this.queue.shift();
    if (!step) return this.set({ settled: true });
    const { events, view } = step;
    const dealt = events.some((e) => e.t === 'deal');
    const scores = events.filter((e) => e.t === 'score');
    const notes: Record<number, Note> = {};
    for (const e of events) {
      if (e.t === 'cede') notes[e.seat] = { t: 'ceded' };
    }
    const mover = events.find((e) => e.t === 'play');
    const inPlay = scores.filter((e) => e.paid && e.kind !== 'hand' && e.kind !== 'penalty');
    if (mover?.t === 'play' && inPlay.length) {
      const side = view.rules.teams ? mover.seat % 2 : mover.seat;
      const points = inPlay.filter((e) => e.side === side).reduce((s, e) => s + e.points, 0);
      if (points) notes[mover.seat] = { t: 'score', points };
      sound('score');
    }
    const end = events.find((e) => e.t === 'matchEnd');
    const over = events.find((e) => e.t === 'handEnd');
    const last: Scene['last'] = dealt ? {} : { ...this.scene.last };
    if (mover) {
      last[mover.seat] = { t: 'play', tile: mover.tile };
      // The knock lands with the tile, not when it leaves the hand.
      const slam = mover.slam === true;
      const mine = mover.seat === view.seat;
      const fly = still() ? 0 : slam ? (mine ? PACE.slamMine : PACE.slam) * 0.97 : (mine ? PACE.flyMine : PACE.fly) * 0.8;
      setTimeout(() => {
        sound(slam ? 'slam' : 'play');
        // Phones that can shake do.
        if (slam && !still()) navigator.vibrate?.([70, 30, 25]);
      }, paced(fly));
    }
    this.set({
      view, notes, last,
      flight: mover ? { seat: mover.seat, tile: mover.tile, slam: mover.slam === true } : null,
      finale: over ? {
        how: over.result.how === 'blocked' ? 'blocked' : scores.some((e) => e.kind === 'capicua') ? 'capicua' : 'out',
        seat: over.result.seat,
      } : null, settled: false, spoken: events,
      log: dealt ? scores : [...this.scene.log, ...scores],
      redealt: dealt ? events.some((e) => e.t === 'redeal') : this.scene.redealt && !mover,
      shutout: end?.t === 'matchEnd' ? end.shutout : false,
    });

    // Passes and draws appear one after another, after the tile that caused them.
    const asides: { seat: number; note: Note }[] = [];
    for (const e of events) {
      if (e.t === 'pass') asides.push({ seat: e.seat, note: { t: 'pass' } });
      if (e.t === 'draw') {
        const last = asides.at(-1);
        if (last?.seat === e.seat && last.note.t === 'drew') last.note.n++;
        else asides.push({ seat: e.seat, note: { t: 'drew', n: 1 } });
      }
    }
    const showNext = (): void => {
      const a = asides.shift();
      if (a) {
        const passed = a.note.t === 'pass' ? { last: { ...this.scene.last, [a.seat]: { t: 'pass' } as const } } : {};
        this.set({ notes: { ...this.scene.notes, [a.seat]: a.note }, ...passed });
        if (a.note.t === 'pass') sound('pass');
        this.wait(PACE.pass, showNext);
      } else if (this.queue.length) {
        this.wait(PACE.move + (mover?.slam ? 700 : 0), () => this.next());
      } else if (view.phase !== 'play') {
        this.wait(PACE.end + (mover?.slam ? 700 : 0), () => {
          if (view.phase === 'matchOver' && view.winner === (view.rules.teams ? view.seat % 2 : view.seat)) sound('win');
          this.next();
        });
      } else {
        this.next();
      }
    };
    if (dealt) this.deal();
    else if (asides.length) this.wait(PACE.pass, showNext);
    else showNext();
  }
}

/** Coming back to a table in the middle of a hand: the last tile each player put down. */
function lastPlays(view: View): Scene['last'] {
  const round = view.played.map((tiles, seat) => [seat, tiles.at(-1)] as const).filter(([, tile]) => tile !== undefined);
  return Object.fromEntries(round.map(([seat, tile]) => [seat, { t: 'play', tile: tile! } as const]));
}

export function useScene(p: Playback): Scene {
  const [, bump] = useState(0);
  useEffect(() => {
    // Moves may have been shown between the first drawing and this moment.
    bump((n) => n + 1);
    return p.subscribe(() => bump((n) => n + 1));
  }, [p]);
  return p.scene;
}
