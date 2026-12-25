import { execFileSync, spawnSync } from 'node:child_process';
import { createReadStream, mkdtempSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import ffmpeg from 'ffmpeg-static';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-ignore
import { buildAss, buildFilter, demuxer, probe, renderJob } from '../../worker/render.mjs';
const FF = ffmpeg as unknown as string, dir = mkdtempSync(join(tmpdir(), 'kdub-')), S = (n: number, x = {}) => ({ input: n, start_ms: 2000, end_ms: 3000, lead_ms: 300, offset_ms: 0, gain: 1, effect: 'none', name: '가온', text: '안녕', color: '#ff8800', ...x });
let srv: http.Server, base = '';
beforeAll(async () => {
  const f = (a: string[]) => execFileSync(FF, ['-y', '-loglevel', 'error', ...a]);
  f(['-f', 'lavfi', '-i', 'color=c=blue:s=640x360:d=6:r=24', '-f', 'lavfi', '-i', 'sine=f=300:d=6', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-c:a', 'aac', join(dir, 'v.mp4')]);
  f(['-f', 'lavfi', '-i', 'color=c=red:s=360x640:d=4:r=24', '-c:v', 'libvpx', '-an', join(dir, 'silent.webm')]);
  f(['-f', 'lavfi', '-i', 'sine=f=2000:d=1.3', '-ac', '1', '-ar', '32000', join(dir, 'rec.wav')]);
  srv = http.createServer((q, r) => createReadStream(join(dir, q.url!)).on('error', () => { r.statusCode = 404; r.end(); }).pipe(r)); await new Promise<void>((k) => srv.listen(0, '127.0.0.1', k)); base = `http://127.0.0.1:${(srv.address() as any).port}`;
}); afterAll(() => { srv.close(); });
/** 지정 구간에서 특정 주파수 대역의 평균 음량(dB) */
const level = (file: string, ss: number, t: number, freq: number) => { const r = spawnSync(FF, ['-ss', `${ss}`, '-t', `${t}`, '-i', file, '-af', `bandpass=f=${freq}:w=80,volumedetect`, '-f', 'null', '-'], { encoding: 'utf8' }); return +(r.stderr.match(/mean_volume: (-?[\d.]+)/)?.[1] ?? -99); };
const job = (x: any) => ({ video_url: `${base}/v.mp4`, bgm_url: null, duration_ms: 6000, audio_mode: 'keep', subtitles: false, segments: [{ ...S(1), url: `${base}/rec.wav` }], ...x });
const render = async (x: any) => { const d = mkdtempSync(join(dir, 'job-')); return (await renderJob(job(x), d, { ffmpeg: FF, fontsDir: resolve('worker/fonts') })).file as string; };
describe('실제 FFmpeg 합성', () => {
  it('목소리가 정확한 시각에 들어가고 원본 소리는 덕킹된다', async () => { const f = await render({}); expect(level(f, 1.75, 1.1, 2000)).toBeGreaterThan(-30); expect(level(f, .3, 1.2, 2000)).toBeLessThan(-50); expect(level(f, 4, 1.5, 2000)).toBeLessThan(-50); expect(level(f, 2, .8, 300)).toBeLessThan(level(f, .3, 1.2, 300) - 3); });
  it('대사 구간에서 원본 음소거', async () => { const f = await render({ audio_mode: 'mute_dialogue' }); expect(level(f, 2.1, .7, 300)).toBeLessThan(-45); expect(level(f, 4, 1.5, 300)).toBeGreaterThan(-35); });
  it('소리 없는 세로 WebM + 자막 → H.264 MP4', async () => { const f = await render({ video_url: `${base}/silent.webm`, subtitles: true, duration_ms: 4000 }), i = await probe(FF, f); expect(i.video).toMatchObject({ codec: 'h264', w: 360, h: 640 }); expect(i.audio).toBe(true); expect(i.duration).toBeGreaterThan(3900); expect(i.duration).toBeLessThan(4150); });
  it('자막이 실제로 화면에 그려진다', async () => { const px = (f: string) => { const r = spawnSync(FF, ['-ss', '2.5', '-i', f, '-frames:v', '1', '-vf', 'crop=640:120:0:240', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1e7 }); return r.stdout.filter((v: number) => v > 200).length; }; expect(px(await render({ subtitles: true }))).toBeGreaterThan(200); expect(px(await render({}))).toBe(0); });
  it('효과와 음수 위치도 처리한다', async () => { for (const effect of ['radio', 'echo', 'cave']) expect(await render({ segments: [{ ...S(1, { effect, start_ms: 100, offset_ms: -400 }), url: `${base}/rec.wav` }] })).toBeTruthy(); });
  it('재생목록으로 위장한 파일을 거부한다', async () => { writeFileSync(join(dir, 'evil.mp4'), '#EXTM3U\n#EXTINF:1,\nfile:///etc/passwd\n'); await expect(demuxer(join(dir, 'evil.mp4'))).rejects.toMatchObject({ code: 'BAD_MEDIA' }); await expect(render({ video_url: `${base}/evil.mp4` })).rejects.toMatchObject({ code: 'BAD_MEDIA' }); });
});
it('자막 스타일 태그 주입 차단', () => { const a = buildAss([S(1, { text: '{\\an8}해킹\n둘째' })], 1280, 720); expect(a).not.toContain('{\\an8}'); expect(a).toContain('\\N둘째'); });
it('녹음이 없어도 필터가 유효', () => expect(buildFilter({ segments: [], audioMode: 'keep', duration: 1000, hasAudio: false, bgmIndex: 0 })).toContain('[aout]'));
