// 서버 합성의 대안: 이 기기에서 영상+음성+자막을 실시간으로 다시 녹화한다. 결과 형식은 브라우저가 지원하는 것(MP4 또는 WebM)을 따른다.
import { audioCtx, unlockAudio, type Mixer } from './audio';
import type { Clip } from './types';
export const exportFormat = () => typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? null : ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? null;
export async function exportLocally(video: HTMLVideoElement, mixer: Mixer, clip: Clip, subtitles: boolean, onProgress: (p: number) => void, signal: AbortSignal): Promise<{ blob: Blob; ext: string }> {
  const mime = exportFormat(); if (!mime) throw new Error('이 브라우저는 기기 내 합성을 지원하지 않아요.');
  await unlockAudio(); const ctx = audioCtx(), k = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight)), W = Math.round(video.videoWidth * k / 2) * 2, H = Math.round(video.videoHeight * k / 2) * 2; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { alpha: false })!;
  await document.fonts.load('700 40px Pretendard', '가'); const dest = ctx.createMediaStreamDestination(); mixer.out.connect(dest); const stream = cv.captureStream(30); dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_500_000, audioBitsPerSecond: 160_000 }), parts: Blob[] = []; rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const names = new Map(clip.characters.map((c) => [c.id, c])), size = Math.round(Math.min(W, H * 1.4) * .05);
  const draw = () => {
    g.drawImage(video, 0, 0, W, H); if (!subtitles) return; const t = video.currentTime * 1000; const now = clip.segments.filter((s) => t >= s.start_ms && t < s.end_ms + 250);
    g.font = `700 ${size}px Pretendard, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; let y = H - H * .07;
    for (const s of now.reverse()) { const c = names.get(s.character_id)!; const lines: string[] = []; let cur = ''; for (const w of s.text.split(' ')) { if (cur && g.measureText(`${cur} ${w}`).width > W * .84) { lines.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w; } lines.push(cur); for (const [i, l] of [...lines, c.name].reverse().entries()) { const nm = i === lines.length; g.lineWidth = size / 4.5; g.strokeStyle = '#141020'; g.strokeText(l, W / 2, y); g.fillStyle = nm ? c.color : '#fff'; g.fillText(l, W / 2, y); y -= size * 1.25; } }
  };
  try {
    video.pause(); video.currentTime = 0; await new Promise<void>((r) => { video.onseeked = () => r(); setTimeout(r, 1500); }); video.onseeked = null; draw(); rec.start(1000); await video.play();
    await new Promise<void>((ok, no) => {
      const fail = () => { cancelAnimationFrame(raf); video.pause(); no(new Error(signal.aborted ? '합성을 취소했어요.' : '화면을 벗어나 합성이 중단됐어요. 완료될 때까지 이 화면을 켜 두세요.')); }; let raf = 0;
      const tick = () => { if (signal.aborted) return fail(); draw(); onProgress(Math.min(1, video.currentTime * 1000 / clip.duration_ms)); if (video.ended || video.currentTime * 1000 >= clip.duration_ms) return ok(); raf = requestAnimationFrame(tick); }; tick();
      document.addEventListener('visibilitychange', () => { if (document.hidden) fail(); }, { once: true });
    });
    await new Promise<void>((r) => { rec.onstop = () => r(); rec.stop(); }); return { blob: new Blob(parts, { type: mime.split(';')[0] }), ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm' };
  } finally { if (rec.state !== 'inactive') rec.stop(); mixer.out.disconnect(dest); stream.getTracks().forEach((t) => t.stop()); video.pause(); }
}
