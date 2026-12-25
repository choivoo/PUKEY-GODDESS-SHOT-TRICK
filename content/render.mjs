// 사용법: node content/render.mjs [slug ...] [--still t]  → public/clips/*.mp4, *.jpg
import { spawn, fork } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { createCanvas, ImageData } from '@napi-rs/canvas';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES, timeline } from './lib/scenes.mjs';
const OUT = fileURLToPath(new URL('../public/clips/', import.meta.url)); mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2), still = args.indexOf('--still'), force = args.includes('--force');
const slugs = args.filter((a, i) => !a.startsWith('--') && (still < 0 || i !== still + 1));
const FPS = 24;
if (process.send && process.env.KDUB_CHILD) { process.on('message', async (slug) => { try { await one(slug); } catch (e) { console.error(slug, e); process.exitCode = 1; } process.send('next'); }); process.send('next'); }
else if (still >= 0) { const { Stage } = await import('./lib/stage.mjs'); for (const slug of slugs) { const i = SCENES.findIndex((s) => s.slug === slug), s = SCENES[i], tl = timeline(s), st = new Stage(s, tl, i * 77 + 5); const times = args[still + 1].split(',').map(Number); const W = 640, H = 360, sheet = createCanvas(W * 3, H * Math.ceil(times.length / 3)), x = sheet.getContext('2d'); times.forEach((t, k) => { st.frame(t < 1 ? t * tl.duration : t); x.drawImage(st.cv, (k % 3) * W, Math.floor(k / 3) * H, W, H); }); writeFileSync(join(tmpdir(), `kdub-${slug}.png`), sheet.toBuffer('image/png')); console.log(join(tmpdir(), `kdub-${slug}.png`)); } }
else {
  const todo = (slugs.length ? SCENES.filter((s) => slugs.includes(s.slug)) : SCENES).map((s) => s.slug).filter((s) => force || slugs.length || !existsSync(OUT + s + '.mp4')); const n = Math.min(cpus().length, todo.length);
  for (let i = 0; i < n; i++) { const p = fork(fileURLToPath(import.meta.url), [], { env: { ...process.env, KDUB_CHILD: '1' } }); p.on('message', () => { const s = todo.shift(); s ? p.send(s) : p.disconnect(); }); }
}
async function one(slug) {
  const { Stage } = await import('./lib/stage.mjs'); const { renderAudio } = await import('./lib/audio.mjs');
  const i = SCENES.findIndex((s) => s.slug === slug), s = SCENES[i], tl = timeline(s), st = new Stage(s, tl, i * 77 + 5), wav = join(tmpdir(), `kdub-${slug}.wav`), t0 = Date.now();
  writeFileSync(wav, renderAudio(s, tl, i * 31 + 7));
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1280x720', '-r', `${FPS}`, '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'medium', '-tune', 'animation', '-crf', '27', '-maxrate', '1600k', '-bufsize', '3200k', '-g', '48', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '112k', '-shortest', '-movflags', '+faststart', '-metadata', 'comment=K-DUB PARTY original', OUT + slug + '.tmp.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r, j) => ff.on('close', (c) => c ? j(new Error('ffmpeg ' + c)) : r()));
  const N = Math.round(tl.duration * FPS); for (let f = 0; f < N; f++) { const d = st.frame(f / FPS); if (!ff.stdin.write(Buffer.from(d.buffer, d.byteOffset, d.byteLength))) await new Promise((r) => ff.stdin.once('drain', r)); } ff.stdin.end(); await done;
  // 포스터: 가장 역동적인 대사 순간
  const it = tl.items.find((x) => x.cam === 'crash') ?? tl.items.find((x) => !x.ins); st.frame(it.t0 + 1.1); const pc = createCanvas(640, 360); const px = pc.getContext('2d'); px.imageSmoothingQuality = 'high'; px.drawImage(st.cv, 0, 0, 640, 360); writeFileSync(OUT + slug + '.jpg', pc.toBuffer('image/jpeg', 84));
  const { renameSync } = await import('node:fs'); renameSync(OUT + slug + '.tmp.mp4', OUT + slug + '.mp4'); rmSync(wav); console.log(`${slug} ${tl.duration.toFixed(1)}s in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
