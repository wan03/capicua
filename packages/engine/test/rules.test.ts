import { describe, expect, it } from 'vitest';
import {
  applyMove, buildRules, createMatch, GAME_IDS, GAMES, inPlayPoints, legalMoves, optionsFor, redact,
  seededRand, startHand, viewFor, type ArmIndex, type GameId, type State,
} from '../src/index.ts';
import { rig, scored, t1 } from './rig.ts';

const play = (s: State, seat: number, t: string, arm: ArmIndex = 0) =>
  applyMove(s, seat, { t: 'play', tile: t1(t), arm });

describe('options', () => {
  it('builds every game at every size', () => {
    for (const id of GAME_IDS) for (const n of GAMES[id].counts) {
      const r = buildRules(id, n);
      expect(r.handSize * n).toBeLessThanOrEqual(r.maxPip === 9 ? 55 : 28);
    }
  });
  it('refuses anything not offered', () => {
    expect(() => buildRules('dominicano', 3)).toThrow();
    expect(() => buildRules('dominicano', 4, { target: 7 })).toThrow();
    expect(() => buildRules('dominicano', 4, { maxPip: 9 })).toThrow();
    expect(() => buildRules('block', 3, { teams: true })).toThrow();
    expect(() => buildRules('block', 4, JSON.parse('{"__proto__x":1}'))).toThrow();
    expect(() => buildRules('block', 4, JSON.parse('{"constructor":1}'))).toThrow();
  });
  it('lists the preset value of every option among its choices', () => {
    for (const id of GAME_IDS) for (const n of GAMES[id].counts) {
      const r = buildRules(id, n);
      for (const [k, vals] of Object.entries(optionsFor(id, n))) {
        expect(vals, `${id}/${n} ${k}`).toContain(r[k as keyof typeof r]);
      }
    }
  });
});

describe('leading and turns', () => {
  it('the double six opens a Latin match and must be the tile led', () => {
    const { state } = createMatch(buildRules('dominicano'), seededRand(5));
    const holder = state.hands.findIndex((h) => h.includes(66));
    expect(state.turn).toBe(holder);
    expect(legalMoves(state, holder)).toEqual([{ t: 'play', tile: 66, arm: 0 }]);
  });
  it('the winner leads next, or the lead rotates', () => {
    const end = { hands: ['12', '55', '66', '44'], board: '01', turn: 0, leader: 3 };
    const a = play(rig({ game: 'dominicano', ...end }), 0, '12', 1).state;
    expect(startHand(a, seededRand(1)).state.leader).toBe(0);
    const b = play(rig({ game: 'venezolano', ...end, leader: 2 }), 0, '12', 1).state;
    expect(startHand(b, seededRand(1)).state.leader).toBe(3);
  });
  it('a player who can play may not pass, and others may not move', () => {
    const s = rig({ game: 'dominicano', hands: ['12 34', '55 15', '66 16', '44 14'], board: '01' });
    expect(legalMoves(s, 1)).toEqual([]);
    expect(() => play(s, 1, '15', 1)).toThrow();
    expect(() => play(s, 0, '34', 1)).toThrow();
  });
  it('the lead can be handed to the partner once, in Cuban, Jamaican and Haitian games', () => {
    const { state } = createMatch(buildRules('cubano'), seededRand(3));
    const a = applyMove(state, state.turn, { t: 'cede' }).state;
    expect(a.turn).toBe((state.turn + 2) % 4);
    expect(legalMoves(a, a.turn).some((m) => m.t === 'cede')).toBe(false);
  });
  it('deals again on five doubles when that rule is on', () => {
    let redeals = 0;
    for (let i = 0; i < 400; i++) {
      const { state, events } = createMatch(buildRules('haitian'), seededRand(i));
      redeals += events.filter((e) => e.t === 'redeal').length;
      expect(Math.max(...state.hands.map((h) => h.filter((t) => t % 11 === 0).length))).toBeLessThan(5);
    }
    expect(redeals).toBeGreaterThan(0);
  });
});

