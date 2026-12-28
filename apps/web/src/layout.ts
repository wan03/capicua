import { hi, isDouble, lo, type ArmIndex, type Board, type Tile } from '@capicua/engine';

/**
 * Turns a board into positions on screen. One unit is half a tile, so a tile is 1 x 2.
 * A plain line snakes: one end works its way down, the other up. With a spinner, each of the
 * four arms keeps to its own quarter of the table, like a pinwheel, so arms can never collide.
 */
export interface Spot {
  tile: Tile;
  /** Centre of the tile. */
  x: number;
  y: number;
  /** Clockwise turn in degrees, for a tile drawn upright with `first` on top. */
  angle: number;
  first: number;
  second: number;
  arm: ArmIndex | -1;
}

type Dir = 0 | 1 | 2 | 3; // right, down, left, up
const STEP = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
interface Link { tile: Tile; inner: number; outer: number; arm: ArmIndex | -1 }

/** Lays one arm out in its own frame: it sets off to the right and may only bend downwards. */
function walk(links: Link[], startX: number, limit: number, inside: number): Omit<Spot, 'arm'>[] {
  const out: Omit<Spot, 'arm'>[] = [];
  let x = startX;
  let y = 0;
  let dir: Dir = 0;
  let row: 0 | 2 = 0;
  let leg = 0;
  let lastDouble = false;
  for (const { tile, inner, outer } of links) {
    const dbl = isDouble(tile);
    const len = dbl ? 1 : 2;
    if (dir !== 1) {
      const end = x + STEP[dir][0] * len;
      // Bend only once there is room for the row that comes back.
      if (row === 0 ? end > limit && x >= inside + 2 : end < inside) {
        // Hang the next tile under the last half of the row.
        x -= STEP[dir][0] * 0.5;
        y += lastDouble ? 1 : 0.5;
        dir = 1;
        leg = 0;
      }
    } else if (leg >= 2 && !dbl) {
      // Start a new row, its first half under the column.
      row = row === 0 ? 2 : 0;
      dir = row;
      y += 0.5;
      x -= STEP[dir][0] * 0.5;
    }
    const [dx, dy] = STEP[dir];
    const travel = [-90, 0, 90, 180][dir]!;
    out.push({ tile, x: x + (dx * len) / 2, y: y + (dy * len) / 2, angle: travel + (dbl ? 90 : 0), first: inner, second: outer });
    x += dx * len;
    y += dy * len;
    if (dir === 1) leg += len;
    lastDouble = dbl;
  }
  return out;
}

const turn = (s: Omit<Spot, 'arm'>, quarter: number): Omit<Spot, 'arm'> => {
  let { x, y } = s;
  for (let i = 0; i < quarter; i++) [x, y] = [-y, x];
  return { ...s, x, y, angle: s.angle + 90 * quarter };
};

export function layoutBoard(b: Board, width: number, height = width): Spot[] {
  if (b.root === null) return [];
  const chain = (arm: ArmIndex): Link[] => b.arms[arm].map((p) => ({ ...p, arm }));
  const put = (links: Link[], start: number, limit: number, inside: number, quarter: number): Spot[] =>
    walk(links, start, limit, inside).map((s, i) => ({ ...turn(s, quarter), arm: links[i]!.arm }));

  if (!b.spinner) {
    const dbl = isDouble(b.root);
    const centre: Spot = { tile: b.root, x: 0, y: 0, angle: dbl ? 0 : -90, first: lo(b.root), second: hi(b.root), arm: -1 };
    const half = width / 2;
    const start = dbl ? 0.5 : 1;
    return [centre, ...put(chain(1), start, half, -half, 0), ...put(chain(0), start, half, -half, 2)];
  }

  // Put the spinner in the middle and re-thread the line through it.
  const { arm, index, pip } = b.spinner;
  let right = chain(1);
  let left = chain(0);
  let centreArm: Spot['arm'] = -1;
  if (arm !== -1) {
    const own = chain(arm);
    const flip = (l: Link): Link => ({ ...l, inner: l.outer, outer: l.inner });
    const before = own.slice(0, index).reverse().map(flip);
    const rootInner = arm === 1 ? hi(b.root) : lo(b.root);
    const rootOuter = arm === 1 ? lo(b.root) : hi(b.root);
    const back: Link[] = [...before, { tile: b.root, inner: rootInner, outer: rootOuter, arm: -1 }, ...chain(arm === 1 ? 0 : 1)];
    const on = own.slice(index + 1);
    [right, left] = arm === 1 ? [on, back] : [back, on];
    centreArm = arm;
  }
  const centre: Spot = { tile: pip * 11, x: 0, y: 0, angle: 0, first: pip, second: pip, arm: centreArm };
  const w = width / 2;
  const h = height / 2;
  const clear = 1.5;
  return [
    centre,
    ...put(right, 0.5, w, clear, 0),
    ...put(chain(3), 1, h, clear, 1),
    ...put(left, 0.5, w, clear, 2),
    ...put(chain(2), 1, h, clear, 3),
  ];
}

export interface Box { x: number; y: number; w: number; h: number }
const upright = (s: Spot): boolean => Math.abs(s.angle % 180) === 0;
export const rect = (s: Spot): Box => {
  const [w, h] = upright(s) ? [1, 2] : [2, 1];
  return { x: s.x - w / 2, y: s.y - h / 2, w, h };
};

export function bounds(spots: Spot[]): Box {
  if (!spots.length) return { x: -1, y: -1, w: 2, h: 2 };
  const r = spots.map(rect);
  const x = Math.min(...r.map((b) => b.x));
  const y = Math.min(...r.map((b) => b.y));
  return { x, y, w: Math.max(...r.map((b) => b.x + b.w)) - x, h: Math.max(...r.map((b) => b.y + b.h)) - y };
}

export interface Fit { width: number; height: number; unit: number }

/** Finds the bend width that shows the board largest. Keeps the old width unless a new one is clearly better. */
export function fitBoard(b: Board, areaW: number, areaH: number, maxUnit: number, old?: Fit): Fit {
  const pad = 1.2; // room for the tile about to be played
  const measure = (width: number): Fit => {
    const height = b.spinner ? Math.max(8, (width * areaH) / areaW) : width;
    const box = bounds(layoutBoard(b, width, height));
    return { width, height, unit: Math.min(maxUnit, areaW / (box.w + pad * 2), areaH / (box.h + pad * 2)) };
  };
  let best = measure(8);
  for (let w = 9; w <= 40; w++) {
    const f = measure(w);
    if (f.unit > best.unit + 0.01) best = f;
  }
  if (old) {
    const kept = measure(old.width);
    if (kept.unit >= best.unit * 0.88) return kept;
  }
  return best;
}
