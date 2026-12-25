import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ensureUser, mediaUrl, rpc, sb } from '../lib/backend';
import { toError } from '../lib/errors';
import { CATEGORIES, type ClipCardData } from '../lib/types';

export const AVATARS: Record<string, string> = { cat: 'comedy-convenience-c', runner: 'sf-neon-runner-j', dragon: 'fantasy-dragon-nanny-d', twin: 'sf-neon-runner-v', slime: 'teaser-slime-lord-a', knight: 'pv-astra-code-a', robot: 'sf-last-signal-a', witch: 'pv-astra-code-b', ghost: 'comedy-space-meeting-e', magic: 'anime-magical-a', ramen: 'meme-ramen-cat-a', demon: 'duo-hero-interview-a', duck: 'comedy-space-meeting-a', pirate: 'anime-pirates-a', fridge: 'comedy-space-meeting-f', blade: 'action-snow-blade-b' };
export const Avatar = ({ id, size = 40 }: { id: string; size?: number }) => <img className="av" width={size} height={size} style={{ width: size, height: size }} alt="" src={`/clips/chars/${AVATARS[id] ?? AVATARS.cat}.webp`} />;

const P: Record<string, ReactNode> = {
  heart: <path d="M12 20s-7-4.6-9-9a5 5 0 0 1 9-4 5 5 0 0 1 9 4c-2 4.400-9 9-9 9Z" />, star: <path d="m12 3 2.700 5.800 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8Z" />, back: <path d="m15 5-7 7 7 7" />, x: <path d="M6 6l12 12M18 6 6 18" />, home: <path d="M4 11 12 4l8 7v9h-5v-6H9v6H4Z" />, film: <path d="M4 5h16v14H4ZM8 5v14M16 5v14M4 12h16" />, edit: <path d="m4 20 1-5L16 4l4 4L9 19Z" />, user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 4-6 8-6s8 2 8 6" />, flag: <path d="M5 21V4h13l-3 4.500 3 4.500H5" />, share: <path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v7h14v-7" />, gear: <path d="M4 7h10m4 0h2M4 17h2m4 0h10M14 4v6M8 14v6" />, trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />, play: <path d="M8 5v14l11-7Z" />, pause: <path d="M8 5v14M16 5v14" />, crown: <path d="M4 18h16l1-10-5 4-4-7-4 7-5-4Z" />, dots: <path d="M12 6v.01M12 12v.01M12 18v.01" />,
};
export const Icon = ({ n, size = 22, fill }: { n: string; size?: number; fill?: boolean }) => <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={n === 'dots' ? 3.4 : 2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{P[n]}</svg>;
export const IconBtn = ({ n, label, onClick, on, cls = '', fill }: { n: string; label: string; onClick: () => void; on?: boolean; cls?: string; fill?: boolean }) => <button type="button" className={`icon-btn ${cls} ${on ? 'on' : ''}`} aria-label={label} title={label} aria-pressed={on} onClick={onClick}><Icon n={n} fill={fill ?? on} /></button>;
export const Spinner = ({ text }: { text?: string }) => <div className="empty" role="status"><div className="spin" /><p style={{ marginTop: 16 }}>{text ?? '불러오는 중'}</p></div>;

export function Modal({ title, onClose, children, wide }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const prev = document.activeElement as HTMLElement | null; ref.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose?.(); }; document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; prev?.focus?.(); }; }, []); // eslint-disable-line
  return <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}><div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} style={{ outline: 0 }}><div className="row between" style={{ marginBottom: 14 }}><h2>{title}</h2>{onClose && <IconBtn n="x" label="닫기" onClick={onClose} />}</div>{children}</div></div>;
}

