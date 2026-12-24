// 자동 생성 파일 – 직접 고치지 말고 blender/fx.py 를 고친 뒤 `python tools/py2js.py blender/fx.py web/fx.js` 를 실행하세요.
import { Rng, hash1, mod } from './rng.js';

function clamp(x) {
  return Math.max(0, Math.min(1, x));
}

function sm(x) {
  x = Math.max(0, Math.min(1, x));
  return ((x * x) * (3 - (2 * x)));
}

function vn(x, s) {
  let i = Math.floor(x);
  let f = (x - i);
  return (hash1(i, s) + ((((hash1((i + 1), s) - hash1(i, s)) * f) * f) * (3 - (2 * f))));
}

function add(a, b) {
  return [(a[0] + b[0]), (a[1] + b[1]), (a[2] + b[2])];
}

function sub(a, b) {
  return [(a[0] - b[0]), (a[1] - b[1]), (a[2] - b[2])];
}

function mul(a, k) {
  return [(a[0] * k), (a[1] * k), (a[2] * k)];
}

function mad(a, b, k) {
  return [(a[0] + (b[0] * k)), (a[1] + (b[1] * k)), (a[2] + (b[2] * k))];
}

function lerp(a, b, k) {
  return [(a[0] + ((b[0] - a[0]) * k)), (a[1] + ((b[1] - a[1]) * k)), (a[2] + ((b[2] - a[2]) * k))];
}

function cross(a, b) {
  return [((a[1] * b[2]) - (a[2] * b[1])), ((a[2] * b[0]) - (a[0] * b[2])), ((a[0] * b[1]) - (a[1] * b[0]))];
}

function leng(a) {
  return Math.sqrt((((a[0] * a[0]) + (a[1] * a[1])) + (a[2] * a[2])));
}

function norm(a) {
  return mul(a, (1 / (leng(a) + 1e-09)));
}

function fr(o, u, v, x, y) {
  return [((o[0] + (u[0] * x)) + (v[0] * y)), ((o[1] + (u[1] * x)) + (v[1] * y)), ((o[2] + (u[2] * x)) + (v[2] * y))];
}

function pol(o, r, a, z) {
  return [(o[0] + (r * Math.cos(a))), (o[1] + (r * Math.sin(a))), (o[2] + z)];
}

function env(a, D, i, o) {
  return (sm((a / i)) * sm(((D - a) / o)));
}

function side(d) {
  return norm(cross(d, ((Math.abs(d[2]) < 0.8) ? [0.123, 0.456, 0.881] : [1, 0.1, 0.2])));
}

function jag(p, q, R, amp, it) {
  let P = [p, q];
  for (let k = 0; k < it; k++) {
    let Q = [P[0]];
    for (let i = 0; i < (P.length - 1); i++) {
      let a = P[i];
      let b = P[(i + 1)];
      let L = leng(sub(b, a));
      let m = mad(lerp(a, b, 0.5), norm(cross(sub(b, a), R.d())), (((R.n() * amp) * L) * (k ? 1.6 : 1.1)));
      Q.push(m);
      Q.push(b);
    }
    P = Q;
  }
  return P;
}

function bolt(S, p, q, R, r, amp, it, c, br) {
  let P = jag(p, q, R, amp, it);
  S.path(P, r, c, 4.6);
  let d = norm(sub(q, p));
  for (let k = 0; k < br; k++) {
    let i = Math.floor((R.u(0.1, 0.85) * P.length));
    let e = mad(P[i], norm(mad(d, R.d(), 1.1)), R.u(0.1, 0.38));
    S.path(jag(P[i], e, R, 0.22, 3), ((s) => ((r * 0.55) * (1 - s))), c, 4);
  }
}

const SKIN = [['chest', 0.12, 0.12], ['chest', 0.24, 0.12], ['chest', 0.05, 0.11], ['abdomen', 0.06, 0.1], ['pelvis', 0, 0.13], ['head', 0.12, 0.1], ['upperarm.L', 0.14, 0.055], ['upperarm.R', 0.14, 0.055], ['forearm.L', 0.12, 0.045], ['forearm.R', 0.12, 0.045], ['hand.L', 0.06, 0.04], ['hand.R', 0.06, 0.04], ['thigh.L', 0.15, 0.085], ['thigh.R', 0.15, 0.085], ['shin.L', 0.15, 0.06], ['shin.R', 0.15, 0.06], ['foot.L', 0.05, 0.05], ['foot.R', 0.05, 0.05]];

const LINK = [[1, 0], [0, 2], [2, 3], [3, 4], [1, 5], [1, 6], [1, 7], [6, 8], [7, 9], [8, 10], [9, 11], [4, 12], [4, 13], [12, 14], [13, 15], [14, 16], [15, 17], [0, 6], [0, 7]];

const SKEL = [['hand.L', 'forearm.L'], ['forearm.L', 'upperarm.L'], ['upperarm.L', 'neck'], ['hand.R', 'forearm.R'], ['forearm.R', 'upperarm.R'], ['upperarm.R', 'neck'], ['neck', 'chest'], ['chest', 'pelvis'], ['pelvis', 'thigh.L'], ['pelvis', 'thigh.R'], ['thigh.L', 'shin.L'], ['thigh.R', 'shin.R'], ['shin.L', 'foot.L'], ['shin.R', 'foot.R'], ['neck', 'head']];

function skin(x, R, k) {
  let b = SKIN[k];
  let a = R.u(0, (2 * Math.PI));
  return x.tp(b[0], (b[2] * Math.cos(a)), (b[1] + R.u(-(0.05), 0.05)), (b[2] * Math.sin(a)));
}

function skel(S, x, lag, off, r, c) {
  for (let i = 0; i < SKEL.length; i++) {
    let a = add(x.tpl(lag, SKEL[i][0], 0, 0, 0), off);
    let b = add(x.tpl(lag, SKEL[i][1], 0, 0, 0), off);
    S.line(5, ((s) => lerp(a, b, s)), r, c, 4);
  }
  let h = add(x.tpl(lag, 'head', 0, 0.12, 0), off);
  S.ring(h, [0.2, 1, 0], 0.1, r, c, 4, 0, (2 * Math.PI), 20);
  S.ring(h, [1, 0.1, 0], 0.1, r, c, 4, 0, (2 * Math.PI), 20);
}

function sigil(S, o, d, R, spin, g, c, r) {
  if ((R < 0.01)) {
    return ;
  }
  let n = g[0];
  let k = g[1];
  let u = side(d);
  let v = cross(d, u);
  let P = ((a, q) => fr(o, u, v, ((R * q) * Math.cos((a + spin))), ((R * q) * Math.sin((a + spin)))));
  S.ring(o, d, R, r, c, 3, 0, (2 * Math.PI), 64);
  S.ring(o, d, (R * 0.92), (r * 0.5), c, 3, 0, (2 * Math.PI), 56);
  S.ring(o, d, (R * 0.42), (r * 0.7), c, 3, 0, (2 * Math.PI), 36);
  for (let i = 0; i < n; i++) {
    let a = (((2 * Math.PI) * i) / n);
    let b = (((2 * Math.PI) * (i + k)) / n);
    S.line(4, ((s) => lerp(P(a, 0.92), P(b, 0.92), s)), (r * 0.6), c, 3);
    if ((g[2] === 0)) {
      S.path([P((a - 0.07), 1), P((a + 0.02), 1.1), P((a + 0.1), 1.22)], (r * 0.8), c, 3);
      S.path([P((a + 0.07), 1), P((a + 0.06), 1.09), P((a + 0.1), 1.22)], (r * 0.8), c, 3);
    }
    if ((g[2] === 1)) {
      S.line(14, ((s) => P((a + (1.6 * s)), (0.42 + (0.5 * s)))), (r * 0.7), c, 3);
    }
    if ((g[2] === 2)) {
      S.ring(P(a, 1.1), d, (R * 0.07), (r * 0.6), c, 3, 0, (2 * Math.PI), 12);
    }
    if ((g[2] === 3)) {
      S.path([P(a, 1.02), P((a - 0.05), 1.1), P(a, 1.22), P((a + 0.05), 1.1), P(a, 1.02)], (r * 0.7), c, 3);
      S.path([P((a + 0.13), 0.97), P((a + 0.13), 1.05)], (r * 0.6), c, 3);
    }
  }
}

function common(S, x) {
  let k = (sm(((x.t - x.C) / (x.F - x.C))) * sm((((x.E + 4) - x.t) / 8)));
  if ((k > 0.03)) {
    S.ball(x.tip, (0.006 + ((0.013 * k) * (1 + (0.25 * Math.sin((x.t * 1.7)))))), 0, 3.0);
  }
  let q;
  if (((x.t >= (x.C - 2)) && (x.t < (x.E + 22)))) {
    q = (Math.min(1, (leng(sub(x.h(0), x.h(3))) / 0.5)) * sm((((x.t - x.C) + 3) / 5)));
    if ((q > 0.05)) {
      S.line(28, ((s) => x.h((s * 9))), ((s) => ((0.013 * q) * Math.pow((1 - s), 1.3))), 1, 3.4);
      S.line(20, ((s) => x.h((s * 5))), ((s) => ((0.005 * q) * (1 - s))), 0, 2);
      S.line(24, ((s) => mad(x.h((s * 8)), x.hd((s * 8)), -(0.1))), ((s) => ((0.006 * q) * Math.pow((1 - s), 1.2))), 2, 3);
    }
  }
  let a = ((x.t - x.C) - 6);
  let b = ((x.E + 3) - x.t);
  let g;
  if (((a > 0) && (b > 0))) {
    g = ((1 - Math.pow((1 - Math.min(1, (a / 12))), 3)) * sm((b / 6)));
    sigil(S, mad(x.tip, x.dir, 0.1), x.dir, (0.25 * g), ((x.t * 0.05) + ((1 - g) * 1.5)), x.sig, 1, 0.003);
  }
}

function c_inflow(S, x, { n = 50, R = 0.42, w = 3.6, r = 0.0048, c = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 131) + (i * 7)));
    let b = ((x.C - 4) + (Q.r() * ((x.F - x.C) - 3)));
    let p = ((x.t - b) / Q.u(9, 16));
    let d = Q.d();
    let e = norm(cross(d, Q.d()));
    let m = (R * Q.u(0.5, 1));
    if (((p > 0) && (p < 1.1))) {
      S.line(8, ((s) => fr(x.tip, d, e, ((Math.pow((1 - clamp((p - (0.24 * (1 - s))))), 1.5) * m) * Math.cos((w * clamp((p - (0.24 * (1 - s))))))), ((Math.pow((1 - clamp((p - (0.24 * (1 - s))))), 1.5) * m) * Math.sin((w * clamp((p - (0.24 * (1 - s))))))))), ((s) => (((r * s) * Math.pow(Math.sin((Math.min(1, p) * Math.PI)), 0.5)) + 0.0002)), c, 3);
    }
  }
}

function c_gyro(S, x, { n = 3, R = 0.06, c = 1 } = {}) {
  let k = sm(((x.t - x.C) / (x.F - x.C)));
  for (let i = 0; i < n; i++) {
    let a = (((x.t * 0.21) * (1 + (0.3 * i))) + (i * 2));
    S.ring(x.tip, norm([Math.sin(a), Math.cos(((a * 0.8) + i)), Math.sin(((a * 0.6) + (2 * i)))]), ((R * (1 + (0.55 * i))) * (1.8 - (0.8 * k))), (0.0022 * (0.3 + k)), (((i % 2) === 0) ? c : 2), 3.4, (x.t * 0.5), ((x.t * 0.5) + ((2 * Math.PI) * (0.35 + (0.6 * k)))), 34);
  }
}

function c_arcs(S, x, { n = 5, R = 0.16 } = {}) {
  let k = sm(((x.t - x.C) / (x.F - x.C)));
  let Q = new Rng(((x.seed * 77) + x.j));
  for (let i = 0; i < Math.floor((1 + (n * k))); i++) {
    S.path(jag(x.tip, mad(x.tip, Q.d(), ((R * Q.u(0.4, 1.1)) * (0.4 + (0.7 * k)))), Q, 0.24, 3), 0.0021, 0, 4);
  }
}

function c_petal(S, x, { n = 14, R = 0.2, c = 1 } = {}) {
  let k = sm(((x.t - x.C) / (x.F - x.C)));
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 31) + i));
    let a = (Q.u(0, 6.28) + (x.t * Q.u(0.18, 0.34)));
    let q = ((R * (1.5 - k)) * Q.u(0.5, 1.2));
    let z = (Q.u(-(0.16), 0.16) * (1.4 - k));
    S.line(7, ((s) => pol(x.tip, (q * (1 - (0.12 * s))), (a - (s * 0.55)), (z + (0.03 * Math.sin(((a * 2) + s)))))), ((s) => (((0.0072 * k) * Math.sin((s * Math.PI))) + 0.0002)), ((i % 3) ? c : 2), 2.6);
  }
}

function c_helix(S, x) {
  let k = sm(((x.t - x.C) / (x.F - x.C)));
  let u = side(x.dir);
  let v = cross(x.dir, u);
  for (let j = 0; j < 2; j++) {
    S.line(40, ((s) => fr(mad(x.tip, x.dir, ((-(0.4) * (1 - (s * k))) + (0.05 * s))), u, v, ((0.04 * (1 - (0.6 * s))) * Math.cos((((s * 15) - (x.t * 0.6)) + (j * Math.PI)))), ((0.04 * (1 - (0.6 * s))) * Math.sin((((s * 15) - (x.t * 0.6)) + (j * Math.PI)))))), ((s) => ((0.0036 * k) * (0.2 + s))), (1 + j), 3);
  }
}

function c_orbit(S, x, { n = 6, R = 0.26 } = {}) {
  let k = sm(((x.t - x.C) / (x.F - x.C)));
  for (let i = 0; i < n; i++) {
    let a = ((((i * 2) * Math.PI) / n) + (x.t * 0.16));
    let g = sm((((k * (n + 1)) - i) / 1.5));
    let p = pol(x.tip, (R * (1.3 - (0.5 * k))), a, (0.06 * Math.sin(((a * 3) + (x.t * 0.1)))));
    if ((g > 0.02)) {
      S.octa(p, (0.022 * g), ((x.t * 0.2) + i), 0.0022, ((i % 2) ? 1 : 2));
      S.line(8, ((s) => pol(x.tip, (R * (1.3 - (0.5 * k))), (a - (s * 0.5)), (0.06 * Math.sin(((a * 3) + (x.t * 0.1)))))), ((s) => ((0.003 * g) * (1 - s))), 1, 2.5);
    }
  }
}

function reach(x) {
  return Math.min(1, ((x.f + 1) / Math.max(1, x.trav)));
}

function d_bolt(S, x, { n = 3, D = 0, r = 0.0085 } = {}) {
  D = (D ? D : (x.E - x.F));
  if ((x.f > D)) {
    return ;
  }
  let g = Math.min(1, (((D - x.f) + 1) / 4));
  let k = reach(x);
  let B = lerp(x.tip, x.B, k);
  let Q = new Rng(((x.seed * 911) + x.j));
  for (let i = 0; i < n; i++) {
    let a = ((x.t * 0.55) + (i * 2.094));
    let m = fr(lerp(x.tip, B, Q.u(0.38, 0.62)), x.u, x.v, ((0.11 * k) * Math.cos(a)), ((0.11 * k) * Math.sin(a)));
    let e = mad(B, Q.d(), 0.05);
    let q = (((r * g) * Q.u(0.8, 1.2)) * ((i === 0) ? 1 : 0.62));
    bolt(S, x.tip, m, Q, q, 0.15, 4, 0, 1);
    bolt(S, m, e, Q, q, 0.15, 4, 0, ((i === 0) ? 2 : 1));
  }
}

