// 픽셀 코어(@hude063/pixelcore) 위에 올린 무대. Scene · GameObject · RigidBody · ParticleSource 를 그대로 쓴다.
import * as Engine from '@hude063/pixelcore/Engine/Engine.js';
import { CAST, castPixels, paint, SPEAKER, FAN, INK } from './sprites.js';

export { Engine };
const FLOOR = 435; // 픽셀 코어 RigidBody 에 박혀 있는 바닥 높이

const poses = new Map();
export function castSprite(id, pose = 'rest') {
  const key = id + pose;
  if (!poses.has(key)) {
    const s = castPixels(CAST.find((c) => c.id === id) || CAST[0], pose);
    poses.set(key, paint(s.rows, s.pal));
  }
  return poses.get(key);
}

/** 픽셀 코어 파티클은 한 번에 한 무리만, 10칸짜리 네모로 그린다. 도트 크기로 줄이고 겹쳐 터지게 했다 */
export class DotBurst extends Engine.ParticleSource {
  start_particles(x, y, color = '255,255,255', n = 10, power = 1) {
    const old = this.parts.filter((p) => p.alive).slice(-140);
    super.start_particles(x, y);
    const fresh = this.parts.slice(0, n);
    for (const p of fresh) {
      p.color = color;
      p.vel.x *= 0.9 * power;
      p.vel.y = -Math.abs(p.vel.y) * 0.9 * power - 0.4;
    }
    this.parts = old.concat(fresh);
  }
  update_particles() {
    super.update_particles();
    for (const p of this.parts) { p.vel.y += 0.09; p.age += 0.8; if (p.age > 50) p.alive = false; }
  }
  draw_particles(ctx) {
    for (const p of this.parts) {
      if (!p.alive) continue;
      ctx.fillStyle = `rgba(${p.color},${p.age > 34 ? 0.5 : 1})`;
      const s = p.age < 18 ? 2 : 1;
      ctx.fillRect(Math.round(p.pos.x), Math.round(p.pos.y), s, s);
    }
  }
}

class Performer extends Engine.GameObject {
  constructor(cast) {
    super(0, FLOOR, castSprite(cast).toDataURL(), 32, 33, cast);
    this.rigidBody = new Engine.RigidBody();
    this.rigidBody.YVelocity = 0;
    this.cheer = 0;
    this.blinkAt = 60 + Engine.getRandomInt(200);
  }
  hop(power) {
    if (this.bounds.y >= FLOOR) { this.rigidBody.YVelocity = power; this.bounds.y = FLOOR - 0.01; }
  }
  step() {
    this.init(); // 픽셀 코어: rigidBody.loop(bounds)
    if (this.cheer > 0) this.cheer--;
    if (--this.blinkAt < -7) this.blinkAt = 120 + Engine.getRandomInt(200);
  }
  draw(ctx, x, floor, squash) {
    const up = Math.round(FLOOR - this.bounds.y);
    const img = castSprite(this.sprite, this.cheer > 0 ? 'cheer' : this.blinkAt < 0 ? 'blink' : 'rest');
    ctx.fillStyle = 'rgba(10,8,24,.45)';
    ctx.fillRect(x - 9, floor - 1, 18, 2);
    ctx.drawImage(img, Math.round(x - 16), floor - 33 - up + squash, 32, 33 - squash);
  }
}

const MOODS = [
  { sky: ['#0d1b33', '#13294a', '#1b3a5f', '#27507a'], led: '#5ff0c0', led2: '#ffd84f', beam: '95,240,192' },
  { sky: ['#1a1230', '#2a1a47', '#41265d', '#5e3470'], led: '#ff6f91', led2: '#8fc7ff', beam: '255,111,145' },
  { sky: ['#0b2027', '#103540', '#17505a', '#237074'], led: '#ffd84f', led2: '#ff8a3d', beam: '255,216,79' },
  { sky: ['#241019', '#3f1826', '#642534', '#8c3a3f'], led: '#ffb52e', led2: '#ff6f91', beam: '255,181,46' },
];

export class Stage extends Engine.Scene {
  constructor() {
    super(1, 1);
    this.setCast(['domi']);
    this.mood = MOODS[0];
    this.burst = new DotBurst();
    this.lastBeat = -1;
    this.acc = 0;
    this.pulse = 0;
  }
  setMood(seed) { this.mood = MOODS[seed % MOODS.length]; }
  setCast(ids) {
    this.gameObjects = {};
    ids.forEach((id, i) => { this.gameObjects[`p${i}`] = new Performer(id); });
  }
  get cast() { return Object.values(this.gameObjects); }
  cheer(i, len = 26) { const p = this.gameObjects[`p${i}`]; if (p) { p.cheer = len; p.hop(1.5); } }

  update(dt, beatPos) {
    const b = Math.floor(beatPos);
    if (b !== this.lastBeat) {
      this.lastBeat = b;
      this.pulse = 1;
      this.cast.forEach((p, i) => { if ((b + i) % 2 === 0) p.hop(b % 4 === 0 ? 1.1 : 0.8); });
    }
    this.acc = Math.min(this.acc + dt * 60, 6);
    while (this.acc >= 1) {
      this.acc--;
      this.pulse *= 0.93;
      for (const p of this.cast) p.step();
      this.burst.update_particles();
    }
  }

