/** Table sounds, made on the spot so there are no audio files to load or license. */
import type { Reaction } from '../../server/src/protocol.ts';
import { quick } from './pace.ts';

let ctx: AudioContext | null = null;
let muted = localStorage.getItem('capicua.muted') === '1';

export const isMuted = (): boolean => muted;
export function setMuted(m: boolean): void {
  muted = m;
  localStorage.setItem('capicua.muted', m ? '1' : '0');
}

function thud(at: number, pitch: number, length: number, gain: number, noise: number): void {
  const c = ctx!;
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const amp = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(pitch, t);
  osc.frequency.exponentialRampToValueAtTime(pitch * 0.5, t + length);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(amp).connect(c.destination);
  osc.start(t);
  osc.stop(t + length);
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * 0.02), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource();
  const click = c.createGain();
  click.gain.value = noise;
  src.buffer = buf;
  src.connect(click).connect(c.destination);
  src.start(t);
}

export function sound(name: 'play' | 'slam' | 'pass' | 'score' | 'win' | 'wash'): void {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    if (name === 'play') thud(0, 420, 0.09, 0.35, 0.3);
    if (name === 'slam') {
      // The crack of the tile, the boom of the table, and everything on it jumping.
      thud(0, 520, 0.08, 0.6, 1); thud(0, 110, 0.4, 1, 0.6); thud(0.02, 62, 0.5, 0.9, 0);
      for (let i = 0; i < 9; i++) thud(0.09 + i * 0.035 + Math.random() * 0.02, 500 + Math.random() * 400, 0.04, 0.09 - i * 0.008, 0.14 - i * 0.013);
    }
    if (name === 'wash') for (let i = 0; i < 16; i++) thud(i * 0.075 + Math.random() * 0.04, 500 + Math.random() * 500, 0.04, 0.05, 0.12);
    if (name === 'pass') for (const at of [0, 0.13]) thud(at, 150, 0.12, 0.5, 0.08);
    if (name === 'score') for (const [i, p] of [660, 880].entries()) thud(i * 0.09, p, 0.16, 0.2, 0);
    if (name === 'win') for (const [i, p] of [523, 659, 784, 1046].entries()) thud(i * 0.12, p, 0.3, 0.2, 0);
  } catch {
    // Sound is a nicety; never let it break the game.
  }
}

/** A tone that slides from one pitch to another. */
function slide(at: number, from: number, to: number, length: number, gain: number, type: OscillatorType = 'sine', shiver = 0): void {
  const c = ctx!;
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const amp = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  if (shiver) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = shiver;
    depth.gain.value = to * 0.04;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + length);
  }
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(gain, t + Math.min(0.03, length / 4));
  amp.gain.setValueAtTime(gain, t + length * 0.6);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(amp).connect(c.destination);
  osc.start(t);
  osc.stop(t + length);
}
/** Air: a whoosh, a splash, a crackle. */
function air(at: number, length: number, gain: number, from: number, to = from): void {
  const c = ctx!;
  const t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / data.length);
  const src = c.createBufferSource();
  const band = c.createBiquadFilter();
  const amp = c.createGain();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(from, t);
  band.frequency.exponentialRampToValueAtTime(to, t + length);
  amp.gain.value = gain;
  src.buffer = buf;
  src.connect(band).connect(amp).connect(c.destination);
  src.start(t);
}
const times = (n: number, f: (i: number) => void): void => { for (let i = 0; i < n; i++) f(i); };

