// 동작 클립 → 뼈 자세, fx.js 획 → 카메라를 향하는 빛 리본.  좌표는 모두 블렌더식(Z가 위)이고 부모 그룹이 -90° 돌려 준다.
import * as THREE from 'three';
import { FX, common, sigil } from './fx.js';

export const CASTER_X = -1.55, TARGET_X = 1.55, LENGTH = 0.452;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Clips {
  constructor(meta, buffer) {
    Object.assign(this, { meta, data: new Int16Array(buffer), n: meta.bones.length });
    this.id = Object.fromEntries(meta.bones.map((b, i) => [b, i]));
    this.wandLocal = new THREE.Matrix4().fromArray(meta.wandLocal);
  }

  // 클립의 t 프레임(실수) 자세 → out { p:[3], q:Float32Array(4n), s }
  pose(clip, t, out) {
    const { data, n } = this, K = this.meta.stride;
    t = clamp(t, 0, clip.len);
    const i = Math.min(Math.floor(t), clip.len - 1), f = t - i, a = (clip.off + i) * K, b = a + K, k = 1 / 32767;
    out ??= { p: [0, 0, 0], q: new Float32Array(4 * n), s: 1 };
    for (let j = 0; j < 3; j++) out.p[j] = (data[a + j] * (1 - f) + data[b + j] * f) * k * 4;
    for (let j = 0; j < n; j++) {
      const o = 3 + 4 * j;
      let l = 0;
      for (let m = 0; m < 4; m++) l += (out.q[4 * j + m] = data[a + o + m] * (1 - f) + data[b + o + m] * f) ** 2;
      l = 1 / Math.sqrt(l);
      for (let m = 0; m < 4; m++) out.q[4 * j + m] *= l;
    }
    out.s = (data[a + K - 1] * (1 - f) + data[b + K - 1] * f) * k * 2;
    return out;
  }

  // 자세 → 뼈마다 월드 행렬
  world(pose, base) {
    const M = [], q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (let j = 0; j < this.n; j++) {
      const r = this.meta.parent[j];
      q.fromArray(pose.q, 4 * j);
      p.fromArray(r < 0 ? pose.p : this.meta.off[j]);
      M.push(new THREE.Matrix4().compose(p, q, one).premultiply(r < 0 ? base : M[r]));
    }
    return M;
  }
}

// 두 자세 섞기 (시전이 끝난 뒤 대기 자세로 되돌릴 때)
export function blend(a, b, k) {
  const q = new Float32Array(a.q.length);
  for (let j = 0; j < q.length; j += 4) {
    let d = 0, l = 0;
    for (let m = 0; m < 4; m++) d += a.q[j + m] * b.q[j + m];
    for (let m = 0; m < 4; m++) l += (q[j + m] = a.q[j + m] * (1 - k) + (d < 0 ? -1 : 1) * b.q[j + m] * k) ** 2;
    for (let m = 0; m < 4; m++) q[j + m] /= Math.sqrt(l);
  }
  return { p: a.p.map((v, i) => v + (b.p[i] - v) * k), q, s: a.s + (b.s - a.s) * k };
}