function d_beam(S, x, { r = 0.02, D = 34, R = 0.055, rib = 3 } = {}) {
  if ((x.f > (x.trav + D))) {
    return ;
  }
  let k = reach(x);
  let B = lerp(x.tip, x.B, k);
  let g = (1 - sm((((x.f - x.trav) - (D * 0.3)) / (D * 0.7))));
  let W = ((s) => fr(lerp(x.tip, B, s), x.u, x.v, ((0.018 * vn(((s * 7) - (x.t * 0.9)), 3)) * Math.sin((s * Math.PI))), ((0.018 * vn(((s * 7) - (x.t * 0.9)), 4)) * Math.sin((s * Math.PI)))));
  S.line(44, W, ((s) => ((((r * g) * (0.8 + (0.25 * vn(((s * 9) - (x.t * 1.3)), 5)))) * ((k >= 1) ? 1 : (0.35 + (0.65 * s)))) + 0.0004)), 0, 4);
  for (let j = 0; j < rib; j++) {
    S.line(60, ((s) => fr(W(s), x.u, x.v, ((((R * (1 + (0.4 * Math.sin(((s * 9) - x.t))))) * Math.min(1, (s * 6))) * (2.2 - (1.2 * g))) * Math.cos((((s * 15) - (x.t * 1.25)) + (((j * 2) * Math.PI) / rib)))), ((((R * (1 + (0.4 * Math.sin(((s * 9) - x.t))))) * Math.min(1, (s * 6))) * (2.2 - (1.2 * g))) * Math.sin((((s * 15) - (x.t * 1.25)) + (((j * 2) * Math.PI) / rib)))))), ((0.0048 * g) + 0.0002), (((j % 2) === 0) ? 1 : 2), 3);
  }
}

function d_comet(S, x, { r = 0.05, tail = 0.9 } = {}) {
  let k = ((x.f + 1) / Math.max(1, x.trav));
  if ((k > 1.02)) {
    return ;
  }
  let p = ((q) => mad(lerp(x.tip, x.B, clamp(q)), [0, 0, 1], (0.16 * Math.sin((clamp(q) * Math.PI)))));
  S.ball(p(k), r, 0, 2.6);
  S.line(30, ((s) => p((k - (s * tail)))), ((s) => (((r * 0.75) * Math.pow((1 - s), 1.4)) + 0.0003)), 0, 3.2);
  for (let j = 0; j < 3; j++) {
    S.line(34, ((s) => fr(p((k - (s * tail))), x.u, x.v, (((r * 1.5) * (0.3 + s)) * Math.cos((((s * 16) - (x.t * 1.4)) + (j * 2.1)))), (((r * 1.5) * (0.3 + s)) * Math.sin((((s * 16) - (x.t * 1.4)) + (j * 2.1)))))), ((s) => (0.006 * (1 - s))), 2, 3);
  }
}

function d_volley(S, x, { n = 9, L = 0.25, spread = 0.6, gap = 2, rock = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 53) + i));
    let k = (((x.f - (i * gap)) + 1) / Math.max(3, x.trav));
    let c, d, p;
    if (((k > 0) && (k <= 1.04))) {
      c = add(lerp(x.tip, x.B, 0.42), mul(mad(mul(x.u, Q.u(-(1), 1)), x.v, Q.u(-(1), 1)), spread));
      p = ((q) => lerp(lerp(x.tip, c, clamp(q)), lerp(c, mad(x.B, Q0(i), 0.1), clamp(q)), clamp(q)));
      d = norm(sub(p((k + 0.02)), p((k - 0.05))));
      if (rock) {
        S.octa(p(k), (L * 0.6), ((x.t * 0.3) + i), 0.0045, 1);
      } else {
        S.path([mad(p(k), d, (-(L) * 0.6)), mad(p(k), d, (-(L) * 0.1)), mad(p(k), d, (L * 0.4))], ((s) => ((0.016 * Math.pow(Math.sin((Math.min(1, (s * 1.05)) * Math.PI)), 0.7)) + 0.0002)), ((i % 2) ? 3 : 0), 3);
      }
      S.line(10, ((s) => p((k - (s * 0.45)))), ((s) => (0.0045 * (1 - s))), 1, 3);
    }
  }
}

function Q0(i) {
  return new Rng(((i * 17) + 5)).d();
}

function d_helix(S, x, { n = 2, R = 0.12, turns = 4, D = 34 } = {}) {
  if ((x.f > (x.trav + D))) {
    return ;
  }
  let k = reach(x);
  let g = (1 - sm((((x.f - x.trav) - (D * 0.4)) / (D * 0.6))));
  let B = lerp(x.tip, x.B, k);
  for (let j = 0; j < n; j++) {
    let P = ((s) => fr(lerp(x.tip, B, s), x.u, x.v, ((R * Math.pow(Math.sin((Math.min(1, ((s * k) + 0.02)) * Math.PI)), 0.6)) * Math.cos((((((s * k) * turns) * 6.283) - (x.t * 0.5)) + (((j * 2) * Math.PI) / n)))), ((R * Math.pow(Math.sin((Math.min(1, ((s * k) + 0.02)) * Math.PI)), 0.6)) * Math.sin((((((s * k) * turns) * 6.283) - (x.t * 0.5)) + (((j * 2) * Math.PI) / n))))));
    S.line(70, P, ((0.0068 * g) + 0.0002), (1 + (j % 2)), 3.6);
    for (let i = 0; i < 5; i++) {
      S.ball(P(mod(((i / 5) + (x.t * 0.04)), 1)), (0.012 * g), (((j % 2) === 0) ? 0 : 3), 2.6);
    }
  }
}

function serpent_head(S, p, d, r, c, t) {
  let u = norm(cross(d, [0, 0, 1]));
  let w = cross(u, d);
  let o = (0.5 + (0.4 * Math.sin((t * 0.5))));
  S.ball(p, (r * 1.25), c, 1.8);
  for (let j = 0; j < 2; j++) {
    let q = (1 - (2 * j));
    S.path([p, add(mad(p, d, (r * 1.8)), mul(w, (((q * r) * 0.9) * o))), add(mad(p, d, (r * 3.4)), mul(w, (((q * r) * 0.5) * o)))], ((s) => (((r * 0.55) * (1 - s)) + 0.001)), 0, 2.5);
    S.path([mad(p, u, ((q * r) * 0.8)), add(mad(mad(p, u, ((q * r) * 1.5)), d, (-(r) * 2.2)), mul(w, (r * 1.6)))], ((s) => ((r * 0.4) * (1 - s))), 2, 2.5);
    S.ball(add(mad(p, d, (r * 0.5)), add(mul(u, ((q * r) * 0.8)), mul(w, (r * 0.7)))), (r * 0.24), 3, 2);
  }
}

function d_serpent(S, x, { r = 0.04, amp = 0.2 } = {}) {
  let k = ((x.f + 1) / x.trav);
  if ((k > 1.9)) {
    return ;
  }
  let p = ((q) => fr(lerp(x.tip, x.B, clamp(q)), x.u, x.v, ((amp * Math.sin((clamp(q) * Math.PI))) * Math.sin(((q * 13) - (x.t * 0.5)))), ((amp * Math.sin((clamp(q) * Math.PI))) * Math.cos(((q * 9) - (x.t * 0.4))))));
  S.line(60, ((s) => p(((Math.min(1, k) - (s * 0.95)) + Math.max(0, (k - 1))))), ((s) => (((r * Math.pow((1 - s), 0.6)) * (0.8 + (0.2 * Math.sin((s * 60))))) + 0.0003)), 0, 2.4);
  S.line(60, ((s) => mad(p(((Math.min(1, k) - (s * 0.95)) + Math.max(0, (k - 1)))), [0, 0, 1], (r * 1.2))), ((s) => (((r * 0.4) * (1 - s)) * Math.abs(Math.sin((s * 60))))), 2, 3);
  if ((k < 1.05)) {
    serpent_head(S, p(k), norm(sub(p((k + 0.01)), p((k - 0.03)))), r, 1, x.t);
  }
}

function d_ground(S, x, { n = 22, h = 0.5, kind = 0 } = {}) {
  let o = mad(x.K, [1, 0, 0], 0.75);
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 71) + i));
    let s0 = ((i + 0.5) / n);
    let a = (x.f - (s0 * x.trav));
    if (((a < 0) || (a > 44))) {
      continue;
    }
    let g = ((1 - Math.pow((1 - Math.min(1, (a / 4))), 3)) * sm(((44 - a) / 12)));
    let p = add(lerp(o, x.T, s0), [0, (Q.u(-(0.22), 0.22) * ((kind === 0) ? 1 : 1.3)), 0]);
    let H = (((h * Q.u(0.5, 1.15)) * (0.55 + (0.6 * s0))) * g);
    let l, w, y;
    if ((kind === 0)) {
      for (let j = 0; j < 3; j++) {
        l = [Q.u(-(0.05), 0.32), Q.u(-(0.3), 0.3), 1];
        S.path([mad(p, [Q.u(-(0.1), 0.1), Q.u(-(0.1), 0.1), 0], 1), mad(p, l, ((H * 0.55) * (1 - (0.22 * j)))), mad(p, l, (H * (1 - (0.22 * j))))], ((s) => ((((0.034 * Math.pow((1 - s), 0.8)) * g) * (1 - (0.2 * j))) + 0.0003)), ((j % 2) ? 1 : 0), 2);
      }
    } else {
      w = Q.u(0.1, 0.26);
      y = Q.u(-(0.16), 0.16);
      S.line(14, ((s) => add(p, [(((s - 0.5) * w) * 2), (y * Math.sin((s * 5))), ((H * Math.sin((s * Math.PI))) + (0.02 * vn(((s * 6) + i), 2)))])), ((s) => (((0.019 * Math.pow(Math.sin((s * Math.PI)), 0.6)) + 0.003) * g)), ((i % 3) ? 1 : 2), 2.4);
    }
  }
}

function star(S, p, r, a, w, c) {
  for (let j = 0; j < 4; j++) {
    let d = [Math.cos((a + ((j * Math.PI) / 4))), (0.3 * Math.sin(j)), Math.sin((a + ((j * Math.PI) / 4)))];
    let l = (r * (((j % 2) === 0) ? 1 : 0.5));
    S.path([mad(p, d, -(l)), p, mad(p, d, l)], ((s) => ((w * Math.sin((s * Math.PI))) + 0.0002)), c, 3);
  }
}

function d_sky(S, x, { n = 7, kind = 0, D = 40 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 97) + i));
    let h = (x.trav + ((i === 0) ? 0 : Q.u(-(3), D)));
    let g = pol(x.T, ((i === 0) ? 0 : Q.u(0.25, 1.35)), Q.u(0, 6.28), 0.01);
    let a = (x.f - h);
    let R, top;
    if (((kind === 0) && (a >= -(1)) && (a < 6))) {
      R = new Rng((((x.seed * 5) + (i * 31)) + x.j));
      top = add(g, [Q.u(-(0.5), 0.5), Q.u(-(0.4), 0.4), 4.6]);
      bolt(S, top, (i ? g : x.B), R, (((i === 0) ? 0.017 : 0.009) * (1 - (Math.max(0, a) / 7))), 0.12, 6, 0, 5);
      if ((i === 0)) {
        bolt(S, x.B, g, R, (0.012 * (1 - (Math.max(0, a) / 7))), 0.14, 4, 0, 2);
      }
      S.ring(g, [0, 0, 1], (0.1 + (0.09 * Math.max(0, a))), 0.006, 1, 4, 0, 6.283, 30);
    }
    let d, p, v;
    if (((kind === 1) && (a > -(12)) && (a < 9))) {
      v = norm([0.45, 0.12, -(1)]);
      if ((a <= 0)) {
        p = mad(g, v, (a * 0.34));
        S.ball(p, (0.055 * ((i === 0) ? 1.7 : 1)), 0, 2.4);
        S.line(16, ((s) => add(mad(p, v, (-(1.0) * s)), [(0.05 * vn(((s * 8) - x.t), i)), (0.05 * vn(((s * 8) - x.t), (i + 9))), 0])), ((s) => ((0.05 * Math.pow((1 - s), 1.2)) * ((i === 0) ? 1.7 : 1))), 1, 2.6);
        S.octa(p, (0.075 * ((i === 0) ? 1.6 : 1)), ((x.t * 0.4) + i), 0.004, 3);
      } else {
        S.ring(g, [0, 0, 1], (0.55 * Math.pow((a / 9), 0.5)), (0.014 * (1 - (a / 9))), 1, 3.4, 0, 6.283, 34);
        for (let j = 0; j < 7; j++) {
          d = norm([Math.cos(((j * 0.9) + i)), Math.sin(((j * 0.9) + i)), Q.u(0.5, 1.4)]);
          S.path([mad(g, d, ((0.09 * a) * 0.6)), mad(g, d, (0.09 * a))], (0.01 * (1 - (a / 9))), 2, 3);
        }
      }
    }
    if (((kind === 2) && (a > -(9)) && (a < 14))) {
      v = norm([0.18, 0.05, -(1)]);
      if ((a <= 0)) {
        S.line(8, ((s) => mad(g, v, ((a * 0.42) - (s * 0.55)))), ((s) => ((0.01 * (1 - s)) + 0.0002)), ((i % 2) ? 3 : 0), 3.6);
      } else {
        star(S, add(g, [0, 0, 0.08]), (0.16 * (1 - (a / 14))), (x.t * 0.1), (0.01 * (1 - (a / 14))), 0);
        S.ring(g, [0, 0, 1], (0.22 * Math.pow((a / 14), 0.5)), (0.004 * (1 - (a / 14))), 2, 3, 0, 6.283, 22);
      }
    }
  }
}

function d_threads(S, x, { D = 80 } = {}) {
  if ((x.f > (x.trav + D))) {
    return ;
  }
  let k = (reach(x) * sm((((x.trav + D) - x.f) / 8)));
  let N = [['hand.L', 0.1], ['hand.R', 0.1], ['shin.L', 0], ['shin.R', 0], ['head', 0.2], ['forearm.L', 0], ['forearm.R', 0], ['foot.L', 0.1], ['foot.R', 0.1]];
  for (let i = 0; i < N.length; i++) {
    let p = x.tp(N[i][0], 0, N[i][1], 0);
    let q = add(x.T, [(0.3 * Math.cos((i * 2.4))), (0.34 * Math.sin((i * 2.4))), (3.4 + (0.06 * Math.sin(((x.t * 0.3) + i))))]);
    S.line(18, ((s) => add(lerp(q, p, (s * k)), [(0.02 * Math.sin((((s * 9) + (x.t * 0.4)) + i))), ((0.03 * Math.sin((s * Math.PI))) * Math.sin(((x.t * 0.25) + i))), 0])), 0.0026, ((i % 2) ? 1 : 2), 3.4);
    S.ball(p, (0.016 * k), 0, 2.6);
  }
}

function d_whip(S, x, { r = 0.02 } = {}) {
  for (let j = 0; j < 4; j++) {
    let a = (x.f - (j * 11));
    if (((a < 0) || (a > 12))) {
      continue;
    }
    let g = sm(((13 - a) / 6));
    let w = ((1 - Math.min(1, (a / 4))) * (((j % 2) === 0) ? 1 : -(1)));
    let P = ((s) => add(fr(lerp(x.tip, mad(x.B, x.ax, 0.12), (s * Math.min(1, ((a + 2) / 4)))), x.u, x.v, (((0.55 * w) * Math.sin((s * Math.PI))) + (0.05 * Math.sin(((s * 14) - a)))), (((0.65 * w) * Math.sin(((s * Math.PI) * 1.4))) + (0.05 * Math.cos(((s * 12) - a))))), [0, 0, ((-(0.1) * Math.sin((s * Math.PI))) * (1 - Math.abs(w)))]));
    S.line(54, P, ((s) => (((r * g) * (1 - (0.75 * s))) * (0.8 + (0.2 * Math.sin(((s * 40) + x.t)))))), 0, 3);
    for (let i = 0; i < 12; i++) {
      let q = P(((i + 0.5) / 12));
      S.path([q, add(q, [(0.02 * vn((i + x.t), 3)), (0.02 * vn((i + x.t), 4)), (0.05 + (0.07 * Math.pow(hash1((i + x.t), 5), 2)))]), add(q, [(0.05 * vn((i + x.t), 3)), 0.03, (0.14 * g)])], ((s) => ((0.012 * g) * (1 - s))), ((i % 2) ? 2 : 1), 2.6);
    }
    if (((a >= 3) && (a < 8))) {
      star(S, x.B, (0.32 * (1 - ((a - 3) / 6))), (j + (a * 0.1)), 0.016, 0);
    }
  }
}

