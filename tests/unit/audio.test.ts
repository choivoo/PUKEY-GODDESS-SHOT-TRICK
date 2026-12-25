import { describe, expect, it } from 'vitest';
import { analyse, encodeWav, sliceChunks } from '../../src/lib/audio';
describe('녹음 자르기', () => {
  const rate = 1000, all = Float32Array.from({ length: 1000 }, (_, i) => i / 1000), chunks = Array.from({ length: 10 }, (_, k) => ({ t: 5 + k / 10, pcm: all.slice(k * 100, k * 100 + 100) }));
  it('시각에 맞춰 여러 조각을 이어 붙인다', () => { const r = sliceChunks(chunks, rate, 5.25, 5.55); expect(r.length).toBe(300); expect(r[0]).toBeCloseTo(.25); expect(r[299]).toBeCloseTo(.549); });
  it('녹음 앞뒤의 빠진 구간은 무음', () => { const r = sliceChunks(chunks, rate, 4.9, 6.1); expect(r[50]).toBe(0); expect(r[600]).toBeCloseTo(.5); expect(r[1150]).toBe(0); });
});
describe('자동 음량', () => {
  const tone = (a: number) => Float32Array.from({ length: 32000 }, (_, i) => a * Math.sin(i / 8));
  it('작은 목소리는 키우고 큰 목소리는 줄인다', () => { expect(analyse(tone(.05), 32000).gain).toBeGreaterThan(3); expect(analyse(tone(.9), 32000).gain).toBeLessThan(.6); });
  it('무음은 증폭하지 않는다', () => expect(analyse(new Float32Array(32000), 32000).gain).toBe(1));
});
it('WAV 헤더와 클리핑', async () => { const b = new DataView(await encodeWav(Float32Array.of(0, 2, -2), 32000).arrayBuffer()); expect(b.byteLength).toBe(50); expect(b.getUint32(24, true)).toBe(32000); expect(b.getInt16(46, true)).toBe(32767); expect(b.getInt16(48, true)).toBe(-32768); });
