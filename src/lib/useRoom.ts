import { useCallback, useEffect, useRef, useState } from 'react';
import { rpc, sb } from './backend';
import { toError } from './errors';
import type { Room } from './types';
export type Net = 'connecting' | 'live' | 'polling' | 'offline';
/** 방 상태의 유일한 출처는 서버 스냅숏. Realtime 은 "바뀌었다"는 신호로만 쓰고, 하트비트가 유실을 보완한다. */
export function useRoom(id: string) {
  const [room, setRoom] = useState<Room | null>(null), [error, setError] = useState(''), [net, setNet] = useState<Net>('connecting'); const skew = useRef(0), version = useRef(0), busy = useRef<Promise<void> | null>(null), again = useRef(false), dead = useRef(false);
  const load = useCallback(async () => {
    if (busy.current) { again.current = true; return busy.current; }
    busy.current = (async () => { do { again.current = false; try { const r = await rpc<Room>('get_room', { p_room: id }); if (dead.current) return; skew.current = r.now - Date.now(); if (r.version >= version.current) { version.current = r.version; setRoom(r); } setError(''); } catch (e) { const x = toError(e); if (x.code === 'NOT_MEMBER' || x.code === 'NOT_AUTHENTICATED') setError(x.code); else if (x.code === 'OFFLINE') setNet('offline'); } } while (again.current); })().finally(() => { busy.current = null; }); return busy.current;
  }, [id]);
  useEffect(() => {
    dead.current = false; let live = false; let ch: ReturnType<typeof sb.channel> | null = null; let retry = 0;
    const beat = async () => { try { const h = await rpc<{ version?: number; now: number; error?: string }>('heartbeat', { p_room: id }); if (dead.current) return; skew.current = h.now - Date.now(); if (h.error) { setError(h.error); return; } setNet(live ? 'live' : 'polling'); if (h.version !== version.current) load(); } catch (e) { if (toError(e).code === 'OFFLINE') setNet('offline'); } };
    const join = async () => { await sb.realtime.setAuth(); if (dead.current) return; const mine = sb.channel(`room:${id}`, { config: { private: true } }).on('broadcast', { event: 'room_changed' }, (m) => { if ((m.payload?.version ?? Infinity) > version.current) load(); });
      ch = mine; mine.subscribe((s) => { if (dead.current || ch !== mine) return; live = s === 'SUBSCRIBED'; if (live) { setNet('live'); load(); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { setNet('polling'); clearTimeout(retry); retry = window.setTimeout(() => { if (ch === mine) { sb.removeChannel(mine); join(); } }, 5000); } }); };
    load().then(beat); join(); const t = setInterval(() => beat(), 12000), fast = setInterval(() => { if (!live) beat(); }, 4000);
    const wake = () => { if (document.visibilityState === 'visible') { beat(); load(); } }; const off = () => setNet('offline'); document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake); window.addEventListener('offline', off);
    return () => { dead.current = true; clearInterval(t); clearInterval(fast); clearTimeout(retry); if (ch) sb.removeChannel(ch); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); window.removeEventListener('offline', off); };
  }, [id, load]);
  return { room, error, net, reload: load, serverNow: () => Date.now() + skew.current };
}
