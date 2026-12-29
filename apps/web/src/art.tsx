import type { GameId } from '@capicua/engine';
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { paced, still } from './pace.ts';
import { sound } from './sound.ts';

/** All the artwork is drawn here, in code: nothing to download or license. */

/** One quarter of a cement floor tile, 50 x 50, with the tile's centre at 0,0. Four turns make the tile. */
const MOTIFS = {
  star: <><path class="a" d="M0 0L50 0L17 17L0 50Z" /><circle class="b" cx="50" cy="50" r="20" /><circle class="c" cx="50" cy="50" r="9" /></>,
  petal: <><path class="b" d="M50 0V50H0Z" /><path class="a" d="M0 0Q50 0 50 50Q0 50 0 0Z" /><path class="c" d="M12 12Q38 14 40 40Q14 38 12 12Z" /></>,
  rings: <><circle class="a" cx="50" cy="50" r="46" /><circle class="d" cx="50" cy="50" r="34" /><circle class="b" cx="50" cy="50" r="24" /><circle class="c" cx="50" cy="50" r="11" /></>,
  sun: <><path class="a" d="M0 0L50 5V22ZM0 0L50 36V50H45ZM0 0L30 50H12Z" /><circle class="c" r="15" /><circle class="b" r="7" /></>,
  cross: <><path class="a" d="M0 0H50V12Q14 14 12 50H0Z" /><path class="b" d="M50 24V50H24Q26 26 50 24Z" /><circle class="c" r="8" /></>,
  leaf: <><path class="b" d="M0 0H50Q50 24 26 26Q24 50 0 50Z" /><path class="a" d="M4 4Q34 4 44 44Q4 34 4 4Z" /><circle class="c" cx="50" cy="50" r="12" /></>,
  steps: <><path class="a" d="M0 0H50V12H37V25H25V37H12V50H0Z" /><path class="b" d="M50 50V37H37V50Z" /><path class="c" d="M0 0H14V14H0Z" /></>,
  wave: <><path class="a" d="M0 25Q12 5 25 25T50 25V50H0Z" /><path class="b" d="M0 41Q12 23 25 41T50 41V50H0Z" /><circle class="c" cx="25" cy="10" r="5" /></>,
} satisfies Record<string, JSX.Element>;
type Motif = keyof typeof MOTIFS;

/** Ground, then three paints. Each game has its own floor. */
const FLOORS: Record<GameId, [Motif, string, string, string, string]> = {
  dominicano: ['star', '#fbf0d9', '#1f4e9c', '#d6402b', '#ffbe3d'],
  boricua200: ['petal', '#dff1ee', '#d6402b', '#2a78b8', '#fbf0d9'],
  boricua500: ['sun', '#2a78b8', '#fbf0d9', '#d6402b', '#ffbe3d'],
  cubano: ['rings', '#fbf0d9', '#17636b', '#e8705a', '#ffbe3d'],
  venezolano: ['cross', '#ffbe3d', '#1f4e9c', '#b8342a', '#fbf0d9'],
  mexicano: ['leaf', '#fbe3cf', '#1d7a4c', '#e0457b', '#ffbe3d'],
  colombiano: ['star', '#ffcf5c', '#b8342a', '#1f4e9c', '#fbf0d9'],
  internacional: ['steps', '#fbf0d9', '#b8342a', '#e29a1f', '#17636b'],
  jamaican: ['sun', '#16211c', '#1d7a4c', '#ffbe3d', '#fbf0d9'],
  haitian: ['cross', '#fbf0d9', '#c22f3a', '#1f3f8f', '#ffbe3d'],
  batida: ['wave', '#fbf0d9', '#26343a', '#7e8c8c', '#e8705a'],
  ponta5: ['leaf', '#ffcf5c', '#1d7a4c', '#1f4e9c', '#fbf0d9'],
  block: ['steps', '#dff1ee', '#26343a', '#e8705a', '#ffbe3d'],
  draw: ['rings', '#e8705a', '#fbf0d9', '#26343a', '#ffbe3d'],
  allFives: ['petal', '#26343a', '#e8705a', '#ffbe3d', '#fbf0d9'],
  sniff: ['star', '#7a2f4d', '#ffbe3d', '#fbf0d9', '#e8705a'],
  fivesThrees: ['cross', '#dff1ee', '#7a2f4d', '#17636b', '#ffbe3d'],
};

export function Mosaic({ game, across = 2, down = 2 }: { game: GameId; across?: number; down?: number }): JSX.Element {
  const [motif, d, a, b, c] = FLOORS[game];
  return (
    <svg class="mosaic" viewBox={`0 0 ${across * 100} ${down * 100}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{ '--a': a, '--b': b, '--c': c, '--d': d }}>
      {Array.from({ length: across * down }, (_, i) => (
        <svg key={i} x={(i % across) * 100} y={Math.floor(i / across) * 100} width="100.5" height="100.5" viewBox="-50 -50 100 100">
          <rect class="d" x="-51" y="-51" width="102" height="102" />
          <g class="cell" style={{ '--i': i }}>{[0, 90, 180, 270].map((r) => <g key={r} transform={`rotate(${r})`}>{MOTIFS[motif]}</g>)}</g>
          <rect class="grout" x="-50" y="-50" width="100" height="100" />
        </svg>
      ))}
    </svg>
  );
}

/** The wheel inlaid in the middle of the table. */
export const Medallion = (): JSX.Element => (
  <svg class="medallion" viewBox="-100 -100 200 200" aria-hidden="true">
    <circle r="96" /><circle r="86" />
    {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30})`} d="M0 -22Q17 -52 0 -80Q-17 -52 0 -22Z" />)}
    {Array.from({ length: 12 }, (_, i) => <circle key={i} class="dot" transform={`rotate(${i * 30 + 15})`} cy="-70" r="4.5" />)}
    <circle r="13" class="dot" />
  </svg>
);

