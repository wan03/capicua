import {
  armsFor, cloneBoard, emptyBoard, endTotal, endValue, openEnds, place, tileCount,
  type ArmIndex, type Board,
} from './board.ts';
import type { LeadRule, Rules } from './rules.ts';
import { fullSet, has, isDouble, lo, pips, shuffle, sumPips, type Rand, type Tile } from './tiles.ts';

export type Move =
  /** `slam` is only for show: the tile is brought down hard, and everyone sees it. */
  | { t: 'play'; tile: Tile; arm: ArmIndex; slam?: boolean }
  | { t: 'draw' }
  | { t: 'cede' };

export type ScoreKind =
  | 'hand' | 'ends' | 'out' | 'capicua' | 'chuchazo' | 'doubleOut' | 'paseCorrido' | 'paseSalida' | 'pass'
  | 'firstHand' | 'penalty';

export type GameEvent =
  | { t: 'deal'; hand: number; leader: number }
  | { t: 'redeal'; seat: number }
  | { t: 'cede'; seat: number; to: number }
  | { t: 'play'; seat: number; tile: Tile; arm: ArmIndex; slam?: boolean }
  /** `tile` is null for everyone except the player who drew it. */
  | { t: 'draw'; seat: number; tile: Tile | null }
  | { t: 'pass'; seat: number }
  /** `paid` is false when a rule such as an exact target stopped the points from counting. */
  | { t: 'score'; side: number; points: number; kind: ScoreKind; paid: boolean }
  | { t: 'handEnd'; result: HandResult }
  | { t: 'matchEnd'; winner: number; shutout: boolean };

export interface HandResult {
  how: 'out' | 'blocked' | 'target';
  /** Seat that won the hand, or null for a tie. */
  seat: number | null;
  side: number | null;
  /** Special ways of going out. */
  bothEnds: boolean;
  keyBone: boolean;
  /** Points added during this hand, per side, including those scored in play. */
  gained: number[];
  hands: Tile[][];
}

export type Phase = 'play' | 'handOver' | 'matchOver';

export interface State {
  rules: Rules;
  phase: Phase;
  hand: number;
  board: Board;
  hands: Tile[][];
  boneyard: Tile[];
  turn: number;
  leader: number;
  /** Last seat to place a tile this hand. */
  lastPlayer: number | null;
  passes: number;
  scores: number[];
  handsWon: number[];
  /** Scores when this hand began. */
  before: number[];
  /** Numbers each seat has shown they do not hold, as a bit mask. Public knowledge. */
  voids: number[];
  /** Tiles each seat has placed this hand, oldest first. Public knowledge. */
  played: Tile[][];
  canCede: boolean;
  /** The tile the rules require as the opening tile of this hand. */
  forced: Tile | null;
  stake: number;
  passPaid: boolean;
  result: HandResult | null;
  winner: number | null;
}

export class IllegalMove extends Error {}

export const sideOf = (r: Rules, seat: number): number => (r.teams ? seat % 2 : seat);
export const sideCount = (r: Rules): number => (r.teams ? 2 : r.players);
const next = (r: Rules, seat: number): number => (seat + 1) % r.players;
const seatsOf = (r: Rules, side: number): number[] =>
  [...Array(r.players).keys()].filter((s) => sideOf(r, s) === side);

export function createMatch(rules: Rules, rand: Rand): { state: State; events: GameEvent[] } {
  const zeros = () => Array<number>(sideCount(rules)).fill(0);
  const state: State = {
    rules, phase: 'handOver', hand: 0, board: emptyBoard(), hands: [], boneyard: [],
    turn: 0, leader: 0, lastPlayer: null, passes: 0, scores: zeros(), handsWon: zeros(), before: zeros(),
    voids: Array<number>(rules.players).fill(0), played: Array.from({ length: rules.players }, () => []), canCede: false, forced: null, stake: 1, passPaid: false, result: null, winner: null,
  };
  return startHand(state, rand);
}