export type Me = { id: string; nickname: string; avatar: string; bio: string; role: string };
type Ctx = { me: Me | null; ready: boolean; toast: (m: string, err?: boolean) => void; fail: (e: unknown) => void; needProfile: () => Promise<Me>; refresh: () => Promise<Me | null>; confirm: (o: { title: string; body?: string; yes: string; danger?: boolean }) => Promise<boolean> };
const C = createContext<Ctx>(null!); export const useApp = () => useContext(C);
const TERMS = '2026-12-25';
export function AppProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null), [ready, setReady] = useState(false), [toasts, setToasts] = useState<{ id: number; m: string; err?: boolean }[]>([]), [ask, setAsk] = useState<{ ok: (m: Me) => void; no: () => void } | null>(null), [cf, setCf] = useState<{ title: string; body?: string; yes: string; danger?: boolean; done: (b: boolean) => void } | null>(null);
  const toast = useCallback((m: string, err?: boolean) => { const id = Math.random(); setToasts((t) => [...t.slice(-2), { id, m, err }]); setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), err ? 5000 : 3000); }, []);
  const fail = useCallback((e: unknown) => toast(e instanceof Error && e.constructor === Error && /[가-힣]/.test(e.message) ? e.message : toError(e).message, true), [toast]);
  const refresh = useCallback(async () => { const { data } = await sb.auth.getSession(); if (!data.session) { setMe(null); return null; } const [r, st] = await Promise.all([sb.from('profiles').select('id,nickname,avatar,bio').eq('id', data.session.user.id).maybeSingle(), sb.rpc('my_status')]); const m = r.data ? { ...r.data, role: st.data?.role ?? 'user' } as Me : null; if (!r.error) setMe(m); return m; }, []);
  useEffect(() => { refresh().catch(() => { }).finally(() => setReady(true)); }, [refresh]);
  const needProfile = useCallback(async () => { const m = me ?? await refresh(); if (m) return m; return new Promise<Me>((ok, no) => setAsk({ ok, no: () => no(new Error('닉네임을 정하면 계속할 수 있어요.')) })); }, [me, refresh]);
  const confirm = useCallback((o: { title: string; body?: string; yes: string; danger?: boolean }) => new Promise<boolean>((done) => setCf({ ...o, done })), []);
  return <C.Provider value={{ me, ready, toast, fail, needProfile, refresh, confirm }}>{children}
    {ask && <Onboard onDone={async () => { const m = await refresh(); if (m) { setAsk(null); ask.ok(m); } }} onClose={() => { setAsk(null); ask.no(); }} />}
    {cf && <Modal title={cf.title} onClose={() => { cf.done(false); setCf(null); }}>{cf.body && <p className="sub" style={{ marginBottom: 18 }}>{cf.body}</p>}<div className="row"><button className="btn grow" onClick={() => { cf.done(false); setCf(null); }}>취소</button><button className={`btn grow ${cf.danger ? 'red' : 'vio'}`} onClick={() => { cf.done(true); setCf(null); }}>{cf.yes}</button></div></Modal>}
    <div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`toast ${t.err ? 'err' : ''}`}>{t.m}</div>)}</div>
  </C.Provider>;
}
export function AvatarPick({ value, onChange }: { value: string; onChange: (v: string) => void }) { return <div className="avatars" role="radiogroup" aria-label="프로필 그림">{Object.keys(AVATARS).map((a) => <button type="button" key={a} role="radio" aria-checked={a === value} aria-label={`그림 ${a}`} className={a === value ? 'on' : ''} onClick={() => onChange(a)}><img alt="" src={`/clips/chars/${AVATARS[a]}.webp`} /></button>)}</div>; }
function Onboard({ onDone, onClose }: { onDone: () => Promise<void>; onClose: () => void }) {
  const { fail } = useApp(); const [n, setN] = useState(''), [a, setA] = useState(() => Object.keys(AVATARS)[Math.floor(Math.random() * 16)]), [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { await ensureUser(); await rpc('save_profile', { p_nickname: n, p_avatar: a }); await rpc('agree', { p_kind: 'terms', p_version: TERMS }); await onDone(); } catch (x) { fail(x); } setBusy(false); };
  return <Modal title="어떻게 불러 드릴까요?" onClose={onClose}><form className="col" onSubmit={go}><label className="f">닉네임<input autoFocus maxLength={12} value={n} onChange={(e) => setN(e.target.value)} placeholder="12자까지" required /></label><AvatarPick value={a} onChange={setA} />
    <label className="check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span className="small"><Link to="/legal/terms" target="_blank"><u>이용약관</u></Link>과 <Link to="/legal/privacy" target="_blank"><u>개인정보 안내</u></Link>에 동의해요. 만 14세 미만이면 보호자와 함께 이용해요.</span></label>
    <button className="btn sun lg full" disabled={!n.trim() || !ok || busy}>{busy ? '준비 중' : '시작하기'}</button><p className="small dim center">가입 없이 이 기기에 저장돼요. 실명은 쓰지 마세요.</p></form></Modal>;
}

