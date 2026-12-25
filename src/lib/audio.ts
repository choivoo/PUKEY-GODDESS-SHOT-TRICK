import type { AudioMode, Effect } from './types';
let shared: AudioContext | null = null;
/** 앱 전체가 하나의 AudioContext 를 쓴다 (iOS 는 개수 제한이 있다). 사용자 터치 안에서 unlock 할 것. */
export function audioCtx(): AudioContext { return shared ??= new (window.AudioContext ?? (window as any).webkitAudioContext)({ latencyHint: 'interactive' }); }
export async function unlockAudio() { const c = audioCtx(); if (c.state !== 'running') await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 1500))]); return c; }
export function setAudioSession(type: 'playback' | 'play-and-record') { try { const s = (navigator as any).audioSession; if (s) s.type = type; } catch { /* Safari 16.4 이상만 지원 */ } }

export type Take = { wav: Blob; duration_ms: number; lead_ms: number; offset_ms: number; gain: number; peak: number; effect: Effect };

export function encodeWav(pcm: Float32Array, rate: number): Blob {
  const b = new DataView(new ArrayBuffer(44 + pcm.length * 2)); const s = (o: number, t: string) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); b.setUint32(4, 36 + pcm.length * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) { const v = Math.max(-1, Math.min(1, pcm[i])); b.setInt16(44 + i * 2, v < 0 ? v * 32768 : v * 32767, true); }
  return new Blob([b.buffer], { type: 'audio/wav' });
}
/** 큰 소리 구간의 RMS 를 기준으로 자동 음량을 정한다. */
export function analyse(pcm: Float32Array, rate: number) {
  let peak = 0; const win = Math.max(1, Math.floor(rate * .05)), rms: number[] = [];
  for (let i = 0; i < pcm.length; i += win) { let e = 0, n = 0; for (let k = i; k < Math.min(i + win, pcm.length); k++) { const a = Math.abs(pcm[k]); if (a > peak) peak = a; e += a * a; n++; } rms.push(Math.sqrt(e / n)); }
  rms.sort((a, b) => b - a); const loud = rms.slice(0, Math.max(1, Math.floor(rms.length * .3))); const level = loud.reduce((a, b) => a + b, 0) / loud.length || 0;
  return { peak, level, gain: level < .002 ? 1 : Math.max(.5, Math.min(4, .17 / level, .97 / Math.max(peak, .01) * 1.25)) };
}
/** 시각이 붙은 PCM 조각에서 [from, to) 구간을 잘라낸다. 빠진 부분은 무음으로 채운다. */
export function sliceChunks(chunks: { t: number; pcm: Float32Array }[], rate: number, from: number, to: number): Float32Array {
  const out = new Float32Array(Math.max(1, Math.round((to - from) * rate)));
  for (const c of chunks) { const at = Math.round((c.t - from) * rate); if (at >= out.length || at + c.pcm.length <= 0) continue; const s = Math.max(0, -at), e = Math.min(c.pcm.length, out.length - at); out.set(c.pcm.subarray(s, e), at + s); }
  return out;
}
async function resample(pcm: Float32Array, from: number, to: number) {
  if (from <= to) return { pcm, rate: from };
  const o = new OfflineAudioContext(1, Math.ceil(pcm.length * to / from), to), b = o.createBuffer(1, pcm.length, from); b.getChannelData(0).set(pcm); const s = o.createBufferSource(); s.buffer = b; s.connect(o.destination); s.start(); return { pcm: (await o.startRendering()).getChannelData(0), rate: to };
}

