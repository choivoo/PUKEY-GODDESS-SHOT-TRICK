// 오디오 파형 → 온셋(소리가 터지는 지점), BPM, 첫 박 위치. 순수 함수라 Node 에서도 테스트된다.

const N = 1024;
const HOP = 256;
export const ANALYZE_RATE = 22050;

function makeFFT(n) {
  const cos = new Float32Array(n / 2);
  const sin = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sin[i] = Math.sin((2 * Math.PI * i) / n);
  }
  const bits = Math.log2(n);
  const rev = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
    rev[i] = r;
  }
  return (re, im) => {
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = 0, k = 0; j < half; j++, k += step) {
          const a = i + j;
          const b = a + half;
          const xr = re[b] * cos[k] + im[b] * sin[k];
          const xi = im[b] * cos[k] - re[b] * sin[k];
          re[b] = re[a] - xr; im[b] = im[a] - xi;
          re[a] += xr; im[a] += xi;
        }
      }
    }
  };
}

function detrend(env, half) {
  // 주변 평균을 빼서 볼륨 차이가 아니라 "튀는 정도"만 남긴다
  const sum = new Float64Array(env.length + 1);
  for (let i = 0; i < env.length; i++) sum[i + 1] = sum[i] + env[i];
  const out = new Float32Array(env.length);
  let max = 1e-9;
  for (let i = 0; i < env.length; i++) {
    const a = Math.max(0, i - half);
    const b = Math.min(env.length, i + half + 1);
    out[i] = Math.max(0, env[i] - (sum[b] - sum[a]) / (b - a));
    if (out[i] > max) max = out[i];
  }
  // 상위 2% 값을 1 로 맞춘다(한 번의 큰 소리에 휘둘리지 않게)
  const sorted = Float32Array.from(out).sort();
  const ref = Math.max(sorted[Math.floor(sorted.length * 0.98)] || max, max * 0.15);
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1.5, out[i] / ref);
  return out;
}

export function onsetEnvelope(samples, rate = ANALYZE_RATE) {
  const frames = Math.max(1, Math.floor((samples.length - N) / HOP) + 1);
  const fft = makeFFT(N);
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const re = new Float32Array(N);
  const im = new Float32Array(N);
  let prev = new Float32Array(N / 2);
  let cur = new Float32Array(N / 2);
  const flux = new Float32Array(frames);
  const low = new Float32Array(frames);
  const cent = new Float32Array(frames);
  const loud = new Float32Array(frames);
  const lowBin = Math.round((160 * N) / rate);
  for (let f = 0; f < frames; f++) {
    const s = f * HOP;
    let rms = 0;
    for (let i = 0; i < N; i++) {
      const v = samples[s + i] || 0;
      rms += v * v;
      re[i] = v * win[i];
      im[i] = 0;
    }
    fft(re, im);
    let total = 0, lo = 0, wsum = 0;
    for (let b = 1; b < N / 2; b++) {
      const m = Math.log1p(4 * Math.hypot(re[b], im[b]));
      cur[b] = m;
      const d = m - prev[b];
      if (f > 0 && d > 0) {
        total += d;
        wsum += d * Math.log2(b);
        if (b <= lowBin) lo += d;
      }
    }
    flux[f] = total;
    low[f] = lo;
    cent[f] = total > 0 ? wsum / total : 0;
    loud[f] = Math.sqrt(rms / N);
    [prev, cur] = [cur, prev];
  }
  const fps = rate / HOP;
  const half = Math.round(fps * 0.2);
  return {
    fps,
    // 새 소리가 분석 창 가운데에 올 때 변화량이 가장 크다
    t0: (N / 2 + HOP / 2) / rate,
    env: detrend(flux, half),
    low: detrend(low, half),
    cent,
    loud,
  };
}

