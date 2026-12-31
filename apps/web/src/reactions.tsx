import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { AIMED, REACTIONS, TO_PARTNER, type Reaction } from '../../server/src/protocol.ts';
import type { Text } from './i18n.ts';
import { quick, real, still } from './pace.ts';
import { react as noise } from './sound.ts';

/** What people say at the table: a sticker that acts out a small scene, and a line to go with it. */
export interface Said { id: Reaction; to?: number; key: number }

const ART = Object.fromEntries(
  Object.entries(import.meta.glob<string>('./stickers/*.webp', { eager: true, query: '?url', import: 'default' }))
    .map(([path, url]) => [path.slice('./stickers/sticker-'.length, -'.webp'.length), url]),
);
const isAimed = (id: Reaction): boolean => (AIMED as readonly Reaction[]).includes(id);
const forPartner = (id: Reaction): boolean => (TO_PARTNER as readonly Reaction[]).includes(id);
const lasts = (id: Reaction): number => (id === 'caracol' ? 5600 : id === 'burro' ? 3400 : 3000);

let hidden = localStorage.getItem('capicua.reactions') === '0';
export const reactionsHidden = (): boolean => hidden;
export function hideReactions(x: boolean): void {
  hidden = x;
  localStorage.setItem('capicua.reactions', x ? '0' : '1');
}

/** Keeps what each seat is saying, until it has been shown. */
export class Chatter {
  said: Record<number, Said> = {};
  private key = 0;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  constructor(private changed: () => void) {}

  hear(seat: number, id: Reaction, to?: number): void {
    // A newer version of the game may know reactions this one does not.
    if (hidden || !REACTIONS.includes(id)) return;
    const key = ++this.key;
    this.said = { ...this.said, [seat]: { id, key, ...(to === undefined ? {} : { to }) } };
    this.changed();
    this.later(real(lasts(id)), () => {
      if (this.said[seat]?.key !== key) return;
      const { [seat]: _, ...rest } = this.said;
      this.said = rest;
      this.changed();
    });
  }
  later(ms: number, fn: () => void): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      fn();
    }, ms);
    this.timers.add(timer);
  }
  stop(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.said = {};
  }
}

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!;

/** The seat across from the player, when there are teams. */
const PARTNER = 2;

/** Bots have manners, but not many. */
export class Banter {
  constructor(private chat: Chatter, private seats: number, private teams: boolean) {}
  private say(seat: number, id: Reaction, to: number, wait: number): void {
    this.chat.later(wait, () => this.chat.hear(seat, id, isAimed(id) || forPartner(id) ? to : undefined));
  }
  private chance(p: number): boolean {
    return !quick() && Math.random() < p;
  }
  /** The person at seat 0 said something. */
  answer(id: Reaction, to?: number): void {
    if (forPartner(id)) {
      const kind = id === 'choque' || id === 'abrazo' || id === 'vela' || id === 'medalla';
      if (this.chance(0.85)) this.say(PARTNER, pick(kind ? ['choque', 'abrazo', 'beso', 'abanico'] : id === 'perdon' ? ['abrazo', 'sofa', 'curita', 'burro'] : ['perdon', 'lagrimas', 'lentes', 'burro', 'ojos']), 0, 1600 + Math.random() * 900);
    } else if (to !== undefined) {
      const kind = id === 'beso' || id === 'cafe' || id === 'curita';
      if (this.chance(0.8)) this.say(to, pick(kind ? ['beso', 'risa', 'abanico', 'ojos'] : ['chancleta', 'tomate', 'violin', 'ojos', 'risa', 'lagrimas']), 0, 1500 + Math.random() * 900);
    } else if (this.chance(0.4)) {
      this.say(this.rival(), pick(['ojos', 'violin', 'tomate', 'palomitas', 'caracol']), 0, 1700 + Math.random() * 900);
    }
  }
  slammed(): void {
    if (this.chance(0.3)) this.say(this.rival(), pick(['lagrimas', 'palomitas', 'ojos', 'risa']), 0, 1500);
  }
  handWon(seat: number | null): void {
    if (seat === null) return;
    const ours = this.teams && seat % 2 === 0;
    if (seat !== 0 && this.chance(0.55)) this.say(seat, pick(ours ? ['choque', 'burro', 'corona', 'gallo'] : ['corona', 'abanico', 'candela', 'gallo', 'risa']), 0, 700);
    else if (this.teams && this.chance(0.4)) this.say(PARTNER, pick(ours ? ['choque', 'medalla', 'abrazo'] : ['perdon', 'lentes', 'vela', 'sofa']), 0, 900);
  }
  private rival(): number {
    return this.teams ? pick([1, 3]) : 1 + Math.floor(Math.random() * (this.seats - 1));
  }
}

