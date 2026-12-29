import type { JSX } from 'preact';

/** Pip positions on a 3 x 3 grid. */
const PIPS: readonly (readonly [number, number])[][] = [
  [],
  [[1, 1]],
  [[0, 0], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 0], [2, 0], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 1], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
];

/** The drawing alone, 100 x 200, upright, so it can be placed inside another SVG. */
export function TileArt({ a, b, angle = 0 }: { a: number; b: number; angle?: number }): JSX.Element {
  // Light comes from above the table, so the thick side and the shadow always fall down the screen.
  const r = (angle * Math.PI) / 180;
  const down = (d: number) => `translate(${(Math.sin(r) * d).toFixed(2)} ${(Math.cos(r) * d).toFixed(2)})`;
  const half = (n: number, top: number) =>
    PIPS[n]!.map(([x, y]) => <circle key={`${x}${y}`} class={`pip p${n}`} cx={24 + x * 26} cy={top + 24 + y * 26} r={n > 6 ? 9.5 : 10.5} />);
  return (
    <>
      <rect class="tile-shade" x="3" y="3" width="94" height="194" rx="15" transform={down(13)} />
      <rect class="tile-side" x="3" y="3" width="94" height="194" rx="15" transform={down(5)} />
      <rect class="tile-face" x="3" y="3" width="94" height="194" rx="15" />
      <line class="tile-line" x1="16" x2="84" y1="100" y2="100" />
      {half(a, 1)}
      {half(b, 99)}
    </>
  );
}

export const TileSvg = ({ a, b, class: c }: { a: number; b: number; class?: string }): JSX.Element => (
  <svg class={`tile ${c ?? ''}`} viewBox="0 0 100 206" aria-hidden="true"><TileArt a={a} b={b} /></svg>
);

/** A line whose ends are 3 and 5, and the 3-5 that fits both: a capicúa. */
export const Capicua = (): JSX.Element => (
  <svg class="hero-tiles" viewBox="0 0 700 330" aria-hidden="true">
    {([[3, 1, 0], [1, 6, 200], [6, 5, 400]] as const).map(([a, b, x]) => (
      <g key={x} transform={`translate(${x + 50} 310) rotate(-90)`}><TileArt a={a} b={b} angle={-90} /></g>
    ))}
    <g class="hero-last" transform="translate(250 105) rotate(-90)"><g class="hero-fall"><TileArt a={3} b={5} angle={-90} /></g></g>
    <path class="hero-arc" d="M238 60 C 130 60 95 110 95 190 M462 60 C 570 60 605 110 605 190" />
  </svg>
);
