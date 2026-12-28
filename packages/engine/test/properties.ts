import { describe, it } from 'vitest';
import { buildRules, GAME_IDS, GAMES, optionsFor, seededRand } from '../src/index.ts';
import { simulate } from './sim.ts';

/** Every option value of every game must play to the end. Split in four so the files run in parallel. */
export const properties = (shard: number) =>
  describe('every option value plays to the end', () => {
    for (const id of GAME_IDS.filter((_, i) => i % 4 === shard)) {
      it(id, () => {
        let seed = 1;
        for (const n of GAMES[id].counts) {
          for (const [key, values] of Object.entries(optionsFor(id, n))) {
            for (const value of values) {
              for (const level of ['easy', 'normal'] as const) {
                simulate(buildRules(id, n, { [key]: value }), seededRand(seed++), () => level);
              }
            }
          }
        }
      }, 60_000);
    }
  });
