/** How fast the table moves. Every wait and every animation goes through here. */
export type Tempo = 'calm' | 'normal' | 'fast';
const FACTOR: Record<Tempo, number> = { calm: 1.6, normal: 1, fast: 0.5 };

const stored = localStorage.getItem('capicua.tempo');
let tempo: Tempo = stored === 'calm' || stored === 'fast' ? stored : 'normal';
// Automated tests ask for a faster table.
const speed = Number(new URLSearchParams(location.search).get('speed')) || 1;

export const getTempo = (): Tempo => tempo;
export function setTempo(t: Tempo): void {
  tempo = t;
  localStorage.setItem('capicua.tempo', t);
}
export const paced = (ms: number): number => (ms * FACTOR[tempo]) / speed;

/** Reactions keep their own time, whatever the table's tempo, and stay long enough to be seen even in tests. */
export const real = (ms: number): number => ms / Math.min(speed, 8);
/** True for automated tests that play at full speed. */
export const quick = (): boolean => speed > 50;

/** Milliseconds, at the normal tempo. */
export const PACE = {
  /** From one tile to the next: the flight, a look at it, and the next player thinking. */
  move: 1550, pass: 1050, end: 2300, deal: 2100,
  fly: 640, flyMine: 380,
  /** A slam winds up before it comes down. */
  slam: 1050, slamMine: 800,
};

export const still = (): boolean => speed > 50 || matchMedia('(prefers-reduced-motion: reduce)').matches;
