import {
  applyMove, buildRules, chooseMove, createMatch, cryptoRand, isGameId, isLegal, startHand, viewFor, withStyle,
  type BotLevel, type GameEvent, type GameId, type Move, type Overrides, type State,
} from '@capicua/engine';
import type { Reaction } from '../../server/src/protocol.ts';
import { Playback, type Scene, type Step } from './playback.ts';
import { Banter, Chatter } from './reactions.tsx';

export interface Setup { game: GameId; players: number; options: Overrides; level: BotLevel }

const KEY = 'capicua.match.v1';
const ME = 0;
type Log = Extract<GameEvent, { t: 'score' }>[];
interface Saved { setup: Setup; state: State; log: Log }

/** A match against bots that runs entirely in this browser. */
export class LocalGame {
  readonly playback: Playback;
  readonly chat = new Chatter(() => this.onChat());
  onChat: () => void = () => undefined;
  private banter: Banter;
  private ended: Scene['finale'] = null;
  private log: Log;

  private constructor(readonly setup: Setup, private state: State, log: Log) {
    this.log = log;
    this.playback = new Playback(viewFor(state, ME), log);
    this.banter = new Banter(this.chat, state.rules.players, state.rules.teams);
    this.playback.subscribe(() => {
      const { finale } = this.playback.scene;
      if (finale && finale !== this.ended) this.banter.handWon(finale.seat);
      this.ended = finale;
    });
  }

  static start(setup: Setup): LocalGame {
    const { state, events } = createMatch(buildRules(setup.game, setup.players, setup.options), cryptoRand);
    const g = new LocalGame(setup, state, []);
    g.playback.scene.redealt = events.some((e) => e.t === 'redeal');
    g.playback.deal();
    g.runBots([]);
    return g;
  }

  static saved(): LocalGame | null {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
      if (!raw || !isGameId(raw.setup.game) || raw.state.phase === 'matchOver') return null;
      buildRules(raw.setup.game, raw.setup.players, raw.setup.options);
      return new LocalGame(raw.setup, raw.state, raw.log);
    } catch {
      return null;
    }
  }

  say(id: Reaction, to?: number): void {
    this.chat.hear(ME, id, to);
    this.banter.answer(id, to);
  }
  stop(): void {
    this.playback.stop();
    this.chat.stop();
  }

  move(m: Move): void {
    // A quick second tap can arrive before the screen has caught up with the first.
    const shown = this.playback.scene.view;
    if (this.playback.scene.dealing || shown.turn !== ME || shown.handNumber !== this.state.hand || !isLegal(this.state, ME, m)) return;
    if (m.t === 'play' && m.slam) this.banter.slammed();
    this.runBots([this.apply(ME, m)]);
  }
  nextHand(): void {
    if (this.state.phase !== 'handOver') return;
    const { state, events } = startHand(this.state, cryptoRand);
    this.state = state;
    this.log = [];
    this.runBots([{ events, view: viewFor(state, ME) }]);
  }

  private apply(seat: number, m: Move): Step {
    const { state, events } = applyMove(this.state, seat, m);
    this.state = state;
    this.log = [...this.log, ...events.filter((e) => e.t === 'score')];
    return { events, view: viewFor(state, ME) };
  }
  private runBots(steps: Step[]): void {
    while (this.state.phase === 'play' && this.state.turn !== ME) {
      const seat = this.state.turn;
      const v = viewFor(this.state, seat);
      steps.push(this.apply(seat, withStyle(v, chooseMove(v, this.setup.level, cryptoRand), cryptoRand)));
    }
    if (this.state.phase === 'matchOver') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ setup: this.setup, state: this.state, log: this.log } satisfies Saved));
    this.playback.push(steps);
  }
}
