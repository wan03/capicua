import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import {
  endTotal, hi, isDouble, lo, openEnds, place, cloneBoard, sideOf, sumPips,
  type ArmIndex, type Move, type Tile, type View,
} from '@capicua/engine';
import { bounds, fitBoard, layoutBoard, type Fit, type Spot } from './layout.ts';
import type { Note, Scene } from './playback.ts';
import { TileArt, TileSvg } from './tile.tsx';
import type { Text } from './i18n.ts';

export interface TableProps {
  t: Text;
  title: string;
  scene: Scene;
  names: string[];
  /** Seats whose player has lost their connection. */
  away?: boolean[];
  /** Preset reactions on show, by seat. */
  said?: Record<number, string>;
  /** Seconds left for whoever has the turn, or null when nobody is being timed. */
  clock?: number | null;
  notice?: string | null;
  canContinue: boolean;
  onMove: (m: Move) => void;
  onNext: () => void;
  onAgain: () => void;
  onMenu: () => void;
  onLeave: () => void;
  children?: ComponentChildren;
}

export function Table(p: TableProps): JSX.Element {
  const { t, scene, names } = p;
  const { view: v } = scene;
  const [picked, setPicked] = useState<Tile | null>(null);
  const myTurn = v.phase === 'play' && v.turn === v.seat;
  const plays = v.legal.filter((m) => m.t === 'play');
  const armsOf = (tile: Tile) => plays.filter((m) => m.tile === tile).map((m) => m.arm);
  const arms = picked === null || !myTurn ? [] : armsOf(picked);

  useEffect(() => setPicked(null), [v]);
  const tap = (tile: Tile): void => {
    const options = armsOf(tile);
    if (options.length === 1) p.onMove({ t: 'play', tile, arm: options[0]! });
    else if (options.length > 1) setPicked(picked === tile ? null : tile);
  };
  const others = Array.from({ length: v.rules.players - 1 }, (_, i) => (v.seat + 1 + i) % v.rules.players);
  // Seats run in playing order; when play goes right, the next player sits on the right.
  if (v.rules.direction === 'ccw') others.reverse();

  let status = '';
  if (v.phase === 'play') {
    if (!myTurn) status = t.turnOf(names[v.turn]!);
    else if (arms.length) status = t.chooseEnd;
    else if (v.board.root === null && plays.length === 1 && v.mine.length > 1) status = t.mustPlay;
    else status = t.yourTurn;
  }

  return (
    <main class="table-screen">
      <header class="bar">
        <button class="icon" onClick={p.onMenu} aria-label={t.menu}><MenuIcon /></button>
        <Scores t={t} v={v} names={names} title={p.title} main />
      </header>

      <ul class="others" data-n={others.length}>
        {others.map((s) => (
          <Seat key={s} t={t} name={names[s]!} count={v.counts[s]!} turn={v.phase === 'play' && v.turn === s}
            mate={v.rules.teams && s % 2 === v.seat % 2} away={p.away?.[s] ?? false} note={scene.notes[s]} said={p.said?.[s]}
            clock={v.turn === s ? p.clock : null} />
        ))}
      </ul>

      <Felt t={t} v={v} picked={picked} arms={arms} onArm={(arm) => p.onMove({ t: 'play', tile: picked!, arm })}>
        {scene.redealt && v.board.root === null && <p class="felt-note">{t.redeal}</p>}
        {p.notice && <p class="felt-note" role="status">{p.notice}</p>}
        <div class="felt-facts">
          {v.rules.draw !== 'none' && <span>{t.boneyard(v.boneyard)}</span>}
          {v.rules.inPlay !== 'none' && v.board.root !== null && <span>{t.openEnds(endTotal(v.board, v.rules.layout))}</span>}
        </div>
      </Felt>

      <section class={`mine ${myTurn ? 'is-turn' : ''}`} aria-label={t.you}>
        <div class="mine-top">
          <p class="status">{status}{myTurn && p.clock != null && <b class={p.clock <= 5 ? 'low' : ''}> {p.clock}</b>}</p>
          <Bubble t={t} note={scene.notes[v.seat]} said={p.said?.[v.seat]} />
          {myTurn && v.legal.some((m) => m.t === 'draw') && <button class="small" onClick={() => p.onMove({ t: 'draw' })}>{t.draw}</button>}
          {myTurn && v.legal.some((m) => m.t === 'cede') && <button class="small" onClick={() => p.onMove({ t: 'cede' })}>{t.cede}</button>}
          {p.children}
        </div>
        <Hand t={t} tiles={v.mine} active={myTurn} playable={plays.map((m) => m.tile)} picked={picked} onTap={tap} />
      </section>

      <Announcer t={t} scene={scene} names={names} />
      {v.phase !== 'play' && scene.settled && v.result && <Summary {...p} />}
    </main>
  );
}

const MenuIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /></svg>
);

function sideName(t: Text, v: View, names: string[], side: number): string {
  if (v.rules.teams) return side === v.seat % 2 ? t.us : t.them;
  return side === v.seat ? t.you : names[side]!;
}