/** Deals the next hand. */
export function startHand(prev: State, rand: Rand): { state: State; events: GameEvent[] } {
  if (prev.phase !== 'handOver') throw new IllegalMove('hand still in play');
  const s = cloneState(prev);
  const r = s.rules;
  const events: GameEvent[] = [];
  for (;;) {
    const deck = shuffle(fullSet(r.maxPip), rand);
    s.hands = Array.from({ length: r.players }, () => deck.splice(0, r.handSize));
    s.boneyard = deck;
    const loaded = r.redealDoubles
      ? s.hands.findIndex((h) => h.filter(isDouble).length >= r.redealDoubles)
      : -1;
    if (loaded < 0) break;
    events.push({ t: 'redeal', seat: loaded });
  }
  const rule = leadRule(prev);
  s.leader = leadSeat(prev, s.hands, rule, rand);
  s.hand++;
  s.phase = 'play';
  s.board = emptyBoard();
  s.turn = s.leader;
  s.lastPlayer = null;
  s.passes = 0;
  s.before = [...s.scores];
  s.voids = Array<number>(r.players).fill(0);
  s.played = Array.from({ length: r.players }, () => []);
  s.canCede = r.cedeLead && r.teams && rule !== 'highestDouble';
  s.forced = rule === 'highestDouble' ? forcedLead(s.hands).tile : null;
  s.result = null;
  events.push({ t: 'deal', hand: s.hand, leader: s.leader });
  return { state: s, events };
}

function leadRule(prev: State): LeadRule {
  const r = prev.rules;
  if (!prev.result) return r.firstLead;
  if (prev.result.seat === null) return r.tieLead;
  // Losing a hand in the Jamaican game wipes both scores, and the double six leads again.
  if (r.goal === 'streak' && r.streakReset === 'both' && prev.scores.every((x) => x === 0)) return 'highestDouble';
  return prev.result.how === 'blocked' ? r.blockedLead : r.winLead;
}

function leadSeat(prev: State, hands: Tile[][], rule: LeadRule, rand: Rand): number {
  const r = prev.rules;
  switch (rule) {
    case 'highestDouble': return forcedLead(hands).seat;
    case 'random': return rand(r.players);
    case 'rotate': return next(r, prev.leader);
    case 'same': return prev.leader;
    case 'winner': return prev.result!.seat!;
    case 'otherTeam': {
      // The lowest hand on the team that did not lead the tied hand.
      const seats = seatsOf(r, sideOf(r, next(r, prev.leader)));
      return lowest(prev.result!.hands, seats)[0]!;
    }
  }
}

/** Holder of the highest double, or of the heaviest tile when nobody was dealt a double. */
function forcedLead(hands: Tile[][]): { seat: number; tile: Tile } {
  let best = { seat: 0, tile: -1, rank: -1 };
  hands.forEach((h, seat) => {
    for (const t of h) {
      const rank = isDouble(t) ? 1000 + lo(t) : pips(t) * 10 + (t % 10);
      if (rank > best.rank) best = { seat, tile: t, rank };
    }
  });
  return best;
}

const lowest = (hands: Tile[][], seats: number[]): number[] => {
  const min = Math.min(...seats.map((x) => sumPips(hands[x]!)));
  return seats.filter((x) => sumPips(hands[x]!) === min);
};

const drawable = (s: State): number =>
  s.rules.draw === 'none' ? 0 : Math.max(0, s.boneyard.length - s.rules.reserve);

const canPlay = (s: State, seat: number): boolean => s.hands[seat]!.some((t) => armsFor(s.board, t).length > 0);

export function legalMoves(s: State, seat: number): Move[] {
  if (s.phase !== 'play' || s.turn !== seat) return [];
  const opening = tileCount(s.board) === 0;
  const tiles = opening && s.forced !== null ? [s.forced] : s.hands[seat]!;
  const moves: Move[] = tiles.flatMap((tile) =>
    armsFor(s.board, tile).map((arm): Move => ({ t: 'play', tile, arm })),
  );
  if (!opening && s.rules.draw === 'optional' && drawable(s) > 0) moves.push({ t: 'draw' });
  if (opening && s.canCede) moves.push({ t: 'cede' });
  return moves;
}

const sameMove = (a: Move, b: Move): boolean =>
  a.t === b.t && (a.t !== 'play' || (b.t === 'play' && a.tile === b.tile && a.arm === b.arm));

export const isLegal = (s: State, seat: number, m: Move): boolean => legalMoves(s, seat).some((x) => sameMove(x, m));

/** Plays a move, then every forced draw and pass that follows it. The input state is not changed. */
export function applyMove(prev: State, seat: number, move: Move): { state: State; events: GameEvent[] } {
  if (!isLegal(prev, seat, move)) throw new IllegalMove('illegal move');
  const s = cloneState(prev);
  const events: GameEvent[] = [];
  if (move.t === 'cede') {
    s.canCede = false;
    s.leader = s.turn = (seat + 2) % s.rules.players;
    events.push({ t: 'cede', seat, to: s.turn });
  } else if (move.t === 'draw') {
    drawTile(s, events);
    s.voids[seat] = 0;
  } else {
    playTile(s, seat, move.tile, move.arm, events);
    const played = events.find((e) => e.t === 'play');
    if (move.slam && played) played.slam = true;
  }
  return { state: s, events };
}

