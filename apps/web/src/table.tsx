import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import {
  endTotal, hi, isDouble, lo, openEnds, place, cloneBoard, sideOf, sumPips,
  type ArmIndex, type Move, type Tile, type View,
} from '@capicua/engine';
import { bounds, fitBoard, layoutBoard, type Fit, type Spot } from './layout.ts';
import { Confetti, Medallion, Palms } from './art.tsx';
import { PACE, paced, still } from './pace.ts';
import type { Last, Note, Scene } from './playback.ts';
import { Painting, TABLES } from './tables.tsx';
import { Say, Stage, type Said } from './reactions.tsx';
import type { Reaction, TableId } from '../../server/src/protocol.ts';
import { TileArt, TileSvg } from './tile.tsx';
import type { Text } from './i18n.ts';

export interface TableProps {
  t: Text;
  title: string;
  scene: Scene;
  names: string[];
  /** How the table is painted, and the family name on it. */
  paint: TableId;
  family: string;
  /** Seats whose player has lost their connection. */
  away?: boolean[];
  /** Reactions on show, by the seat of whoever made them. */
  said: Record<number, Said>;
  onSay: (id: Reaction, to?: number) => void;
  /** Seconds left for whoever has the turn, or null when nobody is being timed. */
  clock?: number | null;
  notice?: string | null;
  canContinue: boolean;
  onMove: (m: Move) => void;
  onSkipDeal: () => void;
  onNext: () => void;
  onAgain: () => void;
  onMenu: () => void;
  /** Shows a button to change the painting. */
  onPaint?: () => void;
  onLeave: () => void;
  children?: ComponentChildren;
}

