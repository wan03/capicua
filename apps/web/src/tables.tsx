import type { GameId } from '@capicua/engine';
import type { JSX } from 'preact';
import { memo } from 'preact/compat';
import { useId } from 'preact/hooks';
import { MAPS } from './maps.ts';

/**
 * Painted domino tables: flags, maps and scenes, all drawn in code.
 * Every painting takes the size of the table, so it fits a tall phone and a wide screen alike.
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
/** The same numbers every time, so a table looks the same tomorrow. */
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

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

const GLASS = (
  <>
    <circle r="45" cx="7" cy="9" fill="#0005" /><circle r="44" fill="#e9f3ef55" stroke="#fff" stroke-width="4" /><circle r="36" fill="#b8611c" /><circle r="36" cx="-4" cy="-5" fill="#d98a2b" opacity="0.7" />
    <rect x="-24" y="-20" width="25" height="25" rx="5" transform="rotate(18)" fill="#fff" opacity="0.75" /><rect x="2" y="-4" width="24" height="24" rx="5" transform="rotate(-24)" fill="#fff" opacity="0.6" />
    <g transform="translate(26 -26)"><circle r="19" fill="#3f8f2f" /><circle r="15.500" fill="#eaf5b8" />{[0, 60, 120].map((a) => <path key={a} d="M0 -14V14" transform={`rotate(${a})`} stroke="#a8cc52" stroke-width="2.500" />)}</g>
  </>
);
const LIME = <><circle r="25" cx="4" cy="6" fill="#0004" /><circle r="25" fill="#3f8f2f" /><circle r="20" fill="#eaf5b8" />{[0, 45, 90, 135].map((a) => <path key={a} d="M0 -18V18" transform={`rotate(${a})`} stroke="#a8cc52" stroke-width="3" />)}</>;
const ron: Art = (w, h) => {
  const k = Math.min(w, h) / 420;
  return (
    <>
      {box(0, 0, w, h, '#4b2413')}
      {Array.from({ length: Math.ceil(h / 58) }, (_, i) => <rect key={i} y={i * 58} width={w} height="56" fill={['#6a3519', '#5e2f17', '#713a1d'][i % 3]} />)}
      <g transform={`translate(${w / 2} ${h / 2}) rotate(${w > h ? -72 : -28}) scale(${k * 1.25})`}>
        <g transform="translate(10 14)" fill="#0005"><rect x="-46" y="-70" width="92" height="190" rx="20" /><rect x="-15" y="-165" width="30" height="110" rx="6" /></g>
        <path d="M-46 -40Q-46 -72 -15 -84V-150H15V-84Q46 -72 46 -40V102Q46 120 28 120H-28Q-46 120 -46 102Z" fill="#7d3410" /><path d="M-38 -36Q-38 -62 -10 -76V-140H-3V-70Q-22 -56 -24 -36V106H-30Q-38 106 -38 98Z" fill="#e79a3c" opacity="0.75" />
        <rect x="-17" y="-172" width="34" height="28" rx="4" fill="#c99a5b" /><rect x="-46" y="-18" width="92" height="92" fill="#f6e7c4" /><rect x="-46" y="-10" width="92" height="7" fill="#b8342a" /><rect x="-46" y="59" width="92" height="7" fill="#b8342a" />
        <text class="table-word" y="32" font-size="42" fill="#5a1f10" style={{ stroke: 'none', fill: '#7a1f14' }}>RON</text><text class="table-word" y="51" font-size="15" style={{ stroke: 'none', fill: '#7a1f14' }}>AÑEJO</text>
      </g>
      {([[0.17, 0.13, 1], [0.84, 0.2, 0.9], [0.16, 0.86, 0.9], [0.83, 0.88, 1]] as const).map(([x, y, s], i) => <g key={i} transform={`translate(${w * x} ${h * y}) rotate(${i * 80}) scale(${k * s})`}>{GLASS}</g>)}
      {([[0.33, 0.2, 1], [0.7, 0.8, 1.1], [0.36, 0.84, 0.8]] as const).map(([x, y, s], i) => <g key={i} transform={`translate(${w * x} ${h * y}) rotate(${i * 20}) scale(${k * s})`}>{LIME}</g>)}
    </>
  );
};