function drawTile(s: State, events: GameEvent[]): Tile {
  const t = s.boneyard.pop()!;
  s.hands[s.turn]!.push(t);
  events.push({ t: 'draw', seat: s.turn, tile: t });
  return t;
}

function playTile(s: State, seat: number, t: Tile, arm: ArmIndex, events: GameEvent[]): void {
  const r = s.rules;
  const side = sideOf(r, seat);
  const placed = tileCount(s.board);
  const finish = describeFinish(s, t);

  s.hands[seat] = s.hands[seat]!.filter((x) => x !== t);
  s.played[seat]!.push(t);
  events.push({ t: 'play', seat, tile: t, arm });
  if (r.players === 4 && placed > 0) {
    if (s.passes === 3 && s.lastPlayer === seat) award(s, events, side, r.paseCorrido, 'paseCorrido');
    if (s.passes === 1 && placed === 1) award(s, events, sideOf(r, s.leader), r.paseSalida, 'paseSalida');
  }
  place(s.board, t, arm, r.layout);
  s.lastPlayer = seat;
  s.passes = 0;
  s.canCede = false;

  const mates = r.handEnd === 'teamOut' ? seatsOf(r, side) : [seat];
  const out = mates.every((x) => s.hands[x]!.length === 0);

  const ends = inPlayPoints(r, endTotal(s.board, r.layout));
  const bonus = out ? r.outBonus : 0;
  // Going out and the ends are scored together, so an exact target accepts or refuses both.
  const fits = !r.exact || s.scores[side]! + ends + bonus <= r.target;
  award(s, events, side, ends, 'ends', fits);
  award(s, events, side, bonus, 'out', fits);
  if (r.winCheck === 'immediate' && reached(s, side) && s.scores.every((x, i) => i === side || x < s.scores[side]!)) return endHand(s, events, 'target', seat, finish);

  if (out) return endHand(s, events, 'out', seat, finish);
  s.turn = next(r, seat);
  advance(s, events);
}

export function inPlayPoints(r: Rules, total: number): number {
  const fives = total % 5 === 0 ? total : 0;
  if (r.inPlay === 'fives') return fives;
  if (r.inPlay === 'fivesThrees') return fives / 5 + (total % 3 === 0 ? total / 3 : 0);
  return 0;
}

/** Moves the turn on to the next player with a choice to make, or ends a blocked hand. */
function advance(s: State, events: GameEvent[]): void {
  const r = s.rules;
  for (;;) {
    const seat = s.turn;
    if (s.hands[seat]!.length === 0) {
      s.turn = next(r, seat);
      continue;
    }
    if (canPlay(s, seat)) {
      if (s.passes > 0 && s.lastPlayer !== null) payPasses(s, events);
      return;
    }
    const missing = openEnds(s.board).reduce((m, e) => m | (1 << e.value), 0);
    if (drawable(s) > 0) {
      drawTile(s, events);
      s.voids[seat] = canPlay(s, seat) ? 0 : missing;
      continue;
    }
    s.voids[seat]! |= missing;
    if (!s.hands.some((_, x) => canPlay(s, x))) {
      payPasses(s, events, true);
      return endHand(s, events, 'blocked', null, null);
    }
    events.push({ t: 'pass', seat });
    s.passes++;
    s.turn = next(r, seat);
  }
}

/** Pays for the run of passes just made. The first opponent pays once, the second (after three passes) again. */
function payPasses(s: State, events: GameEvent[], blocked = false): void {
  const r = s.rules;
  const everyone = blocked || s.passes === 3;
  // Where a run of three has its own bonus, that one is paid when the player plays again.
  if (everyone && !blocked && r.paseCorrido) return;
  for (let i = everyone && !r.paseCorrido ? 2 : 1; i > 0; i--) {
    const points = s.passPaid ? r.passNext : r.passFirst;
    if (!points) return;
    s.passPaid = true;
    award(s, events, sideOf(r, s.lastPlayer!), points, 'pass');
  }
}

const isBonus = (k: ScoreKind): boolean => k !== 'hand' && k !== 'ends' && k !== 'out' && k !== 'penalty';