export function Table(p: TableProps): JSX.Element {
  const { t, scene, names } = p;
  const { view: v } = scene;
  const [picked, setPicked] = useState<Tile | null>(null);
  const [asked, setAsked] = useState<number | null>(null);
  /** The next tile comes down hard. */
  const [slam, setSlam] = useState(false);
  /** Where on the screen the player's own tile was when it left their hand. */
  const from = useRef<DOMRect | null>(null);
  const myTurn = v.phase === 'play' && v.turn === v.seat && !scene.dealing;
  const plays = v.legal.filter((m) => m.t === 'play');
  const armsOf = (tile: Tile) => plays.filter((m) => m.tile === tile).map((m) => m.arm);
  const arms = picked === null || !myTurn ? [] : armsOf(picked);

  useEffect(() => setPicked(null), [v]);
  useEffect(() => setAsked(null), [v.handNumber, v.phase]);
  const put = (tile: Tile, arm: ArmIndex, hard = slam): void => {
    from.current = document.querySelector(`[data-tile="${tile}"] .tile`)?.getBoundingClientRect() ?? null;
    setSlam(false);
    p.onMove({ t: 'play', tile, arm, ...(hard ? { slam: true } : {}) });
  };
  const tap = (tile: Tile, hard: boolean): void => {
    const options = armsOf(tile);
    if (hard) setSlam(true);
    if (options.length === 1) put(tile, options[0]!, hard || slam);
    else if (options.length > 1) setPicked(picked === tile ? null : tile);
  };
  /** A tile let go over the table lands on the nearest end where it fits. */
  const drop = (tile: Tile, x: number, y: number, hard: boolean): void => {
    const felt = document.querySelector('.felt')!.getBoundingClientRect();
    if (y > felt.bottom) return setPicked(null);
    const options = armsOf(tile);
    const near = options.map((arm) => {
      const r = document.querySelector(`.ghost[data-arm="${arm}"]`)?.getBoundingClientRect();
      return { arm, far: r ? Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y) : 0 };
    }).sort((a, b) => a.far - b.far);
    if (near[0]) put(tile, near[0].arm, hard || slam);
  };

  let status = '';
  if (v.phase === 'play') {
    if (scene.dealing) status = t.dealing;
    else if (!myTurn) status = t.turnOf(names[v.turn]!);
    else if (arms.length) status = t.chooseEnd;
    else if (v.board.root === null && plays.length === 1 && v.mine.length > 1) status = t.mustPlay;
    else status = t.yourTurn;
  }
  const people = peopleAt(v, names);
  const me = people.find((x) => x.seat === v.seat)!;

  return (
    <main class="table-screen">
      <header class="bar">
        <button class="icon" onClick={p.onMenu} aria-label={t.menu}><MenuIcon /></button>
        <Scores t={t} v={v} people={people} title={p.title} main />
        {p.onPaint && <button class="icon paint" onClick={p.onPaint} aria-label={t.changeTable} title={t.changeTable}><PaintIcon /></button>}
      </header>

      <Felt t={t} scene={scene} people={people} picked={picked} arms={arms} from={from} asked={asked} paint={p.paint} family={p.family}
        onArm={(arm) => put(picked!, arm)} onSkip={p.onSkipDeal}>
        <ul class="others" data-n={people.length - 1}>
          {people.filter((x) => x !== me).map((x) => (
            <Seat key={x.seat} t={t} who={x} v={v} turn={v.phase === 'play' && v.turn === x.seat && !scene.dealing} dealing={scene.dealing}
              away={p.away?.[x.seat] ?? false} note={scene.notes[x.seat]} last={scene.last[x.seat]} said={p.said[x.seat]}
              clock={v.turn === x.seat ? p.clock : null} asked={asked === x.seat} onAsk={() => setAsked(asked === x.seat ? null : x.seat)} />
          ))}
        </ul>
        {scene.redealt && v.board.root === null && !scene.dealing && <p class="felt-note">{t.redeal}</p>}
        {p.notice && <p class="felt-note" role="status">{p.notice}</p>}
        <Stage t={t} said={p.said} names={names} />
        {scene.finale && <Finale t={t} scene={scene} people={people} />}
        <div class="felt-facts">
          {v.rules.draw !== 'none' && <span>{t.boneyard(v.boneyard)}</span>}
          {v.rules.inPlay !== 'none' && v.board.root !== null && <span>{t.openEnds(endTotal(v.board, v.rules.layout))}</span>}
        </div>
      </Felt>

      <section class={`mine ${myTurn ? 'is-turn' : ''}`} aria-label={t.you} data-tone={me.tone}>
        <div class="mine-top">
          <button class={`who ${myTurn ? 'is-turn' : ''}`} data-seat={v.seat} aria-pressed={asked === v.seat} aria-label={t.whatPlayed(names[v.seat]!)}
            onClick={() => setAsked(asked === v.seat ? null : v.seat)}>{me.mark}</button>
          {asked !== null && v.phase === 'play' && <Played t={t} v={v} who={people.find((x) => x.seat === asked)!} onClose={() => setAsked(null)} />}
          <p class={`status ${asked !== null ? 'sr' : ''}`}>{status}{myTurn && p.clock != null && <b class={p.clock <= 5 ? 'low' : ''}> {p.clock}</b>}</p>
          <Bubble t={t} note={scene.notes[v.seat]} said={p.said[v.seat]} />
          {v.phase === 'play' && v.mine.length > 0 && <button class="small slam" aria-pressed={slam} onClick={() => setSlam(!slam)}><SlamIcon /><span>{t.slam}</span></button>}
          {myTurn && v.legal.some((m) => m.t === 'draw') && <button class="small" onClick={() => p.onMove({ t: 'draw' })}>{t.draw}</button>}
          {myTurn && v.legal.some((m) => m.t === 'cede') && <button class="small" onClick={() => p.onMove({ t: 'cede' })}>{t.cede}</button>}
          <Say t={t} people={people.filter((x) => x !== me)} busy={p.said[v.seat] !== undefined} onSay={p.onSay} />
          {p.children}
        </div>
        <Hand key={v.handNumber} t={t} tiles={v.mine} active={myTurn} dealing={scene.dealing} slam={slam} playable={plays.map((m) => m.tile)} picked={picked}
          onTap={tap} onLift={setPicked} onDrop={drop} />
      </section>

      <Announcer t={t} scene={scene} names={names} />
      {v.phase !== 'play' && scene.settled && v.result && <Summary {...p} people={people} />}
    </main>
  );
}

type Place = 'bottom' | 'left' | 'top' | 'right';
interface Person { seat: number; name: string; mark: string; place: Place; tone: 'us' | 'them' | 'third' | 'fourth'; mate: boolean }

/** Who sits where around the table, from this player's side, and in which colour. */
function peopleAt(v: View, names: string[]): Person[] {
  const { players: n, teams, direction } = v.rules;
  const turns = direction === 'ccw' ? ['bottom', 'right', 'top', 'left'] as const : ['bottom', 'left', 'top', 'right'] as const;
  const places: readonly Place[] = n === 2 ? ['bottom', 'top'] : n === 3 ? [turns[0], turns[1], turns[3]] : turns;
  const tones = teams ? ['us', 'them', 'us', 'them'] as const : ['us', 'them', 'third', 'fourth'] as const;
  const letters = (name: string, k: number) => [...name].slice(0, k).join('');
  return Array.from({ length: n }, (_, i) => {
    const seat = (v.seat + i) % n;
    const name = names[seat]!;
    const first = letters(name, 1).toUpperCase();
    const shared = names.some((x, s) => s !== seat && letters(x, 1).toUpperCase() === first);
    return { seat, name, mark: shared ? first + letters(name, 2).slice(first.length) : first, place: places[i]!, tone: tones[i]!, mate: teams && i === 2 };
  });
}