  drawSky(ctx) {
    const { w, h, mood } = this;
    const bands = mood.sky;
    const bh = Math.ceil(h / bands.length);
    bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * bh, w, bh); });
    // 띠 사이는 체크무늬로 섞는다
    for (let i = 1; i < bands.length; i++) {
      for (let r = 0; r < 4; r++) {
        ctx.fillStyle = r < 2 ? bands[i] : bands[i - 1];
        const y = i * bh + (r - 2) * 2;
        const step = r === 0 || r === 3 ? 4 : 2;
        for (let x = (r % 2) * 2; x < w; x += step * 2) ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  /** 무대를 그린다. area: {x,w,floor,top} */
  drawStage(ctx, area, beatPos) {
    const { mood, pulse } = this;
    const { x, w, floor, top } = area;
    const cx = Math.round(x + w / 2);
    // 뒤쪽 LED 벽: 점 하나하나가 박자에 맞춰 오르내린다
    const cell = 5;
    const wallW = Math.min(w - 8, 300);
    const cols = Math.floor(wallW / cell);
    const rows = Math.max(3, Math.floor((floor - top - 8) / cell));
    const wx = Math.round(cx - (cols * cell) / 2);
    const wy = floor - 4 - rows * cell;
    ctx.fillStyle = '#100d20';
    ctx.fillRect(wx - 3, wy - 3, cols * cell + 5, rows * cell + 5);
    const frac = beatPos - Math.floor(beatPos);
    for (let c = 0; c < cols; c++) {
      const k = Math.abs(c - (cols - 1) / 2);
      const amp = 0.35 + 0.3 * Math.sin(k * 0.7 + Math.floor(beatPos) * 1.7) + 0.2 * Math.sin(k * 1.9 + beatPos * 3);
      const lit = Math.max(1, Math.round(rows * Math.min(1, amp * (1.15 - frac * 0.6) + 0.12)));
      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = r < lit ? (r >= lit - 1 ? mood.led2 : mood.led) : '#231f3d';
        ctx.globalAlpha = r < lit ? 0.75 : 1;
        ctx.fillRect(wx + c * cell, wy + (rows - 1 - r) * cell, cell - 2, cell - 2);
      }
    }
    ctx.globalAlpha = 1;
    // 조명
    for (const s of [-1, 1]) {
      const sx = cx + s * Math.min(w * 0.4, 130);
      const sway = Math.sin(beatPos * 0.8 + s) * 26;
      ctx.fillStyle = `rgba(${mood.beam},${0.1 + pulse * 0.13})`;
      for (let y = Math.max(0, wy - 20); y < floor; y += 2) {
        const p = (y - wy + 20) / (floor - wy + 20);
        const bw = 3 + p * 26;
        ctx.fillRect(Math.round(sx - s * p * 50 + sway * p - bw / 2), y, Math.round(bw), 1);
      }
    }
    // 바닥
    ctx.fillStyle = INK;
    ctx.fillRect(x, floor - 2, w, 9);
    ctx.fillStyle = '#4a4a78';
    ctx.fillRect(x, floor - 2, w, 1);
    ctx.fillStyle = mood.led;
    const chase = Math.floor(beatPos * 2) % 4;
    for (let i = 0, lx = x + 3; lx < x + w; lx += 8, i++) { ctx.globalAlpha = i % 4 === chase ? 1 : 0.3; ctx.fillRect(lx, floor + 2, 4, 2); }
    ctx.globalAlpha = 1;
    // 스피커
    this.speaker ||= paint(SPEAKER.rows, SPEAKER.pal);
    const thump = pulse > 0.6 ? 1 : 0;
    if (w > 190) {
      const sp = Math.min(w / 2 - 12, 150);
      for (const s of [-1, 1]) for (const k of [0, 1]) ctx.drawImage(this.speaker, Math.round(cx + s * sp - 7), floor - 21 - k * 19 - thump * (k + 1));
    }
    // 출연자
    const people = this.cast;
    const gap = Math.min(38, (w - 20) / people.length);
    const squash = pulse > 0.75 ? 1 : 0;
    people.forEach((p, i) => p.draw(ctx, Math.round(cx + (i - (people.length - 1) / 2) * gap), floor, squash));
  }

  drawCrowd(ctx, y, beatPos, from = 0, to = this.w) {
    if (!this.fans) {
      this.fans = ['#5ff0c0', '#ff6f91', '#ffd84f', '#8fc7ff'].map((l) => paint(FAN.rows, { ...FAN.pal, l }));
    }
    for (let i = 0, x = from - 4; x < to; x += 13, i++) {
      const bob = Math.round(Math.abs(Math.sin((beatPos + (i % 3) * 0.12) * Math.PI)) * 3);
      ctx.drawImage(this.fans[(i * 7) % 4], x + ((i * 5) % 4), y - bob - ((i * 3) % 4));
    }
  }
}
