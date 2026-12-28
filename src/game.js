// 한 판의 진행: 입력 → 판정 → 그리기
import { Engine } from './stage.js';
import { Rect, Point } from '@hude063/pixelcore/Engine/RectUtils.js';
import { NOTE, NOTE_COLORS, ARROW, HEART, INK, paint, dotText } from './sprites.js';
import { STYLES } from './chart.js';
import { Judge } from './judge.js';
import { save } from './store.js';
import { blip } from './audio.js';

const KEYS = { 6: ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'], 4: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'] };
const K = 4.2; // 원근의 깊이
const S0 = 1 / (1 + K);
const GRADE = {
  perfect: { text: 'PERFECT', color: '#ffffff', shade: '#ffd84f', dots: '255,216,79' },
  great: { text: 'GREAT', color: '#e6fff6', shade: '#5ff0c0', dots: '95,240,192' },
  good: { text: 'GOOD', color: '#eaf4ff', shade: '#8fc7ff', dots: '143,199,255' },
  miss: { text: 'MISS', color: '#c9c4dd', shade: '#706a94', dots: '112,106,148' },
};

const bars = new Map();
function noteBar(kind, size, w) {
  const key = `${kind}${size}${w}`;
  if (!bars.has(key)) {
    const n = NOTE[size];
    const cap = n.cap[0].length;
    const mid = Math.max(0, w - cap * 2);
    bars.set(key, paint(n.cap.map((r, y) => r + n.mid[y].repeat(mid) + [...r].reverse().join('')), NOTE_COLORS[kind]));
  }
  return bars.get(key);
}

export class Game {
  constructor({ canvas, stage, track, pack, area, auto = false, onLive = () => {}, onEnd }) {
    Object.assign(this, { canvas, stage, track, pack, area, auto, onLive, onEnd });
    this.style = pack.style;
    this.lanes = STYLES[pack.style].lanes;
    this.approach = 2.35 - save.speed * 0.19;
    this.beams = Array(this.lanes).fill(0);
    this.flash = null;
    this.comboPop = 0;
    this.time = -3;
    this.touches = new Map();
    this.keysDown = new Set();
    this.over = false;
    this.paused = false;
    this.lastCount = 4;
    this.judge = new Judge(pack.notes, {
      scale: pack.style === 'tiles' ? 1.35 : 1,
      onJudge: (n, g, err, part) => this.judged(n, g, err, part),
    });
    for (let i = 1; i < pack.notes.length; i++) {
      if (Math.abs(pack.notes[i].t - pack.notes[i - 1].t) < 0.002) this.judge.notes[i].pair = this.judge.notes[i - 1];
    }
    this.heart = paint(HEART.rows, HEART.pal);
    this.arrows = { s: paint(ARROW.s.rows, ARROW.s.pal), l: paint(ARROW.l.rows, ARROW.l.pal) };
    this.bind();
  }

