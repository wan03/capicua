import { describe, expect, it } from 'vitest';
import {
  applyMove, buildRules, chooseMove, createMatch, GAME_IDS, seededRand, startHand, viewFor, type Board,
} from '@capicua/engine';
import { bounds, fitBoard, layoutBoard, rect, type Spot } from '../src/layout.ts';

const overlap = (a: Spot, b: Spot): boolean => {
  const [p, q] = [rect(a), rect(b)];
  const e = 0.01;
  return p.x < q.x + q.w - e && q.x < p.x + p.w - e && p.y < q.y + q.h - e && q.y < p.y + p.h - e;
};

/** Where each half of a tile is: the half showing `first`, then `second`. */
const halves = (s: Spot) => {
  const a = (s.angle * Math.PI) / 180;
  const [dx, dy] = [Math.sin(a) * 0.5, -Math.cos(a) * 0.5];
  return [{ n: s.first, x: s.x + dx, y: s.y + dy }, { n: s.second, x: s.x - dx, y: s.y - dy }];
};

function check(b: Board, width: number, height: number): void {
  const spots = layoutBoard(b, width, height);
  for (let i = 0; i < spots.length; i++) for (let j = 0; j < i; j++) {
    if (overlap(spots[i]!, spots[j]!)) throw new Error(`overlap ${JSON.stringify([spots[j], spots[i], width, height])}`);
  }
  // Every tile after the first touches some tile at a half with the same number.
  for (const s of spots.slice(1)) {
    const ok = spots.some((o) => o !== s && halves(o).some((a) => halves(s).some((c) =>
      a.n === c.n && Math.abs(a.x - c.x) + Math.abs(a.y - c.y) <= 1.51)));
    if (!ok) throw new Error(`loose tile ${JSON.stringify(s)}`);
  }
}

describe('layout', () => {
  for (const id of GAME_IDS) {
    it(`${id}: tiles never overlap and always touch a matching number`, () => {
      for (let seed = 0; seed < 6; seed++) {
        const rand = seededRand(seed);
        let { state } = createMatch(buildRules(id), rand);
        for (let hand = 0; hand < 5 && state.phase !== 'matchOver'; hand++) {
          if (state.phase === 'handOver') state = startHand(state, rand).state;
          while (state.phase === 'play') {
            state = applyMove(state, state.turn, chooseMove(viewFor(state, state.turn), 'easy', rand)).state;
          }
          for (const w of [8, 9, 11, 14, 20, 30]) check(state.board, w, w * 1.1);
          check(state.board, 10, 24);
        }
      }
    });
  }
  it('fits a full board on a small phone at a readable size', () => {
    const rand = seededRand(4);
    let { state } = createMatch(buildRules('dominicano'), rand);
    let worst = 99;
    for (let i = 0; i < 40 && state.phase !== 'matchOver'; i++) {
      if (state.phase === 'handOver') state = startHand(state, rand).state;
      while (state.phase === 'play') state = applyMove(state, state.turn, chooseMove(viewFor(state, state.turn), 'normal', rand)).state;
      const f = fitBoard(state.board, 350, 330, 30);
      const box = bounds(layoutBoard(state.board, f.width, f.height));
      expect(box.w * f.unit).toBeLessThanOrEqual(350);
      expect(box.h * f.unit).toBeLessThanOrEqual(330);
      worst = Math.min(worst, f.unit);
    }
    expect(worst).toBeGreaterThan(16);
  });
});
