"""fx.py 의 획을 블렌더 메시로 바꾸고, 프레임마다 가시성 키로 교체한다 (.blend 가 스크립트 없이 재생됨)."""
import math
import colorsys
import numpy as np
import choreo as C
import fx
from geo import Geo, sweep, ball
from materials import emission
from mannequin import M4
from spells import rgb
import wand as W

lin = lambda c: tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)


class Ctx:
    """한 프레임의 상황: 지팡이 끝, 표적 뼈, 타이밍. fx 함수가 x 로 받는다."""

    def __init__(self, sp, t):
        g = C.GESTURES[sp['g']]
        self.sp, self.t = sp, t
        self.C, self.F, self.E = g['C'], g['F'], g['F'] + g['hold']
        self.trav, self.H = sp['trav'], g['F'] + sp['trav']
        self.f, self.a, self.j = t - self.F, t - self.H, t // 2
        self.seed, self.sig = sp['id'], sp['sig']
        w = C.world(sp, t)
        self.w = w
        self.tip, self.dir = w['tip'].tolist(), w['dir'].tolist()
        self.B, self.CC = w['chest'].tolist(), (w['cb']['chest'] @ np.array([0, .15, .1, 1]))[:3].tolist()
        self.B0 = C.world(sp, self.H)['chest'].tolist()
        self.T, self.K = [C.TARGET_X, 0., 0.], [C.CASTER_X, 0., 0.]
        d = fx.sub(self.B, self.tip)
        self.L = fx.leng(d)
        self.ax = fx.norm(d)
        self.u = fx.norm(fx.cross(self.ax, [0, 0, 1]))
        self.v = fx.cross(self.u, self.ax)
        self.sc = w['scale']

    def _p(self, m, x, y, z):
        return (m @ np.array([x, y, z, 1.0]))[:3].tolist()

    def tp(self, b, x, y, z):
        return self._p(self.w['tb'][b], x, y, z)

    def cp(self, b, x, y, z):
        return self._p(self.w['cb'][b], x, y, z)

    def tpl(self, lag, b, x, y, z):
        return self._p(C.world(self.sp, int(round(self.t - max(0, lag))))['tb'][b], x, y, z)

    def axis(self):
        p = self.w['tb']['pelvis'][:3, 3]
        return [float(p[0]), float(p[1]), 0.]

    def zl(self):
        """표적 발 높이 (떠 있을 때 이펙트가 따라 올라감)."""
        return float(max(0, min(self.w['tb']['foot.L'][2, 3], self.w['tb']['foot.R'][2, 3]) - .09))

    def _h(self, s, k):
        s = max(0., self.t - s)
        i = int(s)
        f = s - i
        q = [C.world(self.sp, max(0, i + j))[k] for j in (-1, 0, 1, 2)]
        return (.5 * (2 * q[1] + (q[2] - q[0]) * f + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * f * f + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * f ** 3)).tolist()

    def h(self, s):
        return self._h(s, 'tip')

    def hd(self, s):
        return self._h(s, 'dir')


# 재질 칸: 0 백열1 1 단색1 2 단색2 3 백열2 4 글로우1 5 글로우2 6.. 무지개 단색 7 / 글로우 7
CORE = {0: 0, 1: 1, 2: 2, 3: 3}
SHEATH = {0: 4, 1: 4, 2: 5, 3: 5, 4: 4, 5: 5}


