// 손으로 찍은 도트. 글자 하나가 점 하나다. ('.' = 투명)
// 캐릭터는 왼쪽 절반(16칸)만 찍고 좌우로 뒤집어 32칸을 만든다.

export const INK = '#141026';

const FACE = [
  '.....sssssssssss', '.....sssssssssss', '.....sssssssssss', '.....sssssssssss',
  '.....osssooossss',
  '.....osssobwssss',
  '.....osssobbssss',
  '.....osppobbssss',
  '.....osssssssssm',
  '......osssssssss',
  '.......oSSSSSSSS',
  '........oooooSSS',
];
const BLINK = ['................', '.........sss....', '.........ooo....', '.........sss....'];

const BODY_REST = [
  '..........ooosSS',
  '........oottttcc',
  '.......otttttttc',
  '......osttttttwc',
  '......ossotttttT',
  '......ossottttTT',
  '......ossokkkkkk',
  '.......oookkkkkk',
];
const BODY_CHEER = [
  '..........ooosSS',
  '........oottttcc',
  '........ottttttc',
  '........ottttttc',
  '........otttttTc',
  '.........ottttTT',
  '.........okkkkkk',
  '........okkkkkkk',
];
const LEGS = [
  '........okkkkkkK',
  '........okkkKkkK',
  '........oooooooo',
  '.........ossSo..',
  '.........owwwo..',
  '.........ogggo..',
  '........oggggo..',
];
const ARM_UP = [
  '..l.............',
  '.lLl............',
  '.lLl............',
  '.lLl............',
  '.lLl............',
  '..w.............',
  '.oso............',
  '.osso...........',
  '.osso...........',
  '..osso..........',
  '..osso..........',
  '...osso.........',
  '...ottso........',
  '....otttto......',
  '.....ottttt.....',
  '......oottt.....',
];

const HAIR = {
  twin: [
    '..........oooooo',
    '........oohhhhhh',
    '.......ohhhhHHHH',
    '.oo..rohhhHHHhhh',
    'ohho.rrhhHHhhhhh',
    'ohhhorrhhhhhhhhh',
    'ohHhhorhhhhhhhhh',
    'ohHhhdohhhhdhhhh',
    'ohhhhdohdh.dhh.d',
    'ohhhhdohd.d..dh.',
    'ohhhdoohd.......',
    'ohhhdo.hd.......',
    'ohhhdo.od.......',
    '.ohhdo..........',
    '.ohhdo..........',
    '..ohdo..........',
    '..ohdo..........',
    '...ooo..........',
  ],
  spike: [
    '......o....oo.oo',
    '.....oho..ohhohh',
    '..oo.ohhoohhhhhh',
    '..ohoohhhhhhHHHh',
    '...ohhhhhhHHHhhh',
    '...ohhhhHHhhhhhh',
    '.ooohhhhhhhhhhhh',
    '..ohhhhhdhhhdhhh',
    '...ohhhd.dhd.dhd',
    '....ohd...d...d.',
    '....ohd.........',
    '.....od.........',
    '.....o..........',
  ],
  long: [
    '..........oooooo',
    '........oohhhhhh',
    '......oohhhhHHHH',
    '.....ohhhhHHHhhh',
    '....ohhhhHHhhhhh',
    '....ohhhhhhhhhhh',
    '...ohhhhhhhhhhhh',
    '...ohhhhhhhhhhhh',
    '...ohhhhdddddddd',
    '...ohhhd........',
    '...ohhhd........',
    '...ohhhd........',
    '...ohhhd........',
    '...ohhhd........',
    '...ohhhd........',
    '...ohhhhd.......',
    '...ohhhhhd......',
    '...ohhhhho......',
    '...ohhhho.......',
    '...ohhhdo.......',
    '...ohhdo........',
    '....ooo.........',
  ],
  phones: [
    '.......aaaaaaaaa',
    '.....aaAAAAAAAAA',
    '....aaoohhhhhhhh',
    '....aohhhhHHHHhh',
    '...aaohhhHHhhhhh',
    '...aohhhhhhhhhhh',
    '...aohhhhhhhhhhh',
    '...aohhhhhhhdhhh',
    '..aaahhhhdh.dhhd',
    '.aaAahhhd.d..dh.',
    '.aAAahhd........',
    '.aAAahhd........',
    '.aaAahhd........',
    '..aaahhd........',
    '....ohhd........',
    '....ohhdo.......',
    '.....ooo........',
  ],
  cat: [
    '....oo..........',
    '...ohho.........',
    '...ohrho.ooooooo',
    '...ohrrhohhhhhhh',
    '...ohrrhhhhhhhhh',
    '...ohhhhhhhHHHHH',
    '...ohhhhhHHhhhhh',
    '...ohhhhhhhhhhhh',
    '...ohhhhdddddddd',
    '...ohhhdaaaAaaaA',
    '...ohhda........',
    '...ohhda........',
    '...ohhd.........',
    '...ohhd.........',
    '...ohhd.........',
    '....ohhd........',
    '....ohhhdd......',
    '.....oohhhhhhhhh',
  ],
};