function d_stream(S, x, { n = 90, cone = 0.4, w = 1, rise = 0 } = {}) {
  let H = (x.E - x.F);
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 41) + i));
    let b = (Q.r() * (H - 2));
    let p = ((x.f - b) / ((x.trav * Q.u(1.0, 1.7)) + 3));
    if (((p <= 0) || (p >= 1))) {
      continue;
    }
    let a = Q.u(0, 6.283);
    let q = (((cone * Math.sqrt(Q.r())) * x.L) * 0.42);
    let P = ((s) => add(fr(lerp(x.tip, mad(x.B, x.ax, 0.35), s), x.u, x.v, (((q * Math.pow(s, 0.8)) * Math.cos((a + (s * 2.4)))) + (0.07 * vn(((s * 5) + i), 3))), (((q * Math.pow(s, 0.8)) * Math.sin((a + (s * 2.4)))) + (0.07 * vn(((s * 5) + i), 4)))), [0, 0, ((rise * s) * s)]));
    S.line(6, ((s) => P(Math.max(0, (p - (0.13 * s))))), ((s) => (((((0.0125 * w) * (0.35 + p)) * Math.sin(((((1 - s) * Math.PI) * 0.9) + 0.1))) * sm(((1 - p) * 4))) + 0.0002)), ((i % 3) ? 1 : ((i % 2) ? 2 : 0)), 2.8);
  }
}

function d_spear(S, x, { L = 0.85, r = 0.03, jag = 0 } = {}) {
  let k = ((x.f + 1) / x.trav);
  let a = (x.f - x.trav);
  if ((a > 26)) {
    return ;
  }
  let g = sm(((27 - a) / 14));
  let p = ((k < 1) ? lerp(x.tip, x.B, Math.min(1, k)) : mad(x.B, x.ax, 0.15));
  let q = mad(p, x.ax, -(L));
  S.line(16, ((s) => fr(lerp(q, p, s), x.u, x.v, (((jag * 0.035) * hash1((Math.floor((s * 14)) + x.j), 2)) * Math.sin((s * Math.PI))), (((jag * 0.035) * hash1((Math.floor((s * 14)) + x.j), 3)) * Math.sin((s * Math.PI))))), ((s) => (((r * g) * (0.25 + (0.75 * s))) * (1 - (Math.max(0, (s - 0.85)) * 6)))), 0, 3.2);
  for (let j = 0; j < 4; j++) {
    let d = fr([0, 0, 0], x.u, x.v, Math.cos(((j * Math.PI) / 2)), Math.sin(((j * Math.PI) / 2)));
    S.path([p, add(mad(p, x.ax, -(0.16)), mul(d, 0.07)), mad(p, x.ax, -(0.1))], ((r * 0.32) * g), 1, 3);
  }
  S.ring(mad(p, x.ax, -(0.22)), x.ax, (0.1 * g), (0.005 * g), 2, 3.4, 0, 6.283, 26);
  S.ring(mad(p, x.ax, -(0.42)), x.ax, (0.07 * g), (0.004 * g), 2, 3.4, 0, 6.283, 22);
}

function feather(S, p, d, w, L, r, c) {
  S.line(9, ((s) => add(mad(p, d, (L * s)), mul(w, (((L * 0.22) * s) * s)))), ((s) => (r * Math.pow(Math.sin((((s * 0.92) + 0.06) * Math.PI)), 0.7))), c, 2.6);
}

function wing(S, o, f, u, up, R, fl, g) {
  for (let i = 0; i < 11; i++) {
    let q = (i / 10);
    let a = ((1.25 - (1.75 * q)) + (fl * (1 - (0.5 * q))));
    let b = mad(mad(o, u, (((R * 0.42) * (1 - q)) * g)), up, (((R * 0.3) * (1 - q)) * Math.sin((1 + fl))));
    let d = norm(add(mul(u, Math.cos(a)), mad(mul(up, Math.sin(a)), f, -(0.18))));
    feather(S, b, d, mul(up, -(1)), ((R * (0.75 - (0.38 * q))) * g), ((0.013 * R) * g), ((i < 3) ? 0 : ((i % 2) ? 1 : 2)));
  }
  S.line(12, ((s) => mad(mad(o, u, (((R * 0.45) * s) * g)), up, ((((R * 0.34) * Math.sin(((s * 1.9) + fl))) * s) * g))), ((0.014 * R) * g), 0, 2.6);
}

function d_bird(S, x, { R = 0.75 } = {}) {
  let k = ((x.f + 1) / x.trav);
  if ((k > 1.05)) {
    return ;
  }
  let p = mad(lerp(x.tip, x.B, clamp(k)), [0, 0, 1], (0.35 * Math.sin((clamp(k) * Math.PI))));
  let d = x.ax;
  let u = norm(cross([0, 0, 1], d));
  let up = cross(d, u);
  let q = (R * (0.35 + (0.65 * Math.min(1, (k * 1.6)))));
  let fl = (0.55 * Math.sin((x.f * 0.95)));
  wing(S, p, d, u, up, q, fl, 1);
  wing(S, p, d, mul(u, -(1)), up, q, fl, 1);
  S.path([mad(p, d, (-(q) * 0.25)), p, mad(mad(p, d, (q * 0.32)), up, (q * 0.1)), mad(p, d, (q * 0.55))], ((s) => (((0.045 * q) * Math.pow(Math.sin((s * Math.PI)), 0.5)) + 0.001)), 0, 2.6);
  for (let j = 0; j < 5; j++) {
    S.line(14, ((s) => add(mad(p, d, (-(q) * (0.25 + (1.0 * s)))), add(mul(u, ((((j - 2) * 0.16) * q) * s)), mul(up, ((0.1 * q) * Math.sin((((s * 6) - (x.t * 0.6)) + j))))))), ((s) => ((0.018 * q) * (1 - s))), ((j % 2) ? 1 : 2), 2.8);
  }
}

function d_wave(S, x, { n = 5, R = 0.7 } = {}) {
  for (let i = 0; i < n; i++) {
    let k = (((x.f - (i * 4)) + 1) / (x.trav + 3));
    if (((k > 0) && (k < 1.25))) {
      S.ring(lerp(x.tip, x.B, k), x.ax, (R * (0.1 + (0.9 * Math.pow(k, 0.8)))), (0.011 * sm(((1.25 - k) * 3))), (((i % 2) === 0) ? 1 : 2), 3.6, 0, 6.283, 54);
      S.ring(lerp(x.tip, x.B, (k - 0.05)), x.ax, ((R * (0.08 + (0.9 * Math.pow(k, 0.8)))) * 0.86), (0.004 * sm(((1.25 - k) * 3))), 0, 3, 0, 6.283, 44);
    }
  }
}

function link(S, p, d, u, i, r, c, z) {
  S.line(17, ((s) => fr(p, d, u, ((z * 1.5) * Math.cos((s * 6.283))), ((z * 0.8) * Math.sin((s * 6.283))))), r, c, 2.4);
}

function d_chain(S, x, { n = 26, D = 60 } = {}) {
  if ((x.f > (x.trav + D))) {
    return ;
  }
  let k = reach(x);
  let g = sm((((x.trav + D) - x.f) / 8));
  let P = ((s) => add(lerp(x.tip, x.B, s), [0, 0, (((-(0.12) * Math.sin((s * Math.PI))) * k) + ((0.03 * Math.sin(((s * 20) + x.t))) * (1 - s)))]));
  for (let i = 0; i < n; i++) {
    let s = ((i + 0.5) / n);
    let d, u;
    if ((s <= k)) {
      d = norm(sub(P((s + 0.01)), P((s - 0.01))));
      u = norm(cross(d, [0, 0, 1]));
      link(S, P(s), d, ((i % 2) ? u : cross(d, u)), i, (0.0062 * g), ((i % 2) ? 1 : 0), 0.03);
    }
  }
}

function d_bounce(S, x, { n = 5 } = {}) {
  if ((x.t > x.E)) {
    return ;
  }
  let Q = new Rng(((x.seed * 3) + Math.floor((x.f / 7))));
  let R = new Rng(((x.seed * 9) + x.j));
  let p = x.tip;
  for (let i = 0; i < n; i++) {
    let q = lerp(x.tip, x.B, ((i + 1) / n));
    q = ((i < (n - 1)) ? add(q, [Q.u(-(0.15), 0.15), Q.u(-(1.1), 1.1), ((i % 2) ? Q.u(0.3, 1.3) : (-(q[2]) + 0.02))]) : x.B);
    if ((((i + 1) / n) <= (reach(x) + 0.01))) {
      bolt(S, p, q, R, 0.0085, 0.14, 5, 0, 2);
      S.ball(q, 0.022, 0, 3);
    }
    p = q;
  }
}

function d_ball(S, x, { r = 0.17 } = {}) {
  let k = ((x.f + 1) / x.trav);
  if ((k > 1.02)) {
    return ;
  }
  let p = mad(lerp(x.tip, x.B, ((sm(k) * 0.4) + (k * 0.6))), [0, 0, 1], (0.07 * Math.sin((x.t * 0.5))));
  let q = (r * Math.min(1, (k * 3)));
  let R = new Rng((x.seed + x.j));
  S.ball(p, (q * 0.42), 0, 2.6);
  for (let i = 0; i < 5; i++) {
    S.ring(p, R.d(), (q * R.u(0.85, 1.1)), 0.0035, ((i % 2) ? 1 : 2), 3.2, R.u(0, 6), R.u(7, 11), 26);
  }
  for (let i = 0; i < 7; i++) {
    S.path(jag(mad(p, R.d(), (q * 0.3)), mad(p, R.d(), (q * R.u(1.1, 2.2))), R, 0.22, 3), 0.0028, 0, 4);
  }
  bolt(S, p, [(p[0] + R.u(-(0.4), 0.4)), (p[1] + R.u(-(0.4), 0.4)), 0.01], R, 0.0045, 0.18, 4, 0, 1);
}

function web(S, o, d, R, r, c, rot) {
  let u = side(d);
  let v = cross(d, u);
  for (let i = 0; i < 10; i++) {
    let a = (((i * Math.PI) / 5) + rot);
    S.line(6, ((s) => fr(o, u, v, ((R * s) * Math.cos(a)), ((R * s) * Math.sin(a)))), r, c, 3);
    for (let j = 0; j < 5; j++) {
      let q = ((R * (j + 1)) / 5);
      S.line(5, ((s) => fr(o, u, v, ((q * (1 - (0.1 * Math.sin((s * Math.PI))))) * Math.cos((a + ((s * Math.PI) / 5)))), ((q * (1 - (0.1 * Math.sin((s * Math.PI))))) * Math.sin((a + ((s * Math.PI) / 5)))))), (r * 0.8), ((j % 2) ? 2 : c), 3);
    }
  }
}

function d_net(S, x, { R = 0.85 } = {}) {
  let k = ((x.f + 1) / x.trav);
  if ((k <= 1)) {
    web(S, lerp(x.tip, x.B, k), x.ax, (R * (0.12 + (0.88 * k))), 0.0045, 1, (x.t * 0.12));
  }
}

function d_tide(S, x, { w = 1.3, h = 1.35 } = {}) {
  let k = ((x.f + 1) / (x.trav * 1.5));
  if ((k > 1.15)) {
    return ;
  }
  let X = ((x.K[0] + 0.7) + ((((x.T[0] + 0.5) - x.K[0]) - 0.7) * k));
  let H = ((h * sm((k * 2.6))) * sm(((1.18 - k) * 5)));
  for (let i = 0; i < 23; i++) {
    let y = ((((i / 22) * 2) - 1) * w);
    let q = ((H * (1 - (0.35 * Math.pow(Math.abs((y / w)), 2)))) * (1 + (0.1 * vn(((i * 0.6) + (x.t * 0.2)), 4))));
    let o = (0.08 * vn(((i * 0.5) - (x.t * 0.15)), 6));
    S.line(18, ((s) => [(((X + o) - ((0.75 * Math.pow((1 - s), 2)) * h)) + ((s > 0.55) ? ((0.42 * q) * Math.sin(((s - 0.55) * 3.4))) : 0)), y, (q * (Math.sin(((Math.min(1, (s * 1.35)) * Math.PI) / 2)) - ((s < 0.74) ? 0 : (Math.pow((s - 0.74), 1.4) * 2.0))))]), ((s) => ((0.012 * (0.35 + s)) * sm(((1.1 - s) * 4)))), ((i % 3) ? 1 : 2), 2.6);
  }
  for (let j = 0; j < 5; j++) {
    S.line(30, ((s) => [((X - (0.1 * j)) + (0.05 * vn(((s * 7) + (x.t * 0.3)), j))), (((s * 2) - 1) * w), (((H * (1 - (0.22 * j))) * (1 - (0.35 * Math.pow(Math.abs(((s * 2) - 1)), 2)))) * (1 + (0.06 * vn(((s * 9) - (x.t * 0.4)), j))))]), 0.01, ((j === 0) ? 0 : 1), 3);
  }
}

function tornado(S, o, R, h, n, t, g, c) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((i * 13) + 3));
    let z0 = Q.u(0, 0.82);
    let a = (Q.u(0, 6.283) - (t * Q.u(0.34, 0.52)));
    S.line(22, ((s) => pol([(o[0] + (0.1 * Math.sin((((z0 + (0.25 * s)) * 4) + (t * 0.12))))), (o[1] + (0.1 * Math.cos((((z0 + (0.25 * s)) * 3) + (t * 0.1))))), o[2]], (((R * g) * (0.16 + (0.84 * Math.pow((z0 + (0.22 * s)), 1.25)))) * (1 + (0.08 * Math.sin(((s * 9) + i))))), (a - (s * 3.4)), ((h * g) * (z0 + (0.22 * s))))), ((s) => (((0.011 * g) * Math.pow(Math.sin((s * Math.PI)), 0.7)) + 0.0002)), ((i % 3) ? c : ((c === 1) ? 2 : 1)), 2.8);
  }
}

function d_twister(S, x) {
  let k = ((x.f + 1) / x.trav);
  if ((k <= 1)) {
    tornado(S, lerp(mad(x.K, [1, 0, 0], 0.7), x.T, k), (0.3 + (0.4 * k)), (0.8 + (1.5 * k)), 16, x.t, 1, 1);
  }
}

function bub(S, p, r, c, t) {
  S.ring(p, norm([Math.sin((t * 0.1)), 1, 0.2]), r, (r * 0.07), c, 2.6, 0, 6.283, 22);
  S.ring(p, [1, 0.25, 0.2], r, (r * 0.035), c, 2.6, 0, 6.283, 18);
  S.ring(add(p, [(-(r) * 0.32), (-(r) * 0.5), (r * 0.32)]), [0, 1, 0], (r * 0.24), (r * 0.07), 0, 2, 0.4, 2.6, 8);
}

function d_bubbles(S, x, { n = 12 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 19) + i));
    let k = (((x.f - (i * 1.6)) + 1) / (x.trav * 1.6));
    if (((k > 0) && (k < 1))) {
      bub(S, add(lerp(x.tip, x.B, k), [0, ((0.28 * Math.sin((k * Math.PI))) * Q.u(-(1), 1)), ((0.28 * Math.sin((k * Math.PI))) * Q.u(-(0.6), 1.2))]), (0.035 + (0.055 * Q.r())), (1 + (i % 2)), (x.t + i));
    }
  }
}

function d_crescent(S, x, { n = 4, R = 0.6 } = {}) {
  for (let i = 0; i < n; i++) {
    let k = (((x.f - (i * 6)) + 1) / (x.trav + 2));
    let a, g, o, w;
    if (((k > 0) && (k < 1.35))) {
      o = lerp(x.tip, x.B, k);
      g = (sm(((1.35 - k) * 4)) * Math.min(1, (k * 3)));
      a = ((i * 1.15) - 0.4);
      w = fr([0, 0, 0], x.u, x.v, Math.cos(a), Math.sin(a));
      for (let j = 0; j < 3; j++) {
        S.line(26, ((s) => mad(mad(o, w, ((R * ((s * 2) - 1)) * (0.5 + (0.5 * g)))), x.ax, ((R * (0.38 * (1 - Math.pow(((s * 2) - 1), 2)))) - (0.05 * j)))), ((s) => (((0.017 * g) * Math.pow(Math.sin((s * Math.PI)), 0.8)) / (1 + j))), ((j === 0) ? 0 : 2), 3);
      }
    }
  }
}

