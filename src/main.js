import { Stage, castSprite } from './stage.js';
import { CAST, INK, dotText } from './sprites.js';
import { Game } from './game.js';
import { audio, analyzeBuffer, BufferTrack, blip, decode, renderChip, volumes } from './audio.js';
import { search, chartTop, freshPreview, loadPreview, chipSongs, youtubeId } from './songs.js';
import { YouTubeTrack } from './youtube.js';
import { buildChart, DIFFS, STYLES, gridSlots, hash, levelOf, tapTempo } from './chart.js';
import { rankOf } from './judge.js';
import { Room, cleanCode, MAX_PLAYERS } from './net.js';
import { save, persist, remember } from './store.js';

const $ = (id) => document.getElementById(id);
const canvas = $('screen');
const ui = $('ui');
const video = $('video');
const stage = new Stage();
const online = location.protocol.startsWith('http');
// Netlify 무료 배포는 오른쪽 아래에 배지를 띄운다. 터치를 가리지 않게 그만큼 비워둔다(CSS px)
const FOOT = location.hostname.endsWith('.netlify.app') || (DEBUG && location.hash === '#foot') ? 62 : 0;
ui.style.setProperty('--foot', `${FOOT}px`);

let game = null;
let room = null;
let screen = ''; // 지금 화면 이름
let ticket = 0; // 화면이 바뀌면 이전 화면의 비동기 작업을 버린다
let videoSpot = null; // 유튜브 영상을 놓을 자리(CSS px)

if (!save.name) { save.name = `도트${Math.floor(Math.random() * 900 + 100)}`; save.cast = CAST[Math.floor(Math.random() * CAST.length)].id; persist(); }

/* ---------- 도우미 ---------- */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}
const btn = (label, onclick, cls = '', props = {}) => h('button', { class: `btn ${cls}`, type: 'button', onclick: (e) => { audio(); blip(cls.includes('back') ? 'back' : 'ui'); onclick(e); }, ...props }, label);
function show(name, ...kids) {
  screen = name;
  ui.replaceChildren(...kids);
  return ++ticket;
}
let toastTimer;
function toast(msg) {
  $('toast').textContent = msg;
  $('toast').className = 'on';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').className = ''; }, 4200);
}
const avatar = (cast) => { const c = h('canvas', { width: 32, height: 33 }); c.getContext('2d').drawImage(castSprite(cast), 0, 0); return c; };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function art(song, cls = 'art') {
  if (!song.art) { const c = avatar(CAST[hash(song.key || song.title) % CAST.length].id); c.className = cls; return c; }
  return h('img', { class: cls, src: song.art, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror: (e) => e.target.replaceWith(h('div', { class: cls })) });
}
const sourceName = { apple: 'Apple Music', deezer: 'Deezer', youtube: 'YouTube', chip: '내장곡', file: '내 파일' };

/* ---------- 화면 크기와 그리기 루프 ---------- */
let scale = 1;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const w = innerWidth * dpr;
  const hh = innerHeight * dpr;
  scale = Math.max(1, Math.floor(Math.min(w / 230, hh / 250)));
  canvas.width = Math.ceil(w / scale);
  canvas.height = Math.ceil(hh / scale);
  canvas.style.width = `${(canvas.width * scale) / dpr}px`;
  canvas.style.height = `${(canvas.height * scale) / dpr}px`;
  placeVideo();
}
addEventListener('resize', resize);

