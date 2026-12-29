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

/** Milliseconds, at the normal tempo. */
export const PACE = {
  /** From one tile to the next: the flight, a look at it, and the next player thinking. */
  move: 1550, pass: 1050, end: 2300, deal: 2100,
  fly: 640, flyMine: 380,
  /** A slam winds up before it comes down. */
  slam: 1050, slamMine: 800,
};

export const still = (): boolean => speed > 50 || matchMedia('(prefers-reduced-motion: reduce)').matches;
