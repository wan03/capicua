import {
  buildRules, createMatch, place, seededRand, tile,
  type ArmIndex, type GameEvent, type GameId, type Overrides, type State, type Tile,
} from '../src/index.ts';

/** Reads tiles written as "34 66 01". */
export const T = (s: string): Tile[] =>
  s.trim() === '' ? [] : s.trim().split(/\s+/).map((x) => tile(Number(x[0]), Number(x[1])));
export const t1 = (s: string): Tile => T(s)[0]!;

interface Rig {
  game: GameId;
  players?: number;
  options?: Overrides;
  hands: string[];
  /** Tiles already down, as "tile@arm". */
  board?: string;
  boneyard?: string;
  turn?: number;
  leader?: number;
  last?: number;
  scores?: number[];
  hand?: number;
  stake?: number;
}

/** Builds a position by hand so a rule can be tested on its own. */
export function rig(o: Rig): State {
  const rules = buildRules(o.game, o.players, o.options);
  const { state } = createMatch(rules, seededRand(1));
  const base = createMatch(rules, seededRand(1)).state;
  base.board = { root: null, arms: [[], [], [], []], spinner: null };
  for (const item of (o.board ?? '').split(/\s+/).filter(Boolean)) {
    const [t, arm] = item.split('@');
    place(base.board, t1(t!), Number(arm ?? 0) as ArmIndex, rules.layout);
  }
  return {
    ...state, ...base,
    hands: o.hands.map(T), boneyard: T(o.boneyard ?? ''),
    turn: o.turn ?? 0, leader: o.leader ?? 0, lastPlayer: o.last ?? (o.board ? rules.players - 1 : null),
    scores: o.scores ?? state.scores, before: o.scores ?? state.scores,
    hand: o.hand ?? 9, stake: o.stake ?? 1, forced: null, canCede: false,
  };
}

export const scored = (events: GameEvent[]) =>
  events.flatMap((e) => (e.t === 'score' ? [`${e.kind}:${e.side}:${e.points}${e.paid ? '' : ':unpaid'}`] : []));