function d_prism(S, x, { D = 36 } = {}) {
  if ((x.f > (x.trav + D))) {
    return ;
  }
  let k = reach(x);
  let g = (1 - sm((((x.f - x.trav) - (D * 0.5)) / (D * 0.5))));
  for (let j = 0; j < 7; j++) {
    let a = ((j * 0.8976) + (x.t * 0.05));
    S.line(30, ((s) => fr(lerp(x.tip, x.B, (s * k)), x.u, x.v, ((0.3 * Math.sin(((s * k) * Math.PI))) * Math.cos((a + (s * 2)))), ((0.3 * Math.sin(((s * k) * Math.PI))) * Math.sin((a + (s * 2)))))), (((0.0105 * g) * (1 + (0.2 * Math.sin((x.t + j))))) + 0.0002), (10 + j), 3.4);
  }
}

function d_spark_path(S, x, { n = 40 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 23) + i));
    let a = (x.f - (Q.r() * (x.trav + 12)));
    let p;
    if (((a > 0) && (a < 10))) {
      p = mad(lerp(x.tip, x.B, Q.r()), Q.d(), 0.12);
      S.path([mad(p, Q.d(), (0.012 * a)), mad(p, x.ax, (0.035 * a))], (0.005 * (1 - (a / 10))), (1 + (i % 2)), 3.4);
    }
  }
}

function heart(S, p, z, a, r, c) {
  S.line(30, ((s) => add(p, [((((z * 0.062) * 16) * Math.pow(Math.sin((s * 6.283)), 3)) * Math.cos(a)), ((((z * 0.062) * 16) * Math.pow(Math.sin((s * 6.283)), 3)) * Math.sin(a)), ((z * 0.062) * ((((13 * Math.cos((s * 6.283))) - (5 * Math.cos((s * 12.566)))) - (2 * Math.cos((s * 18.85)))) - Math.cos((s * 25.13))))])), r, c, 2.8);
}

function d_hearts(S, x, { n = 5 } = {}) {
  for (let i = 0; i < n; i++) {
    let k = (((x.f - (i * 4)) + 1) / (x.trav * 1.2));
    if (((k > 0) && (k < 1.05))) {
      heart(S, add(lerp(x.tip, x.B, k), [0, (0.16 * Math.sin(((k * 6) + (i * 2)))), (0.12 * Math.sin(((k * 5) + i)))]), (0.06 + (0.05 * Math.min(1, (k * 2)))), ((x.t * 0.12) + i), 0.0052, ((i % 2) ? 1 : 0));
    }
  }
}

function note(S, p, z, r, c, k) {
  S.ring(p, [0.3, 1, 0.25], (z * 0.3), (r * 1.6), c, 2.6, 0, 6.283, 14);
  let q = add(p, [(z * 0.28), 0, (z * 0.05)]);
  S.path([q, add(q, [0, 0, (z * 1.1)])], r, c, 2.6);
  S.path([add(q, [0, 0, (z * 1.1)]), add(q, [(z * 0.36), 0, (z * 0.84)]), add(q, [(z * 0.3), 0, (z * 0.55)])], ((s) => ((r * 1.5) * (1 - (0.8 * s)))), c, 2.6);
  if (k) {
    S.path([add(q, [0, 0, (z * 0.82)]), add(q, [(z * 0.34), 0, (z * 0.58)])], (r * 1.1), c, 2.6);
  }
}

function d_notes(S, x, { n = 8 } = {}) {
  for (let i = 0; i < n; i++) {
    let k = (((x.f - (i * 3)) + 1) / (x.trav * 1.8));
    if (((k > 0) && (k < 1))) {
      note(S, add(lerp(x.tip, x.B, k), [0, (0.3 * Math.sin(((k * 7) + (i * 2)))), (0.25 * Math.sin(((k * 6) + i)))]), 0.11, 0.005, (1 + (i % 2)), ((i % 3) === 0));
    }
  }
}

function base(x, at) {
  return ((at === 'c') ? x.K : x.T);
}

function body(x, at) {
  return ((at === 'c') ? x.CC : x.B0);
}

function i_arcs(S, x, { n = 12, D = 40 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 1, (D * 0.5));
  let Q = new Rng(((x.seed * 7) + x.j));
  for (let i = 0; i < (Math.floor((n * g)) + 1); i++) {
    let l = LINK[Math.floor((Q.r() * 18.99))];
    let p = skin(x, Q, l[0]);
    let q = skin(x, Q, l[1]);
    let m = mad(lerp(p, q, 0.5), norm(sub(lerp(p, q, 0.5), x.B)), Q.u(0.02, 0.09));
    S.path(jag(p, m, Q, 0.2, 3), 0.0036, 0, 4.4);
    S.path(jag(m, q, Q, 0.2, 3), 0.0036, 0, 4.4);
  }
  for (let i = 0; i < 2; i++) {
    let p;
    if ((Q.r() < (0.5 * g))) {
      p = skin(x, Q, (10 + Math.floor((Q.r() * 7.9))));
      bolt(S, p, [(p[0] + Q.u(-(0.35), 0.35)), (p[1] + Q.u(-(0.35), 0.35)), 0.005], Q, 0.0032, 0.16, 4, 0, 0);
    }
  }
}

function i_sparks(S, x, { n = 80, v = 2.5, D = 40 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 61) + i));
    let a = (x.a - (Q.r() * D));
    let L = Q.u(12, 28);
    if (((a <= 0) || (a >= L))) {
      continue;
    }
    let d = norm(add(Q.d(), [0, 0, 0.55]));
    let s0 = (v * Q.u(0.35, 1));
    let o = mad(x.B0, Q.d(), 0.1);
    let P = ((b) => [(o[0] + (((d[0] * s0) * b) / 24)), (o[1] + (((d[1] * s0) * b) / 24)), ((Math.abs(((o[2] + (((d[2] * s0) * b) / 24)) - (3 * Math.pow((b / 24), 2)))) * ((((o[2] + (((d[2] * s0) * b) / 24)) - (3 * Math.pow((b / 24), 2))) < 0) ? 0.3 : 1)) + 0.004)]);
    S.path([P(Math.max(0, (a - 1.6))), P(((a > 0.6) ? (a - 0.6) : (a * 0.5))), P(a)], ((s) => ((0.0052 * (1 - (a / L))) * (0.2 + s))), ((i % 3) ? 1 : 2), 3);
  }
}

function i_sigil(S, x, { D = 70, R = 0.95, at = 't' } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = ((1 - Math.pow((1 - Math.min(1, (x.a / 9))), 3)) * sm(((D - x.a) / 8)));
  sigil(S, add(base(x, at), [0, 0, 0.012]), [0, 0, 1], (R * g), ((-(x.t) * 0.032) + ((1 - g) * 2)), x.sig, 1, 0.0062);
  sigil(S, add(base(x, at), [0, 0, 0.014]), [0, 0, 1], ((R * 0.55) * g), (x.t * 0.055), [x.sig[0], 1, 2], 2, 0.0042);
}

function i_burst(S, x, { n = 40, R = 1, at = 't' } = {}) {
  if ((x.a > 13)) {
    return ;
  }
  let q = ((x.a + 0.6) / 13.6);
  let o = body(x, at);
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 43) + i));
    let d = Q.d();
    let L = (R * Q.u(0.35, 1));
    S.path([mad(o, d, ((L * Math.pow(q, 0.45)) * 0.55)), mad(o, d, ((L * Math.pow(q, 0.45)) * 0.85)), mad(o, d, ((L * Math.pow(q, 0.45)) * 1.05))], ((s) => (((0.0095 * (1 - q)) * Math.sin((s * Math.PI))) + 0.0001)), (((i % 3) === 0) ? 0 : (1 + (i % 2))), 3.2);
  }
  if ((x.a < 5)) {
    S.ball(o, (((R * 0.11) * (1 - (x.a / 5))) + 0.01), 0, 3.4);
  }
}

function i_rings(S, x, { n = 2, R = 1.2, at = 't', down = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    let q = (((x.a - (i * 4)) + 0.6) / 15);
    let d, o;
    if (((q > 0) && (q < 1))) {
      d = ((down || (at === 'c')) ? [0, 0, 1] : norm(add(x.ax, [0, (0.25 * Math.sin((i * 2))), (0.35 * Math.sin((i * 3)))])));
      o = (down ? add(base(x, at), [0, 0, (2.3 * (1 - q))]) : body(x, at));
      S.ring(o, d, (R * (!(down) ? Math.pow(q, 0.5) : (1.1 - (0.5 * q)))), (0.016 * (1 - q)), ((i === 0) ? 0 : (1 + (i % 2))), 3.6, 0, 6.283, 64);
    }
  }
}

function i_shock(S, x, { R = 2.4, n = 2, at = 't' } = {}) {
  for (let i = 0; i < n; i++) {
    let q = (((x.a - (i * 6)) + 0.6) / 18);
    let a, o;
    if (((q > 0) && (q < 1))) {
      o = add(base(x, at), [0, 0, 0.015]);
      S.ring(o, [0, 0, 1], (R * Math.pow(q, 0.6)), (0.022 * (1 - q)), (((i % 2) === 0) ? 1 : 2), 3, 0, 6.283, 72);
      for (let j = 0; j < 22; j++) {
        a = ((j * 0.2856) + i);
        S.path([pol(o, ((R * Math.pow(q, 0.6)) * 0.9), a, 0), pol(o, ((R * Math.pow(q, 0.6)) * 1.02), a, (0.07 * (1 - q))), pol(o, ((R * Math.pow(q, 0.6)) * 1.1), a, ((0.22 * (1 - q)) * Math.abs(hash1(j, i))))], ((s) => ((0.01 * (1 - q)) * (1 - s))), 2, 2.6);
      }
    }
  }
}

function i_scorch(S, x, { n = 11, R = 1.4, D = 60 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 3, 20);
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 83) + i));
    let a = (((i * 6.283) / n) + Q.u(-(0.2), 0.2));
    let o = add(x.T, [0, 0, 0.01]);
    let k = Math.min(1, ((x.a + 1) / 6));
    let P = jag(o, pol(o, ((R * Q.u(0.6, 1)) * k), a, 0), Q, 0.16, 4);
    for (let j = 0; j < P.length; j++) {
      P[j][2] = 0.01;
    }
    S.path(P, ((s) => ((((0.01 * (1 - s)) * g) * (0.8 + (0.2 * Math.sin(((x.t * 0.7) + i))))) + 0.0003)), ((i % 3) ? 1 : 0), 3.2);
  }
}

function i_ghost(S, x, { D = 60 } = {}) {
  let a = (x.a - 7);
  if (((a < 0) || (a > D))) {
    return ;
  }
  let g = env(a, D, 8, 26);
  for (let j = 0; j < 3; j++) {
    skel(S, x, (x.a - 4), [(-(0.004) * a), ((0.1 * Math.sin(((a * 0.11) + j))) * j), ((0.02 * a) - (0.07 * j))], (((0.0062 * g) / (1 + (0.7 * j))) + 0.0001), (j ? 1 : 0));
  }
}

function i_wisps(S, x, { n = 30, D = 70, c = 1, at = 't' } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 29) + i));
    let a = (x.a - ((Math.pow(Q.r(), 1.4) * D) * 0.7));
    let L = Q.u(34, 60);
    if (((a <= 0) || (a >= L) || (x.a > (D + 24)))) {
      continue;
    }
    let o = ((at === 'c') ? pol(base(x, 'c'), Q.u(0.1, 0.4), Q.u(0, 6.28), Q.u(0.1, 1.4)) : skin(x, Q, Math.floor((Q.r() * 17.9))));
    let h = Q.u(0.7, 1.7);
    let p = (a / L);
    let ph = Q.u(0, 50);
    let P = ((s) => add(o, [(((0.3 * vn((((s * h) * 2.4) + (a * 0.02)), i)) + (0.1 * vn((((s * h) * 7) + ph), (i + 3)))) * Math.pow((s * h), 0.7)), (((0.3 * vn(((((s * h) * 2.4) + (a * 0.02)) + ph), (i + 7))) + (0.1 * vn((((s * h) * 7) + ph), (i + 9)))) * Math.pow((s * h), 0.7)), (s * h)]));
    S.line(20, ((s) => P(Math.max(0, (p - (0.46 * (1 - s)))))), ((s) => (((0.013 * Math.pow(Math.sin((p * Math.PI)), 0.7)) * Math.sin((Math.pow(s, 1.5) * Math.PI))) + 0.0001)), ((c === 1) ? ((i % 2) ? 4 : 1) : ((i % 2) ? 5 : 2)), 3);
  }
}

function i_fog(S, x, { n = 40, R = 1, h = 1.4, D = 70, at = 't' } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 12, 20);
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 37) + i));
    let a0 = (Q.u(0, 6.283) + (x.t * Q.u(0.008, 0.035)));
    let q = ((R * Math.sqrt(Q.u(0.05, 1))) * (0.6 + (0.4 * g)));
    let z = (Q.u(0.03, 1) * h);
    let w = Q.u(0.6, 1.5);
    S.line(18, ((s) => pol(base(x, at), (q * (1 + (0.22 * vn(((s * 3) + (x.t * 0.03)), i)))), (a0 + (s * w)), (z + (0.1 * vn(((s * 4) + (x.t * 0.04)), (i + 5)))))), ((s) => (((0.034 * g) * Math.pow(Math.sin((s * Math.PI)), 1.2)) + 0.0002)), ((i % 3) ? 4 : 5), 1.9);
  }
}