function Scores({ t, v, names, title, main }: { t: Text; v: View; names: string[]; title: string; main?: boolean }): JSX.Element {
  const mine = sideOf(v.rules, v.seat);
  const sides = v.scores.map((_, i) => i).sort((a, b) => Number(b === mine) - Number(a === mine));
  const Title = main ? 'h1' : 'p';
  return (
    <div class="scores">
      <Title class="scores-title">{title} <span>{t.target(v.rules.target)}</span></Title>
      <dl>
        {sides.map((s) => (
          <div key={s} class={s === mine ? 'mine-side' : ''}><dt>{sideName(t, v, names, s)}</dt><dd>{v.scores[s]}</dd></div>
        ))}
      </dl>
    </div>
  );
}

function Bubble({ t, note, said }: { t: Text; note?: Note; said?: string }): JSX.Element | null {
  if (said) return <span class="bubble said">{said}</span>;
  if (!note) return null;
  const text = note.t === 'pass' ? t.pass : note.t === 'drew' ? t.drew(note.n) : note.t === 'ceded' ? t.ceded : `${note.points > 0 ? '+' : ''}${note.points}`;
  return <span class={`bubble ${note.t}`}>{text}</span>;
}

function Seat(p: { t: Text; name: string; count: number; turn: boolean; mate: boolean; away: boolean; note?: Note; said?: string; clock?: number | null }): JSX.Element {
  return (
    <li class={`seat ${p.turn ? 'is-turn' : ''} ${p.mate ? 'mate' : ''}`}>
      <span class="seat-name">{p.name}{p.away && <em> {p.t.away}</em>}{p.turn && p.clock != null && <b class={p.clock <= 5 ? 'low' : ''}> {p.clock}</b>}</span>
      <span class="backs" role="img" aria-label={p.t.tilesLeft(p.count)}>
        {p.count > 10 ? <><i /><span class="count">{p.count}</span></> : Array.from({ length: p.count }, (_, i) => <i key={i} />)}
      </span>
      <Bubble t={p.t} note={p.note} said={p.said} />
    </li>
  );
}

function Hand(p: { t: Text; tiles: Tile[]; active: boolean; playable: Tile[]; picked: Tile | null; onTap: (x: Tile) => void }): JSX.Element {
  // Keep tiles where the player last saw them; new ones join at the end.
  const order = useRef<Tile[]>([]);
  const kept = order.current.filter((x) => p.tiles.includes(x));
  const fresh = p.tiles.filter((x) => !kept.includes(x));
  order.current = kept.length ? [...kept, ...fresh] : [...fresh].sort((a, b) => a - b);
  return (
    <div class="hand" data-many={p.tiles.length > 7 ? (p.tiles.length > 12 ? 'most' : 'more') : undefined}>
      {order.current.map((x) => {
        const name = p.t.tileName(lo(x), hi(x));
        const can = p.active && p.playable.includes(x);
        return (
          <button key={x} class={`hand-tile ${can ? 'can' : ''} ${p.picked === x ? 'picked' : ''} ${p.active && !can ? 'cannot' : ''}`}
            aria-disabled={!can} aria-pressed={p.picked === x} aria-label={can || !p.active ? p.t.playTile(name) : p.t.cannotPlay(name)}
            data-tile={x} onClick={() => can && p.onTap(x)}>
            <TileSvg a={lo(x)} b={hi(x)} />
          </button>
        );
      })}
    </div>
  );
}

function Felt(p: { t: Text; v: View; picked: Tile | null; arms: ArmIndex[]; onArm: (a: ArmIndex) => void; children: ComponentChildren }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const fit = useRef<Fit | undefined>(undefined);
  const [size, setSize] = useState({ w: 350, h: 330 });
  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const { board, rules } = p.v;
  if (board.root === null) fit.current = undefined;
  const f = (fit.current = fitBoard(board, size.w, size.h, size.w > 700 ? 40 : 30, fit.current));
  const spots = layoutBoard(board, f.width, f.height);

  // Where the picked tile would land on each open end.
  const ghosts: { arm: ArmIndex; spot: Spot }[] = [];
  if (p.picked !== null && board.root !== null) {
    for (const arm of p.arms) {
      const after = cloneBoard(board);
      place(after, p.picked, arm, rules.layout);
      // Lay it out without letting a new spinner re-centre the table.
      after.spinner = board.spinner;
      const spot = layoutBoard(after, f.width, f.height).find((s) => s.tile === p.picked);
      if (spot) ghosts.push({ arm, spot });
    }
  }
  const b = bounds([...spots, ...ghosts.map((g) => g.spot)]);
  const unit = Math.min(f.unit, size.w / (b.w + 0.6), size.h / (b.h + 0.6));
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const at = (s: Spot) => `translate(${size.w / 2 + (s.x - cx) * unit}px, ${size.h / 2 + (s.y - cy) * unit}px) rotate(${s.angle}deg) scale(${unit / 100})`;
  const ends = openEnds(board).map((e) => e.value).join(', ');
  const last = useRef<number | undefined>(undefined);
  const seen = useRef(new Set<number>());
  const newest = spots.length ? spots.map((s) => s.tile).find((x) => !seen.current.has(x)) : undefined;
  if (newest !== undefined) last.current = newest;
  seen.current = new Set(spots.map((s) => s.tile));

  return (
    <div class="felt" ref={box}>
      <svg width={size.w} height={size.h} role="group" aria-label={board.root === null ? p.t.emptyBoard : p.t.board(ends)}>
        {spots.map((s) => (
          <g key={s.tile} class={`placed ${s.tile === last.current ? 'newest' : ''}`} style={{ transform: at(s) }} data-placed={s.tile}>
            <g class="drop"><g transform="translate(-50 -100)"><TileArt a={s.first} b={s.second} /></g></g>
          </g>
        ))}
        {ghosts.map(({ arm, spot }) => (
          <g key={arm} class="ghost" style={{ transform: at(spot) }} role="button" tabIndex={0} data-arm={arm}
            aria-label={p.t.endOption(spot.first)} onClick={() => p.onArm(arm)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.onArm(arm); } }}>
            <rect class="ghost-hit" x="-85" y="-125" width="170" height="250" />
            <rect class="ghost-box" x="-46" y="-96" width="92" height="192" rx="15" />
          </g>
        ))}
      </svg>
      {p.children}
    </div>
  );
}