const garita: Art = (w, h) => {
  const k = Math.min(w, h) / 400;
  return (
    <>
      {bands(w, h, ['#2b2a5e', '#6b3470', '#b8446a', '#e8705a', '#f59a4e', '#ffc65c'], [2, 1.6, 1.4, 1.2, 1, 0.9])}
      <circle cx={w * 0.7} cy={h * 0.56} r={62 * k} fill="#ffe9a8" /><circle cx={w * 0.7} cy={h * 0.56} r={88 * k} fill="#ffe9a8" opacity="0.25" />
      {box(0, h * 0.62, w, h, '#1d5a78')}
      {Array.from({ length: 9 }, (_, i) => <rect key={i} x={w * 0.7 - (70 - i * 5) * k + (i % 2 ? 16 * k : 0)} y={h * 0.635 + i * 11 * k} width={(120 - i * 9) * k} height={4 * k} rx={2 * k} fill="#ffd98a" opacity="0.75" />)}
      <g transform={`translate(${w * 0.36} ${h * 0.8}) scale(${k * 1.15})`}>
        <path d="M-62 0V-168H62V0Z" fill="#c98a5c" /><path d="M18 0V-168H62V0Z" fill="#8f5540" /><path d="M-76 -168H76V-186H-76Z" fill="#dba674" /><path d="M24 -168H76V-186H24Z" fill="#a8684a" />
        <path d="M-62 -186Q-60 -254 0 -262Q60 -254 62 -186Z" fill="#d79a68" /><path d="M20 -186Q24 -240 0 -262Q60 -254 62 -186Z" fill="#9a5d45" /><circle cy="-272" r="13" fill="#d79a68" />
        <path d="M-17 -74V-122Q-17 -140 0 -140T17 -122V-74Z" fill="#3a1f2c" /><path d="M-62 -34H62V-22H-62Z" fill="#a8684a" />
      </g>
      <path d={`M0 ${h}V${h * 0.8}H${w * 0.62}L${w * 0.7} ${h * 0.9}H${w}V${h}Z`} fill="#7a4636" />
      {Array.from({ length: 5 }, (_, r) => Array.from({ length: Math.ceil(w / (56 * k)) + 1 }, (_, i) => <rect key={`${r}${i}`} x={(i * 56 - (r % 2) * 28) * k} y={h * 0.915 + r * 22 * k} width={52 * k} height={18 * k} fill={(r + i) % 3 ? '#8f5540' : '#a8684a'} />))}
    </>
  );
};

const leaf = (x: number, y: number, r: number, s: number, c: string, rib: string, key?: number): JSX.Element => (
  <g key={key} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><path d="M0 0Q70 -74 200 0Q70 74 0 0Z" fill={c} /><path d={`M0 0H186${[40, 70, 100, 130, 155].map((i) => `M${i} 0L${i + 26} -${26 - i / 12}M${i} 0L${i + 26} ${26 - i / 12}`).join('')}`} stroke={rib} stroke-width="4" fill="none" /></g>
);
const coqui: Art = (w, h) => {
  const k = Math.min(w, h) / 400;
  const next = seeded(11);
  return (
    <>
      {box(0, 0, w, h, '#0c3b2a')}
      {Array.from({ length: 26 }, (_, i) => leaf(next() * w, next() * h, next() * 360, k * (0.7 + next() * 0.7), ['#14573a', '#1b6b43', '#0f4a35', '#2a8049'][i % 4]!, '#0c3b2a', i))}
      <g transform={`translate(${w / 2} ${h / 2}) scale(${k})`}>
        {leaf(-190, 60, -14, 1.95, '#4fa352', '#2f7d3f')}
        <g transform="rotate(-14)">
          <g fill="none" stroke="#8a5a24" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"><path d="M-34 44Q-104 28 -92 86Q-86 110 -118 118M34 44Q104 28 92 86Q86 110 118 118M-40 -28Q-84 -30 -92 -74M40 -28Q84 -30 92 -74" /></g>
          <g fill="#c98a3a">{[[-118, 118], [118, 118], [-92, -74], [92, -74]].map(([x, y]) => [-1, 0, 1].map((i) => <circle key={`${x}${y}${i}`} cx={x! + i * 14} cy={y! + (y! > 0 ? 12 : -12) - Math.abs(i) * -4} r="8" />))}</g>
          <path d="M0 -98Q50 -96 54 -46Q66 10 40 58Q24 82 0 82Q-24 82 -40 58Q-66 10 -54 -46Q-50 -96 0 -98Z" fill="#b8792f" /><path d="M0 -88Q22 -40 14 20Q8 60 0 72Q-8 60 -14 20Q-22 -40 0 -88Z" fill="#dda54e" /><path d="M-38 -30L-22 30M38 -30L22 30" stroke="#7a4d1c" stroke-width="7" stroke-linecap="round" />
          {[-1, 1].map((s) => <g key={s} transform={`translate(${s * 36} -76)`}><circle r="22" fill="#c98a3a" /><circle r="15" fill="#ffd34f" /><ellipse rx="10" ry="6" fill="#17120c" /></g>)}
        </g>
      </g>
    </>
  );
};

