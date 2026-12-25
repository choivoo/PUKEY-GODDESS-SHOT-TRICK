import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/backend';
import { Avatar, IconBtn, ReportModal, Spinner, useMedia } from '../components/ui';
export default function Shared() {
  const { id } = useParams(); const [v, setV] = useState<any>(), [rep, setRep] = useState(false); useEffect(() => { api('shared', { video_id: id }).then(setV).catch(() => setV(null)); }, [id]); const poster = useMedia(v?.poster_path?.startsWith('site:') ? v.poster_path : '');
  if (v === undefined) return <Spinner />; if (!v) return <div className="empty"><h1>볼 수 없는 영상이에요</h1><p>공유 동의가 철회됐거나 보관 기간이 지났어요.</p><Link to="/" className="btn sun">나도 더빙하기</Link></div>;
  return <div className="page" style={{ maxWidth: 900 }}><div className="player"><video src={v.url} poster={poster || undefined} controls playsInline /></div><div className="row between" style={{ margin: '16px 0 6px' }}><h1>{v.title}</h1><IconBtn n="flag" label="신고" onClick={() => setRep(true)} /></div><div className="row wrap" style={{ gap: 14 }}>{v.cast?.map((c: any, i: number) => <span className="row small" key={i}><Avatar id={c.avatar} size={30} />{c.nickname}<span className="dim">{c.character}</span></span>)}</div><Link to={`/clip/${v.clip_id}`} className="btn sun lg mt">이 장면 나도 더빙하기</Link>{rep && <ReportModal type="video" id={id!} name={v.title} onClose={() => setRep(false)} />}</div>;
}
