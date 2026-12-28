/** A tile is a small integer: low side * 10 + high side. 0-0 is 0, 3-5 is 35, 9-9 is 99. */
export type Tile = number;

/** Returns a uniformly distributed integer in [0, n). */
export type Rand = (n: number) => number;

export const tile = (a: number, b: number): Tile => (a <= b ? a * 10 + b : b * 10 + a);
export const lo = (t: Tile): number => Math.floor(t / 10);
export const hi = (t: Tile): number => t % 10;
export const isDouble = (t: Tile): boolean => lo(t) === hi(t);
export const pips = (t: Tile): number => lo(t) + hi(t);
export const has = (t: Tile, n: number): boolean => lo(t) === n || hi(t) === n;
/** The side of `t` that faces away when side `n` is joined to the layout. */
export const other = (t: Tile, n: number): number => (lo(t) === n ? hi(t) : lo(t));
export const sumPips = (ts: readonly Tile[]): number => ts.reduce((s, t) => s + pips(t), 0);

export function fullSet(maxPip: number): Tile[] {
  const out: Tile[] = [];
  for (let a = 0; a <= maxPip; a++) for (let b = a; b <= maxPip; b++) out.push(tile(a, b));
  return out;
}

export function shuffle<T>(items: readonly T[], rand: Rand): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Unpredictable randomness for real games. Rejection sampling keeps it unbiased. */
export const cryptoRand: Rand = (n) => {
  const limit = Math.floor(0x1_0000_0000 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0]! >= limit);
  return buf[0]! % n;
};

/** Repeatable randomness for tests and simulations only (mulberry32). */
export function seededRand(seed: number): Rand {
  let s = seed >>> 0;
  return (n) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 0x1_0000_0000) * n);
  };
}
