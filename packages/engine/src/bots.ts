import { armsFor, boardTiles, cloneBoard, endTotal, openEnds, place, type Board } from './board.ts';
import { inPlayPoints, sideOf, type Move, type View } from './game.ts';
import { fullSet, has, hi, isDouble, lo, pips, type Rand, type Tile } from './tiles.ts';

export type BotLevel = 'easy' | 'normal';

/** Picks a move from what the player can see. A bot is given a View, so it has no way to peek. */
export function chooseMove(v: View, level: BotLevel, rand: Rand): Move {
  const plays = v.legal.filter((m) => m.t === 'play');
  if (plays.length === 0) {
    const only = v.legal[0];
    if (!only) throw new Error('no legal move');
    return only;
  }
  if (level === 'easy') return plays[rand(plays.length)]!;

  const seen = new Set([...boardTiles(v.board), ...v.mine]);
  const unseen = fullSet(v.rules.maxPip).filter((t) => !seen.has(t));
  let best: Move[] = [];
  let bestScore = -Infinity;
  for (const m of plays) {
    const score = evaluate(v, m.tile, m.arm, unseen);
    if (score > bestScore + 1e-9) [best, bestScore] = [[m], score];
    else if (score > bestScore - 1e-9) best.push(m);
  }
  return best[rand(best.length)]!;
}

function evaluate(v: View, t: Tile, arm: 0 | 1 | 2 | 3, unseen: Tile[]): number {
  const r = v.rules;
  const board: Board = cloneBoard(v.board);
  place(board, t, arm, r.layout);
  const rest = v.mine.filter((x) => x !== t);
  if (rest.length === 0) return 1000;

  // Shed weight, and get rid of doubles while they can still be played.
  let score = pips(t) * (r.handScore === 'units' ? 0.05 : 0.25) + (isDouble(t) ? 3 : 0);

  if (r.inPlay !== 'none') {
    const scale = r.inPlay === 'fives' ? 1 : 4;
    score += inPlayPoints(r, endTotal(board, r.layout)) * scale;
    // What the best reply among unseen tiles could score, softened because it may not be held.
    let threat = 0;
    for (const u of unseen) {
      for (const a of armsFor(board, u)) {
        const after = cloneBoard(board);
        place(after, u, a, r.layout);
        threat += inPlayPoints(r, endTotal(after, r.layout)) * scale;
      }
    }
    score -= (threat / Math.max(1, unseen.length)) * 0.8;
  }

  // Keep the ends on numbers this hand can still answer, and keep a variety of numbers.
  const ends = openEnds(board).map((e) => e.value);
  score += 1.6 * Math.min(4, rest.filter((x) => ends.some((n) => has(x, n))).length);
  score += 0.5 * new Set(rest.flatMap((x) => [lo(x), hi(x)])).size;

  // Leave opponents without a play, and the partner with one.
  const mask = ends.reduce((m, n) => m | (1 << n), 0);
  const chanceStuck = (seat: number): number => {
    const live = unseen.filter((u) => ends.some((n) => has(u, n) && !(v.voids[seat]! & (1 << n)))
      && !(v.voids[seat]! & (1 << lo(u))) && !(v.voids[seat]! & (1 << hi(u))));
    if ((v.voids[seat]! & mask) === mask || live.length === 0) return 1;
    return Math.pow(1 - live.length / Math.max(live.length, unseen.length), v.counts[seat]!);
  };
  const me = sideOf(r, v.seat);
  for (let step = 1; step < r.players; step++) {
    const seat = (v.seat + step) % r.players;
    const count = v.counts[seat]!;
    if (count === 0) continue;
    const urgency = (step === 1 ? 5 : 2.5) * (count <= 2 ? 2 : 1);
    score += chanceStuck(seat) * (sideOf(r, seat) === me ? -urgency * 0.8 : urgency);
  }
  return score;
}

/** Bots have style too: they slam the tile that wins the hand, and now and then another one. */
export const withStyle = (v: View, move: Move, rand: Rand): Move =>
  move.t === 'play' && (v.mine.length === 1 || rand(12) === 0) ? { ...move, slam: true } : move;
