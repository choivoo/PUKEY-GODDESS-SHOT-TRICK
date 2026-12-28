// 판정과 점수. 화면이나 소리를 전혀 모른다.

export const WINDOWS = { perfect: 0.05, great: 0.095, good: 0.14 };
const WORTH = { perfect: 1, great: 0.7, good: 0.4, miss: 0 };

export function rankOf(score) {
  return score >= 950000 ? 'S' : score >= 850000 ? 'A' : score >= 700000 ? 'B' : score >= 500000 ? 'C' : 'D';
}

export class Judge {
  constructor(notes, { scale = 1, onJudge = () => {} } = {}) {
    this.notes = notes.map((n) => ({ ...n, hit: null, tail: null }));
    this.scale = scale;
    this.onJudge = onJudge;
    this.total = notes.reduce((a, n) => a + (n.k === 'hold' ? 2 : 1), 0);
    this.count = { perfect: 0, great: 0, good: 0, miss: 0 };
    this.combo = 0;
    this.maxCombo = 0;
    this.life = 1000;
    this.failed = false;
    this.points = 0;
    this.errors = [];
    this.held = new Map(); // 손가락(또는 키) → 누르고 있는 노트
    this.armed = new Map(); // 손가락 → 튕기기를 기다리는 플릭
    this.head = 0;
  }

  get score() {
    if (!this.total) return 0;
    return Math.round(900000 * (this.points / this.total) + 100000 * (this.maxCombo / this.total));
  }

  get done() {
    return this.count.perfect + this.count.great + this.count.good + this.count.miss >= this.total;
  }

  grade(err) {
    const e = Math.abs(err) / this.scale;
    return e <= WINDOWS.perfect ? 'perfect' : e <= WINDOWS.great ? 'great' : 'good';
  }

  apply(note, grade, err, part) {
    this.count[grade]++;
    this.points += WORTH[grade];
    if (grade === 'miss') {
      this.combo = 0;
      this.life = Math.max(0, this.life - 60);
      if (!this.life) this.failed = true;
    } else {
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      if (grade !== 'good') this.life = Math.min(1000, this.life + (grade === 'perfect' ? 4 : 2));
    }
    this.onJudge(note, grade, err, part);
  }

  /** near: 손가락이 살짝 빗나가도 옆 레인까지 봐준다 */
  press(id, lane, t, { near = false, flick = false } = {}) {
    const reach = WINDOWS.good * this.scale;
    let best = null;
    for (let i = this.head; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.t - t > reach) break;
      if (n.hit || n.arm || t - n.t > reach) continue;
      const off = Math.abs(n.l - lane);
      if (off > (near ? 1 : 0)) continue;
      if (!best || n.t < best.t - 0.02 || (Math.abs(n.t - best.t) <= 0.02 && off < Math.abs(best.l - lane))) best = n;
    }
    if (!best) return null;
    const err = t - best.t;
    if (best.k === 'flick' && !flick) {
      best.arm = true;
      this.armed.set(id, { note: best, err });
      return best;
    }
    best.hit = this.grade(err);
    this.errors.push(err);
    this.apply(best, best.hit, err, 'head');
    if (best.k === 'hold') this.held.set(id, best);
    return best;
  }

  flick(id) {
    const a = this.armed.get(id);
    if (!a) return;
    this.armed.delete(id);
    a.note.hit = this.grade(a.err);
    this.errors.push(a.err);
    this.apply(a.note, a.note.hit, a.err, 'head');
  }

  release(id, t) {
    const a = this.armed.get(id);
    if (a) {
      // 튕기지 않고 떼면 GOOD 으로만 쳐준다
      this.armed.delete(id);
      a.note.hit = 'good';
      this.apply(a.note, 'good', a.err, 'head');
    }
    const n = this.held.get(id);
    if (!n) return;
    this.held.delete(id);
    if (n.tail) return;
    n.tail = t >= n.t + n.d - WINDOWS.good * this.scale ? 'perfect' : 'miss';
    this.apply(n, n.tail, 0, 'tail');
  }

  update(t) {
    const reach = WINDOWS.good * this.scale;
    for (const [id, n] of this.held) {
      if (t >= n.t + n.d) {
        this.held.delete(id);
        n.tail = 'perfect';
        this.apply(n, 'perfect', 0, 'tail');
      }
    }
    for (const [id, a] of this.armed) {
      if (t > a.note.t + reach + 0.12) {
        this.armed.delete(id);
        a.note.hit = 'good';
        this.apply(a.note, 'good', a.err, 'head');
      }
    }
    for (let i = this.head; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (t - n.t <= reach) break;
      if (!n.hit && !n.arm) {
        n.hit = 'miss';
        this.apply(n, 'miss', 0, 'head');
        if (n.k === 'hold') {
          n.tail = 'miss';
          this.apply(n, 'miss', 0, 'tail');
        }
      }
    }
    while (this.head < this.notes.length) {
      const n = this.notes[this.head];
      if (!n.hit || (n.k === 'hold' && !n.tail)) break;
      this.head++;
    }
  }

  result() {
    const sorted = [...this.errors].sort((a, b) => a - b);
    return {
      score: this.score,
      rank: this.failed && rankOf(this.score) < 'C' ? 'C' : rankOf(this.score),
      count: { ...this.count },
      maxCombo: this.maxCombo,
      total: this.total,
      fullCombo: this.count.miss === 0 && this.total > 0,
      failed: this.failed,
      drift: sorted.length >= 10 ? sorted[Math.floor(sorted.length / 2)] : 0,
    };
  }
}
