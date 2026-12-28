import { describe, expect, it } from 'vitest';
import { armsFor, emptyBoard, endTotal, fullSet, openEnds, place, type ArmIndex, type Layout } from '../src/index.ts';
import { t1 } from './rig.ts';

const build = (layout: Layout, items: string) => {
  const b = emptyBoard();
  const totals: number[] = [];
  for (const i of items.split(' ')) {
    const [t, arm] = i.split('@');
    place(b, t1(t!), Number(arm ?? 0) as ArmIndex, layout);
    totals.push(endTotal(b, layout));
  }
  return { b, totals };
};

describe('board', () => {
  it('has 28 and 55 tiles', () => {
    expect(new Set(fullSet(6)).size).toBe(28);
    expect(new Set(fullSet(9)).size).toBe(55);
  });
  it('grows a line at both ends', () => {
    const { b } = build('line', '34 45@1 13@0');
    expect(openEnds(b).map((e) => e.value)).toEqual([1, 5]);
    expect(armsFor(b, t1('15'))).toEqual([0, 1]);
    expect(armsFor(b, t1('34'))).toEqual([]);
  });
  it('refuses a tile that does not match', () => {
    expect(() => build('line', '34 56@1')).toThrow();
  });
  it('never opens side arms in a line game', () => {
    expect(openEnds(build('line', '44 45@1 34@0').b)).toHaveLength(2);
  });
  it('counts a double at an end in full', () => {
    expect(build('line', '34 44@1').totals).toEqual([7, 11]);
    expect(build('line', '55').totals).toEqual([10]);
  });
  it('opens the spinner tips only after both sides are covered', () => {
    expect(openEnds(build('spinner', '44 45@1').b)).toHaveLength(2);
    expect(openEnds(build('spinner', '44 45@1 34@0').b).map((e) => e.value)).toEqual([3, 5, 4, 4]);
  });
  it('opens the tips of a spinner that lies inside an arm', () => {
    expect(openEnds(build('spinner', '34 44@1').b)).toHaveLength(2);
    expect(openEnds(build('spinner', '34 44@1 46@1').b).map((e) => e.value)).toEqual([3, 6, 4, 4]);
  });
  it('only the first double is a spinner', () => {
    expect(openEnds(build('spinner', '44 45@1 34@0 55@1 56@1').b)).toHaveLength(4);
  });
  it('counts All Fives ends: the spinner drops out once both sides are covered', () => {
    expect(build('spinner', '44 46@1 14@0 24@2 45@3').totals).toEqual([8, 14, 7, 9, 14]);
  });
  it('reaches the maximum All Fives total of 35', () => {
    expect(build('spinner', '22 26@0 25@1 24@2 66@0 55@1 44@2 23@3 35@3').totals.at(-1)).toBe(35);
  });
  it('counts Sniff tips while they are exposed (worked example: 8, 14, 15)', () => {
    expect(build('sniff', '44 46@1 14@0').totals).toEqual([8, 14, 15]);
    // Covering a tip with 4-5 swaps a 4 for a 5.
    expect(build('sniff', '44 46@1 14@0 45@2').totals.at(-1)).toBe(16);
  });
  it('counts a Sniff reached at the end of an arm as both halves', () => {
    expect(build('sniff', '34 44@1 46@1').totals).toEqual([7, 11, 17]);
  });
});