describe('hand scoring', () => {
  // Seat 0 goes out. Partner holds 6-6 (12); opponents hold 5-5 (10) and 4-4 (8).
  const end = { hands: ['12', '55', '66', '44'], board: '01', hand: 9 };
  const first = (game: GameId, options = {}) => scored(play(rig({ game, options, ...end }), 0, '12', 1).events)[0];
  it('all four hands', () => expect(first('boricua200')).toBe('hand:0:30'));
  it("losers' tiles only", () => expect(first('venezolano')).toBe('hand:0:18'));
  it('option switches between them', () => expect(first('dominicano', { handScore: 'losers' })).toBe('hand:0:18'));
  it('block: others minus own', () => expect(first('block')).toBe('hand:0:30'));
  it('sniff: everyone loses their own leftovers, rounded', () => {
    expect(scored(play(rig({ game: 'sniff', players: 4, ...end }), 0, '12', 1).events))
      .toEqual(['penalty:1:-10', 'penalty:0:-10', 'penalty:1:-10']);
  });
  it('all fives rounds to the nearest five', () => {
    const e = play(rig({ game: 'allFives', players: 2, hands: ['23', '12'], board: '13' }), 0, '23', 1).events;
    expect(scored(e)).toEqual(['hand:0:5']);
    const f = play(rig({ game: 'allFives', players: 2, hands: ['23', '11'], board: '13' }), 0, '23', 1).events;
    expect(scored(f)).toEqual([]);
  });
  it('ponta de 5 rounds down', () => {
    const e = play(rig({ game: 'ponta5', hands: ['12', '45', '66', '00'], board: '01' }), 0, '12', 1).events;
    expect(scored(e)).toEqual(['hand:0:5']);
  });
});

describe('blocked hands', () => {
  it('team totals decide', () => {
    const r = play(rig({ game: 'boricua200', hands: ['15 23', '66', '22', '33'], board: '01 05@0' }), 0, '15', 1);
    // Ends 5 and 5; hands 2-3, 6-6, 2-2, 3-3: team 0 has 9, team 1 has 18.
    expect(r.state.result).toMatchObject({ how: 'blocked', side: 0, seat: 2 });
    expect(scored(r.events)).toEqual(['hand:0:27']);
  });
  it('the lowest player wins it for their team, even with the higher team total (Pagat example)', () => {
    const r = play(rig({ game: 'jamaican', hands: ['16 55 35', '22', '33', '25 23'], board: '01 06@0' }), 0, '16', 1);
    expect(r.state.result).toMatchObject({ how: 'blocked', side: 1, seat: 1 });
    const q = play(rig({ game: 'jamaican', hands: ['16 55 35', '22', '02', '25 23'], board: '01 06@0' }), 0, '16', 1);
    expect(q.state.result).toMatchObject({ how: 'blocked', side: 0, seat: 2 });
  });
  it('blocker against the player on their right', () => {
    // Blocker keeps 2-3 (5) against 6-6 (12). The partner is heavy, so team totals would lose.
    const hands = ['15 23', '66', '44 46', '22'];
    const setup = { hands, board: '01 05@0' };
    const dom = play(rig({ game: 'dominicano', ...setup }), 0, '15', 1);
    expect(dom.state.result).toMatchObject({ how: 'blocked', seat: 0 });
    const pairs = play(rig({ game: 'dominicano', options: { blockedBy: 'team' }, ...setup }), 0, '15', 1);
    expect(pairs.state.result).toMatchObject({ how: 'blocked', side: 1 });
  });
  it('ties: none, starter, blocker, non-blocker', () => {
    const tie = { hands: ['15 23', '03', '22', '33'], board: '01 05@0', leader: 1 };
    const run = (blockedTie: string) =>
      play(rig({ game: 'boricua200', options: { blockedTie }, ...tie }), 0, '15', 1).state;
    expect(run('none').result!.seat).toBeNull();
    expect(run('starter').result!.side).toBe(1);
    expect(run('blocker').result!.seat).toBe(0);
    expect(run('nonBlocker').result!.side).toBe(1);
    expect(run('none').scores).toEqual([0, 0]);
  });
  it('a tie between partners is still a win', () => {
    const r = play(rig({ game: 'haitian', hands: ['15 22', '66', '04', '33'], board: '01 05@0' }), 0, '15', 1);
    expect(r.state.result!.side).toBe(0);
  });
  it('three-handed All Fives splits the third hand between tied players', () => {
    const r = play(rig({ game: 'allFives', players: 3, hands: ['15 22', '04', '66 46'], board: '01 05@0' }), 0, '15', 1);
    expect(r.state.result!.how).toBe('blocked');
    expect(scored(r.events).filter((x) => x.startsWith('hand'))).toEqual(['hand:0:10', 'hand:1:10']);
  });
});

