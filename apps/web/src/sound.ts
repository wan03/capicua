/** Table sounds, made on the spot so there are no audio files to load or license. */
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

export function sound(name: 'play' | 'pass' | 'score' | 'win'): void {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    if (name === 'play') thud(0, 420, 0.09, 0.35, 0.3);
    if (name === 'pass') for (const at of [0, 0.13]) thud(at, 150, 0.12, 0.5, 0.08);
    if (name === 'score') for (const [i, p] of [660, 880].entries()) thud(i * 0.09, p, 0.16, 0.2, 0);
    if (name === 'win') for (const [i, p] of [523, 659, 784, 1046].entries()) thud(i * 0.12, p, 0.3, 0.2, 0);
  } catch {
    // Sound is a nicety; never let it break the game.
  }
}