/** Everything one player has put down this hand, and the numbers they have shown they do not have. */
function Played({ t, v, who, onClose }: { t: Text; v: View; who: Person; onClose: () => void }): JSX.Element {
  const tiles = v.played[who.seat] ?? [];
  const lacks = Array.from({ length: 10 }, (_, n) => n).filter((n) => v.voids[who.seat]! & (1 << n));
  return (
    <div class="played" data-tone={who.tone} role="status">
      <p>{who.seat === v.seat ? t.youPlayed : t.played(who.name)}{lacks.length > 0 && <small>{t.lacks(lacks.join(', '))}</small>}</p>
      {tiles.length ? <span class="mini">{tiles.map((x) => <TileSvg key={x} a={lo(x)} b={hi(x)} />)}</span> : <span>{t.nothingYet}</span>}
      <button class="icon" onClick={onClose} aria-label={t.close}>×</button>
    </div>
  );
}

function Finale({ t, scene, people }: { t: Text; scene: Scene; people: Person[] }): JSX.Element {
  const { how, seat } = scene.finale!;
  const who = people.find((x) => x.seat === seat);
  return (
    <div class="finale" data-tone={who?.tone} data-how={how}>
      <p>{t.finale[how]}{who && <small>{who.name}</small>}</p>
    </div>
  );
}

const SlamIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 1l2.2 6 5.6-3.2-2.4 6L23 12l-5.6 2.2 2.4 6-5.6-3.2L12 23l-2.2-6-5.6 3.2 2.4-6L1 12l5.6-2.2-2.4-6L9.8 7z" fill="currentColor" /></svg>
);

const PaintIcon = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
    <path d="M12 3a9 9 0 0 0 0 18c1.4 0 2.1-1 1.8-2.1-.4-1.5.5-2.7 2-2.7H18a3 3 0 0 0 3-3C21 7.2 17 3 12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    <circle cx="7.6" cy="12.4" r="1.5" fill="#ffbe3d" /><circle cx="10" cy="8" r="1.5" fill="#6fe0dc" /><circle cx="14.9" cy="8" r="1.5" fill="#ff8f73" />
  </svg>
);

const MenuIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /></svg>
);

function sideName(t: Text, v: View, names: string[], side: number): string {
  if (v.rules.teams) return side === v.seat % 2 ? t.us : t.them;
  return side === v.seat ? t.you : names[side]!;
}

