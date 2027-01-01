import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { buildRules } from '@capicua/engine';
import { CODE, CODE_LETTERS, NAME_MAX, TURN_SECONDS, type Config } from '../../server/src/protocol.ts';
import { Choice, Menu, RulesList } from './app.tsx';
import type { Lang, Text } from './i18n.ts';
import { hasSeat, savedName, type OnlineTable } from './online.ts';
import { useScene, type Playback } from './playback.ts';
import { TablePicker, TableSheet, type PickerProps } from './picker.tsx';
import { Table } from './table.tsx';
import { HOUSE, isTable, onlineStyle, savedStyle, saveOnlineStyle, tableFor } from './tables.tsx';

export function NameField(p: { t: Text; value: string; onInput: (v: string) => void }): JSX.Element {
  return (
    <label class="field">
      <span>{p.t.nickname}</span>
      <input name="name" value={p.value} maxLength={NAME_MAX} autocomplete="nickname" required onInput={(e) => p.onInput(e.currentTarget.value)} />
    </label>
  );
}

export function CreateForm(p: { t: Text; onCreate: (name: string, turnSeconds: Config['turnSeconds']) => void }): JSX.Element {
  const { t } = p;
  const [name, setName] = useState(savedName);
  const [seconds, setSeconds] = useState<Config['turnSeconds']>(30);
  return (
    <form class="panel" onSubmit={(e) => { e.preventDefault(); if (name.trim()) p.onCreate(name.trim(), seconds); }}>
      <NameField t={t} value={name} onInput={setName} />
      <Choice label={t.timer} value={seconds} options={TURN_SECONDS.map((n) => [n, t.seconds(n)] as const)} onPick={setSeconds} />
      <div class="actions"><button class="main">{t.createTable}</button></div>
    </form>
  );
}

/** Typing or pasting a code, or a whole link, both work. */
export function JoinCode({ t, onJoin }: { t: Text; onJoin: (code: string) => void }): JSX.Element {
  const [text, setText] = useState('');
  const letters = (x: string) => [...x.toUpperCase()].filter((c) => CODE_LETTERS.includes(c)).join('');
  const fromLink = /\/t\/([A-Za-z0-9]{6})/.exec(text)?.[1];
  const code = (fromLink ?? letters(text)).toUpperCase();
  return (
    <form class="join" onSubmit={(e) => { e.preventDefault(); if (CODE.test(code)) onJoin(code); }}>
      <label class="field">
        <span>{t.joinTitle}</span>
        <input name="code" value={text} aria-label={t.joinCode} placeholder="ABC234" autocomplete="off" autocapitalize="characters" spellcheck={false}
          onInput={(e) => setText(e.currentTarget.value)} />
      </label>
      <button disabled={!CODE.test(code)}>{t.join}</button>
    </form>
  );
}

export function JoinScreen(p: { t: Text; code: string; onJoin: (name: string) => void; onHome: () => void }): JSX.Element {
  const [name, setName] = useState(savedName);
  // Coming back to a table where this browser already has a seat needs no questions.
  useEffect(() => { if (hasSeat(p.code) && name) p.onJoin(name); }, []);
  return (
    <main class="setup">
      <button class="quiet back" onClick={p.onHome}>{p.t.startPage}</button>
      <h1>{p.code}</h1>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) p.onJoin(name.trim()); }}>
        <NameField t={p.t} value={name} onInput={setName} />
        <div class="actions"><button class="main">{p.t.sitDown}</button></div>
      </form>
    </main>
  );
}

const reopens = (lang: Lang): string => {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.toLocaleTimeString(lang === 'es' ? 'es-DO' : 'en-US', { hour: 'numeric', minute: '2-digit' });
};

export function OnlineScreen(p: {
  t: Text; lang: Lang; onLang: (l: Lang) => void; online: OnlineTable;
  onHome: () => void; onBots: () => void; onRetry: () => void;
}): JSX.Element {
  const { t, online } = p;
  const [, bump] = useState(0);
  useEffect(() => {
    bump((n) => n + 1);
    return online.subscribe(() => bump((n) => n + 1));
  }, [online]);
  const leave = (): void => { online.leave(); p.onHome(); };

  const { status, table, playback } = online;
  if (status === 'quota') return <Notice t={t} title={t.quotaTitle} body={t.quotaBody(reopens(p.lang))} onBots={p.onBots} onHome={p.onHome} />;
  if (status === 'offline') return <Notice t={t} title={t.offlineTitle} body={t.offlineBody} onBots={p.onBots} onHome={p.onHome} onRetry={p.onRetry} />;
  if (status === 'missing' || status === 'full' || status === 'elsewhere' || status === 'broken') {
    const text = { missing: t.tableMissing, full: t.tableFull, elsewhere: t.otherTab, broken: t.brokenTable }[status];
    return <Notice t={t} title={text} onHome={p.onHome} onRetry={status === 'elsewhere' ? p.onRetry
      // Usually an old copy of the page talking to a newer server.
      : status === 'broken' ? () => location.reload() : undefined} />;
  }
  if (!table) return <main class="setup" aria-busy="true"><h1 class="calm">{t.connecting}…</h1></main>;
  if (table.started && playback) return <OnlineMatch {...p} playback={playback} onLeave={leave} />;
  return <Lobby t={t} lang={p.lang} online={online} onLeave={leave} />;
}

