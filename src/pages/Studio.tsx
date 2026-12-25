import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { rpc } from '../lib/backend';
import type { ClipCardData } from '../lib/types';
import { ClipCard, Spinner, useApp } from '../components/ui';
export default function Studio() {
  const { me, ready, needProfile, fail } = useApp(), nav = useNavigate(); const [l, setL] = useState<ClipCardData[] | null>(null), [busy, setBusy] = useState(false); useEffect(() => { if (me) rpc('search_clips', { p_owner: me.id, p_sort: 'new', p_limit: 60 }).then(setL).catch((e) => { fail(e); setL([]); }); else if (ready) setL([]); }, [me, ready, fail]);
  const make = async () => { setBusy(true); try { await needProfile(); nav(`/studio/${await rpc<string>('save_pack', { p: { title: '새 더빙 팩', category: 'comedy' } })}`); } catch (e) { fail(e); } setBusy(false); };
  return <div className="page"><div className="row between wrap" style={{ margin: '8px 0 18px' }}><div><h1>더빙 팩 만들기</h1><p className="sub">영상을 올리고 대사를 찍으면 친구들과 바로 더빙할 수 있어요.</p></div><button className="btn sun lg" disabled={busy} onClick={make}>새 팩 만들기</button></div>{!l ? <Spinner /> : l.length ? <div className="grid">{l.map((c) => <ClipCard key={c.id} c={c} showStatus />)}</div> : <div className="empty panel"><h2>아직 만든 팩이 없어요</h2><p>3분 이하, 50MB 이하의 MP4·WebM 영상이면 돼요. 직접 만들었거나 사용 허가를 받은 영상만 올려 주세요.</p></div>}</div>;
}