const SKIN = { o: INK, s: '#ffdcc0', S: '#e8ab8c', w: '#ffffff', p: '#ff9a94', m: '#a8414f' };

export const CAST = [
  { id: 'domi', name: '도미', hair: 'twin', pal: { h: '#ff6f91', H: '#ffb3c1', d: '#c93d6b', r: '#fff3d6', b: '#8a2f6b', t: '#fff3d6', T: '#e0bfa0', c: '#ff6f91', k: '#3b3a6e', K: '#26244f', g: '#ff6f91', l: '#ff6f91', L: '#ffe1e8' } },
  { id: 'leo', name: '레오', hair: 'spike', pal: { h: '#ff8a3d', H: '#ffc65c', d: '#c4521f', b: '#1d6b5c', t: '#2f7d6d', T: '#1f5a52', c: '#fff3d6', k: '#39304d', K: '#282038', g: '#fff3d6', l: '#ffb52e', L: '#fff0c2' } },
  { id: 'mir', name: '미르', hair: 'long', pal: { h: '#4fd8c0', H: '#b4f7e0', d: '#1f8f95', b: '#12666e', t: '#28456e', T: '#1b2f52', c: '#fff3d6', k: '#fff3d6', K: '#d9c7ae', g: '#28456e', l: '#5ff0c0', L: '#e2fff4' } },
  { id: 'sol', name: '솔', hair: 'phones', pal: { h: '#ffdf6b', H: '#fff6c2', d: '#d19a2c', a: '#e8483f', A: '#ff8f7d', b: '#4a62c9', t: '#e8483f', T: '#b02f35', c: '#ffdf6b', k: '#2d5fa8', K: '#1f4381', g: '#ffffff', l: '#ffdf6b', L: '#fffbe0' } },
  { id: 'bami', name: '밤이', hair: 'cat', pal: { h: '#4a4568', H: '#706a94', d: '#2c2844', r: '#ff9a94', a: '#c9c4dd', A: '#efecf9', b: '#c98a12', t: '#4a4568', T: '#332f4e', c: '#ffdf6b', k: '#2c2844', K: '#1f1c33', g: '#c9c4dd', l: '#b7a6ff', L: '#f0ebff' } },
];

const put = (px, w, rows, x0, y0) => {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] !== '.') px[(y + y0) * w + x + x0] = row[x];
  });
};

