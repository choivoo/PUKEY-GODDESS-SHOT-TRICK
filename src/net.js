// 친구방. 서버 없이 브라우저끼리 직접 연결한다(WebRTC). 방장이 가운데서 전달한다.
import { Peer } from 'peerjs';
import { CAST } from './sprites.js';
import { DIFFS, STYLES } from './chart.js';
import { safeUrl, chipSongs } from './songs.js';

const PREFIX = 'dotbeat-kr1-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const MAX_PLAYERS = 8;

const text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u202a-\u202e]/g, '').slice(0, n) : '');
const num = (v, lo, hi, d = lo) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const cleanMe = (m) => ({
  name: text(m?.name, 12).trim() || '손님',
  cast: CAST.some((c) => c.id === m?.cast) ? m.cast : 'domi',
});
export const cleanLive = (m) => ({ score: num(m?.score, 0, 1e6), combo: num(m?.combo, 0, 1e5) });

/** 다른 사람이 보낸 데이터는 믿지 않고 하나하나 검사한다 */
export function cleanPack(p) {
  if (!p || !DIFFS[p.diff] || !STYLES[p.style] || !Array.isArray(p.notes)) return null;
  const s = p.song || {};
  const song = {
    src: s.src, id: text(s.id, 24), title: text(s.title, 160) || '제목 없음', artist: text(s.artist, 120),
    art: safeUrl(s.art), link: safeUrl(s.link), preview: safeUrl(s.preview),
  };
  if (s.src === 'youtube') { if (!/^[\w-]{11}$/.test(song.id)) return null; song.art = `https://i.ytimg.com/vi/${song.id}/default.jpg`; }
  else if (s.src === 'chip') { if (!chipSongs.some((c) => c.id === song.id)) return null; }
  else if ((s.src === 'apple' || s.src === 'deezer') && /^\d+$/.test(song.id)) { if (!song.preview) return null; }
  else return null;
  song.key = `${song.src}:${song.id}`;
  const { lanes } = STYLES[p.style];
  const lane = (v) => Math.round(num(v, 0, lanes - 1));
  const notes = p.notes.slice(0, 8000).filter((n) => n && Number.isFinite(n.t) && n.t >= 0).map((n) => {
    const l = lane(n.l);
    if (n.k === 'hold') return { t: n.t, l, k: 'hold', d: num(n.d, 0.1, 20), l2: lane(n.l2) };
    return { t: n.t, l, k: n.k === 'flick' ? 'flick' : 'tap' };
  }).sort((a, b) => a.t - b.t);
  if (!notes.length) return null;
  return { song, diff: p.diff, style: p.style, notes, bpm: num(p.bpm, 40, 300, 120), offset: num(p.offset, -10, 600, 0), level: num(p.level, 1, 40) };
}