class Strokes:
    def __init__(self, nu=6):
        self.G, self.nu, self.pts = Geo(), nu, 0

    def _add(self, P, r, c, g):
        P = np.asarray(P, float)
        d = np.linalg.norm(np.diff(P, axis=0), axis=1)
        k = np.concatenate([[True], d > 1e-5])
        P, r = P[k], r[k]
        if len(P) < 2 or r.max() < 1.5e-4:
            return
        r = np.maximum(r, 5e-5)
        c = int(c)
        if c >= 10:
            core, sh = 6 + (c - 10) % 7, 13 + (c - 10) % 7
        else:
            core, sh = CORE.get(c), SHEATH[c]
        if core is not None:
            self.G.grid(sweep(P, r * .7, self.nu), 1, core)
        if g > 1.01:
            self.G.grid(sweep(P, r * g, self.nu + 3), 1, sh)

    def path(self, P, r, c, g):
        n = len(P)
        self._add(P, np.array([r(i / (n - 1)) for i in range(n)], float) if callable(r) else np.full(n, float(r)), c, g)

    def line(self, n, f, r, c, g):
        self.path([f(i / (n - 1)) for i in range(n)], r, c, g)

    def ring(self, o, d, R, r, c, g, a0, a1, n):
        d = fx.norm(d)
        u = fx.side(d)
        v = fx.cross(d, u)
        self.line(n + 1, lambda s: fx.fr(o, u, v, R * math.cos(a0 + (a1 - a0) * s), R * math.sin(a0 + (a1 - a0) * s)), r, c, g)

    def ball(self, o, r, c, g):
        if r < 4e-4:
            return
        c = int(c)
        if c in CORE:
            self.G.grid(ball(o, r, 14, 9), 1, CORE[c])
        self.G.grid(ball(o, r * g, 18, 12), 1, SHEATH[c])

    def octa(self, o, R, a, r, c):
        u = [math.cos(a), math.sin(a) * .8, math.sin(a) * .6]
        v = fx.norm(fx.cross(u, [.3, math.sin(a * .7), 1]))
        w = fx.cross(u, v)
        q = [fx.mad(o, u, R), fx.mad(o, v, R), fx.mad(o, u, -R), fx.mad(o, v, -R)]
        for i in range(4):
            self.path([fx.mad(o, w, R * 1.2), q[i], fx.mad(o, w, -R * 1.2)], r, c, 2.4)
            self.path([q[i], q[(i + 1) % 4]], r, c, 2.4)


def draw(sp, t):
    """주문 sp 의 t 프레임 이펙트 → Strokes"""
    x, S = Ctx(sp, t), Strokes()
    fx.common(S, x)
    for f in sp['fx']:
        n, p = f[0], (f[1] if len(f) > 1 else {})
        if n[0] == 'c' and x.C <= t < x.F + 1 or n[0] == 'd' and t >= x.F or n[0] == 'i' and x.a >= 0:
            getattr(fx, n)(S, x, **p)
    return S


def spell_len(sp):
    g = C.GESTURES[sp['g']]
    return max(g['len'], g['F'] + sp['trav'] + C.REACTIONS[sp['r']]['len'])


def spell_mats(sp):
    a, b = lin(rgb(sp['c1'])), lin(rgb(sp['c2']))
    hot = lambda c: tuple(.62 * v / max(c) + .38 for v in c)
    sat = lambda c: tuple((v / max(c)) ** 1.25 for v in c)
    n = sp['key']
    m = [emission(f'{n}_hot1', hot(a), 8), emission(f'{n}_solid1', sat(a), 3.2), emission(f'{n}_solid2', sat(b), 2.8), emission(f'{n}_hot2', hot(b), 7),
         emission(f'{n}_glow1', sat(a), 4.2, True), emission(f'{n}_glow2', sat(b), 3.4, True)]
    hues = [lin(colorsys.hsv_to_rgb(k / 7, .92, 1)) for k in range(7)]
    return m + [emission(f'{n}_h{k}', h, 4) for k, h in enumerate(hues)] + [emission(f'{n}_hg{k}', h, 3.4, True) for k, h in enumerate(hues)]


def vis(ob, f0, f1):
    """[f0, f1) 프레임에만 보이도록."""
    for f, h in ((0, True), (f0, False), (f1, True)):
        ob.hide_render = ob.hide_viewport = h
        ob.keyframe_insert('hide_render', frame=f)
        ob.keyframe_insert('hide_viewport', frame=f)


def build(sp, f0, t0, t1, col):
    """전역 프레임 f0 에서 시작해 주문의 [t0, t1) 구간 VFX 메시를 굽는다."""
    mats = spell_mats(sp)
    for t in range(t0, t1):
        G = draw(sp, t).G
        if G.n:
            ob = G.build(f'VFX_{sp["key"]}_{t:03d}', mats, col, color_layer=False)
            ob.visible_diffuse = ob.visible_shadow = False
            vis(ob, f0 + t - t0, f0 + t - t0 + 1)