describe('bonuses', () => {
  const cap = { hands: ['14', '55', '66', '22'], board: '01 04@0' };
  it('capicúa: the last tile fits both ends', () => {
    expect(scored(play(rig({ game: 'dominicano', ...cap }), 0, '14', 0).events)).toEqual(['hand:0:26', 'capicua:0:25']);
  });
  it('not for a double', () => {
    const r = play(rig({ game: 'dominicano', hands: ['11', '55', '66', '22'], board: '01' }), 0, '11', 1);
    expect(scored(r.events)).toEqual(['hand:0:26']);
  });
  it('matching ends count only in the 500 game', () => {
    const same = { hands: ['13', '55', '66', '22'], board: '12 24@1 14@1' };
    expect(scored(play(rig({ game: 'dominicano', ...same }), 0, '13', 0).events)).toEqual(['hand:0:26']);
    expect(scored(play(rig({ game: 'boricua500', ...same }), 0, '13', 0).events)).toEqual(['hand:0:26', 'capicua:0:100']);
  });
  it('chuchazo: going out with the double blank', () => {
    const r = play(rig({ game: 'boricua500', hands: ['00', '55', '66', '22'], board: '01' }), 0, '00', 0);
    expect(scored(r.events)).toEqual(['hand:0:26', 'chuchazo:0:100']);
  });
  it('first hands pay 100, 75, 50, 25 and then nothing', () => {
    const at = (hand: number) =>
      scored(play(rig({ game: 'boricua500', hands: ['12', '55', '66', '33'], board: '01', hand }), 0, '12', 1).events);
    expect([1, 2, 3, 4, 5].map((h) => at(h)[1])).toEqual([
      'firstHand:0:100', 'firstHand:0:75', 'firstHand:0:50', 'firstHand:0:25', undefined,
    ]);
  });
  it('a blocked first hand pays no first-hand bonus', () => {
    const r = play(rig({ game: 'boricua500', hands: ['15 23', '66', '22', '33'], board: '01 05@0', hand: 1 }), 0, '15', 1);
    expect(scored(r.events)).toEqual(['hand:0:27']);
  });
  it('pase corrido: everyone else passes and you play again', () => {
    const s = rig({ game: 'dominicano', hands: ['12 24 25', '55 33', '66 36', '44 34'], board: '01' });
    // 1-2 leaves ends 0 and 2, which only seat 0 can answer.
    const a = play(s, 0, '12', 1);
    expect(a.events.filter((e) => e.t === 'pass').map((e) => e.t === 'pass' && e.seat)).toEqual([1, 2, 3]);
    expect(scored(play(a.state, 0, '24', 1).events)).toEqual(['paseCorrido:0:25']);
  });
  it('pase de salida: the opening tile stops the next player but not the partner', () => {
    const s = rig({ game: 'dominicano', hands: ['11 24', '55 33', '16 36', '44 14'], last: undefined });
    const a = play(s, 0, '11');
    expect(a.state.turn).toBe(2);
    expect(scored(play(a.state, 2, '16', 1).events)).toEqual(['paseSalida:0:25']);
  });
  it('200 pass bonus: 20 for the first pass of the match, then 10', () => {
    const s = rig({ game: 'boricua200', options: { passFirst: 20 }, hands: ['12 24', '55 23', '66 36', '44 34'], board: '01' });
    s.hands[1] = [55, 33];
    s.hands[2] = [66, 25];
    const a = play(s, 0, '12', 1);
    expect(scored(a.events)).toEqual(['pass:0:20']);
    a.state.hands[3] = [44, 34];
    expect(scored(play(a.state, 2, '25', 1).events)).toEqual(['pass:0:10']);
  });
  it('Ponta de 5: a pass pays 20, a galo pays 50 in its place, a double out pays 20', () => {
    const s = rig({ game: 'ponta5', hands: ['12 24 23', '55 33', '66 26', '44 34'], board: '01' });
    expect(scored(play(s, 0, '12', 1).events)).toEqual(['pass:0:20']);
    const g = play(rig({ game: 'ponta5', hands: ['12 24 23', '55 33', '66 36', '44 34'], board: '01' }), 0, '12', 1);
    expect(scored(g.events)).toEqual([]);
    expect(scored(play(g.state, 0, '24', 1).events)[0]).toBe('paseCorrido:0:50');
    const d = play(rig({ game: 'ponta5', hands: ['11', '55', '66', '22'], board: '01' }), 0, '11', 1);
    expect(scored(d.events)).toEqual(['hand:0:10', 'doubleOut:0:20']);
  });
  it('200 pass bonus: a blocked hand pays for both opponents', () => {
    const r = play(rig({ game: 'boricua200', options: { passFirst: 20 }, hands: ['15 23', '66', '22', '33'], board: '01 05@0' }), 0, '15', 1);
    expect(scored(r.events)).toEqual(['pass:0:20', 'pass:0:10', 'hand:0:20']);
  });
  it('a bonus cannot win the match when that option is off', () => {
    const at = (bonusCanWin: boolean) =>
      play(rig({ game: 'dominicano', options: { bonusCanWin }, ...cap, scores: [150, 0] }), 0, '14', 0);
    expect(at(true).state).toMatchObject({ phase: 'matchOver', winner: 0, scores: [201, 0] });
    expect(at(false).state).toMatchObject({ phase: 'handOver', scores: [176, 0] });
    expect(scored(at(false).events)[1]).toBe('capicua:0:25:unpaid');
  });
});

