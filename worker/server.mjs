// 독립 실행형 합성 서버 (Docker / VPS / 로컬 개발용). POST /render {job_id, token} → 202
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { processJob } from './render.mjs';
const apiUrl = process.env.API_URL;
if (!apiUrl) { console.error('API_URL 환경변수가 필요합니다 (예: https://<ref>.supabase.co/functions/v1/api)'); process.exit(1); }
const opts = { apiUrl, ffmpeg: process.env.FFMPEG_PATH || 'ffmpeg', fontsDir: fileURLToPath(new URL('./fonts', import.meta.url)) };
const queue = []; let active = 0; const LIMIT = Number(process.env.CONCURRENCY || 2);
const pump = () => { while (active < LIMIT && queue.length) { active++; processJob(queue.shift(), opts).catch((e) => console.error(e.message)).finally(() => { active--; pump(); }); } };
http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') return res.end(JSON.stringify({ ok: true, active, queued: queue.length }));
  if (req.method !== 'POST' || req.url !== '/render') { res.statusCode = 404; return res.end(); }
  let b = ''; req.on('data', (d) => { b += d; if (b.length > 4096) req.destroy(); });
  req.on('end', () => {
    try { const j = JSON.parse(b); if (!/^[0-9a-f-]{36}$/.test(j.job_id) || !/^[0-9a-f]{64}$/.test(j.token)) throw 0; if (queue.length > 50) { res.statusCode = 503; return res.end(); } queue.push({ job_id: j.job_id, token: j.token }); pump(); res.statusCode = 202; res.end(); }
    catch { res.statusCode = 400; res.end(); }
  });
}).listen(Number(process.env.PORT || 8787), () => console.log('render worker ready'));
