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
export function TileArt({ a, b }: { a: number; b: number }): JSX.Element {
  const half = (n: number, top: number) =>
    PIPS[n]!.map(([x, y]) => <circle key={`${x}${y}`} class={`pip p${n}`} cx={24 + x * 26} cy={top + 24 + y * 26} r={n > 6 ? 9.5 : 10.5} />);
  return (
    <>
      <rect class="tile-side" x="3" y="7" width="94" height="191" rx="15" />
      <rect class="tile-face" x="3" y="2" width="94" height="190" rx="15" />
      <line class="tile-line" x1="16" x2="84" y1="97" y2="97" />
      {half(a, 0)}
      {half(b, 96)}
    </>
  );
}

export const TileSvg = ({ a, b, class: c }: { a: number; b: number; class?: string }): JSX.Element => (
  <svg class={`tile ${c ?? ''}`} viewBox="0 0 100 200" aria-hidden="true"><TileArt a={a} b={b} /></svg>
);

/** A line whose ends are 3 and 5, and the 3-5 that fits both: a capicúa. */
export const Capicua = (): JSX.Element => (
  <svg class="hero-tiles" viewBox="0 0 700 330" aria-hidden="true">
    {([[3, 1, 0], [1, 6, 200], [6, 5, 400]] as const).map(([a, b, x]) => (
      <g key={x} transform={`translate(${x + 50} 310) rotate(-90)`}><TileArt a={a} b={b} /></g>
    ))}
    <g class="hero-last" transform="translate(250 105) rotate(-90)"><TileArt a={3} b={5} /></g>
    <path class="hero-arc" d="M238 60 C 130 60 95 110 95 190 M462 60 C 570 60 605 110 605 190" />
  </svg>
);
