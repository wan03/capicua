import { buildRules, isGameId, type Move } from '@capicua/engine';
import { AIMED, NAME_MAX, REACTIONS, TABLE_IDS, TO_PARTNER, TURN_SECONDS, type Config, type Reaction, type TableId, type ToServer } from './protocol.ts';

type Loose = Record<string, unknown>;
const isObject = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x);
const isCount = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 1e6;

/** Keeps names short, on one line and free of invisible control characters. */
export function cleanName(x: unknown): string {
  if (typeof x !== 'string') return '';
  return [...x.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
}

function parseConfig(x: unknown): Config | null {
  if (!isObject(x) || !isGameId(x.game) || !isObject(x.options)) return null;
  const { players, level, turnSeconds, paint } = x;
  if (level !== 'easy' && level !== 'normal') return null;
  if (!TURN_SECONDS.includes(turnSeconds as 30)) return null;
  if (![2, 3, 4].includes(players as number)) return null;
  if (paint !== undefined && !TABLE_IDS.includes(paint as TableId)) return null;
  try {
    buildRules(x.game, players as number, x.options);
  } catch {
    return null;
  }
  return { game: x.game, players, options: { ...x.options }, level, turnSeconds, ...(paint === undefined ? {} : { paint }) } as Config;
}

function parseMove(x: unknown): Move | null {
  if (!isObject(x)) return null;
  if (x.t === 'draw' || x.t === 'cede') return { t: x.t };
  if (x.t === 'play' && isCount(x.tile) && isCount(x.arm) && x.arm < 4) return { t: 'play', tile: x.tile, arm: x.arm as 0, ...(x.slam === true ? { slam: true } : {}) };
  return null;
}

/** Reads a message from the outside world. Returns null for anything that is not exactly right. */
export function parse(raw: string | ArrayBuffer): ToServer | null {
  if (typeof raw !== 'string' || raw.length > 2000) return null;
  let x: unknown;
  try {
    x = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(x)) return null;
  switch (x.t) {
    case 'create': {
      const config = parseConfig(x.config);
      return config && { t: 'create', name: cleanName(x.name), config };
    }
    case 'join':
      if (x.token !== undefined && (typeof x.token !== 'string' || x.token.length > 64)) return null;
      return { t: 'join', name: cleanName(x.name), ...(x.token ? { token: x.token } : {}) };
    case 'sit':
      return isCount(x.seat) && x.seat < 4 ? { t: 'sit', seat: x.seat } : null;
    case 'move': {
      const move = parseMove(x.move);
      return move && isCount(x.n) ? { t: 'move', n: x.n, move } : null;
    }
    case 'next':
    case 'late':
      return isCount(x.n) ? { t: x.t, n: x.n } : null;
    case 'react':
      if (!REACTIONS.includes(x.id as Reaction)) return null;
      // Only some reactions are aimed, and those always are.
      if (![...AIMED, ...TO_PARTNER].includes(x.id as 'beso')) return x.to === undefined ? { t: 'react', id: x.id as Reaction } : null;
      return isCount(x.to) && x.to < 4 ? { t: 'react', id: x.id as Reaction, to: x.to } : null;
    case 'start':
    case 'leave':
      return { t: x.t };
    default:
      return null;
  }
}
