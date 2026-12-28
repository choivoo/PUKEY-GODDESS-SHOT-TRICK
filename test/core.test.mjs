import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, ANALYZE_RATE as SR } from '../src/analyze.js';
import { buildChart, gridSlots, tapTempo, DIFFS, STYLES, rng } from '../src/chart.js';
import { Judge } from '../src/judge.js';

// 킥(박) + 하이햇(반박) + 잔잔한 화음으로 만든 시험용 곡
function track(bpm, offset, secs) {
  const x = new Float32Array(SR * secs);
  const r = rng(7);
  for (let i = 0; i < x.length; i++) x[i] = 0.05 * Math.sin((i / SR) * 2 * Math.PI * 330) + 0.01 * (r() - 0.5);
  const p = 60 / bpm;
  for (let k = 0; offset + (k * p) / 2 < secs; k++) {
    const s = Math.round((offset + (k * p) / 2) * SR);
    const beat = k % 2 === 0;
    for (let i = 0; i < SR * (beat ? 0.12 : 0.03) && s + i < x.length; i++) {
      const e = Math.exp(-i / (SR * (beat ? 0.04 : 0.008)));
      x[s + i] += beat ? 0.8 * e * Math.sin((2 * Math.PI * 70 * i) / SR) + 0.3 * e * (r() - 0.5) : 0.3 * e * (r() - 0.5);
    }
  }
  return x;
}

for (const [bpm, off] of [[90, 0.31], [128, 0.1], [150, 0.22], [174, 0.05], [123.4, 0.2]]) {
  test(`BPM ${bpm} 을 찾아낸다`, () => {
    const a = analyze(track(bpm, off, 30));
    assert.ok(Math.abs(a.bpm - bpm) < 0.1, `bpm ${a.bpm}`);
    const p = 60 / bpm;
    let d = (((a.offset - off) % p) + p) % p;
    d = Math.min(d, p - d);
    assert.ok(d < 0.015, `위상 오차 ${d}`);
    const near = a.slots.filter((s) => s.k % 4 === 0 && s.str > 0.3);
    const errs = near.map((s) => { const e = (((s.t - off) % p) + p) % p; return Math.min(e, p - e); });
    assert.ok(errs.reduce((x, y) => x + y, 0) / errs.length < 0.012);
  });
}

test('무음에서는 노트를 만들지 않는다', () => {
  const a = analyze(new Float32Array(SR * 10));
  assert.equal(buildChart({ ...a, diff: 'master', style: 'stage', seed: 1 }).length, 0);
});

test('모든 난이도의 채보는 두 손으로 칠 수 있다', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const base = { bpm: 160, offset: 0.2, duration: 200, seed };
    const slots = gridSlots(base);
    let prev = 0;
    for (const diff of Object.keys(DIFFS)) {
      for (const style of Object.keys(STYLES)) {
        const notes = buildChart({ slots, ...base, diff, style });
        const { lanes } = STYLES[style];
        const free = Array(lanes).fill(-1);
        for (const n of notes) {
          assert.ok(n.l >= 0 && n.l < lanes && Number.isInteger(n.l));
          assert.ok(n.t > free[n.l], '롱노트 위에 노트가 겹쳤다');
          if (n.k === 'hold') { assert.ok(n.l2 >= 0 && n.l2 < lanes); free[n.l] = free[n.l2] = n.t + n.d; } else free[n.l] = n.t;
          const down = notes.filter((m) => m === n || Math.abs(m.t - n.t) < 0.001 || (m.k === 'hold' && m.t < n.t && m.t + m.d > n.t));
          assert.ok(down.length <= 2, `동시에 ${down.length}개`);
        }
        if (style === 'tiles') assert.ok(notes.every((n) => n.k !== 'flick' && (n.l2 ?? n.l) === n.l));
        if (style === 'stage') { assert.ok(notes.length > prev, `${diff} ${notes.length}`); prev = notes.length; }
      }
    }
  }
});

test('같은 시드는 같은 채보', () => {
  const b = { bpm: 140, offset: 0, duration: 60, seed: 9 };
  const mk = () => JSON.stringify(buildChart({ slots: gridSlots(b), ...b, diff: 'hard', style: 'stage' }));
  assert.equal(mk(), mk());
});

test('탭으로 박자 맞추기', () => {
  const r = rng(3);
  const taps = Array.from({ length: 16 }, (_, i) => 10.2 + (i * 60) / 132 + (r() - 0.5) * 0.04);
  const got = tapTempo(taps);
  assert.equal(got.bpm, 132);
  const p = 60 / 132;
  const want = 10.2 % p;
  assert.ok(Math.abs(got.offset - want) < 0.015);
  assert.equal(tapTempo([1, 2]), null);
});

test('완벽하게 치면 100만 점', () => {
  const j = new Judge([{ t: 1, l: 0, k: 'tap' }, { t: 2, l: 1, k: 'hold', d: 1, l2: 1 }, { t: 4, l: 2, k: 'flick' }]);
  j.press('a', 0, 1.01); j.release('a', 1.05);
  j.press('b', 1, 2); j.update(3.0);
  j.press('c', 2, 4); j.flick('c');
  assert.equal(j.score, 1000000);
  assert.ok(j.done && j.result().fullCombo);
});

test('놓침, 일찍 뗌, 안 튕긴 플릭', () => {
  const j = new Judge([{ t: 1, l: 0, k: 'tap' }, { t: 2, l: 1, k: 'hold', d: 1, l2: 1 }, { t: 4, l: 2, k: 'flick' }, { t: 5, l: 0, k: 'hold', d: 1, l2: 0 }]);
  j.update(1.2); assert.equal(j.count.miss, 1);
  assert.equal(j.press('x', 3, 2), null, '다른 레인은 무시');
  j.press('b', 1, 2.08); assert.equal(j.count.great, 1);
  j.release('b', 2.3); assert.equal(j.count.miss, 2); assert.equal(j.combo, 0);
  j.press('c', 1, 4, { near: true }); j.release('c', 4.02); assert.equal(j.count.good, 1);
  j.update(9); assert.equal(j.count.miss, 4);
  assert.ok(j.done);
});

test('0.25초씩 끊겨 오는 재생 위치도 매끄럽게 잇는다', async () => {
  const { SmoothClock } = await import('../src/clock.js');
  const c = new SmoothClock({ gain: 0.15, snap: 0.25 });
  let last = -1;
  for (let w = 0; w < 20; w += 1 / 60) {
    const truth = Math.max(0, w - 0.4); // 재생이 조금 늦게 시작된다
    const got = c.tick(Math.floor(truth * 4) / 4, w, truth > 0);
    if (w > 1.5) { assert.ok(Math.abs(got - truth) < 0.02, `${w}: ${got - truth}`); assert.ok(got >= last); }
    last = got;
  }
});
