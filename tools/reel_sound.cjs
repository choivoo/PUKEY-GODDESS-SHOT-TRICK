// 쇼릴 음향: web/sound.js 를 오프라인으로 렌더해 WAV 로 저장.   node tools/reel_sound.cjs out/reel.json out/reel.wav
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path');
const [meta, out] = process.argv.slice(2), M = JSON.parse(fs.readFileSync(meta)), W = path.join(__dirname, '../web'), FPS = 30;
// 명중 순간 세 프레임은 두 번씩 보여 준다 (tools/reel_video.py 와 같은 규칙)
const at = (c, t) => (t - c.t0 + Math.max(0, Math.min(3, t - c.H - 1))) / FPS;
let T = M.wall / FPS;
const cues = M.cuts.map(c => { const q = { sp: c, t0: T, at: { C: 0, F: at(c, c.F), H: at(c, c.H), end: at(c, c.t1) } }; T += at(c, c.t1); return q; });
(async () => {
  const sv = http.createServer((q, s) => fs.readFile(path.join(W, q.url), (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': q.url.endsWith('js') ? 'text/javascript' : 'text/html' }); s.end(e ? '<p>' : b); })).listen(0);
  const br = await chromium.launch(), pg = await br.newPage();
  await pg.goto(`http://127.0.0.1:${sv.address().port}/none.html`);
  const r = await pg.evaluate(async ({ cues, T, wall }) => {
    const { cast } = await import('/sound.js'), sr = 44100, ac = new OfflineAudioContext(2, Math.ceil((T + 1.2) * sr), sr);
    for (const q of cues) cast(ac, q.sp, q.at, q.t0);
    const tone = (f, a, d, v, type = 'sine') => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type, o.frequency.value = f; g.gain.setValueAtTime(0, a), g.gain.linearRampToValueAtTime(v, a + d * .3), g.gain.linearRampToValueAtTime(0, a + d), o.connect(g).connect(ac.destination), o.start(a), o.stop(a + d); };
    for (const [f, v] of [[41.2, .10], [61.8, .06], [82.6, .035]]) tone(f, 0, T + 1.1, v);                    // 깔리는 저음
    [659, 784, 988, 1319, 1568].forEach((f, i) => tone(f, .25 + i * .42, 1.7, .022));                         // 진열장의 반짝임
    const b = await ac.startRendering(), n = b.length, D = new Int16Array(n * 2), L = b.getChannelData(0), R = b.getChannelData(1);
    let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
    const k = .89 / pk, rms = [];
    for (let i = 0; i < n; i++) D[2 * i] = L[i] * k * 32767, D[2 * i + 1] = R[i] * k * 32767;
    for (const q of cues) { let s = 0, a = Math.floor(q.t0 * sr), e = Math.floor((q.t0 + q.at.end) * sr); for (let i = a; i < e; i++) s += (L[i] * k) ** 2; rms.push([q.sp.key, +(20 * Math.log10(Math.sqrt(s / (e - a)))).toFixed(1)]); }
    let s = ''; const u = new Uint8Array(D.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    return { b: btoa(s), pk, rms, sr };
  }, { cues, T, wall: M.wall });
  const d = Buffer.from(r.b, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0), h.writeUInt32LE(36 + d.length, 4), h.write('WAVEfmt ', 8), h.writeUInt32LE(16, 16), h.writeUInt16LE(1, 20), h.writeUInt16LE(2, 22), h.writeUInt32LE(r.sr, 24), h.writeUInt32LE(r.sr * 4, 28), h.writeUInt16LE(4, 32), h.writeUInt16LE(16, 34), h.write('data', 36), h.writeUInt32LE(d.length, 40);
  fs.writeFileSync(out, Buffer.concat([h, d])), console.log('길이', T.toFixed(2), '초  원래 피크', r.pk.toFixed(2), 'RMS dB', JSON.stringify(r.rms));
  await br.close(), sv.close();
})();