export class Mic {
  stream: MediaStream | null = null; analyser: AnalyserNode | null = null; private src: MediaStreamAudioSourceNode | null = null; private tap: AudioWorkletNode | null = null; private sink: GainNode | null = null;
  private chunks: { t: number; pcm: Float32Array }[] = []; private capturing = false; private mr: MediaRecorder | null = null; private mrBlobs: Blob[] = []; private mrT0 = 0; onlost: (() => void) | null = null;
  get live() { return !!this.stream?.getAudioTracks().some((t) => t.readyState === 'live'); }
  async open(headphones: boolean) {
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('unsupported', 'NotSupportedError');
    this.close(); setAudioSession('play-and-record'); const ctx = await unlockAudio();
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: !headphones, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    this.stream.getAudioTracks()[0].onended = () => this.onlost?.();
    this.src = ctx.createMediaStreamSource(this.stream); this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024; this.src.connect(this.analyser);
    if (ctx.audioWorklet) { try {
      await (loaded ??= ctx.audioWorklet.addModule('/rec-worklet.js')); this.tap = new AudioWorkletNode(ctx, 'kdub-tap', { numberOfInputs: 1, numberOfOutputs: 1 }); this.sink = ctx.createGain(); this.sink.gain.value = 0;
      this.src.connect(this.tap).connect(this.sink).connect(ctx.destination); this.tap.port.onmessage = (e) => { if (this.capturing) this.chunks.push(e.data); };
    } catch (e) { console.warn('AudioWorklet 사용 불가, MediaRecorder 로 대체', e); loaded = null; this.tap = null; } }
  }
  level() { const a = this.analyser; if (!a) return 0; const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); return m; }
  latencyMs() { const c = audioCtx() as any, t = this.stream?.getAudioTracks()[0].getSettings() as any; return Math.round(Math.min(.3, (c.outputLatency || c.baseLatency || .01) + (t?.latency || .01)) * 1000); }
  start() {
    this.chunks = []; this.capturing = true; if (this.tap) return;
    // AudioWorklet 이 없는 브라우저: MediaRecorder 로 녹음 후 디코딩
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) => MediaRecorder.isTypeSupported(m)); this.mrBlobs = []; this.mr = new MediaRecorder(this.stream!, mime ? { mimeType: mime } : undefined);
    this.mr.ondataavailable = (e) => e.data.size && this.mrBlobs.push(e.data); this.mr.onstart = () => { this.mrT0 = audioCtx().currentTime; }; this.mr.start();
  }
  /** from~to: AudioContext 시각(초) */
  async stop(from: number, to: number): Promise<{ pcm: Float32Array; rate: number }> {
    const ctx = audioCtx();
    if (this.mr) { const mr = this.mr; this.mr = null; await new Promise((r) => { mr.onstop = r; mr.stop(); }); const buf = await ctx.decodeAudioData(await new Blob(this.mrBlobs, { type: mr.mimeType }).arrayBuffer()); this.chunks = [{ t: this.mrT0, pcm: buf.getChannelData(0) }]; }
    else await new Promise((r) => setTimeout(r, 90)); // 마지막 버퍼 도착 대기
    this.capturing = false; const pcm = sliceChunks(this.chunks, ctx.sampleRate, from, to); this.chunks = []; return resample(pcm, ctx.sampleRate, 32000);
  }
  cancel() { this.capturing = false; this.chunks = []; if (this.mr?.state === 'recording') this.mr.stop(); this.mr = null; }
  close() { this.cancel(); for (const n of [this.tap, this.sink, this.src, this.analyser]) n?.disconnect(); this.stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); this.stream = null; this.tap = null; this.analyser = null; setAudioSession('playback'); }
}
let loaded: Promise<void> | null = null;
export function micErrorText(e: unknown) {
  const n = (e as any)?.name; if (n === 'NotAllowedError' || n === 'SecurityError') return '마이크 권한이 꺼져 있어요. 주소창의 자물쇠(iPhone은 "가가" 또는 설정 > Safari > 마이크)에서 허용한 뒤 다시 눌러 주세요.';
  if (n === 'NotFoundError') return '연결된 마이크를 찾지 못했어요. 이어폰이나 마이크를 연결해 주세요.'; if (n === 'NotReadableError') return '다른 앱이 마이크를 쓰고 있어요. 통화나 녹음 앱을 닫고 다시 시도해 주세요.';
  if (n === 'NotSupportedError') return '이 브라우저는 녹음을 지원하지 않아요. Chrome이나 Safari 최신 버전에서 열어 주세요. (카카오톡 등 앱 안의 브라우저는 "다른 브라우저로 열기"를 선택)'; return '마이크를 시작하지 못했어요. 다시 시도해 주세요.';
}