describe('hands-won games', () => {
  const out = { hands: ['12', '55 26', '66', '44'], board: '01' };
  it('Jamaican: a loss wipes the score to 0-0 and the double six leads again', () => {
    const r = play(rig({ game: 'jamaican', ...out, scores: [0, 3] }), 0, '12', 1);
    expect(r.state.scores).toEqual([0, 0]);
    const n = startHand(r.state, seededRand(2)).state;
    expect(n.forced).toBe(66);
  });
  it('Haitian: only the losers go back to zero', () => {
    expect(play(rig({ game: 'haitian', ...out, scores: [0, 3] }), 0, '12', 1).state.scores).toEqual([1, 0]);
  });
  it('dekabès pays 2, and 4 after a tied hand, which wins', () => {
    const deka = { hands: ['14', '55', '66', '22'], board: '01 04@0' };
    expect(play(rig({ game: 'haitian', ...deka }), 0, '14', 0).state.scores).toEqual([2, 0]);
    expect(play(rig({ game: 'haitian', ...deka, stake: 2 }), 0, '14', 0).state).toMatchObject({ scores: [4, 0], phase: 'matchOver' });
  });
  it('the key bone pays 2 only when no other tile could be played', () => {
    const key = { board: '01 04@0' };
    expect(play(rig({ game: 'jamaican', ...key, hands: ['14', '55', '66', '22'] }), 0, '14', 0).state.scores).toEqual([2, 0]);
    expect(play(rig({ game: 'jamaican', ...key, hands: ['14', '15', '66', '22'] }), 0, '14', 0).state.scores).toEqual([1, 0]);
  });
  it('batida: 1 plain, 2 double, 3 both ends, 4 double on both ends', () => {
    const go = (last: string, board: string, arm: ArmIndex = 0) =>
      play(rig({ game: 'batida', hands: [last, '55', '66', '33'], board }), 0, last, arm).state.scores[0];
    expect(go('12', '01', 1)).toBe(1);
    expect(go('11', '01', 1)).toBe(2);
    expect(go('14', '01 04@0')).toBe(3);
    expect(go('11', '01 04@0 14@0')).toBe(4);
  });
});

describe('the Fives family', () => {
  it('Fives & Threes scoring table', () => {
    const r = buildRules('fivesThrees');
    expect([3, 5, 6, 9, 10, 12, 15, 18, 20].map((n) => inPlayPoints(r, n))).toEqual([1, 1, 2, 3, 2, 4, 8, 6, 4]);
    expect([0, 1, 2, 4, 7, 11].map((n) => inPlayPoints(r, n))).toEqual([0, 0, 0, 0, 0, 0]);
  });
  it('an exact target refuses the ends and the going-out point together', () => {
    // Total 6 scores 2, plus 1 for going out: 62 is too many.
    const at = (score: number) =>
      play(rig({ game: 'fivesThrees', players: 2, hands: ['35', '11'], board: '13', scores: [score, 0] }), 0, '35', 1);
    expect(at(59).state.scores[0]).toBe(59);
    expect(at(58).state).toMatchObject({ phase: 'matchOver', winner: 0 });
  });
  it('partners play on until both are out', () => {
    const s = rig({ game: 'fivesThrees', hands: ['12', '26 55', '16', '66 44'], board: '01' });
    const a = play(s, 0, '12', 1);
    expect(a.state.phase).toBe('play');
    const b = play(a.state, 1, '26', 1);
    const c = play(b.state, 2, '16', 1);
    expect(c.state.result).toMatchObject({ how: 'out', side: 0 });
  });
  it('the match stops the moment the target is reached', () => {
    const w = play(rig({ game: 'allFives', players: 2, hands: ['05 11', '66'], board: '55', scores: [240, 0] }), 0, '05', 1);
    expect(w.state).toMatchObject({ phase: 'matchOver', winner: 0, scores: [250, 0] });
    expect(w.state.result!.how).toBe('target');
  });
});

