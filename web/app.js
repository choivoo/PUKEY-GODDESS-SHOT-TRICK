import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Clips, Cast, Ribbons, blend, icon, CASTER_X, TARGET_X, LENGTH } from './engine.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = new URLSearchParams(location.search), FPS = 30;
const store = { get: k => { try { return localStorage.getItem('wand-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('wand-' + k, v); } catch { /* 저장 불가 환경 */ } } };

// ------------------------------------------------------------------ 무대
const host = $('stage'), gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
gl.toneMapping = THREE.ACESFilmicToneMapping, gl.toneMappingExposure = 1.05;
gl.shadowMap.enabled = true, gl.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .02, 60), zup = new THREE.Group();
zup.rotation.x = -Math.PI / 2, scene.add(zup);                              // 이 안에서는 블렌더 좌표
const pm = new THREE.PMREMGenerator(gl);
scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture, scene.environmentIntensity = .16;

const back = new THREE.Mesh(new THREE.SphereGeometry(24, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 p; uniform vec3 tint; void main(){ float h = clamp(p.y, 0., 1.); vec3 c = mix(vec3(.0085, .0060, .0052), vec3(.0008, .0006, .0008), pow(h, .30)); gl_FragColor = vec4(c + tint * exp(-h * 6.) * .012, 1.); }', uniforms: { tint: { value: new THREE.Color(0) } } }));
back.renderOrder = -10, scene.add(back);

function floorMap() {
  const n = 2048, c = Object.assign(document.createElement('canvas'), { width: n, height: n }), x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, '#4a3e38'), g.addColorStop(.35, '#352b28'), g.addColorStop(.75, '#130f0e'), g.addColorStop(1, '#000');
  x.fillStyle = g, x.fillRect(0, 0, n, n);
  x.translate(n / 2, n / 2), x.strokeStyle = 'rgba(232,217,190,.30)';
  const m = n / 14;                                                           // 1 m
  for (const [r, w] of [[2.72, 5], [2.62, 2], [3.6, 2]]) x.lineWidth = w, x.beginPath(), x.arc(0, 0, r * m, 0, 7), x.stroke();
  for (let i = 0; i < 72; i++) x.save(), x.rotate(i * Math.PI / 36), x.lineWidth = i % 6 ? 1.5 : 4, x.beginPath(), x.moveTo(2.72 * m, 0), x.lineTo((i % 6 ? 2.79 : 2.92) * m, 0), x.stroke(), x.restore();
  for (const s of [-1.55, 1.55]) x.lineWidth = 3, x.beginPath(), x.arc(s * m, 0, .52 * m, 0, 7), x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace, t.anisotropy = 8;
  return t;
}
const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 96), new THREE.MeshStandardMaterial({ map: floorMap(), roughness: .42, metalness: .45, depthWrite: false, envMapIntensity: .5 }));
floor.receiveShadow = true, floor.renderOrder = -2, zup.add(floor);

const spot = (c, i, p, to, ang, sh) => { const l = new THREE.SpotLight(c, i, 0, ang, .7, 2); l.position.set(...p), l.target.position.set(...to), l.castShadow = !!sh; if (sh) l.shadow.mapSize.set(2048, 2048), l.shadow.bias = -.0004, l.shadow.radius = 5, l.shadow.camera.near = 1, l.shadow.camera.far = 14; scene.add(l, l.target); return l; };
const key = spot('#ffe9cf', 150, [1.2, 6.2, 4.2], [0, .6, 0], .55, true), rimA = spot('#ff9a78', 170, [-4.4, 6.8, -3.6], [-1.4, .9, 0], .42), rimB = spot('#9ab8ff', 170, [4.4, 6.8, -3.6], [1.4, .9, 0], .42);
const tipL = new THREE.PointLight('#fff', 0, 9, 2), hitL = new THREE.PointLight('#fff', 0, 9, 2);
zup.add(tipL, hitL);

const ink = new Ribbons(), mirror = new THREE.Mesh(ink.geo, ink.mat.clone());
mirror.frustumCulled = false, mirror.scale.z = -1, mirror.renderOrder = -1;
mirror.material.uniforms.core = ink.mat.uniforms.core, mirror.material.uniforms.glow = ink.mat.uniforms.glow, mirror.material.uniforms.px = ink.mat.uniforms.px, mirror.material.uniforms.gain.value = .13;
zup.add(ink.mesh, mirror);

const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Q.has('shot') ? 0 : 4 }), post = new EffectComposer(gl, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .55, .95);
post.addPass(new RenderPass(scene, cam)), post.addPass(bloom), post.addPass(new OutputPass());
const orbit = new OrbitControls(cam, gl.domElement);
Object.assign(orbit, { enableDamping: true, dampingFactor: .08, minDistance: .22, maxDistance: 9, maxPolarAngle: 1.62, enablePan: false });