/** pose: rest | cheer | blink → 32x33 점 배열 */
export function castPixels(c, pose) {
  const W = 16, H = 33;
  const px = Array(W * H).fill('.');
  const cheer = pose === 'cheer';
  if (c.hair === 'long') put(px, W, HAIR.long, 0, 1);
  put(px, W, cheer ? BODY_CHEER : BODY_REST, 0, 18);
  put(px, W, LEGS, 0, 26);
  put(px, W, FACE, 0, 7);
  if (pose === 'blink') put(px, W, BLINK, 0, 11);
  put(px, W, HAIR[c.hair], 0, 1);
  if (cheer) put(px, W, ARM_UP, 0, 5);
  const out = [];
  for (let y = 0; y < H; y++) {
    const half = px.slice(y * W, (y + 1) * W);
    out.push([...half, ...half.slice().reverse()].join(''));
  }
  return { rows: out, pal: { ...SKIN, ...c.pal } };
}

export const NOTE_COLORS = {
  tap: { o: INK, W: '#e6fff6', c: '#5ff0c0', C: '#25a98c' },
  hold: { o: INK, W: '#fffbe0', c: '#ffd84f', C: '#d1922a' },
  flick: { o: INK, W: '#ffe7ee', c: '#ff6f91', C: '#c0345f' },
  chord: { o: INK, W: '#ffffff', c: '#8fc7ff', C: '#4a7fd1' },
};

// 노트는 왼쪽 끝 · 가운데(늘어남) · 오른쪽 끝. 멀리 있을 때 쓸 작은 도트를 따로 찍었다
export const NOTE = {
  s: { cap: ['WW', 'cc', 'CC'], mid: ['W', 'c', 'C'] },
  m: { cap: ['.oo', 'oWW', 'occ', 'oCC', '.oo'], mid: ['o', 'W', 'c', 'C', 'o'] },
  l: {
    cap: ['..ooo', '.oWWW', 'oWWcc', 'oWccc', 'occcC', 'ocCCC', '.oCCC', '..ooo'],
    mid: ['o', 'W', 'c', 'c', 'c', 'C', 'C', 'o'],
  },
};

export const ARROW = {
  s: { rows: ['..w..', '.www.', 'ww.ww'], pal: { w: '#ffd0dc' } },
  l: {
    rows: [
      '......oo......',
      '.....oWWo.....',
      '....oWWWWo....',
      '...oWWccWWo...',
      '..oWWcoocWWo..',
      '.oWWco..ocWWo.',
      '.oWco....ocWo.',
      '..oo......oo..',
    ],
    pal: NOTE_COLORS.flick,
  },
};

export const SPEAKER = {
  rows: [
    'oooooooooooooo',
    'okkkkkkkkkkkko',
    'okKKKKKKKKKKko',
    'okKKgggggKKKko',
    'okKgKKKKKgKKko',
    'okKgKwwKKgKKko',
    'okKgKKKKKgKKko',
    'okKKgggggKKKko',
    'okKKKKKKKKKKko',
    'okKKgggggggKko',
    'okKgKKKKKKKgko',
    'okKgKKwwKKKgko',
    'okKgKwKKKKKgko',
    'okKgKKKKKKKgko',
    'okKgKKKKKKKgko',
    'okKKgggggggKko',
    'okKKKKKKKKKKko',
    'okkkkkkkkkkkko',
    'oooooooooooooo',
  ],
  pal: { o: INK, k: '#4a4a78', K: '#2b2a4d', g: '#7d7fb0', w: '#fff3d6' },
};

export const FAN = {
  rows: [
    '..........l.',
    '.........lLl',
    '.........lLl',
    '..ooo....lLl',
    '.oooooo..lLl',
    'oooooooo.oo.',
    'oooooooo.oo.',
    'oooooooooo..',
    '.ooooooooo..',
    '..ooooooo...',
    'oooooooooo..',
    'oooooooooo..',
  ],
  pal: { o: '#1b1836', l: '#5ff0c0', L: '#ffffff' },
};

export const HEART = {
  rows: ['.oo.oo.', 'orrorro', 'orWrrro', 'orrrrro', '.orrro.', '..oro..', '...o...'],
  pal: { o: INK, r: '#ff5c7c', W: '#ffffff' },
};