describe('drawing', () => {
  it('draws until a tile fits, and leaves the reserve', () => {
    const s = rig({ game: 'draw', players: 2, hands: ['12 34', '55'], board: '01', boneyard: '66 03 26 44' });
    // The top of the boneyard is its end: 4-4, then 2-6 fits.
    const r = play(s, 0, '12', 1);
    expect(r.state.hands[1]).toEqual([55, 44, 26]);
    expect(r.state.turn).toBe(1);
    expect(r.state.boneyard).toHaveLength(2);
    expect(redact(r.events, 0).filter((e) => e.t === 'draw')).toEqual([
      { t: 'draw', seat: 1, tile: null }, { t: 'draw', seat: 1, tile: null },
    ]);
    expect(redact(r.events, 1)).toEqual(r.events);
  });
  it('may draw while able to play only when that option is on', () => {
    const o = { players: 2, hands: ['12 34', '55'], board: '01', boneyard: '66 03 26 44' };
    expect(legalMoves(rig({ game: 'draw', ...o }), 0).some((m) => m.t === 'draw')).toBe(false);
    const s = rig({ game: 'draw', options: { draw: 'optional' }, ...o });
    const a = applyMove(s, 0, { t: 'draw' }).state;
    expect(a.hands[0]).toHaveLength(3);
    expect(a.turn).toBe(0);
  });
});

describe('views', () => {
  it('show only your own tiles until the hand is over', () => {
    const { state } = createMatch(buildRules('allFives', 3), seededRand(9));
    const v = viewFor(state, 1);
    expect(v.mine).toEqual(state.hands[1]);
    expect(v).not.toHaveProperty('hands');
    expect(v.boneyard).toBe(state.boneyard.length);
    expect(v.result).toBeNull();
  });
});

describe('who leads after a block', () => {
  const after = (game: GameId, options: Record<string, string>, hands: string[]) => {
    // Seat 0 plays 6-1 on 6-6 and nobody can answer: the hand is blocked with seat 0 lightest.
    const s = play(rig({ game, options, hands, board: '66@0', leader: 1, last: 3 }), 0, '61').state;
    return s;
  };
  const hands = ['61 00', '55 54', '44 43', '33 32'];
  it('follows the table option, not only after going out', () => {
    for (const [game, winLead] of [['venezolano', 'winner'], ['dominicano', 'rotate'], ['block', 'winner']] as const) {
      expect(buildRules(game, 4, { winLead }).blockedLead).toBe(winLead);
    }
    expect(buildRules('venezolano').blockedLead).toBe('rotate');
  });
  it('gives the lead to the double six after a tied block in Puerto Rico', () => {
    for (const game of ['boricua200', 'boricua500'] as const) {
      const s = after(game, {}, hands);
      const tied: State = { ...s, phase: 'handOver', result: { how: 'blocked', seat: null, side: null, bothEnds: false, keyBone: false, gained: [0, 0], hands: s.hands } };
      const { state } = startHand(tied, seededRand(3));
      expect(state.hands[state.turn]).toContain(66);
    }
  });
});

describe('two players level on the target', () => {
  const hands = ['61', '55 54', '44 43'];
  const level = (exact: boolean) => rig({ game: 'allFives', players: 3, options: { exact, target: 200 }, hands, board: '66@0', scores: [200, 200, 50] });
  it('does not cut the hand short', () => {
    const s = { ...level(true), hands: [[t1('61'), t1('00')], [t1('55')], [t1('44')]] } as State;
    expect(play(s, 0, '61').events.some((e) => e.t === 'handEnd' && e.result.how === 'target')).toBe(false);
  });
  it('is settled by the next hand one of them wins when points can no longer be scored', () => {
    const { state } = play(level(true), 0, '61');
    expect(state.phase).toBe('matchOver');
    expect(state.winner).toBe(0);
  });
});

describe('slamming a tile', () => {
  it('is told to the table and changes nothing else', () => {
    const s = rig({ game: 'internacional', hands: ['36 11', '22', '33', '44'], board: '66@0', turn: 0 });
    const soft = applyMove(s, 0, { t: 'play', tile: t1('36'), arm: 0 });
    const hard = applyMove(s, 0, { t: 'play', tile: t1('36'), arm: 0, slam: true });
    expect(hard.events.find((e) => e.t === 'play')).toMatchObject({ slam: true });
    expect(soft.events.find((e) => e.t === 'play')).not.toHaveProperty('slam', true);
    expect(hard.state).toEqual(soft.state);
  });
});