export type Voice = { start_ms: number; lead_ms: number; offset_ms: number; gain: number; effect: Effect; buffer: AudioBuffer };
const sources = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();
function effectNode(ctx: AudioContext, e: Effect, out: AudioNode): AudioNode {
  const inp = ctx.createGain(); if (e === 'none') { inp.connect(out); return inp; }
  if (e === 'radio') { const h = ctx.createBiquadFilter(), l = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 420; l.type = 'lowpass'; l.frequency.value = 2900; inp.gain.value = 1.35; inp.connect(h).connect(l).connect(out); return inp; }
  inp.connect(out); for (const [d, g] of e === 'echo' ? [[.18, .42], [.36, .2]] : [[.055, .4], [.095, .33], [.14, .27], [.23, .2]]) { const n = ctx.createDelay(1), k = ctx.createGain(); n.delayTime.value = d; k.gain.value = g; inp.connect(n).connect(k).connect(out); } return inp;
}
/** 영상 요소의 재생 시계에 맞춰 녹음 음성을 샘플 단위로 예약 재생한다. 서버 합성과 같은 규칙(음소거·덕킹·효과)을 쓴다. */
export class Mixer {
  private ctx = audioCtx(); private bed = this.ctx.createGain(); private bus = this.ctx.createGain(); private live: AudioBufferSourceNode[] = []; private timer = 0; private anchor = 0; out = this.ctx.createDynamicsCompressor(); voices: Voice[] = []; bgm: AudioBuffer | null = null; bedLevel = .8;
  constructor(private video: HTMLVideoElement, public mode: AudioMode, private mute: { start_ms: number; end_ms: number }[]) {
    let s = sources.get(video); if (!s) { s = this.ctx.createMediaElementSource(video); sources.set(video, s); } s.disconnect(); s.connect(this.bed); this.out.threshold.value = -3; this.out.ratio.value = 12; this.out.attack.value = .003;
    this.bed.connect(this.out); this.bus.connect(this.out); this.out.connect(this.ctx.destination);
    video.addEventListener('playing', this.sync); for (const e of ['pause', 'waiting', 'seeking', 'ended', 'emptied']) video.addEventListener(e, this.halt);
  }
  sync = () => {
    this.halt(); const v = this.video.currentTime, t = this.ctx.currentTime + .02, rate = this.video.playbackRate; if (this.video.paused || rate !== 1) return; this.anchor = t - v;
    const g = this.bed.gain; g.cancelScheduledValues(0); const base = this.mode === 'mute_all' ? 0 : this.bedLevel; const mix: [number, number, number][] = this.mode === 'mute_dialogue' ? this.mute.map((s) => [s.start_ms / 1000 - .05, s.end_ms / 1000 + .05, 0]) : this.voices.map((x) => { const a = (x.start_ms - x.lead_ms + x.offset_ms) / 1000 + .15; return [a, a + x.buffer.duration - .2, base * .45]; });
    g.setValueAtTime(mix.some(([a, b]) => v >= a && v < b) ? mix.find(([a, b]) => v >= a && v < b)![2] : base, this.ctx.currentTime);
    for (const [a, b, l] of mix) { if (a > v) g.setTargetAtTime(l, this.anchor + a, .02); if (b > v) g.setTargetAtTime(base, this.anchor + b, .06); }
    const play = (buf: AudioBuffer, at: number, node: AudioNode) => { const s = this.ctx.createBufferSource(); s.buffer = buf; s.connect(node); const d = at - v; if (d >= 0) s.start(t + d); else if (-d < buf.duration) s.start(t, -d); else return; this.live.push(s); };
    if (this.bgm) { const n = this.ctx.createGain(); n.gain.value = this.bedLevel; n.connect(this.out); play(this.bgm, 0, n); }
    for (const x of this.voices) { const n = this.ctx.createGain(); n.gain.value = x.gain; n.connect(effectNode(this.ctx, x.effect, this.bus)); play(x.buffer, (x.start_ms - x.lead_ms + x.offset_ms) / 1000, n); }
    this.timer = window.setInterval(() => { if (!this.video.paused && Math.abs(this.ctx.currentTime - this.anchor - this.video.currentTime) > .09) this.sync(); }, 1000);
  };
  halt = () => { clearInterval(this.timer); for (const s of this.live) { try { s.stop(); } catch { /* 이미 종료 */ } s.disconnect(); } this.live = []; };
  dispose() { this.halt(); this.video.removeEventListener('playing', this.sync); for (const e of ['pause', 'waiting', 'seeking', 'ended', 'emptied']) this.video.removeEventListener(e, this.halt); this.bed.disconnect(); this.bus.disconnect(); this.out.disconnect(); }
}
export async function decode(data: Blob | string): Promise<AudioBuffer> { const b = typeof data === 'string' ? await fetch(data).then((r) => { if (!r.ok) throw new Error('fetch ' + r.status); return r.arrayBuffer(); }) : await data.arrayBuffer(); return audioCtx().decodeAudioData(b); }
export function peaks(buf: AudioBuffer, n: number): number[] { const d = buf.getChannelData(0), w = d.length / n; return Array.from({ length: n }, (_, i) => { let m = 0; for (let k = Math.floor(i * w); k < (i + 1) * w; k += 4) m = Math.max(m, Math.abs(d[k] ?? 0)); return m; }); }