// ------------------------------------------------------------------ 자료
const loader = new GLTFLoader(), bytes = { got: 0 };
async function grab(url, kind) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const R = r.body.getReader(), parts = [];
  for (;;) { const { done, value } = await R.read(); if (done) break; parts.push(value), bytes.got += value.length, $('wait').textContent = `무대를 준비하는 중 · ${(bytes.got / 1048576).toFixed(1)}MB`; }
  const j = JSON.parse(await new Blob(parts).text());
  return kind === 'json' ? j : Uint8Array.from(atob(j.base64), c => c.charCodeAt(0)).buffer;
}
const glb = async url => (await loader.parseAsync(await grab(url), '')).scene;

const S = { wand: 0, spell: 0, cast: null, t: 0, mode: 'idle', rate: 1, view: 'show', mute: store.get('mute') === '1', auto: false, tab: 'spell' };
let clips, meta, dolls = {}, wandNow = null, wands = new Map(), stopSound = null, ac = null, rest, hold = 0, from = null, flash = 0;

function doll(root, name) {
  const g = new THREE.Group(), src = root.children.find(o => o.name.startsWith(name)) ?? root;
  g.add(src), g.matrixAutoUpdate = false, zup.add(g);
  const bones = [];
  src.traverse(o => {
    if (o.isBone) { const i = meta.bones.findIndex(b => b.replace('.', '') === o.name.replace(/_\d+$/, ''));   // 이름이 겹치면 로더가 _1 을 붙인다
      if (i >= 0) bones[i] = o; }
    if (o.isMesh) o.frustumCulled = false, o.castShadow = o.receiveShadow = true;
  });
  return { g, bones };
}
function wear(d, pose, breath = 0) {
  d.bones.forEach((b, i) => b.quaternion.fromArray(pose.q, 4 * i));
  d.bones[0].position.fromArray(pose.p);
  if (breath) for (const b of ['abdomen', 'chest']) d.bones[clips.id[b]].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), breath));
}

async function wandModel(i) {
  if (!wands.has(i)) wands.set(i, glb(`wands/${String(i + 1).padStart(2, '0')}.json`).then(s => { const g = new THREE.Group(); g.rotation.x = Math.PI / 2, g.add(s), s.traverse(o => { if (o.isMesh) o.castShadow = true, o.frustumCulled = false; }); const w = new THREE.Group(); w.add(g), w.matrixAutoUpdate = false; return w; }));
  return wands.get(i);
}
async function setWand(i, show) {
  S.wand = i, store.set('wand', i), mark();
  const w = meta.wands[i];
  $('wname').textContent = w.name, $('wsub').textContent = `${String(i + 1).padStart(2, '0')} · ${w.sub}`, $('wtrait').textContent = w.trait;
  $('wthumb').src = `thumbs/${String(i + 1).padStart(2, '0')}.webp`;
  try {
    const m = await wandModel(i);
    if (S.wand !== i) return;
    if (wandNow) zup.remove(wandNow);
    zup.add(wandNow = m);
    if (show) setView('wand');
  } catch (e) { wands.delete(i), say('지팡이를 불러오지 못했습니다. 다시 골라 주세요.'); }
}

// 명중 직전과 명중 순간을 살짝 늘려 타격감을 준다
const warp = t => calm ? 1 : 1 - .62 * Math.exp(-(((t - S.cast.H - 2) / 4) ** 2)) - .28 * Math.exp(-(((t - S.cast.F + 3) / 5) ** 2));
function clock() {
  const at = {}, C = S.cast;
  let s = 0;
  for (let t = 0; t <= C.len; t++) { for (const k of ['C', 'F', 'H']) if (C[k] === t) at[k] = s; s += 1 / (FPS * S.rate * warp(t)); }
  return { ...at, end: s };
}

