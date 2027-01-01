import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import {
  buildRules, GAMES, optionsFor, type BotLevel, type GameId, type Overrides, type Rules,
} from '@capicua/engine';
import { describeRules, detectLang, TEXT, type Lang, type Text } from './i18n.ts';
import type { Config } from '../../server/src/protocol.ts';
import { CODE } from '../../server/src/protocol.ts';
import { LocalGame, type Setup } from './local.ts';
import { OnlineTable, savedName } from './online.ts';
import { CreateForm, JoinCode, JoinScreen, OnlineScreen } from './online-screens.tsx';
import { useScene } from './playback.ts';
import { isMuted, setMuted } from './sound.ts';
import { Mosaic, Palms, Title } from './art.tsx';
import { getTempo, setTempo, type Tempo } from './pace.ts';
import { TablePicker } from './picker.tsx';
import { hideReactions, reactionsHidden } from './reactions.tsx';
import { Table } from './table.tsx';
import { HOUSE, savedStyle, saveStyle, tableFor, type TableStyle } from './tables.tsx';
import { Capicua } from './tile.tsx';

const GROUPS: { key: keyof Text['groups']; games: GameId[] }[] = [
  { key: 'latin', games: ['dominicano', 'boricua200', 'boricua500', 'cubano', 'venezolano', 'mexicano', 'colombiano', 'internacional', 'jamaican', 'haitian'] },
  { key: 'brazil', games: ['batida', 'ponta5'] },
  { key: 'classic', games: ['block', 'draw'] },
  { key: 'points', games: ['allFives', 'sniff', 'fivesThrees'] },
];
const BOT_NAMES = ['Altagracia', 'Ramón', 'Milagros'];

type Screen = { at: 'home' } | { at: 'setup'; game: GameId } | { at: 'play'; match: LocalGame }
  | { at: 'join'; code: string } | { at: 'online'; online: OnlineTable; retry: () => OnlineTable; game: GameId };

/** The screen a link opens: /t/CODE is a table, anything else is the start page. */
function fromAddress(): Screen {
  const code = /^\/t\/([^/]+)\/?$/.exec(location.pathname)?.[1]?.toUpperCase();
  return code && CODE.test(code) ? { at: 'join', code } : { at: 'home' };
}

