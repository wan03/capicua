import type { Layout } from './board.ts';

export type LeadRule = 'winner' | 'rotate' | 'same' | 'highestDouble' | 'random' | 'otherTeam';

/** Every rule the engine knows, as flat data. A game is one filled-in copy of this. */
export interface Rules {
  players: 2 | 3 | 4;
  /** Seats 0+2 against 1+3. */
  teams: boolean;
  direction: 'ccw' | 'cw';
  maxPip: 6 | 9;
  handSize: number;
  /** forced: draw only when unable to play. optional: may also draw while able to play. */
  draw: 'none' | 'forced' | 'optional';
  /** Tiles at the bottom of the boneyard that are never drawn. */
  reserve: 0 | 1 | 2;
  layout: Layout;
  /** Deal again when someone holds this many doubles. 0 is off. */
  redealDoubles: 0 | 4 | 5;

  /** highestDouble: its holder must lead it. random: drawn by lot, any tile. */
  firstLead: 'highestDouble' | 'random';
  winLead: LeadRule;
  blockedLead: LeadRule;
  tieLead: LeadRule;
  /** The player due to lead may hand the lead to their partner. */
  cedeLead: boolean;

  inPlay: 'none' | 'fives' | 'fivesThrees';
  /** teamOut: the hand goes on until both partners are out. */
  handEnd: 'firstOut' | 'teamOut';
  /** units: count hands won, not pips. ownPenalty: everyone loses their own leftover pips. */
  handScore: 'losers' | 'all' | 'losersMinusOwn' | 'units' | 'ownPenalty' | 'none';
  rounding: 'none' | 'nearest5' | 'down5' | 'down10';
  /** Points for going out, with units: [plain, double, fits both ends, double on both ends]. */
  units: [number, number, number, number];
  /** One more unit for going out with the only tile that could still be played. */
  keyBone: boolean;
  /** The hand after a tied hand is worth this many times as much. */
  tieStake: 1 | 2;

  /** team: lowest team total. player: team of the lowest player. blocker: last to play against the next seat. */
  blockedBy: 'team' | 'player' | 'blocker';
  blockedTie: 'none' | 'starter' | 'blocker' | 'nonBlocker' | 'split';

  outBonus: number;
  capicua: number;
  /** Also pay capicúa when both ends show the same number. */
  capicuaSameEnds: boolean;
  chuchazo: number;
  /** Going out with a double. */
  doubleOut: number;
  /** Everyone else passes and the same player plays again. Paid instead of the pass bonus. */
  paseCorrido: number;
  /** The opening tile makes the next player pass while the partner can play. */
  paseSalida: number;
  /** Points for making the next player pass: first time in the match, then every other time. */
  passFirst: number;
  passNext: number;
  /** Extra points for winning hand 1, 2, 3... */
  firstHands: number[];
  /** When false, a bonus that would reach the target is not paid. */
  bonusCanWin: boolean;

  goal: 'points' | 'streak';
  target: number;
  /** The target must be hit exactly; a score that goes over is not counted. */
  exact: boolean;
  /** immediate: the match stops the moment the target is reached. */
  winCheck: 'immediate' | 'handEnd';
  /** streak: whether a hand lost sends both sides back to zero, or only the losers. */
  streakReset: 'both' | 'losers';
}

const latin: Rules = {
  players: 4, teams: true, direction: 'ccw', maxPip: 6, handSize: 7, draw: 'none', reserve: 0,
  layout: 'line', redealDoubles: 0,
  firstLead: 'highestDouble', winLead: 'winner', blockedLead: 'winner', tieLead: 'rotate', cedeLead: false,
  inPlay: 'none', handEnd: 'firstOut', handScore: 'all', rounding: 'none', units: [1, 1, 1, 1],
  keyBone: false, tieStake: 1,
  blockedBy: 'team', blockedTie: 'none',
  outBonus: 0, capicua: 0, capicuaSameEnds: false, chuchazo: 0, doubleOut: 0, paseCorrido: 0, paseSalida: 0,
  passFirst: 0, passNext: 0, firstHands: [], bonusCanWin: true,
  goal: 'points', target: 100, exact: false, winCheck: 'handEnd', streakReset: 'losers',
};

const PR_FIRST = [100, 75, 50, 25];

export const GAME_IDS = [
  'dominicano', 'boricua200', 'boricua500', 'venezolano', 'mexicano', 'colombiano', 'internacional',
  'cubano', 'block', 'draw', 'fivesThrees', 'jamaican', 'haitian', 'batida', 'allFives', 'sniff', 'ponta5',
] as const;
export type GameId = (typeof GAME_IDS)[number];

type OptionValue = string | number | boolean;
/** An option a table may change: rule name to allowed values. */
export type OptionSpec = Partial<Record<keyof Rules, readonly OptionValue[]>>;
export type Overrides = Partial<Record<keyof Rules, OptionValue>>;

