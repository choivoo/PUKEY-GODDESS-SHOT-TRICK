// 오프라인 신스: 장면별 오리지널 BGM + 효과음을 스테레오 PCM 으로 생성.
import { rng } from './bg.mjs';
const SR = 44100, TAU = Math.PI * 2;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const MOOD = { // prog: 코드 루트(반음), min: 단조, 악기 구성
  epic: { bpm: 96, key: 50, prog: [0, -4, 3, -2], min: [1, 0, 0, 0], drum: 'taiko', arp: 0, pad: 1.1, lead: 'strings' },
  wonder: { bpm: 100, key: 53, prog: [0, 5, 7, 5], min: [0, 0, 0, 0], drum: 'soft', arp: 1, pad: .7, lead: 'bell' },
  mystic: { bpm: 72, key: 50, prog: [0, -4, 5, 7], min: [1, 0, 1, 1], drum: '', arp: 1, pad: 1, lead: 'bell' },
  scifi: { bpm: 110, key: 45, prog: [0, 0, 3, -2], min: [1, 1, 0, 0], drum: 'pulse', arp: 2, pad: .9, lead: '' },
  synth: { bpm: 124, key: 45, prog: [0, -4, 3, -2], min: [1, 0, 0, 0], drum: 'four', arp: 2, pad: .7, lead: 'saw' },
  comedy: { bpm: 126, key: 60, prog: [0, 9, 5, 7], min: [0, 1, 0, 0], drum: 'soft', arp: 3, pad: .15, lead: 'pluck' },
  tension: { bpm: 104, key: 43, prog: [0, 1, 0, -2], min: [1, 0, 1, 0], drum: 'pulse', arp: 0, pad: .9, lead: '' },
  action: { bpm: 144, key: 47, prog: [0, 3, -4, -2], min: [1, 0, 0, 0], drum: 'four', arp: 2, pad: .6, lead: 'saw' },
  wuxia: { bpm: 88, key: 50, prog: [0, -2, 3, 0], min: [1, 0, 0, 1], drum: 'taiko', arp: 0, pad: .7, lead: 'pluck', penta: 1 },
  romance: { bpm: 84, key: 60, prog: [0, 7, 9, 5], min: [0, 0, 1, 0], drum: 'soft', arp: 1, pad: .7, lead: 'bell' },
  cute: { bpm: 138, key: 65, prog: [0, 5, 9, 7], min: [0, 0, 1, 0], drum: 'soft', arp: 3, pad: .3, lead: 'bell' },
  adventure: { bpm: 130, key: 55, prog: [0, -2, 5, 0], min: [0, 0, 0, 0], drum: 'taiko', arp: 1, pad: .6, lead: 'strings' },
  piano: { bpm: 70, key: 60, prog: [0, 7, 9, 5], min: [0, 0, 1, 0], drum: '', arp: 1, pad: .4, lead: '' },
  noir: { bpm: 92, key: 48, prog: [0, 5, 0, 7], min: [1, 1, 1, 0], drum: 'soft', arp: 0, pad: .4, lead: 'pluck', walk: 1 },
  horror: { bpm: 60, key: 41, prog: [0, 1, 0, 6], min: [1, 0, 1, 1], drum: '', arp: 0, pad: 1.2, lead: 'bell' },
};
export function renderAudio(scene, tl, seed) {
  const N = Math.ceil(tl.duration * SR), L = new Float32Array(N), Rr = new Float32Array(N), wetL = new Float32Array(N), wetR = new Float32Array(N), R = rng(seed), M = MOOD[scene.music];
  const add = (t, dur, vol, pan, wet, fn) => { const s = Math.max(0, Math.floor(t * SR)), n = Math.floor(dur * SR); const l = Math.cos((pan + 1) * Math.PI / 4) * vol, r = Math.sin((pan + 1) * Math.PI / 4) * vol; for (let i = 0; i < n && s + i < N; i++) { const v = fn(i / SR, i / n); L[s + i] += v * l; Rr[s + i] += v * r; wetL[s + i] += v * l * wet; wetR[s + i] += v * r * wet; } };
  const osc = { sine: (p) => Math.sin(p * TAU), tri: (p) => 4 * Math.abs((p % 1) - .5) - 1, soft: (p) => Math.sin(p * TAU) + .32 * Math.sin(p * TAU * 2) + .14 * Math.sin(p * TAU * 3) + .07 * Math.sin(p * TAU * 5) };
  const saw = (f, t, cut) => { let v = 0; const H = Math.min(14, Math.floor(cut / f)); for (let k = 1; k <= H; k++) v += Math.sin(TAU * f * k * t) / k; return v * .6; };
  const pluck = (t, m, v, pan = 0) => add(t, 1.1, v, pan, .35, (x) => osc.soft(hz(m) * x) * Math.exp(-x * 5) * Math.min(1, x * 300));
  const bell = (t, m, v, pan = 0) => add(t, 2.4, v, pan, .7, (x) => (Math.sin(TAU * hz(m) * x + 1.6 * Math.exp(-x * 4) * Math.sin(TAU * hz(m) * 3.01 * x))) * Math.exp(-x * 2.2) * Math.min(1, x * 200));
  const noise = () => R() * 2 - 1;
  const kick = (t, v) => add(t, .35, v, 0, .05, (x) => Math.sin(TAU * (48 * x + 9 * (1 - Math.exp(-x * 28)))) * Math.exp(-x * 9));
  const taiko = (t, v) => add(t, .9, v, 0, .5, (x) => (Math.sin(TAU * (62 * x + 5 * (1 - Math.exp(-x * 20)))) + noise() * .16 * Math.exp(-x * 40)) * Math.exp(-x * 5));
  const snare = (t, v) => { let p = 0; add(t, .22, v, 0, .25, (x) => { const n = noise(); const h = n - p; p = n; return (h * .6 + Math.sin(TAU * 190 * x) * .5) * Math.exp(-x * 20); }); };
  const hat = (t, v, pan) => { let p = 0; add(t, .06, v, pan, .05, (x) => { const n = noise(); const h = n - p; p = n; return h * Math.exp(-x * 70); }); };
  const beat = 60 / M.bpm, bar = beat * 4, bars = Math.ceil(tl.duration / bar);
  const quiet = (t) => t < 3 ? .75 : t > tl.endAt ? .9 : 1;
  for (let b = 0; b < bars; b++) {
    const t0 = b * bar, k = b % 4, root = M.key + M.prog[k], tri = M.min[k] ? 3 : 4, ch = [root, root + tri, root + 7, root + 12], q = quiet(t0), full = b >= 1;
    if (M.pad > .1) for (const [i, m] of ch.entries()) { const mm = m + (m < 55 ? 12 : 0); const f = hz(mm), d = (i - 1.5) * .0021; add(t0, bar + .6, .05 * M.pad * q, (i - 1.5) * .4, .6, (x) => { const e = Math.min(1, x / .5) * Math.min(1, Math.max(0, (bar + .6 - x) / .6)); return (saw(f * (1 + d), x, 1500) + saw(f * (1 - d), x + .3, 1300)) * .5 * e; }); }
    const bass = root - (root > 52 ? 24 : 12); const steps = M.walk ? [0, 1, 2, 3] : M.drum === 'four' || M.drum === 'pulse' ? [0, .5, 1, 1.5, 2, 2.5, 3, 3.5] : [0, 2];
    if (full) for (const [i, s] of steps.entries()) { const m = bass + (M.walk ? [0, tri, 7, 10][i] : 0), f = hz(m), d = M.walk ? beat : steps.length > 2 ? beat * .45 : beat * 1.9; add(t0 + s * beat, d, .17 * q, 0, .05, (x) => (saw(f, x, 500) + Math.sin(TAU * f * x)) * .6 * Math.min(1, x * 120) * Math.min(1, (d - x) * 30) * Math.exp(-x * 1.4)); }
    if (M.arp) for (let i = 0; i < (M.arp === 1 ? 8 : 16); i++) { const st = M.arp === 1 ? beat / 2 : beat / 4; if (M.arp === 3 && ![0, 3, 6, 8, 11, 14].includes(i)) continue; const m = ch[[0, 2, 1, 3, 2, 1, 3, 2][i % 8]] + (M.key < 52 ? 24 : 12); (M.arp === 1 ? bell : pluck)(t0 + i * st, m, (M.arp === 1 ? .05 : .055) * q, Math.sin(i * 1.7) * .6); }
    if (full && M.lead) { const sc = M.penta ? [0, 3, 5, 7, 10, 12] : [0, 7, 12, tri + 12, 7, tri + 12]; for (let i = 0; i < 4; i++) if (R() > .35) { const m = root + 12 + sc[Math.floor(R() * sc.length)], t = t0 + i * beat + (R() > .7 ? beat / 2 : 0); if (M.lead === 'bell') bell(t, m + (M.key < 55 ? 12 : 0), .06 * q, .2); else if (M.lead === 'pluck') pluck(t, m, .09 * q, -.2); else { const f = hz(m), d = beat * .95; add(t, d + .2, .045 * q, .15, .7, (x) => saw(f * (1 + .003 * Math.sin(x * 34)), x, M.lead === 'saw' ? 3400 : 2100) * Math.min(1, x / .06) * Math.min(1, Math.max(0, d + .2 - x) / .2)); } } }
    if (full || M.drum === 'pulse') { if (M.drum === 'taiko') { taiko(t0, .42 * q); taiko(t0 + beat * 1.5, .22 * q); taiko(t0 + beat * 2.5, .28 * q); if (k === 3) for (let i = 0; i < 4; i++) taiko(t0 + beat * (3 + i / 4), (.14 + i * .05) * q); } if (M.drum === 'four') for (let i = 0; i < 4; i++) { kick(t0 + i * beat, .4 * q); if (i % 2) snare(t0 + i * beat, .2 * q); hat(t0 + (i + .5) * beat, .13 * q, .3); hat(t0 + (i + .25) * beat, .05 * q, -.3); } if (M.drum === 'pulse') for (let i = 0; i < 4; i++) { kick(t0 + i * beat, (i ? .16 : .3) * q); hat(t0 + (i + .5) * beat, .05 * q, .4); } if (M.drum === 'soft') { kick(t0, .24 * q); kick(t0 + beat * 2, .2 * q); snare(t0 + beat, .08 * q); snare(t0 + beat * 3, .1 * q); for (let i = 0; i < 8; i++) hat(t0 + i * beat / 2, .035 * q, i % 2 ? .4 : -.4); } }
  }
  // 효과음
  const boom = (t, v = .6) => { let lp = 0; add(t, 1.8, v, 0, .6, (x) => { lp += (noise() - lp) * .06; return (lp * 3 + Math.sin(TAU * (38 * x + 3 * (1 - Math.exp(-x * 12))))) * Math.exp(-x * 2.6); }); };
  const whoosh = (t, d = .6, v = .3) => { let lp = 0; add(t, d, v, 0, .4, (x, u) => { const c = .02 + .3 * Math.sin(u * Math.PI); lp += (noise() - lp) * c; return lp * Math.sin(u * Math.PI) * 1.8; }); };
  const spark = (t, v = .1) => { for (let i = 0; i < 9; i++) bell(t + i * .055, 84 + [0, 4, 7, 12, 16, 19, 24, 19, 28][i], v * .5, (i % 3 - 1) * .7); };
  const slash = (t) => { let p = 0; add(t, .5, .32, 0, .6, (x) => { const n = noise(), h = n - p; p = n; return (h * Math.exp(-x * 14) + Math.sin(TAU * (2600 + 900 * Math.sin(x * 40)) * x) * .22 * Math.exp(-x * 7)); }); };
  const thunder = (t) => { let lp = 0; add(t, 2.2, .7, -.1, .5, (x) => { lp += (noise() - lp) * (.03 + .3 * Math.exp(-x * 9)); return lp * 2 * Math.exp(-x * 1.7); }); };
  const alarm = (t) => { for (let i = 0; i < 4; i++) add(t + i * .4, .2, .07, 0, .3, (x) => saw(i % 2 ? 660 : 880, x, 4000) * Math.min(1, x * 80) * Math.min(1, (.2 - x) * 60)); };
  boom(.55, .5); whoosh(.05, .6, .35); if (['mystic', 'cute', 'romance', 'wonder', 'piano'].includes(scene.music)) spark(.7);
  for (const it of tl.items) {
    const t = it.t0; if (it.ins) { ({ explosion: () => { whoosh(t, .5); boom(t + .35, .85); }, sword: () => { slash(t + .3); spark(t + .5, .06); }, runes: () => { spark(t + .1, .12); whoosh(t, 1.2, .2); }, warp: () => { whoosh(t, 1.5, .5); boom(t + 1.1, .4); }, wave: () => { alarm(t); }, speed: () => whoosh(t, 1.1, .5), light: () => { whoosh(t, .5); boom(t + .3, .4); } }[it.ins] ?? (() => {}))(); continue; }
    ({ thunder: () => thunder(t - .1), flash: () => { spark(t - .05, .1); boom(t - .05, .35); }, boom: () => boom(t - .05, .55), shake: () => boom(t - .05, .4), speed: () => whoosh(t - .2, .8, .4), slash: () => slash(t - .05), sparkle: () => spark(t - .05), alarm: () => alarm(t - .1), confetti: () => { spark(t); let lp = 0; add(t, 3, .22, 0, .6, (x) => { lp += (noise() - lp) * .35; return lp * Math.min(1, x * 3) * Math.exp(-x * .8) * (.7 + .3 * Math.sin(x * 23)); }); } }[it.fx] ?? (it.cam === 'crash' ? () => whoosh(t - .2, .4, .25) : () => {}))();
  }
  spark(tl.endAt + .3, .07); boom(tl.endAt + .2, .4);
  // 간단한 슈뢰더 리버브
  const verb = (inp, off) => { const out = new Float32Array(N); for (const [d, g] of [[1557, .8], [1617, .79], [1491, .81], [1422, .8]]) { const D = d + off, buf = new Float32Array(D); let p = 0, lp = 0; for (let i = 0; i < N; i++) { const y = buf[p]; lp = y * .7 + lp * .3; buf[p] = inp[i] + lp * g; p = (p + 1) % D; out[i] += y * .25; } } for (const d of [225, 556]) { const D = d + off, buf = new Float32Array(D); let p = 0; for (let i = 0; i < N; i++) { const y = buf[p], x = out[i]; buf[p] = x + y * .5; out[i] = y - x * .5; p = (p + 1) % D; } } return out; };
  const vl = verb(wetL, 0), vr = verb(wetR, 23); let peak = 0; const fade = SR * 1.4;
  for (let i = 0; i < N; i++) { const e = Math.min(1, (N - i) / fade, i / 400); L[i] = Math.tanh((L[i] + vl[i] * .55) * 1.15) * e; Rr[i] = Math.tanh((Rr[i] + vr[i] * .55) * 1.15) * e; peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i])); }
  const buf = Buffer.alloc(44 + N * 4), g = .72 / peak; buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { buf.writeInt16LE(L[i] * g * 32767 | 0, 44 + i * 4); buf.writeInt16LE(Rr[i] * g * 32767 | 0, 46 + i * 4); } return buf;
}