export function App(): JSX.Element {
  const [lang, setLang] = useState<Lang>(detectLang);
  const [screen, setScreen] = useState<Screen>(fromAddress);
  const t = TEXT[lang];
  const pickLang = (l: Lang): void => {
    localStorage.setItem('capicua.lang', l);
    setLang(l);
  };
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { window.scrollTo(0, 0); }, [screen]);

  // The phone's back button returns to the start page instead of leaving the site.
  const go = (s: Screen): void => {
    const path = s.at === 'join' ? `/t/${s.code}` : location.pathname;
    if (screen.at === 'home') history.pushState({ inside: true }, '', path + location.search);
    setScreen(s);
  };
  const home = (): void => {
    if (history.state?.inside) return history.back();
    history.replaceState(null, '', `/${location.search}`);
    setScreen({ at: 'home' });
  };
  useEffect(() => {
    const back = () => {
      // Going forward again returns to an online table.
      setScreen(fromAddress());
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  // Leaving the screen drops the connection but keeps the seat, so the link still works.
  const online = screen.at === 'online' ? screen.online : null;
  useEffect(() => () => online?.stop(), [online]);
  const connect = (make: () => OnlineTable, game: GameId): void => go({ at: 'online', online: make(), retry: make, game });

  if (screen.at === 'online') {
    return <OnlineScreen t={t} lang={lang} onLang={pickLang} online={screen.online} onHome={home}
      onBots={() => { history.replaceState(history.state, '', `/${location.search}`); setScreen({ at: 'setup', game: screen.online.table?.config.game ?? screen.game }); }}
      onRetry={() => {
        const code = screen.online.table?.code;
        // Someone who created a table goes back to it rather than opening another.
        connect(code ? () => new OnlineTable(code, savedName(), null) : screen.retry, screen.game);
      }} />;
  }
  if (screen.at === 'join') {
    const { code } = screen;
    return <JoinScreen t={t} code={code} onHome={home} onJoin={(name) => connect(() => new OnlineTable(code, name, null), 'dominicano')} />;
  }
  if (screen.at === 'play') {
    return <BotTable key={screen.match.setup.game} t={t} lang={lang} onLang={pickLang} match={screen.match}
      onAgain={() => go({ at: 'play', match: LocalGame.start(screen.match.setup) })} onLeave={home} />;
  }
  if (screen.at === 'setup') {
    return <SetupScreen t={t} lang={lang} game={screen.game} onBack={home}
      onPlay={(s) => go({ at: 'play', match: LocalGame.start(s) })}
      onCreate={(name, config) => connect(() => new OnlineTable(null, name, config), config.game)} />;
  }
  return <Home t={t} lang={lang} onLang={pickLang} onPick={(game) => go({ at: 'setup', game })}
    onNow={() => go({ at: 'play', match: LocalGame.start({ game: 'dominicano', players: 4, options: {}, level: 'normal' }) })}
    onContinue={(match) => go({ at: 'play', match })} onJoin={(code) => go({ at: 'join', code })} />;
}

function LangSwitch({ t, lang, onLang }: { t: Text; lang: Lang; onLang: (l: Lang) => void }): JSX.Element {
  return (
    <div class="lang" role="group" aria-label={t.language}>
      {(['es', 'en'] as const).map((l) => (
        <button key={l} lang={l} aria-pressed={l === lang} onClick={() => onLang(l)}>{l === 'es' ? 'Español' : 'English'}</button>
      ))}
    </div>
  );
}

function Home(p: { t: Text; lang: Lang; onLang: (l: Lang) => void; onPick: (g: GameId) => void; onNow: () => void; onContinue: (m: LocalGame) => void; onJoin: (code: string) => void }): JSX.Element {
  const { t } = p;
  const saved = useMemo(() => LocalGame.saved(), []);
  return (
    <main class="home">
      <header class="hero">
        <LangSwitch {...p} />
        <h1 class="sr">Capicúa</h1>
        <Title />
        <div class="hero-side">
          <p>{t.tagline}</p>
          {saved && <button class="main continue" onClick={() => p.onContinue(saved)}>{t.continueMatch}<small>{t.games[saved.setup.game][0]}</small></button>}
          <button class={saved ? '' : 'main'} onClick={p.onNow}>{t.playNow}<small>{t.playNowNote(t.games.dominicano[0])}</small></button>
          <JoinCode t={t} onJoin={p.onJoin} />
        </div>
        <Palms />
      </header>
      <h2>{t.pickGame}</h2>
      {GROUPS.map((g) => (
        <section key={g.key} class="group">
          <h3>{t.groups[g.key]}</h3>
          <ul>
            {g.games.map((id) => {
              const [name, place, line] = t.games[id];
              return (
                <li key={id}><button class="game" data-game={id} onClick={() => p.onPick(id)}>
                  <Mosaic game={id} />
                  <span class="game-text"><b>{name}</b><span class="place">{place}</span><span class="line">{line}</span></span>
                </button></li>
              );
            })}
          </ul>
        </section>
      ))}
      <section class="lesson">
        <Capicua />
        <div><h2>{t.heroTitle}</h2><p>{t.hero}</p></div>
      </section>
      <footer><a href="https://github.com/wan03/capicua">{t.source}</a><span>{t.licence}</span></footer>
    </main>
  );
}

/** Pick one of a few values. */
export function Choice<T extends string | number>(p: { label: string; value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void }): JSX.Element {
  return (
    <fieldset class="choice">
      <legend>{p.label}</legend>
      <div>{p.options.map(([v, text]) => (
        <button key={String(v)} type="button" aria-pressed={v === p.value} onClick={() => p.onPick(v)}>{text}</button>
      ))}</div>
    </fieldset>
  );
}

export function optionText(t: Text, key: keyof Rules, value: string | number | boolean): string {
  const named = t.optionValues[key]?.[String(value)];
  if (named) return named;
  if (typeof value === 'boolean') return value ? t.on : t.off;
  if (value === 0) return t.none;
  return String(value);
}

export function RulesList({ rules, lang }: { rules: Rules; lang: Lang }): JSX.Element {
  return <ul class="rules">{describeRules(rules, lang).map((line) => <li key={line}>{line}</li>)}</ul>;
}

export function RuleOptions(p: { t: Text; game: GameId; players: number; options: Overrides; onChange: (o: Overrides) => void }): JSX.Element {
  const { t } = p;
  const rules = buildRules(p.game, p.players, p.options);
  const preset = buildRules(p.game, p.players);
  const entries = Object.entries(optionsFor(p.game, p.players)) as [keyof Rules, readonly (string | number | boolean)[]][];
  const set = (key: keyof Rules, value: string | number | boolean): void => {
    const next = { ...p.options, [key]: value };
    if (value === preset[key]) delete next[key];
    p.onChange(next);
  };
  return (
    <>
      {entries.filter(([, values]) => values.length > 1).map(([key, values]) => (
        <label class={`option ${t.optionValues[key] ? 'long' : ''}`} key={key}>
          <span>{t.optionNames[key]}</span>
          <select value={String(rules[key])} data-option={key}
            onChange={(e) => set(key, values.find((x) => String(x) === e.currentTarget.value)!)}>
            {values.map((x) => <option key={String(x)} value={String(x)}>{optionText(t, key, x)}</option>)}
          </select>
        </label>
      ))}
      {Object.keys(p.options).length > 0 && <button class="quiet" onClick={() => p.onChange({})}>{t.reset}</button>}
    </>
  );
}

/** The table this player likes, kept for every game on this device. */
function useStyle(): [TableStyle, (s: TableStyle) => void] {
  const [style, set] = useState(savedStyle);
  return [style, (s) => { saveStyle(s); set(s); }];
}

function SetupScreen(p: { t: Text; lang: Lang; game: GameId; onBack: () => void; onPlay: (s: Setup) => void; onCreate: (name: string, c: Config) => void }): JSX.Element {
  const { t, game } = p;
  const counts = GAMES[game].counts;
  const [players, setPlayers] = useState<number>(counts.at(-1)!);
  const [level, setLevel] = useState<BotLevel>('normal');
  const [options, setOptions] = useState<Overrides>({});
  const [online, setOnline] = useState(false);
  const [style, setStyle] = useStyle();
  const [name, place] = t.games[game];
  return (
    <main class="setup">
      <button class="quiet back" onClick={p.onBack}>{t.back}</button>
      <Mosaic game={game} across={6} down={1} />
      <h1>{name}</h1>
      <p class="place">{place}</p>
      {counts.length > 1 && <Choice label={t.players} value={players} options={counts.map((n) => [n, String(n)] as const)}
        onPick={(n) => { setPlayers(n); setOptions({}); }} />}
      <Choice label={t.bots} value={level} options={[['easy', t.easy], ['normal', t.normal]]} onPick={setLevel} />
      <div class="actions">
        <button class="main" onClick={() => p.onPlay({ game, players, options, level })}>{t.playBots}</button>
        <button aria-expanded={online} onClick={() => setOnline(!online)}>{t.playOnline}</button>
      </div>
      {online && <CreateForm t={t} onCreate={(who, turnSeconds) => p.onCreate(who, { game, players: players as Config['players'], options, level, turnSeconds, paint: tableFor(style, HOUSE[game]) })} />}
      <TablePicker t={t} house={HOUSE[game]} houseName={t.houseTable} style={style} onStyle={setStyle} />
      <details><summary>{t.options}</summary><RuleOptions t={t} game={game} players={players} options={options} onChange={setOptions} /></details>
      <h2>{t.howItWorks}</h2>
      <RulesList rules={buildRules(game, players, options)} lang={p.lang} />
    </main>
  );
}

export function Menu(p: { t: Text; lang: Lang; onLang: (l: Lang) => void; rules: Rules; note?: string; onLeave: () => void; onClose: () => void; children?: ComponentChildren }): JSX.Element {
  const { t } = p;
  const ref = useRef<HTMLDialogElement>(null);
  const [muted, setM] = useState(isMuted);
  const [tempo, setT] = useState(getTempo);
  const [quiet, setQuiet] = useState(reactionsHidden);
  useEffect(() => { ref.current!.showModal(); }, []);
  return (
    <dialog class="sheet menu" ref={ref} onClose={p.onClose} aria-label={t.menu}
      onClick={(e) => { if (e.target === ref.current) ref.current!.close(); }}>
      <div class="sheet-body">
        {p.children}
        <Choice label={t.sound} value={muted ? 0 : 1} options={[[1, t.on], [0, t.off]]} onPick={(v) => { setMuted(!v); setM(!v); }} />
        <Choice label={t.showReactions} value={quiet ? 0 : 1} options={[[1, t.on], [0, t.off]]} onPick={(v) => { hideReactions(!v); setQuiet(!v); }} />
        <Choice<Tempo> label={t.tempo} value={tempo} options={(['calm', 'normal', 'fast'] as const).map((x) => [x, t.tempos[x]] as const)} onPick={(x) => { setTempo(x); setT(x); }} />
        <LangSwitch {...p} />
        <h2>{t.rulesOf}</h2>
        <RulesList rules={p.rules} lang={p.lang} />
        {p.note && <p>{p.note}</p>}
        <div class="actions">
          <button class="main" onClick={() => ref.current!.close()}>{t.stay}</button>
          <button onClick={p.onLeave}>{t.leave}</button>
        </div>
      </div>
    </dialog>
  );
}

function BotTable(p: { t: Text; lang: Lang; onLang: (l: Lang) => void; match: LocalGame; onAgain: () => void; onLeave: () => void }): JSX.Element {
  const { t, match } = p;
  const scene = useScene(match.playback);
  const [menu, setMenu] = useState(false);
  const [style, setStyle] = useStyle();
  const [, bump] = useState(0);
  useEffect(() => {
    match.onChat = () => bump((n) => n + 1);
    return () => match.stop();
  }, [match]);
  const seats = scene.view.rules.players;
  const names = seats === 2 ? [t.you, BOT_NAMES[1]!] : [t.you, ...BOT_NAMES.slice(0, seats - 1)];
  return (
    <>
      <Table t={t} title={t.games[match.setup.game][0]} scene={scene} names={names} canContinue paint={tableFor(style, HOUSE[match.setup.game])} family={style.family}
        said={match.chat.said} onSay={(id, to) => match.say(id, to)}
        onMove={(m) => match.move(m)} onSkipDeal={() => match.playback.skipDeal()} onNext={() => match.nextHand()} onAgain={p.onAgain}
        onMenu={() => setMenu(true)} onLeave={p.onLeave} />
      {menu && <Menu t={t} lang={p.lang} onLang={p.onLang} rules={scene.view.rules} note={t.leaveAsk} onLeave={p.onLeave} onClose={() => setMenu(false)}>
        <TablePicker t={t} house={HOUSE[match.setup.game]} houseName={t.houseTable} style={style} onStyle={setStyle} />
      </Menu>}
    </>
  );
}