function setSpell(i) {
  S.spell = i, store.set('spell', i);
  const sp = meta.spells[i];
  S.cast = new Cast(clips, sp), S.t = 0, S.mode = 'idle', from = null, rest = [clips.pose(S.cast.g, 0), clips.pose(S.cast.r, -9)];
  ink.colors(sp.c1, sp.c2), mirror.material.uniforms.core.value = ink.mat.uniforms.core.value, mirror.material.uniforms.glow.value = ink.mat.uniforms.glow.value;
  tipL.color.set(sp.c1), hitL.color.set(sp.c1).lerp(new THREE.Color(sp.c2), .35);
  $('sname').textContent = sp.name, $('ssub').textContent = sp.sub, $('sno').textContent = `${sp.school} 계열 ${i + 1}/70`;
  const c = new THREE.Color(sp.c1), h = {};
  c.getHSL(h), document.documentElement.style.setProperty('--spell', new THREE.Color().setHSL(h.h, h.s, Math.max(.66, h.l)).getStyle());
  $('seek').max = S.cast.len, $('seek').value = 0, mark();
}
function play(i = S.spell) {
  if (i !== S.spell || !S.cast) setSpell(i);
  if (S.view === 'wand') setView('show');
  S.t = 0, S.mode = 'play', hold = 0, from = null, stopSound?.(), stopSound = null;
  if (!S.mute && ac) ac.resume().then(() => { if (S.mode === 'play' && S.t < 3) stopSound = sound.cast(ac, S.cast.sp, clock()); });
  $('sname').getAnimations().forEach(a => a.cancel());
  if (!calm) $('sname').animate([{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1)' });
}
const wake = () => { try { ac ??= new AudioContext(); } catch { S.mute = true; } };

// ------------------------------------------------------------------ 카메라 (three 좌표: x 오른쪽, y 위, z 앞)
const V = (x, y, z) => new THREE.Vector3(x, y, z), smooth = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
const SHOT = { all: [V(-1.75, 1.62, 6.1), V(.02, .76, 0)], caster: [V(.55, 1.5, 2.95), V(-1.35, 1.02, 0)], target: [V(-1.1, 1.42, 3.3), V(1.2, .82, 0)] };
const eye = V(-1.75, 1.62, 6.1), aim = V(.02, .76, 0);
function wide(p, a) {                                                         // 세로 화면이면 두 사람이 들어오게 물러난다
  const k = Math.max(1, 1.62 / cam.aspect);
  return p.clone().sub(a).multiplyScalar(k).add(a);
}
function follow(p, a) {                                                        // 날아가거나 떠오른 인물이 화면에 남도록 따라간다
  if (S.mode === 'idle') return;
  const C = S.cast, h = C.tp('head', 0, .1, 0), g = C.cp('head', 0, .1, 0), q = C.tp('pelvis', 0, 0, 0);
  const dx = S.view === 'caster' ? 0 : Math.max(0, Math.max(h[0], q[0]) - TARGET_X - .25), up = Math.max(0, Math.max(S.view === 'caster' ? 0 : h[2], S.view === 'target' ? 0 : g[2], S.view === 'target' ? 0 : C.tip[2] - .1) - 1.75);
  const k = S.view === 'target' ? .8 : .42;
  p.add(V(dx * (k - .1), up * .35, dx * .55 + up * 1.1)), a.add(V(dx * k, up * .55, 0));
}
function auto(dt, now) {
  let p, a, k = 1 - Math.exp(-dt * 5);
  if (S.view === 'show') {
    const C = S.cast, t = S.mode === 'idle' ? -1 : S.t, A = [wide(...SHOT.all), SHOT.all[1]];
    if (calm || t < 0) [p, a] = A, p = p.clone().add(V(Math.sin(now * .25) * (calm ? 0 : .35), 0, 0));
    else {
      const near = smooth(t / 8) * (1 - smooth((t - C.F + 3) / 7)), push = smooth((t - C.H - 2) / 26) * (1 - smooth((t - C.len + 14) / 14)) * (C.sp.school === '방어' ? 0 : 1), m = Math.min(1, cam.aspect / 1.2);
      p = A[0].clone(), a = A[1].clone();
      p.lerp(V(.15, 1.30, 3.0), near * .92 * m), a.lerp(V(-1.12, 1.04, 0), near * .9 * m);
      p.lerp(V(-1.0 + Math.sin(t * .02) * .6, 1.45, 4.3), push * .68 * m), a.lerp(V(.72, .80, 0), push * .62 * m);
      k = 1 - Math.exp(-dt * (t > C.F - 3 && t < C.F + 14 ? 11 : 5));
    }
  } else if (SHOT[S.view]) [p, a] = [wide(...SHOT[S.view]), SHOT[S.view][1]];
  else return false;
  p = p.clone(), a = a.clone(), follow(p, a);
  eye.lerp(p, k), aim.lerp(a, k), cam.position.copy(eye), orbit.target.copy(aim), cam.lookAt(aim);
  if (!calm && S.cast && S.mode === 'play' && S.t > S.cast.H) { const q = .035 * Math.exp(-(S.t - S.cast.H) / 7); cam.position.add(V(Math.sin(S.t * 2.9) * q, Math.cos(S.t * 3.7) * q, 0)); }
  return true;
}
function setView(v) {
  S.view = v, mark();
  const w = v === 'wand';
  if (dolls.a) dolls.a.g.visible = dolls.b.g.visible = !w;
  ink.mesh.visible = mirror.visible = floor.visible = !w, host.classList.toggle('inspect', w);
  if (w) S.mode = 'idle', stopSound?.(), cam.position.set(.06, 1.31, cam.aspect < 1 ? .92 : .76), fit(), orbit.target.set(0, 1.25, 0), orbit.update();
  else if (fit(), v !== 'free') eye.copy(cam.position), aim.copy(orbit.target);
}
orbit.addEventListener('start', () => { if (S.view !== 'wand') setView('free'); });

// ------------------------------------------------------------------ 매 프레임
const wm = new THREE.Matrix4(), cm = new THREE.Matrix4().makeTranslation(CASTER_X, 0, 0);
function frame(dt, now) {
  const C = S.cast, was = S.t;
  if (S.mode === 'play') {
    S.t = Math.min(C.len, S.t + dt * FPS * S.rate * warp(S.t));
    if (S.t >= C.len && (hold += dt) > (S.auto ? .35 : .9)) {
      if (S.auto) return play((S.spell + 1) % 70);
      S.mode = 'idle', S.t = 0, $('seek').value = 0, from = [clips.pose(C.g, C.len), clips.pose(C.r, C.len - C.H), 0];
    }
    if (was !== S.t) $('seek').value = S.t;
  }
  let a, b;
  if (S.mode === 'idle') {
    [a, b] = rest;
    if (from) { from[2] += dt / .8; const k = smooth(from[2]); if (k >= 1) from = null; else a = blend(from[0], a, k), b = blend(from[1], b, k); }
  } else a = clips.pose(C.g, S.t), b = clips.pose(C.r, S.t - C.H);
  const br = S.mode === 'idle' && !calm ? Math.sin(now * 1.7) * .012 : 0;
  wear(dolls.a, a, br), wear(dolls.b, b, -br);
  dolls.a.g.matrix.copy(cm), dolls.b.g.matrix.makeRotationZ(Math.PI).setPosition(TARGET_X, 0, 0).scale(V(b.s, b.s, b.s));
  if (wandNow) {
    if (S.view === 'wand') {                                                   // 가운데 띄워 천천히 굴린다. 세로 화면에서는 비스듬히 세운다
      const a = cam.aspect < 1 ? 1.05 : .16;
      wm.makeRotationY(-Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationX(calm ? .4 : now * .5)).setPosition(LENGTH / 2, 0, 0);
      wm.premultiply(new THREE.Matrix4().makeRotationY(a)), wm.elements[14] += 1.25;
    }
    else dolls.a.bones[clips.id['hand.R']].updateWorldMatrix(true, false), wm.copy(zup.matrixWorld).invert().multiply(dolls.a.bones[clips.id['hand.R']].matrixWorld).multiply(clips.wandLocal);
    wandNow.matrix.copy(wm), wandNow.matrixWorldNeedsUpdate = true;
  }
  ink.begin();
  let e = 0, h = 0;
  if (S.mode !== 'idle') {
    C.draw(ink, S.t);
    const t = S.t, fl = .82 + .18 * Math.sin(t * 2.3) * Math.sin(t * 1.1 + 1);
    e = (smooth((t - C.C) / (C.F - C.C)) * smooth((C.E + 4 - t) / 10) * 2.6 + 9 * Math.exp(-(((t - C.F) / 2.6) ** 2))) * fl;
    h = t > C.H ? (15 * Math.exp(-(t - C.H) / 5) + 4.6 * smooth((C.H + 72 - t) / 26)) * fl : 0;
    tipL.position.set(...C.tip), hitL.position.set(C.B[0] - .25, C.B[1] - .75, C.B[2] + .25);
  }
  ink.mat.uniforms.gain.value = Math.min(1, (1.25 / ink.area) ** .55), mirror.material.uniforms.gain.value = ink.mat.uniforms.gain.value * .13;       // 획이 겹겹이 쌓이면 노출을 낮춘다
  ink.end(), tipL.intensity = e, hitL.intensity = h;
  back.material.uniforms.tint.value.copy(hitL.color).multiplyScalar(Math.min(1.6, h * .11 + e * .05));
  scene.environmentIntensity = S.view === 'wand' ? .42 : .16;
  const dim = 1 - .45 * Math.min(1, (e + h) / 6);
  key.intensity = 150 * dim * (S.view === 'wand' ? .5 : 1), rimA.intensity = rimB.intensity = 170 * dim;
}

let last = 0;
function loop(ms) {
  requestAnimationFrame(loop);
  const now = ms / 1000, dt = Math.min(.05, now - last);
  last = now;
  frame(dt, now);
  if (!auto(dt, now)) orbit.update();
  post.render(dt);
}
function fit() {
  const w = host.clientWidth, h = host.clientHeight, d = Q.has('shot') ? 1 : Math.min(devicePixelRatio, w * h > 1.4e6 ? 1.25 : 1.75);
  cam.aspect = w / h;
  if (S.view === 'wand') cam.clearViewOffset(); else cam.setViewOffset(w, h, 0, h * .075, w, h);      // 아래쪽 글자 자리만큼 무대를 올린다
  cam.updateProjectionMatrix();
  gl.setPixelRatio(d), gl.setSize(w, h, false), post.setPixelRatio(d), post.setSize(w, h), bloom.setSize(w * d, h * d);
  ink.mat.uniforms.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / (h * d) * .9;
}

// ------------------------------------------------------------------ 목록과 조작
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
let toast;
function say(s) { $('say').textContent = s, clearTimeout(toast), toast = setTimeout(() => $('say').textContent = '', 3200); }
const ALSO = { 저주: '어둠 고문 살인', 화염: '불 불꽃', 빙설: '얼음 눈 서리 추위', 뇌전: '번개 전기 천둥', 대지: '땅 흙 나무 꽃 자연 식물', '물·바람': '물 바람 파도 안개', '빛·치유': '빛 회복 치료 신성', 방어: '방패 보호 결계 막기', 시공: '시간 공간 중력 우주', 정신: '마음 잠 최면 공포 매혹' };
function lists() {
  const by = Map.groupBy ? Map.groupBy(meta.spells, s => s.school) : meta.spells.reduce((m, s) => m.set(s.school, [...(m.get(s.school) ?? []), s]), new Map());
  for (const [name, L] of by) {
    const grid = el('div', 'grid');
    for (const sp of L) {
      const c = Object.assign(el('canvas'), { width: 88, height: 88 }), b = el('button', 'spell', c, el('span', '', el('b', '', sp.name), el('small', '', sp.sub)));
      icon(c.getContext('2d'), 88, sp);
      b.type = 'button', b.dataset.i = sp.id - 1, b.dataset.q = `${sp.name} ${sp.sub} ${name} ${ALSO[name]} ${sp.key}`.toLowerCase();
      b.onclick = () => { wake(), play(sp.id - 1), innerWidth < 900 && host.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); };
      grid.append(b);
    }
    $('spells').append(el('section', '', el('h2', '', name), grid));
  }
  meta.wands.forEach((w, i) => {
    const im = Object.assign(new Image(1200, 300), { loading: 'lazy', alt: '', src: `thumbs/${String(i + 1).padStart(2, '0')}.webp` });
    const b = el('button', 'wand', im, el('span', '', el('b', '', w.name), el('small', '', w.sub)), el('p', '', w.trait));
    b.type = 'button', b.dataset.i = i, b.dataset.q = `${w.name} ${w.sub} ${w.trait} ${w.key}`.toLowerCase();
    b.onclick = () => setWand(i, S.view === 'wand');
    $('wands').append(b);
  });
}
function mark() {
  for (const b of $('spells').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.i == S.spell);
  for (const b of $('wands').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.i == S.wand);
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === S.view);
  for (const b of document.querySelectorAll('[data-rate]')) b.setAttribute('aria-pressed', b.dataset.rate == S.rate);
  $('auto').setAttribute('aria-pressed', S.auto), $('mute').setAttribute('aria-pressed', !S.mute), $('mute').textContent = S.mute ? '소리 꺼짐' : '소리 켜짐';
}
function tab(t) {
  S.tab = t;
  for (const k of ['spell', 'wand']) $('tab-' + k).setAttribute('aria-selected', k === t), $(k + 's').hidden = k !== t;
  $('find').placeholder = t === 'spell' ? '주문 찾기 (예: 얼음, 저주)' : '지팡이 찾기 (예: 수정, 뼈)', $('find').value = '', filter();
}
function filter() {
  const q = $('find').value.trim().toLowerCase(), box = $(S.tab + 's');
  let n = 0;
  for (const b of box.querySelectorAll('button')) n += !(b.hidden = q && !b.dataset.q.includes(q));
  for (const s of box.querySelectorAll('section')) s.hidden = ![...s.querySelectorAll('button')].some(b => !b.hidden);
  $('none').hidden = n > 0;
}
function bind() {
  $('cast').onclick = () => { wake(), play(); };
  $('dice').onclick = () => { wake(); let i; do i = Math.floor(Math.random() * 70); while (i === S.spell); setWand(Math.floor(Math.random() * 35)), play(i); };
  $('auto').onclick = () => { S.auto = !S.auto, mark(); if (S.auto) wake(), play(); };
  $('mute').onclick = () => { S.mute = !S.mute, store.set('mute', S.mute ? '1' : '0'), S.mute ? stopSound?.() : wake(), mark(); };
  $('seek').oninput = e => { if (S.view === 'wand') setView('show'); stopSound?.(), S.mode = 'scrub', from = null, S.t = +e.target.value; };
  $('hold').onclick = () => setView('wand');
  $('back').onclick = () => setView('show');
  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
  document.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => { S.rate = +b.dataset.rate, stopSound?.(), mark(); });
  for (const k of ['spell', 'wand']) $('tab-' + k).onclick = () => tab(k);
  document.querySelector('[role=tablist]').onkeydown = e => { if (/Arrow(Left|Right)/.test(e.key)) tab(S.tab === 'spell' ? 'wand' : 'spell'), $('tab-' + S.tab).focus(); };
  $('find').oninput = filter;
  addEventListener('keydown', e => { if (e.target.matches('input,button') || e.metaKey || e.ctrlKey) return; if (e.code === 'Space') e.preventDefault(), wake(), play(); if (e.key === 'ArrowRight') wake(), play((S.spell + 1) % 70); if (e.key === 'ArrowLeft') wake(), play((S.spell + 69) % 70); });
}

