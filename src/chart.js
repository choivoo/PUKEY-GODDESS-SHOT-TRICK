// 슬롯(박자 격자 + 세기) → 노트. 친구와 같은 채보가 나오도록 난수는 전부 시드로 만든다.

export const DIFFS = {
  easy: { name: 'EASY', level: 5, div: 4, nps: 1.3, chord: 0, hold: 0.25, flick: 0 },
  normal: { name: 'NORMAL', level: 11, div: 2, nps: 2.3, chord: 0.06, hold: 0.25, flick: 0.08 },
  hard: { name: 'HARD', level: 18, div: 1, nps: 3.6, chord: 0.12, hold: 0.22, flick: 0.12 },
  expert: { name: 'EXPERT', level: 26, div: 1, nps: 5.4, chord: 0.18, hold: 0.2, flick: 0.14 },
  master: { name: 'MASTER', level: 32, div: 1, nps: 7.4, chord: 0.26, hold: 0.18, flick: 0.16 },
};

export const STYLES = {
  stage: { name: '라이브', lanes: 6, desc: '6레인 · 롱노트 · 플릭' },
  tiles: { name: '타일', lanes: 4, desc: '4레인 · 검은 타일' },
};

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mod = (a, b) => ((a % b) + b) % b;

/** 유튜브처럼 소리를 직접 읽을 수 없는 곡: BPM 과 첫 박으로 마디 흐름을 만든다 */
export function gridSlots({ bpm, offset, duration, seed }) {
  const r = rng(seed);
  const q = 15 / bpm;
  const motifs = Array.from({ length: 4 }, () =>
    Array.from({ length: 16 }, (_, i) => {
      const base = i % 4 === 0 ? 0.9 : i % 2 === 0 ? 0.62 : 0.3;
      return base * (0.45 + 0.75 * r());
    }));
  const slots = [];
  const start = Math.max(0, Math.ceil((1.5 - offset) / q));
  for (let k = start; ; k++) {
    const t = offset + k * q;
    if (t > duration - 2) break;
    const bar = Math.floor(k / 16);
    const part = Math.floor(bar / 8);
    const wave = [0.55, 0.8, 1.15, 0.75, 1.0, 1.25][part % 6];
    const motif = motifs[(part + (bar % 4 === 3 ? 1 : 0)) % 4];
    slots.push({
      k, t,
      str: motif[mod(k, 16)] * (bar % 8 === 7 ? 1.15 : 1),
      low: mod(k, 4) === 0 ? 1 : 0.2,
      pitch: (Math.sin(k * 0.39 + part) + 1) / 2,
      loud: wave,
    });
  }
  return slots;
}

export function buildChart({ slots, bpm, diff, style, seed }) {
  const D = DIFFS[diff];
  const lanes = STYLES[style].lanes;
  const half = lanes / 2;
  const r = rng(seed ^ hash(diff + style));
  const beat = 60 / bpm;
  const barLen = 16;

  // 1. 두 마디 단위로, 곡이 뜨거울수록 노트를 더 많이 고른다
  const usable = slots.filter((s) => mod(s.k, D.div) === 0 && s.str > 0.06);
  if (!usable.length) return [];
  const louds = usable.map((s) => s.loud).sort((a, b) => a - b);
  const ref = louds[Math.floor(louds.length * 0.6)] || 1;
  const groups = new Map();
  for (const s of usable) {
    const g = Math.floor(s.k / (barLen * 2));
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(s);
  }
  const picked = [];
  for (const g of groups.values()) {
    const loud = g.reduce((a, s) => a + s.loud, 0) / g.length;
    const heat = Math.min(1.35, Math.max(0.4, loud / ref));
    const span = Math.min(beat * 8, g[g.length - 1].t - g[0].t + beat);
    const want = Math.max(1, Math.round(D.nps * heat * span));
    g.sort((a, b) => weight(b) - weight(a));
    picked.push(...g.slice(0, want));
  }
  picked.sort((a, b) => a.t - b.t);

  // 2. 손을 번갈아 배치한다. 두 엄지로 칠 수 없는 배치는 만들지 않는다
  const notes = [];
  const strong = picked.map((s) => s.str).sort((a, b) => b - a)[Math.floor(picked.length * D.chord * 1.6)] ?? 9;
  const busy = [0, 0]; // 각 손이 롱노트에서 풀리는 시각
  const last = [{ t: -9, l: 0 }, { t: -9, l: 0 }];
  let hand = r() < 0.5 ? 0 : 1;
  let prevT = -9;
  const spot = (h, pitch, t) => {
    let l = Math.min(half - 1, Math.floor(pitch * half * 0.7 + r() * half * 0.5));
    // 같은 자리를 너무 빨리 연타하지 않게 옆 칸으로 옮긴다
    if (last[h].l === l && t - last[h].t < Math.max(0.3, beat * 0.75)) l = (l + 1 + Math.floor(r() * (half - 1))) % half;
    last[h] = { t, l };
    return h === 0 ? l : half + l;
  };
  for (let i = 0; i < picked.length; i++) {
    const s = picked[i];
    const next = picked[i + 1];
    const gap = next ? next.t - s.t : beat * 2;
    const free = [s.t >= busy[0], s.t >= busy[1]];
    if (!free[0] && !free[1]) continue;
    if (s.t - prevT < 0.07) continue;
    if (free[0] && free[1]) hand = s.t - prevT < 0.45 ? 1 - hand : s.pitch > 0.5 ? 1 : 0;
    else {
      hand = free[0] ? 0 : 1;
      if (s.t - last[hand].t < 0.19) continue; // 한 손으로 치기엔 너무 빠르다
    }
    prevT = s.t;
    const both = free[0] && free[1];
    const onBeat = mod(s.k, 4) === 0;
    if (both && onBeat && D.chord && s.str >= strong && gap > beat * 0.4) {
      notes.push({ t: s.t, l: spot(0, s.pitch, s.t), k: 'tap' }, { t: s.t, l: spot(1, s.pitch, s.t), k: 'tap' });
      continue;
    }
    const l = spot(hand, s.pitch, s.t);
    const n = { t: s.t, l, k: 'tap' };
    if (both && r() < D.hold && (gap >= beat * 0.9 || (mod(s.k, 8) === 0 && D.nps > 2))) {
      const beats = gap >= beat * 1.8 ? 1.5 : r() < 0.4 ? 2 : 1;
      n.k = 'hold';
      n.d = beats * beat;
      n.l2 = l;
      if (style === 'stage' && r() < 0.45) {
        const base = hand === 0 ? 0 : half;
        n.l2 = base + Math.floor(r() * half);
      }
      busy[hand] = s.t + n.d + 0.12;
      last[hand] = { t: s.t + n.d, l: n.l2 - (hand === 0 ? 0 : half) };
    } else if (style === 'stage' && r() < D.flick * (gap > beat * 0.7 ? 3 : 0.6)) {
      n.k = 'flick';
    }
    notes.push(n);
  }
  // 곡이 끝난 뒤로 롱노트가 튀어나가지 않게
  const end = slots[slots.length - 1].t;
  for (const n of notes) {
    if (n.k === 'hold' && n.t + n.d > end) {
      n.d = end - n.t;
      if (n.d < 0.25) { n.k = 'tap'; delete n.d; delete n.l2; }
    }
    n.t = Math.round(n.t * 1000) / 1000;
    if (n.d) n.d = Math.round(n.d * 1000) / 1000;
  }
  return notes.sort((a, b) => a.t - b.t || a.l - b.l);
}

