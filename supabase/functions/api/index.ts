// K-DUB PARTY — 서버 권한이 필요한 작업만 모은 단일 Edge Function.
// 외부 의존성이 없고 service_role 키는 이 함수 밖으로 나가지 않는다.
const URL_ = Deno.env.get('SUPABASE_URL')!;
const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? (secretKeys ? JSON.parse(secretKeys).default : '');
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-maintenance-key',
  'access-control-allow-methods': 'POST, OPTIONS',
};
class ApiError extends Error { constructor(public code: string, public status = 400) { super(code); } }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
const admin = (path: string, init: RequestInit = {}) => fetch(URL_ + path, {
  ...init, headers: { apikey: SERVICE, authorization: `Bearer ${SERVICE}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
});

async function rpc<T = any>(name: string, args: Record<string, unknown>): Promise<T> {
  const r = await admin(`/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });
  const text = await r.text();
  if (!r.ok) {
    const msg = (() => { try { return JSON.parse(text).message as string; } catch { return ''; } })();
    if (/^[A-Z_]+$/.test(msg)) throw new ApiError(msg);
    console.error('rpc failed', name, r.status, text.slice(0, 300));
    throw new ApiError('SERVER_ERROR', 500);
  }
  return text ? JSON.parse(text) : (null as T);
}
const config = (key: string) => rpc<string | null>('svc_config', { p_key: key });

async function requireUser(req: Request): Promise<string> {
  const auth = req.headers.get('authorization') ?? '';
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: SERVICE, authorization: auth } });
  if (!r.ok) { await r.body?.cancel(); throw new ApiError('NOT_AUTHENTICATED', 401); }
  return (await r.json()).id;
}
const enc = (p: string) => p.split('/').map(encodeURIComponent).join('/');

/** 저장소 파일의 앞부분만 읽어 실제 형식을 확인한다 (확장자·Content-Type 은 믿지 않는다). */
async function sniff(bucket: string, path: string): Promise<{ kind: string; size: number }> {
  const r = await admin(`/storage/v1/object/authenticated/${bucket}/${enc(path)}`, { headers: { range: 'bytes=0-63' } });
  if (!r.ok) { await r.body?.cancel(); throw new ApiError('FILE_NOT_FOUND', 404); }
  const total = r.headers.get('content-range')?.split('/')[1] ?? r.headers.get('content-length') ?? '0';
  const reader = r.body!.getReader();
  const b = new Uint8Array(64); let n = 0;
  while (n < 64) { const { value, done } = await reader.read(); if (done) break; const c = value.subarray(0, 64 - n); b.set(c, n); n += c.length; }
  await reader.cancel();
  const s = (o: number, l: number) => String.fromCharCode(...b.subarray(o, o + l));
  let kind = 'unknown';
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WAVE') kind = 'wav';
  else if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') kind = 'image';
  else if (s(4, 4) === 'ftyp') kind = 'mp4';
  else if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) kind = 'webm';
  else if (s(0, 4) === 'OggS') kind = 'ogg';
  else if (s(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0)) kind = b[1] === 0xd8 ? 'image' : 'mp3';
  else if (b[0] === 0x89 && s(1, 3) === 'PNG') kind = 'image';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) kind = 'image';
  return { kind, size: Number(total) };
}
async function removeFiles(bucket: string, paths: string[]) {
  for (let i = 0; i < paths.length; i += 100) {
    const r = await admin(`/storage/v1/object/${bucket}`, { method: 'DELETE', body: JSON.stringify({ prefixes: paths.slice(i, i + 100) }) });
    if (!r.ok) console.error('remove failed', bucket, await r.text()); else await r.body?.cancel();
  }
}
async function publicBase() { return (await config('public_url')) ?? URL_; }
async function signGet(bucket: string, path: string, seconds: number, base: string) {
  const r = await admin(`/storage/v1/object/sign/${bucket}/${enc(path)}`, { method: 'POST', body: JSON.stringify({ expiresIn: seconds }) });
  if (!r.ok) { await r.body?.cancel(); throw new ApiError('FILE_NOT_FOUND', 404); }
  return `${base}/storage/v1${(await r.json()).signedURL}`;
}