const playa: Art = (w, h) => {
  const k = Math.min(w, h) / 400;
  const shore = (d: number) => `M0 ${h}V${h * 0.6 + d}Q${w * 0.2} ${h * 0.53 + d} ${w * 0.42} ${h * 0.6 + d}T${w * 0.78} ${h * 0.5 + d}T${w} ${h * 0.42 + d}V${h}Z`;
  const shade = (x: number, y: number, s: number, c: string) => (
    <g transform={`translate(${w * x} ${h * y}) scale(${k * s})`}><circle cx="18" cy="22" r="62" fill="#7a5a2a" opacity="0.3" />{Array.from({ length: 10 }, (_, i) => <path key={i} d="M0 0L-19.500 -59Q0 -70 19.500 -59Z" transform={`rotate(${i * 36})`} fill={i % 2 ? '#fff8ea' : c} />)}<circle r="5" fill="#5a3b1a" /></g>
  );
  return (
    <>
      {box(0, 0, w, h, '#f0d6a0')}
      {Array.from({ length: 70 }, (_, i) => <circle key={i} cx={(i * 97.3) % w} cy={(i * 61.7) % (h * 0.6)} r={1.4 * k} fill="#c9a566" />)}
      <path d={shore(-14 * k)} fill="#d9b878" /><path d={shore(0)} fill="#fffdf3" /><path d={shore(13 * k)} fill="#86dcd2" /><path d={shore(46 * k)} fill="#fffdf3" opacity="0.5" /><path d={shore(52 * k)} fill="#3fc0c0" /><path d={shore(118 * k)} fill="#1d9cae" /><path d={shore(196 * k)} fill="#147f98" />
      <rect x={w * 0.3} y={h * 0.27} width={52 * k} height={96 * k} rx={5 * k} transform={`rotate(-18 ${w * 0.3} ${h * 0.27})`} fill="#e0457b" /><rect x={w * 0.3 + 14 * k} y={h * 0.27} width={9 * k} height={96 * k} transform={`rotate(-18 ${w * 0.3} ${h * 0.27})`} fill="#fff8ea" />
      {shade(0.2, 0.27, 1, '#d6402b')}{shade(0.76, 0.17, 1.15, '#1f7fae')}{shade(0.53, 0.44, 0.8, '#f0a21f')}
      <path d={star(w * 0.86, h * 0.36, 17 * k, 14)} fill="#e8705a" stroke="#e8705a" stroke-width={7 * k} stroke-linejoin="round" />
      <g transform={`translate(${w * 0.6} ${h * 0.84}) rotate(-24) scale(${k})`}><path d="M-60 0Q0 -32 66 0Q0 32 -60 0Z" fill="#fff8ea" /><path d="M-44 0Q0 -19 46 0Q0 19 -44 0Z" fill="#b8703a" /><path d="M-12 -14V14M12 -14V14" stroke="#fff8ea" stroke-width="6" /></g>
    </>
  );
};

