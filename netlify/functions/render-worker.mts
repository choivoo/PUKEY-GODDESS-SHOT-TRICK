import { existsSync } from 'node:fs';
import { chmod, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Config } from '@netlify/functions';
// @ts-ignore 순수 JS 모듈
import { processJob } from '../../worker/render.mjs';

// 백그라운드 함수: 즉시 202 를 돌려주고 최대 15분 동안 합성한다.
// 비밀키가 없다. 1회용 토큰으로 Edge Function 에서 작업을 받아 온다.
export default async (req: Request) => {
  if (req.method !== 'POST') return;
  const j = await req.json().catch(() => null) as any;
  if (!j || !/^[0-9a-f-]{36}$/.test(j.job_id) || !/^[0-9a-f]{64}$/.test(j.token)) return;
  const root = process.env.LAMBDA_TASK_ROOT || process.cwd(), find = (p: string) => [join(root, p), join(process.cwd(), p)].find(existsSync);
  const bin = find('node_modules/ffmpeg-static/ffmpeg'), fonts = find('worker/fonts');
  const base = process.env.SUPABASE_API_URL || process.env.VITE_SUPABASE_URL;
  if (!bin || !fonts || !base) { console.error('worker misconfigured', { bin, fonts, base: !!base }); return; }
  const ffmpeg = '/tmp/ffmpeg'; if (!existsSync(ffmpeg)) { await copyFile(bin, ffmpeg); await chmod(ffmpeg, 0o755); }
  await processJob({ job_id: j.job_id, token: j.token }, { apiUrl: `${base}/functions/v1/api`, ffmpeg, fontsDir: fonts });
};
export const config: Config = { path: '/internal/render', background: true } as Config;