interface Game {
  counts: readonly (2 | 3 | 4)[];
  rules: Partial<Rules>;
  /** Adjustments that depend on the number of players and on whether they play in teams. */
  fit?: (r: Rules) => Partial<Rules>;
  options: OptionSpec;
}

const BOOL = [true, false] as const;
const TIES = ['none', 'starter', 'blocker', 'nonBlocker'] as const;

const latinOptions: OptionSpec = {
  target: [100, 150, 200, 500],
  handScore: ['all', 'losers'],
  winLead: ['winner', 'rotate'],
  blockedBy: ['team', 'blocker', 'player'],
  blockedTie: TIES,
  capicua: [0, 10, 25, 30, 50, 100],
  paseCorrido: [0, 10, 25, 30],
  paseSalida: [0, 10, 25, 30],
  bonusCanWin: BOOL,
  redealDoubles: [0, 5],
};

/** Three or four people on their own play to 61, once around a cribbage board. */
const cribbage = (r: Rules): number => (r.players > 2 && !r.teams ? 61 : 100);

export const GAMES: Record<GameId, Game> = {
  dominicano: {
    counts: [4],
    rules: { target: 200, blockedBy: 'blocker', capicua: 25, paseCorrido: 25, paseSalida: 25 },
    options: latinOptions,
  },
  boricua200: {
    counts: [4],
    rules: { target: 200, tieLead: 'highestDouble' },
    // The pass bonus belongs to the version counted in tens.
    fit: (r) => (r.passFirst ? { passNext: 10, rounding: 'down10' } : {}),
    options: { ...latinOptions, passFirst: [0, 20] },
  },
  boricua500: {
    counts: [4],
    rules: { target: 500, tieLead: 'highestDouble', capicua: 100, capicuaSameEnds: true, chuchazo: 100, firstHands: PR_FIRST },
    options: {
      target: [500], blockedBy: ['team', 'blocker'], blockedTie: TIES, capicua: [0, 50, 100],
      capicuaSameEnds: BOOL, chuchazo: [0, 50, 100], bonusCanWin: BOOL, redealDoubles: [0, 5],
    },
  },
  venezolano: {
    counts: [4],
    rules: { handScore: 'losers', winLead: 'rotate', blockedLead: 'rotate' },
    options: latinOptions,
  },
  mexicano: {
    counts: [4],
    rules: { handScore: 'losers', blockedTie: 'starter' },
    options: latinOptions,
  },
  colombiano: {
    counts: [4],
    rules: { handScore: 'losers', blockedTie: 'blocker' },
    options: latinOptions,
  },
  internacional: {
    counts: [4],
    rules: { target: 200, firstLead: 'random', winLead: 'rotate', blockedLead: 'rotate' },
    options: latinOptions,
  },
  cubano: {
    counts: [4],
    rules: {
      maxPip: 9, handSize: 10, handScore: 'losers', firstLead: 'random', cedeLead: true,
      blockedBy: 'player', tieLead: 'otherTeam', redealDoubles: 5,
    },
    options: {
      target: [100, 150, 200, 300], handScore: ['losers', 'all'], blockedBy: ['player', 'team'],
      capicua: [0, 10, 25, 30], cedeLead: BOOL, redealDoubles: [0, 5],
    },
  },
  block: {
    counts: [2, 3, 4],
    rules: {
      teams: false, direction: 'cw', firstLead: 'random', winLead: 'rotate', blockedLead: 'rotate',
      handScore: 'losersMinusOwn', blockedBy: 'player',
    },
    fit: (r) => ({ handSize: r.players === 2 ? 7 : 5, target: cribbage(r) }),
    options: {
      teams: BOOL, target: [50, 61, 100, 150], winLead: ['rotate', 'winner'],
      firstLead: ['random', 'highestDouble'],
    },
  },
  draw: {
    counts: [2, 3, 4],
    rules: {
      teams: false, direction: 'cw', draw: 'forced', reserve: 2, firstLead: 'random',
      winLead: 'rotate', blockedLead: 'rotate', handScore: 'losersMinusOwn', blockedBy: 'player',
    },
    fit: (r) => ({ handSize: r.players === 4 ? 6 : 7, target: cribbage(r) }),
    options: {
      teams: BOOL, target: [50, 61, 100, 150], draw: ['forced', 'optional'], reserve: [0, 1, 2],
      winLead: ['rotate', 'winner'], firstLead: ['random', 'highestDouble'],
    },
  },
  fivesThrees: {
    counts: [2, 3, 4],
    rules: {
      direction: 'cw', firstLead: 'random', winLead: 'rotate', blockedLead: 'rotate',
      inPlay: 'fivesThrees', handEnd: 'teamOut', handScore: 'none', outBonus: 1,
      target: 61, exact: true, winCheck: 'immediate',
    },
    fit: (r) => ({ handSize: r.players === 2 ? 7 : 5 }),
    options: { teams: BOOL, target: [31, 61, 121], exact: BOOL, outBonus: [0, 1] },
  },
  jamaican: {
    counts: [4],
    rules: {
      handScore: 'units', keyBone: true, blockedBy: 'player', cedeLead: true, tieLead: 'highestDouble',
      goal: 'streak', target: 6, streakReset: 'both',
    },
    options: { target: [4, 6], keyBone: BOOL, blockedBy: ['player', 'team'], cedeLead: BOOL },
  },
  haitian: {
    counts: [4],
    rules: {
      handScore: 'units', units: [1, 1, 2, 1], blockedBy: 'player', cedeLead: true, tieLead: 'same',
      tieStake: 2, goal: 'streak', target: 4, redealDoubles: 5,
    },
    options: { target: [4, 6], tieStake: [1, 2], cedeLead: BOOL, redealDoubles: [0, 4, 5] },
  },
  batida: {
    counts: [4],
    rules: { handScore: 'units', units: [1, 2, 3, 4], tieLead: 'same', target: 6 },
    options: { target: [6, 10], winLead: ['winner', 'rotate'], blockedTie: TIES, tieStake: [1, 2], redealDoubles: [0, 4] },
  },
  allFives: {
    counts: [2, 3, 4],
    rules: {
      direction: 'cw', layout: 'spinner', draw: 'forced', firstLead: 'random', blockedLead: 'random',
      tieLead: 'random', inPlay: 'fives', handScore: 'losers', rounding: 'nearest5', winCheck: 'immediate',
    },
    fit: (r) => ({
      handSize: r.players === 2 ? 9 : r.players === 3 ? 7 : 5,
      target: r.players === 2 ? 250 : 200,
      blockedTie: r.players === 3 ? 'split' : 'none',
      blockedBy: r.teams ? 'team' : 'player',
    }),
    options: {
      teams: BOOL, target: [100, 150, 200, 250], draw: ['forced', 'optional'], reserve: [0, 1, 2], exact: BOOL,
    },
  },
  sniff: {
    counts: [2, 3, 4],
    rules: {
      direction: 'cw', layout: 'sniff', draw: 'forced', firstLead: 'random', blockedLead: 'random',
      tieLead: 'random', inPlay: 'fives', handScore: 'ownPenalty', rounding: 'nearest5', winCheck: 'immediate',
    },
    fit: (r) => ({
      handSize: r.players === 2 ? 7 : r.players === 3 ? 6 : 5,
      target: r.players === 2 ? 250 : 200,
      blockedBy: r.teams ? 'team' : 'player',
    }),
    options: { teams: BOOL, target: [100, 150, 200, 250], reserve: [0, 1, 2] },
  },
  ponta5: {
    counts: [4],
    rules: {
      direction: 'cw', layout: 'spinner', blockedLead: 'highestDouble', tieLead: 'highestDouble',
      inPlay: 'fives', handScore: 'losers', rounding: 'down5', target: 200,
      passFirst: 20, paseCorrido: 50, doubleOut: 20,
    },
    fit: (r) => ({ passNext: r.passFirst }),
    options: {
      target: [100, 150, 200], passFirst: [0, 20], paseCorrido: [0, 50], doubleOut: [0, 20], redealDoubles: [0, 5],
    },
  },
};

