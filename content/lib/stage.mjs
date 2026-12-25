// 카메라, 효과, 자막 카드까지 한 프레임을 합성한다.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { fileURLToPath } from 'node:url';
import { drawCharacter, headY } from './rig.mjs';
import { BG, BOX, rng } from './bg.mjs';
const nm = (p) => fileURLToPath(new URL('../../node_modules/' + p, import.meta.url));
GlobalFonts.registerFromPath(nm('@fontsource/black-han-sans/files/black-han-sans-korean-400-normal.woff2'), 'Black Han Sans');
GlobalFonts.registerFromPath(nm('@fontsource/black-han-sans/files/black-han-sans-latin-400-normal.woff2'), 'Black Han Latin');
GlobalFonts.registerFromPath(nm('pretendard/dist/public/static/Pretendard-Bold.otf'), 'Pretendard');
const TITLE = '"Black Han Sans","Black Han Latin"', TAU = Math.PI * 2, VW = 1280, VH = 720;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => 1 - (1 - clamp(x)) ** 3, lerp = (a, b, k) => a + (b - a) * k;

export class Stage {
  constructor(scene, tl, seed) {
    this.s = scene; this.tl = tl; this.seed = seed; const R = rng(seed), S = 1.5;
    this.bg = createCanvas(BOX.W * S, BOX.H * S); const c = this.bg.getContext('2d'); c.scale(S, S); c.translate(-BOX.X0, -BOX.Y0); BG[scene.bg](c, R);
    // 근접 샷용 아웃포커스: 축소본을 확대해 부드럽게
    this.blur = createCanvas(BOX.W / 9, BOX.H / 9); const b = this.blur.getContext('2d'); b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high'; const mid = createCanvas(BOX.W / 3, BOX.H / 3); const mc = mid.getContext('2d'); mc.imageSmoothingQuality = 'high'; mc.drawImage(this.bg, 0, 0, mid.width, mid.height); b.drawImage(mid, 0, 0, this.blur.width, this.blur.height);
    const n = scene.chars.length, gap = n === 2 ? 440 : n === 3 ? 330 : 1220 / n;
    this.pos = scene.chars.map((ch, i) => ({ x: 640 + (i - (n - 1) / 2) * gap, sc: (n > 4 ? .62 : 1.02) * (ch.look.size ?? 1), y: n > 4 ? 640 + (i % 2) * 34 : 672, flip: i >= n / 2 ? -1 : 1, look: { ...ch.look, seed: i * 1.7 } }));
    this.parts = Array.from({ length: 70 }, () => ({ x: R(), y: R(), s: R(), p: R() })); this.cv = createCanvas(VW, VH); this.ctx = this.cv.getContext('2d');
    this.idx = Object.fromEntries(scene.chars.map((c, i) => [c.id, i]));
  }
  shot(t) { let cur = null; for (const it of this.tl.items) if (t >= it.t0 - (it.ins ? 0 : .22)) cur = it; return cur; }
  mouth(it, t) { if (!it || it.ins || t < it.t0 || t > it.t1) return 0; const k = t - it.t0; const syl = Math.abs(Math.sin(k * 10.2)) * .75 + Math.abs(Math.sin(k * 16.7 + 1)) * .35; const pause = Math.sin(k * 2.6) < -.93 ? .15 : 1; return clamp(syl * pause * Math.min(1, (it.t1 - t) * 8, k * 9)); }
  camera(it, t) {
    const last = t >= this.tl.endAt; const base = { x: 640, y: 384, z: 1.02 + (t % 10) * .004 };
    if (!it || it.ins || last) return base; const p = this.pos[this.idx[it.c]], k = t - it.t0 + .22, d = it.t1 - it.t0, hy = p.y + headY(p.look) * p.sc, idx = this.tl.items.indexOf(it), many = this.pos.length > 4;
    const mode = it.cam ?? (idx % 3 === 1 ? 'two' : 'close'), dir = p.flip;
    const Z = many ? 1.55 : 1;
    if (mode === 'wide') return { x: 640, y: 384, z: 1.02 + k * .012 };
    if (mode === 'low') return { x: p.x + dir * 40, y: hy + 60, z: (1.6 + k * .02) * Z, rot: -.035 * dir };
    if (mode === 'crash') { const e = ease(k / .28); return { x: lerp(640, p.x + dir * 10, e), y: lerp(384, hy + 22, e), z: lerp(1.1, 2.15 * Z, e) + k * .02 }; }
    if (mode === 'two') return { x: lerp(p.x, 640, many ? .12 : .34) + dir * 40, y: hy + 95, z: (1.32 + k * .02) * Z };
    return { x: p.x + dir * (70 - k * 6), y: hy + 48, z: (1.78 + k * .025) * Z };
  }
  frame(t) {
    const c = this.ctx, it = this.shot(t), cam = this.camera(it, t), k = it ? t - it.t0 : 0; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (it?.ins && t < it.t1 + .15) this.insert(it, clamp(k / (it.t1 - it.t0)), k); else {
      let sx = 0, sy = 0; const shake = it && ['shake', 'boom', 'thunder'].includes(it.fx) && k > -.05 && k < .8 ? (1 - k / .8) * 13 : 0; if (shake) { sx = Math.sin(t * 91) * shake; sy = Math.cos(t * 77) * shake; }
      const hold = Math.min(cam.z, 3.4); c.save(); c.translate(VW / 2 + sx, VH / 2 + sy); c.rotate(cam.rot ?? 0); c.scale(hold, hold);
      const px = clamp(cam.x, 200, 1080), py = clamp(cam.y, 150, 520);
      c.save(); c.translate(-lerp(640, px, .72), -lerp(384, py, .8)); const deep = clamp((hold - 1.25) / .35); c.imageSmoothingQuality = 'high'; if (deep < 1) c.drawImage(this.bg, BOX.X0, BOX.Y0, BOX.W, BOX.H); if (deep > 0) { c.globalAlpha = deep; c.drawImage(this.blur, BOX.X0, BOX.Y0, BOX.W, BOX.H); c.globalAlpha = 1; } c.restore();
      c.translate(-px, -py); const sp = it && !it.ins ? this.idx[it.c] : -1;
      this.pos.map((p, i) => i).sort((a, b) => (a === sp) - (b === sp) || this.pos[a].y - this.pos[b].y).forEach((i) => {
        const p = this.pos[i], on = i === sp, prev = this.lastExpr(i, t); c.save(); c.translate(p.x, p.y); c.globalAlpha = .35; c.fillStyle = '#0a0618'; c.beginPath(); c.ellipse(0, 0, 82 * p.sc, 13 * p.sc, 0, 0, TAU); c.fill(); c.globalAlpha = 1; const hop = on && it.fx === 'boom' ? Math.max(0, Math.sin(k * 9)) * 12 * Math.max(0, 1 - k) : 0; c.translate(0, -hop); c.scale(p.sc * p.flip, p.sc);
        const bl = ((t + i * 1.37) % 3.3) < .12; drawCharacter(c, p.look, { t, mouth: on ? this.mouth(it, t) : 0, expr: on ? it.expr ?? 'normal' : prev, blink: bl, pose: on ? it.pose ?? 'idle' : 'idle', tilt: on ? Math.sin(k * 3.1) * .03 : 0 }); c.restore();
        if (!on && sp >= 0 && deep > .2) { /* 화자 강조는 카메라가 담당 */ }
      }); c.restore(); this.weather(t); if (it) this.fx(it, k, t);
    }
    const g = c.createRadialGradient(640, 360, 330, 640, 360, 800); g.addColorStop(0, 'rgba(8,4,24,0)'); g.addColorStop(1, 'rgba(8,4,24,.6)'); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    if (this.s.cine) { c.fillStyle = '#000'; c.fillRect(0, 0, VW, 54); c.fillRect(0, VH - 54, VW, 54); }
    this.cards(t); return c.getImageData(0, 0, VW, VH).data;
  }
  lastExpr(i, t) { let e = 'normal'; for (const it of this.tl.items) if (!it.ins && it.t1 < t && this.idx[it.c] === i) e = it.expr ?? 'normal'; return e; }
  weather(t) {
    const c = this.ctx, w = this.s.weather; if (!w || w === 'none') return; c.save();
    for (const p of this.parts) {
      let x, y; const z = .5 + p.s;
      if (w === 'snow') { x = (p.x + Math.sin(t * .6 + p.p * 9) * .03 + t * .02) % 1; y = (p.y + t * .11 * z) % 1; c.fillStyle = `rgba(255,255,255,${.4 + p.s * .5})`; c.beginPath(); c.arc(x * VW, y * VH, 1.6 + p.s * 4, 0, TAU); c.fill(); }
      else if (w === 'rain') { x = (p.x + 1 - t * .12 % 1) % 1; y = (p.y + t * 1.9 * z) % 1; c.strokeStyle = 'rgba(170,220,255,.35)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x * VW, y * VH); c.lineTo(x * VW - 7, y * VH + 42); c.stroke(); }
      else if (w === 'ember') { x = (p.x + Math.sin(t * .9 + p.p * 9) * .03) % 1; y = 1 - (p.y + t * .1 * z) % 1; c.fillStyle = `rgba(255,${120 + p.s * 110 | 0},60,${.5 + .5 * Math.sin(t * 5 + p.p * 20)})`; c.beginPath(); c.arc(x * VW, y * VH, 1 + p.s * 3, 0, TAU); c.fill(); }
      else if (w === 'petal') { x = (p.x + t * .05 * z) % 1; y = (p.y + t * .07 * z) % 1; c.save(); c.translate(x * VW, y * VH); c.rotate(t * 2 * z + p.p * 9); c.fillStyle = 'rgba(255,190,215,.85)'; c.beginPath(); c.ellipse(0, 0, 4 + p.s * 6, 2.5 + p.s * 3, 0, 0, TAU); c.fill(); c.restore(); }
      else if (w === 'confetti') { x = p.x; y = (p.y + t * .16 * z) % 1; c.save(); c.translate(x * VW + Math.sin(t * 2 + p.p * 9) * 20, y * VH); c.rotate(t * 4 * z); c.fillStyle = ['#ff5d8f', '#ffd34d', '#3ae0ff', '#8a7bff'][p.p * 4 | 0]; c.fillRect(-5, -3, 10, 6); c.restore(); }
      else if (w === 'dust') { x = (p.x + t * .02 * z) % 1; y = (p.y + Math.sin(t * .4 + p.p * 9) * .03 + 1) % 1; c.fillStyle = `rgba(255,235,200,${.1 + p.s * .25})`; c.beginPath(); c.arc(x * VW, y * VH, 1 + p.s * 3, 0, TAU); c.fill(); }
      else { x = p.x; y = (p.y + 1 - t * .02 * z % 1) % 1; const a = Math.max(0, Math.sin(t * 2.4 + p.p * 20)); c.fillStyle = `rgba(255,250,210,${a * .9})`; const r = 2 + p.s * 5; c.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * .3 : r; c.lineTo(x * VW + Math.cos(i * TAU / 8) * q, y * VH + Math.sin(i * TAU / 8) * q); } c.fill(); }
    } c.restore();
  }
  lines(a, col = '#fff', t = 0) { const c = this.ctx, R = rng(Math.floor(t * 14) + 3); c.save(); c.globalAlpha = a; c.fillStyle = col; for (let i = 0; i < 64; i++) { const g = R() * TAU, r0 = 390 + R() * 170, w = .006 + R() * .016; c.beginPath(); c.moveTo(640 + Math.cos(g) * r0, 360 + Math.sin(g) * r0 * .72); c.lineTo(640 + Math.cos(g - w) * 1000, 360 + Math.sin(g - w) * 1000); c.lineTo(640 + Math.cos(g + w) * 1000, 360 + Math.sin(g + w) * 1000); c.fill(); } c.restore(); }
  fx(it, k, t) {
    const c = this.ctx; if (k < -.1) return;
    if (it.fx === 'flash' || it.fx === 'thunder') { const a = it.fx === 'thunder' ? (k < .07 || (k > .14 && k < .2) ? .7 : 0) : Math.max(0, .85 - k * 2.6); if (a) { c.fillStyle = `rgba(255,255,255,${a})`; c.fillRect(0, 0, VW, VH); } }
    if (it.fx === 'speed' || (it.cam === 'crash' && k < .9)) this.lines(it.fx === 'speed' ? .5 : .42 * (1 - k / .9), '#fff', t);
    if (it.fx === 'slash' && k < .6) { const e = ease(k / .16); c.save(); c.globalAlpha = 1 - k / .6; c.shadowColor = '#9fe8ff'; c.shadowBlur = 30; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-40, 640); c.quadraticCurveTo(640 * e, 300, 1340 * e, 60); c.quadraticCurveTo(700 * e, 380, -40, 660); c.fill(); c.restore(); }
    if (it.fx === 'alarm') { c.fillStyle = `rgba(255,30,60,${.2 * Math.max(0, Math.sin(k * 8))})`; c.fillRect(0, 0, VW, VH); }
    if (it.fx === 'sparkle' || it.fx === 'confetti') { const R = rng(9); for (let i = 0; i < 26; i++) { const a = Math.max(0, Math.sin(t * 4 + i * 2)), x = R() * VW, y = R() * VH, r = 5 + R() * 12; c.fillStyle = it.fx === 'confetti' ? ['#ff5d8f', '#ffd34d', '#3ae0ff'][i % 3] : `rgba(255,236,170,${a})`; c.globalAlpha = a; c.beginPath(); for (let j = 0; j < 8; j++) { const q = j % 2 ? r * .25 : r; c.lineTo(x + Math.cos(j * TAU / 8) * q, y + Math.sin(j * TAU / 8) * q); } c.fill(); } c.globalAlpha = 1; }
  }
  insert(it, u, k) {
    const c = this.ctx, R = rng(this.seed + 5), fill = (...cs) => { const g = c.createLinearGradient(0, 0, 0, VH); cs.forEach((x, i) => g.addColorStop(i / (cs.length - 1), x)); c.fillStyle = g; c.fillRect(0, 0, VW, VH); };
    if (it.ins === 'explosion') { fill('#1a0612', '#4a1020'); const r = 60 + ease(u * 1.3) * 760; for (const [q, col] of [[1, '#ff5a2b'], [.78, '#ff9a3c'], [.54, '#ffd34d'], [.3, '#fff']]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, rr = r * q * (.84 + R() * .34); c.lineTo(640 + Math.cos(a) * rr, 380 + Math.sin(a) * rr * .8); } c.fill(); } for (let i = 0; i < 46; i++) { const a = R() * TAU, d = ease(u) * (240 + R() * 700); c.fillStyle = i % 2 ? '#2a0f1a' : '#ffd98a'; c.save(); c.translate(640 + Math.cos(a) * d, 380 + Math.sin(a) * d); c.rotate(k * 9 * R()); c.fillRect(-9, -6, 18 * R() + 6, 12); c.restore(); } this.lines(.4, '#fff', k); if (u < .16) { c.fillStyle = `rgba(255,255,255,${1 - u / .16})`; c.fillRect(0, 0, VW, VH); } }
    else if (it.ins === 'sword') { fill('#0a0f2a', '#2b3a7a', '#0a0f2a'); c.save(); c.translate(640, 380); c.rotate(-.5); const g = c.createLinearGradient(0, -60, 0, 60); g.addColorStop(0, '#8fa6d9'); g.addColorStop(.48, '#f6faff'); g.addColorStop(.5, '#7d92c4'); g.addColorStop(1, '#c9d6f5'); c.fillStyle = g; c.beginPath(); c.moveTo(-900, -54); c.lineTo(560, -54); c.lineTo(760, 0); c.lineTo(560, 54); c.lineTo(-900, 54); c.fill(); const gx = -800 + u * 1700; const s = c.createLinearGradient(gx - 120, 0, gx + 120, 0); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(.5, '#fff'); s.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = s; c.fillRect(gx - 120, -54, 240, 108); c.restore(); this.lines(.2, '#9fd0ff', k); }
    else if (it.ins === 'runes') { fill('#0a0626', '#2a1560'); c.save(); c.translate(640, 370); c.shadowColor = '#b48cff'; c.shadowBlur = 26; c.strokeStyle = '#e3d2ff'; c.lineWidth = 4; const e = ease(u * 1.6); for (const [r, n, sp] of [[290, 24, .5], [220, 12, -.8], [140, 6, 1.2]]) { c.save(); c.rotate(k * sp); c.beginPath(); c.arc(0, 0, r * e, 0, TAU); c.stroke(); for (let i = 0; i < n; i++) { c.save(); c.rotate(i / n * TAU); c.beginPath(); c.moveTo(0, -r * e); c.lineTo(8, -(r - 22) * e); c.lineTo(-8, -(r - 30) * e); c.stroke(); c.restore(); } if (n === 6) { c.beginPath(); for (let i = 0; i < 7; i++) c.lineTo(Math.cos(i * 2 * TAU / 6 + (i > 3 ? TAU / 6 : 0)) * r * e, Math.sin(i * 2 * TAU / 6 + (i > 3 ? TAU / 6 : 0)) * r * e); c.stroke(); } c.restore(); } c.restore(); }
    else if (it.ins === 'warp') { fill('#02030f', '#0a1140'); for (let i = 0; i < 230; i++) { const a = R() * TAU, z = (R() + u * 1.8) % 1, d = z * z * 900, len = 10 + z * 240 * u; c.strokeStyle = ['#9fd0ff', '#fff', '#c9a8ff'][i % 3]; c.globalAlpha = z; c.lineWidth = 1 + z * 3; c.beginPath(); c.moveTo(640 + Math.cos(a) * d, 360 + Math.sin(a) * d); c.lineTo(640 + Math.cos(a) * (d + len), 360 + Math.sin(a) * (d + len)); c.stroke(); } c.globalAlpha = 1; if (u > .8) { c.fillStyle = `rgba(255,255,255,${(u - .8) * 5})`; c.fillRect(0, 0, VW, VH); } }
    else if (it.ins === 'wave') { fill('#031018', '#06283a'); c.strokeStyle = 'rgba(58,224,255,.15)'; c.lineWidth = 1; for (let x = 0; x < VW; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, VH); c.stroke(); } for (let y = 0; y < VH; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(VW, y); c.stroke(); } c.shadowColor = '#3ae0ff'; c.shadowBlur = 22; c.strokeStyle = '#9ff4ff'; c.lineWidth = 5; c.beginPath(); for (let x = 0; x < VW * Math.min(1, u * 1.5); x += 4) c.lineTo(x, 360 + Math.sin(x * .05 + k * 8) * Math.sin(x * .011) * 140 * Math.abs(Math.sin(x * .021 + k * 3))); c.stroke(); c.shadowBlur = 0; c.fillStyle = '#ff5d7a'; c.font = `44px ${TITLE}`; c.textAlign = 'center'; if (Math.sin(k * 12) > -.3) c.fillText('신호 해독 중', 640, 600); }
    else if (it.ins === 'speed') { const g = c.createLinearGradient(0, 0, VW, 0); g.addColorStop(0, '#1b0b3f'); g.addColorStop(.5, '#8a1c78'); g.addColorStop(1, '#ff6a5c'); c.fillStyle = g; c.fillRect(0, 0, VW, VH); for (let i = 0; i < 90; i++) { const y = R() * VH, v = 1 + R() * 3, x = ((R() * 2 - k * v) % 2 + 2) % 2 * VW - 400; c.fillStyle = ['#fff', '#ffd34d', '#3ae0ff'][i % 3]; c.globalAlpha = .3 + R() * .5; c.fillRect(x, y, 160 + R() * 360, 2 + R() * 7); } c.globalAlpha = 1; }
    else { fill('#0b1022', '#000'); const e = ease(u * 1.5); const g = c.createRadialGradient(640, 360, 0, 640, 360, 80 + 900 * e); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#ffe9a8'); g.addColorStop(1, 'rgba(255,180,80,0)'); c.fillStyle = g; c.fillRect(0, 0, VW, VH); this.lines(.5, '#fff6d8', k); }
  }
  cards(t) {
    const c = this.ctx, s = this.s, D = this.tl.duration; c.textAlign = 'center'; c.lineJoin = 'round';
    const fit = (text, max, size) => { c.font = `${size}px ${TITLE}`; const w = c.measureText(text).width; if (w > max) c.font = `${size * max / w}px ${TITLE}`; };
    if (t < 2.75) {
      const a = clamp(t / .35) * clamp((2.75 - t) / .4), e = ease((t - .25) / .5); c.fillStyle = `rgba(8,4,28,${.62 * a})`; c.fillRect(0, 0, VW, VH); c.save(); c.globalAlpha = a; c.translate(640, 350); c.scale(lerp(1.5, 1, e), lerp(1.5, 1, e)); fit(s.title.split(' — ')[0], 1060, 122); c.lineWidth = 20; c.strokeStyle = '#1b0f3f'; c.strokeText(s.title.split(' — ')[0], 0, 30); const g = c.createLinearGradient(0, -70, 0, 50); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9b2ff'); c.fillStyle = g; c.fillText(s.title.split(' — ')[0], 0, 30); c.restore(); c.save(); c.globalAlpha = a * e; c.fillStyle = '#ffd34d'; c.fillRect(640 - 150 * e, 416, 300 * e, 4); c.font = '600 27px Pretendard'; c.fillStyle = '#e9e2ff'; c.fillText('K-DUB PARTY 오리지널', 640, 466); c.restore();
    }
    if (t < .4) { c.fillStyle = `rgba(5,2,18,${1 - t / .4})`; c.fillRect(0, 0, VW, VH); }
    const u = t - this.tl.endAt; if (u > 0) { const a = clamp(u / .5); c.fillStyle = `rgba(8,4,28,${.85 * a})`; c.fillRect(0, 0, VW, VH); c.save(); c.globalAlpha = a; fit(s.end, 1100, 60); c.fillStyle = '#fff'; c.fillText(s.end, 640, 372); c.restore(); if (D - t < .5) { c.fillStyle = `rgba(5,2,18,${1 - (D - t) / .5})`; c.fillRect(0, 0, VW, VH); } }
  }
}