function Notice(p: { t: Text; title: string; body?: string; onBots?: () => void; onHome: () => void; onRetry?: () => void }): JSX.Element {
  return (
    <main class="setup notice">
      <h1 class="calm">{p.title}</h1>
      {p.body && <p>{p.body}</p>}
      <div class="actions">
        {p.onBots && <button class="main" onClick={p.onBots}>{p.t.playBots}</button>}
        {p.onRetry && <button onClick={p.onRetry}>{p.t.tryAgain}</button>}
        <button onClick={p.onHome}>{p.t.startPage}</button>
      </div>
    </main>
  );
}

function Lobby({ t, lang, online, onLeave }: { t: Text; lang: Lang; online: OnlineTable; onLeave: () => void }): JSX.Element {
  const table = online.table!;
  const { config, seats, code } = table;
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/t/${code}`;
  const rules = buildRules(config.game, config.players, config.options);
  const host = table.host === online.seat || seats[table.host]?.away === true;
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be refused; the link is on screen to copy by hand.
    }
  };
  return (
    <main class="setup lobby">
      <button class="quiet back" onClick={onLeave}>{t.leave}</button>
      <h1>{t.games[config.game][0]}</h1>
      {online.status !== 'open' && <p class="offline-bar" role="status">{t.reconnecting}…</p>}
      <section class="panel">
        <h2>{t.invite}</h2>
        <p class="code"><span class="sr">{t.code}</span>{code}</p>
        <p class="link">{link}</p>
        <div class="pair">
          <button onClick={() => void copy()}>{copied ? t.copied : t.copyLink}</button>
          {'share' in navigator && <button onClick={() => void navigator.share({ title: 'Capicúa', url: link }).catch(() => undefined)}>{t.share}</button>}
        </div>
      </section>
      <h2>{t.seats}</h2>
      <ol class="seats">
        {seats.map((s, i) => (
          <li key={i} class={rules.teams ? `team-${i % 2}` : ''}>
            {rules.teams && <span class="team">{i % 2 === online.seat % 2 ? t.us : t.them}</span>}
            {s ? <b>{s.name}{i === table.host && <small> {t.host}</small>}{s.away && <small> {t.away}</small>}</b> : <span class="empty">{t.emptySeat}</span>}
            {!s && !table.started && <button class="small" onClick={() => online.sit(i)}>{t.takeSeat}</button>}
          </li>
        ))}
      </ol>
      <div class="actions">
        {table.started ? <p class="waiting" role="status">{t.joinNextHand}</p>
          : host ? <button class="main" onClick={() => online.start()}>{t.start}</button> : <p class="waiting" role="status">{t.waitingHost}</p>}
      </div>
      <h2>{t.howItWorks}</h2>
      <p class="facts">{t.timer}: {t.seconds(config.turnSeconds)}. {t.bots}: {config.level === 'easy' ? t.easy : t.normal}.</p>
      <RulesList rules={rules} lang={lang} />
    </main>
  );
}
const BOTS = ['Altagracia', 'Ramón', 'Milagros', 'Chago'];

function OnlineMatch(p: { t: Text; lang: Lang; onLang: (l: Lang) => void; online: OnlineTable; playback: Playback; onLeave: () => void }): JSX.Element {
  const { t, online } = p;
  const scene = useScene(p.playback);
  const [menu, setMenu] = useState(false);
  const [painting, setPainting] = useState(false);
  const [style, setStyle] = useState(() => onlineStyle(online.table!.code));
  const [mine] = useState(savedStyle);
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(timer);
  }, []);
  const table = online.table!;
  const name = (i: number): string => (i === online.seat ? t.you : table.seats[i]?.name ?? BOTS[i]!);
  const names = table.seats.map((_, i) => name(i));
  // Matches opened before the painting was kept with the table still show each player their own.
  const { paint } = table.config;
  const shared = isTable(paint);
  const picker: PickerProps = {
    t, style, house: shared ? paint : tableFor(mine, HOUSE[table.config.game]), houseName: shared ? t.hostTable : t.yourTable,
    onStyle: (s) => { saveOnlineStyle(table.code, s); setStyle(s); },
  };

  const left = online.deadline === null ? null : Math.max(0, Math.ceil((online.deadline - Date.now()) / 1000));
  // The server allows extra time for the moves to be shown; the clock starts after that.
  const clock = left === null || scene.view.phase !== 'play' || left > table.config.turnSeconds ? null : left;
  const notice = online.status !== 'open' ? `${t.reconnecting}…`
    : online.auto === null ? null
    : online.auto === online.seat ? t.playedForYou : t.playedFor(names[online.auto]!);

  return (
    <>
      <Table t={t} title={t.games[table.config.game][0]} scene={scene} names={names} away={table.seats.map((s) => s?.away ?? false)}
        paint={tableFor(style, picker.house)} family={style.family} said={online.chat.said} onSay={(id, to) => online.react(id, to)} clock={clock} notice={notice} canContinue={online.status === 'open'}
        onMove={(m) => online.move(m)} onSkipDeal={() => p.playback.skipDeal()} onNext={() => online.next()} onAgain={() => online.next()} onMenu={() => setMenu(true)} onPaint={() => setPainting(true)} onLeave={p.onLeave} />
      {painting && <TableSheet {...picker} onClose={() => setPainting(false)} />}
      {menu && (
        <Menu t={t} lang={p.lang} onLang={p.onLang} rules={scene.view.rules} note={t.leaveOnline} onLeave={p.onLeave} onClose={() => setMenu(false)}>
          <p class="facts">{t.code}: <b>{table.code}</b></p>
          <TablePicker {...picker} />
        </Menu>
      )}
    </>
  );
}
