import type { GameId } from '@capicua/engine';
import type { JSX } from 'preact';
import { memo } from 'preact/compat';
import { useId } from 'preact/hooks';
import type { TableId } from '../../server/src/protocol.ts';
import { MAPS } from './maps.ts';

/**
 * Painted domino tables. Flags and maps are drawn in code, at the size of the table;
 * scenes are pictures, in `art/`.
 */
type Art = (w: number, h: number) => JSX.Element;
type Country = keyof typeof MAPS;

const star = (x: number, y: number, r: number, turn = 0): string =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const a = ((i * 36 - 90 + turn) * Math.PI) / 180;
    const k = i % 2 ? r * 0.382 : r;
    return `${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`;
  }).join('L')}Z`;
const box = (x: number, y: number, w: number, h: number, fill: string): JSX.Element => <rect x={x} y={y} width={w} height={h} fill={fill} />;
const bands = (w: number, h: number, colours: string[], parts = colours.map(() => 1)): JSX.Element[] => {
  const all = parts.reduce((a, b) => a + b, 0);
  let y = 0;
  return colours.map((c, i) => {
    const tall = (h * parts[i]!) / all;
    y += tall;
    return <rect key={i} y={y - tall} width={w} height={tall + 0.5} fill={c} />;
  });
};

// --- Flags ---------------------------------------------------------------------------------

const FLAGS: Record<Country, Art> = {
  dominicana: (w, h) => {
    const c = Math.min(w, h) * 0.17;
    return <>{box(0, 0, w, h, '#fff')}{box(0, 0, (w - c) / 2, (h - c) / 2, '#002d62')}{box((w + c) / 2, 0, (w - c) / 2, (h - c) / 2, '#ce1126')}
      {box(0, (h + c) / 2, (w - c) / 2, (h - c) / 2, '#ce1126')}{box((w + c) / 2, (h + c) / 2, (w - c) / 2, (h - c) / 2, '#002d62')}</>;
  },
  boricua: (w, h) => <>{bands(w, h, ['#e3262f', '#fff', '#e3262f', '#fff', '#e3262f'])}<path d={`M0 0L${h * 0.866} ${h / 2}L0 ${h}Z`} fill="#0b50a8" /><path d={star(h * 0.289, h / 2, h * 0.17)} fill="#fff" /></>,
  cubana: (w, h) => <>{bands(w, h, ['#002a8f', '#fff', '#002a8f', '#fff', '#002a8f'])}<path d={`M0 0L${h * 0.866} ${h / 2}L0 ${h}Z`} fill="#cf142b" /><path d={star(h * 0.289, h / 2, h * 0.17)} fill="#fff" /></>,
  haitiana: (w, h) => <>{bands(w, h, ['#00209f', '#d21034'])}</>,
  jamaicana: (w, h) => {
    const t = Math.min(w, h) * 0.17;
    return <>{box(0, 0, w, h, '#009b3a')}<path d={`M0 0L${w / 2} ${h / 2}L0 ${h}ZM${w} 0L${w / 2} ${h / 2}L${w} ${h}Z`} fill="#12100e" /><path d={`M0 0L${w} ${h}M${w} 0L0 ${h}`} stroke="#fed100" stroke-width={t} /></>;
  },
  colombiana: (w, h) => <>{bands(w, h, ['#fcd116', '#003893', '#ce1126'], [2, 1, 1])}</>,
  venezolana: (w, h) => (
    <>{bands(w, h, ['#ffcc00', '#00247d', '#cf142b'])}
      {Array.from({ length: 8 }, (_, i) => {
        const a = ((-170 + (160 / 7) * i) * Math.PI) / 180;
        const r = Math.min(w * 0.3, h * 0.2);
        return <path key={i} d={star(w / 2 + Math.cos(a) * r, h * 0.5 + r * 0.58 + Math.sin(a) * r, Math.min(w, h) * 0.034, (a * 180) / Math.PI + 90)} fill="#fff" />;
      })}</>
  ),
  panamena: (w, h) => {
    const r = Math.min(w, h) * 0.13;
    return <>{box(0, 0, w, h, '#fff')}{box(w / 2, 0, w / 2, h / 2, '#da121a')}{box(0, h / 2, w / 2, h / 2, '#072357')}<path d={star(w / 4, h / 4, r)} fill="#072357" /><path d={star(w * 0.75, h * 0.75, r)} fill="#da121a" /></>;
  },
  // Only used inside the map: this flag carries a coat of arms.
  mexicana: (w, h) => <>{box(0, 0, w / 3 + 1, h, '#006847')}{box(w / 3, 0, w / 3, h, '#fff')}{box((w * 2) / 3, 0, w / 3, h, '#ce1126')}</>,
  brasilena: (w, h) => {
    const r = Math.min(w, h) * 0.19;
    return <>{box(0, 0, w, h, '#009c3b')}<path d={`M${w * 0.08} ${h / 2}L${w / 2} ${h * 0.12}L${w * 0.92} ${h / 2}L${w / 2} ${h * 0.88}Z`} fill="#ffdf00" /><circle cx={w / 2} cy={h / 2} r={r} fill="#002776" /></>;
  },
};
/** Flags with a triangle hang from their staff on a tall table, so they are never squeezed. */
const flag = (c: Country): Art => (w, h) =>
  h > w && (c === 'boricua' || c === 'cubana') ? <g transform={`translate(${w} 0) rotate(90)`}>{FLAGS[c](h, w)}</g> : FLAGS[c](w, h);

// --- Maps ----------------------------------------------------------------------------------

const LABEL: Record<Country, string> = {
  dominicana: 'Quisqueya', boricua: 'Borinquen', cubana: 'Cuba', haitiana: 'Ayiti', jamaicana: 'Jamaica',
  colombiana: 'Colombia', venezolana: 'Venezuela', mexicana: 'México', panamena: 'Panamá', brasilena: 'Brasil',
};
const map = (c: Country): Art => (w, h) => {
  const [mw, mh, d] = MAPS[c];
  const wide = w > h;
  const k = Math.min((w * (wide ? 0.62 : 0.82)) / mw, (h * (wide ? 0.66 : 0.6)) / mh);
  const x = (w - mw * k) / 2;
  const y = (h - mh * k) / 2 - h * 0.03;
  const id = useId();
  const size = Math.min(w, h);
  return (
    <>
      {box(0, 0, w, h, '#0c5f78')}
      <g transform={`translate(${x} ${y}) scale(${k})`} stroke-linejoin="round">
        {/* Shallower water, closer to the coast. */}
        {[[0.62, '#0f6c84'], [0.42, '#148096'], [0.25, '#1f9aa9'], [0.11, '#4bbdbd'], [0.03, '#f4e3b4']].map(([r, fill]) => (
          <path key={fill} d={d} fill={fill as string} stroke={fill as string} stroke-width={((r as number) * size) / k} />
        ))}
        <clipPath id={id}><path d={d} /></clipPath>
        <g clip-path={`url(#${id})`}>{FLAGS[c](mw, mh)}</g>
        <path d={d} fill="none" stroke="#fbf6e6" stroke-width={2.4 / k} />
      </g>
      <g transform={`translate(${w * (wide ? 0.86 : 0.8)} ${h * (wide ? 0.24 : 0.2)}) scale(${size / 640})`} fill="#fbf6e6" opacity="0.85">
        <path d="M0 -62L9 -9L62 0L9 9L0 62L-9 9L-62 0L-9 -9Z" /><path d="M-26 -26L0 -10L26 -26L10 0L26 26L0 10L-26 26L-10 0Z" opacity="0.6" /><circle r="40" fill="none" stroke="#fbf6e6" stroke-width="3" />
      </g>
      <text class="table-word" x={w / 2} y={Math.min(h * 0.88, y + mh * k + size * 0.2)} font-size={size * 0.115}>{LABEL[c]}</text>
    </>
  );
};