const at = (m, x, y, z) => { const e = m.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
const lerp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// 주문 하나를 고르면 전 구간 자세를 미리 풀어 두고, 매 프레임 fx 함수가 읽을 상황표를 만든다.
export class Cast {
  constructor(clips, sp) {
    const g = clips.meta.gestures[sp.g], r = clips.meta.reactions[sp.r];
    Object.assign(this, { clips, sp, g, r, C: g.C, F: g.F, E: g.F + g.hold, trav: sp.trav, H: g.F + sp.trav, len: sp.len, seed: sp.id, sig: sp.sig });
    this.cb = [], this.tb = [], this.tipT = [], this.dirT = [], this.scT = [];
    const cm = new THREE.Matrix4().makeTranslation(CASTER_X, 0, 0), w = new THREE.Matrix4();
    for (let t = 0; t <= this.len + 1; t++) {
      const c = clips.world(clips.pose(g, t), cm), p = clips.pose(r, t - this.H);
      const tm = new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(TARGET_X, 0, 0).scale(new THREE.Vector3(p.s, p.s, p.s));
      w.multiplyMatrices(c[clips.id['hand.R']], clips.wandLocal);
      this.cb.push(c), this.tb.push(clips.world(p, tm)), this.scT.push(p.s);
      this.tipT.push(at(w, 0, 0, LENGTH)), this.dirT.push(w.elements.slice(8, 11));
    }
    this.B0 = this.pt(this.tb, this.H, 'chest', 0, .15, .1);
    this.T = [TARGET_X, 0, 0], this.K = [CASTER_X, 0, 0];
    this.set(0);
  }

  pt(T, t, b, x, y, z) {
    t = clamp(t, 0, this.len);
    const i = Math.floor(t), j = this.clips.id[b];
    return lerp(at(T[i][j], x, y, z), at(T[i + 1][j], x, y, z), t - i);
  }

  smooth(T, t) {
    t = clamp(t, 0, this.len);
    const i = Math.floor(t), f = t - i, q = [-1, 0, 1, 2].map(k => T[clamp(i + k, 0, T.length - 1)]);
    return [0, 1, 2].map(m => .5 * (2 * q[1][m] + (q[2][m] - q[0][m]) * f + (2 * q[0][m] - 5 * q[1][m] + 4 * q[2][m] - q[3][m]) * f * f + (3 * q[1][m] - q[0][m] - 3 * q[2][m] + q[3][m]) * f ** 3));
  }

  set(t) {
    this.t = t, this.f = t - this.F, this.a = t - this.H, this.j = Math.floor(t / 2);
    this.tip = this.smooth(this.tipT, t), this.dir = this.smooth(this.dirT, t);
    this.B = this.tp('chest', 0, .15, .1), this.CC = this.cp('chest', 0, .15, .1);
    const d = this.B.map((v, i) => v - this.tip[i]);
    this.L = Math.hypot(...d), this.ax = norm(d), this.u = norm(cross(this.ax, [0, 0, 1])), this.v = cross(this.u, this.ax);
    this.sc = this.scT[clamp(Math.round(t), 0, this.len)];
    return this;
  }

  tp(b, x, y, z) { return this.pt(this.tb, this.t, b, x, y, z); }
  cp(b, x, y, z) { return this.pt(this.cb, this.t, b, x, y, z); }
  tpl(lag, b, x, y, z) { return this.pt(this.tb, this.t - Math.max(0, lag), b, x, y, z); }
  axis() { const p = this.tp('pelvis', 0, 0, 0); return [p[0], p[1], 0]; }
  zl() { return Math.max(0, Math.min(this.tp('foot.L', 0, 0, 0)[2], this.tp('foot.R', 0, 0, 0)[2]) - .09); }
  h(s) { return this.smooth(this.tipT, this.t - s); }
  hd(s) { return this.smooth(this.dirT, this.t - s); }

  draw(S, t) {
    this.set(t);
    common(S, this);
    for (const [n, p] of this.sp.fx)
      if (n[0] === 'c' ? this.C <= t && t < this.F + 1 : n[0] === 'd' ? t >= this.F : this.a >= 0) FX[n](S, this, p);
  }
}

// ------------------------------------------------------------------ 획의 공통 모양
class Strokes {
  line(n, f, r, c, g) { const P = []; for (let i = 0; i < n; i++) P.push(f(i / (n - 1))); this.path(P, r, c, g); }

  ring(o, d, R, r, c, g, a0, a1, n) {
    d = norm(d);
    const u = norm(cross(d, Math.abs(d[2]) < .8 ? [.123, .456, .881] : [1, .1, .2])), v = cross(d, u);          // fx.side 와 같은 축
    this.line(n + 1, s => { const a = a0 + (a1 - a0) * s, x = R * Math.cos(a), y = R * Math.sin(a); return [0, 1, 2].map(i => o[i] + u[i] * x + v[i] * y); }, r, c, g);
  }

  octa(o, R, a, r, c) {
    const u = [Math.cos(a), Math.sin(a) * .8, Math.sin(a) * .6], v = norm(cross(u, [.3, Math.sin(a * .7), 1])), w = cross(u, v);
    const m = (e, k) => [o[0] + e[0] * k, o[1] + e[1] * k, o[2] + e[2] * k], q = [m(u, R), m(v, R), m(u, -R), m(v, -R)];
    for (let i = 0; i < 4; i++) this.path([m(w, R * 1.2), q[i], m(w, -R * 1.2)], r, c, 2.4), this.path([q[i], q[(i + 1) % 4]], r, c, 2.4);
  }
}

const VERT = `
attribute vec3 tan; attribute vec4 pen; attribute vec2 uvw;
uniform float px; varying vec2 vUv; varying float vG, vC, vFade;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.);
  float r = pen.x * pen.y, lo = -p.z * px, k = max(r, lo);
  vFade = r / k; vUv = uvw; vG = pen.y; vC = pen.z;
  if (pen.w < .5) {                                     // 선: 시선에 수직으로 폭을 준다
    vec3 t = mat3(modelViewMatrix) * tan, n = cross(t, p.xyz);
    float l = length(n);
    p.xyz += (l > 1e-6 ? n / l : vec3(0., 1., 0.)) * uvw.y * k;
  } else p.xy += uvw * k;                               // 구: 빌보드
  gl_Position = projectionMatrix * p;
}`;
const FRAG = `
uniform vec3 core[17], glow[17]; uniform float gain; varying vec2 vUv; varying float vG, vC, vFade;
void main() {
  float d = length(vUv); if (d >= 1.) discard;
  int c = int(vC + .5);
  float e = 1. / max(vG, 1.05), soft = pow(1. - d, 2.2), body = 1. - smoothstep(e * .55, e * 1.15, d);
  vec3 col = glow[c] * soft * .62 + core[c] * body;
  gl_FragColor = vec4(col * gain * vFade, 1.);
}`;

const lin = h => new THREE.Color(h);
export function palette(c1, c2) {
  const a = lin(c1), b = lin(c2), V = (c, k, w) => { const m = Math.max(c.r, c.g, c.b); return new THREE.Vector3(c.r / m * (1 - w) + w, c.g / m * (1 - w) + w, c.b / m * (1 - w) + w).multiplyScalar(k); };
  const Z = new THREE.Vector3(), core = [V(a, 2.7, .42), V(a, 1.7, .05), V(b, 1.5, .05), V(b, 2.4, .42), Z, Z, Z, Z, Z, Z], G = [V(a, 1.15, 0), V(a, 1, 0), V(b, .95, 0), V(b, 1.05, 0), V(a, .8, 0), V(b, .75, 0), Z, Z, Z, Z];
  for (let k = 0; k < 7; k++) { const h = new THREE.Color().setHSL(k / 7, .95, .5); core.push(V(h, 1.9, .1)), G.push(V(h, 1, 0)); }
  return { core, glow: G };
}

// WebGL 붓: 모든 획을 버퍼 하나에 모아 한 번에 그린다.
export class Ribbons extends Strokes {
  constructor(max = 60000) {
    super();
    const g = this.geo = new THREE.BufferGeometry(), dyn = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.max = max, this.pos = dyn('position', 3), this.tan = dyn('tan', 3), this.pen = dyn('pen', 4), this.uv = dyn('uvw', 2);
    this.ix = new THREE.BufferAttribute(new Uint32Array(max * 3), 1).setUsage(THREE.DynamicDrawUsage);
    g.setIndex(this.ix);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide, uniforms: { ...Object.fromEntries(Object.entries(palette('#fff', '#fff')).map(([k, v]) => [k, { value: v }])), px: { value: .001 }, gain: { value: 1 } } });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false, this.mesh.renderOrder = 5;
    this.begin();
  }

  colors(c1, c2) { const p = palette(c1, c2); this.mat.uniforms.core.value = p.core, this.mat.uniforms.glow.value = p.glow; }
  begin() { this.n = this.m = this.area = 0; }

  vert(p, tx, ty, tz, r, g, c, kind, u, v) {
    const n = this.n++, i = n * 3, j = n * 4;
    this.pos.array[i] = p[0], this.pos.array[i + 1] = p[1], this.pos.array[i + 2] = p[2];
    this.tan.array[i] = tx, this.tan.array[i + 1] = ty, this.tan.array[i + 2] = tz;
    this.pen.array[j] = r, this.pen.array[j + 1] = g, this.pen.array[j + 2] = c, this.pen.array[j + 3] = kind;
    this.uv.array[n * 2] = u, this.uv.array[n * 2 + 1] = v;
  }

  quad(a, b, c, d) { const I = this.ix.array; I[this.m++] = a, I[this.m++] = b, I[this.m++] = c, I[this.m++] = b, I[this.m++] = d, I[this.m++] = c; }

  path(P, r, c, g) {
    const n = P.length;
    if (n < 2 || this.n + 2 * n > this.max) return;
    if (c >= 10) c = 10 + Math.floor(c - 10) % 7;
    g = Math.max(g, 1.5);
    const s = this.n;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], q = Math.max(0, typeof r === 'function' ? r(i / (n - 1)) : r), x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
      this.vert(P[i], x, y, z, q, g, c, 0, 0, -1), this.vert(P[i], x, y, z, q, g, c, 0, 0, 1);
      if (i) this.area += q * g * Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]), this.quad(s + 2 * i - 2, s + 2 * i - 1, s + 2 * i, s + 2 * i + 1);
    }
  }

  ball(p, r, c, g) {
    if (r < 4e-4 || this.n + 4 > this.max) return;
    const s = this.n;
    this.area += (r * g) ** 2;
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.vert(p, 0, 0, 0, r, Math.max(g, 1.5), c, 1, u, v);
    this.quad(s, s + 1, s + 2, s + 3);
  }

  end() {
    for (const a of [this.pos, this.tan, this.pen, this.uv]) a.clearUpdateRanges(), a.addUpdateRange(0, this.n * a.itemSize), a.needsUpdate = true;
    this.ix.clearUpdateRanges(), this.ix.addUpdateRange(0, this.m), this.ix.needsUpdate = true;
    this.geo.setDrawRange(0, this.m);
  }
}

// 2D 붓: 주문 목록의 마법진 아이콘
export class Pen2D extends Strokes {
  constructor(ctx, size, c1, c2) { super(), Object.assign(this, { ctx, k: size / 2.3, o: size / 2, col: [c1, c1, c2, c2, c1, c2] }); }
  path(P, r, c) {
    const x = this.ctx;
    x.beginPath(), P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](this.o + p[0] * this.k, this.o - p[1] * this.k));
    x.strokeStyle = this.col[c] ?? '#fff', x.lineWidth = Math.max(1.1, this.k * .055), x.stroke();
  }
  ball(p, r, c) { const x = this.ctx; x.beginPath(), x.arc(this.o + p[0] * this.k, this.o - p[1] * this.k, Math.max(1.2, r * this.k), 0, 7), x.fillStyle = this.col[c] ?? '#fff', x.fill(); }
}
export const icon = (ctx, size, sp) => sigil(new Pen2D(ctx, size, sp.c1, sp.c2), [0, 0, 0], [0, 0, 1], .92, Math.PI / 2, sp.sig, 1, .02);