export class Room extends EventTarget {
  constructor(me) {
    super();
    this.me = cleanMe(me);
    this.players = new Map(); // id → {name, cast, loaded, done, score, combo, result}
    this.links = new Map();
    this.host = false;
    this.closed = false;
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  get id() { return this.peer?.id; }
  get list() { return [...this.players].map(([id, p]) => ({ id, ...p })); }

  open(id) {
    return new Promise((ok, no) => {
      const peer = new Peer(id);
      const timer = setTimeout(() => { peer.destroy(); no(new Error('방 서버에 연결하지 못했어요.')); }, 15000);
      peer.on('open', () => { clearTimeout(timer); this.peer = peer; ok(); });
      peer.on('error', (e) => {
        clearTimeout(timer);
        if (this.peer) { this.emit('peer-error', e); return; }
        peer.destroy();
        no(e);
      });
      // 신호 서버가 끊겨도 이미 이어진 친구와는 계속된다. 새 친구를 위해 다시 붙는다
      peer.on('disconnected', () => { if (!this.closed && !peer.destroyed) setTimeout(() => { if (!this.closed && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 2000); });
    });
  }

  async create() {
    for (let i = 0; i < 4; i++) {
      const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) => LETTERS[v % LETTERS.length]).join('');
      try {
        await this.open(PREFIX + code);
        this.code = code;
        break;
      } catch (e) {
        if (e.type !== 'unavailable-id' || i === 3) throw new Error('방을 만들지 못했어요. 잠시 뒤 다시 해주세요.');
      }
    }
    this.host = true;
    this.players.set(this.id, { ...this.me, host: true });
    this.peer.on('connection', (c) => {
      c.on('data', (m) => this.fromGuest(c, m));
      c.on('close', () => this.drop(c.peer));
      c.on('error', () => this.drop(c.peer));
    });
  }

  async join(code) {
    this.code = cleanCode(code);
    await this.open().catch(() => { throw new Error('방 서버에 연결하지 못했어요.'); });
    await new Promise((ok, no) => {
      const fail = (msg) => { this.leave(); no(new Error(msg)); };
      const timer = setTimeout(() => fail('방장과 연결되지 않아요. 방장이 방을 열어둔 상태인지 확인해 주세요.'), 15000);
      this.addEventListener('peer-error', (e) => {
        if (e.detail.type === 'peer-unavailable') { clearTimeout(timer); fail('그런 방이 없어요. 코드를 다시 확인해 주세요.'); }
      });
      const c = this.peer.connect(PREFIX + this.code, { reliable: true });
      this.up = c;
      c.on('open', () => c.send({ type: 'hello', me: this.me }));
      c.on('data', (m) => {
        if (m?.type === 'full') { clearTimeout(timer); fail('방이 가득 찼어요.'); return; }
        if (m?.type === 'roster') { clearTimeout(timer); ok(); }
        this.fromHost(m);
      });
      c.on('close', () => { if (!this.closed) { this.leave(); this.emit('gone'); } });
    });
  }

  /* 방장 쪽 */
  fromGuest(c, m) {
    if (!m || typeof m !== 'object') return;
    const p = this.players.get(c.peer);
    if (m.type === 'hello' && !p) {
      if (this.players.size >= MAX_PLAYERS) { c.send({ type: 'full' }); setTimeout(() => c.close(), 500); return; }
      this.links.set(c.peer, c);
      this.players.set(c.peer, cleanMe(m.me));
      this.roster();
    } else if (!p) return;
    else if (m.type === 'loaded') { p.loaded = m.ok !== false; p.out = m.ok === false; this.roster(); this.emit('loaded'); }
    else if (m.type === 'live') { Object.assign(p, cleanLive(m)); this.relayLive(c.peer); }
    else if (m.type === 'done') { Object.assign(p, cleanLive(m), { done: true }); this.roster(); }
  }
  drop(id) {
    if (!this.players.delete(id)) return;
    this.links.delete(id);
    this.roster();
    this.emit('loaded');
  }
  broadcast(m) { for (const c of this.links.values()) if (c.open) c.send(m); }
  roster() {
    this.broadcast({ type: 'roster', list: this.list });
    this.emit('roster');
  }
  relayLive(id) {
    const { score, combo } = this.players.get(id);
    this.broadcast({ type: 'live', id, score, combo });
    this.emit('live');
  }
  load(pack) {
    for (const p of this.players.values()) Object.assign(p, { loaded: false, out: false, done: false, score: 0, combo: 0 });
    this.broadcast({ type: 'load', pack });
    this.roster();
  }
  /** 모두 곡을 받을 때까지(최대 25초) 기다린다 */
  waitAll() {
    return new Promise((ok) => {
      const check = () => {
        if (this.closed || this.list.every((p) => p.loaded || p.out)) { clearTimeout(timer); this.removeEventListener('loaded', check); ok(); }
      };
      const timer = setTimeout(() => { this.removeEventListener('loaded', check); ok(); }, 25000);
      this.addEventListener('loaded', check);
      check();
    });
  }
  go() { this.broadcast({ type: 'go' }); }

  /* 손님 쪽 */
  fromHost(m) {
    if (!m || typeof m !== 'object') return;
    if (m.type === 'roster' && Array.isArray(m.list)) {
      this.players = new Map(m.list.slice(0, MAX_PLAYERS).map((p) => [text(p.id, 80), {
        ...cleanMe(p), ...cleanLive(p), host: !!p.host, loaded: !!p.loaded, out: !!p.out, done: !!p.done,
      }]));
      this.emit('roster');
    } else if (m.type === 'live') {
      const p = this.players.get(m.id);
      if (p) { Object.assign(p, cleanLive(m)); this.emit('live'); }
    } else if (m.type === 'load') {
      const pack = cleanPack(m.pack);
      if (pack) this.emit('load', pack);
    } else if (m.type === 'go') this.emit('go');
  }

  /* 공통 */
  loaded(ok) {
    if (!this.host) { this.up.send({ type: 'loaded', ok }); return; }
    const p = this.players.get(this.id);
    p.loaded = ok; p.out = !ok;
    this.roster();
    this.emit('loaded');
  }
  live(score, combo) {
    const p = this.players.get(this.id);
    if (p) Object.assign(p, { score, combo });
    if (this.host) this.relayLive(this.id); else this.up.send({ type: 'live', score, combo });
  }
  finish(score, combo) {
    if (this.host) { Object.assign(this.players.get(this.id), { score, combo, done: true }); this.roster(); } else this.up.send({ type: 'done', score, combo });
  }
  leave() {
    this.closed = true;
    this.peer?.destroy();
  }
}