function award(s: State, events: GameEvent[], side: number, points: number, kind: ScoreKind, allowed = true): void {
  if (points === 0) return;
  const { target, exact, bonusCanWin } = s.rules;
  const after = s.scores[side]! + points;
  const paid = allowed && !(exact && after > target) && !(isBonus(kind) && !bonusCanWin && after >= target);
  if (paid) s.scores[side] = after;
  events.push({ t: 'score', side, points, kind, paid });
}

const reached = (s: State, side: number): boolean =>
  s.rules.exact ? s.scores[side] === s.rules.target : s.scores[side]! >= s.rules.target;

interface Finish { double: boolean; distinct: boolean; sameEnds: boolean; keyBone: boolean; blank: boolean }

/** What would be special about going out with this tile on the layout as it stands. */
function describeFinish(s: State, t: Tile): Finish {
  const a = endValue(s.board, 0);
  const b = endValue(s.board, 1);
  const fitsBoth = a !== null && b !== null && has(t, a) && has(t, b);
  const distinct = fitsBoth && a !== b;
  const playable = s.hands.flat().filter((x) => armsFor(s.board, x).length > 0).length;
  return { double: isDouble(t), distinct, sameEnds: fitsBoth && a === b, keyBone: distinct && playable === 1, blank: t === 0 };
}

function roundPoints(r: Rules, n: number): number {
  if (r.rounding === 'nearest5') return Math.round(n / 5) * 5;
  if (r.rounding === 'down5') return Math.floor(n / 5) * 5;
  if (r.rounding === 'down10') return Math.floor(n / 10) * 10;
  return n;
}

function blockedWinner(s: State): number | null {
  const r = s.rules;
  const all = [...Array(r.players).keys()];
  const sideTotal = (side: number) => sumPips(seatsOf(r, side).flatMap((x) => s.hands[x]!));
  const blocker = s.lastPlayer!;
  const nonBlocker = next(r, blocker);

  if (r.blockedBy === 'team') {
    const totals = Array.from({ length: sideCount(r) }, (_, i) => sideTotal(i));
    const min = Math.min(...totals);
    if (totals.filter((x) => x === min).length === 1) return lowest(s.hands, seatsOf(r, totals.indexOf(min)))[0]!;
  } else {
    const best = lowest(s.hands, r.blockedBy === 'player' ? all : [blocker, nonBlocker]);
    if (best.every((x) => sideOf(r, x) === sideOf(r, best[0]!))) return best[0]!;
  }
  switch (r.blockedTie) {
    case 'starter': return lowest(s.hands, seatsOf(r, sideOf(r, s.leader)))[0]!;
    case 'blocker': return blocker;
    case 'nonBlocker': return lowest(s.hands, seatsOf(r, sideOf(r, nonBlocker)))[0]!;
    default: return null;
  }
}

function endHand(s: State, events: GameEvent[], how: HandResult['how'], outSeat: number | null, f: Finish | null): void {
  const r = s.rules;
  const seat = how === 'blocked' ? blockedWinner(s) : outSeat;
  const side = seat === null ? null : sideOf(r, seat);
  const out = how === 'out';

  if (how !== 'target') {
    if (side !== null) {
      s.handsWon[side]!++;
      if (r.handScore === 'units') scoreUnits(s, events, side, out ? f : null);
      else scorePips(s, events, side);
    } else if (r.blockedTie === 'split') {
      splitTie(s, events);
    }
    if (r.handScore === 'ownPenalty') {
      s.hands.forEach((h, x) => award(s, events, sideOf(r, x), -roundPoints(r, sumPips(h)), 'penalty'));
    }
    if (out && side !== null && f) {
      if (!f.double && (f.distinct || (f.sameEnds && r.capicuaSameEnds))) award(s, events, side, r.capicua, 'capicua');
      if (f.double) award(s, events, side, r.doubleOut, 'doubleOut');
      if (f.blank) award(s, events, side, r.chuchazo, 'chuchazo');
      award(s, events, side, r.firstHands[s.hand - 1] ?? 0, 'firstHand');
    }
    s.stake = side === null ? r.tieStake : 1;
  }

  s.result = {
    how, seat, side,
    bothEnds: out && !!f && (f.distinct || f.sameEnds),
    keyBone: out && !!f && f.keyBone,
    gained: s.scores.map((x, i) => x - s.before[i]!),
    hands: s.hands.map((h) => [...h]),
  };
  events.push({ t: 'handEnd', result: s.result });

  const top = Math.max(...s.scores);
  const leaders = s.scores.flatMap((x, i) => (x === top ? [i] : []));
  // Two players level on an exact target cannot score again, so the next hand one of them wins decides.
  const level = r.exact && leaders.length > 1 && leaders.every((x) => s.before[x] === top);
  if (top >= r.target && (leaders.length === 1 || (level && side !== null && leaders.includes(side)))) {
    const winner = leaders.length === 1 ? leaders[0]! : side!;
    const beaten = r.goal === 'streak' ? s.handsWon : s.scores;
    s.phase = 'matchOver';
    s.winner = winner;
    events.push({ t: 'matchEnd', winner, shutout: beaten.every((x, i) => i === winner || x <= 0) });
  } else {
    s.phase = 'handOver';
  }
}

