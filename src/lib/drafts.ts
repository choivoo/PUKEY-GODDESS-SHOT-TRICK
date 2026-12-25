// 업로드가 끝나기 전까지 녹음을 기기(IndexedDB)에 보관한다. 새로고침·네트워크 끊김에도 사라지지 않는다.
import type { Take } from './audio';
export type Draft = Take & { key: string; session_id: string; segment_id: string; path: string; at: number };
const db = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('kdub', 1); r.onupgradeneeded = () => r.result.createObjectStore('drafts', { keyPath: 'key' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> { try { const d = await db(); return await new Promise<T>((ok, no) => { const r = fn(d.transaction('drafts', mode).objectStore('drafts')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }).finally(() => d.close()); } catch (e) { console.warn('임시 저장 불가', e); return undefined; } }
export const putDraft = (d: Draft) => tx('readwrite', (s) => s.put(d));
export const dropDraft = (key: string) => tx('readwrite', (s) => s.delete(key));
export const allDrafts = async () => (await tx<Draft[]>('readonly', (s) => s.getAll())) ?? [];
