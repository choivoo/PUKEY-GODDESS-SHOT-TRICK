// FFmpeg 합성 코어. Netlify 백그라운드 함수와 독립 Node/Docker 서버가 같은 코드를 쓴다.
// 상태가 없고 비밀키도 없다: 작업별 1회용 토큰으로 Edge Function 에서 서명 URL 을 받아 온다.
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdtemp, rm, writeFile, open, stat, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export class RenderError extends Error { constructor(code, message) { super(message); this.code = code; } }
const MAX = 60 * 1024 * 1024;

export function run(bin, args, timeoutMs = 240000) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = ''; const t = setTimeout(() => p.kill('SIGKILL'), timeoutMs);
    p.stderr.on('data', (d) => { err = (err + d).slice(-20000); }); p.stdout.resume();
    p.on('error', (e) => { clearTimeout(t); reject(new RenderError('FFMPEG_MISSING', e.message)); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, err }); });
  });
}
async function download(url, file) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      let n = 0;
      await pipeline(Readable.fromWeb(r.body), async function* (src) { for await (const c of src) { if ((n += c.length) > MAX) throw new Error('too large'); yield c; } }, createWriteStream(file));
      return;
    } catch (e) { if (i >= 2) throw new RenderError('DOWNLOAD_FAILED', `파일을 내려받지 못했습니다: ${e.message}`); await new Promise((r) => setTimeout(r, 800 * (i + 1))); }
  }
}
/** 매직 바이트로 디먹서를 강제한다. HLS/concat 같은 재생목록 위장 파일이 다른 주소를 읽지 못하게 한다. */
export async function demuxer(file) {
  const f = await open(file); const b = Buffer.alloc(16); await f.read(b, 0, 16, 0); await f.close();
  const s = b.toString('latin1');
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WAVE') return 'wav';
  if (s.slice(4, 8) === 'ftyp') return 'mov';
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'matroska';
  if (s.startsWith('OggS')) return 'ogg';
  if (s.startsWith('ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'mp3';
  throw new RenderError('BAD_MEDIA', '지원하지 않는 미디어 형식입니다');
}
const input = async (file) => ['-protocol_whitelist', 'file,pipe', '-f', await demuxer(file), '-i', file];

export async function probe(ffmpeg, file) {
  const { err } = await run(ffmpeg, ['-hide_banner', ...(await input(file))], 30000);
  const v = err.match(/Stream #0:\d+.*Video: (\w+).*?(yuv\w+).*?(\d{2,5})x(\d{2,5})/);
  const d = err.match(/Duration: (\d+):(\d+):([\d.]+)/);
  return { video: v && { codec: v[1], pix: v[2], w: +v[3], h: +v[4] }, audio: /Stream #0:\d+.*Audio:/.test(err), duration: d ? (+d[1] * 3600 + +d[2] * 60 + +d[3]) * 1000 : 0 };
}

const assTime = (ms) => { const cs = Math.round(ms / 10); return `${Math.floor(cs / 360000)}:${String(Math.floor(cs / 6000) % 60).padStart(2, '0')}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`; };
const assText = (t) => t.replace(/\\/g, '＼').replace(/[{}]/g, (c) => (c === '{' ? '｛' : '｝')).replace(/\r?\n/g, '\\N');
const assColor = (hex) => `&H00${hex.slice(5, 7)}${hex.slice(3, 5)}${hex.slice(1, 3)}`;
export function buildAss(segments, w, h) {
  const size = Math.round(Math.min(w, h * 1.4) * 0.05);
  return `[Script Info]\nScriptType: v4.00+\nPlayResX: ${w}\nPlayResY: ${h}\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: D,Pretendard,${size},&H00FFFFFF,&H00FFFFFF,&H00141020,&H80000000,-1,0,0,0,100,100,0,0,1,${(size / 11).toFixed(1)},${(size / 22).toFixed(1)},2,${Math.round(w * .06)},${Math.round(w * .06)},${Math.round(h * .06)},1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`
    + segments.map((s) => `Dialogue: 0,${assTime(s.start_ms)},${assTime(s.end_ms + 250)},D,,0,0,0,,{\\c${assColor(s.color)}}${assText(s.name)}{\\c&HFFFFFF&}  ${assText(s.text)}`).join('\n') + '\n';
}

const EFFECTS = {
  none: '',
  radio: 'highpass=f=420,lowpass=f=2900,volume=1.35,',
  echo: 'aecho=0.9:0.7:180|360:0.42|0.2,',
  cave: 'aecho=0.85:0.75:55|95|140|230:0.4|0.33|0.27|0.2,',
};
/** 오디오 필터 그래프: 원본/배경음 → (대사 구간 음소거·덕킹) + 캐릭터 음성 → 리미터 */
export function buildFilter({ segments, audioMode, duration, hasAudio, bgmIndex }) {
  const f = [], mix = []; const FMT = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo'; const D = (duration / 1000).toFixed(3);
  const base = [];
  if (hasAudio && audioMode !== 'mute_all') {
    const mute = audioMode === 'mute_dialogue' && segments.length ? `,volume=0:enable='${segments.map((s) => `between(t,${(s.start_ms / 1000 - .05).toFixed(3)},${(s.end_ms / 1000 + .05).toFixed(3)})`).join('+')}'` : '';
    f.push(`[0:a:0]${FMT}${mute}[orig]`); base.push('[orig]');
  }
  if (bgmIndex) { f.push(`[${bgmIndex}:a:0]${FMT}[bgm]`); base.push('[bgm]'); }
  if (base.length) f.push(`${base.join('')}amix=inputs=${base.length}:normalize=0:duration=longest,volume=0.8,apad,atrim=0:${D}[bed]`);
  else f.push(`anullsrc=r=48000:cl=stereo,atrim=0:${D}[bed]`);
  segments.forEach((s, i) => {
    const at = s.start_ms - s.lead_ms + s.offset_ms; // 파일 첫 샘플이 놓일 시각
    const pos = at >= 0 ? `adelay=${Math.round(at)}:all=1` : `atrim=start=${(-at / 1000).toFixed(3)},asetpts=PTS-STARTPTS`;
    f.push(`[${s.input}:a:0]${FMT},highpass=f=70,${EFFECTS[s.effect] ?? ''}volume=${Number(s.gain).toFixed(3)},afade=t=in:d=0.01,${pos}[v${i}]`); mix.push(`[v${i}]`);
  });
  if (mix.length) {
    f.push(`${mix.join('')}amix=inputs=${mix.length}:normalize=0:duration=longest,apad,atrim=0:${D},asplit=2[voice][key]`);
    f.push('[bed][key]sidechaincompress=threshold=0.02:ratio=5:attack=15:release=320[duck]');
    f.push(`[duck][voice]amix=inputs=2:normalize=0:duration=longest,alimiter=limit=0.95,atrim=0:${D}[aout]`);
  } else f.push('[bed]anull[aout]');
  return f.join(';\n');
}

/** job: Edge Function 의 render_claim 응답. 완성된 MP4 경로를 돌려준다. */
export async function renderJob(job, dir, { ffmpeg = 'ffmpeg', fontsDir }) {
  const video = join(dir, 'video');
  await Promise.all([download(job.video_url, video), job.bgm_url && download(job.bgm_url, join(dir, 'bgm')),
    ...job.segments.map((s, i) => download(s.url, join(dir, `rec${i}`)))]);
  const info = await probe(ffmpeg, video);
  if (!info.video) throw new RenderError('BAD_VIDEO', '원본 영상을 해석하지 못했습니다');
  const duration = Math.min(job.duration_ms, info.duration || job.duration_ms, 180000);
  const args = ['-hide_banner', '-y', '-nostdin', ...(await input(video))]; let n = 1, bgmIndex = 0;
  if (job.bgm_url) { args.push(...(await input(join(dir, 'bgm')))); bgmIndex = n++; }
  const segments = [];
  for (let i = 0; i < job.segments.length; i++) { args.push(...(await input(join(dir, `rec${i}`)))); segments.push({ ...job.segments[i], input: n++ }); }
  let graph = buildFilter({ segments, audioMode: job.audio_mode, duration, hasAudio: info.audio, bgmIndex });
  const { w, h, codec, pix } = info.video;
  const copy = !job.subtitles && codec === 'h264' && pix === 'yuv420p' && Math.max(w, h) <= 1920;
  let vmap = '0:v:0';
  if (!copy) {
    const k = Math.min(1, 1280 / Math.max(w, h)); const W = Math.round(w * k / 2) * 2, H = Math.round(h * k / 2) * 2;
    let vf = `scale=${W}:${H},format=yuv420p`;
    if (job.subtitles) { await writeFile(join(dir, 'subs.ass'), buildAss(segments, W, H)); vf += `,ass=${join(dir, 'subs.ass')}:fontsdir=${fontsDir}`; }
    graph += `;\n[0:v:0]${vf}[vout]`; vmap = '[vout]';
  }
  await writeFile(join(dir, 'graph.txt'), graph);
  const out = join(dir, 'out.mp4');
  args.push('-filter_complex_script', join(dir, 'graph.txt'), '-map', vmap, '-map', '[aout]',
    ...(copy ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23']), '-c:a', 'aac', '-b:a', '160k', '-ar', '48000',
    '-t', (duration / 1000).toFixed(3), '-map_metadata', '-1', '-movflags', '+faststart', out);
  const r = await run(ffmpeg, args);
  if (r.code !== 0) { console.error(r.err.slice(-3000)); throw new RenderError('FFMPEG_FAILED', r.err.trim().split('\n').slice(-2).join(' ').slice(0, 300)); }
  return { file: out, duration, bytes: (await stat(out)).size };
}

export async function processJob({ job_id, token }, { apiUrl, ffmpeg, fontsDir }) {
  const api = async (body) => {
    for (let i = 0; ; i++) {
      const r = await fetch(apiUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch((e) => ({ ok: false, status: 599, json: async () => ({ error: e.message }) }));
      const j = await r.json().catch(() => ({}));
      if (r.ok) return j;
      if (r.status < 500 || i >= 2) throw new RenderError('API_FAILED', j.error ?? `HTTP ${r.status}`);
      await new Promise((s) => setTimeout(s, 1000 * (i + 1)));
    }
  };
  const job = await api({ action: 'render_claim', job_id, token });
  const dir = await mkdtemp(join(tmpdir(), 'kdub-'));
  try {
    const t0 = Date.now();
    const out = await renderJob(job, dir, { ffmpeg, fontsDir });
    const up = await fetch(job.upload_url, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, body: await readFile(out.file) });
    if (!up.ok) throw new RenderError('UPLOAD_FAILED', `결과 업로드 실패 (HTTP ${up.status})`);
    await api({ action: 'render_finish', job_id, token, ok: true, path: job.output_path, duration_ms: out.duration });
    console.log(`job ${job_id} done in ${Date.now() - t0}ms, ${out.bytes} bytes`);
  } catch (e) {
    console.error('job failed', job_id, e.code, e.message);
    await api({ action: 'render_finish', job_id, token, ok: false, code: e.code ?? 'RENDER_FAILED', message: e.message }).catch((x) => console.error('report failed', x.message));
  } finally { await rm(dir, { recursive: true, force: true }); }
}
