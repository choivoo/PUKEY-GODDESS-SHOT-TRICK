// 드문드문 갱신되는 재생 위치를 프레임마다 매끄럽게 이어준다.
export class SmoothClock {
  constructor({ gain = 0.1, snap = 0.08 } = {}) {
    this.gain = gain;
    this.snap = snap;
    this.reset();
  }
  reset() { this.est = null; this.raw = null; this.at = 0; this.seen = 0; }
  /** raw: 플레이어가 알려준 위치(초), wall: 지금 시각(초) */
  tick(raw, wall, running = true) {
    if (this.est === null) { this.est = raw; this.raw = raw; this.at = wall; return raw; }
    if (running) this.est += wall - this.at;
    this.at = wall;
    if (raw !== this.raw) {
      const err = raw - this.est;
      // 막 재생됐거나 크게 튀었을 때는 빨리 따라붙고, 그 뒤로는 천천히 맞춘다
      if (Math.abs(err) > this.snap) this.seen = 0;
      this.est += err * Math.max(this.gain, 1 / ++this.seen);
      this.raw = raw;
    }
    return this.est;
  }
}