function Scores({ t, v, people, title, main }: { t: Text; v: View; people: Person[]; title: string; main?: boolean }): JSX.Element {
  const mine = sideOf(v.rules, v.seat);
  const sides = v.scores.map((_, i) => i).sort((a, b) => Number(b === mine) - Number(a === mine));
  const Title = main ? 'h1' : 'p';
  const names = [...people].sort((a, b) => a.seat - b.seat).map((x) => x.name);
  return (
    <div class="scores">
      <Title class="scores-title">{title} <span>{t.target(v.rules.target)}</span></Title>
      <dl>
        {sides.map((s) => {
          const team = people.filter((x) => sideOf(v.rules, x.seat) === s);
          return (
            <div key={s} class={s === mine ? 'mine-side' : ''} data-tone={team[0]!.tone}>
              <dt>{sideName(t, v, names, s)}</dt>
              <dd key={v.scores[s]}>{v.scores[s]}</dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function Bubble({ t, note, said }: { t: Text; note?: Note; said?: Said }): JSX.Element | null {
  if (said) return <span class="bubble said" key={said.key}>{t.reactions[said.id]}</span>;
  if (!note) return null;
  const text = note.t === 'pass' ? t.pass : note.t === 'drew' ? t.drew(note.n) : note.t === 'ceded' ? t.ceded : `${note.points > 0 ? '+' : ''}${note.points}`;
  return <span class={`bubble ${note.t}`}>{text}</span>;
}

function Seat(p: {
  t: Text; who: Person; v: View; turn: boolean; dealing: boolean; away: boolean; note?: Note; last?: Last; said?: Said;
  clock?: number | null; asked: boolean; onAsk: () => void;
}): JSX.Element {
  const { t, who } = p;
  const count = p.v.counts[who.seat]!;
  const relation = !p.v.rules.teams ? null : who.mate ? t.partner : t.rival;
  return (
    <li class={`seat at-${who.place} ${p.turn ? 'is-turn' : ''} ${who.mate ? 'mate' : ''} ${p.note?.t === 'pass' ? 'knocks' : ''}`} data-tone={who.tone}>
      <button class={`who ${p.turn ? 'is-turn' : ''}`} data-seat={who.seat} aria-pressed={p.asked} aria-label={t.whatPlayed(who.name)} onClick={p.onAsk}>{who.mark}</button>
      <span class="seat-name">
        {who.name}{relation && <small> {relation}</small>}{p.away && <em> {t.away}</em>}
      </span>
      {p.turn && p.clock != null && <b class={`seat-clock ${p.clock <= 5 ? 'low' : ''}`}>{p.clock}</b>}
      <span class="backs" role="img" aria-label={t.tilesLeft(count)}>
        {!p.dealing && (count > 10 ? <><i /><span class="count">{count}</span></> : Array.from({ length: count }, (_, i) => <i key={i} />))}
      </span>
      {p.last && !p.dealing && (
        <span class="last" key={p.last.t === 'play' ? p.last.tile : 'pass'}>
          {p.last.t === 'play' ? <TileSvg a={lo(p.last.tile)} b={hi(p.last.tile)} /> : <em>{t.pass}</em>}
        </span>
      )}
      <Bubble t={t} note={p.note} said={p.said} />
    </li>
  );
}

function Hand(p: {
  t: Text; tiles: Tile[]; active: boolean; dealing: boolean; slam: boolean; playable: Tile[]; picked: Tile | null;
  onTap: (x: Tile, hard: boolean) => void; onLift: (x: Tile | null) => void; onDrop: (x: Tile, px: number, py: number, hard: boolean) => void;
}): JSX.Element {
  // Keep tiles where the player last saw them; new ones join at the end.
  const order = useRef<Tile[]>([]);
  const kept = order.current.filter((x) => p.tiles.includes(x));
  const fresh = p.tiles.filter((x) => !kept.includes(x));
  order.current = kept.length ? [...kept, ...fresh] : [...fresh].sort((a, b) => a - b);
  /** The one tile being held, and the finger or mouse that holds it. */
  const drag = useRef<{ tile: Tile; el: HTMLElement; pointer: number; x: number; y: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  /** Holding a tile down winds it up for a slam. */
  const held = useRef(false);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** Puts the held tile back in its place. Every way a drag can end comes through here. */
  const release = () => {
    const d = drag.current;
    drag.current = null;
    clearTimeout(hold.current);
    if (d) {
      delete d.el.dataset.wound;
      delete d.el.dataset.lifted;
      d.el.style.transform = '';
    }
    return d;
  };
  const cancel = (): void => {
    if (release()?.moved) p.onLift(null);
  };
  useEffect(() => () => void release(), []);
  // The turn can end while a tile is in the air: time runs out, or the tile is played another way.
  useLayoutEffect(() => {
    if (drag.current && !(p.active && p.playable.includes(drag.current.tile))) cancel();
  });

  const down = (e: PointerEvent, tile: Tile): void => {
    if (e.button !== 0 || !e.isPrimary) return;
    cancel();
    dragged.current = false;
    held.current = false;
    const el = e.currentTarget as HTMLElement;
    drag.current = { tile, el, pointer: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    // From here on this tile hears about the pointer wherever it goes, so letting go is never missed.
    el.setPointerCapture(e.pointerId);
    hold.current = setTimeout(() => {
      held.current = true;
      el.dataset.wound = '';
    }, 420);
  };
  const move = (e: PointerEvent): void => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    if (e.buttons === 0) return cancel();
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 9) return;
      d.moved = true;
      if (!held.current) clearTimeout(hold.current);
      d.el.dataset.lifted = '';
      p.onLift(d.tile);
    }
    d.el.style.transform = `translate(${dx}px, ${dy - 14}px) rotate(${Math.max(-9, Math.min(9, dx / 14))}deg) scale(1.08)`;
  };
  const up = (e: PointerEvent): void => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    if (d.moved) {
      // The browser may send a click after a drag; it must not play the tile a second time.
      dragged.current = true;
      p.onDrop(d.tile, e.clientX, e.clientY, held.current);
    }
    release();
  };

  return (
    <div class="hand" data-dealing={p.dealing} data-slam={p.slam && p.active} data-many={p.tiles.length > 7 ? (p.tiles.length > 12 ? 'most' : 'more') : undefined}>
      {order.current.map((x, i) => {
        const name = p.t.tileName(lo(x), hi(x));
        const can = p.active && p.playable.includes(x);
        return (
          <button key={x} class={`hand-tile ${can ? 'can' : ''} ${p.picked === x ? 'picked' : ''} ${p.active && !can ? 'cannot' : ''}`}
            style={{ '--i': i }} aria-disabled={!can} aria-pressed={p.picked === x} aria-label={can || !p.active ? p.t.playTile(name) : p.t.cannotPlay(name)}
            data-tile={x} onClick={() => { if (can && !dragged.current) p.onTap(x, held.current); dragged.current = held.current = false; }}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => can && down(e, x)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel}>
            <TileSvg a={lo(x)} b={hi(x)} />
          </button>
        );
      })}
    </div>
  );
}

/** Room kept free around the tiles for the people at the table. */
function margins(people: Person[], w: number, h: number): Record<Place, number> {
  const has = (at: Place) => people.some((x) => x.place === at);
  const wide = w > 700;
  const side = wide ? 122 : h < 330 ? 86 : 55;
  return { left: has('left') ? side : 14, right: has('right') ? side : 14, top: has('top') ? (wide ? 92 : 68) : 14, bottom: 16 };
}

function Felt(p: {
  t: Text; scene: Scene; people: Person[]; picked: Tile | null; arms: ArmIndex[]; from: { current: DOMRect | null }; asked: number | null; paint: TableId; family: string;
  onArm: (a: ArmIndex) => void; onSkip: () => void; children: ComponentChildren;
}): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const fit = useRef<Fit | undefined>(undefined);
  const [size, setSize] = useState({ w: 350, h: 430 });
  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const { view: v } = p.scene;
  const owner = new Map(v.played.flatMap((tiles, seat) => tiles.map((x) => [x, p.people.find((q) => q.seat === seat)!] as const)));
  const recent = new Set(Object.values(p.scene.last).flatMap((l) => (l.t === 'play' ? [l.tile] : [])));
  const m = margins(p.people, size.w, size.h);
  const room = { w: size.w - m.left - m.right, h: size.h - m.top - m.bottom };
  const { board, rules } = v;
  if (board.root === null) fit.current = undefined;
  const f = (fit.current = fitBoard(board, room.w, room.h, size.w > 700 ? 44 : 31, fit.current));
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
  const unit = Math.min(f.unit, room.w / (b.w + 0.6), room.h / (b.h + 0.6));
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const px = (s: Spot) => ({ x: m.left + room.w / 2 + (s.x - cx) * unit, y: m.top + room.h / 2 + (s.y - cy) * unit });
  const at = (s: Spot) => `translate(${px(s).x}px, ${px(s).y}px) rotate(${s.angle}deg) scale(${unit / 100})`;
  const ends = openEnds(board).map((e) => e.value).join(', ');
  const flight = p.scene.flight;
  const flying = flight && spots.find((x) => x.tile === flight.tile);
  const flyer = flight && p.people.find((x) => x.seat === flight.seat);

  // Every tile crosses the table from the person who played it.
  useLayoutEffect(() => {
    const el = flight && box.current!.querySelector<SVGGElement>(`[data-placed="${flight.tile}"]`);
    if (!el || !flying || !flyer || still()) return;
    const mine = flight.seat === v.seat;
    const { slam } = flight;
    const ms = paced(slam ? (mine ? PACE.slamMine : PACE.slam) : mine ? PACE.flyMine : PACE.fly);
    const felt = box.current!.getBoundingClientRect();
    const hand = mine ? p.from.current : null;
    p.from.current = null;
    const start = hand ? { x: hand.x + hand.width / 2 - felt.x, y: hand.y + hand.height / 2 - felt.y }
      : { left: { x: 24, y: size.h / 2 }, right: { x: size.w - 24, y: size.h / 2 }, top: { x: size.w / 2, y: 30 }, bottom: { x: size.w / 2, y: size.h + 40 } }[flyer.place];
    const end = px(flying);
    const k = unit / 100;
    const k0 = hand ? hand.width / 100 : k * 0.8;
    // Turn the short way round.
    const from = hand ? 0 : { left: 90, right: -90, top: 180, bottom: 0 }[flyer.place];
    const turn = flying.angle + (((from - flying.angle + 180) % 360) + 360) % 360 - 180;
    const pose = (x: number, y: number, a: number, s: number) => `translate(${x}px, ${y}px) rotate(${a}deg) scale(${s})`;
    const up = { x: end.x, y: Math.max(size.h * 0.12, end.y - size.h * 0.1) };
    el.animate(slam ? [
      // Up over the head, a moment to let everyone look, and down.
      { transform: pose(start.x, start.y, turn, k0), easing: 'cubic-bezier(.2,.7,.3,1)' },
      { transform: pose(up.x, up.y, flying.angle - 24, k * 3.3), offset: 0.52, easing: 'ease-in-out' },
      { transform: pose(up.x + 3, up.y - 6, flying.angle - 30, k * 3.6), offset: 0.8, easing: 'cubic-bezier(.8,0,1,.7)' },
      { transform: pose(end.x, end.y, flying.angle, k) },
    ] : [
      { transform: pose(start.x, start.y, turn, k0), easing: 'cubic-bezier(.3,.1,.4,1)' },
      { transform: pose(start.x + (end.x - start.x) * 0.8, start.y + (end.y - start.y) * 0.8 - 12, flying.angle + (turn - flying.angle) * 0.12, k * 1.55), offset: 0.7, easing: 'cubic-bezier(.6,0,.9,.6)' },
      { transform: pose(end.x, end.y, flying.angle, k) },
    ], { duration: ms });
    if (!mine) {
      // It leaves the rack with its back to us and turns over on the way.
      el.querySelector('.drop')!.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0.04)', offset: 0.32 }, { transform: 'scaleX(1)', offset: 0.6 }, { transform: 'scaleX(1)' }], { duration: ms });
      el.querySelector('.tile-back')!.animate([{ opacity: 1 }, { opacity: 1, offset: 0.32 }, { opacity: 0, offset: 0.33 }, { opacity: 0 }], { duration: ms });
    }
    el.querySelector('.tile-shade')!.animate([{ opacity: 0.1 }, { opacity: 0.16, offset: 0.7 }, { opacity: 0.35 }], { duration: ms });
    const late = { duration: paced(520), delay: ms * 0.97, easing: 'ease-out' };
    box.current!.querySelector('.thump')?.animate([{ transform: 'scale(.35)', opacity: 0.9 }, { transform: 'scale(1.25)', opacity: 0 }], late);
    if (!slam) return;

    // The hit: the table jumps, and so does everything on it.
    const hit = (what: Element | null | undefined, frames: Keyframe[], length: number, wait = 0): void => {
      what?.animate(frames, { duration: paced(length), delay: ms * 0.985 + paced(wait), easing: 'ease-out' });
    };
    const table = box.current!;
    hit(table, [
      { transform: 'none' }, { transform: 'translate(3px, 15px) rotate(.5deg)', offset: 0.12 }, { transform: 'translate(-4px, -9px) rotate(-.45deg)', offset: 0.32 },
      { transform: 'translate(2px, 6px) rotate(.2deg)', offset: 0.55 }, { transform: 'translateY(-2px)', offset: 0.78 }, { transform: 'none' },
    ], 560);
    for (const other of spots) {
      if (other.tile === flight.tile) continue;
      const at = px(other);
      const far = Math.hypot(at.x - end.x, at.y - end.y) / unit;
      const jump = Math.max(0.05, 0.34 - far * 0.022);
      const lean = (other.tile % 2 ? 1 : -1) * Math.max(2, 13 - far);
      hit(table.querySelector(`[data-placed="${other.tile}"] .drop`), [
        { transform: 'none' }, { transform: `scale(${1 + jump}) rotate(${lean}deg)`, offset: 0.35 }, { transform: `rotate(${-lean / 3}deg)`, offset: 0.75 }, { transform: 'none' },
      ], 420, far * 13);
    }
    document.querySelectorAll('.backs i, .last, .who, .hand-tile .tile').forEach((x, i) => hit(x, [
      { transform: 'none' }, { transform: `translateY(${-6 - (i % 3) * 3}px) rotate(${i % 2 ? 7 : -7}deg)`, offset: 0.4 }, { transform: 'none' },
    ], 380, 40 + (i % 5) * 14));
    hit(table.querySelector('.burst'), [{ transform: 'scale(.2) rotate(-14deg)', opacity: 1 }, { transform: 'scale(1.1) rotate(4deg)', opacity: 1, offset: 0.25 }, { transform: 'scale(1.2) rotate(6deg)', opacity: 1, offset: 0.55 }, { transform: 'scale(1.35) rotate(8deg)', opacity: 0 }], 800);
    hit(table.querySelector('.cracks'), [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 0.9, offset: 0.6 }, { transform: 'none', opacity: 0 }], 1500);
    table.querySelectorAll('.dust').forEach((x, i) => {
      const a = (i / 12) * Math.PI * 2 + 0.3;
      const go = unit * (2.6 + (i % 3) * 0.8);
      hit(x, [{ transform: 'scale(.3)', opacity: 0.75 }, { transform: `translate(${Math.cos(a) * go}px, ${Math.sin(a) * go}px) scale(${1.5 + (i % 2)})`, opacity: 0 }], 700);
    });
    hit(table.querySelector('.shout'), [{ transform: 'scale(.2) rotate(-20deg)', opacity: 0 }, { transform: 'scale(1.25) rotate(-9deg)', opacity: 1, offset: 0.18 }, { transform: 'scale(1) rotate(-7deg)', opacity: 1, offset: 0.75 }, { transform: 'scale(1) rotate(-7deg)', opacity: 0 }], 1100);
  }, [flight]);

  const lead = v.phase === 'play' && !p.scene.dealing ? p.people.find((x) => x.seat === v.turn) : undefined;
  return (
    <div class="felt" ref={box} data-asked={p.asked !== null} data-paint={p.paint} style={{ borderColor: TABLES[p.paint].rim }}>
      <div class="cloth">
      <Painting id={p.paint} w={size.w} h={size.h} family={p.family} />
      {p.people.map((x) => <i key={x.seat} class={`edge at-${x.place}`} data-tone={x.tone} />)}
      <i class={`lamp at-${lead?.place ?? 'none'}`} data-tone={lead?.tone} />
      {p.paint === 'clasica' && <Medallion />}
      <Palms />
      </div>
      <svg class="board" width={size.w} height={size.h} role="group" aria-label={board.root === null ? p.t.emptyBoard : p.t.board(ends)}>
        {flying && flyer && (
          <g style={{ transform: `translate(${px(flying).x}px, ${px(flying).y}px)` }} data-tone={flyer.tone}><circle class="thump" r={unit * 1.7} />{flight?.slam && <Impact unit={unit} />}</g>
        )}
        {[...spots].sort((x, y) => Number(x.tile === flight?.tile) - Number(y.tile === flight?.tile)).map((s) => {
          const who = owner.get(s.tile);
          return (
            <g key={s.tile} class={`placed ${s.tile === flight?.tile ? 'newest' : ''} ${recent.has(s.tile) ? 'recent' : ''} ${p.asked !== null && who?.seat === p.asked ? 'theirs' : ''}`}
              data-tone={who?.tone} style={{ transform: at(s) }} data-placed={s.tile}>
              <g class="drop"><g transform="translate(-50 -100)">
                <TileArt a={s.first} b={s.second} angle={s.angle} />
                <rect class="owner" x="3" y="3" width="94" height="194" rx="15" />
                <rect class="tile-back" x="3" y="3" width="94" height="194" rx="15" />
              </g></g>
            </g>
          );
        })}
        {ghosts.map(({ arm, spot }) => (
          <g key={arm} class="ghost" style={{ transform: at(spot) }} role="button" tabIndex={0} data-arm={arm}
            aria-label={p.t.endOption(spot.first)} onClick={() => p.onArm(arm)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.onArm(arm); } }}>
            <rect class="ghost-hit" x="-85" y="-125" width="170" height="250" />
            <rect class="ghost-box" x="-46" y="-96" width="92" height="192" rx="15" />
          </g>
        ))}
      </svg>
      {flying && flight?.slam && !p.scene.finale && (
        <span key={`!${flying.tile}`} class="shout" aria-hidden="true" data-tone={flyer?.tone}
          style={{ left: `${Math.max(70, Math.min(size.w - 70, px(flying).x))}px`, top: `${Math.max(90, px(flying).y - unit * 2.4)}px` }}>{p.t.bang}</span>
      )}
      {flying && flyer && flyer.seat !== v.seat && !p.scene.finale && (
        <span key={flying.tile} class="tag" data-tone={flyer.tone} aria-hidden="true"
          style={{ left: `${Math.max(48, Math.min(size.w - 48, px(flying).x))}px`, top: `${px(flying).y - unit * (Math.abs(flying.angle % 180) === 90 ? 0.5 : 1) - 5}px`, animationDelay: `${paced(PACE.fly * 0.9)}ms` }}>
          {flyer.name}
        </span>
      )}
      {p.scene.dealing && <Deal people={p.people} each={v.rules.handSize} w={size.w} h={size.h} onSkip={p.onSkip} label={p.t.skip} />}
      {p.children}
    </div>
  );
}