function placeVideo() {
  if (!videoSpot) { video.className = ''; return; }
  const r = videoSpot();
  video.className = 'on';
  Object.assign(video.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  ui.style.setProperty('--vh', `${r.h}px`);
}
/** 플레이 중 영상 자리. 유튜브 규칙상 200px 이상으로 가리지 않고 보여준다 */
function playVideoRect() {
  if (innerWidth > innerHeight) {
    const w = Math.round(Math.min(520, Math.max(220, innerWidth * 0.3)));
    return { x: 0, y: 0, w, h: Math.max(200, Math.round((w * 9) / 16)) };
  }
  return { x: 0, y: 0, w: innerWidth, h: Math.max(200, Math.round(Math.min(innerHeight * 0.3, (innerWidth * 9) / 16))) };
}
function playArea(withVideo) {
  return (W, full) => {
    const H = full - Math.ceil((FOOT * full) / innerHeight);
    if (!withVideo) return { x: 0, y: 0, w: W, h: H };
    const r = playVideoRect();
    const k = W / innerWidth;
    if (innerWidth > innerHeight) { const x = Math.ceil(r.w * k); return { x, y: 0, w: W - x, h: H }; }
    const y = Math.ceil(r.h * k);
    return { x: 0, y, w: W, h: H - y, short: true };
  };
}

let last = performance.now();
let idleBeat = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (game) game.frame(dt);
  else {
    idleBeat += dt * 1.9;
    stage.update(dt, idleBeat);
    drawIdle();
    if (videoSpot) placeVideo();
  }
  requestAnimationFrame(loop);
}
function drawIdle() {
  const ctx = canvas.getContext('2d');
  const { width: W, height: H } = canvas;
  ctx.imageSmoothingEnabled = false;
  stage.w = W; stage.h = H;
  stage.drawSky(ctx);
  const wide = W > H;
  const floor = Math.round(H * (wide ? 0.6 : 0.52));
  const home = screen === 'home';
  // 가로로 눕힌 폰에서는 메뉴가 오른쪽에 오므로 무대를 왼쪽으로 민다
  const w = home && wide && innerHeight <= 480 ? W - Math.round((370 * W) / innerWidth) : W;
  const logo = home ? logoArt(w, H, wide) : null;
  stage.drawStage(ctx, { x: 0, w, floor, top: logo ? logo.bottom + 6 : Math.round(H * 0.15) }, idleBeat);
  ctx.fillStyle = 'rgba(20,16,38,.55)';
  ctx.fillRect(0, floor + 7, W, H);
  stage.drawCrowd(ctx, floor + 26, idleBeat);
  ctx.fillStyle = '#1b1836';
  ctx.fillRect(0, floor + 38, W, H);
  if (logo) logo.draw(ctx);
}
function logoArt(W, H, wide) {
  const lines = wide ? ['DOT BEAT'] : ['DOT', 'BEAT'];
  const size = Math.max(2, Math.floor(wide ? Math.min((W * 0.6) / 48, H / 45) : (W * 0.62) / 24));
  const y0 = Math.round(H * (wide ? 0.05 : 0.06));
  const lh = size * 8 + 2;
  return {
    bottom: y0 + lines.length * lh,
    draw(ctx) {
      lines.forEach((t, i) => {
        const c = dotText(t, { size, color: i || wide ? '#ffd84f' : '#ffffff', shade: i || wide ? '#ff8a3d' : '#5ff0c0', outline: INK });
        // 글자가 박자에 맞춰 한 점씩 튄다
        const hop = stage.pulse > 0.7 ? 1 : 0;
        ctx.drawImage(c, Math.round((W - c.width) / 2), y0 + i * lh - hop);
      });
    },
  };
}

/* ---------- 첫 화면 ---------- */
function home() {
  closeVideo();
  stage.setMood(0);
  stage.setCast([...new Set([CAST.find((c) => c.id !== save.cast).id, save.cast, [...CAST].reverse().find((c) => c.id !== save.cast).id])]);
  show('home', h('div', { class: 'home' },
    btn('노래 고르기', () => songs(), 'main big'),
    h('div', { class: 'row tight' },
      btn('친구방 만들기', makeRoom, 'pink grow'),
      btn('코드로 들어가기', () => joinForm(), 'grow')),
    h('div', { class: 'row tight' },
      h('button', { class: 'btn grow row tight', type: 'button', onclick: () => { audio(); blip('ui'); profile(); } }, h('span', { class: 'grow cut' }, `${save.name} · ${CAST.find((c) => c.id === save.cast).name}`)),
      btn('설정', settings)),
  ));
}

function profile() {
  const name = h('input', { type: 'text', maxLength: 12, value: save.name, 'aria-label': '닉네임' });
  const cast = h('div', { class: 'pick cast' }, CAST.map((c) => h('button', {
    type: 'button', 'aria-pressed': String(c.id === save.cast),
    onclick: (e) => { blip('ui'); save.cast = c.id; [...cast.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); },
  }, avatar(c.id), c.name)));
  show('profile', h('div', { class: 'pop panel px' },
    h('label', {}, '닉네임', name),
    h('div', {}, '무대에 설 캐릭터', cast),
    btn('좋아요', () => { save.name = name.value.trim() || save.name; persist(); home(); }, 'main')));
}

function settings() {
  const slider = (label, key, min, max, unit, tip) => {
    const val = h('span', {}, `${save[key]}${unit}`);
    return h('label', {}, h('div', { class: 'row' }, h('span', { class: 'grow' }, label), val),
      h('input', { type: 'range', min, max, value: save[key], oninput: (e) => { save[key] = +e.target.value; val.textContent = `${save[key]}${unit}`; volumes(); persist(); } }),
      tip && h('div', { class: 'dim' }, tip));
  };
  show('settings', h('div', { class: 'pop panel px' },
    slider('노트 속도', 'speed', 1, 10, ''),
    slider('판정 맞춤', 'offset', -200, 300, 'ms', '노래보다 노트가 늦게 느껴지면 줄이고, 빠르게 느껴지면 늘리세요. 한 판 끝나면 자동으로 맞출 수도 있어요.'),
    slider('음악 크기', 'music', 0, 100, ''),
    slider('효과음 크기', 'sfx', 0, 100, ''),
    h('div', { class: 'dim' }, '키보드: 라이브 S D F J K L · 타일 D F J K · 멈춤 Esc'),
    h('div', { class: 'dim' }, 'Pixel Core 엔진(ISC) · Galmuri 글꼴(OFL) · PeerJS(MIT)'),
    btn('닫기', home, 'main')));
}