export function useMedia(path: string | undefined | null, bucket = 'packs') { const [u, setU] = useState(path?.startsWith('site:') ? '/' + path.slice(5) : ''); useEffect(() => { let on = true; if (!path) setU(''); else mediaUrl(path, bucket).then((x) => on && setU(x)).catch(() => on && setU('')); return () => { on = false; }; }, [path, bucket]); return u; }
export const CharFace = ({ c, size = 56 }: { c: { name: string; color: string; image_path: string }; size?: number }) => { const u = useMedia(c.image_path); const st = { width: size, height: size, '--c': c.color, borderRadius: size / 4.3 } as React.CSSProperties; return u ? <img src={u} alt="" style={{ ...st, objectFit: 'cover', flex: 'none' }} /> : <span className="ph" style={{ ...st, background: c.color, fontSize: size * .42, flex: 'none' }} aria-hidden>{c.name[0]}</span>; };
export const sec = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export const count = (n: number) => n >= 10000 ? `${(n / 10000).toFixed(1)}만` : n.toLocaleString();
export function ClipCard({ c, onPick, showStatus }: { c: ClipCardData; onPick?: (c: ClipCardData) => void; showStatus?: boolean }) {
  const img = useMedia(c.poster_path); const st = ({ draft: c.visibility === 'unlisted' ? ['링크 공개', 'vio'] : ['비공개', ''], pending: ['검수 중', 'sun'], approved: ['공개', 'mint'], rejected: ['반려', 'red'], hidden: ['숨김', 'red'] } as Record<string, string[]>)[c.status];
  const inner = <><div className="thumb">{img && <img src={img} alt="" loading="lazy" />}<span className="badge l">{c.character_count}인</span><span className="badge">{sec(c.duration_ms)}</span></div><h3>{c.title}</h3><div className="meta">{showStatus ? <span className={`badge ${st[1]}`}>{st[0]}</span> : <>{CATEGORIES[c.category]} · 더빙 {count(c.play_count)}회{c.like_count > 0 && ` · 좋아요 ${count(c.like_count)}`}</>}</div></>;
  return onPick ? <button type="button" className="card" onClick={() => onPick(c)}>{inner}</button> : <Link className="card" to={showStatus ? `/studio/${c.id}` : `/clip/${c.id}`}>{inner}</Link>;
}
const REASONS: [string, string][] = [['copyright', '저작권 침해'], ['sexual', '성적인 내용'], ['violence', '폭력적인 내용'], ['hate', '혐오·차별'], ['harassment', '괴롭힘'], ['privacy', '개인정보 노출'], ['minor_safety', '미성년자 보호'], ['spam', '스팸'], ['other', '기타']];
export function ReportModal({ type, id, name, onClose, takedown }: { type: 'clip' | 'user' | 'video'; id: string; name: string; onClose: () => void; takedown?: boolean }) {
  const { fail, toast, needProfile } = useApp(); const [r, setR] = useState(takedown ? 'copyright' : 'other'), [d, setD] = useState(''), [ct, setCt] = useState(''), [td, setTd] = useState(!!takedown), [busy, setBusy] = useState(false);
  const send = async () => { setBusy(true); try { await needProfile(); await rpc('submit_report', { p_kind: td ? 'takedown' : 'report', p_target_type: type, p_target: id, p_reason: r, p_detail: d, p_contact: ct }); toast('접수했어요. 운영자가 확인할게요.'); onClose(); } catch (e) { fail(e); } setBusy(false); };
  return <Modal title={`${name} 신고`} onClose={onClose}><div className="col"><label className="f">이유<select value={r} onChange={(e) => { setR(e.target.value); if (e.target.value !== 'copyright') setTd(false); }}>{REASONS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>{r === 'copyright' && <label className="check"><input type="checkbox" checked={td} onChange={(e) => setTd(e.target.checked)} /><span>권리자로서 삭제를 요청해요</span></label>}<label className="f">{td ? '저작물 설명과 권리 근거 (필수)' : '자세한 내용'}<textarea maxLength={1000} value={d} onChange={(e) => setD(e.target.value)} /></label>{td && <label className="f">연락처 (필수)<input value={ct} maxLength={120} onChange={(e) => setCt(e.target.value)} placeholder="이메일" /></label>}<button className="btn red full" disabled={busy || (td && (!d.trim() || !ct.trim()))} onClick={send}>{td ? '삭제 요청 보내기' : '신고하기'}</button></div></Modal>;
}
