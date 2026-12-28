import {
  applyMove, armsFor, boardTiles, chooseMove, createMatch, fullSet, legalMoves, sideOf, startHand, viewFor,
  type BotLevel, type Rand, type Rules, type State,
} from '../src/index.ts';

export interface SimResult { winner: number; hands: number; moves: number }

/** Plays a whole match between bots, checking everything that must always hold. */
export function simulate(rules: Rules, rand: Rand, level: (side: number) => BotLevel, check = true): SimResult {
  let { state } = createMatch(rules, rand);
  const whole = fullSet(rules.maxPip).join();
  let moves = 0;
  let ended = 0;
  while (state.phase !== 'matchOver') {
    if (state.phase === 'handOver') state = startHand(state, rand).state;
    if (state.hand > 3000) throw new Error('match does not end');
    const seat = state.turn;
    if (check) invariants(state, whole);
    const before = check ? JSON.stringify(state) : '';
    const step = applyMove(state, seat, chooseMove(viewFor(state, seat), level(sideOf(rules, seat)), rand));
    if (check && JSON.stringify(state) !== before) throw new Error('applyMove changed its input');
    ended += step.events.filter((e) => e.t === 'matchEnd').length;
    state = step.state;
    moves++;
  }
  if (ended !== 1) throw new Error(`match ended ${ended} times`);
  if (rules.exact && state.scores[state.winner!] !== rules.target) throw new Error('inexact win');
  if (state.scores[state.winner!]! < rules.target) throw new Error('won below target');
  return { winner: state.winner!, hands: state.hand, moves };
}

function invariants(s: State, whole: string): void {
  const all = [...boardTiles(s.board), ...s.hands.flat(), ...s.boneyard].sort((a, b) => a - b).join();
  if (all !== whole) throw new Error(`tiles lost: ${all}`);
  for (let x = 0; x < s.rules.players; x++) {
    const legal = legalMoves(s, x);
    if ((x === s.turn) !== legal.length > 0) throw new Error('wrong player to move');
    // What a seat sees must not change when the hidden tiles are swapped around.
    const hidden = s.hands.flatMap((h, i) => (i === x ? [] : h)).concat(s.boneyard).reverse();
    const twin: State = { ...s, hands: s.hands.map((h, i) => (i === x ? h : hidden.splice(0, h.length))), boneyard: hidden };
    if (JSON.stringify(viewFor(s, x)) !== JSON.stringify(viewFor(twin, x))) throw new Error('view leaks hidden tiles');
    // Known voids must be true.
    for (let n = 0; n <= s.rules.maxPip; n++) {
      if (s.voids[x]! & (1 << n) && s.hands[x]!.some((t) => Math.floor(t / 10) === n || t % 10 === n)) {
        throw new Error('false void');
      }
    }
  }
  if (boardTiles(s.board).length && !s.hands[s.turn]!.some((t) => armsFor(s.board, t).length)) throw new Error('stuck');
}
