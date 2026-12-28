import { SmoothClock } from './clock.js';
import { save } from './store.js';
import { ANALYZE_RATE, analyze } from './analyze.js';

let ctx, musicBus, sfxBus;

export function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.connect(ctx.destination);
    sfxBus.connect(ctx.destination);
    volumes();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
export function volumes() {
  if (!ctx) return;
  musicBus.gain.value = (save.music / 100) ** 1.5;
  sfxBus.gain.value = (save.sfx / 100) ** 1.5 * 0.7;
}

export function decode(bytes) {
  const c = audio();
  return new Promise((ok, no) => {
    const p = c.decodeAudioData(bytes, ok, no);
    if (p?.catch) p.catch(no);
  });
}

/** 분석용으로 22kHz 모노로 낮춘다 */
export async function analyzeBuffer(buffer, hint) {
  const off = new OfflineAudioContext(1, Math.ceil(buffer.duration * ANALYZE_RATE), ANALYZE_RATE);
  const src = off.createBufferSource();
  src.buffer = buffer;
  src.connect(off.destination);
  src.start();
  const mono = (await off.startRendering()).getChannelData(0);
  await new Promise((r) => setTimeout(r));
  return analyze(mono, ANALYZE_RATE, hint);
}

/** 오디오 버퍼 재생 + 정확한 시계 */
export class BufferTrack {
  constructor(buffer) {
    this.buffer = buffer;
    this.duration = buffer.duration;
    this.clock = new SmoothClock();
    this.state = 'idle';
  }
  async start(lead = 3) {
    const c = audio();
    if (c.state !== 'running') await c.resume().catch(() => {});
    this.src = c.createBufferSource();
    this.src.buffer = this.buffer;
    this.src.connect(musicBus);
    this.t0 = c.currentTime + lead;
    this.src.start(this.t0);
    this.state = 'play';
    this.clock.reset();
  }
  now() {
    if (!this.src) return -3;
    const latency = ctx.outputLatency || ctx.baseLatency || 0;
    return this.clock.tick(ctx.currentTime - this.t0 - latency, performance.now() / 1000, ctx.state === 'running');
  }
  pause() { this.state = 'pause'; ctx.suspend(); }
  resume() { this.state = 'play'; ctx.resume(); }
  stop() {
    try { this.src?.stop(); } catch { /* 이미 끝남 */ }
    this.src?.disconnect();
    if (ctx?.state === 'suspended') ctx.resume();
    this.state = 'end';
  }
}

let noiseBuf;
export function blip(kind) {
  if (!ctx || !save.sfx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(sfxBus);
  if (kind === 'flick' || kind === 'tap') {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(kind === 'flick' ? 2400 : 1900, t);
    if (kind === 'flick') f.frequency.exponentialRampToValueAtTime(6500, t + 0.08);
    f.Q.value = 1.2;
    n.connect(f).connect(g);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'flick' ? 0.1 : 0.045));
    n.start(t);
    return;
  }
  const o = ctx.createOscillator();
  o.type = 'square';
  const [a, b, len] = { ui: [660, 880, 0.07], back: [520, 330, 0.08], go: [523, 1046, 0.22], count: [440, 440, 0.09] }[kind] || [440, 440, 0.05];
  o.frequency.setValueAtTime(a, t);
  o.frequency.setValueAtTime(b, t + len / 2);
  g.gain.setValueAtTime(0.18, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g);
  o.start(t);
  o.stop(t + len);
}