// --- The scenes ----------------------------------------------------------------------------

interface Point { x: number; y: number }
interface Kit {
  /** The sticker, and small things that fly around it. */
  main: HTMLElement; bits: HTMLElement[]; extra: HTMLElement;
  /** The two fists, before they meet. */
  fists: HTMLElement[];
  /** Whoever speaks, whoever it is meant for, and an open spot near the speaker. */
  a: Point; b: Point; c: Point; near: Point;
  w: number; h: number; s: number;
  go: (el: Element | null | undefined, frames: Keyframe[], ms: number, wait?: number, easing?: string) => void;
  shake: (wait: number) => void;
}
const at = (p: Point, turn = 0, size = 1): string => `translate(${p.x}px, ${p.y}px) rotate(${turn}deg) scale(${size})`;
const off = (p: Point, x: number, y: number): Point => ({ x: p.x + x, y: p.y + y });
const between = (p: Point, q: Point, k: number, lift = 0): Point => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k - lift });

/** Halfway between two players, with room around it for both. */
const meeting = (k: Kit): Point => {
  const m = between(k.a, k.b, 0.5);
  return { ...m, x: Math.max(k.s, Math.min(k.w - k.s, m.x)) };
};

/** Little things bursting out of a point. */
function burst(k: Kit, from: Point, wait: number, reach = k.s, ms = 900): void {
  k.bits.forEach((el, i) => {
    const a = (i / k.bits.length) * Math.PI * 2 + 0.4;
    const to = off(from, Math.cos(a) * reach * (0.8 + (i % 3) * 0.25), Math.sin(a) * reach * (0.8 + (i % 3) * 0.25));
    k.go(el, [{ transform: at(from, 0, 0.3), opacity: 1 }, { transform: at(to, (i % 2 ? 1 : -1) * 90, 1.1), opacity: 1, offset: 0.6 }, { transform: at(to, (i % 2 ? 1 : -1) * 120, 0.7), opacity: 0 }], ms, wait, 'cubic-bezier(.1,.8,.4,1)');
  });
}
/** Little things rising out of a point, one after another. */
function rise(k: Kit, from: Point, wait: number, every = 220): void {
  k.bits.forEach((el, i) => {
    const x = ((i * 37) % 60) - 30;
    k.go(el, [{ transform: at(off(from, x * 0.4, 0), 0, 0.4), opacity: 0 }, { transform: at(off(from, x, -k.s * 0.5), x / 2, 1), opacity: 1, offset: 0.35 }, { transform: at(off(from, -x, -k.s * 1.2), -x / 2, 1.2), opacity: 0 }], 1100, wait + i * every, 'ease-out');
  });
}
/** The sticker pops up, does its thing, and leaves. */
function show(k: Kit, p: Point, middle: Keyframe[], ms = 2700): void {
  k.go(k.main, [
    { transform: at(off(p, 0, 30), -12, 0.1), opacity: 0 }, { transform: at(p, 4, 1.18), opacity: 1, offset: 0.09 }, { transform: at(p, 0, 1), opacity: 1, offset: 0.14 },
    ...middle, { transform: at(p, 0, 1), opacity: 1, offset: 0.9 }, { transform: at(off(p, 0, -20), 0, 0.3), opacity: 0 },
  ], ms);
}
const beats = (n: number, from: number, to: number, f: (i: number) => string): Keyframe[] =>
  Array.from({ length: n }, (_, i) => ({ transform: f(i), opacity: 1, offset: from + ((to - from) * i) / (n - 1) }));