export function estimateTempo(o, hint) {
  const { env, fps, t0 } = o;
  const n = env.length;
  // 그 빠르기로 규칙적으로 울리는 정도. 1.5박 간격 같은 가짜 후보를 걸러내고 소수점까지 다듬는 데 쓴다
  const mag = (f) => {
    let r = 0, im = 0;
    const w = (2 * Math.PI * f) / fps;
    const c = Math.cos(w), s = Math.sin(w);
    let cr = 1, ci = 0;
    for (let i = 0; i < n; i++) {
      r += env[i] * cr; im += env[i] * ci;
      const t = cr * c - ci * s;
      ci = cr * s + ci * c; cr = t;
    }
    return Math.hypot(r, im);
  };
  const score = (bpm) => mag(bpm / 60) + mag(bpm / 30) + mag(bpm / 15);
  let rough = hint?.bpm;
  if (!rough) {
    const maxLag = Math.min(n - 1, Math.ceil((fps * 60 * 4) / 60));
    const ac = new Float32Array(maxLag + 2);
    for (let lag = 1; lag <= maxLag; lag++) {
      let s = 0;
      for (let i = lag; i < n; i++) s += env[i] * env[i - lag];
      ac[lag] = s / (n - lag);
    }
    const at = (x) => {
      const i = Math.floor(x);
      return i + 1 > maxLag ? 0 : ac[i] + (ac[i + 1] - ac[i]) * (x - i);
    };
    let best = -1;
    for (let bpm = 60; bpm <= 210; bpm += 0.5) {
      const lag = (fps * 60) / bpm;
      const prior = Math.exp(-0.5 * (Math.log2(bpm / 130) / 0.6) ** 2);
      const s = (at(lag) + 0.6 * at(lag * 2) + 0.4 * at(lag * 4) + 0.3 * at(lag / 2)) * prior * Math.sqrt(score(bpm));
      if (s > best) { best = s; rough = bpm; }
    }
  }
  let bpm = rough;
  if (!hint?.bpm && rough > 150) {
    // 킥이 한 박 걸러 울리면 실제로는 절반 빠르기인 곡이다
    const lag = (fps * 60) / rough;
    const sums = Array(16).fill(0);
    for (let i = 0; i < n; i++) sums[Math.floor(((i / (lag * 2)) % 1) * 16)] += o.low[i];
    let top = 0;
    const near = (k) => sums[(k + 15) % 16] + sums[k % 16] + sums[(k + 1) % 16];
    for (let k = 1; k < 16; k++) if (near(k) > near(top)) top = k;
    if (near(top + 8) < near(top) * 0.4) bpm = rough / 2;
  }
  if (!hint?.bpm) {
    let best = -1;
    for (const [range, step] of [[3, 0.2], [0.25, 0.02]]) {
      const c = bpm;
      best = -1;
      for (let b = c - range; b <= c + range; b += step) {
        const s = score(b);
        if (s > best) { best = s; bpm = b; }
      }
    }
    const whole = Math.round(bpm);
    if (Math.abs(whole - bpm) < 0.25 && score(whole) > best * 0.96) bpm = whole;
  }
  const period = 60 / bpm;
  let offset = 0;
  if (hint?.offset != null) offset = hint.offset;
  else {
    let best = -1;
    const steps = 96;
    for (let k = 0; k < steps; k++) {
      const ph = (k / steps) * period;
      let s = 0;
      for (let t = ph; ; t += period) {
        const i = Math.round((t - t0) * fps);
        if (i >= n) break;
        if (i < 0) continue;
        s += env[i] + 1.2 * o.low[i];
      }
      if (s > best) { best = s; offset = ph; }
    }
  }
  return { bpm: Math.round(bpm * 100) / 100, offset, period };
}

/** 16분음표 격자마다 소리의 세기를 재서 채보 재료(슬롯)로 만든다 */
export function analyze(samples, rate = ANALYZE_RATE, hint) {
  const o = onsetEnvelope(samples, rate);
  const { bpm, offset, period } = estimateTempo(o, hint);
  const duration = samples.length / rate;
  const q = period / 4;
  const reach = Math.min(q * 0.5, 0.05);
  const first = Math.ceil(-offset / q);
  const slots = [];
  let cents = [];
  for (let k = first; ; k++) {
    const t = offset + k * q;
    if (t > duration - 0.15) break;
    if (t < 0) continue;
    const a = Math.max(1, Math.ceil((t - reach - o.t0) * o.fps));
    const b = Math.min(o.env.length - 2, Math.floor((t + reach - o.t0) * o.fps));
    let top = 0, at = -1;
    for (let i = a; i <= b; i++) {
      if (o.env[i] > top) { top = o.env[i]; at = i; }
    }
    if (at < 0) continue;
    const peak = o.t0 + at / o.fps;
    slots.push({
      k,
      // 격자와 실제 소리 사이. 박이 조금 흔들리는 연주도 따라간다
      t: top > 0.25 ? t * 0.5 + peak * 0.5 : t,
      str: top,
      low: o.low[at],
      cent: o.cent[at],
      loud: o.loud[Math.min(o.loud.length - 1, at + 2)],
    });
    cents.push(o.cent[at]);
  }
  cents = cents.sort((x, y) => x - y);
  const lo = cents[Math.floor(cents.length * 0.1)] || 0;
  const hi = cents[Math.floor(cents.length * 0.9)] || 1;
  for (const s of slots) s.pitch = Math.min(1, Math.max(0, (s.cent - lo) / (hi - lo || 1)));
  return { bpm, offset, duration, slots };
}