async function start(saved = {}) {
  const [m, c, d] = await Promise.all([grab('data.json', 'json'), grab('clips.json'), glb('mannequins.json')]);
  meta = m, clips = new Clips(m, c);
  dolls = { a: doll(d, 'Caster'), b: doll(d, 'Target') };
  lists(), bind(), fit(), new ResizeObserver(fit).observe(host);
  const pick = (k, n) => { const v = +(saved[k] ?? Q.get(k) ?? store.get(k) ?? 0); return v >= 0 && v < n ? v : 0; };
  setSpell(pick('spell', 70)), tab(saved.tab ?? 'spell'), setView('show');
  await setWand(pick('wand', 35));
  $('wait').hidden = true, host.classList.add('ready');
  if (Q.has('shot')) window.shot = shot; else requestAnimationFrame(loop), calm || setTimeout(() => S.mode === 'idle' && play(), 900);
  window.claude?.hot?.snapshot?.(() => ({ spell: S.spell, wand: S.wand, tab: S.tab }));
  document.body.dataset.ready = '1';
}
// 검수용: 정해진 주문·프레임을 한 장 그린다
async function shot({ spell = 0, t = 30, view = 'all', wand }) {
  if (wand != null && wand !== S.wand) await setWand(wand);
  if (spell !== S.spell) setSpell(spell);
  S.mode = 'scrub', S.t = t, setView(view), frame(0, 1);
  if (view === 'show') for (let i = 0; i < 40; i++) auto(.05, 1);
  else if (SHOT[view]) { const p = wide(...SHOT[view]), a = SHOT[view][1].clone(); follow(p, a), cam.position.copy(p), cam.lookAt(a); }
  post.render(0);
}
Object.assign(window, { _app: { S, scene, cam, ink, get meta() { return meta; }, get cast() { return S.cast; }, sound, clock } });
const boot = d => start(d).catch(e => { console.error(e), $('wait').textContent = '무대를 불러오지 못했습니다. 페이지를 새로 고쳐 주세요.'; });
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