/* ---------- 노래 고르기 ---------- */
const TABS = [['find', '검색'], ['yt', '유튜브'], ['file', '내 파일'], ['chip', '내장곡']];
let tab = 'find';
let found = { q: '', list: null, page: 0, more: false };
const CHIPS_Q = ['K-POP', 'J-POP', '보컬로이드', '애니메이션 OST', 'IU', 'YOASOBI', 'NewJeans', 'Taylor Swift', 'EDM', 'classical piano'];

function songs(next) {
  closeVideo();
  if (next) tab = next;
  const body = h('div', { class: 'panel px scroll' });
  const t = show('songs', h('div', { class: 'sheet' },
    h('div', { class: 'row tight' }, btn('뒤로', () => (room ? roomScreen() : home()), 'back'), h('h2', { class: 'grow cut' }, room ? '같이 할 노래' : '노래 고르기')),
    h('div', { class: 'tabs px', role: 'tablist' }, TABS.map(([id, name]) => h('button', { role: 'tab', type: 'button', 'aria-selected': String(id === tab), onclick: () => { blip('ui'); songs(id); } }, name))),
    tab === 'find' ? findBar(body) : null,
    body));
  if (tab === 'find') {
    if (found.list) listSongs(body);
    else {
      body.replaceChildren(loading('지금 인기 있는 노래를 불러오는 중'));
      chartTop().then((l) => { if (t === ticket) { found = { q: '', list: l, page: 0, more: false }; listSongs(body); } })
        .catch(() => { if (t === ticket) body.replaceChildren(h('p', { class: 'dim' }, '노래 이름이나 가수를 검색해 보세요.')); });
    }
  } else if (tab === 'yt') ytTab(body);
  else if (tab === 'file') fileTab(body);
  else body.replaceChildren(...chipSongs.map(songRow));
}
function findBar(body) {
  const input = h('input', { type: 'search', placeholder: '노래 제목, 가수', value: found.q, enterKeyHint: 'search', 'aria-label': '노래 검색' });
  const run = async (q, page = 0) => {
    if (!q.trim()) return;
    const t = ticket;
    if (!page) body.replaceChildren(loading(`"${q}" 찾는 중`));
    try {
      const list = await search(q.trim(), page);
      if (t !== ticket) return;
      found = { q, page, list: page ? [...found.list, ...list.filter((s) => !found.list.some((o) => o.key === s.key))] : list, more: list.length > 10 };
      listSongs(body, () => run(q, page + 1));
    } catch (e) { if (t === ticket) body.replaceChildren(h('p', {}, e.message)); }
  };
  findBar.run = run;
  return h('div', {}, h('form', { class: 'row tight', onsubmit: (e) => { e.preventDefault(); audio(); input.blur(); run(input.value); } }, h('div', { class: 'grow' }, input), btn('찾기', () => {}, 'main', { type: 'submit' })),
    h('div', { class: 'chips' }, CHIPS_Q.map((q) => h('button', { type: 'button', onclick: () => { blip('ui'); input.value = q; run(q); } }, q))));
}
function listSongs(body) {
  const { list, q, more, page } = found;
  if (!list.length) { body.replaceChildren(h('p', {}, `"${q}" 결과가 없어요. 철자를 바꾸거나, 유튜브 탭에 영상 주소를 붙여넣어 보세요.`)); return; }
  const recent = !q ? save.recent.filter((s) => s.src !== 'chip').slice(0, 5) : [];
  body.replaceChildren(
    ...(recent.length ? [h('p', { class: 'dim' }, '최근에 한 노래'), ...recent.map(songRow)] : []),
    h('p', { class: 'dim' }, q ? `"${q}"` : '지금 세계 인기곡'),
    ...list.map(songRow),
    ...(more ? [btn('더 보기', (e) => { e.target.disabled = true; findBar.run(q, page + 1); })] : []));
}
function songRow(song) {
  const best = Object.entries(save.best).filter(([k]) => k.startsWith(`${song.key}|`)).reduce((a, [, v]) => Math.max(a, v), 0);
  return h('button', { class: 'song', type: 'button', onclick: () => { audio(); blip('ui'); if (song.src === 'youtube') ytSync(song); else detail(song); } },
    art(song),
    h('div', { class: 'grow' }, h('div', { class: 'cut' }, song.title), h('div', { class: 'dim cut' }, song.artist)),
    best ? h('span', { class: 'tag' }, rankOf(best)) : null,
    song.full ? h('span', { class: 'dim' }, mmss(song.full)) : null);
}
const loading = (msg) => h('div', {}, h('p', {}, msg), h('div', { class: 'spin', style: 'margin-top:9px' }));

