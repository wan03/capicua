import { has, hi, isDouble, lo, other, type Tile } from './tiles.ts';

/**
 * The layout is a root tile with arms growing from it. Arms 0 and 1 are the two ends of the line.
 * Arms 2 and 3 grow from the spinner (the first double), in games that have one.
 */
export type ArmIndex = 0 | 1 | 2 | 3;
export type Layout = 'line' | 'spinner' | 'sniff';

export interface Placed {
  tile: Tile;
  /** The side joined to the layout, and the side facing out. */
  inner: number;
  outer: number;
}

export interface Board {
  root: Tile | null;
  arms: [Placed[], Placed[], Placed[], Placed[]];
  /** Where the first double lies: arm -1 is the root. Only set in spinner layouts. */
  spinner: { arm: -1 | 0 | 1; index: number; pip: number } | null;
}

export const emptyBoard = (): Board => ({ root: null, arms: [[], [], [], []], spinner: null });

export const cloneBoard = (b: Board): Board => ({
  root: b.root,
  arms: [[...b.arms[0]], [...b.arms[1]], [...b.arms[2]], [...b.arms[3]]],
  spinner: b.spinner && { ...b.spinner },
});

export const tileCount = (b: Board): number =>
  b.root === null ? 0 : 1 + b.arms.reduce((n, a) => n + a.length, 0);

export const boardTiles = (b: Board): Tile[] =>
  b.root === null ? [] : [b.root, ...b.arms.flatMap((a) => a.map((p) => p.tile))];

/** The number showing at the end of an arm, or null when that arm is not open for play. */
export function endValue(b: Board, arm: ArmIndex): number | null {
  if (b.root === null) return null;
  const last = b.arms[arm].at(-1);
  if (last) return last.outer;
  if (arm === 0) return lo(b.root);
  if (arm === 1) return hi(b.root);
  return spinnerCovered(b) ? b.spinner!.pip : null;
}

/** True once a tile has been played against both long sides of the spinner. */
export function spinnerCovered(b: Board): boolean {
  const s = b.spinner;
  if (!s) return false;
  if (s.arm === -1) return b.arms[0].length > 0 && b.arms[1].length > 0;
  // Inside an arm, the inner side is always covered; the outer side is once another tile follows.
  return b.arms[s.arm].length > s.index + 1;
}

export function openEnds(b: Board): { arm: ArmIndex; value: number }[] {
  const out: { arm: ArmIndex; value: number }[] = [];
  for (const arm of [0, 1, 2, 3] as const) {
    const value = endValue(b, arm);
    if (value !== null) out.push({ arm, value });
  }
  return out;
}

/** Arms where the tile may be played. Any tile may open an empty board, on arm 0. */
export function armsFor(b: Board, t: Tile): ArmIndex[] {
  if (b.root === null) return [0];
  return openEnds(b)
    .filter((e) => has(t, e.value))
    .map((e) => e.arm);
}

export function place(b: Board, t: Tile, arm: ArmIndex, layout: Layout): void {
  const first = b.root === null;
  if (first) {
    b.root = t;
  } else {
    const inner = endValue(b, arm);
    if (inner === null || !has(t, inner)) throw new Error('tile does not fit');
    b.arms[arm].push({ tile: t, inner, outer: other(t, inner) });
  }
  if (layout !== 'line' && !b.spinner && isDouble(t)) {
    b.spinner = first
      ? { arm: -1, index: 0, pip: lo(t) }
      : { arm: arm as 0 | 1, index: b.arms[arm].length - 1, pip: lo(t) };
  }
}

/** The total of the open ends, as counted by the Fives family of games. */
export function endTotal(b: Board, layout: Layout): number {
  if (b.root === null) return 0;
  const [left, right, up, down] = b.arms;
  const s = b.spinner;
  const sniffAt = (arm: number, index: number) =>
    layout === 'sniff' && s !== null && s.arm === arm && s.index === index;
  let total = 0;

  if (!left.length && !right.length) {
    // A lone double shows both halves once; a lone sniff is counted below by its open tips.
    if (!sniffAt(-1, 0)) total += lo(b.root) + hi(b.root);
  } else {
    for (const [arm, tiles] of [left, right].entries()) {
      const last = tiles.at(-1);
      if (last) {
        if (!sniffAt(arm, tiles.length - 1)) total += last.outer * (isDouble(last.tile) ? 2 : 1);
      } else if (isDouble(b.root)) {
        if (!sniffAt(-1, 0)) total += 2 * lo(b.root);
      } else {
        total += arm === 0 ? lo(b.root) : hi(b.root);
      }
    }
  }
  for (const tiles of [up, down]) {
    const last = tiles.at(-1);
    if (last) total += last.outer * (isDouble(last.tile) ? 2 : 1);
    else if (layout === 'sniff' && s) total += s.pip;
  }
  return total;
}