function i_vines(S, x, { n = 5, R = 0.3, turns = 2.4, thorn = 0, leaf = 0, D = 74 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let k = (1 - Math.pow((1 - Math.min(1, (x.a / 18))), 2));
  let g = sm(((D - x.a) / 10));
  let H = 1.62;
  for (let i = 0; i < n; i++) {
    let a0 = ((i * 6.283) / n);
    let o = x.axis();
    let P = ((s) => pol([((o[0] * Math.min(1, (s * 2))) + (x.T[0] * (1 - Math.min(1, (s * 2))))), ((o[1] * Math.min(1, (s * 2))) + (x.T[1] * (1 - Math.min(1, (s * 2))))), x.zl()], (((R + (0.55 * (1 - Math.min(1, (s * 5))))) + (0.03 * Math.sin(((s * 20) + i)))) * (1 - (0.3 * s))), (a0 + (((s * turns) * 6.283) * ((i % 2) ? 1 : -(1)))), (s * H)));
    S.line(56, ((s) => P((s * k))), ((s) => (((0.017 * g) * (1 - (0.75 * s))) + 0.0004)), ((i % 3) ? 1 : 2), 2.3);
    let d, p, s;
    if ((thorn || leaf)) {
      for (let j = 0; j < 13; j++) {
        s = ((j + 0.5) / 13);
        if ((s < k)) {
          p = P(s);
          d = norm([(p[0] - o[0]), (p[1] - o[1]), 0.5]);
          if (thorn) {
            S.path([p, mad(p, d, (0.075 * g))], ((q) => (0.009 * (1 - q))), 0, 2.4);
          } else {
            S.line(7, ((q) => add(mad(p, d, ((0.12 * q) * g)), [0, 0, (0.04 * Math.sin((q * 3)))])), ((q) => (((0.017 * g) * Math.sin((q * Math.PI))) + 0.0002)), 2, 2.2);
          }
        }
      }
    }
  }
}

function i_hands(S, x, { n = 8, R = 0.62, h = 1.3, D = 80 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 12, 14);
  for (let i = 0; i < n; i++) {
    let a = (((i * 6.283) / n) + 0.2);
    let o = pol(x.T, R, a, 0);
    let H = (((h * g) * (0.7 + (0.3 * Math.abs(hash1(i, 3))))) * (1 + (0.05 * Math.sin(((x.t * 0.25) + i)))));
    let q = add(lerp(o, x.axis(), (0.45 * g)), [0, 0, H]);
    q[2] = (H + x.zl());
    let m = pol(o, 0.16, a, (H * 0.6));
    let P = ((s) => lerp(lerp(o, m, s), lerp(m, q, s), s));
    S.line(16, P, ((s) => (((0.04 * g) * (1 - (0.55 * s))) + 0.001)), 4, 1.7);
    S.line(16, P, ((s) => ((0.012 * g) * (1 - (0.3 * s)))), 1, 2.4);
    let d = norm(sub(P(1), P(0.9)));
    let u = norm(cross(d, [Math.cos(a), Math.sin(a), 0.1]));
    let w = cross(u, d);
    for (let j = 0; j < 5; j++) {
      let f = ((j - 2) * 0.5);
      let cl = (0.5 + (0.45 * Math.sin((((x.t * 0.3) + i) + (j * 0.4)))));
      S.path([q, add(mad(q, d, 0.07), mul(u, (0.05 * f))), add(mad(q, d, 0.13), add(mul(u, (0.075 * f)), mul(w, (-(0.05) * cl)))), add(mad(q, d, (0.14 - (0.04 * cl))), add(mul(u, (0.07 * f)), mul(w, (-(0.12) * cl))))], ((s) => ((0.011 * g) * (1 - (0.8 * s)))), ((j % 2) ? 1 : 2), 2.4);
    }
  }
}

function eye(S, p, d, z, o, c, look) {
  let u = norm(cross([0, 0, 1], d));
  for (let j = 0; j < 2; j++) {
    let q = (1 - (2 * j));
    S.line(14, ((s) => add(mad(p, u, (z * ((s * 2) - 1))), [0, 0, ((((q * z) * 0.52) * o) * Math.sin((s * Math.PI)))])), ((s) => (((0.0075 * z) * 5) * (0.3 + Math.sin((s * Math.PI))))), c, 2.6);
  }
  if ((o > 0.25)) {
    S.ring(add(p, mul(u, ((look * z) * 0.25))), d, ((z * 0.3) * Math.min(1, o)), ((0.0055 * z) * 5), 0, 2.6, 0, 6.283, 18);
    S.path([add(add(p, mul(u, ((look * z) * 0.25))), [0, 0, ((z * 0.2) * o)]), add(add(p, mul(u, ((look * z) * 0.25))), [0, 0, ((-(z) * 0.2) * o)])], ((s) => (((0.012 * z) * 4) * Math.sin((s * Math.PI)))), 3, 2);
  }
}

function i_eyes(S, x, { n = 6, D = 76 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 47) + i));
    let a = ((((i * 6.283) / n) + Q.u(-(0.2), 0.2)) + ((n < 3) ? 1.57 : 0));
    let o = (env((x.a - (i * 2)), (D - i), 6, 8) * ((mod(((x.t * 0.05) + Q.r()), 1) > 0.94) ? 0 : 1));
    let p;
    if ((o > 0.02)) {
      p = pol(x.T, Q.u(0.75, 1.25), a, Q.u(0.6, 2.2));
      eye(S, p, norm(sub([x.B[0], x.B[1], p[2]], p)), (Q.u(0.1, 0.19) * ((n < 3) ? 1.5 : 1)), o, ((i % 2) ? 1 : 2), Math.sin(((x.t * 0.15) + i)));
    }
  }
}

function i_veil(S, x, { D = 74 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 6, 12);
  let o = x.tp('head', 0, 0.11, 0);
  S.ball(o, (0.16 * g), 4, 1.6);
  for (let i = 0; i < 26; i++) {
    let Q = new Rng((x.seed + (i * 3)));
    let d = Q.d();
    let e = norm(cross(d, Q.d()));
    let a = ((x.t * Q.u(0.1, 0.24)) + i);
    S.line(16, ((s) => fr(o, d, e, (((0.17 + (0.06 * s)) * g) * Math.cos((a + (s * 2.4)))), (((0.17 + (0.06 * s)) * g) * Math.sin((a + (s * 2.4)))))), ((s) => ((0.013 * g) * Math.sin((s * Math.PI)))), ((i % 3) ? 1 : ((i % 2) ? 2 : 4)), 2.4);
  }
}

function i_cross(S, x, { D = 80 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 6, 8);
  let o = add(x.T, [0, 0, 3.4]);
  let w = (0.25 * Math.sin((x.t * 0.35)));
  for (let a = 0; a < 2; a++) {
    let d = [(Math.cos(((a * 1.57) + 0.5)) * 0.5), (Math.sin(((a * 1.57) + 0.5)) * 0.5), (w * (a ? 1 : -(1)))];
    S.path([mad(o, d, -(1)), o, mad(o, d, 1)], (0.02 * g), (a ? 2 : 0), 2.4);
  }
  for (let i = 0; i < 5; i++) {
    S.line(10, ((s) => add(o, [((0.1 * (i - 2)) + (0.05 * s)), (-(0.1) + (0.24 * s)), ((0.26 - (0.3 * s)) + (0.05 * Math.sin(((x.t * 0.4) + i))))])), ((s) => ((0.015 * g) * (1 - (0.5 * s)))), ((i % 2) ? 4 : 1), 2.2);
  }
}

function i_blades(S, x, { n = 7, D = 46 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 59) + i));
    let a = (x.a - ((i * D) / n));
    if (((a < 0) || (a > 8))) {
      continue;
    }
    let g = (1 - (a / 8));
    let r = (Q.u(-(0.9), 0.9) + ((i % 2) ? 3.14 : 0));
    let o = mad(x.B, x.ax, -(0.14));
    let k = Math.min(1, ((a + 1) / 3));
    for (let j = 0; j < 2; j++) {
      S.line(24, ((s) => add(o, [((-(0.1) * Math.sin((s * Math.PI))) - (0.02 * j)), ((((0.8 + (0.1 * j)) * (((s * k) * 2) - 1)) * Math.cos(r)) - ((0.16 * Math.sin((s * Math.PI))) * Math.sin(r))), ((((0.8 + (0.1 * j)) * (((s * k) * 2) - 1)) * Math.sin(r)) + ((0.16 * Math.sin((s * Math.PI))) * Math.cos(r)))])), ((s) => ((((0.022 * g) * Math.pow(Math.sin((s * Math.PI)), 0.8)) / (1 + (2 * j))) + 0.0001)), ((j === 0) ? 0 : (1 + (i % 2))), 3);
    }
  }
}

function i_coil(S, x, { r = 0.038, R = 0.36, turns = 3, D = 70 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 12, 10);
  let o = x.axis();
  let P = ((s) => pol([o[0], o[1], x.zl()], ((R * (1.15 - (0.35 * s))) * (1.25 - (0.25 * g))), (((s * turns) * 6.283) + (x.t * 0.11)), (0.08 + (1.42 * s))));
  S.line(90, ((s) => P((s * g))), ((s) => (((r * g) * (0.25 + (0.75 * Math.min(1, (s * 3))))) * (0.85 + (0.15 * Math.sin((s * 90)))))), 0, 2.2);
  S.line(90, ((s) => mad(P((s * g)), [0, 0, 1], (r * 1.1))), ((s) => (((r * 0.4) * g) * Math.abs(Math.sin((s * 80))))), 2, 2.6);
  serpent_head(S, P(g), norm(add(sub(P(g), P((g - 0.02))), [-(0.02), 0, 0.01])), (r * g), 1, x.t);
}

function i_smoke(S, x, { n = 20, D = 66, c = 1, at = 't' } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 67) + i));
    let a = (x.a - ((Q.r() * D) * 0.45));
    let L = Q.u(26, 48);
    if (((a <= 0) || (a >= L))) {
      continue;
    }
    let p = (a / L);
    let o = pol(base(x, at), (Q.u(0.05, 0.5) + (0.5 * p)), Q.u(0, 6.283), (0.1 + (1.7 * Math.pow(p, 0.7))));
    let z = (Q.u(0.07, 0.15) * (0.5 + (1.6 * p)));
    let w = (((x.t * 0.06) * ((i % 2) ? 1 : -(1))) + i);
    S.line(26, ((s) => add(o, [((z * (1 - (0.75 * s))) * Math.cos((w + (s * 9)))), (((z * 0.5) * (1 - (0.75 * s))) * Math.sin(((w + (s * 9)) + 1))), ((z * (1 - (0.75 * s))) * Math.sin((w + (s * 9))))])), ((s) => ((((0.024 * Math.pow(Math.sin((p * Math.PI)), 0.8)) * (1 - (0.6 * s))) * Math.sin((Math.min(1, (s * 5)) * 1.57))) + 0.0002)), ((c === 1) ? ((i % 2) ? 4 : 1) : ((i % 2) ? 5 : 2)), 2.2);
  }
}

function i_wings(S, x, { R = 1.4, D = 60, at = 't' } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = ((1 - Math.pow((1 - Math.min(1, (x.a / 12))), 3)) * sm(((D - x.a) / 10)));
  let f, o;
  if ((at === 'c')) {
    o = x.cp('chest', 0, 0.2, -(0.1));
    f = [1, 0, 0];
  } else {
    o = x.tp('chest', 0, 0.2, -(0.1));
    f = [-(1), 0, 0];
  }
  let fl = ((0.28 * Math.sin((x.t * 0.22))) + 0.25);
  wing(S, o, f, [0, 1, 0], [0, 0, 1], (R * g), fl, g);
  wing(S, o, f, [0, -(1), 0], [0, 0, 1], (R * g), fl, g);
}

function i_halo(S, x, { D = 60, at = 'c' } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 10, 10);
  let o = x.cp('head', 0, 0.3, -(0.03));
  S.ring(o, norm([0.15, 0, 1]), (0.17 * g), (0.0085 * g), 0, 3.4, 0, 6.283, 40);
  for (let i = 0; i < 16; i++) {
    let a = ((i * 0.3927) + (x.t * 0.04));
    S.path([pol(o, (0.2 * g), a, 0), pol(o, ((0.25 + (0.05 * (i % 2))) * g), a, 0)], ((s) => (0.006 * (1 - s))), 2, 3);
  }
}

function i_feather(S, x, { n = 50, D = 80, at = 't', up = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 73) + i));
    let a = (x.a - ((Q.r() * D) * 0.6));
    let L = Q.u(40, 66);
    if (((a <= 0) || (a >= L) || (x.a > (D + 10)))) {
      continue;
    }
    let p = (a / L);
    let z = (up ? (Q.u(0.0, 0.5) + (2.0 * p)) : ((Q.u(1.6, 2.7) * (1 - p)) + 0.02));
    let o = pol(base(x, at), Q.u(0.15, 1.1), (Q.u(0, 6.283) + (0.4 * Math.sin((a * 0.12)))), z);
    let w = (0.9 * Math.sin(((a * 0.17) + i)));
    feather(S, o, norm([(Math.cos(i) * Math.cos(w)), (Math.sin(i) * Math.cos(w)), Math.sin(w)]), [0, 0, 1], 0.13, (0.0085 * Math.pow(Math.sin((p * Math.PI)), 0.5)), (1 + (i % 2)));
  }
}

function i_pillar(S, x, { R = 0.4, D = 60, big = 0, at = 't' } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 4, 16);
  let o = base(x, at);
  for (let i = 0; i < (big ? 26 : 16); i++) {
    let Q = new Rng(((x.seed * 79) + i));
    let a = ((i * 2.4) + (x.t * 0.03));
    let q = ((R * g) * Math.sqrt(Q.u(0.15, 1)));
    S.line(8, ((s) => pol(o, q, (a + (s * 0.3)), (4.6 * s))), ((s) => ((((big ? 0.019 : 0.008) * g) * (0.6 + (0.4 * vn(((s * 4) - (x.t * 0.5)), i)))) * (1 - (0.4 * s)))), (((i % 4) === 0) ? 0 : ((i % 2) ? 1 : 2)), 3);
  }
  for (let i = 0; i < 6; i++) {
    let z = mod(((i / 6) + (x.t * 0.028)), 1);
    S.ring(add(o, [0, 0, (3.6 * z)]), [0, 0, 1], ((R * g) * (1.15 + (0.2 * Math.sin(i)))), ((0.008 * g) * (1 - z)), (1 + (i % 2)), 3, 0, 6.283, 40);
  }
}

function i_crystal(S, x, { n = 26, R = 0.6, h = 1, D = 76 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 89) + i));
    let g = ((1 - Math.pow((1 - Math.min(1, (Math.max(0, (x.a - Q.u(0, 7))) / 5))), 3)) * sm(((D - x.a) / 9)));
    if ((g < 0.01)) {
      continue;
    }
    let a = (i * 2.39996);
    let q = (R * Q.u(0.55, 1.05));
    let H = ((h * Q.u(0.35, 1.05)) * g);
    let o = pol(x.T, q, a, 0);
    let t = pol(o, (H * Q.u(-(0.28), 0.34)), a, H);
    let w = (((0.045 * Q.u(0.6, 1.5)) * g) * (0.6 + (0.4 * h)));
    for (let j = 0; j < 3; j++) {
      let b = ((j * 2.094) + i);
      S.path([pol(o, w, b, 0), pol(lerp(o, t, 0.72), (w * 0.8), b, 0), t], ((s) => ((0.0058 * g) * (1 - (0.4 * s)))), (j ? 1 : 0), 2.6);
      S.path([pol(lerp(o, t, 0.72), (w * 0.8), b, 0), pol(lerp(o, t, 0.72), (w * 0.8), (b + 2.094), 0)], (0.0034 * g), 2, 2.6);
    }
    S.path([o, lerp(o, t, 0.6), t], ((s) => (((w * 0.62) * Math.pow((1 - s), 0.6)) + 0.0005)), 4, 1.15);
  }
}

function i_fall(S, x, { n = 60, kind = 0, D = 80, wind = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 101) + i));
    let a = ((x.a + 6) - ((Q.r() * D) * 0.75));
    let L = ((kind !== 3) ? Q.u(26, 50) : Q.u(6, 9));
    if (((a <= 0) || (a >= L) || (x.a > (D + 8)))) {
      continue;
    }
    let p = (a / L);
    let o = pol(x.T, (1.35 * Math.sqrt(Q.r())), (Q.u(0, 6.283) + (0.35 * Math.sin(((a * 0.1) + i)))), ((2.8 * (1 - p)) + 0.02));
    o[0] += ((wind * (p - 0.5)) + (0.12 * Math.sin(((a * 0.16) + i))));
    let z = Math.pow(Math.sin((p * Math.PI)), 0.4);
    let w;
    if ((kind === 0)) {
      w = ((a * 0.2) + i);
      S.line(6, ((s) => add(o, [((0.055 * (s - 0.5)) * Math.cos(w)), ((0.055 * (s - 0.5)) * Math.sin(w)), ((0.022 * Math.sin((s * Math.PI))) * Math.sin((w * 1.3)))])), ((s) => (((0.0135 * z) * Math.sin((s * Math.PI))) + 0.0002)), (1 + (i % 2)), 2);
    }
    let b;
    if ((kind === 1)) {
      for (let j = 0; j < 3; j++) {
        b = ((j * 1.047) + (a * 0.05));
        S.path([add(o, [(0.026 * Math.cos(b)), 0, (0.026 * Math.sin(b))]), add(o, [(-(0.026) * Math.cos(b)), 0, (-(0.026) * Math.sin(b))])], (0.0026 * z), ((i % 2) ? 2 : 0), 2.6);
      }
    }
    if ((kind === 2)) {
      star(S, o, ((0.055 * z) * Math.abs(Math.sin(((a * 0.3) + i)))), i, 0.006, (1 + (i % 2)));
    }
    if ((kind === 3)) {
      S.path([o, add(o, [0.03, 0, 0.26])], (0.0032 * z), 2, 2.4);
    }
  }
}

function i_vortex(S, x, { n = 9, R = 0.9, h = 2.4, D = 64 } = {}) {
  if ((x.a < D)) {
    tornado(S, x.T, R, h, (n * 4), x.t, env(x.a, D, 8, 14), 1);
  }
}