function ytTab(body, hintSong) {
  const input = h('input', { type: 'text', placeholder: 'https://youtu.be/...', 'aria-label': '유튜브 주소' });
  const go = () => {
    const id = youtubeId(input.value);
    if (!id) { toast('유튜브 영상 주소를 붙여넣어 주세요.'); return; }
    ytSync({ src: 'youtube', key: `youtube:${id}`, id, title: hintSong?.title || '유튜브 영상', artist: hintSong?.artist || '', art: `https://i.ytimg.com/vi/${id}/default.jpg`, bpmHint: hintSong?.analysis?.bpm });
  };
  const q = hintSong ? `${hintSong.artist} ${hintSong.title}` : '';
  const recent = save.recent.filter((s) => s.src === 'youtube');
  body.replaceChildren(...[
    h('p', {}, hintSong ? `"${hintSong.title}" 전체 곡으로 하기` : '유튜브에 있는 노래는 처음부터 끝까지 할 수 있어요.'),
    !online && h('p', { style: 'color:var(--pink)' }, '파일로 열었을 때는 유튜브가 막혀요. 게임 인터넷 주소로 접속해 주세요.'),
    h('p', { style: 'margin:9px 0' }, h('a', { href: `https://www.youtube.com/results?search_query=${encodeURIComponent(q || '노래')}`, target: '_blank', rel: 'noopener' }, q ? `1. 유튜브에서 "${q}" 찾기` : '1. 유튜브에서 노래 찾기')),
    h('p', {}, '2. 영상 주소를 복사해서 붙여넣기'),
    h('form', { class: 'row tight', style: 'margin:9px 0 18px', onsubmit: (e) => { e.preventDefault(); audio(); go(); } }, h('div', { class: 'grow' }, input), btn('열기', () => {}, 'main', { type: 'submit' })),
    recent.length ? h('p', { class: 'dim' }, '최근에 한 영상') : null,
    ...recent.map(songRow),
  ].filter(Boolean));
}
function fileTab(body) {
  const pick = h('input', { type: 'file', accept: 'audio/*,video/mp4,.mp3,.m4a,.flac,.ogg,.wav', hidden: true, onchange: () => {
    const f = pick.files[0];
    if (f) detail({ src: 'file', key: `file:${f.name}:${f.size}`, id: f.name, title: f.name.replace(/\.[^.]+$/, ''), artist: '내 파일', art: '', file: f });
  } });
  body.replaceChildren(
    h('p', {}, '가지고 있는 음악 파일로 전체 곡을 플레이해요. 파일은 이 기기 밖으로 나가지 않아요.'),
    room ? h('p', { style: 'color:var(--pink);margin:9px 0' }, '친구에게 음악 파일을 보낼 수는 없어서, 친구방에서는 검색이나 유튜브 노래만 돼요.') : h('div', { style: 'margin-top:15px' }, pick, btn('파일 고르기', () => pick.click(), 'main')));
}

/* ---------- 곡 준비 ---------- */
async function prepare(song) {
  if (song.buffer) return;
  if (song.src === 'chip') { song.buffer = await renderChip(song.id); return; }
  let bytes;
  if (song.src === 'file') bytes = await song.file.arrayBuffer();
  else {
    try {
      song.preview = await freshPreview(song);
      bytes = await loadPreview(song.preview);
    } catch { throw new Error('이 곡의 소리를 받지 못했어요. 다른 곡을 고르거나 유튜브로 해보세요.'); }
  }
  try { song.buffer = await decode(bytes); } catch { throw new Error('이 브라우저가 읽지 못하는 음악 형식이에요.'); }
}
function packFor(song, diff, style) {
  const a = song.analysis;
  const seed = hash(song.key);
  const notes = buildChart({ slots: a.slots, bpm: a.bpm, diff, style, seed });
  const { src, key, id, title, artist, preview, link } = song;
  return { song: { src, key, id, title, artist, art: song.art, preview, link }, diff, style, notes, bpm: a.bpm, offset: a.offset, level: levelOf(notes) };
}
function options(song, onchange) {
  const group = (items, key) => {
    const g = h('div', { class: 'pick' }, items.map(([id, ...label]) => h('button', {
      type: 'button', 'aria-pressed': String(save[key] === id),
      onclick: (e) => { blip('ui'); save[key] = id; persist(); [...g.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); if (key === 'style') onchange(); },
    }, label.map((l) => h('div', {}, l)))));
    return g;
  };
  return h('div', { style: 'display:grid;gap:9px' },
    group(Object.entries(STYLES).map(([id, s]) => [id, s.name, s.desc]), 'style'),
    group(Object.entries(DIFFS).map(([id, d]) => [id, d.name, `Lv.${song.levels[save.style][id]}`]), 'diff'));
}
function levels(song) {
  song.levels = {};
  for (const style of Object.keys(STYLES)) {
    song.levels[style] = {};
    for (const diff of Object.keys(DIFFS)) song.levels[style][diff] = packFor(song, diff, style).level;
  }
}