const VOICES: Record<Reaction, () => void> = {
  chancleta() { air(0, 0.6, 0.5, 500, 1800); thud(0.7, 900, 0.06, 0.7, 1); thud(0.7, 180, 0.12, 0.5, 0.6); slide(0.76, 900, 300, 0.35, 0.08); },
  tomate() { air(0, 0.5, 0.4, 400, 1400); air(0.6, 0.35, 0.9, 900, 250); thud(0.61, 130, 0.16, 0.6, 0.3); },
  violin() { [[0, 659, 622], [0.5, 622, 587], [1, 587, 440], [1.6, 440, 415]].forEach(([at, a, b]) => slide(at!, a!, b!, at === 1.6 ? 0.9 : 0.5, 0.07, 'sawtooth', 6)); },
  beso() { slide(1.45, 500, 1500, 0.09, 0.25); air(1.5, 0.1, 0.5, 2500, 1200); times(3, (i) => slide(1.65 + i * 0.1, 900 + i * 220, 1100 + i * 220, 0.12, 0.06)); },
  cafe() { air(0, 0.7, 0.15, 900, 500); thud(0.85, 1900, 0.09, 0.25, 0.2); thud(0.93, 2300, 0.08, 0.15, 0); },
  curita() { slide(0.5, 1100, 400, 0.25, 0.08); thud(0.84, 260, 0.07, 0.3, 0.2); slide(1, 660, 880, 0.3, 0.09); },
  ojos() { [0, 0.45, 0.9, 1.35].forEach((at, i) => slide(at, i % 2 ? 155 : 147, i % 2 ? 147 : 155, 0.3, 0.16, 'triangle')); slide(2, 110, 104, 0.6, 0.2, 'triangle'); },
  choque() { air(0.1, 0.45, 0.35, 400, 1500); thud(0.58, 1200, 0.05, 0.6, 1); thud(0.58, 150, 0.14, 0.7, 0.4); [659, 880, 1109].forEach((p, i) => slide(0.72 + i * 0.09, p, p, i === 2 ? 0.45 : 0.12, 0.09, 'square')); },
  abrazo() { slide(0.1, 300, 520, 0.4, 0.12, 'triangle'); slide(0.75, 420, 250, 0.5, 0.14, 'triangle'); [523, 659, 784].forEach((p, i) => slide(1.3 + i * 0.16, p, p * 1.01, 0.4, 0.07)); },
  vela() { air(0.15, 0.25, 0.5, 2500, 900); [262, 330, 392, 523].forEach((p) => slide(0.6, p, p * 1.002, 1.9, 0.05, 'triangle')); },
  medalla() { [392, 523, 659, 784].forEach((p, i) => slide(0.1 + i * 0.14, p, p, i === 3 ? 0.6 : 0.13, 0.09, 'square')); thud(1.05, 2600, 0.12, 0.3, 0.1); thud(1.17, 3100, 0.1, 0.2, 0); },
  lentes() { slide(0.1, 900, 500, 0.4, 0.07); thud(0.75, 1800, 0.05, 0.35, 0.3); thud(1.5, 2200, 0.04, 0.25, 0.2); thud(1.65, 2200, 0.04, 0.25, 0.2); slide(1.9, 1400, 2300, 0.18, 0.07); },
  sofa() { slide(0, 900, 180, 0.6, 0.1); thud(0.62, 85, 0.3, 0.9, 0.3); air(0.64, 0.4, 0.4, 500, 200); slide(1.05, 210, 260, 0.12, 0.1, 'triangle'); times(2, (i) => slide(1.5 + i * 0.7, 90, 130, 0.45, 0.12, 'sawtooth', 22)); },
  burro() { times(3, (i) => { slide(0.5 + i * 0.6, 620, 880, 0.2, 0.09, 'sawtooth', 18); slide(0.74 + i * 0.6, 330, 230, 0.28, 0.12, 'sawtooth', 24); }); times(8, (i) => thud(0.1 + i * 0.32, 420, 0.04, 0.2, 0.4)); },
  perdon() { slide(0.3, 620, 480, 0.35, 0.1, 'triangle', 7); slide(0.8, 540, 380, 0.5, 0.1, 'triangle', 7); slide(1.7, 500, 760, 0.3, 0.08); },
  candela() { air(0, 0.7, 0.7, 300, 1600); times(14, (i) => air(0.5 + i * 0.13 + Math.random() * 0.06, 0.05, 0.5, 1500 + Math.random() * 2500)); },
  risa() { times(8, (i) => slide(0.2 + i * 0.22, 520 - i * 18, 340 - i * 12, 0.15, 0.13, 'triangle')); },
  lagrimas() { times(3, (i) => slide(0.2 + i * 0.75, 700 - i * 60, 320, 0.65, 0.1, 'triangle', 9)); air(0.8, 1.6, 0.18, 700, 400); },
  palomitas() { times(18, () => thud(0.2 + Math.random() * 2, 700 + Math.random() * 700, 0.03, 0.12, 0.35)); },
  caracol() { times(7, (i) => slide(i * 0.72, i % 2 ? 196 : 147, i % 2 ? 185 : 139, 0.42, 0.13, 'triangle')); },
  abanico() { times(6, (i) => air(0.35 + i * 0.3, 0.26, 0.35, i % 2 ? 700 : 1300, i % 2 ? 1300 : 700)); thud(0.12, 1500, 0.05, 0.25, 0.7); },
  gallo() { slide(0.95, 480, 700, 0.16, 0.14, 'sawtooth'); slide(1.13, 700, 620, 0.12, 0.14, 'sawtooth'); slide(1.27, 760, 980, 0.2, 0.15, 'sawtooth'); slide(1.47, 1000, 430, 0.62, 0.15, 'sawtooth', 14); },
  corona() { [523, 523, 523, 698, 880, 1046].forEach((p, i) => slide([0.1, 0.28, 0.4, 0.55, 0.8, 1.05][i]!, p, p, i === 5 ? 0.7 : 0.17, 0.1, 'square')); },
};
export function react(id: Reaction): void {
  // Tests run too fast to listen to.
  if (muted || quick()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    VOICES[id]();
  } catch {
    // As above.
  }
}
