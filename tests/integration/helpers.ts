import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
export const URL_ = process.env.TEST_URL ?? 'http://127.0.0.1:54321', KEY = process.env.TEST_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const DB = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const sql = (q: string) => execFileSync('psql', [DB, '-Atqc', q], { encoding: 'utf8' }).trim();
export const client = () => createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
export class User {
  c = client(); id = ''; token = '';
  static async make(name: string) { const u = new User(), g = await u.api('guest'), r = await u.c.auth.signInWithPassword(g); if (r.error) throw r.error; u.id = r.data.user!.id; u.token = r.data.session!.access_token; await u.rpc('save_profile', { p_nickname: name, p_avatar: 'cat' }); await u.rpc('agree', { p_kind: 'terms', p_version: 't' }); await u.rpc('agree', { p_kind: 'recording', p_version: 't' }); return u; }
  async api(action: string, body: object = {}) { const r = await fetch(`${URL_}/functions/v1/api`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json', authorization: `Bearer ${this.token || KEY}` }, body: JSON.stringify({ action, ...body }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; }
  async rpc<T = any>(n: string, a: object = {}): Promise<T> { const { data, error } = await this.c.rpc(n, a); if (error) throw new Error(error.message); return data as T; }
  room = (id: string) => this.rpc('get_room', { p_room: id });
  async record(room: any, seg: any, body: Uint8Array = wav((seg.end_ms - seg.start_ms) / 1000 + .3)) { const path = `${room.session_id}/${this.id}/${seg.id}-${Math.random().toString(36).slice(2, 10)}.wav`; const up = await this.c.storage.from('recordings').upload(path, body, { contentType: 'audio/wav' }); if (up.error) throw new Error('UPLOAD ' + up.error.message); await this.api('submit_recording', { session_id: room.session_id, segment_id: seg.id, path, duration_ms: seg.end_ms - seg.start_ms + 300, lead_ms: Math.min(300, seg.start_ms), offset_ms: 0, gain: 1, effect: 'none' }); return path; }
}
export function wav(sec: number, f = 440) { const rate = 32000, n = Math.floor(sec * rate), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin(i / rate * f * 6.283) * 9000, 44 + i * 2); return new Uint8Array(b); }
export const until = async <T>(f: () => Promise<T | false | null | undefined>, ms = 60000): Promise<T> => { const t = Date.now(); for (; ;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('timeout'); await new Promise((k) => setTimeout(k, 400)); } };
export const clips = async (u: User, a: object = {}) => u.rpc<any[]>('search_clips', { p_limit: 60, ...a });