function i_flower(S, x, { n = 8, R = 0.9, D = 80 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  for (let l = 0; l < 3; l++) {
    let g = ((1 - Math.pow((1 - Math.min(1, (Math.max(0, (x.a - (l * 5))) / 14))), 2)) * sm(((D - x.a) / 10)));
    for (let i = 0; i < n; i++) {
      let a = ((((i + (0.5 * l)) * 6.283) / n) + ((0.01 * x.t) * ((l % 2) ? 1 : -(1))));
      let q = ((R * (1 - (0.24 * l))) * g);
      let up = ((0.1 + (0.42 * l)) * g);
      for (let j = 0; j < 2; j++) {
        let w = (((1 - (2 * j)) * 2.6) / n);
        S.line(14, ((s) => pol(x.T, (q * (0.12 + (0.88 * s))), (a + (((w * Math.sin((Math.pow(s, 0.8) * Math.PI))) * (1 - (0.45 * s))) * 0.8)), (0.012 + ((up * R) * Math.pow(s, 1.8))))), (0.0065 * g), ((l % 2) ? 1 : 2), 2.6);
      }
      S.line(8, ((s) => pol(x.T, (q * (0.12 + (0.75 * s))), a, (0.012 + ((up * R) * Math.pow(s, 1.8))))), ((s) => ((0.0055 * g) * (1 - s))), 0, 2.6);
    }
  }
}

function i_orbit(S, x, { n = 3, R = 0.6, D = 76, rise = 0, at = 't' } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 8, 10);
  let o = base(x, at);
  if ((at === 't')) {
    o = [x.axis()[0], x.axis()[1], x.zl()];
  }
  for (let i = 0; i < n; i++) {
    let z = (rise ? (mod(((i / n) + (x.a * 0.012)), 1) * 1.9) : (0.35 + ((1.25 * (i + 0.5)) / n)));
    let d = norm([(0.32 * Math.sin(((x.t * 0.06) + (i * 2)))), (0.32 * Math.cos(((x.t * 0.05) + (i * 2)))), 1]);
    let k = (((R * (0.85 + (0.25 * Math.sin(((i * 2) + (x.t * 0.08)))))) * (1.4 - (0.4 * g))) * (rise ? ((Math.sin((clamp((z / 1.9)) * Math.PI)) * 0.4) + 0.7) : 1));
    S.ring(add(o, [0, 0, z]), d, k, (0.0068 * g), (1 + (i % 2)), 3.2, 0, 6.283, 50);
    let u = side(d);
    let v = cross(d, u);
    for (let j = 0; j < 3; j++) {
      let b = (((x.t * 0.12) * ((i % 2) ? 1 : -(1))) + (j * 2.094));
      S.ball(fr(add(o, [0, 0, z]), u, v, (k * Math.cos(b)), (k * Math.sin(b))), (0.021 * g), 0, 2.6);
    }
  }
}

function i_chainwrap(S, x, { n = 4, D = 74 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 7, 9);
  let o = x.axis();
  for (let i = 0; i < n; i++) {
    let z = ((x.zl() + 0.45) + (i * 0.3));
    let m = 17;
    for (let j = 0; j < m; j++) {
      let a, d, e, q;
      if (((j / m) < g)) {
        a = ((((j * 6.283) / m) + i) + ((1 - g) * 3));
        q = ((0.27 - (0.02 * Math.abs((i - 1.5)))) + (0.25 * (1 - g)));
        d = [-(Math.sin(a)), Math.cos(a), (0.22 * ((i % 2) ? 1 : -(1)))];
        e = [Math.cos(a), Math.sin(a), 0];
        link(S, pol([o[0], o[1], 0], q, a, (z + (0.1 * Math.sin((a + i))))), norm(d), ((j % 2) ? e : [0, 0, 1]), j, 0.0062, ((j % 2) ? 1 : 0), 0.032);
      }
    }
  }
}

function i_sphere(S, x, { R = 1, D = 60, soft = 0 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = ((1 - Math.pow((1 - Math.min(1, (x.a / 9))), 3)) * sm(((D - x.a) / 6)));
  let o = [x.B[0], x.B[1], Math.max((R * 0.9), (x.B[2] - 0.25))];
  for (let i = 0; i < 9; i++) {
    let a = ((i * 0.349) + (x.t * 0.035));
    S.ring(o, norm([Math.cos(a), Math.sin(a), (0.15 * Math.sin(((x.t * 0.1) + i)))]), ((R * g) * (1 + (0.025 * Math.sin(((x.t * 0.4) + i))))), (0.0048 * g), ((i % 2) ? 1 : 2), 2.8, 0, 6.283, 48);
  }
  let Q;
  if (soft) {
    for (let i = 0; i < 4; i++) {
      S.line(16, ((s) => add(o, [(((R * 0.8) * g) * Math.cos((0.5 + (s * 1.1)))), ((-(R) * 0.72) * g), ((R * ((0.2 + (0.12 * i)) + (0.25 * Math.sin((s * 3))))) * g)])), ((s) => ((0.016 * g) * Math.sin((s * Math.PI)))), 0, 2);
    }
  } else {
    Q = new Rng((x.seed + x.j));
    for (let i = 0; i < 10; i++) {
      S.path(jag(mad(o, Q.d(), (R * g)), mad(o, Q.d(), (R * g)), Q, 0.18, 4), 0.0034, 0, 4);
    }
  }
}

function i_net(S, x, { R = 0.85, D = 70 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 3, 9);
  let o = x.axis();
  let z = x.zl();
  for (let i = 0; i < 14; i++) {
    let a = (i * 0.4488);
    S.line(18, ((s) => pol([o[0], o[1], z], (((0.06 + (0.36 * Math.sin(((s * 2.6) + 0.35)))) + (0.02 * Math.sin(((x.t * 0.7) + i)))) * (2 - g)), (a + (0.35 * s)), (1.85 - (1.8 * s)))), (0.0036 * g), 1, 3.4);
  }
  for (let j = 0; j < 9; j++) {
    let s = ((j + 0.5) / 9);
    S.ring([o[0], o[1], ((z + 1.85) - (1.8 * s))], [(0.06 * Math.sin(((x.t * 0.5) + j))), 0.06, 1], ((0.06 + (0.36 * Math.sin(((s * 2.6) + 0.35)))) * (2 - g)), (0.0036 * g), 2, 3.4, 0, 6.283, 36);
  }
}

function i_magnet(S, x, { n = 9, D = 74 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 9, 10);
  let o = [x.B[0], x.B[1], (x.B[2] - 0.25)];
  for (let i = 0; i < n; i++) {
    let a = (((i * 6.283) / n) + (x.t * 0.03));
    for (let j = 0; j < 3; j++) {
      let q = ((0.42 + (0.3 * j)) * g);
      S.line(26, ((s) => pol(o, ((q * Math.pow(Math.sin((s * Math.PI)), 1.1)) + 0.06), a, (((0.62 * (1 + (0.3 * j))) * g) * Math.cos((s * Math.PI))))), (0.0045 * g), ((j % 2) ? 1 : 2), 2.8);
      S.ball(pol(o, ((q * Math.pow(Math.sin((mod((((x.t * 0.03) + (i * 0.37)) + (j * 0.2)), 1) * Math.PI)), 1.1)) + 0.06), a, (((0.62 * (1 + (0.3 * j))) * g) * Math.cos((mod((((x.t * 0.03) + (i * 0.37)) + (j * 0.2)), 1) * Math.PI)))), (0.013 * g), 0, 2.4);
    }
  }
}

function i_cage(S, x, { n = 11, R = 0.62, h = 2.2, wob = 0, D = 80 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let k = (1 - Math.pow((1 - Math.min(1, (x.a / 14))), 2));
  let g = sm(((D - x.a) / 10));
  for (let i = 0; i < n; i++) {
    let a = ((i * 6.283) / n);
    S.line(26, ((s) => pol(x.T, (R * ((1.08 * Math.cos((Math.max(0, ((s * k) - 0.55)) * 3.3))) + ((wob * 0.07) * vn((s * 7), i)))), ((a + ((wob * 0.25) * vn((s * 5), (i + 4)))) + (0.3 * s)), ((h * s) * k))), ((s) => (((0.021 * g) * (1 - (0.6 * s))) + 0.0004)), ((i % 3) ? 1 : 2), 2.2);
    S.line(10, ((s) => pol(x.T, (R * (1.05 + (0.5 * s))), (a + (0.3 * Math.sin(((s * 4) + i)))), (0.03 * Math.sin((s * 3))))), ((s) => (((0.015 * g) * k) * (1 - s))), 1, 2.2);
  }
  for (let j = 0; j < 3; j++) {
    if ((k > (0.3 + (0.2 * j)))) {
      S.ring(add(x.T, [0, 0, (h * (0.25 + (0.22 * j)))]), [0.04, 0.03, 1], (R * 1.06), (0.01 * g), 2, 2.4, 0, 6.283, 48);
    }
  }
}

function i_rocks(S, x, { n = 12, R = 0.95, D = 72 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 10, 12);
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 103) + i));
    let a = (Q.u(0, 6.283) + (x.t * Q.u(0.05, 0.11)));
    let p = pol(x.T, (R * Q.u(0.6, 1.15)), a, ((Q.u(0.25, 2.0) * g) + (0.06 * Math.sin(((x.t * 0.15) + i)))));
    S.octa(p, (Q.u(0.05, 0.13) * g), ((x.t * 0.08) + i), (0.0055 * g), ((i % 2) ? 1 : 2));
    S.line(8, ((s) => pol([x.T[0], x.T[1], p[2]], leng(sub(p, [x.T[0], x.T[1], p[2]])), ((a - (0.5 * s)) - 0.1), 0)), ((s) => ((0.004 * g) * (1 - s))), 1, 2.4);
  }
}

function i_bubble(S, x, { n = 30, r = 0.045, D = 80 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 107) + i));
    let a = (x.a - ((Q.r() * D) * 0.7));
    let L = Q.u(28, 50);
    let p;
    if (((a > 0) && (a < L) && (x.a < (D + 8)))) {
      p = (a / L);
      bub(S, pol(x.T, (Q.u(0.15, 0.95) + (0.05 * Math.sin(((a * 0.2) + i)))), (Q.u(0, 6.283) + (a * 0.012)), (0.1 + (2.1 * p))), (((r * Q.u(0.5, 1.5)) * sm((p * 6))) * ((p < 0.95) ? 1 : 1.5)), (1 + (i % 2)), (a + i));
    }
  }
}

function i_mushroom(S, x, { n = 9, R = 0.95, D = 84 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 109) + i));
    let g = (((1 - Math.pow((1 - Math.min(1, (Math.max(0, (x.a - (i * 1.5))) / 9))), 3)) * sm(((D - x.a) / 9))) * Q.u(0.6, 1.3));
    let o = pol(x.T, (R * Q.u(0.6, 1.1)), (i * 2.4), 0);
    let h = (0.26 * g);
    S.path([o, add(o, [0.01, 0, h])], (0.013 * g), 2, 2);
    for (let j = 0; j < 5; j++) {
      let s0 = (j / 5);
      S.ring(add(o, [0.01, 0, (h + ((0.1 * g) * Math.sin((s0 * 1.57))))]), [0, 0, 1], ((0.13 * g) * Math.cos((s0 * 1.5))), (0.0065 * g), (j ? 1 : 0), 2.6, 0, 6.283, 22);
    }
  }
}

function branch(S, p, d, L, r, lv, Q, k, g) {
  let q = mad(p, d, (L * clamp(k)));
  S.line(6, ((s) => add(lerp(p, q, s), [0, ((0.04 * L) * Math.sin((s * 3.1))), 0])), ((s) => ((r * (1 - (0.35 * s))) * g)), ((lv > 1) ? 1 : 2), 2.4);
  if (((lv > 0) && (k > 1))) {
    for (let j = 0; j < ((lv > 2) ? 3 : 2); j++) {
      branch(S, q, norm(add(d, mul(Q.d(), 0.85))), (L * 0.72), (r * 0.62), (lv - 1), Q, (k - 1), g);
    }
  }
  if (((lv === 0) && (k > 0.8))) {
    S.ball(q, (0.017 * g), 0, 2.8);
  }
}

function i_tree(S, x, { h = 2.9, D = 84 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = sm(((D - x.a) / 12));
  let o = add(x.T, [0.42, 0.3, 0]);
  let k = (x.a / 6);
  let Q = new Rng((x.seed * 3));
  branch(S, o, [0, 0, 1], (h * 0.34), 0.045, 4, Q, k, g);
  for (let i = 0; i < 7; i++) {
    let a = (i * 0.9);
    S.line(10, ((s) => pol(o, ((0.85 * s) * Math.min(1, k)), (a + (0.3 * Math.sin(((s * 4) + i)))), (0.05 * Math.sin((s * 3))))), ((s) => ((0.022 * g) * (1 - s))), 1, 2.3);
  }
}

function i_geyser(S, x, { R = 0.42, h = 3, D = 74 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 6, 16);
  for (let i = 0; i < 44; i++) {
    let Q = new Rng(((x.seed * 113) + i));
    let a = (Q.u(0, 6.283) + (x.t * 0.06));
    let q = (R * Q.u(0.4, 1));
    let p = mod((Q.r() + (x.t * Q.u(0.045, 0.08))), 1);
    S.line(8, ((s) => pol(x.T, (q * (1 + ((1.5 * Math.max(0, (clamp((p - (0.16 * s))) - 0.7))) * 3))), (a + (s * 0.4)), ((h * g) * ((1.35 * clamp((p - (0.16 * s)))) - (Math.max(0, (clamp((p - (0.16 * s))) - 0.72)) * 2.4))))), ((s) => ((((0.016 * g) * Math.sin((s * Math.PI))) * sm(((1 - p) * 5))) + 0.0002)), ((i % 3) ? 1 : ((i % 2) ? 0 : 2)), 2.4);
  }
}

function i_cloud(S, x, { D = 80 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 10, 12);
  for (let i = 0; i < 34; i++) {
    let Q = new Rng(((x.seed * 127) + i));
    let a = (Q.u(0, 6.283) - ((x.t * 0.05) * (1.4 - (0.3 * (i % 3)))));
    let q = (Q.u(0.4, 2.2) * g);
    S.line(16, ((s) => pol(x.T, (q * (1 + (0.1 * Math.sin(((s * 9) + i))))), (a + (s * 1.3)), ((3.5 + (0.22 * Math.sin(i))) + (0.12 * q)))), ((s) => ((0.045 * g) * Math.sin((s * Math.PI)))), ((i % 3) ? 4 : 5), 1.7);
  }
}

function i_lantern(S, x, { n = 16, R = 1.2, D = 80 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 10, 12);
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 131) + i));
    let p = pol(x.T, (R * Q.u(0.45, 1.1)), ((i * 2.4) + (x.t * 0.012)), (Q.u(0.3, 2.4) + (0.07 * Math.sin(((x.t * 0.1) + i)))));
    let z = ((0.055 * g) * Q.u(0.7, 1.3));
    S.ball(p, (z * 0.42), 0, 3);
    S.ring(add(p, [0, 0, z]), [0, 0, 1], (z * 0.6), 0.004, 1, 2.5, 0, 6.283, 14);
    S.ring(add(p, [0, 0, -(z)]), [0, 0, 1], (z * 0.6), 0.004, 1, 2.5, 0, 6.283, 14);
    for (let j = 0; j < 4; j++) {
      S.line(6, ((s) => pol(p, (z * (0.6 + (0.45 * Math.sin((s * Math.PI))))), ((j * 1.571) + 0.4), (z * (1 - (2 * s))))), 0.0032, ((i % 2) ? 1 : 2), 2.5);
    }
  }
}

function i_plus(S, x, { n = 16, D = 80 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 137) + i));
    let a = (x.a - (((i * D) / n) * 0.8));
    let L = 32;
    let o, p, z;
    if (((a > 0) && (a < L))) {
      p = (a / L);
      o = pol(x.T, Q.u(0.2, 0.65), (Q.u(0, 6.283) + (a * 0.03)), (0.2 + (1.9 * p)));
      z = (Q.u(0.035, 0.07) * Math.pow(Math.sin((p * Math.PI)), 0.5));
      S.path([add(o, [0, 0, -(z)]), add(o, [0, 0, z])], (z * 0.22), 1, 2.6);
      S.path([add(o, [-(z), 0, 0]), add(o, [z, 0, 0])], (z * 0.22), 1, 2.6);
    }
  }
}