  bind() {
    const on = (el, type, fn, opt) => { el.addEventListener(type, fn, opt); this.off.push(() => el.removeEventListener(type, fn, opt)); };
    this.off = [];
    const c = this.canvas;
    on(c, 'pointerdown', (e) => this.down(e));
    on(c, 'pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) on(window, t, (e) => this.up(e));
    on(window, 'keydown', (e) => {
      const l = KEYS[this.lanes].indexOf(e.code);
      if (l < 0 || e.repeat || this.paused || this.auto || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      this.keysDown.add(l);
      this.hit(`k${l}`, l, this.at(e), { flick: true });
    });
    on(window, 'keyup', (e) => {
      const l = KEYS[this.lanes].indexOf(e.code);
      if (l < 0) return;
      this.keysDown.delete(l);
      if (!this.auto) this.judge.release(`k${l}`, this.at(e));
    });
    on(window, 'blur', () => { this.keysDown.clear(); });
  }

  /** 입력이 실제로 일어난 순간의 곡 시간 */
  at(e) {
    const late = e.timeStamp ? Math.min(0.1, Math.max(0, (performance.now() - e.timeStamp) / 1000)) : 0;
    return this.now() - late;
  }
  now() { return this.track.now() - save.offset / 1000; }

  laneAt(e) {
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * this.canvas.width;
    const y = ((e.clientY - r.top) / r.height) * this.canvas.height;
    const f = this.field;
    if (!f) return -1;
    const pad = f.lw;
    const zone = new Rect(f.cx - f.w / 2 - pad, f.top, f.w + pad * 2, f.bottom - f.top);
    if (!zone.contains(new Point(x, y))) return -1;
    return Math.min(this.lanes - 1, Math.max(0, Math.floor((x - (f.cx - f.w / 2)) / f.lw)));
  }
  down(e) {
    if (this.paused || this.auto) return;
    const l = this.laneAt(e);
    if (l < 0) return;
    e.preventDefault();
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, l });
    this.hit(`t${e.pointerId}`, l, this.at(e), { near: true });
  }
  move(e) {
    const t = this.touches.get(e.pointerId);
    if (!t) return;
    const l = this.laneAt(e);
    if (l >= 0) t.l = l;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 14) this.judge.flick(`t${e.pointerId}`);
  }
  up(e) {
    if (this.touches.delete(e.pointerId)) this.judge.release(`t${e.pointerId}`, this.at(e));
  }
  hit(id, lane, t, opt) {
    this.beams[lane] = 1;
    this.judge.press(id, lane, t, opt);
  }

  judged(n, grade, err, part) {
    const g = GRADE[grade];
    this.flash = { ...g, at: performance.now(), side: grade === 'perfect' || grade === 'miss' ? '' : err < 0 ? 'FAST' : 'SLOW' };
    if (grade !== 'miss') {
      this.comboPop = 1;
      if (part === 'head') blip(n.k === 'flick' ? 'flick' : 'tap');
      const f = this.field;
      if (f) {
        const l = part === 'tail' ? n.l2 ?? n.l : n.l;
        this.stage.burst.start_particles(f.cx + (l + 0.5 - this.lanes / 2) * f.lw, f.judge, g.dots, n.k === 'flick' ? 18 : 11, n.k === 'flick' ? 1.5 : 1);
      }
      if (this.judge.combo % 50 === 0) this.stage.cast.forEach((_, i) => this.stage.cheer(i, 60));
      else if (n.k === 'flick' || this.judge.combo % 10 === 0) this.stage.cheer(this.me ?? 0);
    }
    this.dirty = true;
  }

  autoplay(t) {
    for (const n of this.judge.notes) {
      if (n.t > t) break;
      if (!n.hit && t - n.t < 0.1) { this.beams[n.l] = 1; this.judge.press(`a${n.l}${n.t}`, n.l, n.t, { flick: true }); }
    }
  }

  frame(dt) {
    if (!this.paused) {
      this.time = this.now();
      if (this.auto) this.autoplay(this.time);
      this.judge.update(this.time);
      if (this.track.buffer && this.time < 0) {
        const c = Math.ceil(-this.time);
        if (c !== this.lastCount && c <= 3) { this.lastCount = c; blip('count'); }
      }
    }
    const beatPos = Math.max(0, (this.time - this.pack.bpmOffset) / (60 / this.pack.bpm));
    if (!this.paused) this.stage.update(dt, beatPos);
    for (let i = 0; i < this.beams.length; i++) this.beams[i] = this.keysDown.has(i) || [...this.touches.values()].some((t) => t.l === i) ? 1 : this.beams[i] * 0.86;
    this.comboPop *= 0.85;
    this.draw(beatPos);
    const stamp = performance.now();
    if (stamp - (this.sent || 0) > 400 && this.dirty) { this.sent = stamp; this.dirty = false; this.onLive(this.judge.score, this.judge.combo); }
    const lastNote = this.pack.notes[this.pack.notes.length - 1];
    if (!this.over && !this.paused && this.judge.done && this.time > lastNote.t + (lastNote.d || 0) + 1.6) this.end();
  }

  end() {
    if (this.over) return;
    this.over = true;
    // 곡이 먼저 끝났다면 남은 노트는 놓친 것으로 센다
    this.judge.update(1e9);
    this.onEnd(this.judge.result());
  }
  destroy() { this.off.forEach((f) => f()); this.track.stop(); }

  layout() {
    const a = this.area(this.canvas.width, this.canvas.height);
    const wide = a.w > a.h * 0.9;
    const stageFloor = Math.round(a.y + a.h * (wide ? 0.36 : a.short ? 0.25 : 0.27));
    const w = Math.floor(Math.min(a.w - 6, wide ? a.h * 1.05 : 400) / this.lanes) * this.lanes;
    const judge = Math.round(a.y + a.h * (wide ? 0.86 : 0.83));
    const tiles = this.style === 'tiles';
    const fw = tiles ? Math.floor((Math.min(w, wide ? a.h * 0.8 : 400)) / this.lanes) * this.lanes : w;
    this.field = {
      cx: Math.round(a.x + a.w / 2), w: fw, lw: fw / this.lanes, top: stageFloor + 6, judge, bottom: a.y + a.h, wide, stageFloor, a,
    };
    return this.field;
  }
  /** 도착까지 남은 비율 r(1 = 저 멀리, 0 = 판정선) → 배율과 높이 */
  project(r) {
    const f = this.field;
    if (this.style === 'tiles') return { s: 1, y: f.judge - r * (f.judge - f.top) };
    const s = 1 / (1 + K * Math.max(-0.09, r));
    return { s, y: f.top + ((s - S0) / (1 - S0)) * (f.judge - f.top) };
  }

  draw(beatPos) {
    const ctx = this.canvas.getContext('2d');
    const { width: W, height: H } = this.canvas;
    ctx.imageSmoothingEnabled = false;
    const f = this.layout();
    const { a } = f;
    this.stage.w = W; this.stage.h = H;
    this.stage.drawSky(ctx);
    this.stage.drawStage(ctx, { x: a.x, w: a.w, floor: f.stageFloor, top: a.y + (f.wide ? 4 : 34) }, beatPos);
    this.drawLanes(ctx);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, f.top, W, H - f.top);
    ctx.clip();
    if (this.style === 'tiles') this.drawTiles(ctx); else this.drawNotes(ctx);
    ctx.restore();
    if (f.wide) {
      const edge = f.cx - f.w / 2 - 6;
      this.stage.drawCrowd(ctx, H - 13, beatPos, a.x, edge - 8);
      this.stage.drawCrowd(ctx, H - 13, beatPos, f.cx + f.w / 2 + 8, a.x + a.w);
    }
    this.stage.burst.draw_particles(ctx);
    this.drawHud(ctx);
  }

  drawLanes(ctx) {
    const f = this.field;
    const tiles = this.style === 'tiles';
    const half = this.lanes / 2;
    const mood = this.stage.mood;
    for (let y = f.top; y < f.bottom; y++) {
      const s = tiles ? 1 : S0 + ((y - f.top) / (f.judge - f.top)) * (1 - S0);
      const l = Math.round(f.cx - half * f.lw * s);
      const r = Math.round(f.cx + half * f.lw * s);
      ctx.fillStyle = tiles ? '#eef3ff' : 'rgba(18,14,38,.88)';
      ctx.fillRect(l, y, r - l, 1);
      for (let i = 0; i < this.lanes; i++) {
        const b = this.beams[i];
        if (b < 0.06) continue;
        const u = Math.max(0, (y - f.top) / (f.judge - f.top));
        const alpha = b * (tiles ? 0.35 : 0.42) * Math.floor(u * 6) / 6;
        if (alpha <= 0) continue;
        const x0 = Math.round(f.cx + (i - half) * f.lw * s);
        const x1 = Math.round(f.cx + (i + 1 - half) * f.lw * s);
        ctx.fillStyle = tiles ? `rgba(37,169,140,${alpha})` : `rgba(${mood.beam},${alpha})`;
        ctx.fillRect(x0, y, x1 - x0, 1);
      }
      ctx.fillStyle = tiles ? '#b9c4e0' : 'rgba(143,199,255,.28)';
      for (let i = 1; i < this.lanes; i++) if (tiles || y % 3 || s > 0.6) ctx.fillRect(Math.round(f.cx + (i - half) * f.lw * s), y, 1, 1);
      ctx.fillStyle = mood.led;
      ctx.fillRect(l - 2, y, 2, 1);
      ctx.fillRect(r, y, 2, 1);
    }
    // 판정선
    const x = Math.round(f.cx - f.w / 2);
    ctx.fillStyle = INK; ctx.fillRect(x - 4, f.judge - 4, f.w + 8, 9);
    ctx.fillStyle = tiles ? '#ff6f91' : '#fff3d6'; ctx.fillRect(x - 3, f.judge - 1, f.w + 6, 3);
    for (let i = 0; i < this.lanes; i++) {
      const lx = Math.round(x + i * f.lw);
      ctx.fillStyle = this.beams[i] > 0.4 ? '#fff3d6' : '#4a4a78';
      ctx.fillRect(lx + 1, f.judge - 3, Math.round(f.lw) - 2, 1);
      ctx.fillRect(lx + 1, f.judge + 3, Math.round(f.lw) - 2, 1);
      if (f.wide || matchMedia('(pointer:fine)').matches) {
        const key = dotText(KEYS[this.lanes][i].slice(3), { color: tiles ? '#706a94' : '#8f8cc0' });
        ctx.drawImage(key, Math.round(lx + f.lw / 2 - 2), Math.min(f.bottom - 9, f.judge + 9));
      }
    }
  }

  visible(fn) {
    const { notes, head } = this.judge;
    let end = head;
    while (end < notes.length && notes[end].t - this.time < this.approach) end++;
    for (let i = end - 1; i >= head; i--) fn(notes[i]);
  }

  drawNotes(ctx) {
    const f = this.field;
    const half = this.lanes / 2;
    const left = (t) => (t - this.time) / this.approach;
    this.visible((n) => { if (n.k === 'hold' && !(n.tail || n.hit === 'miss')) this.drawHold(ctx, n); });
    this.visible((n) => {
      if (!n.pair || n.hit || n.pair.hit) return;
      const { s, y } = this.project(left(n.t));
      const a = f.cx + (Math.min(n.l, n.pair.l) + 0.5 - half) * f.lw * s;
      const b = f.cx + (Math.max(n.l, n.pair.l) + 0.5 - half) * f.lw * s;
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fillRect(Math.round(a), Math.round(y), Math.round(b - a), 1);
    });
    this.visible((n) => {
      const gone = n.hit && !(n.k === 'hold' && !n.tail && n.hit !== 'miss');
      if (gone) return;
      // 누르고 있는 롱노트의 머리는 판정선에 붙어 있다
      const r = n.hit ? 0 : left(n.t);
      const { s, y } = this.project(r);
      let lane = n.l;
      if (n.hit) lane = this.holdLane(n, this.time);
      const w = Math.max(4, Math.round(f.lw * s) - (s > 0.6 ? 2 : 0));
      const size = s < 0.36 ? 's' : s < 0.66 ? 'm' : 'l';
      const img = noteBar(n.k === 'tap' && n.pair ? 'chord' : n.k, size, w);
      const x = Math.round(f.cx + (lane + 0.5 - half) * f.lw * s - w / 2);
      ctx.drawImage(img, x, Math.round(y - img.height / 2));
      if (n.k === 'flick' && s > 0.3) {
        const arrow = s > 0.62 ? this.arrows.l : this.arrows.s;
        const bob = Math.floor(performance.now() / 90) % 3;
        ctx.drawImage(arrow, Math.round(x + w / 2 - arrow.width / 2), Math.round(y - img.height / 2 - arrow.height - bob));
      }
    });
  }
  holdLane(n, t) {
    const u = Math.min(1, Math.max(0, (t - n.t) / n.d));
    return n.l + ((n.l2 ?? n.l) - n.l) * u * u * (3 - 2 * u);
  }
  drawHold(ctx, n) {
    const f = this.field;
    const half = this.lanes / 2;
    const held = n.hit && !n.tail;
    const a = this.project(Math.min(1, (n.t + n.d - this.time) / this.approach)).y;
    const b = this.project(n.hit ? 0 : (n.t - this.time) / this.approach).y;
    ctx.fillStyle = held ? 'rgba(255,240,160,.8)' : 'rgba(255,216,79,.5)';
    for (let y = Math.max(f.top, Math.round(a)); y < b; y++) {
      const s = S0 + ((y - f.top) / (f.judge - f.top)) * (1 - S0);
      const t = this.time + ((1 / s - 1) / K) * this.approach;
      const lane = this.holdLane(n, t);
      const w = f.lw * s * 0.74;
      ctx.fillRect(Math.round(f.cx + (lane + 0.5 - half) * f.lw * s - w / 2), y, Math.max(1, Math.round(w)), 1);
    }
  }

  drawTiles(ctx) {
    const f = this.field;
    const px = (f.judge - f.top) / this.approach; // 1초당 점
    const tall = Math.round(Math.max(18, (f.judge - f.top) * 0.13));
    this.visible((n) => {
      if (n.hit && !(n.k === 'hold' && !n.tail && n.hit !== 'miss')) return;
      const x = Math.round(f.cx - f.w / 2 + n.l * f.lw) + 1;
      const w = Math.round(f.lw) - 1;
      const bottom = Math.round(f.judge + tall / 2 - (n.t - this.time) * px);
      const h = tall + Math.round((n.d || 0) * px);
      const y = bottom - h;
      ctx.fillStyle = INK; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = n.pair ? '#28456e' : '#2b2a4d'; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = '#5d5b94'; ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + 2, 1, h - 4);
      if (n.k === 'hold') {
        if (n.hit) {
          const fill = Math.min(h - 4, Math.max(0, bottom - f.judge));
          ctx.fillStyle = '#25a98c'; ctx.fillRect(x + 2, bottom - 2 - fill, w - 4, fill);
        }
        ctx.fillStyle = n.hit ? '#e2fff4' : '#5ff0c0';
        for (let d = bottom - tall; d > y + 6; d -= 7) ctx.fillRect(Math.round(x + w / 2) - 1, d, 3, 3);
      }
    });
  }

  drawHud(ctx) {
    const f = this.field;
    const { a } = f;
    const j = this.judge;
    const compact = a.w < 230;
    const text = (str, x, y, o, align = 0) => {
      const c = dotText(str, o);
      ctx.drawImage(c, Math.round(x - c.width * align), Math.round(y));
      return c;
    };
    // 점수와 체력
    const score = String(j.score).padStart(7, '0');
    text(score, a.x + 6, a.y + 6, { size: compact ? 1 : 2, color: '#ffffff', shade: '#ffd84f', outline: INK });
    const ly = a.y + (compact ? 18 : 25);
    ctx.drawImage(this.heart, a.x + 6, ly);
    const lw = compact ? 44 : 66;
    ctx.fillStyle = INK; ctx.fillRect(a.x + 15, ly + 1, lw + 2, 5);
    ctx.fillStyle = j.life > 300 ? '#5ff0c0' : '#ff5c7c'; ctx.fillRect(a.x + 16, ly + 2, Math.round((lw * j.life) / 1000), 3);
    // 콤보
    if (j.combo > 2) {
      const pop = this.comboPop > 0.5 ? 1 : 0;
      const big = { size: f.wide ? 4 : 3, color: '#ffffff', shade: j.count.miss || j.count.good ? '#8fc7ff' : '#ffd84f', outline: INK };
      const cx = f.wide ? (f.cx + f.w / 2 + a.x + a.w) / 2 : f.cx;
      const cy = f.wide ? a.y + a.h * 0.42 : f.top + (f.judge - f.top) * 0.3;
      if (!f.wide) ctx.globalAlpha = 0.85;
      text(String(j.combo), cx, cy - pop * 2, big, 0.5);
      text('COMBO', cx, cy + big.size * 7 + 4, { color: '#fff3d6', outline: INK }, 0.5);
      ctx.globalAlpha = 1;
    }
    // 판정 글자
    if (this.flash) {
      const age = (performance.now() - this.flash.at) / 1000;
      if (age < 0.5) {
        const y = f.judge - (f.wide ? 46 : 62) - (age < 0.06 ? 3 : 0);
        ctx.globalAlpha = age > 0.38 ? 0.5 : 1;
        text(this.flash.text, f.cx, y, { size: 2, color: this.flash.color, shade: this.flash.shade, outline: INK }, 0.5);
        if (this.flash.side) text(this.flash.side, f.cx, y + 19, { color: this.flash.side === 'FAST' ? '#8fc7ff' : '#ff9a94', outline: INK }, 0.5);
        ctx.globalAlpha = 1;
      }
    }
    // 카운트다운
    if (this.track.buffer && this.time < 0 && this.time > -3) {
      text(String(Math.ceil(-this.time)), f.cx, f.top + (f.judge - f.top) * 0.4, { size: 6, color: '#ffffff', shade: '#ffd84f', outline: INK }, 0.5);
    }
    if (this.auto) text('AUTO', f.cx, f.top + 8, { color: '#8fc7ff', outline: INK }, 0.5);
  }
}