// --- Scenes --------------------------------------------------------------------------------

/** Painted pictures, by file name: `ron`, `garita-wide` for a wide screen, and `ron-small` for the picker. */
const PICTURES = Object.fromEntries(
  Object.entries(import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' }))
    .map(([path, url]) => [path.slice('./art/'.length, -'.webp'.length), url]),
);

/** The small copy shows at once, even offline, until the full picture has arrived. */
function Scene({ id, w, h, small }: { id: TableId; w: number; h: number; small?: boolean }): JSX.Element {
  const wide = w > h ? PICTURES[`${id}-wide`] : undefined;
  const src = wide ?? PICTURES[id];
  // Scenes seen from above have no wide version: they are turned instead.
  const turn = w > h && !wide;
  // Each picture marks itself: one that arrives late, for a shape the table no longer has, changes nothing.
  return (
    <>
      <img class="painting" src={PICTURES[`${id}-small`]} alt="" />
      {!small && <img key={src} class="painting full" src={src} alt="" onLoad={(e) => { e.currentTarget.dataset['ready'] = 'true'; }}
        style={turn ? { width: `${h}px`, height: `${w}px`, inset: 'auto', left: `${(w - h) / 2}px`, top: `${(h - w) / 2}px`, transform: 'rotate(90deg)' } : undefined} />}
    </>
  );
}

// --- The collection ------------------------------------------------------------------------

type Kind = 'scenes' | 'flags' | 'maps';
interface Design { kind: Kind; rim: string; /** Null for the plain painted table and for pictures. */ art: Art | null; planks?: boolean }
const scene = (rim: string): Design => ({ kind: 'scenes', rim, art: null });
const inFlag = (c: Country, rim: string): Design => ({ kind: 'flags', rim, art: flag(c), planks: true });
const inMap = (c: Country): Design => ({ kind: 'maps', rim: '#5a3418', art: map(c) });

export const TABLES = {
  clasica: scene('#5c1e12'),
  ron: scene('#2a1108'), garita: scene('#3a1f2c'), playa: scene('#8a5a2c'), casitas: scene('#7a2f4d'),
  carnaval: scene('#240c33'), coqui: scene('#3a2412'), gallo: scene('#7a1f2a'), flamboyan: scene('#123f4c'),
  papel: scene('#7a4a2a'), calzada: scene('#23282c'), caoba: scene('#2f1008'), neon: scene('#0a0620'),
  musica: scene('#2a1108'), habana: scene('#3a2430'), tortuga: scene('#0c3040'),
  'flag-dominicana': inFlag('dominicana', '#3a2412'), 'flag-boricua': inFlag('boricua', '#3a2412'), 'flag-cubana': inFlag('cubana', '#3a2412'), 'flag-haitiana': inFlag('haitiana', '#3a2412'),
  'flag-jamaicana': inFlag('jamaicana', '#3a2412'), 'flag-colombiana': inFlag('colombiana', '#3a2412'), 'flag-venezolana': inFlag('venezolana', '#3a2412'), 'flag-panamena': inFlag('panamena', '#3a2412'),
  'map-dominicana': inMap('dominicana'), 'map-boricua': inMap('boricua'), 'map-cubana': inMap('cubana'), 'map-haitiana': inMap('haitiana'), 'map-jamaicana': inMap('jamaicana'),
  'map-mexicana': inMap('mexicana'), 'map-panamena': inMap('panamena'), 'map-colombiana': inMap('colombiana'), 'map-venezolana': inMap('venezolana'), 'map-brasilena': inMap('brasilena'),
} satisfies Record<TableId, Design>;
export const isTable = (x: unknown): x is TableId => typeof x === 'string' && Object.hasOwn(TABLES, x);

/** The table each game comes with, until the player picks another. */
export const HOUSE: Record<GameId, TableId> = {
  dominicano: 'flag-dominicana', boricua200: 'flag-boricua', boricua500: 'garita', cubano: 'flag-cubana', venezolano: 'flag-venezolana', mexicano: 'papel',
  colombiano: 'flag-colombiana', internacional: 'clasica', jamaican: 'flag-jamaicana', haitian: 'flag-haitiana', batida: 'calzada', ponta5: 'map-brasilena',
  block: 'clasica', draw: 'playa', allFives: 'caoba', sniff: 'neon', fivesThrees: 'ron',
};

/** `house` is whatever the table comes with. */
export interface TableStyle { id: TableId | 'house'; family: string }
export const FAMILY_MAX = 20;
export function savedStyle(): TableStyle {
  const id = localStorage.getItem('capicua.table');
  return { id: isTable(id) ? id : 'house', family: localStorage.getItem('capicua.family') ?? '' };
}
export function saveStyle(s: TableStyle): void {
  localStorage.setItem('capicua.table', s.id);
  localStorage.setItem('capicua.family', s.family);
}
export const tableFor = (s: TableStyle, house: TableId): TableId => (s.id === 'house' ? house : s.id);

/** What this player sees at one online table: its own painting, unless they changed it there. */
const onlineKey = (code: string): string => `capicua.table.${code}`;
export function onlineStyle(code: string): TableStyle {
  const id = localStorage.getItem(onlineKey(code));
  return { id: isTable(id) ? id : 'house', family: savedStyle().family };
}
export function saveOnlineStyle(code: string, s: TableStyle): void {
  if (s.id === 'house') forgetOnlineStyle(code);
  else localStorage.setItem(onlineKey(code), s.id);
  localStorage.setItem('capicua.family', s.family);
}
export const forgetOnlineStyle = (code: string): void => localStorage.removeItem(onlineKey(code));

/** The painting itself, filling the size it is given. */
export const Painting = memo(function Painting({ id, w, h, family, small }: { id: TableId; w: number; h: number; family?: string; small?: boolean }): JSX.Element | null {
  const d: Design = TABLES[id];
  const size = Math.min(w, h);
  const shade = useId();
  const picture = d.kind === 'scenes' && id !== 'clasica';
  return (
    <>
    {picture && w > 0 && <Scene id={id} w={w} h={h} small={small} />}
    {(d.art || picture || family) && <svg class="painting" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {d.art?.(w, h)}
      {d.planks && Array.from({ length: Math.ceil(w / 62) }, (_, i) => (
        <g key={i}>{box(i * 62, 0, 2.5, h, '#2a1206aa')}{i % 2 === 1 && box(i * 62, 0, 62, h, '#2a120614')}
          {[0.12, 0.47, 0.71].map((q, j) => <path key={q} d={`M${i * 62 + 14 + j * 15} ${h * ((q + i * 0.17) % 0.9)}v${h * 0.13}`} stroke="#2a120633" stroke-width="2" />)}</g>
      ))}
      {(d.art || picture) && <><radialGradient id={shade}><stop offset="0.55" stop-color="#1a0904" stop-opacity="0.05" /><stop offset="1" stop-color="#1a0904" stop-opacity="0.5" /></radialGradient>
        <rect x={-w * 0.22} y={-h * 0.22} width={w * 1.44} height={h * 1.44} fill={`url(#${shade})`} /></>}
      {family && <text class="table-word" x={w / 2} y={h - size * 0.055} font-size={Math.min(size * 0.1, (w * 1.35) / [...family].length)}>{family}</text>}
    </svg>}
    </>
  );
});
