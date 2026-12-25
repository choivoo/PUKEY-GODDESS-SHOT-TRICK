import { Component, lazy, StrictMode, Suspense, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '@fontsource/black-han-sans/korean-400.css';
import '@fontsource/black-han-sans/latin-400.css';
import './styles.css';
import { AppProvider, Avatar, Icon, Spinner, useApp } from './components/ui';
import { configured } from './lib/backend';
import Home from './pages/Home';
const Library = lazy(() => import('./pages/Library')), ClipPage = lazy(() => import('./pages/ClipPage')), RoomPage = lazy(() => import('./pages/RoomPage')), Studio = lazy(() => import('./pages/Studio')), Editor = lazy(() => import('./pages/Editor')), Profile = lazy(() => import('./pages/Profile')), MePage = lazy(() => import('./pages/MePage')), Admin = lazy(() => import('./pages/Admin')), Shared = lazy(() => import('./pages/Shared')), Legal = lazy(() => import('./pages/Legal'));

function Shell() {
  const { me } = useApp(), loc = useLocation(), bare = /^\/room\//.test(loc.pathname); useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  const nav: [string, string, string][] = [['/', '홈', 'home'], ['/library', '장면', 'film'], ['/studio', '제작', 'edit'], ['/me', '내 정보', 'user']];
  return <>{!bare && <header className="top"><div><Link to="/" className="logo">K-DUB <b>PARTY</b></Link><nav aria-label="주 메뉴">{nav.map(([to, t]) => <NavLink key={to} to={to} end={to === '/'}>{t}</NavLink>)}{(me?.role === 'admin' || me?.role === 'moderator') && <NavLink to="/admin">운영</NavLink>}</nav>{me && <Link to="/me" className="row right" aria-label="내 정보"><span className="small">{me.nickname}</span><Avatar id={me.avatar} size={36} /></Link>}</div></header>}
    <main><Suspense fallback={<Spinner />}><Routes><Route path="/" element={<Home />} /><Route path="/join/:code" element={<Home />} /><Route path="/library" element={<Library />} /><Route path="/clip/:id" element={<ClipPage />} /><Route path="/room/:id" element={<RoomPage />} /><Route path="/studio" element={<Studio />} /><Route path="/studio/:id" element={<Editor />} /><Route path="/profile/:id" element={<Profile />} /><Route path="/me" element={<MePage />} /><Route path="/admin" element={<Admin />} /><Route path="/v/:id" element={<Shared />} /><Route path="/legal/:doc" element={<Legal />} /><Route path="*" element={<div className="empty"><h1>없는 페이지예요</h1><Link className="btn vio" to="/">홈으로</Link></div>} /></Routes></Suspense></main>
    {!bare && <nav className="tabs" aria-label="하단 메뉴">{nav.map(([to, t, i]) => <NavLink key={to} to={to} end={to === '/'}><Icon n={i} />{t}</NavLink>)}</nav>}</>;
}
class Boundary extends Component<{ children: ReactNode }, { e: boolean }> { state = { e: false }; static getDerivedStateFromError() { return { e: true }; } componentDidCatch(e: Error) { console.error(e); if (/dynamically imported module|Importing a module/.test(e.message) && !sessionStorage.kdubReload) { sessionStorage.kdubReload = '1'; location.reload(); } } render() { return this.state.e ? <div className="empty"><h1>화면을 표시하지 못했어요</h1><p>녹음은 기기에 보관돼 있어요. 새로고침하면 이어서 할 수 있어요.</p><button className="btn vio" onClick={() => location.reload()}>새로고침</button></div> : this.props.children; } }
createRoot(document.getElementById('root')!).render(<StrictMode><Boundary>{configured ? <BrowserRouter><AppProvider><Shell /></AppProvider></BrowserRouter> : <div className="empty"><h1>서버 설정이 필요해요</h1><p>VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY 환경변수를 넣고 다시 빌드하세요.</p></div>}</Boundary></StrictMode>);
if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => { }));