const flamboyan: Art = (w, h) => {
  const k = Math.min(w, h) / 400;
  const next = seeded(5);
  const spots = Array.from({ length: Math.round((w * h) / (k * k) / 4300) }, () => [next() * w, next() * h, next() * 360, 0.75 + next() * 0.6] as const)
    .filter(([x, y]) => Math.hypot((x - w / 2) / w, (y - h / 2) / h) > 0.3);
  return (
    <>
      {box(0, 0, w, h, '#1d6f86')}<ellipse cx={w / 2} cy={h / 2} rx={w * 0.34} ry={h * 0.34} fill="#2c8aa0" />
      {spots.map(([x, y, r, s], i) => leaf(x, y, r, s * k * 0.42, i % 2 ? '#2f8a4b' : '#1f6d3c', '#155230', i))}
      {spots.map(([x, y, r, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(${s * k})`}>
          {[0, 72, 144, 216, 288].map((a, j) => <path key={a} d="M0 0Q-25 -22 -12 -42Q0 -50 12 -42Q25 -22 0 0Z" transform={`rotate(${a})`} fill={j === 0 ? '#ffd9a0' : ['#e2351f', '#f04e23', '#d32a1e'][i % 3]} />)}
          {[-20, 0, 20].map((a) => <path key={a} d="M0 0V-26" transform={`rotate(${a})`} stroke="#ffcf4a" stroke-width="2.500" />)}<circle r="5" fill="#8f1a14" />
        </g>
      ))}
    </>
  );
};

const carnaval: Art = (w, h) => {
  const k = Math.min(w, h) / 400;
  const next = seeded(23);
  const horn = (r: number, c: string, long = 1) => (
    <g key={r} transform={`rotate(${r}) translate(0 -88) scale(${long})`}><path d="M-22 12Q-26 -44 12 -84Q8 -40 24 12Z" fill={c} />{[[0, -4], [0, -26], [5, -47]].map(([x, y]) => <circle key={y} cx={x} cy={y} r="5" fill="#fff6dc" />)}</g>
  );
  return (
    <>
      {box(0, 0, w, h, '#4a1a63')}
      {Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${w / 2} ${h / 2}L${w / 2 + Math.cos((i / 24) * 6.283) * (w + h)} ${h / 2 + Math.sin((i / 24) * 6.283) * (w + h)}L${w / 2 + Math.cos(((i + 1) / 24) * 6.283) * (w + h)} ${h / 2 + Math.sin(((i + 1) / 24) * 6.283) * (w + h)}Z`} fill={i % 2 ? '#5d2378' : '#4a1a63'} />)}
      {Array.from({ length: 80 }, (_, i) => <rect key={i} x={next() * w} y={next() * h} width={9 * k} height={5 * k} rx={2 * k} transform={`rotate(${Math.floor(next() * 90)})`} fill={['#ffbe3d', '#6fe0dc', '#ff5f8a', '#9be05a'][i % 4]} />)}
      <g transform={`translate(${w / 2} ${h / 2 + 18 * k}) scale(${k * 1.2})`}>
        {([[-72, '#1fa59a'], [72, '#1fa59a'], [-44, '#ffbe3d', 1.15], [44, '#ffbe3d', 1.15], [-16, '#e0457b', 1.3], [16, '#e0457b', 1.3], [-104, '#e0457b', 0.8], [104, '#e0457b', 0.8]] as [number, string, number?][]).map(([r, c, l]) => horn(r, c, l))}
        <path d="M0 -96Q84 -96 88 -14Q90 46 46 88Q20 112 0 112Q-20 112 -46 88Q-90 46 -88 -14Q-84 -96 0 -96Z" fill="#e2351f" />
        <path d="M-74 -26Q-40 -78 -10 -30Q-38 -6 -74 -26ZM74 -26Q40 -78 10 -30Q38 -6 74 -26Z" fill="#ffd34f" />{[-1, 1].map((s) => <g key={s}><circle cx={s * 40} cy="-32" r="14" fill="#fff6dc" /><circle cx={s * 38} cy="-31" r="7" fill="#1b1420" /></g>)}
        <path d="M0 -22L22 26Q0 40 -22 26Z" fill="#ff8a3d" /><path d="M-60 40Q0 62 60 40Q52 92 0 94Q-52 92 -60 40Z" fill="#1b1420" />
        {[-44, -26, -9, 9, 26, 44].map((x) => <path key={x} d={`M${x - 8} ${53 - Math.abs(x) * 0.18}H${x + 8}L${x} ${73 - Math.abs(x) * 0.22}Z`} fill="#fff6dc" />)}
        {[[-62, 22], [62, 22], [0, -66], [-24, -78], [24, -78]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="6.500" fill="#ffd34f" />)}
      </g>
    </>
  );
};

const calzada: Art = (w, h) => {
  const s = Math.min(w, h) / 6.4;
  const n = Math.ceil(w / (s * 4)) + 1;
  return (
    <>
      {box(0, 0, w, h, '#e6ddc9')}
      {Array.from({ length: Math.ceil(h / (s * 1.24)) + 2 }, (_, r) => {
        const y = (r - 0.6) * s * 1.24;
        const top = Array.from({ length: n }, (_, i) => `Q${(i * 4 + 1) * s} ${y - s * 1.5} ${(i * 4 + 2) * s} ${y}T${(i * 4 + 4) * s} ${y}`).join('');
        const low = Array.from({ length: n }, (_, j) => { const i = n - 1 - j; return `Q${(i * 4 + 3) * s} ${y + s * 2.12} ${(i * 4 + 2) * s} ${y + s * 0.62}T${i * 4 * s} ${y + s * 0.62}`; }).join('');
        return <path key={r} d={`M0 ${y}${top}V${y + s * 0.62}${low}Z`} fill="#353c42" />;
      })}
    </>
  );
};

const papel: Art = (w, h) => {
  const k = Math.min(w, h) / 400;
  const [bw, bh] = [96 * k, 112 * k];
  const colours = ['#e0457b', '#1fa59a', '#f0a21f', '#6b3fa0', '#d6402b', '#3f8f2f'];
  return (
    <>
      {box(0, 0, w, h, '#f7dcb4')}
      {Array.from({ length: Math.ceil(h / (bh * 1.24)) + 1 }, (_, r) => (
        <g key={r} transform={`translate(${(r % 2 ? -bw / 2 : 0) - 4} ${r * bh * 1.24 - 6})`}>
          {Array.from({ length: Math.ceil(w / bw) + 2 }, (_, i) => (
            <g key={i} transform={`translate(${i * bw} 0) scale(${bw / 100})`}>
              <path d="M3 6H97V96L88 106L79 96L69 106L60 96L50 106L40 96L31 106L21 96L12 106L3 96Z" fill={colours[(i * 5 + r * 2) % 6]} />
              <g fill="#f7dcb4">{(i + r) % 2 ? <><path d={star(50, 50, 24)} />{[[16, 22], [84, 22], [16, 78], [84, 78]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="6" />)}</>
                : <>{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M50 45Q59 31 50 20Q41 31 50 45Z" transform={`rotate(${a} 50 52)`} />)}<path d="M12 16H24L12 30ZM88 16H76L88 30ZM12 88V74L24 88ZM88 88V74L76 88Z" /></>}</g>
            </g>
          ))}
          <path d={`M0 6H${w + bw * 2}`} stroke="#7a4a2a" stroke-width={3 * k} />
        </g>
      ))}
    </>
  );
};

const gallo: Art = (w, h) => {
  const k = Math.min(w, h) / 400;
  return (
    <>
      {box(0, 0, w, h, '#f0a21f')}<circle cx={w / 2} cy={h / 2} r={176 * k} fill="#ffd468" />
      {Array.from({ length: 28 }, (_, i) => <path key={i} d={`M-8 ${-190 * k}L0 ${-Math.hypot(w, h) * 0.6}L8 ${-190 * k}Z`} transform={`translate(${w / 2} ${h / 2}) rotate(${i * (360 / 28)})`} fill="#d6402b" />)}
      <g transform={`translate(${w / 2 - 4 * k} ${h / 2 + 6 * k}) scale(${k * 1.1})`}>
        {([['M-30 28Q-150 40 -146 -70Q-112 -26 -30 -14Z', '#17636b'], ['M-30 20Q-138 0 -112 -112Q-88 -48 -24 -22Z', '#1f4e9c'], ['M-26 10Q-110 -44 -66 -138Q-56 -66 -14 -30Z', '#1d7a4c'], ['M-20 4Q-72 -72 -20 -146Q-26 -76 2 -32Z', '#6b3fa0']] as const).map(([d, c]) => <path key={c} d={d} fill={c} />)}
        <path d="M-46 0Q-24 -46 28 -44Q44 -76 48 -102Q88 -114 98 -78Q98 -30 84 12Q64 78 4 80Q-50 74 -46 0Z" fill="#b8342a" /><path d="M48 -102Q88 -114 98 -78Q98 -50 90 -18Q64 -40 38 -36Q46 -70 48 -102Z" fill="#ff8a3d" />
        <path d="M-30 6Q14 -30 52 8Q30 56 -14 44Q-34 34 -30 6Z" fill="#7a1f2a" /><path d="M-18 12Q14 -8 40 12M-14 26Q10 12 34 28" stroke="#ffbe3d" stroke-width="6" fill="none" stroke-linecap="round" />
        <path d="M44 -100Q36 -126 54 -122Q58 -146 74 -128Q88 -142 92 -120Q104 -118 94 -94Z" fill="#e2351f" /><path d="M96 -90L130 -78L96 -68Z" fill="#ffd34f" /><path d="M94 -68Q110 -50 96 -36Q84 -46 88 -66Z" fill="#e2351f" /><circle cx="78" cy="-86" r="8" fill="#fff6dc" /><circle cx="80" cy="-86" r="4.500" fill="#1b1420" />
        <path d="M-4 78L-12 126M-12 126L-36 136M-12 126L-10 142M-12 126L12 136M34 72L38 126M38 126L14 136M38 126L40 142M38 126L62 134" stroke="#8a4a12" stroke-width="8" fill="none" stroke-linecap="round" />
      </g>
    </>
  );
};

const casitas: Art = (w, h) => {
  const n = Math.max(3, Math.round(w / Math.min(150, h * 0.34)));
  const c = w / n;
  const paint = ['#e8705a', '#1f8f9c', '#ffbe3d', '#e0457b', '#5a9a5a', '#4a6fc0', '#f3a26b', '#8a5aa8'];
  const floors = Math.max(2, Math.round(h / (c * 1.55)));
  const f = (h * 0.9) / floors;
  return (
    <>
      {box(0, 0, w, h, '#8fd3e0')}
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${i * c} ${(i % 3) * h * 0.022})`}>
          {box(0, 0, c + 0.5, h, paint[(i * 3) % 8]!)}{box(0, 0, c, 9, '#fff4de')}{box(c - 5, 9, 5, h, '#0002')}
          {Array.from({ length: floors }, (_, j) => {
            const y = j * f + f * 0.2;
            const low = j === floors - 1;
            const [dw, dh] = [c * 0.42, f * (low ? 0.82 : 0.6)];
            const x = (c - dw) / 2;
            return (
              <g key={j}>
                <path d={`M${x - 6} ${y + dh}V${y}Q${c / 2} ${y - dw * 0.55} ${x + dw + 6} ${y}V${y + dh}Z`} fill="#fff4de" />
                {box(x, y + 2, dw / 2 - 1, dh - 2, ['#17636b', '#7a2f4d', '#2f5a34', '#6a3519'][(i + j) % 4]!)}{box(x + dw / 2 + 1, y + 2, dw / 2 - 1, dh - 2, ['#17636b', '#7a2f4d', '#2f5a34', '#6a3519'][(i + j) % 4]!)}
                {[0.18, 0.34, 0.5, 0.66, 0.82].map((q) => <path key={q} d={`M${x + 4} ${y + dh * q}H${x + dw / 2 - 5}M${x + dw / 2 + 5} ${y + dh * q}H${x + dw - 4}`} stroke="#fff5" stroke-width="2.500" />)}
                {!low && <><path d={`M${c * 0.12} ${y + dh * 0.62}H${c * 0.88}M${c * 0.12} ${y + dh}H${c * 0.88}${Array.from({ length: 9 }, (_, q) => `M${c * (0.14 + q * 0.09)} ${y + dh * 0.62}V${y + dh}`).join('')}`} stroke="#241a1a" stroke-width="2.600" />{box(c * 0.08, y + dh, c * 0.84, 7, '#fff4de')}
                  {[0.2, 0.36, 0.64, 0.8].map((q, z) => <circle key={q} cx={c * q} cy={y + dh * 0.6} r={c * 0.045} fill={z % 2 ? '#e0457b' : '#3f8f2f'} />)}</>}
              </g>
            );
          })}
        </g>
      ))}
      {box(0, h * 0.955, w, h, '#6d7a86')}{Array.from({ length: Math.ceil(w / 26) }, (_, i) => <rect key={i} x={i * 26} y={h * 0.962} width="23" height={h} rx="4" fill={i % 3 ? '#5b6a7a' : '#4c5c70'} />)}
    </>
  );
};

const caoba: Art = (w, h) => {
  const s = Math.min(w, h);
  return (
    <>
      {box(0, 0, w, h, '#5a2412')}
      {Array.from({ length: 40 }, (_, i) => <path key={i} d={`M0 ${(i * h) / 40}Q${w * 0.3} ${(i * h) / 40 + Math.sin(i * 1.7) * 13} ${w * 0.55} ${(i * h) / 40 + Math.cos(i) * 7}T${w} ${(i * h) / 40 + Math.sin(i * 0.8) * 9}`} stroke={i % 3 ? '#6d3019' : '#451a0c'} stroke-width={1.5 + (i % 4)} fill="none" />)}
      {[0.045, 0.065].map((q) => <rect key={q} x={s * q} y={s * q} width={w - s * q * 2} height={h - s * q * 2} fill="none" stroke="#d9a45c" stroke-width={q === 0.045 ? 4 : 1.5} />)}
      <g transform={`translate(${w / 2} ${h / 2}) scale(${s / 400})`}>
        <circle r="142" fill="#3d170b" /><circle r="142" fill="none" stroke="#d9a45c" stroke-width="5" /><circle r="128" fill="none" stroke="#d9a45c" stroke-width="2" />
        {Array.from({ length: 16 }, (_, i) => <g key={i} transform={`rotate(${i * 22.5})`}><path d={`M0 ${i % 2 ? -88 : -124}L${i % 2 ? 9 : 17} -30L0 0Z`} fill="#c98a45" /><path d={`M0 ${i % 2 ? -88 : -124}L${i % 2 ? -9 : -17} -30L0 0Z`} fill="#f0cf94" /></g>)}
        <circle r="17" fill="#3d170b" stroke="#d9a45c" stroke-width="4" />
      </g>
    </>
  );
};

const neon: Art = (w, h) => {
  const k = Math.min(w, h) / 400;
  const line = h * 0.62;
  const palm = (x: number, s: number) => (
    <g transform={`translate(${x} ${h}) scale(${k * s})`} fill="none" stroke-linecap="round">
      <path d="M0 0Q26 -130 6 -250" stroke="#6fe0dc" stroke-width="7" />{[-160, -128, -92, -52, -20, 12, 192].map((a) => <path key={a} d="M0 0Q46 -34 96 14" transform={`translate(6 -250) rotate(${a})`} stroke="#6fe0dc" stroke-width="6" />)}
    </g>
  );
  return (
    <>
      {bands(w, line, ['#140c33', '#24104a', '#43155f'], [2, 1, 1])}{box(0, line, w, h, '#0f0a28')}
      <g transform={`translate(${w / 2} ${line - 26 * k}) scale(${k})`}><circle r="112" fill="#ff4f8b" /><path d="M-112 0A112 112 0 0 1 112 0Z" fill="#ffb03d" />{[8, 28, 48, 68, 88].map((y, i) => <rect key={y} x="-120" y={y} width="240" height={5 + i * 2.6} fill="#43155f" />)}</g>
      {box(0, line, w, h, '#0f0a28')}
      <path d={`${Array.from({ length: 19 }, (_, i) => `M${w / 2 + (i - 9) * 18 * k} ${line}L${w / 2 + (i - 9) * w * 0.24} ${h}`).join('')}${Array.from({ length: 9 }, (_, i) => `M0 ${line + (h - line) * ((i / 9) ** 1.9)}H${w}`).join('')}`} stroke="#ff4f8b" stroke-width="2" opacity="0.8" fill="none" />
      {Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 83.7) % w} cy={(i * 47.3) % (line * 0.8)} r={i % 5 ? 1.3 : 2.4} fill="#fff" />)}
      {palm(w * 0.17, 1.15)}{palm(w * 0.86, 0.95)}
    </>
  );
};

// --- The collection ------------------------------------------------------------------------

type Kind = 'scenes' | 'flags' | 'maps';
interface Design { kind: Kind; rim: string; /** Null is the plain painted table. */ art: Art | null; planks?: boolean }
const scene = (rim: string, art: Art | null): Design => ({ kind: 'scenes', rim, art });
const inFlag = (c: Country, rim: string): Design => ({ kind: 'flags', rim, art: flag(c), planks: true });
const inMap = (c: Country): Design => ({ kind: 'maps', rim: '#5a3418', art: map(c) });

export const TABLES = {
  clasica: scene('#5c1e12', null),
  ron: scene('#2a1108', ron), garita: scene('#3a1f2c', garita), playa: scene('#8a5a2c', playa), casitas: scene('#7a2f4d', casitas),
  carnaval: scene('#240c33', carnaval), coqui: scene('#3a2412', coqui), gallo: scene('#7a1f2a', gallo), flamboyan: scene('#123f4c', flamboyan),
  papel: scene('#7a4a2a', papel), calzada: scene('#23282c', calzada), caoba: scene('#2f1008', caoba), neon: scene('#0a0620', neon),
  'flag-dominicana': inFlag('dominicana', '#3a2412'), 'flag-boricua': inFlag('boricua', '#3a2412'), 'flag-cubana': inFlag('cubana', '#3a2412'), 'flag-haitiana': inFlag('haitiana', '#3a2412'),
  'flag-jamaicana': inFlag('jamaicana', '#3a2412'), 'flag-colombiana': inFlag('colombiana', '#3a2412'), 'flag-venezolana': inFlag('venezolana', '#3a2412'), 'flag-panamena': inFlag('panamena', '#3a2412'),
  'map-dominicana': inMap('dominicana'), 'map-boricua': inMap('boricua'), 'map-cubana': inMap('cubana'), 'map-haitiana': inMap('haitiana'), 'map-jamaicana': inMap('jamaicana'),
  'map-mexicana': inMap('mexicana'), 'map-panamena': inMap('panamena'), 'map-colombiana': inMap('colombiana'), 'map-venezolana': inMap('venezolana'), 'map-brasilena': inMap('brasilena'),
} satisfies Record<string, Design>;
export type TableId = keyof typeof TABLES;
export const TABLE_IDS = Object.keys(TABLES) as TableId[];
export const isTable = (x: unknown): x is TableId => typeof x === 'string' && Object.hasOwn(TABLES, x);

/** The table each game comes with, until the player picks another. */
const HOUSE: Record<GameId, TableId> = {
  dominicano: 'flag-dominicana', boricua200: 'flag-boricua', boricua500: 'garita', cubano: 'flag-cubana', venezolano: 'flag-venezolana', mexicano: 'papel',
  colombiano: 'flag-colombiana', internacional: 'clasica', jamaican: 'flag-jamaicana', haitian: 'flag-haitiana', batida: 'calzada', ponta5: 'map-brasilena',
  block: 'clasica', draw: 'playa', allFives: 'caoba', sniff: 'neon', fivesThrees: 'ron',
};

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
export const tableFor = (s: TableStyle, game: GameId): TableId => (s.id === 'house' ? HOUSE[game] : s.id);

/** The painting itself, filling the size it is given. */
export const Painting = memo(function Painting({ id, w, h, family }: { id: TableId; w: number; h: number; family?: string }): JSX.Element | null {
  const d: Design = TABLES[id];
  const size = Math.min(w, h);
  const shade = useId();
  if (!d.art && !family) return null;
  return (
    <svg class="painting" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {d.art?.(w, h)}
      {d.planks && Array.from({ length: Math.ceil(w / 62) }, (_, i) => (
        <g key={i}>{box(i * 62, 0, 2.5, h, '#2a1206aa')}{i % 2 === 1 && box(i * 62, 0, 62, h, '#2a120614')}
          {[0.12, 0.47, 0.71].map((q, j) => <path key={q} d={`M${i * 62 + 14 + j * 15} ${h * ((q + i * 0.17) % 0.9)}v${h * 0.13}`} stroke="#2a120633" stroke-width="2" />)}</g>
      ))}
      {d.art && <><radialGradient id={shade}><stop offset="0.55" stop-color="#1a0904" stop-opacity="0.05" /><stop offset="1" stop-color="#1a0904" stop-opacity="0.5" /></radialGradient>
        <rect x={-w * 0.22} y={-h * 0.22} width={w * 1.44} height={h * 1.44} fill={`url(#${shade})`} /></>}
      {family && <text class="table-word" x={w / 2} y={h - size * 0.055} font-size={Math.min(size * 0.1, (w * 1.35) / [...family].length)}>{family}</text>}
    </svg>
  );
});
