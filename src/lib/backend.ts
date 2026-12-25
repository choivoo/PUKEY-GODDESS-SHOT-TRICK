import { createClient } from '@supabase/supabase-js';
import { AppError, toError } from './errors';
const url = import.meta.env.VITE_SUPABASE_URL as string, key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
export const configured = !!url && !!key;
export const sb = createClient(url || 'http://localhost', key || 'missing', { auth: { storageKey: 'kdub.auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
export const supabaseUrl = url, supabaseKey = key;

export async function rpc<T = any>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await sb.rpc(name, args); if (error) throw toError(error); return data as T;
}
export async function api<T = any>(action: string, body: Record<string, unknown> = {}): Promise<T> {
  const token = (await sb.auth.getSession()).data.session?.access_token; let r: Response;
  try { r = await fetch(`${url}/functions/v1/api`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: key, authorization: `Bearer ${token ?? key}` }, body: JSON.stringify({ action, ...body }) }); } catch (e) { throw toError(e); }
  const j = await r.json().catch(() => ({ error: 'SERVER_ERROR' })); if (!r.ok) throw new AppError(j.error ?? 'SERVER_ERROR'); return j as T;
}
const GUEST = 'kdub.guest';
let signing: Promise<string> | null = null;
/** 로그인되어 있지 않으면 기기 전용 게스트 계정을 만든다. */
export function ensureUser(): Promise<string> {
  return signing ??= (async () => {
    const { data } = await sb.auth.getSession(); if (data.session) return data.session.user.id;
    const saved = localStorage.getItem(GUEST);
    if (saved) { const r = await sb.auth.signInWithPassword(JSON.parse(saved)); if (r.data.user) return r.data.user.id; if (r.error?.status !== 400) throw toError(r.error); }
    const g = await api<{ email: string; password: string }>('guest'); localStorage.setItem(GUEST, JSON.stringify(g));
    const r = await sb.auth.signInWithPassword(g); if (r.error) throw toError(r.error); return r.data.user!.id;
  })().finally(() => { signing = null; });
}
/** 다른 기기에서 같은 계정을 쓰기 위한 이전 코드 */
export const transferCode = () => { const g = localStorage.getItem(GUEST); if (!g) return null; const { email, password } = JSON.parse(g); return btoa(`${email.split('@')[0]}:${password}`); };
export async function useTransferCode(code: string) {
  let g: { email: string; password: string }; try { const [id, password] = atob(code.trim()).split(':'); if (!/^[0-9a-f-]{36}$/.test(id) || !password) throw 0; g = { email: `${id}@guest.kdub-party.com`, password }; } catch { throw new Error('이전 코드 형식이 올바르지 않아요.'); }
  const { error } = await sb.auth.signInWithPassword(g); if (error) throw new Error('이전 코드와 맞는 계정을 찾지 못했어요.'); localStorage.setItem(GUEST, JSON.stringify(g));
}
export async function forgetLocal() { await sb.auth.signOut({ scope: 'local' }); localStorage.removeItem(GUEST); }

const cache = new Map<string, { url: string; until: number }>();
/** 'site:' 경로는 정적 파일, 그 외는 비공개 버킷의 서명 URL */
export async function mediaUrl(path: string, bucket = 'packs', download?: string): Promise<string> {
  if (!path) return ''; if (path.startsWith('site:')) return '/' + path.slice(5);
  const k = `${bucket}/${path}/${download ?? ''}`, hit = cache.get(k); if (hit && hit.until > Date.now()) return hit.url;
  const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, 3600, download ? { download } : undefined); if (error) throw toError(error);
  cache.set(k, { url: data.signedUrl, until: Date.now() + 3000_000 }); return data.signedUrl;
}
/** 진행률이 있는 저장소 업로드 */
export async function upload(bucket: string, path: string, blob: Blob, mime: string, onProgress?: (p: number) => void): Promise<void> {
  const token = (await sb.auth.getSession()).data.session?.access_token;
  await new Promise<void>((ok, no) => {
    const x = new XMLHttpRequest(); x.open('POST', `${url}/storage/v1/object/${bucket}/${path}`); x.setRequestHeader('authorization', `Bearer ${token}`); x.setRequestHeader('apikey', key); x.setRequestHeader('content-type', mime); x.timeout = 300000;
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => x.status < 300 || /Duplicate|already exists/i.test(x.responseText) ? ok() : (console.error(x.responseText), no(new AppError(x.status === 413 ? 'BAD_FILE' : x.status === 403 || x.status === 400 ? 'FORBIDDEN' : 'SERVER_ERROR')));
    x.onerror = x.ontimeout = () => no(new AppError('OFFLINE')); x.send(blob);
  });
}