async function startRender(user: string, room: string, subtitles: boolean | null) {
  const j = await rpc('svc_begin_render', { p_user: user, p_room: room, p_subtitles: subtitles });
  if (!j.ready || j.existing) return j;
  const fail = (code: string, message: string) => rpc('svc_finish_job', { p_job: j.job_id, p_token: j.token, p_ok: false, p_path: null, p_bytes: 0, p_duration: 0, p_code: code, p_message: message });
  const worker = await config('worker_url');
  if (!worker) { await fail('NO_WORKER', '합성 서버가 연결되어 있지 않습니다'); return { ready: true, job_id: j.job_id }; }
  try {
    const r = await fetch(worker, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ job_id: j.job_id, token: j.token }), signal: AbortSignal.timeout(20000) });
    await r.body?.cancel();
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
  } catch (e) { await fail('WORKER_UNREACHABLE', `합성 서버에 연결하지 못했습니다 (${String((e as Error).message).slice(0, 80)})`); }
  return { ready: true, job_id: j.job_id };
}

const handlers: Record<string, (b: any, req: Request) => Promise<unknown>> = {
  async guest(_b, req) {
    const ip = (req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + SERVICE.slice(-16)));
    const subject = btoa(String.fromCharCode(...new Uint8Array(digest))).slice(0, 24); // IP 원문은 저장하지 않는다
    if (!await rpc('svc_rate', { p_bucket: 'guest', p_subject: subject, p_max: 60, p_seconds: 3600 })) throw new ApiError('RATE_LIMITED', 429);
    const email = `${crypto.randomUUID()}@guest.kdub-party.com`;
    const password = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/[+/=]/g, 'x');
    const r = await admin('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { guest: true } }) });
    if (!r.ok) { console.error('guest failed', r.status, (await r.text()).slice(0, 200)); throw new ApiError('SERVER_ERROR', 500); }
    await r.body?.cancel();
    return { email, password };
  },
  async submit_recording(b, req) {
    const user = await requireUser(req);
    const path = String(b.path ?? '');
    if (!path.startsWith(`${b.session_id}/${user}/`) || !/^[0-9a-f-]+\/[0-9a-f-]+\/[A-Za-z0-9._-]+$/.test(path)) throw new ApiError('BAD_PATH');
    const { kind, size } = await sniff('recordings', path);
    if (!['wav', 'webm', 'mp4', 'ogg'].includes(kind) || size < 45 || size > 10485760) { await removeFiles('recordings', [path]); throw new ApiError('BAD_FILE'); }
    const mime = { wav: 'audio/wav', webm: 'audio/webm', mp4: 'audio/mp4', ogg: 'audio/ogg' }[kind];
    const r = await rpc('svc_submit_recording', {
      p_user: user, p_session: b.session_id, p_segment: b.segment_id, p_path: path, p_mime: mime, p_bytes: size, p_duration: Math.round(b.duration_ms),
      p_lead: Math.round(b.lead_ms ?? 0), p_offset: Math.round(b.offset_ms ?? 0), p_gain: b.gain ?? 1, p_effect: b.effect ?? 'none',
    });
    if (r.old_path) await removeFiles('recordings', [r.old_path]);
    return { id: r.id };
  },
  async delete_recording(b, req) {
    const auth = req.headers.get('authorization') ?? '';
    await requireUser(req);
    const r = await fetch(`${URL_}/rest/v1/rpc/delete_recording`, { method: 'POST', headers: { apikey: SERVICE, authorization: auth, 'content-type': 'application/json' }, body: JSON.stringify({ p_recording: b.id }) });
    if (!r.ok) throw new ApiError('NOT_FOUND', 404);
    await removeFiles('recordings', [await r.json()]);
    return { ok: true };
  },
  async render(b, req) { return startRender(await requireUser(req), b.room_id, typeof b.subtitles === 'boolean' ? b.subtitles : null); },
  async render_claim(b) {
    const job = await rpc('svc_claim_job', { p_job: b.job_id, p_token: b.token });
    const [base, site] = await Promise.all([publicBase(), config('site_url')]);
    const media = (p: string) => !p ? null : p.startsWith('site:') ? Promise.resolve(`${site}/${p.slice(5)}`) : signGet('packs', p, 1800, base);
    const out = `${job.session_id}/${job.job_id}.mp4`;
    const up = await admin(`/storage/v1/object/upload/sign/results/${enc(out)}`, { method: 'POST', body: '{}' });
    if (!up.ok) throw new ApiError('SERVER_ERROR', 500);
    const upload_url = `${base}/storage/v1${(await up.json()).url}`;
    const [video_url, bgm_url, segments] = await Promise.all([media(job.video_path), media(job.bgm_path),
      Promise.all(job.segments.map(async (s: any) => ({ ...s, path: undefined, url: await signGet('recordings', s.path, 1800, base) })))]);
    return { subtitles: job.subtitles, audio_mode: job.audio_mode, duration_ms: job.duration_ms, video_url, bgm_url, segments, upload_url, output_path: out };
  },
  async render_finish(b) {
    if (b.ok) {
      const { kind, size } = await sniff('results', String(b.path));
      if (kind !== 'mp4') throw new ApiError('BAD_FILE');
      b.bytes = size;
    }
    await rpc('svc_finish_job', { p_job: b.job_id, p_token: b.token, p_ok: !!b.ok, p_path: b.ok ? b.path : null, p_bytes: b.bytes ?? 0, p_duration: Math.round(b.duration_ms ?? 0), p_code: b.code ?? null, p_message: b.message ?? null });
    return { ok: true };
  },
  async verify_pack(b, req) {
    const user = await requireUser(req);
    const r = await admin(`/rest/v1/clips?id=eq.${encodeURIComponent(String(b.clip_id))}&owner_id=eq.${user}&select=video_path,poster_path,bgm_path,clip_characters(image_path)`);
    const [c] = r.ok ? await r.json() : [];
    if (!c) throw new ApiError('NOT_FOUND', 404);
    const check = async (p: string, kinds: string[]) => { if (p && !kinds.includes((await sniff('packs', p)).kind)) { await removeFiles('packs', [p]); throw new ApiError('BAD_FILE'); } };
    try {
      if (!c.video_path) throw new ApiError('NO_VIDEO');
      await Promise.all([check(c.video_path, ['mp4', 'webm']), check(c.poster_path, ['image']), check(c.bgm_path, ['mp3', 'mp4', 'wav']),
        ...c.clip_characters.map((k: any) => check(k.image_path, ['image']))]);
    } catch (e) { await rpc('svc_set_verified', { p_clip: b.clip_id, p_user: user, p_ok: false }); throw e; }
    await rpc('svc_set_verified', { p_clip: b.clip_id, p_user: user, p_ok: true });
    return { ok: true };
  },
  async shared(b) {
    const v = await rpc('svc_shared_video', { p_video: b.video_id });
    if (!v) throw new ApiError('NOT_SHARED', 404);
    const base = await publicBase();
    return { title: v.title, cast: v.cast, expires_at: v.expires_at, clip_id: v.clip_id, poster_path: v.poster_path, url: await signGet('results', v.path, 3600, base) };
  },
  async forget_voice(b, req) {
    const user = await requireUser(req);
    const f = await rpc('svc_forget_voice', { p_user: user });
    await Promise.all([removeFiles('recordings', f.recordings), removeFiles('results', f.results)]);
    if (b.delete_account) {
      const r = await admin('/storage/v1/object/list/packs', { method: 'POST', body: JSON.stringify({ prefix: user, limit: 1000 }) });
      for (const dir of r.ok ? await r.json() : []) {
        const l = await admin('/storage/v1/object/list/packs', { method: 'POST', body: JSON.stringify({ prefix: `${user}/${dir.name}`, limit: 1000 }) });
        if (l.ok) await removeFiles('packs', (await l.json()).map((o: any) => `${user}/${dir.name}/${o.name}`));
      }
      const d = await admin(`/auth/v1/admin/users/${user}`, { method: 'DELETE' });
      await d.body?.cancel();
      if (!d.ok) throw new ApiError('SERVER_ERROR', 500);
    }
    return { recordings: f.recordings.length, results: f.results.length };
  },
  async maintenance(_b, req) {
    const key = await config('maintenance_key');
    if (!key || req.headers.get('x-maintenance-key') !== key) throw new ApiError('FORBIDDEN', 403);
    const c = await rpc('svc_cleanup', {});
    await Promise.all(['recordings', 'results', 'packs'].map((k) => removeFiles(k, c[k])));
    return { recordings: c.recordings.length, results: c.results.length, packs: c.packs.length };
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    const h = Object.hasOwn(handlers, body.action) ? handlers[body.action] : null;
    if (!h) throw new ApiError('BAD_REQUEST');
    return json(await h(body, req));
  } catch (e) {
    if (e instanceof ApiError) return json({ error: e.code }, e.status);
    console.error(e);
    return json({ error: 'SERVER_ERROR' }, 500);
  }
});