function scorePips(s: State, events: GameEvent[], side: number): void {
  const r = s.rules;
  const own = sumPips(seatsOf(r, side).flatMap((x) => s.hands[x]!));
  const all = sumPips(s.hands.flat());
  const points =
    r.handScore === 'all' ? all
    : r.handScore === 'losers' ? all - own
    : r.handScore === 'losersMinusOwn' ? Math.max(0, all - 2 * own)
    : 0;
  award(s, events, side, roundPoints(r, points), 'hand');
}

/** Three-handed All Fives: two players tied for lowest share the third player's pips. */
function splitTie(s: State, events: GameEvent[]): void {
  const tied = lowest(s.hands, [...Array(s.rules.players).keys()]);
  const rest = sumPips(s.hands.filter((_, x) => !tied.includes(x)).flat());
  for (const x of tied) award(s, events, sideOf(s.rules, x), roundPoints(s.rules, rest / tied.length), 'hand');
}

function scoreUnits(s: State, events: GameEvent[], side: number, f: Finish | null): void {
  const r = s.rules;
  const index = !f ? 0 : f.double ? (f.sameEnds ? 3 : 1) : f.distinct ? 2 : 0;
  const base = f ? r.units[index]! + (r.keyBone && f.keyBone ? 1 : 0) : 1;
  const points = base * s.stake;
  if (r.goal === 'points') return award(s, events, side, points, 'hand');
  const broken = s.scores.some((x, i) => i !== side && x > 0);
  s.scores = s.scores.map((x, i) => (i === side ? x : 0));
  award(s, events, side, points, 'hand', !(broken && r.streakReset === 'both'));
}

export function cloneState(s: State): State {
  return {
    ...s,
    board: cloneBoard(s.board),
    hands: s.hands.map((h) => [...h]),
    boneyard: [...s.boneyard],
    scores: [...s.scores],
    handsWon: [...s.handsWon],
    before: [...s.before],
    voids: [...s.voids],
    // Matches saved before this was recorded do not have it.
    played: s.hands.map((_, i) => [...(s.played?.[i] ?? [])]),
  };
}

/** Everything one player is allowed to know. This is the only form of the state a client or bot sees. */
export interface View {
  seat: number;
  rules: Rules;
  phase: Phase;
  handNumber: number;
  board: Board;
  mine: Tile[];
  counts: number[];
  boneyard: number;
  turn: number;
  leader: number;
  lastPlayer: number | null;
  passes: number;
  scores: number[];
  handsWon: number[];
  voids: number[];
  played: Tile[][];
  stake: number;
  legal: Move[];
  /** Holds every hand, face up, once the hand is over. */
  result: HandResult | null;
  winner: number | null;
}

export function viewFor(s: State, seat: number): View {
  return {
    seat, rules: s.rules, phase: s.phase, handNumber: s.hand, board: cloneBoard(s.board),
    mine: [...(s.hands[seat] ?? [])], counts: s.hands.map((h) => h.length), boneyard: s.boneyard.length,
    turn: s.turn, leader: s.leader, lastPlayer: s.lastPlayer, passes: s.passes,
    scores: [...s.scores], handsWon: [...s.handsWon], voids: [...s.voids], stake: s.stake,
    played: s.hands.map((_, i) => [...(s.played?.[i] ?? [])]),
    legal: legalMoves(s, seat), result: s.result, winner: s.winner,
  };
}

/** Hides what other players drew. */
export const redact = (events: readonly GameEvent[], seat: number): GameEvent[] =>
  events.map((e) => (e.t === 'draw' && e.seat !== seat ? { ...e, tile: null } : e));