function weight(s) {
  const m = mod(s.k, 4) === 0 ? 1 : mod(s.k, 2) === 0 ? 0.82 : 0.62;
  return s.str * m;
}

/** 화면에서 치는 손가락 수를 세어 난이도 숫자를 정한다 */
export function levelOf(notes) {
  if (notes.length < 2) return 1;
  let peak = 0;
  for (let i = 0, j = 0; i < notes.length; i++) {
    while (notes[i].t - notes[j].t > 4) j++;
    peak = Math.max(peak, (i - j + 1) / 4);
  }
  const avg = notes.length / Math.max(5, notes[notes.length - 1].t - notes[0].t);
  return Math.max(1, Math.min(37, Math.round((avg * 0.6 + peak * 0.4) * 4)));
}

/** 탭한 시각들 → BPM 과 첫 박 */
export function tapTempo(taps, knownBpm) {
  let seg = [];
  for (const t of taps) {
    if (seg.length && (t - seg[seg.length - 1] > 3 || t <= seg[seg.length - 1])) seg = [];
    seg.push(t);
  }
  if (seg.length < 4) return null;
  const gaps = seg.slice(1).map((t, i) => t - seg[i]).sort((a, b) => a - b);
  let p = gaps[Math.floor(gaps.length / 2)];
  if (p < 0.12) return null;
  let a = seg[0];
  for (let pass = 0; pass < 2; pass++) {
    const k = seg.map((t) => Math.round((t - a) / p));
    const mk = k.reduce((x, y) => x + y, 0) / k.length;
    const mt = seg.reduce((x, y) => x + y, 0) / seg.length;
    let num = 0, den = 0;
    seg.forEach((t, i) => { num += (k[i] - mk) * (t - mt); den += (k[i] - mk) ** 2; });
    if (!den) return null;
    p = num / den;
    a = mt - p * mk;
  }
  let bpm = 60 / p;
  while (bpm < 75) bpm *= 2;
  while (bpm > 200) bpm /= 2;
  if (knownBpm) bpm = knownBpm;
  else if (Math.abs(Math.round(bpm) - bpm) < 0.8) bpm = Math.round(bpm);
  const beat = 60 / bpm;
  // 탭들의 위상을 원형 평균으로 구한다
  let c = 0, s = 0;
  for (const t of seg) { const w = (2 * Math.PI * t) / beat; c += Math.cos(w); s += Math.sin(w); }
  const offset = mod((Math.atan2(s, c) / (2 * Math.PI)) * beat, beat);
  return { bpm: Math.round(bpm * 100) / 100, offset, count: seg.length, tight: Math.hypot(c, s) / seg.length };
}