/* ---- 내장 칩튠: 인터넷 없이도 할 수 있는 창작곡 ---- */
const NOTE_IX = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const freq = (n) => {
  const m = /^([a-g])(#?)(\d)$/.exec(n);
  return 440 * 2 ** ((NOTE_IX[m[1]] + (m[2] ? 1 : 0) + (m[3] - 4) * 12 - 9) / 12);
};
// 멜로디 한 칸 = 8분음표. '-' 는 이어짐, '.' 는 쉼
export const CHIPS = [
  {
    id: 'neon', title: '네온 골목', bpm: 132,
    chords: ['a3 c4 e4', 'f3 a3 c4', 'c4 e4 g4', 'g3 b3 d4'],
    parts: {
      A: 'a4 - e5 d5 c5 - b4 c5 | a4 - f4 a4 c5 - a4 . | g4 - c5 d5 e5 - d5 c5 | b4 - g4 b4 d5 - . .',
      B: 'e5 e5 . e5 d5 c5 d5 - | c5 c5 . c5 b4 a4 c5 - | g5 - e5 g5 a5 g5 e5 d5 | d5 - b4 d5 e5 - - .',
      C: 'a5 g5 e5 g5 a5 - e5 - | f5 e5 c5 e5 f5 - c5 - | e5 g5 c5 g5 e5 d5 c5 d5 | b4 d5 g5 d5 b4 - . .',
    },
    form: '_AABBC_BBCC',
  },
  {
    id: 'moon', title: '달빛 배달부', bpm: 156,
    chords: ['d3 f3 a3', 'a#3 d4 f4', 'f3 a3 c4', 'c4 e4 g4'],
    parts: {
      A: 'd5 - a4 d5 f5 e5 d5 - | d5 - a#4 d5 f5 - d5 . | c5 - a4 c5 f5 - e5 d5 | e5 - c5 - g4 - . .',
      B: 'a5 - f5 a5 g5 f5 e5 f5 | d5 - f5 - a#5 a5 f5 - | a5 a5 f5 c5 f5 - a5 - | g5 - e5 g5 c5 - e5 -',
      C: 'd5 f5 a5 f5 d5 f5 a5 d5 | a#4 d5 f5 d5 a#4 d5 f5 d5 | c5 f5 a5 f5 c5 f5 a5 f5 | c5 e5 g5 e5 g5 e5 c5 .',
    },
    form: '_AABCBB_ACBBC',
  },
  {
    id: 'soda', title: '소다맛 여름', bpm: 108,
    chords: ['f3 a3 c4', 'g3 b3 d4', 'e3 g3 b3', 'a3 c4 e4'],
    parts: {
      A: 'c5 - a4 - c5 d5 e5 - | d5 - b4 - g4 - b4 - | b4 - g4 b4 e5 - d5 - | c5 - a4 - - - . .',
      B: 'a5 - g5 f5 e5 - c5 - | b4 c5 d5 - g5 - d5 - | e5 - e5 d5 b4 - g4 - | a4 b4 c5 e5 a5 - - .',
    },
    form: '_AABBABB',
  },
];

export async function renderChip(id) {
  const song = CHIPS.find((c) => c.id === id);
  const beat = 60 / song.bpm;
  const bar = beat * 4;
  const form = [...song.form];
  const secs = form.length * 4 * bar + 1.5;
  const rate = 32000;
  const off = new OfflineAudioContext(1, Math.ceil(secs * rate), rate);
  const out = off.createDynamicsCompressor();
  out.connect(off.destination);
  const noise = off.createBuffer(1, rate * 0.3, rate);
  const nd = noise.getChannelData(0);
  let seed = 1;
  for (let i = 0; i < nd.length; i++) { seed = (seed * 16807) % 2147483647; nd[i] = (seed / 2147483647) * 2 - 1; }

  const tone = (type, f, t, len, vol, slide) => {
    const o = off.createOscillator();
    const g = off.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.setValueAtTime(vol, t + Math.max(0.005, len * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + len + 0.01);
  };
  const hiss = (t, len, vol, hp) => {
    const n = off.createBufferSource();
    const g = off.createGain();
    const f = off.createBiquadFilter();
    n.buffer = noise; f.type = 'highpass'; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    n.connect(f).connect(g).connect(out);
    n.start(t); n.stop(t + len);
  };
  form.forEach((name, p) => {
    const melody = song.parts[name]?.split('|').map((b) => b.trim().split(/\s+/));
    for (let b = 0; b < 4; b++) {
      const t = (p * 4 + b) * bar;
      const chord = song.chords[b].split(' ');
      const full = name !== '_';
      for (let i = 0; i < 4; i++) tone('sine', 150, t + i * beat, 0.16, 0.75, 45);
      if (full) for (const i of [1, 3]) hiss(t + i * beat, 0.13, 0.4, 1200);
      for (let i = 0; i < 8; i++) hiss(t + (i * beat) / 2, 0.035, i % 2 ? 0.16 : 0.08, 7000);
      for (let i = 0; i < 8; i++) tone('triangle', freq(chord[0]) / 2, t + (i * beat) / 2, beat * 0.42, i % 4 === 3 ? 0.2 : 0.34);
      for (let i = 0; i < 16; i++) tone('square', freq(chord[i % 3]) * (i % 6 > 2 ? 2 : 1), t + (i * beat) / 4, beat * 0.2, full ? 0.035 : 0.06);
      if (!melody) continue;
      const line = melody[b];
      line.forEach((n, i) => {
        if (n === '-' || n === '.') return;
        let len = 1;
        while (line[i + len] === '-') len++;
        tone('square', freq(n), t + (i * beat) / 2, (len * beat) / 2 * 0.95, 0.13);
        tone('square', freq(n) * 1.004, t + (i * beat) / 2, (len * beat) / 2 * 0.9, 0.05);
      });
    }
  });
  return off.startRendering();
}
