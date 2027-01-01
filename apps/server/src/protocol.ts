import type { BotLevel, GameEvent, GameId, Move, Overrides, View } from '@capicua/engine';

/** Messages between the browser and a table. Shared by both sides. */

export const TURN_SECONDS = [15, 30, 60, 120] as const;
/** Reactions thrown at someone. */
export const AIMED = ['chancleta', 'tomate', 'violin', 'beso', 'cafe', 'curita', 'ojos'] as const;
/** Only for the partner across the table. Everyone sees them, so none may say anything about anyone's tiles. */
export const TO_PARTNER = ['choque', 'abrazo', 'vela', 'medalla', 'lentes', 'sofa', 'burro', 'perdon'] as const;
export const REACTIONS = [...AIMED, ...TO_PARTNER, 'candela', 'risa', 'lagrimas', 'palomitas', 'caracol', 'abanico', 'gallo', 'corona'] as const;
export type Reaction = (typeof REACTIONS)[number];

/** Letters and digits that cannot be mistaken for one another. */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE = /^[A-HJKMNP-Z2-9]{6}$/;
export const NAME_MAX = 16;

/** Every table there is a painting for, in the order they are offered. */
export const TABLE_IDS = [
  'clasica', 'ron', 'garita', 'playa', 'casitas', 'carnaval', 'coqui', 'gallo', 'flamboyan', 'papel', 'calzada', 'caoba', 'neon', 'musica', 'habana', 'tortuga',
  'flag-dominicana', 'flag-boricua', 'flag-cubana', 'flag-haitiana', 'flag-jamaicana', 'flag-colombiana', 'flag-venezolana', 'flag-panamena',
  'map-dominicana', 'map-boricua', 'map-cubana', 'map-haitiana', 'map-jamaicana', 'map-mexicana', 'map-panamena', 'map-colombiana', 'map-venezolana', 'map-brasilena',
] as const;
export type TableId = (typeof TABLE_IDS)[number];

export interface Config {
  game: GameId;
  players: 2 | 3 | 4;
  options: Overrides;
  level: BotLevel;
  turnSeconds: (typeof TURN_SECONDS)[number];
  /** The painting its creator chose. Matches opened before this existed do not have one. */
  paint?: TableId;
}

export type ToServer =
  | { t: 'create'; name: string; config: Config }
  | { t: 'join'; name: string; token?: string }
  | { t: 'sit'; seat: number }
  | { t: 'start' }
  /** `n` is the move number being answered, so a late or repeated tap is ignored. */
  | { t: 'move'; n: number; move: Move }
  | { t: 'next'; n: number }
  /** `to` is the seat it is aimed at. */
  | { t: 'react'; id: Reaction; to?: number }
  /** Someone's time is up; asks the table to check. */
  | { t: 'late'; n: number }
  | { t: 'leave' };

export interface SeatInfo { name: string; away: boolean }
export interface TableInfo {
  code: string;
  config: Config;
  started: boolean;
  /** Seat of the player who may start the match. If they are away, anyone may. */
  host: number;
  /** null is an empty seat, played by a bot. */
  seats: (SeatInfo | null)[];
}
export interface Step { events: GameEvent[]; view: View }
export type Scored = Extract<GameEvent, { t: 'score' }>;

export type ToClient =
  | { t: 'hi'; seat: number; token: string }
  | { t: 'table'; table: TableInfo }
  /** The whole position, after joining. `left` is milliseconds until the turn runs out. */
  | { t: 'sync'; n: number; view: View; log: Scored[]; left: number | null }
  | { t: 'steps'; n: number; steps: Step[]; left: number | null; auto: number | null }
  | { t: 'react'; seat: number; id: Reaction; to?: number };

/** Reasons a table closes a connection for good. */
export const CLOSED = { bad: 4400, full: 4403, missing: 4404, elsewhere: 4409, flood: 4429 } as const;
