// 마이크 PCM 을 샘플 단위 시각과 함께 메인 스레드로 보낸다.
class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0; this.t = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]; if (!ch) return true;
    if (this.n === 0) this.t = currentFrame / sampleRate;
    this.buf.set(ch, this.n); this.n += ch.length;
    if (this.n >= 2048) { this.port.postMessage({ t: this.t, pcm: this.buf }, [this.buf.buffer]); this.buf = new Float32Array(2048); this.n = 0; }
    return true;
  }
}
registerProcessor('kdub-tap', Tap);