/** What a slammed tile leaves around it for a moment: a burst, cracks and dust. */
function Impact({ unit }: { unit: number }): JSX.Element {
  const spikes = Array.from({ length: 28 }, (_, i) => {
    const r = unit * (i % 2 ? 1.5 : 2.3 + ((i * 7) % 5) * 0.22);
    const a = (i / 28) * Math.PI * 2;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
  const cracks = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    const at = (r: number, off: number) => `${(Math.cos(a + off) * r * unit).toFixed(1)} ${(Math.sin(a + off) * r * unit).toFixed(1)}`;
    const long = 2.6 + ((i * 5) % 4) * 0.5;
    return `M${at(1, 0)}L${at(long * 0.5, 0.16)}L${at(long * 0.72, -0.08)}L${at(long, 0.1)}M${at(long * 0.5, 0.16)}L${at(long * 0.8, 0.36)}`;
  }).join('');
  return (
    <>
      <path class="cracks" d={cracks} />
      <polygon class="burst" points={spikes} />
      {Array.from({ length: 12 }, (_, i) => <circle key={i} class="dust" r={unit * 0.42} />)}
    </>
  );
}

/** Washing the tiles, face down, and handing them out. "Dar agua". */
function Deal(p: { people: Person[]; each: number; w: number; h: number; onSkip: () => void; label: string }): JSX.Element {
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (still()) return;
    const n = p.people.length;
    const spread = Math.min(p.w, p.h) * 0.36;
    ref.current!.querySelectorAll('i').forEach((el, i) => {
      const to = p.people[i % n]!.place;
      const a = (i * 2.4) + Math.random();
      const far = spread * (0.25 + 0.75 * Math.sqrt(Math.random()));
      const pose = (x: number, y: number, r: number, s = 1) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`;
      const swirl = (k: number) => pose(Math.cos(a + k) * far * (1 - 0.25 * Math.sin(k * 2 + i)), Math.sin(a + k) * far * (1 - 0.25 * Math.cos(k + i)), a * 57 + k * 80 * (i % 2 ? 1 : -1));
      const off = { left: [-p.w / 2 + 10, 0, 90], right: [p.w / 2 - 10, 0, 90], top: [0, -p.h / 2 + 14, 0], bottom: [0, p.h / 2 + 30, 0] }[to];
      const slot = (Math.floor(i / n) - (p.each - 1) / 2) * 13;
      const end = to === 'left' || to === 'right' ? pose(off[0]!, slot, 90, 0.5) : pose(slot, off[1]!, 0, 0.5);
      const leave = 0.6 + (i / (n * p.each)) * 0.24;
      el.animate([
        { transform: swirl(0) }, { transform: swirl(1.1), offset: 0.2 }, { transform: swirl(2.3), offset: 0.4 },
        { transform: swirl(3.1), offset: leave, easing: 'cubic-bezier(.4,0,.2,1)' }, { transform: end, offset: leave + 0.15 }, { transform: end },
      ], { duration: paced(PACE.deal), fill: 'both' });
    });
  }, []);
  return (
    <button class="deal" ref={ref} onClick={p.onSkip} aria-label={p.label}>
      {Array.from({ length: p.people.length * p.each }, (_, i) => <i key={i} />)}
    </button>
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

function Summary(p: TableProps & { people: Person[] }): JSX.Element {
  const { t, scene, names, people } = p;
  const tone = (seat: number) => people.find((x) => x.seat === seat)!.tone;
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
      {over && v.winner === mine && <Confetti />}
      <h2 id="sum-title">{title}</h2>
      {over && scene.shutout && <p>{t.shutout}</p>}
      {r.how === 'blocked' && <p>{t.blocked}</p>}
      {r.how === 'target' && !over && <p>{t.reachedTarget}</p>}
      {sorted.length === 0 ? <p>{t.noPoints}</p> : (
        <table class="tally">
          <tbody>
            {sorted.map((row) => (
              <tr key={`${row.side}${row.kind}${row.paid}`} class={row.paid ? '' : 'unpaid'} data-tone={tone(row.side)}>
                <td class="side">{sideName(t, v, names, row.side)}</td>
                <td>{t.kinds[row.kind]}{!row.paid && <small> {t.notPaid}</small>}</td>
                <td class="num">{row.points > 0 ? '+' : ''}{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Scores t={t} v={v} people={people} title={t.total} />
      <h3>{t.left}</h3>
      <ul class="leftovers">
        {r.hands.map((h, s) => (
          <li key={s} data-tone={tone(s)}>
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
