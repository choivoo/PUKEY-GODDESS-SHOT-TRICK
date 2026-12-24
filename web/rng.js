// blender/fx.py 의 Rng / hash1 과 같은 난수열을 내는 JS 판
export const mod = (a, b) => a - Math.floor(a / b) * b;

export class Rng {
  constructor(s) { this.s = Math.trunc(s) >>> 0; }
  r() {
    this.s = (this.s + 0x6D2B79F5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  u(a, b) { return a + (b - a) * this.r(); }
  d() {
    const z = this.u(-1, 1), a = this.u(0, 2 * Math.PI), q = Math.sqrt(1 - z * z);
    return [q * Math.cos(a), q * Math.sin(a), z];
  }
  n() { return this.r() + this.r() + this.r() - 1.5; }
}

export function hash1(i, s) {
  let n = (Math.imul(Math.trunc(i), 374761393) + Math.imul(Math.trunc(s), 668265263)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}