function i_sword(S, x, { D = 70 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = sm(((D - x.a) / 10));
  let z = (0.05 + (3.4 * Math.pow((1 - Math.min(1, ((x.a + 2) / 5))), 2)));
  let o = add(x.T, [0.02, 0.34, z]);
  let P = ((a, b) => add(o, [a, 0, b]));
  S.path([P(0, 0), P(-(0.09), 0.22), P(-(0.09), 1.55), P(0, 1.6)], (0.013 * g), 0, 3);
  S.path([P(0, 0), P(0.09, 0.22), P(0.09, 1.55), P(0, 1.6)], (0.013 * g), 0, 3);
  S.path([P(0, 0.1), P(0, 1.55)], (0.009 * g), 2, 3);
  S.line(12, ((s) => P((-(0.4) + (0.8 * s)), (1.62 + (0.1 * Math.pow(((s * 2) - 1), 2))))), (0.022 * g), 1, 2.6);
  S.path([P(0, 1.66), P(0, 2.02)], (0.019 * g), 2, 2.4);
  S.ring(P(0, 2.1), [0, 1, 0], 0.07, (0.012 * g), 1, 2.8, 0, 6.283, 20);
  S.octa(P(0, 1.63), 0.06, (x.t * 0.05), (0.006 * g), 0);
}

function i_stars(S, x, { n = 12, R = 0.8, D = 76, bind = 0 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 6, 10);
  let p = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 139) + i));
    let k = sm(((x.a - (i * 1.3)) / 5));
    let o = (bind ? x.axis() : x.T);
    let q = pol([o[0], o[1], (bind ? x.zl() : 0)], (R * (bind ? Q.u(0.35, 0.6) : Q.u(0.7, 1.2))), ((i * 2.0) + (bind ? 0 : (x.t * 0.01))), (bind ? (0.15 + ((1.7 * (i + 0.5)) / n)) : Q.u(0.4, 2.3)));
    if ((k > 0.02)) {
      star(S, q, (((0.13 * k) * g) * (0.8 + (0.3 * Math.sin(((x.t * 0.3) + (i * 2)))))), 0.4, (0.011 * g), 0);
      if ((i > 0)) {
        S.line(6, ((s) => lerp(p, q, (s * k))), (0.004 * g), ((i % 2) ? 1 : 2), 3);
      }
    }
    p = q;
  }
}

function hexa(S, p, u, v, r, w, c, g) {
  S.path(Array.from({length: 7}, (_, j) => fr(p, u, v, (r * Math.cos(((j * 1.0472) + 0.5236))), (r * Math.sin(((j * 1.0472) + 0.5236))))), w, c, g);
}

function i_hex(S, x, { R = 1, D = 66 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let o = add(x.K, [1.0, 0, 1.18]);
  for (let i = -(4); i < 5; i++) {
    for (let j = -(4); j < 5; j++) {
      let y = ((i + (0.5 * mod(j, 2))) * 0.29);
      let z = (j * 0.251);
      let d = Math.sqrt(((y * y) + (z * z)));
      let e, k, pu, q;
      if ((d < R)) {
        k = (sm(((x.a - (d * 10)) / 4)) * sm((((D - x.a) - (d * 5)) / 6)));
        pu = 0;
        for (let m = 0; m < 5; m++) {
          e = ((x.a - 9) - (m * 9));
          if (((e > 0) && (e < 12))) {
            pu = (pu + (Math.exp(-(Math.pow((((d - 0.1) - (e * 0.1)) / 0.1), 2))) * (1 - (e / 12))));
          }
        }
        if ((k > 0.02)) {
          q = add(o, [((-(0.3) * d) * d), y, z]);
          hexa(S, q, [0, 1, 0], [(-(0.35) * z), 0, 1], (0.152 * k), (0.0042 * (1 + (2.2 * pu))), ((pu < 0.4) ? 1 : 0), 3);
          hexa(S, q, [0, 1, 0], [(-(0.35) * z), 0, 1], (0.085 * k), (0.0022 * (1 + (2.5 * pu))), 2, 3);
        }
      }
    }
  }
}

function i_deflect(S, x, { n = 7, D = 56, back = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 149) + i));
    let a = ((x.a - 3) - ((i * (D - 20)) / n));
    if (((a < 0) || (a > 18))) {
      continue;
    }
    let w = [(x.K[0] + 1.04), Q.u(-(0.45), 0.45), (1.18 + Q.u(-(0.4), 0.45))];
    let s0 = x.B0;
    let e = (back ? s0 : add(w, [Q.u(0.5, 1.3), Q.u(-(1.6), 1.6), Q.u(0.4, 1.7)]));
    let P = ((q) => ((q < 7) ? lerp(s0, w, clamp((q / 7))) : lerp(w, e, clamp(((q - 7) / 9)))));
    S.line(10, ((s) => P(Math.max(0, (a - (3 * s))))), ((s) => ((0.013 * (1 - s)) * sm(((18 - a) / 5)))), ((a < 7) ? 2 : 0), 3);
    if (((a >= 7) && (a < 13))) {
      S.ring(w, [1, 0, 0], (0.05 * (a - 5)), ((0.009 * (13 - a)) / 6), 0, 3.4, 0, 6.283, 26);
    }
  }
}

function i_dome(S, x, { R = 1.35, D = 70, at = 'c' } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = ((1 - Math.pow((1 - Math.min(1, (x.a / 10))), 3)) * sm(((D - x.a) / 8)));
  let o = base(x, at);
  for (let i = 0; i < 12; i++) {
    let a = ((i * 0.5236) + (x.t * 0.01));
    for (let q = 0; q < 2; q++) {
      S.line(22, ((s) => pol(o, ((R * g) * Math.cos((s * 1.571))), (a + (((1 - (2 * q)) * s) * 1.2)), (((R * 1.45) * g) * Math.sin((s * 1.571))))), (0.0046 * (1 + (0.8 * Math.exp(-(Math.pow(((mod((x.t * 0.05), 1.4) - 0.5) / 0.2), 2)))))), (q ? 1 : 2), 3);
    }
  }
  for (let j = 0; j < 5; j++) {
    let b = (j * 0.29);
    S.ring(add(o, [0, 0, ((((R * 1.45) * g) * Math.sin(b)) + 0.01)]), [0, 0, 1], ((R * g) * Math.cos(b)), (j ? 0.0055 : 0.012), ((j === 0) ? 0 : 1), 3, 0, 6.283, 60);
  }
}

function i_mirror(S, x, { D = 66 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 7, 8);
  let o = add(x.K, [1.0, 0, 1.2]);
  let P = ((a, q) => add(o, [0, (((0.55 * q) * g) * Math.cos(a)), (((0.85 * q) * g) * Math.sin(a))]));
  for (let j = 0; j < 3; j++) {
    S.line(52, ((s) => P((s * 6.283), (1 - (0.07 * j)))), ([0.016, 0.005, 0.008][j] * g), [0, 2, 1][j], 2.8);
  }
  for (let i = 0; i < 12; i++) {
    let a = (i * 0.5236);
    S.line(8, ((s) => add(P(a, (1.02 + (0.16 * s))), [0, (0.05 * Math.sin((s * 4))), 0])), ((s) => ((0.013 * g) * (1 - s))), (1 + (i % 2)), 2.6);
  }
  for (let i = 0; i < 6; i++) {
    let q = ((mod(((x.t * 0.02) + (i / 6)), 1) * 2) - 1);
    S.path([add(o, [0, (((0.55 * g) * (q - 0.12)) * 0.9), ((-(0.6) * g) * Math.sqrt(Math.max(0, (1 - (q * q)))))]), add(o, [0, (((0.55 * g) * (q + 0.12)) * 0.9), ((0.6 * g) * Math.sqrt(Math.max(0, (1 - (q * q)))))])], ((s) => ((0.01 * g) * Math.sin((s * Math.PI)))), ((i % 2) ? 4 : 5), 2.4);
  }
}

function i_wall(S, x, { n = 5, D = 70 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 4; j++) {
      let y = (((i - ((n - 1) / 2)) * 0.44) + ((j % 2) ? 0.22 : 0));
      let k = ((1 - Math.pow((1 - Math.min(1, (Math.max(0, ((x.a - (j * 3)) - Math.abs((i - 2)))) / 5))), 3)) * sm((((D - x.a) - ((3 - j) * 2)) / 5)));
      if ((k < 0.02)) {
        continue;
      }
      let o = [(x.K[0] + 1.05), y, ((0.23 + (j * 0.45)) - (0.5 * (1 - k)))];
      let P = ((a, b) => add(o, [0, ((a * 0.205) * k), ((b * 0.205) * k)]));
      S.path([P(-(1), -(1)), P(1, -(1)), P(1, 1), P(-(1), 1), P(-(1), -(1))], (0.0088 * k), 1, 2.6);
      let Q = new Rng((((i * 7) + (j * 31)) + 3));
      for (let m = 0; m < 3; m++) {
        S.path([P(Q.u(-(0.6), 0.6), Q.u(-(0.7), 0.7)), P(Q.u(-(0.6), 0.6), Q.u(-(0.7), 0.7)), P(Q.u(-(0.6), 0.6), Q.u(-(0.7), 0.7))], ((0.0052 * k) * (0.7 + (0.5 * Math.sin((((x.t * 0.2) + i) + j))))), (m ? 2 : 0), 3);
      }
    }
  }
}

function i_shatter(S, x, { n = 46, R = 1, D = 70 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 151) + i));
    let d = Q.d();
    let q = (R * (0.3 + ((0.9 * (1 - Math.exp((-(x.a) * 0.1)))) * Q.u(0.5, 1.2))));
    let o = add(mad(x.B0, d, q), [0, 0, ((-(0.00035) * x.a) * x.a)]);
    let z = (Q.u(0.03, 0.1) * sm(((D - x.a) / 26)));
    let u = norm(cross(d, [Math.sin(((x.a * 0.06) + i)), Math.cos((x.a * 0.05)), 0.4]));
    let v = cross(d, u);
    S.path([fr(o, u, v, z, 0), fr(o, u, v, (-(z) * 0.6), (z * 0.8)), fr(o, u, v, (-(z) * 0.4), (-(z) * 0.9)), fr(o, u, v, z, 0)], 0.004, (1 + (i % 2)), 2.8);
  }
}

function i_glyph(S, x, { n = 18, D = 70 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 157) + i));
    let p = pol(x.T, Q.u(0.6, 1.2), ((i * 2.4) + (x.t * 0.02)), (Q.u(0.3, 2.2) + (0.004 * x.a)));
    let g = env((x.a - Q.u(0, 20)), (D - 14), 6, 26);
    if ((g > 0.02)) {
      for (let m = 0; m < 3; m++) {
        S.path([add(p, [Q.u(-(0.06), 0.06), 0, Q.u(-(0.08), 0.08)]), add(p, [Q.u(-(0.06), 0.06), 0, Q.u(-(0.08), 0.08)])], (0.0048 * g), (1 + (m % 2)), 3);
      }
    }
  }
}

function i_whale(S, x, { D = 74 } = {}) {
  if (((x.a + 10) > (D + 10))) {
    return ;
  }
  let g = env((x.a + 4), D, 10, 14);
  let k = (x.a / D);
  let o = [((x.K[0] - 0.4) + (3.3 * k)), ((0.55 * Math.sin((k * 5))) + 0.25), (2.05 + (0.16 * Math.sin((x.t * 0.12))))];
  let bx = ((s) => [((o[0] + 1.0) - (2.1 * s)), (o[1] + ((0.1 * Math.sin(((s * 4) - (x.t * 0.14)))) * s)), (o[2] + (((0.2 * Math.sin(((s * 3) - (x.t * 0.14)))) * s) * s))]);
  let rr = ((s) => (0.36 * Math.pow(Math.sin((Math.pow(clamp(((s * 0.93) + 0.05)), 0.62) * Math.PI)), 0.85)));
  for (let i = 0; i < 12; i++) {
    let a = (i * 0.5236);
    S.line(34, ((s) => add(bx(s), [0, (rr(s) * Math.cos(a)), ((rr(s) * 0.86) * Math.sin(a))])), (0.0058 * g), (((i % 4) === 0) ? 0 : ((Math.sin(a) > 0) ? 1 : 2)), 2.8);
  }
  for (let i = 0; i < 9; i++) {
    let s = (0.1 + (0.09 * i));
    S.ring(bx(s), [1, 0, 0], (rr(s) * 0.95), (0.0036 * g), 4, 3, 0, 6.283, 26);
  }
  for (let q = 0; q < 2; q++) {
    let w = (1 - (2 * q));
    let t = bx(1);
    let fl = (0.22 * Math.sin(((x.t * 0.14) - 3)));
    S.line(14, ((s) => add(t, [(-(0.28) * Math.sin((s * 2.4))), ((w * 0.48) * s), ((fl * s) + (0.1 * Math.sin((s * 3))))])), ((s) => ((0.022 * g) * (1 - (0.8 * s)))), 0, 2.6);
    S.line(14, ((s) => add(bx(0.3), [((-(0.42) * s) * s), (w * (0.3 + (0.52 * s))), ((-(0.16) * s) + ((0.16 * Math.sin((x.t * 0.14))) * s))])), ((s) => ((0.024 * g) * (1 - (0.8 * s)))), 1, 2.6);
    S.ball(add(bx(0.13), [0, (w * 0.22), 0.03]), (0.02 * g), 0, 2.6);
  }
  for (let i = 0; i < 5; i++) {
    S.line(10, ((s) => add(bx(0.16), [(((-(0.1) * s) * (i - 2)) + (0.05 * Math.sin((x.t * 0.3)))), ((0.1 * (i - 2)) * s), ((0.3 + (0.42 * s)) - (((0.3 * s) * s) * Math.abs((i - 2))))])), ((s) => ((0.009 * g) * (1 - s))), 2, 3);
  }
}

function i_press(S, x, { n = 46, R = 0.9, D = 72 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 5, 12);
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 163) + i));
    let p = mod((Q.r() + (x.t * Q.u(0.06, 0.1))), 1);
    let o = pol(x.T, (R * Math.sqrt(Q.r())), Q.u(0, 6.283), 0);
    S.path([add(o, [0, 0, (3.0 * (1 - p))]), add(o, [0, 0, ((3.0 * (1 - p)) + 0.2)]), add(o, [0, 0, ((3.0 * (1 - p)) + 0.55)])], ((s) => ((0.0085 * g) * (1 - s))), ((i % 3) ? 1 : 2), 3);
  }
  for (let j = 0; j < 4; j++) {
    let q = mod(((x.t * 0.045) + (j / 4)), 1);
    S.ring(add(x.T, [0, 0, ((2.7 * (1 - q)) + 0.02)]), [0, 0, 1], (R * (1.2 - (0.2 * q))), ((0.011 * g) * Math.sin((q * Math.PI))), (1 + (j % 2)), 3, 0, 6.283, 54);
  }
}

function i_clock(S, x, { R = 1.1, D = 84, back = 0 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = ((1 - Math.pow((1 - Math.min(1, (x.a / 10))), 3)) * sm(((D - x.a) / 8)));
  let o = add(x.T, [0.55, 0, 1.25]);
  let P = ((a, q) => add(o, [0, (((R * q) * g) * Math.sin(a)), (((R * q) * g) * Math.cos(a))]));
  for (let j = 0; j < 3; j++) {
    S.ring(o, [1, 0, 0], ((R * g) * [1, 0.93, 0.5][j]), ([0.011, 0.005, 0.005][j] * g), [0, 1, 2][j], 2.8, 0, 6.283, 64);
  }
  for (let i = 0; i < 12; i++) {
    let a = (i * 0.5236);
    S.path([P(a, 0.8), P(a, 0.9)], ((((i % 3) === 0) ? 0.012 : 0.006) * g), ((i % 3) ? 1 : 0), 2.6);
  }
  let f = (back ? (-(x.a) * 0.55) : ((x.a < 8) ? (x.a * 0.35) : (2.8 + (0.02 * Math.sin((x.t * 1.5))))));
  S.path([P(f, -(0.1)), P(f, 0.35), P(f, 0.78)], ((s) => ((0.015 * g) * (1 - (0.6 * s)))), 2, 2.8);
  S.path([P(((f / 12) + 1), -(0.08)), P(((f / 12) + 1), 0.28), P(((f / 12) + 1), 0.48)], ((s) => ((0.021 * g) * (1 - (0.6 * s)))), 1, 2.8);
}

function i_dust(S, x, { n = 60, R = 1.1, D = 70, up = 0 } = {}) {
  if ((x.a > (D + 14))) {
    return ;
  }
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 167) + i));
    let o = pol(x.T, (R * Math.sqrt(Q.r())), Q.u(0, 6.283), (Q.u(0.1, 2.3) + (up ? (0.012 * x.a) : 0)));
    let g = (sm((x.a / 5)) * (up ? sm(((D - x.a) / 14)) : 1));
    if ((!(up) && (x.a > D))) {
      o[2] = Math.max(0.01, (o[2] - (0.012 * Math.pow((x.a - D), 2))));
    }
    S.octa(o, (up ? ((0.015 * g) * (1 + (0.4 * Math.sin(((x.t * 0.3) + i))))) : (0.017 * g)), i, 0.003, (1 + (i % 2)));
  }
}