export const isGameId = (x: unknown): x is GameId => GAME_IDS.includes(x as GameId);

/** Options that make sense for this many players. Teams need four. */
export function optionsFor(id: GameId, players: number): OptionSpec {
  const { teams, ...rest } = GAMES[id].options;
  return teams && players === 4 ? { teams, ...rest } : rest;
}

/** Fills in a game's rules. Throws on anything not offered, so it is safe on untrusted input. */
export function buildRules(id: GameId, players?: number, overrides: Overrides = {}): Rules {
  const game = GAMES[id];
  const count = players ?? game.counts.at(-1)!;
  if (!game.counts.includes(count as 2 | 3 | 4)) throw new Error('bad player count');
  const allowed = optionsFor(id, count);
  for (const [key, value] of Object.entries(overrides)) {
    if (!Object.hasOwn(allowed, key) || !allowed[key as keyof Rules]!.includes(value as OptionValue)) {
      throw new Error(`bad option ${key}`);
    }
  }
  const base = { ...latin, ...game.rules, players: count, ...overrides } as Rules;
  if (count !== 4) base.teams = false;
  // A table that chooses who leads means it for blocked hands too.
  if (overrides.winLead !== undefined) base.blockedLead = base.winLead;
  return { ...base, ...game.fit?.(base), ...overrides, teams: base.teams } as Rules;
}