function Announcer({ t, scene, names }: { t: Text; scene: Scene; names: string[] }): JSX.Element {
  const lines = scene.spoken.flatMap((e) => {
    if (e.t === 'play') return [t.saidPlay(names[e.seat]!, t.tileName(lo(e.tile), hi(e.tile)))];
    if (e.t === 'pass') return [t.saidPass(names[e.seat]!)];
    if (e.t === 'deal') return [t.leads(names[e.leader]!)];
    return [];
  });
  if (scene.view.phase === 'play' && scene.view.turn === scene.view.seat) lines.push(t.yourTurn);
  return <p class="sr" aria-live="polite">{lines.join('. ')}</p>;
}

function Summary(p: TableProps): JSX.Element {
  const { t, scene, names } = p;
  const { view: v, log } = scene;
  const r = v.result!;
  const mine = sideOf(v.rules, v.seat);
  const over = v.phase === 'matchOver';
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);

  const teams = v.rules.teams;
  const title = over
    ? v.winner === mine ? (teams ? t.matchWonTeam : t.matchWon) : teams ? t.matchLostTeam : t.matchLost(names[v.winner!]!)
    : r.side === null ? t.tie
    : teams ? (r.side === mine ? t.weWonHand : t.theyWonHand)
    : r.side === mine ? t.youWonHand : t.wonHand(names[r.side]!);

  // Points made while playing are added up into one line per side.
  const rows = new Map<string, { side: number; kind: keyof Text['kinds']; points: number; paid: boolean }>();
  for (const e of log) {
    const key = `${e.side}${e.kind}${e.paid}`;
    const row = rows.get(key);
    if (row) row.points += e.points;
    else rows.set(key, { side: e.side, kind: e.kind, points: e.points, paid: e.paid });
  }
  const sorted = [...rows.values()].sort((a, b) => Number(b.side === mine) - Number(a.side === mine));

  return (
    <dialog class="sheet summary" ref={ref} onCancel={(e) => e.preventDefault()} aria-labelledby="sum-title">
      <h2 id="sum-title">{title}</h2>
      {over && scene.shutout && <p>{t.shutout}</p>}
      {r.how === 'blocked' && <p>{t.blocked}</p>}
      {r.how === 'target' && !over && <p>{t.reachedTarget}</p>}
      {sorted.length === 0 ? <p>{t.noPoints}</p> : (
        <table class="tally">
          <tbody>
            {sorted.map((row) => (
              <tr key={`${row.side}${row.kind}${row.paid}`} class={row.paid ? '' : 'unpaid'}>
                <td>{sideName(t, v, names, row.side)}</td>
                <td>{t.kinds[row.kind]}{!row.paid && <small> {t.notPaid}</small>}</td>
                <td class="num">{row.points > 0 ? '+' : ''}{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Scores t={t} v={v} names={names} title={t.total} />
      <h3>{t.left}</h3>
      <ul class="leftovers">
        {r.hands.map((h, s) => (
          <li key={s}>
            <span>{s === v.seat ? t.you : names[s]}</span>
            <span class="mini">{h.map((x) => <TileSvg key={x} a={lo(x)} b={hi(x)} class={isDouble(x) ? 'dbl' : ''} />)}</span>
            <b>{sumPips(h)}</b>
          </li>
        ))}
      </ul>
      <div class="actions">
        {p.canContinue
          ? <button class="main" onClick={over ? p.onAgain : p.onNext}>{over ? t.playAgain : t.nextHand}</button>
          : <p class="waiting">{t.waitingNext}</p>}
        {over && <button onClick={p.onLeave}>{t.leave}</button>}
      </div>
    </dialog>
  );
}
