import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { rpc } from '../lib/backend';
import { AppError } from '../lib/errors';
import type { ClipCardData } from '../lib/types';
import { Avatar, ClipCard, useApp } from '../components/ui';
export async function joinByCode(code: string) { const r = await rpc<{ room_id?: string; error?: string }>('join_room', { p_code: code }); if (r.error) throw new AppError(r.error); return r.room_id!; }
export default function Home() {
  const { me, needProfile, fail } = useApp(), nav = useNavigate(), link = useParams().code; const [code, setCode] = useState((link ?? '').toUpperCase()), [busy, setBusy] = useState(false), [hot, setHot] = useState<ClipCardData[]>([]), [duo, setDuo] = useState<ClipCardData[]>([]), [mine, setMine] = useState<any[]>([]), [open, setOpen] = useState<any[]>([]);
  useEffect(() => { rpc('search_clips', { p_sort: 'popular', p_limit: 12 }).then(setHot).catch(fail); rpc('search_clips', { p_players: 2, p_limit: 10 }).then(setDuo).catch(() => { }); rpc('open_rooms').then(setOpen).catch(() => { }); }, [fail]);
  useEffect(() => { if (me) rpc('my_rooms').then(setMine).catch(() => { }); }, [me]);
  const make = async () => { setBusy(true); try { await needProfile(); nav(`/room/${await rpc<string>('create_room')}`); } catch (e) { fail(e); } setBusy(false); };
  const join = async (c: string) => { setBusy(true); try { await needProfile(); nav(`/room/${await joinByCode(c)}`); } catch (e) { fail(e); } setBusy(false); };
  return <div className="page"><section className="hero"><img src="/clips/pv-astra-code.jpg" alt="" /><div className="hero-in"><h1>{link ? '친구가 더빙에 초대했어요' : <>목소리만 있으면<br />오늘의 주인공</>}</h1><p className="sub" style={{ marginTop: 10, fontSize: 17 }}>{link ? '코드를 확인하고 입장하세요. 설치는 필요 없어요.' : '장면을 고르고, 역할을 나누고, 각자 폰으로 녹음하세요. 한 편의 영상으로 합쳐 드려요.'}</p>
    <div className="hero-act">{!link && <button className="btn sun lg full" disabled={busy} onClick={make}>방 만들기</button>}<form className="code-form" onSubmit={(e) => { e.preventDefault(); join(code); }}><label className="grow"><span className="sr">초대 코드</span><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} placeholder="초대 코드 6자리" autoCapitalize="characters" autoComplete="off" inputMode="text" /></label><button className={`btn lg ${link ? 'sun' : 'vio'}`} disabled={busy || code.length !== 6}>입장</button></form></div></div></section>
    {mine.length > 0 && <section className="mt"><h2>이어서 하기</h2><div className="rail">{mine.map((r) => <Link key={r.id} to={`/room/${r.id}`} className="panel row"><div className="grow"><h3 className="ell">{r.title ?? '장면을 고르는 중'}</h3><span className="meta">{({ lobby: '대기실', recording: '녹음 중', rendering: '합성 중', finished: '완성' } as any)[r.status]} · {r.players}명</span></div><span className="badge vio">{r.code}</span></Link>)}</div></section>}
    {open.length > 0 && <section className="mt"><h2>지금 들어갈 수 있는 공개 방</h2><div className="rail">{open.map((r) => <button key={r.code} className="panel row" style={{ border: 0, textAlign: 'left' }} disabled={r.players >= r.max} onClick={() => join(r.code)}><Avatar id={r.avatar} /><div className="grow"><h3 className="ell">{r.title ?? '장면 고르는 중'}</h3><span className="meta">{r.host} · {r.players}/{r.max}명</span></div></button>)}</div></section>}
    <section className="mt"><div className="row between"><h2>많이 더빙한 장면</h2><Link className="sub small" to="/library">모두 보기</Link></div><div className="rail">{hot.map((c) => <ClipCard key={c.id} c={c} />)}</div></section>
    <section className="mt"><h2>둘이서 하기 좋은 장면</h2><div className="rail">{duo.map((c) => <ClipCard key={c.id} c={c} />)}</div></section>
    <footer className="mt small dim row wrap" style={{ gap: 18 }}><Link to="/legal/terms">이용약관</Link><Link to="/legal/privacy">개인정보 안내</Link><Link to="/legal/copyright">저작권·삭제 요청</Link></footer></div>;
}