export const SPARK = {
  rows: ['...w...', '...w...', '..wcw..', 'wwcccww', '..wcw..', '...w...', '...w...'],
  pal: { w: '#ffffff', c: '#ffd84f' },
};

// 5x7 숫자·알파벳. 한 줄이 5비트
const F = (s) => s.split(' ').map((v) => parseInt(v, 16));
export const GLYPHS = {
  A: F('0e 11 11 1f 11 11 11'), B: F('1e 11 11 1e 11 11 1e'), C: F('0e 11 10 10 10 11 0e'), D: F('1e 11 11 11 11 11 1e'),
  E: F('1f 10 10 1e 10 10 1f'), F: F('1f 10 10 1e 10 10 10'), G: F('0e 11 10 17 11 11 0f'), H: F('11 11 11 1f 11 11 11'),
  I: F('0e 04 04 04 04 04 0e'), J: F('07 02 02 02 02 12 0c'), K: F('11 12 14 18 14 12 11'), L: F('10 10 10 10 10 10 1f'),
  M: F('11 1b 15 15 11 11 11'), N: F('11 19 15 13 11 11 11'), O: F('0e 11 11 11 11 11 0e'), P: F('1e 11 11 1e 10 10 10'),
  Q: F('0e 11 11 11 15 12 0d'), R: F('1e 11 11 1e 14 12 11'), S: F('0f 10 10 0e 01 01 1e'), T: F('1f 04 04 04 04 04 04'),
  U: F('11 11 11 11 11 11 0e'), V: F('11 11 11 11 11 0a 04'), W: F('11 11 11 15 15 1b 11'), X: F('11 11 0a 04 0a 11 11'),
  Y: F('11 11 0a 04 04 04 04'), Z: F('1f 01 02 04 08 10 1f'),
  0: F('0e 11 13 15 19 11 0e'), 1: F('04 0c 04 04 04 04 0e'), 2: F('0e 11 01 06 08 10 1f'), 3: F('1f 02 04 02 01 11 0e'),
  4: F('02 06 0a 12 1f 02 02'), 5: F('1f 10 1e 01 01 11 0e'), 6: F('06 08 10 1e 11 11 0e'), 7: F('1f 01 02 04 08 08 08'),
  8: F('0e 11 11 0e 11 11 0e'), 9: F('0e 11 11 0f 01 02 0c'), '!': F('04 04 04 04 04 00 04'), ' ': F('00 00 00 00 00 00 00'),
};

/* ---- 브라우저에서 점을 캔버스로 ---- */
export function paint(rows, pal) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length));
  c.height = rows.length;
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = pal[row[x]];
      if (color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); }
    }
  });
  return c;
}

const textCache = new Map();
/** 도트 글자. outline 이 있으면 한 점 두께로 테두리를 두른다 */
export function dotText(str, { size = 1, color = '#fff', shade, outline } = {}) {
  const key = `${str}|${size}|${color}|${shade}|${outline}`;
  let c = textCache.get(key);
  if (c) return c;
  if (textCache.size > 600) textCache.clear();
  const pad = outline ? 1 : 0;
  c = document.createElement('canvas');
  c.width = Math.max(1, str.length * 6 * size - size + pad * 2);
  c.height = 7 * size + pad * 2;
  const g = c.getContext('2d');
  const each = (fn) => {
    [...str].forEach((ch, i) => {
      const glyph = GLYPHS[ch] || GLYPHS[' '];
      glyph.forEach((bits, y) => {
        for (let x = 0; x < 5; x++) if (bits & (16 >> x)) fn(pad + (i * 6 + x) * size, pad + y * size, y);
      });
    });
  };
  if (outline) { g.fillStyle = outline; each((x, y) => g.fillRect(x - 1, y - 1, size + 2, size + 2)); }
  each((x, y, row) => { g.fillStyle = shade && row > 3 ? shade : color; g.fillRect(x, y, size, size); });
  textCache.set(key, c);
  return c;
}