/** A palm leaf as one path: a curved rib with leaflets that shorten towards the tip. */
function frond(length: number, sag: number): string {
  let d = '';
  for (let i = 1; i <= 19; i++) {
    const k = i / 19;
    const x = length * k;
    const y = sag * k * k;
    const long = length * 0.42 * Math.sin(Math.PI * (0.16 + 0.8 * k)) + 8;
    for (const side of [-1, 1]) {
      const a = Math.atan2(2 * sag * k, length) + side * (1.15 - 0.55 * k);
      const [tx, ty] = [x + Math.cos(a) * long, y + Math.sin(a) * long + long * 0.12];
      const w = 7 - 3 * k;
      d += `M${(x - w).toFixed(1)} ${y.toFixed(1)}Q${((x + tx) / 2 + side * 3).toFixed(1)} ${((y + ty) / 2 + side * w).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}Q${((x + tx) / 2 + w).toFixed(1)} ${((y + ty) / 2 - side * w * 0.4).toFixed(1)} ${(x + w).toFixed(1)} ${y.toFixed(1)}Z`;
    }
  }
  return `${d}M0 -4Q${length * 0.55} ${sag * 0.2 - 3} ${length} ${sag}Q${length * 0.55} ${sag * 0.2 + 5} 0 4Z`;
}
const LEAF = frond(300, 70);

/** Shadows of a palm that stands somewhere behind the player. */
export const Palms = (): JSX.Element => (
  <div class="palms" aria-hidden="true">
    {[0, 1].map((i) => (
      <svg key={i} viewBox="-20 -170 380 380">{[-38, 2, 44].map((r, k) => <path key={r} d={LEAF} transform={`rotate(${r}) scale(${1 - k * 0.09})`} />)}</svg>
    ))}
  </div>
);

export const Confetti = (): JSX.Element => (
  <div class="confetti" aria-hidden="true">
    {Array.from({ length: 36 }, (_, i) => <i key={i} class={`p${(i % 9) + 1}`} style={{ left: `${(i * 37) % 100}%`, '--d': `${(i % 12) * 0.11}s`, '--x': `${((i * 53) % 90) - 45}px` }} />)}
  </div>
);

/** The letters of the name, in pips. */
const LETTERS: Record<string, string> = {
  C: '.###.#...##....#....#....#....#....#...#.###.',
  A: '.###.#...##...##...#######...##...##...##...#',
  P: '####.#...##...##...#####.#....#....#....#....',
  I: '.###...#....#....#....#....#....#....#...###.',
  Ú: '...#...#.......#...##...##...##...##...#.###.',
};
const NAME = [...'CAPICÚA'];
const LEAN = [-3, 2, -1.5, 1, 3, -2, 1.5];

/** Seven dominoes slapped down one after another. Each turns over when tapped. */
export function Title(): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState<Record<number, number>>({});
  useEffect(() => {
    if (still()) return;
    ref.current!.querySelectorAll<HTMLElement>('.letter').forEach((el, i) => {
      const [x, y] = [[-90, 30], [0, -70], [90, 30], [0, 70]][i % 4]!;
      const time = { duration: paced(460), delay: paced(180 + i * 130), fill: 'backwards' as const };
      el.animate([
        { transform: `translate(${x}vw, ${y}vh) rotate(${i % 2 ? 60 : -60}deg) scale(1.5)`, easing: 'cubic-bezier(.2,.6,.4,1)' },
        { transform: 'translate(0, -14px) rotate(0) scale(1.35)', offset: 0.75, easing: 'cubic-bezier(.6,0,.9,.6)' },
        { transform: 'none' },
      ], time);
    });
  }, []);
  return (
    <div class="title" ref={ref} aria-hidden="true">
      {NAME.map((l, i) => (
        <span key={i} class="letter" style={{ '--lean': `${LEAN[i]}deg`, '--rise': `${i % 2 ? 7 : -7}%` }}
          onClick={() => { setFlipped((f) => ({ ...f, [i]: (f[i] ?? 0) + 1 })); sound('play'); }}>
          <span class="flip" style={{ transform: `rotateY(${(flipped[i] ?? 0) * 180}deg)` }}>
            <svg viewBox="0 0 100 200">
              <rect class="tile-face" width="100" height="200" rx="14" />
              {[...LETTERS[l]!].map((c, k) => c === '#' && <circle key={k} class={`p${[1, 3, 2, 7, 1, 5, 3][i]}`} cx={17 + (k % 5) * 16.5} cy={24 + Math.floor(k / 5) * 19} r="7.6" />)}
            </svg>
            <svg class="flip-back" viewBox="0 0 100 200">
              <rect class="tile-back" width="100" height="200" rx="14" />
              <path d="M50 30L80 100L50 170L20 100Z" /><circle cx="50" cy="100" r="13" />
            </svg>
          </span>
        </span>
      ))}
    </div>
  );
}