async function detail(song) {
  const head = (extra) => h('div', { class: 'row tight' }, art(song, 'art big'), h('div', { class: 'grow' }, h('div', {}, song.title), h('div', { class: 'dim' }, song.artist), extra));
  const box = h('div', { class: 'pop panel px' }, head(), loading('노래를 듣고 채보를 만드는 중'), btn('뒤로', () => songs(), 'back'));
  const t = show('detail', box);
  try {
    await prepare(song);
    song.analysis ||= await analyzeBuffer(song.buffer, song.bpm ? { bpm: song.bpm, offset: 0 } : null);
  } catch (e) {
    if (t === ticket) box.replaceChildren(head(), h('p', {}, e.message), btn('뒤로', () => songs(), 'back'));
    return;
  }
  if (t !== ticket) return;
  if (!packFor(song, 'easy', save.style).notes.length) { box.replaceChildren(head(), h('p', {}, '박자를 찾지 못했어요. 소리가 거의 없는 파일 같아요.'), btn('뒤로', () => songs(), 'back')); return; }
  levels(song);
  const catalog = song.src === 'apple' || song.src === 'deezer';
  const draw = () => box.replaceChildren(...[
    head(h('div', { class: 'dim' }, `BPM ${Math.round(song.analysis.bpm)} · ${mmss(song.buffer.duration)}${catalog ? ' 미리듣기' : ''}`)),
    options(song, draw),
    startButtons(song, () => new BufferTrack(song.buffer)),
    catalog && h('div', { class: 'row' }, btn('전체 곡으로 하기 (유튜브)', () => { songs('yt'); ytTab(ui.querySelector('.scroll'), song); }), h('a', { href: song.link, target: '_blank', rel: 'noopener' }, `${sourceName[song.src]}에서 듣기`)),
    btn('뒤로', () => songs(), 'back'),
  ].filter(Boolean));
  draw();
}
function startButtons(song, track) {
  const start = (auto) => {
    const pack = packFor(song, save.diff, save.style);
    remember(song);
    if (room) roomStart(pack, track());
    else play(pack, track(), { auto });
  };
  return h('div', { class: 'row tight' }, btn(room ? '이 노래로 시작' : '시작', () => start(false), 'main big grow'), !room && btn('구경', () => start(true)));
}

