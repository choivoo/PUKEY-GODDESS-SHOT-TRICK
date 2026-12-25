// 코드로 그리는 오리지널 캐릭터 리그. 원점 = 발밑 중앙, 키 약 400.
const TAU = Math.PI * 2;
export const mixc = (a, b, k) => { const p = (h) => h.length === 4 ? [1, 2, 3].map((i) => parseInt(h[i] + h[i], 16)) : [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const dark = (c, k = .3) => mixc(c, '#1a1030', k), light = (c, k = .3) => mixc(c, '#ffffff', k);
const OUT = '#1b1230';
function cel(ctx, path, c, x0, x1, cut = .62, lw = 3) {
  const g = ctx.createLinearGradient(x0, -20, x1, 20); const s = dark(c, .28);
  g.addColorStop(0, light(c, .1)); g.addColorStop(cut, c); g.addColorStop(Math.min(1, cut + .012), s); g.addColorStop(1, s);
  ctx.beginPath(); path(ctx); ctx.fillStyle = g; ctx.fill(); if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke(); }
}
const poly = (...p) => (c) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
const rr = (x, y, w, h, r) => (c) => c.roundRect(x, y, w, h, r);
const circ = (x, y, r, ry = r) => (c) => c.ellipse(x, y, r, ry, 0, 0, TAU);

function eye(ctx, x, y, s, look, st, side) {
  const e = st.expr; let open = st.blink ? .08 : 1; if (e === 'angry' || e === 'smug') open *= .72; if (e === 'shock') open *= 1.18; if (e === 'sad') open *= .85;
  if (e === 'happy' && st.mouth < .15) { ctx.beginPath(); ctx.arc(x, y + 6, 11 * s, Math.PI * 1.12, Math.PI * 1.88); ctx.lineWidth = 4; ctx.strokeStyle = OUT; ctx.stroke(); return; }
  const w = 12.5 * s, h = 17 * s * open;
  ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();
  const ir = e === 'shock' ? .62 : 1, ix = x + 2.4, iy = y + 1;
  const g = ctx.createLinearGradient(0, iy - 15 * s, 0, iy + 15 * s); g.addColorStop(0, dark(look.eye, .55)); g.addColorStop(.55, look.eye); g.addColorStop(1, light(look.eye, .5));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(ix, iy, 9.4 * s * ir, 14 * s * ir, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#120a20'; ctx.beginPath(); ctx.ellipse(ix, iy, 4 * s * ir, 6.6 * s * ir, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ix - 3 * s, iy - 6 * s, 3.5 * s, 0, TAU); ctx.arc(ix + 3.6 * s, iy + 5 * s, 1.7 * s, 0, TAU); ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.ellipse(x, y, w + .5, Math.max(h, 1.5), 0, Math.PI * 1.02, Math.PI * 1.98); ctx.lineWidth = 4.6 * s; ctx.strokeStyle = OUT; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + side * w, y - 3); ctx.lineTo(x + side * (w + 5), y - 7); ctx.stroke();
  const by = y - 25 * s - (e === 'shock' ? 7 : 0), t = { angry: 8, sad: -7, smug: side * 4, shock: -2, happy: -2 }[e] ?? 0;
  ctx.beginPath(); ctx.moveTo(x - side * 11, by + t); ctx.quadraticCurveTo(x, by - 4, x + side * 13, by - t * .6 + 1); ctx.lineWidth = 4; ctx.strokeStyle = dark(look.hair ?? '#443355', .45); ctx.stroke();
}
function mouth(ctx, x, y, st, s = 1) {
  const m = st.mouth, e = st.expr; ctx.lineCap = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = 3.2;
  if (m > .12) {
    const w = (e === 'angry' || e === 'shock' ? 15 : 12) * s, h = (5 + 15 * m) * s;
    ctx.save(); ctx.beginPath(); if (e === 'sad' || e === 'shock') ctx.ellipse(x, y, w * .8, h, 0, 0, TAU); else { ctx.moveTo(x - w, y - 3); ctx.quadraticCurveTo(x, y - 6, x + w, y - 3); ctx.quadraticCurveTo(x + w * .7, y + h, x, y + h); ctx.quadraticCurveTo(x - w * .7, y + h, x - w, y - 3); }
    ctx.fillStyle = '#6b1530'; ctx.fill(); ctx.stroke(); ctx.clip(); ctx.fillStyle = '#ff7b8e'; ctx.beginPath(); ctx.ellipse(x, y + h, w * .8, h * .55, 0, 0, TAU); ctx.fill(); if (e !== 'sad' && e !== 'shock') { ctx.fillStyle = '#fff'; ctx.fillRect(x - w, y - 7, w * 2, 6); } ctx.restore(); return;
  }
  ctx.beginPath();
  if (e === 'angry' || e === 'sad') { ctx.moveTo(x - 9, y + 4); ctx.quadraticCurveTo(x, y - 4, x + 9, y + 4); }
  else if (e === 'smug') { ctx.moveTo(x - 8, y + 2); ctx.quadraticCurveTo(x + 4, y + 5, x + 12, y - 5); }
  else if (e === 'shock') ctx.ellipse(x, y + 2, 5, 7, 0, 0, TAU);
  else { ctx.moveTo(x - 9, y); ctx.quadraticCurveTo(x, y + (e === 'happy' ? 9 : 5), x + 9, y); }
  ctx.stroke();
}

const HAIR = {
  back: {
    long: (c) => { c.moveTo(-62, -350); c.bezierCurveTo(-92, -270, -78, -190, -70, -150); c.lineTo(-30, -170); c.lineTo(30, -170); c.lineTo(70, -150); c.bezierCurveTo(80, -200, 92, -270, 62, -350); c.closePath(); },
    bob: (c) => { c.moveTo(-64, -350); c.bezierCurveTo(-90, -290, -76, -250, -62, -244); c.lineTo(62, -244); c.bezierCurveTo(76, -250, 90, -290, 64, -350); c.closePath(); },
    twin: (c) => { for (const s of [-1, 1]) { c.moveTo(s * 50, -365); c.bezierCurveTo(s * 130, -370, s * 120, -240, s * 92, -170); c.bezierCurveTo(s * 86, -230, s * 74, -280, s * 48, -320); c.closePath(); } },
    pony: (c) => { c.moveTo(-20, -385); c.bezierCurveTo(-120, -400, -130, -260, -88, -190); c.bezierCurveTo(-92, -260, -70, -310, -40, -340); c.closePath(); },
    wild: (c) => { c.moveTo(-60, -380); const p = [-100, -350, -78, -330, -108, -280, -80, -275, -96, -220, -58, -240, 58, -240, 96, -220, 80, -275, 108, -280, 78, -330, 100, -350, 60, -380]; for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); },
  },
  front: {
    short: [-66, -300, -70, -345, -52, -388, -8, -404, 40, -394, 68, -352, 66, -300, 54, -330, 38, -346, 24, -322, 8, -348, -12, -320, -28, -350, -44, -322, -54, -336],
    spiky: [-68, -298, -82, -350, -66, -362, -72, -402, -38, -396, -30, -430, 0, -404, 26, -434, 36, -400, 72, -410, 64, -372, 84, -352, 68, -298, 56, -334, 40, -350, 28, -318, 8, -350, -10, -314, -28, -350, -44, -320, -54, -338],
    bang: [-66, -290, -74, -350, -48, -394, 0, -406, 48, -394, 74, -350, 66, -290, 58, -322, 40, -330, 20, -326, 0, -331, -20, -326, -40, -330, -58, -322],
    part: [-66, -285, -74, -350, -46, -394, 0, -406, 46, -394, 74, -350, 66, -285, 60, -330, 34, -362, 10, -378, -10, -352, -36, -330, -56, -322],
    slick: [-64, -316, -70, -355, -46, -398, 4, -410, 52, -396, 70, -352, 64, -316, 60, -345, 40, -366, 0, -374, -42, -364, -58, -345],
  },
};
const STYLE = { short: ['', 'short'], spiky: ['', 'spiky'], long: ['long', 'part'], bob: ['bob', 'bang'], twin: ['twin', 'bang'], pony: ['pony', 'part'], wild: ['wild', 'spiky'], slick: ['', 'slick'], hime: ['long', 'bang'], bald: ['', ''] };

function human(ctx, L, st) {
  const acc = L.acc ?? [], has = (a) => acc.includes(a), br = Math.sin(st.t * 2.1 + (L.seed ?? 0)) * 1.6, w = L.wide ?? 1, talk = st.mouth * 2;
  const c1 = L.c1, c2 = L.c2, skirt = ['robe', 'dress', 'hanbok'].includes(L.outfit);
  if (has('cape')) cel(ctx, (c) => { const s = Math.sin(st.t * 1.8) * 9; c.moveTo(-44, -232); c.lineTo(44, -232); c.bezierCurveTo(80, -150, 96 + s, -60, 92 + s, -14); c.quadraticCurveTo(40, -26, 0 + s, -8); c.quadraticCurveTo(-50, -28, -88 + s, -10); c.bezierCurveTo(-94, -70, -76, -150, -44, -232); c.closePath(); }, L.cape ?? '#8b1e3f', -90, 90);
  if (has('wings')) for (const s of [-1, 1]) cel(ctx, poly(s * 30, -210, s * 150, -300 + Math.sin(st.t * 3) * 10, s * 128, -230, s * 150, -200, s * 104, -180, s * 112, -140, s * 34, -150), L.wing ?? '#4b2b73', -150, 150);
  const [hb, hf] = STYLE[L.hairStyle] ?? STYLE.short;
  ctx.save(); ctx.translate(0, br); if (hb) cel(ctx, HAIR.back[hb], dark(L.hair, .12), -90, 90, .7); ctx.restore();
  // 다리
  if (!skirt) for (const s of [-1, 1]) { cel(ctx, rr(s * 21 * w - 15, -112, 30, 100, 9), L.pants ?? dark(c1, .35), s * 21 - 15, s * 21 + 15); cel(ctx, rr(s * 23 * w - 19, -18, 40, 18, [10, 10, 4, 4]), L.shoes ?? '#2b2238', -40, 40); }
  else { for (const s of [-1, 1]) cel(ctx, rr(s * 18 - 13, -16, 30, 16, 7), L.shoes ?? '#2b2238', -40, 40); }
  // 팔
  const arm = (s, pose) => {
    ctx.save(); ctx.translate(s * 42 * w, -214 + br);
    const a = { idle: [.16, .1], point: [1.45, 0], raise: [2.75, .15], hip: [.75, -1.6], cross: [.35, -1.9], fist: [.8, -2.2], hold: [.55, -1.15], shrug: [.7, 1.5], down: [.08, 0] }[pose] ?? [.16, .1];
    const j = pose === 'idle' || pose === 'down' ? Math.sin(st.t * 1.7 + s) * .03 : Math.sin(st.t * 9) * .05 * talk;
    ctx.rotate(-s * (a[0] + j)); cel(ctx, rr(-13, -8, 26, 66, 13), L.sleeve ?? c1, -13, 13);
    ctx.translate(0, 52); ctx.rotate(-s * a[1]); cel(ctx, rr(-11.5, -8, 23, 56, 11), has('gauntlet') ? '#b9c2d6' : L.sleeve ?? c1, -12, 12); ctx.translate(0, 54);
    if (has('sword') && s === 1) { ctx.save(); ctx.rotate(s * (pose === 'raise' ? .1 : pose === 'point' ? 0 : 1.9)); cel(ctx, poly(-7, 6, 7, 6, 6, 170, 0, 190, -6, 170), L.blade ?? '#dfe8ff', -7, 7, .5, 2.5); cel(ctx, rr(-24, 0, 48, 9, 4), '#d9a441', -24, 24, .6, 2.5); ctx.restore(); }
    if (has('staff') && s === 1) { ctx.save(); ctx.rotate(s * (a[0] + a[1]) - (pose === 'raise' ? .25 : 0)); cel(ctx, rr(-5, -150, 10, 270, 4), '#8a5a33', -5, 5, .6, 2.5); ctx.shadowColor = L.orb ?? '#7df9ff'; ctx.shadowBlur = 30; ctx.fillStyle = L.orb ?? '#7df9ff'; ctx.beginPath(); ctx.arc(0, -160, 17 + Math.sin(st.t * 5) * 2, 0, TAU); ctx.fill(); ctx.restore(); }
    if (has('gun') && s === 1) { ctx.save(); ctx.rotate(s * (a[0] + a[1]) - (pose === 'point' ? Math.PI / 2 * 0 : 0)); cel(ctx, poly(-6, -8, 52, -8, 52, 8, 10, 8, 6, 26, -8, 26), '#4b5570', -6, 52, .7, 2.5); ctx.restore(); }
    if (has('mic') && s === 1) { cel(ctx, rr(-5, 0, 10, 34, 4), '#333', -5, 5, .6, 2); cel(ctx, circ(0, 40, 10), '#888', -10, 10, .6, 2); }
    if (has('ladle') && s === 1) { cel(ctx, rr(-4, 0, 8, 60, 4), '#c9ced9', -4, 4, .6, 2); cel(ctx, circ(0, 66, 14, 10), '#c9ced9', -14, 14, .6, 2); }
    cel(ctx, circ(0, 0, 12.5), has('gloves') ? '#222' : L.skin, -12, 12, .7, 2.6); ctx.restore();
  };
  const P = Array.isArray(st.pose) ? st.pose : [st.pose, st.pose === 'point' || st.pose === 'raise' ? 'idle' : st.pose];
  if (!['cross', 'fist', 'hold'].includes(P[1])) arm(-1, P[1]);
  // 몸통
  ctx.save(); ctx.translate(0, br * .6);
  if (skirt) cel(ctx, (c) => { c.moveTo(-40 * w, -232); c.lineTo(40 * w, -232); c.lineTo(38 * w, -160); c.quadraticCurveTo(82, -70, 74, -10); c.quadraticCurveTo(0, 4, -74, -10); c.quadraticCurveTo(-82, -70, -38 * w, -160); c.closePath(); }, c1, -74, 74);
  else cel(ctx, (c) => { c.moveTo(-46 * w, -226); c.quadraticCurveTo(0, -244, 46 * w, -226); c.lineTo(42 * w, -104); c.quadraticCurveTo(0, -92, -42 * w, -104); c.closePath(); }, c1, -46, 46);
  const O = L.outfit;
  if (O === 'armor') { cel(ctx, poly(-36, -222, 36, -222, 28, -160, 0, -146, -28, -160), c2, -36, 36, .55); ctx.fillStyle = L.gem ?? '#ffd76a'; ctx.shadowColor = L.gem ?? '#ffd76a'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(0, -190, 8, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; for (const s of [-1, 1]) cel(ctx, circ(s * 50 * w, -218, 23, 17), c2, s * 50 - 23, s * 50 + 23); cel(ctx, rr(-42 * w, -122, 84 * w, 16, 5), '#5b3b22', -42, 42); }
  if (O === 'suit' || O === 'trench') { cel(ctx, poly(-15, -234, 15, -234, 0, -170), '#f6f4ff', -15, 15, .7, 2); cel(ctx, poly(-5, -228, 5, -228, 7, -178, 0, -168, -7, -178), c2, -6, 6, .6, 2); for (const s of [-1, 1]) cel(ctx, poly(s * 15, -236, s * 32, -230, s * 22, -190, s * 3, -160), light(c1, .12), -30, 30, .6, 2.4); if (O === 'trench') cel(ctx, rr(-44, -140, 88, 14, 3), dark(c1, .3), -44, 44, .6, 2); }
  if (O === 'uniform') { cel(ctx, poly(-30, -234, 0, -196, 30, -234, 40, -206, 0, -172, -40, -206), c2, -40, 40, .6, 2.4); cel(ctx, poly(-10, -192, 0, -184, 10, -192, 12, -162, 0, -172, -12, -162), L.tie ?? '#ff5577', -12, 12, .6, 2); }
  if (O === 'hoodie') { cel(ctx, (c) => { c.moveTo(-36, -236); c.quadraticCurveTo(0, -190, 36, -236); c.quadraticCurveTo(30, -206, 0, -200); c.quadraticCurveTo(-30, -206, -36, -236); c.closePath(); }, c2, -36, 36, .6, 2.4); cel(ctx, rr(-26, -146, 52, 30, 9), dark(c1, .12), -26, 26, .6, 2); }
  if (O === 'space') { cel(ctx, rr(-30, -214, 60, 44, 9), c2, -30, 30, .6, 2.4); for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#5dffb0', '#ffd34d', '#ff5d7a'][i]; ctx.globalAlpha = .5 + .5 * Math.sin(st.t * 4 + i * 2); ctx.beginPath(); ctx.arc(-16 + i * 16, -192, 5, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; cel(ctx, rr(-43, -124, 86, 13, 4), dark(c2, .3), -43, 43, .6, 2); }
  if (O === 'robe') { cel(ctx, poly(-14, -234, 14, -234, 16, -6, -16, -6), c2, -14, 14, .6, 2.4); cel(ctx, rr(-40, -168, 80, 13, 4), L.belt ?? '#d9a441', -40, 40, .6, 2.4); }
  if (O === 'dress') { cel(ctx, (c) => { c.moveTo(-40, -230); c.quadraticCurveTo(0, -196, 40, -230); c.lineTo(38, -212); c.quadraticCurveTo(0, -180, -38, -212); c.closePath(); }, c2, -40, 40, .6, 2.4); cel(ctx, rr(-38, -168, 76, 12, 4), c2, -38, 38, .6, 2.4); }
  if (O === 'hanbok') { cel(ctx, poly(-42, -234, 42, -234, 44, -168, -44, -168), c2, -44, 44, .6, 2.4); cel(ctx, poly(-16, -236, 2, -198, 18, -236, 24, -232, 4, -186, -22, -232), '#fff', -20, 20, .7, 2); cel(ctx, poly(2, -190, 12, -188, 20, -110, 8, -112), L.tie ?? '#e4455e', 2, 20, .6, 2); }
  if (O === 'apron') { cel(ctx, poly(-26, -214, 26, -214, 36, -104, -36, -104), c2, -36, 36, .62, 2.4); cel(ctx, rr(-18, -150, 36, 26, 5), dark(c2, .1), -18, 18, .6, 2); }
  if (O === 'sport') { ctx.fillStyle = c2; for (const s of [-1, 1]) { ctx.beginPath(); ctx.roundRect(s * 34 - 4, -220, 8, 110, 3); ctx.fill(); } ctx.font = '900 34px "Pretendard"'; ctx.textAlign = 'center'; ctx.fillText(L.num ?? '7', 0, -158); }
  if (has('scarf')) cel(ctx, (c) => { const s = Math.sin(st.t * 3) * 14; c.moveTo(-34, -240); c.quadraticCurveTo(0, -214, 34, -240); c.lineTo(36, -220); c.quadraticCurveTo(0, -196, -20, -210); c.lineTo(-86 - s, -178 + s); c.lineTo(-70 - s, -200 + s); c.lineTo(-36, -222); c.closePath(); }, L.scarf ?? '#e4455e', -80, 36);
  ctx.restore();
  // 머리
  ctx.save(); ctx.translate(0, br - talk * 1.2); ctx.translate(0, -250); ctx.rotate((st.tilt ?? 0) + Math.sin(st.t * 1.3 + (L.seed ?? 0)) * .012); ctx.translate(0, 250);
  cel(ctx, rr(-12, -262, 24, 34, 6), dark(L.skin, .12), -12, 12, .6, 2.6);
  for (const s of [-1, 1]) cel(ctx, has('elf') ? poly(s * 56, -316, s * 98, -338, s * 58, -292) : circ(s * 62, -308, 10, 13), L.skin, -70, 70, .75, 2.6);
  cel(ctx, (c) => { c.moveTo(-61, -330); c.bezierCurveTo(-66, -400, 66, -400, 61, -330); c.bezierCurveTo(61, -278, 26, -252, 0, -250); c.bezierCurveTo(-26, -252, -61, -278, -61, -330); c.closePath(); }, L.skin, -66, 66, .8);
  if (['happy', 'smug'].includes(st.expr) || has('blush')) { ctx.fillStyle = 'rgba(255,90,120,.28)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 38 + 4, -290, 11, 6, 0, 0, TAU); ctx.fill(); } }
  const es = L.eyeSize ?? 1; if (!has('mask') || has('visor')) { eye(ctx, -23, -314, es, L, st, -1); eye(ctx, 31, -314, es, L, st, 1); } else { eye(ctx, -23, -314, es, L, st, -1); eye(ctx, 31, -314, es, L, st, 1); }
  ctx.beginPath(); ctx.moveTo(5, -296); ctx.lineTo(8, -290); ctx.lineWidth = 2.4; ctx.strokeStyle = dark(L.skin, .5); ctx.stroke();
  if (has('beard')) cel(ctx, (c) => { c.moveTo(-58, -304); c.quadraticCurveTo(-52, -274, -14, -284); c.quadraticCurveTo(4, -290, 20, -284); c.quadraticCurveTo(54, -274, 58, -304); c.quadraticCurveTo(58, -230, 6, L.longBeard ? -160 : -218); c.quadraticCurveTo(-56, -230, -58, -304); c.closePath(); }, L.beard ?? L.hair, -58, 58, .7);
  if (has('mask')) cel(ctx, (c) => { c.moveTo(-60, -304); c.quadraticCurveTo(4, -288, 60, -304); c.quadraticCurveTo(56, -262, 0, -249); c.quadraticCurveTo(-56, -262, -60, -304); c.closePath(); }, L.mask ?? '#2a2340', -60, 60, .7); else mouth(ctx, 5, -272, st);
  if (has('scar')) { ctx.beginPath(); ctx.moveTo(40, -344); ctx.lineTo(26, -288); ctx.lineWidth = 3.4; ctx.strokeStyle = '#a8394d'; ctx.stroke(); }
  if (has('glasses')) { ctx.lineWidth = 3.6; ctx.strokeStyle = L.glasses ?? '#22203a'; ctx.beginPath(); ctx.roundRect(-44, -332, 40, 34, 11); ctx.roundRect(12, -332, 40, 34, 11); ctx.moveTo(-4, -318); ctx.lineTo(12, -318); ctx.stroke(); ctx.fillStyle = 'rgba(180,220,255,.16)'; ctx.fill(); }
  if (has('visor')) { ctx.fillStyle = 'rgba(90,240,255,.55)'; ctx.beginPath(); ctx.roundRect(-58, -334, 120, 36, 14); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-46, -328, 40, 4); }
  if (hf) { cel(ctx, poly(...HAIR.front[hf]), L.hair, -78, 78, .7); ctx.save(); ctx.beginPath(); poly(...HAIR.front[hf])(ctx); ctx.clip(); ctx.beginPath(); ctx.ellipse(-8, -372, 44, 9, -.12, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.26)'; ctx.fill(); ctx.restore(); }
  if (has('crown')) cel(ctx, poly(-42, -388, -50, -436, -24, -412, 0, -446, 24, -412, 50, -436, 42, -388), '#ffc93c', -50, 50, .6);
  if (has('tiara')) cel(ctx, poly(-36, -386, -16, -396, 0, -420, 16, -396, 36, -386, 0, -392), '#dff2ff', -36, 36, .6, 2.4);
  if (has('horns')) for (const s of [-1, 1]) cel(ctx, (c) => { c.moveTo(s * 30, -388); c.bezierCurveTo(s * 50, -440, s * 90, -430, s * 84, -470); c.bezierCurveTo(s * 116, -420, s * 90, -380, s * 54, -370); c.closePath(); }, L.horn ?? '#4a2433', -90, 90, .6);
  if (has('catears')) for (const s of [-1, 1]) { cel(ctx, poly(s * 22, -396, s * 62, -442, s * 66, -366), L.hair, -66, 66, .7); ctx.fillStyle = '#ff9db0'; ctx.beginPath(); poly(s * 36, -396, s * 57, -426, s * 59, -378)(ctx); ctx.fill(); }
  if (has('halo')) { ctx.beginPath(); ctx.ellipse(0, -432 + Math.sin(st.t * 2) * 3, 44, 11, 0, 0, TAU); ctx.lineWidth = 7; ctx.strokeStyle = '#ffe27a'; ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 20; ctx.stroke(); ctx.shadowBlur = 0; }
  if (has('wizard')) { cel(ctx, circ(0, -376, 96, 17), L.hat ?? c1, -96, 96, .6); cel(ctx, (c) => { c.moveTo(-54, -382); c.quadraticCurveTo(-26, -450, 40, -500); c.quadraticCurveTo(34, -440, 56, -382); c.quadraticCurveTo(0, -370, -54, -382); c.closePath(); }, L.hat ?? c1, -54, 54, .6); }
  if (has('cap')) { cel(ctx, (c) => { c.moveTo(-66, -356); c.bezierCurveTo(-66, -424, 66, -424, 66, -356); c.closePath(); }, L.hat ?? c2, -66, 66, .65); cel(ctx, rr(10, -364, 86, 13, 7), dark(L.hat ?? c2, .15), 10, 96, .7); }
  if (has('chef')) { cel(ctx, (c) => { c.moveTo(-46, -384); c.bezierCurveTo(-94, -430, -50, -470, -24, -456); c.bezierCurveTo(-10, -484, 24, -484, 34, -456); c.bezierCurveTo(74, -466, 90, -420, 46, -384); c.closePath(); }, '#ffffff', -80, 80, .65); }
  if (has('helmet')) { cel(ctx, (c) => { c.moveTo(-70, -318); c.bezierCurveTo(-78, -426, 78, -426, 70, -318); c.lineTo(58, -340); c.quadraticCurveTo(0, -364, -58, -340); c.closePath(); }, L.helm ?? c2, -70, 70, .6); cel(ctx, poly(-6, -412, 6, -412, 14, -350, -14, -350), L.gem ?? '#e4455e', -10, 10, .6, 2.4); }
  if (has('headset')) { ctx.beginPath(); ctx.arc(0, -326, 71, Math.PI * 1.08, Math.PI * 1.92); ctx.lineWidth = 8; ctx.strokeStyle = '#2d3350'; ctx.stroke(); for (const s of [-1, 1]) cel(ctx, rr(s * 68 - 10, -330, 20, 36, 9), L.glow ?? '#7c5cff', -78, 78, .6); ctx.beginPath(); ctx.moveTo(-66, -298); ctx.quadraticCurveTo(-52, -262, -22, -264); ctx.lineWidth = 4; ctx.stroke(); }
  if (has('bow')) for (const s of [-1, 1]) cel(ctx, poly(34, -396, 34 + s * 34, -418, 34 + s * 30, -376), L.bow ?? '#ff5d8f', 0, 70, .6, 2.6);
  if (has('gat')) { cel(ctx, circ(0, -378, 112, 15), '#17131f', -110, 110, .6); cel(ctx, rr(-42, -450, 84, 72, 6), '#17131f', -42, 42, .6); }
  if (has('bandage')) { cel(ctx, rr(-66, -372, 132, 16, 4), '#f4f1ea', -66, 66, .7, 2); }
  ctx.restore();
  if (!['idle', 'down'].includes(P[1]) && ['cross', 'fist', 'hold'].includes(P[1])) arm(-1, P[1]);
  arm(1, P[0]);
}

const face = (ctx, L, st, y, sc = 1) => { ctx.save(); ctx.translate(0, y); ctx.scale(sc, sc); ctx.translate(0, 314); eye(ctx, -23, -314, 1, L, st, -1); eye(ctx, 31, -314, 1, L, st, 1); mouth(ctx, 5, -280, st); ctx.restore(); };
const limb = (ctx, x, y, a, len, c, w = 14) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); cel(ctx, rr(-w / 2, 0, w, len, w / 2), c, -w / 2, w / 2, .6, 2.6); ctx.restore(); };
const CREATURES = {
  robot(ctx, L, st) {
    const b = Math.sin(st.t * 2) * 2; for (const s of [-1, 1]) { limb(ctx, s * 26, -100, 0, 86, '#8792ad', 18); cel(ctx, rr(s * 28 - 24, -20, 48, 20, 7), L.c2, -50, 50); const up = st.pose === 'raise'; limb(ctx, s * 62, -206 + b, up ? Math.PI - s * .3 : -s * (.3 + (st.mouth * .25)), 92, '#8792ad', 18); }
    cel(ctx, rr(-62, -222 + b, 124, 126, 22), L.c1, -62, 62); cel(ctx, rr(-34, -196 + b, 68, 46, 9), '#14203a', -34, 34, .9); ctx.strokeStyle = L.eye; ctx.lineWidth = 3; ctx.beginPath(); for (let x = -28; x <= 28; x += 2) { const y = -173 + b + Math.sin(x * .3 + st.t * 9) * (3 + st.mouth * 15); x === -28 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
    cel(ctx, rr(-12, -240 + b, 24, 22, 4), '#66708c', -12, 12); cel(ctx, rr(-72, -352 + b, 144, 116, 30), L.c1, -72, 72); cel(ctx, rr(-56, -334 + b, 112, 78, 20), '#10182e', -56, 56, .92);
    ctx.shadowColor = L.eye; ctx.shadowBlur = 18; ctx.fillStyle = L.eye; for (const s of [-1, 1]) { ctx.beginPath(); if (st.blink) ctx.roundRect(s * 24 - 10, -302 + b, 20, 4, 2); else if (st.expr === 'happy') { ctx.lineWidth = 6; ctx.strokeStyle = L.eye; ctx.arc(s * 24, -294 + b, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.beginPath(); } else if (st.expr === 'angry') poly(s * 38, -318 + b, s * 10, -302 + b, s * 14, -290 + b, s * 38, -290 + b)(ctx); else ctx.roundRect(s * 24 - 9, -314 + b, 18, st.expr === 'shock' ? 30 : 24, 8); ctx.fill(); }
    ctx.fillRect(-18, -274 + b - st.mouth * 4, 36, 3 + st.mouth * 11); ctx.shadowBlur = 0; ctx.beginPath(); ctx.moveTo(0, -352 + b); ctx.lineTo(0, -380 + b); ctx.lineWidth = 5; ctx.strokeStyle = OUT; ctx.stroke(); cel(ctx, circ(0, -388 + b, 11), Math.sin(st.t * 6) > 0 ? '#ff5d7a' : L.c2, -11, 11);
  },
  cat(ctx, L, st) {
    const b = Math.sin(st.t * 2.4) * 2; ctx.save(); ctx.translate(-60, -60); ctx.rotate(Math.sin(st.t * 2.2) * .25); cel(ctx, (c) => { c.moveTo(20, 20); c.bezierCurveTo(-60, 10, -70, -70, -40, -110); c.bezierCurveTo(-26, -116, -20, -100, -28, -90); c.bezierCurveTo(-40, -50, -20, -20, 26, -10); c.closePath(); }, L.c1, -60, 20); ctx.restore();
    cel(ctx, (c) => { c.moveTo(-40, -190 + b); c.bezierCurveTo(-92, -90, -80, 0, -48, 0); c.lineTo(48, 0); c.bezierCurveTo(80, 0, 92, -90, 40, -190 + b); c.closePath(); }, L.c1, -80, 80); cel(ctx, circ(0, -66, 40, 54), L.c2, -40, 40, .75, 0);
    if (st.pose === 'raise' || st.pose === 'point') limb(ctx, 46, -150, st.pose === 'raise' ? 2.7 : -1.4, 78, L.c1, 26); for (const s of [-1, 1]) cel(ctx, circ(s * 26, -9, 22, 13), L.c2, -40, 40, .7, 2.6);
    ctx.save(); ctx.translate(0, b - st.mouth * 2); for (const s of [-1, 1]) { cel(ctx, poly(s * 24, -300, s * 74, -352, s * 78, -262), L.c1, -78, 78, .7); ctx.fillStyle = '#ff9db0'; ctx.beginPath(); poly(s * 42, -300, s * 68, -330, s * 70, -280)(ctx); ctx.fill(); }
    cel(ctx, circ(0, -248, 84, 70), L.c1, -84, 84, .78); cel(ctx, circ(5, -222, 38, 26), L.c2, -40, 40, .85, 0); face(ctx, L, st, -258, 1.08); ctx.fillStyle = '#ff7b95'; ctx.beginPath(); poly(-2, -242, 14, -242, 6, -233)(ctx); ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = OUT; for (const s of [-1, 1]) for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(6 + s * 44, -226 + k * 6); ctx.lineTo(6 + s * 96, -228 + k * 15); ctx.stroke(); }
    if (L.acc?.includes('tie')) cel(ctx, poly(-8, -186, 8, -186, 12, -120, 0, -104, -12, -120), '#e4455e', -10, 10); if (L.acc?.includes('crown')) cel(ctx, poly(-34, -308, -42, -350, -18, -330, 0, -360, 18, -330, 42, -350, 34, -308), '#ffc93c', -40, 40); if (L.acc?.includes('glasses')) { ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(-24, -258, 23, 0, TAU); ctx.moveTo(56, -258); ctx.arc(33, -258, 23, 0, TAU); ctx.stroke(); } ctx.restore();
  },
  slime(ctx, L, st) {
    const q = Math.sin(st.t * 4) * .05 + st.mouth * .06; ctx.save(); ctx.scale(1 + q, 1 - q); ctx.globalAlpha = .93; cel(ctx, (c) => { c.moveTo(-100, 0); c.bezierCurveTo(-134, -104, -84, -208, 0, -210); c.bezierCurveTo(84, -208, 134, -104, 100, 0); c.closePath(); }, L.c1, -110, 110, .72, 4); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(-46, -140, 14, 26, .5, 0, TAU); ctx.fill(); face(ctx, L, st, -96, 1.2); if (L.acc?.includes('crown')) cel(ctx, poly(-34, -202, -44, -250, -18, -228, 0, -262, 18, -228, 44, -250, 34, -202), '#ffc93c', -44, 44); if (L.acc?.includes('helmet')) cel(ctx, (c) => { c.moveTo(-50, -186); c.bezierCurveTo(-46, -262, 46, -262, 50, -186); c.closePath(); }, '#b9c2d6', -50, 50); ctx.restore();
  },
  ghost(ctx, L, st) {
    ctx.save(); ctx.translate(0, -30 + Math.sin(st.t * 1.8) * 12); ctx.globalAlpha = .92; ctx.shadowColor = L.c1; ctx.shadowBlur = 34; cel(ctx, (c) => { c.moveTo(-74, -190); c.bezierCurveTo(-74, -330, 74, -330, 74, -190); c.lineTo(82, -20); for (let i = 0; i < 4; i++) { const x = 82 - i * 41; c.quadraticCurveTo(x - 10, 14 + Math.sin(st.t * 5 + i) * 9, x - 20.5, -14); c.quadraticCurveTo(x - 31, -40, x - 41, -20); } c.closePath(); }, L.c1, -82, 82, .74); ctx.shadowBlur = 0; for (const s of [-1, 1]) limb(ctx, s * 70, -160, st.pose === 'raise' ? Math.PI - s * .5 : -s * .9, 50, L.c1, 22); face(ctx, L, st, -200, 1.2); if (L.acc?.includes('cap')) { cel(ctx, (c) => { c.moveTo(-62, -254); c.bezierCurveTo(-60, -322, 60, -322, 62, -254); c.closePath(); }, L.c2, -62, 62); cel(ctx, rr(10, -262, 80, 12, 6), L.c2, 10, 90); } ctx.restore();
  },
  dragon(ctx, L, st) {
    const b = Math.sin(st.t * 1.6) * 4, f = Math.sin(st.t * 2.4) * 16; for (const s of [-1, 1]) cel(ctx, poly(s * 40, -220, s * 190, -350 + f, s * 176, -260 + f, s * 214, -230 + f, s * 160, -200, s * 170, -150, s * 50, -140), L.c2, -210, 210, .6);
    cel(ctx, (c) => { c.moveTo(-60, -230); c.bezierCurveTo(-120, -100, -110, 0, -70, 0); c.lineTo(70, 0); c.bezierCurveTo(110, 0, 120, -100, 60, -230); c.closePath(); }, L.c1, -110, 110); cel(ctx, circ(4, -90, 56, 86), light(L.c1, .55), -56, 56, .75, 2); for (const s of [-1, 1]) { cel(ctx, circ(s * 48, -10, 34, 18), L.c1, -80, 80); limb(ctx, s * 66, -190, st.pose === 'raise' ? Math.PI - s * .4 : -s * .5, 70, L.c1, 28); }
    ctx.save(); ctx.translate(0, b); for (const s of [-1, 1]) cel(ctx, (c) => { c.moveTo(s * 34, -372); c.bezierCurveTo(s * 50, -420, s * 100, -420, s * 96, -462); c.bezierCurveTo(s * 126, -400, s * 90, -360, s * 64, -350); c.closePath(); }, '#f2e3c0', -100, 100); cel(ctx, circ(0, -310, 92, 78), L.c1, -92, 92, .76); cel(ctx, circ(6, -272, 58, 34), light(L.c1, .35), -58, 58, .8, 2); ctx.fillStyle = OUT; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(6 + s * 17, -290, 4, 6, 0, 0, TAU); ctx.fill(); } ctx.save(); ctx.translate(0, -330); ctx.scale(1.2, 1.2); ctx.translate(0, 314); eye(ctx, -23, -314, 1, L, st, -1); eye(ctx, 31, -314, 1, L, st, 1); ctx.restore(); mouth(ctx, 6, -264, st, 1.5); if (L.acc?.includes('apron')) cel(ctx, rr(-48, -170, 104, 130, 16), '#ff9db0', -48, 56); ctx.restore();
  },
  fridge(ctx, L, st) {
    const b = Math.sin(st.t * 2) * 1.5; for (const s of [-1, 1]) cel(ctx, rr(s * 48 - 14, -16, 28, 16, 4), '#444c63', -60, 60); cel(ctx, rr(-88, -380 + b, 176, 366, 22), L.c1, -88, 88, .8); ctx.beginPath(); ctx.moveTo(-88, -160 + b); ctx.lineTo(88, -160 + b); ctx.lineWidth = 4; ctx.strokeStyle = OUT; ctx.stroke(); cel(ctx, rr(-74, -210 + b, 12, 40, 5), '#c4cbdc', -74, -62); cel(ctx, rr(-74, -146 + b, 12, 60, 5), '#c4cbdc', -74, -62); face(ctx, L, st, -286 + b, 1.5); cel(ctx, rr(24, -130 + b, 42, 42, 4), '#ffe27a', 24, 66, .8, 2); for (const s of [-1, 1]) limb(ctx, s * 88, -220, st.pose === 'raise' ? Math.PI - s * .4 : -s * .5, 76, '#66708c', 14);
  },
  ramen(ctx, L, st) {
    const b = Math.sin(st.t * 3) * 2; for (const s of [-1, 1]) { limb(ctx, s * 28, -40, 0, 34, '#ffd9a0', 14); limb(ctx, s * 76, -140, st.pose === 'raise' ? Math.PI - s * .4 : -s * .8, 56, '#ffd9a0', 14); } cel(ctx, poly(-92, -240 + b, 92, -240 + b, 66, -30, -66, -30), L.c1, -92, 92, .75); cel(ctx, poly(-88, -206 + b, 88, -206 + b, 84, -176 + b, -84, -176 + b), L.c2, -88, 88, .75, 2); face(ctx, L, st, -122 + b, 1.15); cel(ctx, rr(-100, -260 + b, 200, 24, 11), '#fff', -100, 100, .8); ctx.save(); ctx.translate(-96, -258 + b); ctx.rotate(-.35 - st.mouth * .3); cel(ctx, rr(0, -8, 186, 10, 5), '#f3f0ff', 0, 186, .8); ctx.restore(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 7; ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let k = 0; k < 12; k++) { const y = -290 - k * 8, x = -30 + i * 34 + Math.sin(k * .7 + st.t * 4 + i) * 7; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.globalAlpha = .4; ctx.stroke(); } ctx.globalAlpha = 1;
  },
  duck(ctx, L, st) {
    const b = Math.sin(st.t * 3) * 3; for (const s of [-1, 1]) cel(ctx, circ(s * 26, -7, 24, 9), '#ff9a3c', -40, 40); cel(ctx, circ(0, -80, 78, 74), L.c1, -78, 78, .74); for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 66, -110); ctx.rotate(-s * (.5 + st.mouth * .7 + (st.pose === 'raise' ? 1.6 : 0))); cel(ctx, circ(0, 34, 19, 42), dark(L.c1, .08), -20, 20); ctx.restore(); } ctx.save(); ctx.translate(0, b); cel(ctx, circ(0, -206, 66, 62), L.c1, -66, 66, .76); ctx.save(); ctx.translate(0, -218); ctx.translate(0, 314); eye(ctx, -26, -314, 1, L, st, -1); eye(ctx, 32, -314, 1, L, st, 1); ctx.restore(); const o = st.mouth * 14; if (o > 1) cel(ctx, circ(6, -184 + o, 26, 9), '#e07820', -26, 32, .7, 2.6); cel(ctx, circ(6, -188, 34, 11), '#ff9a3c', -30, 40, .7); if (L.acc?.includes('crown')) cel(ctx, poly(-28, -262, -36, -302, -14, -284, 0, -312, 14, -284, 36, -302, 28, -262), '#ffc93c', -36, 36); if (L.acc?.includes('scarf')) cel(ctx, rr(-52, -156, 104, 20, 10), '#e4455e', -52, 52); ctx.restore();
  },
};
const HEAD = { robot: -300, cat: -250, slime: -100, ghost: -225, dragon: -310, fridge: -285, ramen: -130, duck: -205 };
export const headY = (L) => HEAD[L.type] ?? -315;
export function drawCharacter(ctx, look, st) { (CREATURES[look.type] ?? human)(ctx, look, { pose: 'idle', expr: 'normal', mouth: 0, ...st }); }
