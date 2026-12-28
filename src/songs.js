// 전 세계 발매곡 검색: Apple(iTunes)과 Deezer 의 공개 카탈로그. 둘 다 키가 필요 없다.
import { CHIPS } from './audio.js';

let serial = 0;
/** 두 카탈로그 모두 JSONP 를 공식 지원한다(파일로 열어도 동작) */
function jsonp(url, ms = 9000) {
  return new Promise((ok, no) => {
    const name = `dotbeat_cb${++serial}`;
    const s = document.createElement('script');
    const end = (fn, v) => { clearTimeout(timer); s.remove(); window[name] = () => {}; fn(v); };
    const timer = setTimeout(() => end(no, new Error('응답이 없어요')), ms);
    window[name] = (data) => end(ok, data);
    s.onerror = () => end(no, new Error('연결하지 못했어요'));
    s.src = `${url}&callback=${name}`;
    document.head.append(s);
  });
}

const https = (u) => (u || '').replace(/^http:/, 'https:');

function fromApple(r) {
  return {
    src: 'apple', key: `apple:${r.trackId}`, id: String(r.trackId), title: r.trackName, artist: r.artistName,
    art: https(r.artworkUrl30 || r.artworkUrl60), preview: https(r.previewUrl), link: https(r.trackViewUrl),
    full: Math.round((r.trackTimeMillis || 0) / 1000),
  };
}
function fromDeezer(r) {
  return {
    src: 'deezer', key: `deezer:${r.id}`, id: String(r.id), title: r.title, artist: r.artist?.name || '',
    art: https(r.album?.cover_small), preview: https(r.preview), link: https(r.link), full: r.duration || 0,
  };
}

/** 검색어의 문자로 어느 나라 스토어를 볼지 정한다 */
export function storeFor(q) {
  if (/[\u3131-\u318e\uac00-\ud7a3]/.test(q)) return 'KR';
  if (/[\u3040-\u30ff]/.test(q)) return 'JP';
  return 'US';
}

const norm = (s) => s.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
export function merge(...lists) {
  const seen = new Set();
  const out = [];
  for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) {
    for (const l of lists) {
      const s = l[i];
      if (!s || !s.preview || !s.title) continue;
      const k = `${norm(s.title) || s.title}|${norm(s.artist)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(s);
    }
  }
  return out;
}

export async function search(q, page = 0) {
  const e = encodeURIComponent(q);
  const [a, d] = await Promise.allSettled([
    jsonp(`https://itunes.apple.com/search?term=${e}&media=music&entity=song&limit=40&offset=${page * 40}&country=${storeFor(q)}`),
    jsonp(`https://api.deezer.com/search?q=${e}&limit=40&index=${page * 40}&output=jsonp`),
  ]);
  if (a.status === 'rejected' && d.status === 'rejected') throw new Error('음악 카탈로그에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
  return merge(
    (a.value?.results || []).filter((r) => r.kind === 'song').map(fromApple),
    (d.value?.data || []).map(fromDeezer),
  );
}

export async function chartTop() {
  const d = await jsonp('https://api.deezer.com/chart/0/tracks?limit=50&output=jsonp');
  return merge((d.data || []).map(fromDeezer));
}

/** 미리듣기 주소는 시간이 지나면 만료되므로 틀기 직전에 새로 받는다 */
export async function freshPreview(song) {
  try {
    if (song.src === 'deezer') {
      const r = await jsonp(`https://api.deezer.com/track/${song.id}?output=jsonp`);
      if (r.preview) return https(r.preview);
    }
  } catch { /* 가지고 있던 주소로 시도 */ }
  return song.preview;
}

export async function loadPreview(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('이 곡의 미리듣기를 받지 못했어요.');
  return res.arrayBuffer();
}

const PREVIEW_HOSTS = /(^|\.)(apple\.com|mzstatic\.com|dzcdn\.net|deezer\.com)$/;
export function safeUrl(u, hosts = PREVIEW_HOSTS) {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && hosts.test(x.hostname) ? x.href : '';
  } catch { return ''; }
}

export const chipSongs = CHIPS.map((c) => ({
  src: 'chip', key: `chip:${c.id}`, id: c.id, title: c.title, artist: '도트비트 오리지널', art: '', bpm: c.bpm,
}));

export function youtubeId(text) {
  const t = text.trim();
  if (/^[\w-]{11}$/.test(t)) return t;
  try {
    const u = new URL(/^https?:/.test(t) ? t : `https://${t}`);
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.slice(1, 12);
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = u.searchParams.get('v') || (/^\/(embed|shorts|live)\/([\w-]{11})/.exec(u.pathname) || [])[2] || '';
    return /^[\w-]{11}$/.test(id) ? id : '';
  } catch { return ''; }
}