/* ---------- 유튜브 박자 맞추기 ---------- */
let yt = null;
function closeVideo() {
  if (yt && !game) { yt.stop(); yt = null; }
  if (!game) { videoSpot = null; placeVideo(); }
}
async function ytSync(song) {
  closeVideo();
  const hole = h('div', { class: 'vidhole' });
  const area = h('div', { style: 'display:grid;gap:12px' }, loading('유튜브를 여는 중'));
  const t = show('sync', h('div', { class: 'pop panel px' }, hole, area, btn('뒤로', () => songs('yt'), 'back')));
  videoSpot = () => { const r = hole.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  ui.querySelector('.pop').addEventListener('scroll', placeVideo);
  placeVideo();
  const track = new YouTubeTrack(video);
  yt = track;
  track.onError = (e) => { if (t === ticket) area.replaceChildren(h('p', {}, e.message)); };
  try { await track.load(song.id); } catch (e) { if (t === ticket) area.replaceChildren(h('p', {}, e.message)); return; }
  if (t !== ticket) return;
  if (track.title) { song.title = track.title; song.artist = track.author; }
  let taps = [];
  let tempo = save.tempo[song.id] || null;
  let bpmFix = song.bpmHint || null;

  const ready = () => {
    const duration = track.duration;
    if (!duration) { toast('영상을 한 번 재생해 주세요.'); return; }
    if (duration > 900) { toast('15분보다 긴 영상은 할 수 없어요.'); return; }
    song.analysis = { ...tempo, duration, slots: gridSlots({ ...tempo, duration, seed: hash(song.key) }) };
    levels(song);
    track.pause();
    const draw = () => {
      area.replaceChildren(
        h('div', {}, h('div', { class: 'cut' }, song.title), h('div', { class: 'dim' }, `BPM ${tempo.bpm} · ${mmss(duration)}`)),
        options(song, draw),
        startButtons(song, () => { yt = null; return track; }),
        btn('박자 다시 맞추기', tapping));
      placeVideo();
    };
    draw();
  };
  const tapping = () => {
    taps = [];
    const num = h('h2', {}, '0');
    const info = h('div', {}, '노래를 틀고, 박자에 맞춰 여기를 누르세요');
    const zone = h('button', { class: 'tapzone', type: 'button' }, h('div', {}, num, info));
    const done = btn('이 박자로 하기', () => {
      save.tempo[song.id] = { bpm: tempo.bpm, offset: tempo.offset };
      persist();
      ready();
    }, 'main', { disabled: true });
    const bpmRow = h('div', { class: 'row' });
    const compute = () => {
      const got = tapTempo(taps, bpmFix);
      num.textContent = got ? got.count : taps.length;
      if (!got) return;
      tempo = got;
      const need = bpmFix ? 8 : 16; // BPM 까지 알아내려면 더 많이 눌러야 한다
      info.textContent = got.count < need ? `좋아요, 계속! (${need - got.count}번 더)` : got.tight > 0.8 ? '딱 맞아요! 더 누르면 더 정확해져요' : '박자가 흔들려요. 조금 더 눌러 주세요';
      done.disabled = got.count < need;
      bpmRow.replaceChildren(h('span', { class: 'grow' }, `BPM ${got.bpm}`),
        btn('-1', () => { bpmFix = tempo.bpm - 1; compute(); }), btn('+1', () => { bpmFix = tempo.bpm + 1; compute(); }));
    };
    const tap = () => {
      if (track.state !== 'play') { audio(); track.resume(); return; }
      taps.push(track.now() - save.offset / 1000);
      compute();
      zone.classList.add('hit');
      setTimeout(() => zone.classList.remove('hit'), 70);
    };
    zone.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
    const key = (e) => {
      if (t !== ticket || !zone.isConnected) { removeEventListener('keydown', key); return; }
      if (e.code === 'Space' && !e.repeat) { e.preventDefault(); tap(); }
    };
    addEventListener('keydown', key);
    const poll = () => { if (t !== ticket || !zone.isConnected) return; track.now(); requestAnimationFrame(poll); };
    poll();
    area.replaceChildren(h('div', { class: 'cut' }, song.title), zone, bpmRow, h('div', { class: 'dim' }, '스페이스바로도 돼요. 이 영상은 다음부터 바로 시작할 수 있어요.'), done);
    placeVideo();
  };
  if (tempo) {
    // 길이는 재생을 시작해야 알 수 있는 경우가 있다
    if (track.duration) ready();
    else { area.replaceChildren(loading('영상을 재생하면 준비가 끝나요')); track.resume(); const wait = setInterval(() => { if (t !== ticket) clearInterval(wait); else if (track.duration) { clearInterval(wait); ready(); } }, 200); }
  } else tapping();
}

/* ---------- 플레이 ---------- */
function play(pack, track, { auto = false } = {}) {
  const isVideo = track instanceof YouTubeTrack;
  const inRoom = !!room;
  stage.setMood(hash(pack.song.key));
  const cast = inRoom ? room.list.map((p) => p.cast) : [CAST.find((c) => c.id !== save.cast).id, save.cast, [...CAST].reverse().find((c) => c.id !== save.cast).id];
  stage.setCast(cast);
  stage.lastBeat = -1;
  videoSpot = isVideo ? playVideoRect : null;
  const exit = () => { if (!game) return; game.destroy(); game = null; videoSpot = null; placeVideo(); };
  const leaveTo = (fn) => { exit(); fn(); };
  const live = h('div', { class: 'live' });
  const hud = h('div', { class: 'hud' },
    h('div', { class: 'name' }, h('div', { class: 'cut' }, pack.song.title), h('div', { class: 'dim cut' }, `${DIFFS[pack.diff].name} Lv.${pack.level}`)),
    btn('II', () => pause(), '', { 'aria-label': '멈춤' }));
  const t = show('play', hud, inRoom ? live : '');
  const moveHud = () => {
    const portrait = isVideo && innerWidth <= innerHeight;
    hud.style.top = portrait ? `${playVideoRect().h + 8}px` : '';
    live.style.top = portrait ? `${playVideoRect().h + 72}px` : '';
  };
  moveHud();
  placeVideo();
  audio();

  let pausePop = null;
  const resume = () => { pausePop?.remove(); pausePop = null; if (game?.paused) { game.paused = false; track.resume(); } };
  const pause = () => {
    if (!game || game.over || pausePop) { if (pausePop) resume(); return; }
    // 친구와 할 때는 나만 멈출 수 없다
    if (!inRoom) { game.paused = true; track.pause(); }
    pausePop = h('div', { class: 'pop panel px', style: isVideo && innerWidth <= innerHeight ? `margin-top:${playVideoRect().h + 60}px` : '' },
      h('h2', {}, inRoom ? '나갈까요?' : '멈춤'),
      btn(inRoom ? '계속 하기' : '이어서 하기', resume, 'main'),
      !inRoom && btn('처음부터', () => { const again = isVideo ? track : new BufferTrack(track.buffer); if (isVideo) { game.off.forEach((f) => f()); game = null; } else exit(); play(pack, again, { auto }); }),
      btn(inRoom ? '방에서 나가기' : '그만하기', () => leaveTo(inRoom ? quitRoom : () => songs()), 'back'));
    ui.append(pausePop);
  };

  game = new Game({
    canvas, stage, track, auto,
    pack: { ...pack, bpmOffset: pack.offset },
    area: playArea(isVideo),
    onLive: (score, combo) => { if (inRoom && room) room.live(score, combo); },
    onEnd: (result) => {
      if (inRoom && room) room.finish(result.score, 0);
      setTimeout(() => { if (t !== ticket) return; exit(); results(pack, result, { auto, track }); }, result.failed ? 400 : 900);
    },
  });
  if (inRoom) game.me = Math.max(0, room.list.findIndex((p) => p.id === room.id));
  play.pause = pause;
  play.moveHud = moveHud;
  play.drawLive = () => {
    if (!inRoom || !room) return;
    live.replaceChildren(...room.list.sort((a, b) => (b.score || 0) - (a.score || 0)).map((p) => h('div', { class: p.id === room.id ? 'me' : '' }, h('span', { class: 'cut' }, p.name), h('span', {}, String(p.score || 0)))));
  };
  play.drawLive();
  if (isVideo) {
    track.onEnd = () => game?.end();
    track.onError = (e) => { toast(e.message); leaveTo(() => (inRoom ? roomScreen() : songs())); };
    track.start();
    setTimeout(() => { if (game && t === ticket && !game.paused && track.state !== 'play') toast('영상을 눌러 재생해 주세요.'); }, 3500);
  } else {
    lastBuffer = { key: pack.song.key, buffer: track.buffer };
    track.start(3);
  }
}
addEventListener('resize', () => { if (game) play.moveHud?.(); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' && game) play.pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !room && !game.paused && !game.over) play.pause(); });

/* ---------- 결과 ---------- */
function results(pack, r, { auto }) {
  const key = `${pack.song.key}|${pack.style}|${pack.diff}`;
  const old = save.best[key] || 0;
  const record = !auto && r.score > old;
  if (record) { save.best[key] = r.score; persist(); }
  if (!r.failed) stage.cast.forEach((_, i) => stage.cheer(i, 160));
  const drift = Math.round(r.drift * 1000);
  const fix = !auto && Math.abs(drift) >= 12 ? btn(`내 타이밍이 ${Math.abs(drift)}ms ${drift > 0 ? '늦어요' : '빨라요'} · 판정 맞추기`, (e) => {
    save.offset = Math.max(-200, Math.min(300, save.offset + drift)); persist(); e.target.disabled = true; toast(`판정 맞춤 ${save.offset}ms`);
  }) : null;
  const ranks = h('div', { class: 'players', style: 'grid-template-columns:1fr' });
  results.draw = () => {
    if (!room) return;
    ranks.replaceChildren(...room.list.sort((a, b) => (b.score || 0) - (a.score || 0)).map((p, i) => h('div', { class: `player ${p.id === room.id ? 'me' : ''}` },
      h('span', { class: 'tag' }, `${i + 1}위`), avatar(p.cast), h('span', { class: 'grow cut' }, p.name), h('span', {}, p.done ? String(p.score) : p.out ? '못 들음' : '연주 중'))));
  };
  results.draw();
  show('results', h('div', { class: 'pop panel px' },
    h('div', { class: 'row tight' }, h('div', { class: 'rank' }, r.rank), h('div', { class: 'grow' },
      h('div', { class: 'cut' }, pack.song.title), h('div', { class: 'dim' }, `${DIFFS[pack.diff].name} · ${STYLES[pack.style].name}`),
      h('h2', {}, String(r.score)),
      h('div', { style: `color:var(--${r.failed && !auto ? 'pink' : 'mint'})` }, auto ? '구경 모드' : r.fullCombo ? (r.count.perfect === r.total ? '올 퍼펙트!' : '풀 콤보!') : r.failed ? '체력이 바닥났어요' : record ? '새 기록!' : `최고 ${old}`))),
    h('div', { class: 'stats' }, [['PERFECT', r.count.perfect], ['GREAT', r.count.great], ['GOOD', r.count.good], ['MISS', r.count.miss]].map(([k, v]) => h('div', {}, k, h('b', {}, String(v))))),
    h('div', { class: 'dim' }, `최대 콤보 ${r.maxCombo} / ${r.total}`),
    room ? ranks : null, fix,
    room ? btn('방으로', roomScreen, 'main')
      : h('div', { class: 'row tight' }, btn('다시', () => again(pack), 'main grow'), btn('다른 노래', () => songs(), 'grow'))));
}
let lastBuffer = null;
function again(pack) {
  if (pack.song.src === 'youtube') { ytSync({ ...pack.song }); return; }
  play(pack, new BufferTrack(lastBuffer.buffer));
}

/* ---------- 친구방 ---------- */
function wire(r) {
  r.addEventListener('roster', () => { if (screen === 'room') roomScreen(); play.drawLive?.(); if (screen === 'results') results.draw?.(); });
  r.addEventListener('live', () => { play.drawLive?.(); });
  r.addEventListener('gone', () => { if (room === r) { if (game) { game.destroy(); game = null; } room = null; videoSpot = null; home(); toast('방장이 나가서 방이 닫혔어요.'); } });
  r.addEventListener('load', (e) => guestLoad(e.detail));
}
async function makeRoom() {
  const t = show('wait', h('div', { class: 'pop panel px' }, loading('방을 만드는 중')));
  const r = new Room(save);
  try { await r.create(); } catch (e) { r.leave(); if (t === ticket) { home(); toast(e.message); } return; }
  if (t !== ticket) { r.leave(); return; }
  room = r; wire(r); roomScreen();
}
function joinForm(code = '') {
  const input = h('input', { type: 'text', maxLength: 5, value: code, placeholder: 'ABCDE', autocapitalize: 'characters', autocomplete: 'off', 'aria-label': '방 코드', style: 'font-size:30px;text-align:center;text-transform:uppercase' });
  show('join', h('form', { class: 'pop panel px', onsubmit: (e) => { e.preventDefault(); audio(); joinRoom(input.value); } },
    h('div', {}, '친구가 알려준 다섯 글자'), input, btn('들어가기', () => {}, 'main', { type: 'submit' }), btn('뒤로', home, 'back')));
  if (!code) input.focus();
}
async function joinRoom(raw) {
  const code = cleanCode(raw);
  if (code.length !== 5) { toast('방 코드는 영어 다섯 글자예요.'); return; }
  const t = show('wait', h('div', { class: 'pop panel px' }, loading(`${code} 방에 들어가는 중`)));
  const r = new Room(save);
  try { await r.join(code); } catch (e) { r.leave(); if (t === ticket) { joinForm(code); toast(e.message); } return; }
  if (t !== ticket) { r.leave(); return; }
  room = r; wire(r); roomScreen();
}
function quitRoom() { room?.leave(); room = null; if (online) history.replaceState(null, '', location.pathname); home(); }
function roomScreen() {
  closeVideo();
  if (!room) { home(); return; }
  const link = online ? `${location.origin}${location.pathname}?room=${room.code}` : '';
  stage.setCast(room.list.map((p) => p.cast));
  show('room', h('div', { class: 'pop panel px' },
    h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'dim' }, '방 코드'), h('div', { class: 'code' }, room.code)),
      btn('친구 부르기', async () => {
        const text = `도트비트 같이 하자! 방 코드 ${room.code}`;
        try {
          if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share(link ? { text, url: link } : { text });
          else { await navigator.clipboard.writeText(link || room.code); toast(link ? '초대 주소를 복사했어요.' : '방 코드를 복사했어요.'); }
        } catch (e) { if (e.name !== 'AbortError') toast(link || room.code); }
      }, 'pink')),
    h('div', { class: 'players' }, room.list.map((p) => h('div', { class: `player ${p.id === room.id ? 'me' : ''}` }, avatar(p.cast), h('span', { class: 'grow cut' }, p.name), p.host ? h('span', { class: 'tag' }, '방장') : null))),
    h('div', { class: 'dim' }, `${room.players.size}/${MAX_PLAYERS}명 · ${room.host ? '노래를 고르면 모두 같이 시작해요.' : '방장이 노래를 고르고 있어요.'}`),
    room.host ? btn('노래 고르기', () => songs(), 'main big') : null,
    btn('나가기', quitRoom, 'back')));
}
function waitScreen(pack, msg) {
  return show('wait', h('div', { class: 'pop panel px' }, h('div', { class: 'row tight' }, art(pack.song, 'art big'), h('div', { class: 'grow' }, h('div', {}, pack.song.title), h('div', { class: 'dim' }, pack.song.artist), h('div', {}, `${STYLES[pack.style].name} · ${DIFFS[pack.diff].name} Lv.${pack.level}`))), loading(msg)));
}
async function roomStart(pack, track) {
  const r = room;
  if (track instanceof YouTubeTrack) { videoSpot = playVideoRect; }
  waitScreen(pack, '친구들이 노래를 받는 중');
  if (track instanceof YouTubeTrack) { ui.querySelector('.pop').style.marginTop = innerWidth <= innerHeight ? `${playVideoRect().h + 12}px` : ''; placeVideo(); }
  r.load(pack);
  r.loaded(true);
  await r.waitAll();
  if (room !== r) { track.stop(); return; }
  r.go();
  play(pack, track);
}
async function guestLoad(pack) {
  const r = room;
  if (!r) return;
  if (game) { game.destroy(); game = null; }
  closeVideo();
  let started = false;
  const gate = new Promise((ok) => r.addEventListener('go', () => { started = true; ok(); }, { once: true }));
  const isVideo = pack.song.src === 'youtube';
  const t = waitScreen(pack, '노래를 받는 중');
  let track;
  try {
    if (isVideo) {
      videoSpot = playVideoRect; placeVideo();
      if (innerWidth <= innerHeight) ui.querySelector('.pop').style.marginTop = `${playVideoRect().h + 12}px`;
      track = new YouTubeTrack(video);
      await track.load(pack.song.id);
    } else {
      const song = { ...pack.song };
      await prepare(song);
      track = new BufferTrack(song.buffer);
    }
  } catch (e) {
    if (room === r) { r.loaded(false); videoSpot = null; placeVideo(); if (t === ticket) roomScreen(); toast(e.message); }
    return;
  }
  if (room !== r) { track.stop(); return; }
  r.loaded(true);
  if (!started) await gate;
  if (room !== r || t !== ticket) { track.stop(); return; }
  remember(pack.song);
  play(pack, track);
}

/* ---------- 시작 ---------- */
resize();
document.fonts.load('15px Galmuri14').finally(() => {
  home();
  const invited = cleanCode(new URLSearchParams(location.search).get('room'));
  if (invited.length === 5) joinForm(invited);
  requestAnimationFrame(loop);
});
if (DEBUG) window.dotbeat = { get game() { return game; }, get room() { return room; }, get screen() { return screen; }, songs, detail, play };