const SCENES: Record<Reaction, (k: Kit) => void> = {
  chancleta(k) {
    const hit = 720;
    const side = k.b.x > k.w / 2 ? -1 : 1;
    k.go(k.main, [
      { transform: at(k.a, 0, 0.5), opacity: 1, easing: 'cubic-bezier(.3,0,.6,1)' },
      { transform: at(between(k.a, k.b, 0.5, k.h * 0.16), 540, 1.35), opacity: 1, offset: 0.16 },
      { transform: at(k.b, 1040, 0.85), opacity: 1, offset: hit / 2400, easing: 'cubic-bezier(.2,.8,.5,1)' },
      { transform: at(off(k.b, side * k.s * 0.8, -k.s * 0.7), 1200, 0.85), opacity: 1, offset: 0.52, easing: 'cubic-bezier(.6,0,.9,.5)' },
      { transform: at(off(k.b, side * k.s * 1.4, k.h * 0.45), 1460, 0.8), opacity: 0 },
    ], 2400);
    burst(k, k.b, hit, k.s * 0.8);
    k.shake(hit);
  },
  tomate(k) {
    const hit = 620;
    k.go(k.main, [{ transform: at(k.a, 0, 0.4), opacity: 1 }, { transform: at(between(k.a, k.b, 0.5, k.h * 0.18), 200, 1), opacity: 1, offset: 0.5 }, { transform: at(k.b, 380, 0.7), opacity: 1, offset: 0.98 }, { transform: at(k.b, 380, 0.7), opacity: 0 }], hit, 0, 'linear');
    k.go(k.extra, [
      { transform: at(k.b, 0, 0.2), opacity: 1 }, { transform: at(k.b, 8, 1.35), opacity: 1, offset: 0.05 }, { transform: at(k.b, 8, 1.15), opacity: 1, offset: 0.1 },
      { transform: at(off(k.b, 0, 8), 8, 1.15), opacity: 1, offset: 0.4 }, { transform: at(off(k.b, 0, k.s * 0.5), 10, 1.1), opacity: 0 },
    ], 2300, hit, 'ease-in');
    burst(k, k.b, hit, k.s, 600);
    k.shake(hit);
  },
  beso(k) {
    k.go(k.main, [
      { transform: at(k.a, 0, 0.2), opacity: 0 }, { transform: at(off(k.a, 0, -20), -10, 0.8), opacity: 1, offset: 0.1 },
      { transform: at(between(k.a, k.b, 0.35, 34), 12, 0.95), offset: 0.24 }, { transform: at(between(k.a, k.b, 0.7, -14), -10, 1), offset: 0.38 },
      { transform: at(k.b, 0, 0.8), offset: 0.5 }, { transform: at(k.b, 0, 1.6), offset: 0.56 }, { transform: at(k.b, -6, 0.95), offset: 0.64, opacity: 1 }, { transform: at(k.b, -6, 0.95), offset: 0.88, opacity: 1 }, { transform: at(k.b, -6, 1.2), opacity: 0 },
    ], 2800, 0, 'ease-in-out');
    burst(k, k.b, 1560, k.s * 0.9, 1200);
  },
  cafe(k) {
    k.go(k.main, [
      { transform: at(k.a, 0, 0.4), opacity: 0 }, { transform: at(between(k.a, k.near, 0.1), -14, 0.9), opacity: 1, offset: 0.05, easing: 'cubic-bezier(.1,.7,.2,1)' },
      { transform: at(k.near, 9, 1), offset: 0.3 }, { transform: at(k.near, 0, 1), opacity: 1, offset: 0.36 }, { transform: at(k.near, 0, 1), opacity: 1, offset: 0.9 }, { transform: at(k.near, 0, 0.6), opacity: 0 },
    ], 2900);
    rise(k, off(k.near, 0, -k.s * 0.3), 850, 180);
  },
  curita(k) {
    k.go(k.main, [
      { transform: at(off(k.b, 0, -k.h * 0.3), 60, 2.4), opacity: 0 }, { transform: at(off(k.b, 0, -k.s * 0.5), -30, 1.4), opacity: 1, offset: 0.2 }, { transform: at(k.b, -18, 0.8), offset: 0.3 },
      { transform: at(k.b, -18, 0.95), offset: 0.38 }, { transform: at(k.b, -18, 0.8), offset: 0.46 }, { transform: at(k.b, -18, 0.95), offset: 0.54 }, { transform: at(k.b, -18, 0.85), opacity: 1, offset: 0.62 }, { transform: at(k.b, -18, 0.85), opacity: 1, offset: 0.9 }, { transform: at(k.b, -18, 0.85), opacity: 0 },
    ], 2800);
    burst(k, k.b, 850, k.s * 0.8, 1300);
  },
  ojos(k) {
    const p = k.near;
    k.go(k.main, [
      { transform: `${at(p)} scaleY(.05)`, opacity: 0 }, { transform: `${at(p)} scaleY(1)`, opacity: 1, offset: 0.1 },
      ...beats(9, 0.2, 0.68, (i) => at(off(p, i % 4 === 1 ? -14 : i % 4 === 3 ? 14 : 0, 0), i % 4 === 1 ? -4 : i % 4 === 3 ? 4 : 0)),
      { transform: at(p, 0, 1.35), opacity: 1, offset: 0.78 }, { transform: at(p, 0, 1.35), opacity: 1, offset: 0.9 }, { transform: `${at(p)} scaleY(.05)`, opacity: 0 },
    ], 2900, 0, 'ease-in-out');
  },
  violin(k) {
    show(k, k.near, beats(8, 0.2, 0.85, (i) => at(off(k.near, i % 2 ? 6 : -6, 0), i % 2 ? 11 : -9, 0.9)), 2900);
    rise(k, k.near, 400, 230);
  },
  choque(k) {
    const hit = 600;
    const m = meeting(k);
    k.fists.forEach((el, i) => {
      const from = i ? k.b : k.a;
      const side = i ? 1 : -1;
      // The second fist is the first one in a mirror.
      const t = (p: Point, size: number): string => `translate(${p.x}px, ${p.y}px) scale(${-side * size}, ${size})`;
      k.go(el, [{ transform: t(from, 0.3), opacity: 0 }, { transform: t(off(m, side * k.s * 0.85, 0), 0.7), opacity: 1, offset: 0.55, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: t(off(m, side * k.s * 0.35, 0), 0.8), opacity: 1, offset: 0.99 }, { transform: t(m, 0.8), opacity: 0 }], hit);
    });
    k.go(k.main, [{ transform: at(m, 0, 0.8), opacity: 1 }, { transform: at(m, -5, 1.7), opacity: 1, offset: 0.07 }, { transform: at(m, 4, 1.25), opacity: 1, offset: 0.16 }, { transform: at(m, 0, 1.35), opacity: 1, offset: 0.24 }, { transform: at(m, 0, 1.35), opacity: 1, offset: 0.86 }, { transform: at(m, 0, 1.8), opacity: 0 }], 2200, hit);
    burst(k, m, hit, k.s * 1.4, 1000);
    k.shake(hit);
  },
  abrazo(k) {
    const m = meeting(k);
    k.go(k.main, [
      { transform: at(k.a, 0, 0.3), opacity: 0 }, { transform: at(between(k.a, k.b, 0.2), -8, 0.8), opacity: 1, offset: 0.1 }, { transform: at(m, 0, 1.1), offset: 0.26 },
      { transform: `${at(m)} scale(.95, 1.4)`, offset: 0.34 }, { transform: `${at(m, -7)} scale(1.25)`, offset: 0.44 }, { transform: `${at(m, 7)} scale(1.25)`, offset: 0.56 }, { transform: `${at(m, -7)} scale(1.25)`, offset: 0.68 }, { transform: `${at(m, 5)} scale(1.25)`, offset: 0.8 },
      { transform: at(m, 0, 1.25), opacity: 1, offset: 0.9 }, { transform: at(off(m, 0, -20), 0, 0.4), opacity: 0 },
    ], 2900, 0, 'ease-in-out');
    rise(k, m, 950, 170);
  },
  vela(k) {
    show(k, k.near, beats(7, 0.2, 0.85, (i) => at(k.near, i % 2 ? 2 : -2, i % 2 ? 1.12 : 1.06)), 2900);
    k.go(k.extra, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0.75, offset: 0.4 }, { opacity: 1, offset: 0.55 }, { opacity: 0.8, offset: 0.7 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], 2900);
    rise(k, off(k.near, 0, -k.s * 0.4), 500, 260);
  },
  medalla(k) {
    k.go(k.main, [
      { transform: at(k.a, -30, 0.3), opacity: 0 }, { transform: at(between(k.a, k.b, 0.5, 30), 14, 1.5), opacity: 1, offset: 0.2 }, { transform: at(k.b, 0, 1), offset: 0.36 },
      { transform: at(k.b, 20, 1), offset: 0.45 }, { transform: at(k.b, -15, 1), offset: 0.55 }, { transform: at(k.b, 9, 1), offset: 0.65 }, { transform: at(k.b, -4, 1), offset: 0.75 }, { transform: at(k.b, 0, 1), opacity: 1, offset: 0.9 }, { transform: at(k.b, 0, 1.3), opacity: 0 },
    ], 2900, 0, 'ease-in-out');
    burst(k, k.b, 1040, k.s * 1.2, 1400);
  },
  lentes(k) {
    k.go(k.main, [
      { transform: at(k.a, -40, 0.4), opacity: 0 }, { transform: at(between(k.a, k.b, 0.5, 40), 200, 1), opacity: 1, offset: 0.14 }, { transform: at(off(k.b, 0, -k.s * 0.25), 348, 0.9), offset: 0.26 }, { transform: at(k.b, 360, 0.75), offset: 0.34 },
      { transform: at(off(k.b, 0, 8), 354, 0.75), offset: 0.48 }, { transform: at(off(k.b, 0, -3), 362, 0.8), offset: 0.55 }, { transform: at(k.b, 360, 0.75), offset: 0.6 }, { transform: at(k.b, 360, 1.25), offset: 0.7 }, { transform: at(k.b, 360, 1.25), opacity: 1, offset: 0.9 }, { transform: at(k.b, 360, 0.6), opacity: 0 },
    ], 2900, 0, 'ease-in-out');
    burst(k, k.b, 1950, k.s * 0.9, 800);
  },
  sofa(k) {
    const hit = 620;
    const flat = (x: number, y: number): string => `${at(k.near)} scale(${x}, ${y})`;
    k.go(k.main, [
      { transform: at(off(k.near, 0, -k.h * 0.8), -8, 1.2), opacity: 1, easing: 'cubic-bezier(.6,0,1,.7)' }, { transform: flat(1.2, 1.2), opacity: 1, offset: hit / 2900 }, { transform: flat(1.5, 0.75), offset: 0.27 }, { transform: flat(1.1, 1.35), offset: 0.33 }, { transform: flat(1.25, 1.15), offset: 0.39 }, { transform: flat(1.2, 1.2), offset: 0.45 },
      { transform: flat(1.2, 1.2), opacity: 1, offset: 0.9 }, { transform: flat(0.4, 0.4), opacity: 0 },
    ], 2900);
    k.bits.forEach((el, i) => k.go(el, [{ transform: at(off(k.near, k.s * 0.3, -k.s * 0.3), 0, 0.4), opacity: 0 }, { transform: at(off(k.near, k.s * 0.55, -k.s * 0.65), 12, 1), opacity: 1, offset: 0.4 }, { transform: at(off(k.near, k.s * 0.75, -k.s * 1.1), -8, 1.6), opacity: 0 }], 1100, 1100 + i * 330));
    k.shake(hit);
  },
  burro(k) {
    // Uphill, one tired step at a time, from the player to the partner being carried.
    const left = k.w * 0.12;
    const y = Math.min(k.h - k.s * 0.6, k.h * 0.62);
    const step = (i: number): Point => ({ x: left + ((k.w - left * 2) * i) / 12, y: y + (i % 2 ? -8 : 0) });
    k.go(k.main, [{ transform: at(off(step(0), -k.s, 0), 0, 1), opacity: 0 }, ...beats(13, 0.08, 0.92, (i) => at(step(i), i % 2 ? -5 : 4, 1.15)), { transform: at(off(step(12), k.s, 0), 0, 1), opacity: 0 }], 3300, 0, 'ease-in-out');
    k.bits.forEach((el, i) => {
      const p = step(2 + i * 1.2);
      k.go(el, [{ transform: at(off(p, 0, -k.s * 0.4), 0, 0.5), opacity: 1 }, { transform: at(off(p, -k.s * 0.4, -k.s * 0.7), 0, 1), opacity: 1, offset: 0.4 }, { transform: at(off(p, -k.s * 0.7, k.s * 0.3), 0, 0.8), opacity: 0 }], 750, 600 + i * 270);
    });
  },
  perdon(k) {
    const low = off(k.near, 0, k.s * 0.12);
    k.go(k.main, [
      { transform: at(k.a, 0, 0.3), opacity: 0 }, { transform: at(between(k.a, k.near, 0.4), -6, 0.8), opacity: 1, offset: 0.12 }, { transform: at(between(k.a, k.near, 0.75), 6, 0.95), offset: 0.22 }, { transform: at(k.near, 0, 1.1), offset: 0.32 },
      { transform: `${at(low)} scale(1.15, .98)`, offset: 0.42 }, { transform: at(k.near, -7, 1.15), offset: 0.55 }, { transform: at(k.near, 7, 1.15), offset: 0.68 }, { transform: at(k.near, -4, 1.15), offset: 0.8 }, { transform: at(k.near, 0, 1.15), opacity: 1, offset: 0.9 }, { transform: at(k.near, 0, 0.4), opacity: 0 },
    ], 2900, 0, 'ease-in-out');
    rise(k, k.near, 1200, 240);
  },
  candela(k) {
    show(k, k.c, beats(9, 0.2, 0.85, (i) => at(off(k.c, 0, i % 2 ? -8 : 0), i % 2 ? 5 : -5, 1.05 + (i % 2) * 0.08)));
    k.go(k.extra, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0.7, offset: 0.4 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], 2700);
    k.bits.forEach((el, i) => {
      const x = ((i + 0.5) / k.bits.length) * k.w;
      k.go(el, [{ transform: at({ x, y: k.h + 20 }, 0, 0.8), opacity: 0 }, { transform: at({ x, y: k.h - 26 }, i % 2 ? 12 : -12, 2.6), opacity: 1, offset: 0.25 }, { transform: at({ x, y: k.h - 40 }, i % 2 ? -12 : 12, 3.1), opacity: 1, offset: 0.6 }, { transform: at({ x, y: k.h - 120 }, 0, 0.6), opacity: 0 }], 1700, (i % 4) * 230);
    });
  },
  lagrimas(k) {
    show(k, k.c, beats(11, 0.18, 0.86, (i) => at(off(k.c, 0, i % 2 ? 7 : 0), i % 2 ? 3 : -3)));
    k.bits.forEach((el, i) => {
      const side = i % 2 ? 1 : -1;
      k.go(el, [{ transform: at(off(k.c, side * k.s * 0.2, -k.s * 0.1), 0, 0.5), opacity: 1 }, { transform: at(off(k.c, side * k.s * 0.75, -k.s * 0.2), 0, 1), opacity: 1, offset: 0.35 }, { transform: at({ x: k.c.x + side * k.s * (0.9 + (i % 3) * 0.3), y: k.h }, 0, 1.1), opacity: 0.9 }, ], 850, 350 + i * 190, 'cubic-bezier(.3,.2,.8,.7)');
    });
    k.go(k.extra, [{ transform: 'translateY(100%)' }, { transform: 'translateY(100%)', offset: 0.2 }, { transform: 'translateY(8%)', offset: 0.7 }, { transform: 'translateY(0)', offset: 0.8 }, { transform: 'translateY(100%)' }], 3000, 0, 'ease-in-out');
  },
  caracol(k) {
    const y = Math.min(k.h - k.s * 0.4, k.h * 0.7);
    k.go(k.main, Array.from({ length: 15 }, (_, i) => ({ transform: `translate(${-k.s * 0.6 + ((k.w + k.s * 1.2) * i) / 14}px, ${y}px) scale(${i % 2 ? '1.1, .92' : '.94, 1.05'})`, opacity: 1 })), 5500, 0, 'ease-in-out');
  },
  abanico(k) {
    show(k, k.c, beats(9, 0.2, 0.86, (i) => at(k.c, i % 2 ? 24 : -20, 1.1)));
    k.bits.forEach((el, i) => k.go(el, [{ transform: at(k.c, 0, 0.4), opacity: 0 }, { transform: at(off(k.c, ((i % 5) - 2) * 50, k.s * 0.7), 40 * i, 1), opacity: 1, offset: 0.3 }, { transform: at(off(k.c, ((i % 5) - 2) * 110, k.h * 0.6), 160 * i, 1), opacity: 0 }], 1300, 400 + i * 160));
    // The breeze reaches everybody's tiles.
    document.querySelectorAll('.backs i, .hand-tile .tile').forEach((x, i) => k.go(x, [{ transform: 'none' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(-2deg)' }, { transform: 'rotate(6deg)' }, { transform: 'none' }], 1700, 500 + (i % 7) * 40));
  },
  palomitas(k) {
    show(k, k.c, beats(11, 0.18, 0.86, (i) => at(off(k.c, 0, i % 2 ? 4 : 0), i % 2 ? 4 : -4)));
    k.bits.forEach((el, i) => {
      const x = (((i * 53) % 100) / 50 - 1) * k.s * 1.4;
      k.go(el, [{ transform: at(off(k.c, x * 0.15, -k.s * 0.3), 0, 0.6), opacity: 1, easing: 'cubic-bezier(.2,.7,.5,1)' }, { transform: at(off(k.c, x * 0.6, -k.s * (0.9 + (i % 3) * 0.25)), 160, 1.1), opacity: 1, offset: 0.42, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: at(off(k.c, x, k.s * 0.9), 400, 1), opacity: 0 }], 1100, 250 + i * 130);
    });
  },
  risa(k) {
    show(k, k.c, beats(15, 0.16, 0.88, (i) => at(off(k.c, 0, i % 2 ? -10 : 0), i % 2 ? 9 : -9, i % 2 ? 1.12 : 1)));
    k.bits.forEach((el, i) => {
      const a = -Math.PI * (0.1 + (0.8 * ((i * 3) % k.bits.length)) / k.bits.length);
      k.go(el, [{ transform: at(k.c, 0, 0.4), opacity: 0 }, { transform: at(off(k.c, Math.cos(a) * k.s * 0.8, Math.sin(a) * k.s * 0.8), (i % 2 ? 1 : -1) * 14, 1.2), opacity: 1, offset: 0.4 }, { transform: at(off(k.c, Math.cos(a) * k.s * 1.5, Math.sin(a) * k.s * 1.5), (i % 2 ? 1 : -1) * 24, 1.6), opacity: 0 }], 1100, 250 + i * 190);
    });
  },
  gallo(k) {
    k.go(k.main, [
      { transform: at(k.a, 0, 0.3), opacity: 0 }, { transform: at(between(k.a, k.c, 0.4, 40), -8, 0.8), opacity: 1, offset: 0.1 }, { transform: at(between(k.a, k.c, 0.6), 4, 0.9), offset: 0.17 }, { transform: at(between(k.a, k.c, 0.9, 30), -6, 1), offset: 0.24 }, { transform: at(k.c), offset: 0.3 },
      { transform: `${at(k.c)} scale(1.1, .85)`, offset: 0.36 }, { transform: `${at(off(k.c, 0, -k.s * 0.12), -9)} scale(1.05, 1.35)`, offset: 0.43 }, { transform: `${at(off(k.c, 0, -k.s * 0.14), -11)} scale(1.05, 1.38)`, offset: 0.66 }, { transform: at(k.c), offset: 0.74 }, { transform: at(k.c), opacity: 1, offset: 0.9 }, { transform: at(k.c, 0, 0.3), opacity: 0 },
    ], 2900);
    burst(k, off(k.c, 0, -k.s * 0.5), 1250, k.s * 1.2, 1100);
  },
  corona(k) {
    const p = off(k.a, 0, k.a.y > k.h * 0.8 ? -k.s * 0.5 : k.s * 0.05);
    k.go(k.main, [{ transform: at(off(p, 0, -k.h * 0.4), -20, 1.8), opacity: 0 }, { transform: at(off(p, 0, -k.s * 0.5), 10, 1.2), opacity: 1, offset: 0.25 }, { transform: at(p, 0, 0.8), offset: 0.4 }, { transform: at(off(p, 0, -8), -6, 0.9), offset: 0.5 }, { transform: at(p, 0, 0.85), offset: 0.6, opacity: 1 }, { transform: at(p, 0, 0.85), opacity: 1, offset: 0.9 }, { transform: at(p, 0, 1.4), opacity: 0 }], 2900);
    burst(k, p, 1150, k.s * 1.3, 1500);
  },
};

/** What flies around each sticker. */
const BITS: Partial<Record<Reaction, { n: number; kind: string; text?: string }>> = {
  chancleta: { n: 8, kind: 'star', text: '★' }, tomate: { n: 9, kind: 'juice' }, beso: { n: 9, kind: 'heart', text: '♥' }, cafe: { n: 6, kind: 'steam' },
  curita: { n: 6, kind: 'heart', text: '♥' }, choque: { n: 12, kind: 'star', text: '★' }, abrazo: { n: 9, kind: 'heart', text: '♥' }, vela: { n: 7, kind: 'star', text: '✦' }, medalla: { n: 12, kind: 'star', text: '✦' },
  lentes: { n: 6, kind: 'star', text: '✦' }, sofa: { n: 5, kind: 'zed', text: 'Z' }, burro: { n: 7, kind: 'tear' }, perdon: { n: 6, kind: 'heart', text: '♥' }, violin: { n: 8, kind: 'note', text: '♪' }, candela: { n: 11, kind: 'flame' }, lagrimas: { n: 12, kind: 'tear' },
  abanico: { n: 10, kind: 'petal' }, palomitas: { n: 16, kind: 'corn' }, risa: { n: 11, kind: 'ha' }, gallo: { n: 8, kind: 'note', text: '♫' }, corona: { n: 14, kind: 'star', text: '✦' },
};
const EXTRA: Partial<Record<Reaction, string>> = { candela: 'glow', vela: 'glow soft', lagrimas: 'flood' };

function Act({ t, said, seat }: { t: Text; said: Said; seat: number }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const { id, to } = said;
  useLayoutEffect(() => {
    const root = ref.current!;
    const box = root.getBoundingClientRect();
    const [w, h] = [box.width, box.height];
    const token = (n: number): Element | null => document.querySelector(`.who[data-seat="${n}"]`);
    const spot = (n: number): Point => {
      const r = token(n)?.getBoundingClientRect();
      return r ? { x: r.x + r.width / 2 - box.x, y: r.y + r.height / 2 - box.y } : { x: w / 2, y: h / 2 };
    };
    const a = spot(seat);
    const b = to === undefined ? a : spot(to);
    const middle = { x: w / 2, y: h / 2 };
    const s = Math.max(84, Math.min(170, Math.min(w, h) * 0.33));
    root.style.setProperty('--s', `${s}px`);
    const reach = Math.hypot(middle.x - b.x, middle.y - b.y) || 1;
    const main = root.querySelector<HTMLElement>('.sticker')!;
    const near = between(b, middle, Math.min(1, (s * 0.85) / reach));
    const c = between(middle, a, 0.3);
    c.y = Math.min(c.y, h - s * 0.6);
    noise(id);
    if (still()) {
      main.style.transform = at(to === undefined ? c : near);
      return;
    }
    const go: Kit['go'] = (el, frames, ms, wait = 0, easing = 'ease-out') => {
      el?.animate(frames, { duration: real(ms), delay: real(wait), easing, fill: root.contains(el) ? 'forwards' : 'none' });
    };
    SCENES[id]({
      main, bits: [...root.querySelectorAll<HTMLElement>('.bit')], extra: root.querySelector<HTMLElement>('.extra')!, fists: [...root.querySelectorAll<HTMLElement>('.fist')], a, b, c, near, w, h, s, go,
      shake: (wait) => {
        const who = to === undefined ? null : token(to);
        go(who, [{ translate: '0 0', rotate: '0deg' }, { translate: '-7px 3px', rotate: '-16deg' }, { translate: '7px -3px', rotate: '14deg' }, { translate: '-4px 0', rotate: '-8deg' }, { translate: '0 0', rotate: '0deg' }], 480, wait);
      },
    });
  }, []);
  const bits = BITS[id];
  return (
    <div class="act" ref={ref} data-still={still()} data-act={id} data-by={seat}>
      {EXTRA[id] ? <i class={`extra ${EXTRA[id]}`} /> : id === 'tomate' ? <img class="extra splat" src={ART['tomate-2']} alt="" /> : <i class="extra" hidden />}
      {id === 'choque' && [0, 1].map((i) => <img key={i} class="fist" src={ART['choque-2']} alt="" />)}
      <img class="sticker" src={ART[id]} alt="" />
      {bits && Array.from({ length: bits.n }, (_, i) => <i key={i} class={`bit ${bits.kind}`}>{bits.kind === 'ha' ? t.ha : bits.text}</i>)}
    </div>
  );
}

/** Where reactions play out: over the table, and never in the way of a finger. */
export function Stage({ t, said, names }: { t: Text; said: Record<number, Said>; names: string[] }): JSX.Element {
  const all = Object.entries(said).map(([s, x]) => ({ seat: Number(s), x }));
  return (
    <>
      <div class="stage" aria-hidden="true">{all.map(({ seat, x }) => <Act key={x.key} t={t} said={x} seat={seat} />)}</div>
      <p class="sr" aria-live="polite">{all.map(({ seat, x }) => `${names[seat]}${x.to === undefined ? '' : ` → ${names[x.to]}`}: ${t.reactions[x.id]}`).join('. ')}</p>
    </>
  );
}

/** The button beside the hand, and the drawer of things to say. */
export function Say(p: { t: Text; people: { seat: number; name: string; mark: string; tone: string; mate: boolean }[]; busy: boolean; onSay: (id: Reaction, to?: number) => void }): JSX.Element {
  const { t } = p;
  const [open, setOpen] = useState(false);
  const [aim, setAim] = useState<Reaction | null>(null);
  const mate = p.people.find((x) => x.mate);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open) return;
    setAim(null);
    ref.current!.showModal();
  }, [open]);
  const say = (id: Reaction, to?: number): void => {
    ref.current!.close();
    p.onSay(id, to);
  };
  const choose = (id: Reaction): void => {
    if (forPartner(id)) say(id, mate!.seat);
    else if (!isAimed(id)) say(id);
    else if (p.people.length === 1) say(id, p.people[0]!.seat);
    else setAim(id);
  };
  const group = (title: string, ids: readonly Reaction[]): JSX.Element => (
    <section><h3>{title}</h3><div class="says">
      {ids.map((id) => <button key={id} data-say={id} onClick={() => choose(id)}><img src={ART[id]} alt="" />{t.reactions[id]}</button>)}
    </div></section>
  );
  return (
    <div class="react">
      <button class="small say" disabled={p.busy} aria-label={t.react} onClick={() => setOpen(true)}><img src={ART.risa} alt="" /></button>
      {open && (
        <dialog class="sheet sayings" ref={ref} onClose={() => setOpen(false)} aria-label={t.react} onClick={(e) => { if (e.target === ref.current) ref.current!.close(); }}>
          <header class="sheet-top"><h2>{aim ? t.toWhom : t.react}</h2><button class="icon" onClick={() => ref.current!.close()} aria-label={t.close}>×</button></header>
          <div class="sheet-body">
            {aim ? (
              <div class="aim">
                <img src={ART[aim]} alt="" />
                {p.people.map((x) => <button key={x.seat} data-tone={x.tone} data-to={x.seat} onClick={() => say(aim, x.seat)}><span class="mark">{x.mark}</span>{x.name}</button>)}
                <button class="quiet" onClick={() => setAim(null)}>{t.back}</button>
              </div>
            ) : <>{mate && group(t.toPartner, TO_PARTNER)}{group(t.toSomeone, AIMED)}{group(t.toTable, REACTIONS.filter((id) => !isAimed(id) && !forPartner(id)))}</>}
          </div>
        </dialog>
      )}
    </div>
  );
}
