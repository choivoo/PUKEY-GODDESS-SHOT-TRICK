import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { rpc, sb } from '../lib/backend';
import type { ClipCardData } from '../lib/types';
import { Avatar, ClipCard, IconBtn, ReportModal, Spinner, useApp } from '../components/ui';
export default function Profile() {
  const { id } = useParams(), { me, fail, toast, confirm, needProfile } = useApp(); const [u, setU] = useState<any>(), [l, setL] = useState<ClipCardData[]>([]), [rep, setRep] = useState(false), [blocked, setBlocked] = useState(false);
  useEffect(() => { sb.from('profiles').select('id,nickname,avatar,bio').eq('id', id).maybeSingle().then(({ data }) => setU(data)); rpc('search_clips', { p_owner: id, p_sort: 'new', p_limit: 60 }).then(setL).catch(fail); if (me) sb.from('user_blocks').select('blocked_id').eq('blocked_id', id).then(({ data }) => setBlocked(!!data?.length)); }, [id, me, fail]);
  if (u === undefined) return <Spinner />; if (!u) return <div className="empty"><h1>없는 사용자예요</h1></div>;
  const block = async () => { if (!blocked && !await confirm({ title: `${u.nickname} 님을 차단할까요?`, body: '이 사람의 팩이 보이지 않고, 내 방에 들어올 수 없어요.', yes: '차단하기', danger: true })) return; try { await needProfile(); await rpc('set_block', { p_user: id, p_blocked: !blocked }); setBlocked(!blocked); toast(blocked ? '차단을 풀었어요.' : '차단했어요.'); } catch (e) { fail(e); } };
  return <div className="page"><div className="row" style={{ gap: 16, margin: '10px 0 24px' }}><Avatar id={u.avatar} size={84} /><div className="grow"><h1>{u.nickname}</h1><p className="sub">{u.bio}</p></div>{me?.id !== id && <><button className="btn sm" onClick={block}>{blocked ? '차단 풀기' : '차단'}</button><IconBtn n="flag" label="신고" onClick={() => setRep(true)} /></>}</div><h2>만든 더빙 팩</h2>{l.length ? <div className="grid" style={{ marginTop: 14 }}>{l.map((c) => <ClipCard key={c.id} c={c} />)}</div> : <p className="empty">공개한 팩이 없어요.</p>}{rep && <ReportModal type="user" id={u.id} name={u.nickname} onClose={() => setRep(false)} />}</div>;
}
