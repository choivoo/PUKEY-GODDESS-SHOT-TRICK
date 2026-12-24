// 주문 소리를 전부 코드로 합성한다: 모으기 → 발사 → 명중 → 여운.  같은 함수를 영상 음향(OfflineAudioContext)에도 쓴다.
import { Rng } from './rng.js';

//        파형        기준음  화음(반음)       잡음 [필터, 주파수, Q]        쿵   딱딱이
const TONE = {
  저주: ['sawtooth', 55, [0, 1, 6, 13], ['bandpass', 420, 1.2], 1, .5],
  화염: ['sawtooth', 73, [0, 7, 10, 15], ['lowpass', 900, .7], 1, .9],
  빙설: ['triangle', 392, [0, 7, 14, 19], ['highpass', 4200, .8], .5, .8],
  뇌전: ['square', 98, [0, 5, 11, 17], ['bandpass', 2600, .6], 1.1, 1.6],
  대지: ['triangle', 65, [0, 5, 7, 12], ['lowpass', 380, .9], 1.3, .7],
  '물·바람': ['sine', 220, [0, 5, 9, 14], ['bandpass', 760, 2.2], .5, .2],
  '빛·치유': ['sine', 330, [0, 4, 7, 11], ['highpass', 5200, .5], .35, .3],
  방어: ['triangle', 147, [0, 7, 12, 16], ['bandpass', 1500, 3], .9, .1],
  시공: ['sine', 110, [0, 6, 8, 18], ['bandpass', 300, 4], 1, .3],
  정신: ['triangle', 262, [0, 3, 7, 14], ['bandpass', 1200, 3], .7, .1],
};

const cache = new WeakMap();
function kit(ac) {                                                           // 잡음 · 잔향 · 마스터
  if (cache.has(ac)) return cache.get(ac);
  const R = new Rng(7), sr = ac.sampleRate, noise = ac.createBuffer(1, sr * 2, sr), ir = ac.createBuffer(2, sr * 2.2, sr);
  noise.getChannelData(0).forEach((_, i, a) => a[i] = R.r() * 2 - 1);
  for (let c = 0; c < 2; c++) ir.getChannelData(c).forEach((_, i, a) => a[i] = (R.r() * 2 - 1) * Math.exp(-i / sr * 3.4));
  const master = ac.createDynamicsCompressor(), wet = ac.createConvolver(), send = ac.createGain(), vol = ac.createGain();
  master.threshold.value = -14, master.ratio.value = 5, wet.buffer = ir, send.gain.value = .28, vol.gain.value = .85;
  send.connect(wet).connect(master), master.connect(vol).connect(ac.destination);
  const k = { noise, master, send, vol };
  cache.set(ac, k);
  return k;
}

// at: { C, F, H, end } 초 단위 시각 (이미 느린 재생이 반영된 값).  정지용 함수를 돌려준다.
export function cast(ac, sp, at, t0 = ac.currentTime + .03) {
  const K = kit(ac), R = new Rng(sp.id * 911), [wave, base, chord, [ft, ff, fq], thump, crack] = TONE[sp.school];
  const f0 = base * 2 ** (((sp.id * 5) % 7 - 3) / 12), bus = ac.createGain(), live = [];
  bus.connect(K.master), bus.connect(K.send);
  const env = (a, pts) => { const g = ac.createGain(); g.gain.setValueAtTime(1e-4, t0 + a); for (const [t, v] of pts) g.gain.exponentialRampToValueAtTime(Math.max(v, 1e-4), t0 + a + t); g.connect(bus); return g; };
  const osc = (type, a, d, f, to, pts, det = 0) => { const o = ac.createOscillator(); o.type = type, o.detune.value = det; o.frequency.setValueAtTime(f, t0 + a), o.frequency.exponentialRampToValueAtTime(to, t0 + a + d); o.connect(env(a, pts)), o.start(t0 + a), o.stop(t0 + a + d + .05), live.push(o); return o; };
  const hiss = (a, d, type, f, to, q, pts) => { const n = ac.createBufferSource(), b = ac.createBiquadFilter(); n.buffer = K.noise, n.loop = true, b.type = type, b.Q.value = q; b.frequency.setValueAtTime(f, t0 + a), b.frequency.exponentialRampToValueAtTime(to, t0 + a + d); n.connect(b).connect(env(a, pts)), n.start(t0 + a, R.r()), n.stop(t0 + a + d + .05), live.push(n); };
  const { C, F, H, end } = at, ch = F - C, tail = Math.max(.6, Math.min(2.2, end - H));

  hiss(C, ch, 'bandpass', ff * .4, ff * 2.4, 2.5, [[ch * .9, .16], [ch, .001]]);                               // 모으기
  osc(wave, C, ch, f0, f0 * 2.5, [[ch * .85, .055], [ch, .001]], -9), osc(wave, C, ch, f0, f0 * 2.52, [[ch * .85, .055], [ch, .001]], 9);
  osc('sine', C, ch, f0 * 4, f0 * 9, [[ch * .9, .03], [ch, .001]]);
  hiss(F - .05, .34, 'bandpass', 3600, 340, .8, [[.05, .55], [.34, .001]]);                                    // 휘두르기
  osc('sawtooth', F, .22, f0 * 14, f0 * 2, [[.01, .10], [.22, .001]]);
  osc('sine', H, .7, 150, 34, [[.008, .85 * thump], [.7, .001]]);                                              // 명중
  hiss(H, .5, ft, ff * 2.2, ff * .6, fq, [[.006, .6], [.5, .001]]);
  hiss(H + .02, tail, ft, ff, ff * .45, fq, [[.1, .13], [tail, .001]]);
  chord.forEach((s, i) => { const f = f0 * 2 * 2 ** (s / 12), d = tail * (1 - i * .08); osc(wave === 'square' ? 'sawtooth' : wave, H + i * .035, d, f, f * (sp.school === '저주' ? .94 : 1.001), [[.02, .085 / (1 + f / 1400)], [d, .0006]], R.u(-7, 7)); });
  for (let i = 0, n = Math.round(26 * crack); i < n; i++) {                                                     // 튀는 알갱이
    const a = H + tail * .8 * R.r() ** 1.6, f = ff * R.u(1.5, 4);
    hiss(a, .03, 'bandpass', Math.min(f, 14000), Math.min(f, 14000) * .7, 4, [[.002, R.u(.1, .4)], [.03, .001]]);
  }
  return () => { bus.gain.setTargetAtTime(0, ac.currentTime, .05), live.forEach(n => { try { n.stop(ac.currentTime + .3); } catch { /* 이미 끝난 소리 */ } }); };
}