function gear(S, o, u, v, R, n, r, c, a0) {
  let P = ((a, q) => fr(o, u, v, ((R * q) * Math.cos((a + a0))), ((R * q) * Math.sin((a + a0)))));
  for (let i = 0; i < n; i++) {
    let a = ((i * 6.283) / n);
    let w = (6.283 / n);
    S.path([P(a, 0.82), P((a + (w * 0.25)), 0.82), P((a + (w * 0.32)), 1), P((a + (w * 0.68)), 1), P((a + (w * 0.75)), 0.82), P((a + w), 0.82)], r, c, 2.6);
  }
  S.line(20, ((s) => P((s * 6.283), 0.45)), r, c, 2.6);
  for (let i = 0; i < 4; i++) {
    S.path([P((i * 1.571), 0.45), P((i * 1.571), 0.82)], r, c, 2.6);
  }
}

function i_gears(S, x, { D = 80 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 8, 10);
  let a = ((Math.min(x.a, 9) * 0.08) + (Math.max(0, (x.a - 66)) * 0.08));
  let G = [[-(1.02), 1.95, 0.34, 12, 1], [1.08, 1.85, 0.42, 14, -(1)], [-(0.98), 0.55, 0.28, 10, -(1)], [1.1, 0.62, 0.3, 11, 1]];
  for (let i = 0; i < 4; i++) {
    let q = G[i];
    gear(S, add(x.T, [0.45, q[0], q[1]]), [0, 1, 0], [0, 0, 1], (q[2] * g), q[3], (0.007 * g), (1 + (i % 2)), ((a * q[4]) * 3));
  }
}

function i_hole(S, x, { R = 0.42, D = 62 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = ((1 - Math.pow((1 - Math.min(1, (x.a / 9))), 3)) * sm(((D - x.a) / 5)));
  if ((g < 0.01)) {
    return ;
  }
  let o = [(x.T[0] + 0.12), 0.1, 1.45];
  let d = norm([-(0.3), -(0.34), 1]);
  let u = side(d);
  let v = cross(d, u);
  S.ring(o, norm([-(1), -(1.1), 0.2]), (R * g), (0.017 * g), 0, 3.2, 0, 6.283, 54);
  for (let i = 0; i < 40; i++) {
    let Q = new Rng(((x.seed * 173) + i));
    let q = ((R * Q.u(1.2, 3.0)) * g);
    let a = (Q.u(0, 6.283) + ((x.t * 0.55) / Math.pow((((q / R) / g) + 0.1), 1.1)));
    S.line(16, ((s) => fr(o, u, v, ((q * (1 - (0.08 * s))) * Math.cos((a + (s * 1.5)))), ((q * (1 - (0.08 * s))) * Math.sin((a + (s * 1.5)))))), ((s) => ((0.013 * g) * Math.sin((s * Math.PI)))), ((q < (R * 1.6)) ? 0 : ((i % 3) ? 1 : 2)), 2.8);
  }
  for (let i = 0; i < 26; i++) {
    let Q = new Rng(((x.seed * 179) + i));
    let p = mod((Q.r() + (x.t * Q.u(0.03, 0.05))), 1);
    let e = Q.d();
    let f = norm(cross(e, d));
    S.line(8, ((s) => fr(o, e, f, (((1.9 * Math.pow((1 - clamp((p - (0.15 * s)))), 1.4)) * Math.cos((clamp((p - (0.15 * s))) * 4))) + (R * 0.3)), ((1.9 * Math.pow((1 - clamp((p - (0.15 * s)))), 1.4)) * Math.sin((clamp((p - (0.15 * s))) * 4))))), ((s) => (((0.0065 * g) * (1 - s)) * Math.sin((p * Math.PI)))), 2, 3);
  }
}

function i_portal(S, x, { R = 1.1, D = 84 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = ((1 - Math.pow((1 - Math.min(1, (x.a / 13))), 3)) * sm(((D - x.a) / 9)));
  let o = add(x.T, [0.5, 0, 1.22]);
  let P = ((a, q) => add(o, [0.0, ((((R * 0.82) * q) * g) * Math.cos(a)), (((R * q) * g) * Math.sin(a))]));
  for (let i = 0; i < 18; i++) {
    let Q = new Rng(((x.seed * 181) + i));
    let a = (Q.u(0, 6.283) - (x.t * Q.u(0.1, 0.2)));
    S.line(22, ((s) => P((a + (s * 1.9)), ((1 + (0.08 * vn(((s * 5) + (x.t * 0.2)), i))) + (0.05 * s)))), ((s) => ((0.017 * g) * Math.sin((s * Math.PI)))), (((i % 4) === 0) ? 0 : (1 + (i % 2))), 2.8);
  }
  for (let i = 0; i < 12; i++) {
    let a0 = ((i * 0.5236) + (x.t * 0.07));
    S.line(22, ((s) => add(P((a0 + (2.6 * (1 - s))), (0.95 * s)), [(0.35 * (1 - s)), 0, 0])), ((s) => ((0.009 * g) * s)), ((i % 2) ? 5 : 2), 2.8);
  }
  for (let i = 0; i < 24; i++) {
    let Q = new Rng(((x.seed + (i * 5)) + (x.j * 3)));
    let a = Q.u(0, 6.283);
    S.path([P(a, 1.02), P((a - 0.16), (1.1 + (0.22 * Q.r())))], ((s) => ((0.006 * g) * (1 - s))), 1, 3);
  }
}

function i_inrush(S, x, { n = 60, D = 78 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 6, 10);
  let o = add(x.T, [0.5, 0, 1.22]);
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 191) + i));
    let p = mod((Q.r() + (x.t * Q.u(0.02, 0.045))), 1);
    let s0 = add(o, [-(Q.u(0.6, 1.7)), Q.u(-(1.3), 1.3), Q.u(-(1.1), 1.1)]);
    S.line(6, ((s) => lerp(s0, o, Math.pow(clamp((p - (0.12 * s))), 1.8))), ((s) => (((0.0055 * g) * (1 - s)) * Math.sin((p * Math.PI)))), (1 + (i % 2)), 3);
  }
}

function i_echo(S, x, { n = 5, D = 76 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 6, 12);
  for (let i = 0; i < n; i++) {
    let q = (i + 1);
    skel(S, x, ((q * 5) - 2), [((0.1 * q) * (1 + (0.1 * Math.sin((x.t * 0.2))))), ((0.09 * q) * ((i % 2) ? 1 : -(1))), 0], ((0.0068 * g) * (1 - (0.14 * q))), (1 + (i % 2)));
  }
}

function i_zzz(S, x, { n = 9, D = 98 } = {}) {
  for (let i = 0; i < n; i++) {
    let a = ((x.a - 14) - (i * 10));
    let g, o, p, z;
    if (((a > 0) && (a < 40))) {
      p = (a / 40);
      z = (0.05 + (0.1 * p));
      o = add(x.tpl(0, 'head', 0, 0.2, 0), [((-(0.05) - (0.3 * p)) + (0.08 * Math.sin((a * 0.15)))), -(0.1), (0.12 + (0.95 * p))]);
      g = Math.pow(Math.sin((p * Math.PI)), 0.5);
      S.path([add(o, [-(z), 0, z]), add(o, [z, 0, z]), add(o, [-(z), 0, -(z)]), add(o, [z, 0, -(z)])], (0.01 * g), ((i % 2) ? 2 : 1), 2.6);
    }
  }
}

function i_moon(S, x, { D = 96 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 16, 14);
  let o = add(x.T, [0.35, 0.5, (2.35 + (0.05 * Math.sin((x.t * 0.05))))]);
  S.line(30, ((s) => add(o, [((0.36 * g) * Math.cos((0.9 + (s * 4.5)))), 0, ((0.36 * g) * Math.sin((0.9 + (s * 4.5))))])), (0.012 * g), 2, 3);
  S.line(26, ((s) => add(o, [((0.1 * g) + ((0.3 * g) * Math.cos((1.05 + (s * 4.2))))), 0, ((0.06 * g) + ((0.3 * g) * Math.sin((1.05 + (s * 4.2)))))])), (0.008 * g), 2, 3);
  for (let i = 0; i < 9; i++) {
    let Q = new Rng(((i * 9) + 2));
    star(S, add(o, [Q.u(-(1.3), 1.1), Q.u(-(0.2), 0.4), Q.u(-(0.5), 0.6)]), ((0.08 * g) * (0.6 + (0.4 * Math.sin(((x.t * 0.15) + i))))), 0, 0.006, 1);
  }
}

function i_hypno(S, x, { R = 0.95, D = 84 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 10, 10);
  let o = add(x.T, [0.5, 0, 1.28]);
  for (let j = 0; j < 3; j++) {
    S.line(90, ((s) => add(o, [(-(0.25) * (1 - s)), (((R * g) * s) * Math.cos((((s * 15) - (x.t * 0.22)) + (j * 2.094)))), (((R * g) * s) * Math.sin((((s * 15) - (x.t * 0.22)) + (j * 2.094))))])), ((s) => ((0.016 * g) * (0.25 + s))), [0, 1, 2][j], 2.5);
  }
}

function i_maw(S, x, { R = 1.05, D = 76 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 8, 10);
  let o = add(x.T, [0.35, 0, 1.15]);
  let op = (0.42 + (0.34 * Math.abs(Math.sin((x.a * 0.11)))));
  for (let q = 0; q < 2; q++) {
    let w = (1 - (2 * q));
    let J = ((s) => add(o, [((-(0.75) * Math.sin((s * Math.PI))) * g), (((R * 0.95) * ((s * 2) - 1)) * g), ((w * ((op * R) * (0.35 + (0.75 * Math.sin((s * Math.PI)))))) * g)]));
    S.line(36, J, (0.022 * g), 1, 2.4);
    S.line(36, ((s) => add(J(s), [0.05, 0, (w * 0.1)])), (0.01 * g), 2, 2.6);
    for (let i = 0; i < 11; i++) {
      let s = ((i + 0.7) / 11.4);
      let p = J(s);
      let z = ((0.2 + (0.12 * (i % 2))) * g);
      S.path([add(p, [0, -(0.045), 0]), add(p, [-(0.03), 0, (-(w) * z)]), add(p, [0, 0.045, 0])], (0.0085 * g), 0, 2.6);
    }
  }
}

function i_hearts(S, x, { n = 16, D = 78 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 193) + i));
    let a = (x.a - (((i * D) / n) * 0.8));
    let p;
    if (((a > 0) && (a < 40))) {
      p = (a / 40);
      heart(S, pol(x.T, Q.u(0.25, 0.85), (Q.u(0, 6.283) + (0.3 * Math.sin((a * 0.1)))), (0.5 + (1.9 * p))), (Q.u(0.04, 0.11) * Math.pow(Math.sin((p * Math.PI)), 0.4)), ((a * 0.09) + i), 0.0055, ((i % 3) ? 1 : ((i % 2) ? 0 : 2)));
    }
  }
}

function i_squeeze(S, x, { n = 8, D = 40 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  for (let i = 0; i < n; i++) {
    let q = mod(((x.a * 0.055) + (i / n)), 1);
    S.ring([x.T[0], x.T[1], (0.1 + (((1.6 * x.sc) * (i + 0.5)) / n))], [(0.1 * Math.sin(i)), (0.1 * Math.cos(i)), 1], (((1.15 * (1 - q)) + 0.1) * (0.35 + (0.65 * x.sc))), (0.009 * Math.sin((q * Math.PI))), (1 + (i % 2)), 3.2, 0, 6.283, 44);
  }
}

function i_beats(S, x, { R = 1.5, D = 84 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 6, 10);
  let b = Math.floor(((x.a + 5) / 9));
  let q = (mod((x.a + 5), 9) / 9);
  for (let i = -(3); i < 4; i++) {
    for (let j = -(3); j < 4; j++) {
      let h = hash1((((i * 7) + (j * 13)) + (b * 29)), 3);
      let o, z;
      if ((h > 0.0)) {
        o = add(x.T, [(i * 0.4), (j * 0.4), 0.012]);
        z = (0.18 * g);
        S.path([add(o, [-(z), -(z), 0]), add(o, [z, -(z), 0]), add(o, [z, z, 0]), add(o, [-(z), z, 0]), add(o, [-(z), -(z), 0])], ((0.0085 * (1 - (0.7 * q))) * g), (10 + Math.floor(mod((h * 50), 7))), 2.8);
      }
    }
  }
  S.ring(add(x.T, [0, 0, 0.02]), [0, 0, 1], ((R * Math.pow(q, 0.6)) + 0.05), ((0.015 * (1 - q)) * g), 0, 3, 0, 6.283, 60);
}

function i_notes(S, x, { n = 13, D = 84 } = {}) {
  for (let i = 0; i < n; i++) {
    let Q = new Rng(((x.seed * 197) + i));
    let a = (x.a - (((i * D) / n) * 0.85));
    let p;
    if (((a > 0) && (a < 36))) {
      p = (a / 36);
      note(S, pol(x.T, (0.55 + (0.35 * Q.r())), ((i * 2.4) + (a * 0.04)), ((0.5 + (1.8 * p)) + (0.05 * Math.sin((a * 0.7))))), (Q.u(0.09, 0.16) * Math.pow(Math.sin((p * Math.PI)), 0.4)), 0.0065, (10 + (i % 7)), ((i % 3) === 0));
    }
  }
}

function i_spot(S, x, { D = 84 } = {}) {
  if ((x.a > D)) {
    return ;
  }
  let g = env(x.a, D, 8, 10);
  let o = add(x.T, [0, 0, 3.7]);
  S.octa(o, (0.2 * g), (x.t * 0.12), 0.008, 0);
  S.ring(o, [0, 0, 1], (0.17 * g), 0.006, 2, 3, 0, 6.283, 24);
  for (let i = 0; i < 10; i++) {
    let a = ((i * 0.628) + (x.t * 0.05));
    S.path([o, pol(x.T, (1.25 + (0.4 * Math.sin(((x.t * 0.09) + i)))), a, 0.02)], ((s) => ((0.006 + (0.045 * s)) * g)), ((i % 2) ? 4 : 5), 1.5);
  }
}

export const FX = { c_inflow, c_gyro, c_arcs, c_petal, c_helix, c_orbit, d_bolt, d_beam, d_comet, d_volley, d_helix, d_serpent, d_ground, d_sky, d_threads, d_whip, d_stream, d_spear, d_bird, d_wave, d_chain, d_bounce, d_ball, d_net, d_tide, d_twister, d_bubbles, d_crescent, d_prism, d_spark_path, d_hearts, d_notes, i_arcs, i_sparks, i_sigil, i_burst, i_rings, i_shock, i_scorch, i_ghost, i_wisps, i_fog, i_vines, i_hands, i_eyes, i_veil, i_cross, i_blades, i_coil, i_smoke, i_wings, i_halo, i_feather, i_pillar, i_crystal, i_fall, i_vortex, i_flower, i_orbit, i_chainwrap, i_sphere, i_net, i_magnet, i_cage, i_rocks, i_bubble, i_mushroom, i_tree, i_geyser, i_cloud, i_lantern, i_plus, i_sword, i_stars, i_hex, i_deflect, i_dome, i_mirror, i_wall, i_shatter, i_glyph, i_whale, i_press, i_clock, i_dust, i_gears, i_hole, i_portal, i_inrush, i_echo, i_zzz, i_moon, i_hypno, i_maw, i_hearts, i_squeeze, i_beats, i_notes, i_spot };
export { common, sigil };
