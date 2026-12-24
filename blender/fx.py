"""VFX 부품 – 모든 이펙트를 '선(path)·고리(ring)·구(ball)' 획으로 그린다.

이 파일의 아래쪽(### SHARED)은 단순한 파이썬 부분집합으로 쓰여 있고, tools/py2js.py 가 web/fx.js 로 그대로 변환한다.
→ 블렌더 렌더와 웹 프리뷰가 같은 코드에서 나온다.   c_: 충전   d_: 발사   i_: 명중 이후
색 c: 0 백열+글로우1 · 1 색1 · 2 색2 · 3 백열+글로우2 · 4/5 부드러운 글로우만(색1/색2) · 10–16 무지개
"""
from math import sin, cos, pi, sqrt, exp, floor, atan2

M32 = 0xFFFFFFFF


def mod(a, b):
    return a - floor(a / b) * b


class Rng:
    """mulberry32 – JS 판과 비트 단위로 같은 난수."""

    def __init__(self, s):
        self.s = int(s) & M32

    def r(self):
        self.s = (self.s + 0x6D2B79F5) & M32
        t = self.s
        t = ((t ^ (t >> 15)) * (t | 1)) & M32
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & M32)) & M32
        return ((t ^ (t >> 14)) & M32) / 4294967296

    def u(self, a, b):
        return a + (b - a) * self.r()

    def d(self):
        z, a = self.u(-1, 1), self.u(0, 2 * pi)
        q = sqrt(1 - z * z)
        return [q * cos(a), q * sin(a), z]

    def n(self):
        return self.r() + self.r() + self.r() - 1.5


def hash1(i, s):
    n = (int(i) * 374761393 + int(s) * 668265263) & M32
    n = ((n ^ (n >> 13)) * 1274126177) & M32
    return ((n ^ (n >> 16)) & M32) / 2147483648 - 1


### SHARED
def clamp(x):
    return max(0, min(1, x))


def sm(x):
    x = max(0, min(1, x))
    return x * x * (3 - 2 * x)


def vn(x, s):
    i = floor(x)
    f = x - i
    return hash1(i, s) + (hash1(i + 1, s) - hash1(i, s)) * f * f * (3 - 2 * f)


def add(a, b):
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]


def sub(a, b):
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]


def mul(a, k):
    return [a[0] * k, a[1] * k, a[2] * k]


def mad(a, b, k):
    return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]


def lerp(a, b, k):
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]


def cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def leng(a):
    return sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2])


def norm(a):
    return mul(a, 1 / (leng(a) + 1e-9))


def fr(o, u, v, x, y):
    return [o[0] + u[0] * x + v[0] * y, o[1] + u[1] * x + v[1] * y, o[2] + u[2] * x + v[2] * y]


def pol(o, r, a, z):
    return [o[0] + r * cos(a), o[1] + r * sin(a), o[2] + z]


def env(a, D, i, o):
    return sm(a / i) * sm((D - a) / o)


def side(d):
    return norm(cross(d, [.123, .456, .881] if abs(d[2]) < .8 else [1, .1, .2]))


def jag(p, q, R, amp, it):
    P = [p, q]
    for k in range(it):
        Q = [P[0]]
        for i in range(len(P) - 1):
            a = P[i]
            b = P[i + 1]
            L = leng(sub(b, a))
            m = mad(lerp(a, b, .5), norm(cross(sub(b, a), R.d())), R.n() * amp * L * (1.6 if k else 1.1))
            Q.append(m)
            Q.append(b)
        P = Q
    return P


def bolt(S, p, q, R, r, amp, it, c, br):
    P = jag(p, q, R, amp, it)
    S.path(P, r, c, 4.6)
    d = norm(sub(q, p))
    for k in range(br):
        i = floor(R.u(.1, .85) * len(P))
        e = mad(P[i], norm(mad(d, R.d(), 1.1)), R.u(.10, .38))
        S.path(jag(P[i], e, R, .22, 3), lambda s: r * .55 * (1 - s), c, 4)


SKIN = [['chest', .12, .12], ['chest', .24, .12], ['chest', .05, .11], ['abdomen', .06, .10], ['pelvis', 0, .13], ['head', .12, .10], ['upperarm.L', .14, .055], ['upperarm.R', .14, .055], ['forearm.L', .12, .045], ['forearm.R', .12, .045], ['hand.L', .06, .04], ['hand.R', .06, .04], ['thigh.L', .15, .085], ['thigh.R', .15, .085], ['shin.L', .15, .06], ['shin.R', .15, .06], ['foot.L', .05, .05], ['foot.R', .05, .05]]
LINK = [[1, 0], [0, 2], [2, 3], [3, 4], [1, 5], [1, 6], [1, 7], [6, 8], [7, 9], [8, 10], [9, 11], [4, 12], [4, 13], [12, 14], [13, 15], [14, 16], [15, 17], [0, 6], [0, 7]]
SKEL = [['hand.L', 'forearm.L'], ['forearm.L', 'upperarm.L'], ['upperarm.L', 'neck'], ['hand.R', 'forearm.R'], ['forearm.R', 'upperarm.R'], ['upperarm.R', 'neck'], ['neck', 'chest'], ['chest', 'pelvis'], ['pelvis', 'thigh.L'], ['pelvis', 'thigh.R'], ['thigh.L', 'shin.L'], ['thigh.R', 'shin.R'], ['shin.L', 'foot.L'], ['shin.R', 'foot.R'], ['neck', 'head']]


def skin(x, R, k):
    b = SKIN[k]
    a = R.u(0, 2 * pi)
    return x.tp(b[0], b[2] * cos(a), b[1] + R.u(-.05, .05), b[2] * sin(a))


def skel(S, x, lag, off, r, c):
    for i in range(len(SKEL)):
        a = add(x.tpl(lag, SKEL[i][0], 0, 0, 0), off)
        b = add(x.tpl(lag, SKEL[i][1], 0, 0, 0), off)
        S.line(5, lambda s: lerp(a, b, s), r, c, 4)
    h = add(x.tpl(lag, 'head', 0, .12, 0), off)
    S.ring(h, [.2, 1, 0], .10, r, c, 4, 0, 2 * pi, 20)
    S.ring(h, [1, .1, 0], .10, r, c, 4, 0, 2 * pi, 20)


def sigil(S, o, d, R, spin, g, c, r):
    """별 다각형 + 장식 마법진."""
    if R < .01:
        return
    n = g[0]
    k = g[1]
    u = side(d)
    v = cross(d, u)
    P = lambda a, q: fr(o, u, v, R * q * cos(a + spin), R * q * sin(a + spin))
    S.ring(o, d, R, r, c, 3, 0, 2 * pi, 64)
    S.ring(o, d, R * .92, r * .5, c, 3, 0, 2 * pi, 56)
    S.ring(o, d, R * .42, r * .7, c, 3, 0, 2 * pi, 36)
    for i in range(n):
        a = 2 * pi * i / n
        b = 2 * pi * (i + k) / n
        S.line(4, lambda s: lerp(P(a, .92), P(b, .92), s), r * .6, c, 3)
        if g[2] == 0:
            S.path([P(a - .07, 1), P(a + .02, 1.10), P(a + .10, 1.22)], r * .8, c, 3)
            S.path([P(a + .07, 1), P(a + .06, 1.09), P(a + .10, 1.22)], r * .8, c, 3)
        if g[2] == 1:
            S.line(14, lambda s: P(a + 1.6 * s, .42 + .50 * s), r * .7, c, 3)
        if g[2] == 2:
            S.ring(P(a, 1.10), d, R * .07, r * .6, c, 3, 0, 2 * pi, 12)
        if g[2] == 3:
            S.path([P(a, 1.02), P(a - .05, 1.10), P(a, 1.22), P(a + .05, 1.10), P(a, 1.02)], r * .7, c, 3)
            S.path([P(a + .13, .97), P(a + .13, 1.05)], r * .6, c, 3)


def common(S, x):
    """지팡이 끝 구체 · 궤적 리본 · 시전 마법진."""
    k = sm((x.t - x.C) / (x.F - x.C)) * sm((x.E + 4 - x.t) / 8)
    if k > .03:
        S.ball(x.tip, .006 + .013 * k * (1 + .25 * sin(x.t * 1.7)), 0, 3.0)
    if x.t >= x.C - 2 and x.t < x.E + 22:
        q = min(1, leng(sub(x.h(0), x.h(3))) / .5) * sm((x.t - x.C + 3) / 5)
        if q > .05:
            S.line(28, lambda s: x.h(s * 9), lambda s: .013 * q * (1 - s) ** 1.3, 1, 3.4)
            S.line(20, lambda s: x.h(s * 5), lambda s: .005 * q * (1 - s), 0, 2)
            S.line(24, lambda s: mad(x.h(s * 8), x.hd(s * 8), -.10), lambda s: .006 * q * (1 - s) ** 1.2, 2, 3)
    a = x.t - x.C - 6
    b = x.E + 3 - x.t
    if a > 0 and b > 0:
        g = (1 - (1 - min(1, a / 12)) ** 3) * sm(b / 6)
        sigil(S, mad(x.tip, x.dir, .10), x.dir, .25 * g, x.t * .05 + (1 - g) * 1.5, x.sig, 1, .0030)


# ======================================================================= 충전
def c_inflow(S, x, n=50, R=.42, w=3.6, r=.0048, c=1):
    for i in range(n):
        Q = Rng(x.seed * 131 + i * 7)
        b = x.C - 4 + Q.r() * (x.F - x.C - 3)
        p = (x.t - b) / Q.u(9, 16)
        d = Q.d()
        e = norm(cross(d, Q.d()))
        m = R * Q.u(.5, 1)
        if p > 0 and p < 1.1:
            S.line(8, lambda s: fr(x.tip, d, e, (1 - clamp(p - .24 * (1 - s))) ** 1.5 * m * cos(w * clamp(p - .24 * (1 - s))), (1 - clamp(p - .24 * (1 - s))) ** 1.5 * m * sin(w * clamp(p - .24 * (1 - s)))), lambda s: r * s * sin(min(1, p) * pi) ** .5 + .0002, c, 3)


def c_gyro(S, x, n=3, R=.06, c=1):
    k = sm((x.t - x.C) / (x.F - x.C))
    for i in range(n):
        a = x.t * .21 * (1 + .3 * i) + i * 2
        S.ring(x.tip, norm([sin(a), cos(a * .8 + i), sin(a * .6 + 2 * i)]), R * (1 + .55 * i) * (1.8 - .8 * k), .0022 * (.3 + k), c if i % 2 == 0 else 2, 3.4, x.t * .5, x.t * .5 + 2 * pi * (.35 + .6 * k), 34)


def c_arcs(S, x, n=5, R=.16):
    k = sm((x.t - x.C) / (x.F - x.C))
    Q = Rng(x.seed * 77 + x.j)
    for i in range(floor(1 + n * k)):
        S.path(jag(x.tip, mad(x.tip, Q.d(), R * Q.u(.4, 1.1) * (.4 + .7 * k)), Q, .24, 3), .0021, 0, 4)


def c_petal(S, x, n=14, R=.2, c=1):
    k = sm((x.t - x.C) / (x.F - x.C))
    for i in range(n):
        Q = Rng(x.seed * 31 + i)
        a = Q.u(0, 6.28) + x.t * Q.u(.18, .34)
        q = R * (1.5 - k) * Q.u(.5, 1.2)
        z = Q.u(-.16, .16) * (1.4 - k)
        S.line(7, lambda s: pol(x.tip, q * (1 - .12 * s), a - s * .55, z + .03 * sin(a * 2 + s)), lambda s: .0072 * k * sin(s * pi) + .0002, c if i % 3 else 2, 2.6)


def c_helix(S, x):
    k = sm((x.t - x.C) / (x.F - x.C))
    u = side(x.dir)
    v = cross(x.dir, u)
    for j in range(2):
        S.line(40, lambda s: fr(mad(x.tip, x.dir, -.40 * (1 - s * k) + .05 * s), u, v, .040 * (1 - .6 * s) * cos(s * 15 - x.t * .6 + j * pi), .040 * (1 - .6 * s) * sin(s * 15 - x.t * .6 + j * pi)), lambda s: .0036 * k * (.2 + s), 1 + j, 3)


def c_orbit(S, x, n=6, R=.26):
    k = sm((x.t - x.C) / (x.F - x.C))
    for i in range(n):
        a = i * 2 * pi / n + x.t * .16
        g = sm((k * (n + 1) - i) / 1.5)
        p = pol(x.tip, R * (1.3 - .5 * k), a, .06 * sin(a * 3 + x.t * .1))
        if g > .02:
            S.octa(p, .022 * g, x.t * .2 + i, .0022, 1 if i % 2 else 2)
            S.line(8, lambda s: pol(x.tip, R * (1.3 - .5 * k), a - s * .5, .06 * sin(a * 3 + x.t * .1)), lambda s: .003 * g * (1 - s), 1, 2.5)


# ======================================================================= 발사
def reach(x):
    return min(1, (x.f + 1) / max(1, x.trav))


def d_bolt(S, x, n=3, D=0, r=.0085):
    D = D if D else x.E - x.F
    if x.f > D:
        return
    g = min(1, (D - x.f + 1) / 4)
    k = reach(x)
    B = lerp(x.tip, x.B, k)
    Q = Rng(x.seed * 911 + x.j)
    for i in range(n):
        a = x.t * .55 + i * 2.094
        m = fr(lerp(x.tip, B, Q.u(.38, .62)), x.u, x.v, .11 * k * cos(a), .11 * k * sin(a))
        e = mad(B, Q.d(), .05)
        q = r * g * Q.u(.8, 1.2) * (1 if i == 0 else .62)
        bolt(S, x.tip, m, Q, q, .15, 4, 0, 1)
        bolt(S, m, e, Q, q, .15, 4, 0, 2 if i == 0 else 1)


def d_beam(S, x, r=.02, D=34, R=.055, rib=3):
    if x.f > x.trav + D:
        return
    k = reach(x)
    B = lerp(x.tip, x.B, k)
    g = 1 - sm((x.f - x.trav - D * .3) / (D * .7))
    W = lambda s: fr(lerp(x.tip, B, s), x.u, x.v, .018 * vn(s * 7 - x.t * .9, 3) * sin(s * pi), .018 * vn(s * 7 - x.t * .9, 4) * sin(s * pi))
    S.line(44, W, lambda s: r * g * (.8 + .25 * vn(s * 9 - x.t * 1.3, 5)) * (1 if k >= 1 else .35 + .65 * s) + .0004, 0, 4)
    for j in range(rib):
        S.line(60, lambda s: fr(W(s), x.u, x.v, R * (1 + .4 * sin(s * 9 - x.t)) * min(1, s * 6) * (2.2 - 1.2 * g) * cos(s * 15 - x.t * 1.25 + j * 2 * pi / rib), R * (1 + .4 * sin(s * 9 - x.t)) * min(1, s * 6) * (2.2 - 1.2 * g) * sin(s * 15 - x.t * 1.25 + j * 2 * pi / rib)), .0048 * g + .0002, 1 if j % 2 == 0 else 2, 3)


def d_comet(S, x, r=.05, tail=.9):
    k = (x.f + 1) / max(1, x.trav)
    if k > 1.02:
        return
    p = lambda q: mad(lerp(x.tip, x.B, clamp(q)), [0, 0, 1], .16 * sin(clamp(q) * pi))
    S.ball(p(k), r, 0, 2.6)
    S.line(30, lambda s: p(k - s * tail), lambda s: r * .75 * (1 - s) ** 1.4 + .0003, 0, 3.2)
    for j in range(3):
        S.line(34, lambda s: fr(p(k - s * tail), x.u, x.v, r * 1.5 * (.3 + s) * cos(s * 16 - x.t * 1.4 + j * 2.1), r * 1.5 * (.3 + s) * sin(s * 16 - x.t * 1.4 + j * 2.1)), lambda s: .006 * (1 - s), 2, 3)


def d_volley(S, x, n=9, L=.25, spread=.6, gap=2, rock=0):
    for i in range(n):
        Q = Rng(x.seed * 53 + i)
        k = (x.f - i * gap + 1) / max(3, x.trav)
        if k > 0 and k <= 1.04:
            c = add(lerp(x.tip, x.B, .42), mul(mad(mul(x.u, Q.u(-1, 1)), x.v, Q.u(-1, 1)), spread))
            p = lambda q: lerp(lerp(x.tip, c, clamp(q)), lerp(c, mad(x.B, Q0(i), .10), clamp(q)), clamp(q))
            d = norm(sub(p(k + .02), p(k - .05)))
            if rock:
                S.octa(p(k), L * .6, x.t * .3 + i, .0045, 1)
            else:
                S.path([mad(p(k), d, -L * .6), mad(p(k), d, -L * .1), mad(p(k), d, L * .4)], lambda s: .016 * sin(min(1, s * 1.05) * pi) ** .7 + .0002, 3 if i % 2 else 0, 3)
            S.line(10, lambda s: p(k - s * .45), lambda s: .0045 * (1 - s), 1, 3)


def Q0(i):
    return Rng(i * 17 + 5).d()


def d_helix(S, x, n=2, R=.12, turns=4, D=34):
    if x.f > x.trav + D:
        return
    k = reach(x)
    g = 1 - sm((x.f - x.trav - D * .4) / (D * .6))
    B = lerp(x.tip, x.B, k)
    for j in range(n):
        P = lambda s: fr(lerp(x.tip, B, s), x.u, x.v, R * sin(min(1, s * k + .02) * pi) ** .6 * cos(s * k * turns * 6.283 - x.t * .5 + j * 2 * pi / n), R * sin(min(1, s * k + .02) * pi) ** .6 * sin(s * k * turns * 6.283 - x.t * .5 + j * 2 * pi / n))
        S.line(70, P, .0068 * g + .0002, 1 + j % 2, 3.6)
        for i in range(5):
            S.ball(P(mod(i / 5 + x.t * .04, 1)), .012 * g, 0 if j % 2 == 0 else 3, 2.6)


def serpent_head(S, p, d, r, c, t):
    u = norm(cross(d, [0, 0, 1]))
    w = cross(u, d)
    o = .5 + .4 * sin(t * .5)
    S.ball(p, r * 1.25, c, 1.8)
    for j in range(2):
        q = 1 - 2 * j
        S.path([p, add(mad(p, d, r * 1.8), mul(w, q * r * .9 * o)), add(mad(p, d, r * 3.4), mul(w, q * r * .5 * o))], lambda s: r * .55 * (1 - s) + .001, 0, 2.5)
        S.path([mad(p, u, q * r * .8), add(mad(mad(p, u, q * r * 1.5), d, -r * 2.2), mul(w, r * 1.6))], lambda s: r * .4 * (1 - s), 2, 2.5)
        S.ball(add(mad(p, d, r * .5), add(mul(u, q * r * .8), mul(w, r * .7))), r * .24, 3, 2)


def d_serpent(S, x, r=.04, amp=.2):
    k = (x.f + 1) / x.trav
    if k > 1.9:
        return
    p = lambda q: fr(lerp(x.tip, x.B, clamp(q)), x.u, x.v, amp * sin(clamp(q) * pi) * sin(q * 13 - x.t * .5), amp * sin(clamp(q) * pi) * cos(q * 9 - x.t * .4))
    S.line(60, lambda s: p(min(1, k) - s * .95 + max(0, k - 1)), lambda s: r * (1 - s) ** .6 * (.8 + .2 * sin(s * 60)) + .0003, 0, 2.4)
    S.line(60, lambda s: mad(p(min(1, k) - s * .95 + max(0, k - 1)), [0, 0, 1], r * 1.2), lambda s: r * .4 * (1 - s) * abs(sin(s * 60)), 2, 3)
    if k < 1.05:
        serpent_head(S, p(k), norm(sub(p(k + .01), p(k - .03))), r, 1, x.t)


def d_ground(S, x, n=22, h=.5, kind=0):
    o = mad(x.K, [1, 0, 0], .75)
    for i in range(n):
        Q = Rng(x.seed * 71 + i)
        s0 = (i + .5) / n
        a = x.f - s0 * x.trav
        if a < 0 or a > 44:
            continue
        g = (1 - (1 - min(1, a / 4)) ** 3) * sm((44 - a) / 12)
        p = add(lerp(o, x.T, s0), [0, Q.u(-.22, .22) * (1 if kind == 0 else 1.3), 0])
        H = h * Q.u(.5, 1.15) * (.55 + .6 * s0) * g
        if kind == 0:
            for j in range(3):
                l = [Q.u(-.05, .32), Q.u(-.30, .30), 1]
                S.path([mad(p, [Q.u(-.1, .1), Q.u(-.1, .1), 0], 1), mad(p, l, H * .55 * (1 - .22 * j)), mad(p, l, H * (1 - .22 * j))], lambda s: .034 * (1 - s) ** .8 * g * (1 - .2 * j) + .0003, 1 if j % 2 else 0, 2)
        else:
            w = Q.u(.10, .26)
            y = Q.u(-.16, .16)
            S.line(14, lambda s: add(p, [(s - .5) * w * 2, y * sin(s * 5), H * sin(s * pi) + .02 * vn(s * 6 + i, 2)]), lambda s: (.019 * sin(s * pi) ** .6 + .003) * g, 1 if i % 3 else 2, 2.4)


def star(S, p, r, a, w, c):
    for j in range(4):
        d = [cos(a + j * pi / 4), .3 * sin(j), sin(a + j * pi / 4)]
        l = r * (1 if j % 2 == 0 else .5)
        S.path([mad(p, d, -l), p, mad(p, d, l)], lambda s: w * sin(s * pi) + .0002, c, 3)


def d_sky(S, x, n=7, kind=0, D=40):
    for i in range(n):
        Q = Rng(x.seed * 97 + i)
        h = x.trav + (0 if i == 0 else Q.u(-3, D))
        g = pol(x.T, 0 if i == 0 else Q.u(.25, 1.35), Q.u(0, 6.28), .01)
        a = x.f - h
        if kind == 0 and a >= -1 and a < 6:
            R = Rng(x.seed * 5 + i * 31 + x.j)
            top = add(g, [Q.u(-.5, .5), Q.u(-.4, .4), 4.6])
            bolt(S, top, g if i else x.B, R, (.017 if i == 0 else .009) * (1 - max(0, a) / 7), .12, 6, 0, 5)
            if i == 0:
                bolt(S, x.B, g, R, .012 * (1 - max(0, a) / 7), .14, 4, 0, 2)
            S.ring(g, [0, 0, 1], .10 + .09 * max(0, a), .006, 1, 4, 0, 6.283, 30)
        if kind == 1 and a > -12 and a < 9:
            v = norm([.45, .12, -1])
            if a <= 0:
                p = mad(g, v, a * .34)
                S.ball(p, .055 * (1.7 if i == 0 else 1), 0, 2.4)
                S.line(16, lambda s: add(mad(p, v, -1.0 * s), [.05 * vn(s * 8 - x.t, i), .05 * vn(s * 8 - x.t, i + 9), 0]), lambda s: .050 * (1 - s) ** 1.2 * (1.7 if i == 0 else 1), 1, 2.6)
                S.octa(p, .075 * (1.6 if i == 0 else 1), x.t * .4 + i, .004, 3)
            else:
                S.ring(g, [0, 0, 1], .55 * (a / 9) ** .5, .014 * (1 - a / 9), 1, 3.4, 0, 6.283, 34)
                for j in range(7):
                    d = norm([cos(j * .9 + i), sin(j * .9 + i), Q.u(.5, 1.4)])
                    S.path([mad(g, d, .09 * a * .6), mad(g, d, .09 * a)], .010 * (1 - a / 9), 2, 3)
        if kind == 2 and a > -9 and a < 14:
            v = norm([.18, .05, -1])
            if a <= 0:
                S.line(8, lambda s: mad(g, v, a * .42 - s * .55), lambda s: .010 * (1 - s) + .0002, 3 if i % 2 else 0, 3.6)
            else:
                star(S, add(g, [0, 0, .08]), .16 * (1 - a / 14), x.t * .1, .010 * (1 - a / 14), 0)
                S.ring(g, [0, 0, 1], .22 * (a / 14) ** .5, .004 * (1 - a / 14), 2, 3, 0, 6.283, 22)


def d_threads(S, x, D=80):
    if x.f > x.trav + D:
        return
    k = reach(x) * sm((x.trav + D - x.f) / 8)
    N = [['hand.L', .10], ['hand.R', .10], ['shin.L', 0], ['shin.R', 0], ['head', .2], ['forearm.L', 0], ['forearm.R', 0], ['foot.L', .1], ['foot.R', .1]]
    for i in range(len(N)):
        p = x.tp(N[i][0], 0, N[i][1], 0)
        q = add(x.T, [.30 * cos(i * 2.4), .34 * sin(i * 2.4), 3.4 + .06 * sin(x.t * .3 + i)])
        S.line(18, lambda s: add(lerp(q, p, s * k), [.02 * sin(s * 9 + x.t * .4 + i), .03 * sin(s * pi) * sin(x.t * .25 + i), 0]), .0026, 1 if i % 2 else 2, 3.4)
        S.ball(p, .016 * k, 0, 2.6)


def d_whip(S, x, r=.02):
    for j in range(4):
        a = x.f - j * 11
        if a < 0 or a > 12:
            continue
        g = sm((13 - a) / 6)
        w = (1 - min(1, a / 4)) * (1 if j % 2 == 0 else -1)
        P = lambda s: add(fr(lerp(x.tip, mad(x.B, x.ax, .12), s * min(1, (a + 2) / 4)), x.u, x.v, .55 * w * sin(s * pi) + .05 * sin(s * 14 - a), .65 * w * sin(s * pi * 1.4) + .05 * cos(s * 12 - a)), [0, 0, -.10 * sin(s * pi) * (1 - abs(w))])
        S.line(54, P, lambda s: r * g * (1 - .75 * s) * (.8 + .2 * sin(s * 40 + x.t)), 0, 3)
        for i in range(12):
            q = P((i + .5) / 12)
            S.path([q, add(q, [.02 * vn(i + x.t, 3), .02 * vn(i + x.t, 4), .05 + .07 * hash1(i + x.t, 5) ** 2]), add(q, [.05 * vn(i + x.t, 3), .03, .14 * g])], lambda s: .012 * g * (1 - s), 2 if i % 2 else 1, 2.6)
        if a >= 3 and a < 8:
            star(S, x.B, .32 * (1 - (a - 3) / 6), j + a * .1, .016, 0)


def d_stream(S, x, n=90, cone=.4, w=1, rise=0):
    H = x.E - x.F
    for i in range(n):
        Q = Rng(x.seed * 41 + i)
        b = Q.r() * (H - 2)
        p = (x.f - b) / (x.trav * Q.u(1.0, 1.7) + 3)
        if p <= 0 or p >= 1:
            continue
        a = Q.u(0, 6.283)
        q = cone * sqrt(Q.r()) * x.L * .42
        P = lambda s: add(fr(lerp(x.tip, mad(x.B, x.ax, .35), s), x.u, x.v, q * s ** .8 * cos(a + s * 2.4) + .07 * vn(s * 5 + i, 3), q * s ** .8 * sin(a + s * 2.4) + .07 * vn(s * 5 + i, 4)), [0, 0, rise * s * s])
        S.line(6, lambda s: P(max(0, p - .13 * s)), lambda s: .0125 * w * (.35 + p) * sin((1 - s) * pi * .9 + .1) * sm((1 - p) * 4) + .0002, 1 if i % 3 else (2 if i % 2 else 0), 2.8)


def d_spear(S, x, L=.85, r=.03, jag=0):
    k = (x.f + 1) / x.trav
    a = x.f - x.trav
    if a > 26:
        return
    g = sm((27 - a) / 14)
    p = lerp(x.tip, x.B, min(1, k)) if k < 1 else mad(x.B, x.ax, .15)
    q = mad(p, x.ax, -L)
    S.line(16, lambda s: fr(lerp(q, p, s), x.u, x.v, jag * .035 * hash1(floor(s * 14) + x.j, 2) * sin(s * pi), jag * .035 * hash1(floor(s * 14) + x.j, 3) * sin(s * pi)), lambda s: r * g * (.25 + .75 * s) * (1 - max(0, s - .85) * 6), 0, 3.2)
    for j in range(4):
        d = fr([0, 0, 0], x.u, x.v, cos(j * pi / 2), sin(j * pi / 2))
        S.path([p, add(mad(p, x.ax, -.16), mul(d, .07)), mad(p, x.ax, -.10)], r * .32 * g, 1, 3)
    S.ring(mad(p, x.ax, -.22), x.ax, .10 * g, .005 * g, 2, 3.4, 0, 6.283, 26)
    S.ring(mad(p, x.ax, -.42), x.ax, .07 * g, .004 * g, 2, 3.4, 0, 6.283, 22)


def feather(S, p, d, w, L, r, c):
    S.line(9, lambda s: add(mad(p, d, L * s), mul(w, L * .22 * s * s)), lambda s: r * sin((s * .92 + .06) * pi) ** .7, c, 2.6)


def wing(S, o, f, u, up, R, fl, g):
    """f 앞, u 옆, up 위 – 깃 11장짜리 날개 한쪽."""
    for i in range(11):
        q = i / 10
        a = 1.25 - 1.75 * q + fl * (1 - .5 * q)
        b = mad(mad(o, u, R * .42 * (1 - q) * g), up, R * .30 * (1 - q) * sin(1 + fl))
        d = norm(add(mul(u, cos(a)), mad(mul(up, sin(a)), f, -.18)))
        feather(S, b, d, mul(up, -1), R * (.75 - .38 * q) * g, .013 * R * g, 0 if i < 3 else (1 if i % 2 else 2))
    S.line(12, lambda s: mad(mad(o, u, R * .45 * s * g), up, R * .34 * sin(s * 1.9 + fl) * s * g), .014 * R * g, 0, 2.6)


def d_bird(S, x, R=.75):
    k = (x.f + 1) / x.trav
    if k > 1.05:
        return
    p = mad(lerp(x.tip, x.B, clamp(k)), [0, 0, 1], .35 * sin(clamp(k) * pi))
    d = x.ax
    u = norm(cross([0, 0, 1], d))
    up = cross(d, u)
    q = R * (.35 + .65 * min(1, k * 1.6))
    fl = .55 * sin(x.f * .95)
    wing(S, p, d, u, up, q, fl, 1)
    wing(S, p, d, mul(u, -1), up, q, fl, 1)
    S.path([mad(p, d, -q * .25), p, mad(mad(p, d, q * .32), up, q * .10), mad(p, d, q * .55)], lambda s: .045 * q * sin(s * pi) ** .5 + .001, 0, 2.6)
    for j in range(5):
        S.line(14, lambda s: add(mad(p, d, -q * (.25 + 1.0 * s)), add(mul(u, (j - 2) * .16 * q * s), mul(up, .10 * q * sin(s * 6 - x.t * .6 + j)))), lambda s: .018 * q * (1 - s), 1 if j % 2 else 2, 2.8)


def d_wave(S, x, n=5, R=.7):
    for i in range(n):
        k = (x.f - i * 4 + 1) / (x.trav + 3)
        if k > 0 and k < 1.25:
            S.ring(lerp(x.tip, x.B, k), x.ax, R * (.10 + .9 * k ** .8), .011 * sm((1.25 - k) * 3), 1 if i % 2 == 0 else 2, 3.6, 0, 6.283, 54)
            S.ring(lerp(x.tip, x.B, k - .05), x.ax, R * (.08 + .9 * k ** .8) * .86, .004 * sm((1.25 - k) * 3), 0, 3, 0, 6.283, 44)


def link(S, p, d, u, i, r, c, z):
    S.line(17, lambda s: fr(p, d, u, z * 1.5 * cos(s * 6.283), z * .8 * sin(s * 6.283)), r, c, 2.4)


def d_chain(S, x, n=26, D=60):
    if x.f > x.trav + D:
        return
    k = reach(x)
    g = sm((x.trav + D - x.f) / 8)
    P = lambda s: add(lerp(x.tip, x.B, s), [0, 0, -.12 * sin(s * pi) * k + .03 * sin(s * 20 + x.t) * (1 - s)])
    for i in range(n):
        s = (i + .5) / n
        if s <= k:
            d = norm(sub(P(s + .01), P(s - .01)))
            u = norm(cross(d, [0, 0, 1]))
            link(S, P(s), d, u if i % 2 else cross(d, u), i, .0062 * g, 1 if i % 2 else 0, .030)


def d_bounce(S, x, n=5):
    if x.t > x.E:
        return
    Q = Rng(x.seed * 3 + floor(x.f / 7))
    R = Rng(x.seed * 9 + x.j)
    p = x.tip
    for i in range(n):
        q = lerp(x.tip, x.B, (i + 1) / n)
        q = add(q, [Q.u(-.15, .15), Q.u(-1.1, 1.1), (Q.u(.3, 1.3) if i % 2 else -q[2] + .02)]) if i < n - 1 else x.B
        if (i + 1) / n <= reach(x) + .01:
            bolt(S, p, q, R, .0085, .14, 5, 0, 2)
            S.ball(q, .022, 0, 3)
        p = q


def d_ball(S, x, r=.17):
    k = (x.f + 1) / x.trav
    if k > 1.02:
        return
    p = mad(lerp(x.tip, x.B, sm(k) * .4 + k * .6), [0, 0, 1], .07 * sin(x.t * .5))
    q = r * min(1, k * 3)
    R = Rng(x.seed + x.j)
    S.ball(p, q * .42, 0, 2.6)
    for i in range(5):
        S.ring(p, R.d(), q * R.u(.85, 1.1), .0035, 1 if i % 2 else 2, 3.2, R.u(0, 6), R.u(7, 11), 26)
    for i in range(7):
        S.path(jag(mad(p, R.d(), q * .3), mad(p, R.d(), q * R.u(1.1, 2.2)), R, .22, 3), .0028, 0, 4)
    bolt(S, p, [p[0] + R.u(-.4, .4), p[1] + R.u(-.4, .4), .01], R, .0045, .18, 4, 0, 1)


def web(S, o, d, R, r, c, rot):
    u = side(d)
    v = cross(d, u)
    for i in range(10):
        a = i * pi / 5 + rot
        S.line(6, lambda s: fr(o, u, v, R * s * cos(a), R * s * sin(a)), r, c, 3)
        for j in range(5):
            q = R * (j + 1) / 5
            S.line(5, lambda s: fr(o, u, v, q * (1 - .10 * sin(s * pi)) * cos(a + s * pi / 5), q * (1 - .10 * sin(s * pi)) * sin(a + s * pi / 5)), r * .8, 2 if j % 2 else c, 3)


def d_net(S, x, R=.85):
    k = (x.f + 1) / x.trav
    if k <= 1:
        web(S, lerp(x.tip, x.B, k), x.ax, R * (.12 + .88 * k), .0045, 1, x.t * .12)


def d_tide(S, x, w=1.3, h=1.35):
    k = (x.f + 1) / (x.trav * 1.5)
    if k > 1.15:
        return
    X = x.K[0] + .7 + (x.T[0] + .5 - x.K[0] - .7) * k
    H = h * sm(k * 2.6) * sm((1.18 - k) * 5)
    for i in range(23):
        y = (i / 22 * 2 - 1) * w
        q = H * (1 - .35 * abs(y / w) ** 2) * (1 + .10 * vn(i * .6 + x.t * .2, 4))
        o = .08 * vn(i * .5 - x.t * .15, 6)
        S.line(18, lambda s: [X + o - .75 * (1 - s) ** 2 * h + (.42 * q * sin((s - .55) * 3.4) if s > .55 else 0), y, q * (sin(min(1, s * 1.35) * pi / 2) - (0 if s < .74 else (s - .74) ** 1.4 * 2.0))], lambda s: .012 * (.35 + s) * sm((1.1 - s) * 4), 1 if i % 3 else 2, 2.6)
    for j in range(5):
        S.line(30, lambda s: [X - .10 * j + .05 * vn(s * 7 + x.t * .3, j), (s * 2 - 1) * w, H * (1 - .22 * j) * (1 - .35 * abs(s * 2 - 1) ** 2) * (1 + .06 * vn(s * 9 - x.t * .4, j))], .010, 0 if j == 0 else 1, 3)


def tornado(S, o, R, h, n, t, g, c):
    for i in range(n):
        Q = Rng(i * 13 + 3)
        z0 = Q.u(0, .82)
        a = Q.u(0, 6.283) - t * Q.u(.34, .52)
        S.line(22, lambda s: pol([o[0] + .10 * sin((z0 + .25 * s) * 4 + t * .12), o[1] + .10 * cos((z0 + .25 * s) * 3 + t * .1), o[2]], R * g * (.16 + .84 * (z0 + .22 * s) ** 1.25) * (1 + .08 * sin(s * 9 + i)), a - s * 3.4, h * g * (z0 + .22 * s)), lambda s: .011 * g * sin(s * pi) ** .7 + .0002, c if i % 3 else (2 if c == 1 else 1), 2.8)


def d_twister(S, x):
    k = (x.f + 1) / x.trav
    if k <= 1:
        tornado(S, lerp(mad(x.K, [1, 0, 0], .7), x.T, k), .30 + .4 * k, .8 + 1.5 * k, 16, x.t, 1, 1)


def bub(S, p, r, c, t):
    S.ring(p, norm([sin(t * .1), 1, .2]), r, r * .07, c, 2.6, 0, 6.283, 22)
    S.ring(p, [1, .25, .2], r, r * .035, c, 2.6, 0, 6.283, 18)
    S.ring(add(p, [-r * .32, -r * .5, r * .32]), [0, 1, 0], r * .24, r * .07, 0, 2, .4, 2.6, 8)


def d_bubbles(S, x, n=12):
    for i in range(n):
        Q = Rng(x.seed * 19 + i)
        k = (x.f - i * 1.6 + 1) / (x.trav * 1.6)
        if k > 0 and k < 1:
            bub(S, add(lerp(x.tip, x.B, k), [0, .28 * sin(k * pi) * Q.u(-1, 1), .28 * sin(k * pi) * Q.u(-.6, 1.2)]), .035 + .055 * Q.r(), 1 + i % 2, x.t + i)


def d_crescent(S, x, n=4, R=.6):
    for i in range(n):
        k = (x.f - i * 6 + 1) / (x.trav + 2)
        if k > 0 and k < 1.35:
            o = lerp(x.tip, x.B, k)
            g = sm((1.35 - k) * 4) * min(1, k * 3)
            a = i * 1.15 - .4
            w = fr([0, 0, 0], x.u, x.v, cos(a), sin(a))
            for j in range(3):
                S.line(26, lambda s: mad(mad(o, w, R * (s * 2 - 1) * (.5 + .5 * g)), x.ax, R * (.38 * (1 - (s * 2 - 1) ** 2)) - .05 * j), lambda s: .017 * g * sin(s * pi) ** .8 / (1 + j), 0 if j == 0 else 2, 3)


def d_prism(S, x, D=36):
    if x.f > x.trav + D:
        return
    k = reach(x)
    g = 1 - sm((x.f - x.trav - D * .5) / (D * .5))
    for j in range(7):
        a = j * .8976 + x.t * .05
        S.line(30, lambda s: fr(lerp(x.tip, x.B, s * k), x.u, x.v, .30 * sin(s * k * pi) * cos(a + s * 2), .30 * sin(s * k * pi) * sin(a + s * 2)), .0105 * g * (1 + .2 * sin(x.t + j)) + .0002, 10 + j, 3.4)


def d_spark_path(S, x, n=40):
    for i in range(n):
        Q = Rng(x.seed * 23 + i)
        a = x.f - Q.r() * (x.trav + 12)
        if a > 0 and a < 10:
            p = mad(lerp(x.tip, x.B, Q.r()), Q.d(), .12)
            S.path([mad(p, Q.d(), .012 * a), mad(p, x.ax, .035 * a)], .005 * (1 - a / 10), 1 + i % 2, 3.4)


def heart(S, p, z, a, r, c):
    S.line(30, lambda s: add(p, [z * .062 * 16 * sin(s * 6.283) ** 3 * cos(a), z * .062 * 16 * sin(s * 6.283) ** 3 * sin(a), z * .062 * (13 * cos(s * 6.283) - 5 * cos(s * 12.566) - 2 * cos(s * 18.85) - cos(s * 25.13))]), r, c, 2.8)


def d_hearts(S, x, n=5):
    for i in range(n):
        k = (x.f - i * 4 + 1) / (x.trav * 1.2)
        if k > 0 and k < 1.05:
            heart(S, add(lerp(x.tip, x.B, k), [0, .16 * sin(k * 6 + i * 2), .12 * sin(k * 5 + i)]), .06 + .05 * min(1, k * 2), x.t * .12 + i, .0052, 1 if i % 2 else 0)


def note(S, p, z, r, c, k):
    S.ring(p, [.3, 1, .25], z * .30, r * 1.6, c, 2.6, 0, 6.283, 14)
    q = add(p, [z * .28, 0, z * .05])
    S.path([q, add(q, [0, 0, z * 1.1])], r, c, 2.6)
    S.path([add(q, [0, 0, z * 1.1]), add(q, [z * .36, 0, z * .84]), add(q, [z * .30, 0, z * .55])], lambda s: r * 1.5 * (1 - .8 * s), c, 2.6)
    if k:
        S.path([add(q, [0, 0, z * .82]), add(q, [z * .34, 0, z * .58])], r * 1.1, c, 2.6)


def d_notes(S, x, n=8):
    for i in range(n):
        k = (x.f - i * 3 + 1) / (x.trav * 1.8)
        if k > 0 and k < 1:
            note(S, add(lerp(x.tip, x.B, k), [0, .3 * sin(k * 7 + i * 2), .25 * sin(k * 6 + i)]), .11, .005, 1 + i % 2, i % 3 == 0)


# ======================================================================= 명중
def base(x, at):
    return x.K if at == 'c' else x.T


def body(x, at):
    return x.CC if at == 'c' else x.B0


def i_arcs(S, x, n=12, D=40):
    if x.a > D:
        return
    g = env(x.a, D, 1, D * .5)
    Q = Rng(x.seed * 7 + x.j)
    for i in range(floor(n * g) + 1):
        l = LINK[floor(Q.r() * 18.99)]
        p = skin(x, Q, l[0])
        q = skin(x, Q, l[1])
        m = mad(lerp(p, q, .5), norm(sub(lerp(p, q, .5), x.B)), Q.u(.02, .09))
        S.path(jag(p, m, Q, .2, 3), .0036, 0, 4.4)
        S.path(jag(m, q, Q, .2, 3), .0036, 0, 4.4)
    for i in range(2):
        if Q.r() < .5 * g:
            p = skin(x, Q, 10 + floor(Q.r() * 7.9))
            bolt(S, p, [p[0] + Q.u(-.35, .35), p[1] + Q.u(-.35, .35), .005], Q, .0032, .16, 4, 0, 0)


def i_sparks(S, x, n=80, v=2.5, D=40):
    for i in range(n):
        Q = Rng(x.seed * 61 + i)
        a = x.a - Q.r() * D
        L = Q.u(12, 28)
        if a <= 0 or a >= L:
            continue
        d = norm(add(Q.d(), [0, 0, .55]))
        s0 = v * Q.u(.35, 1)
        o = mad(x.B0, Q.d(), .10)
        P = lambda b: [o[0] + d[0] * s0 * b / 24, o[1] + d[1] * s0 * b / 24, abs(o[2] + d[2] * s0 * b / 24 - 3 * (b / 24) ** 2) * (.3 if o[2] + d[2] * s0 * b / 24 - 3 * (b / 24) ** 2 < 0 else 1) + .004]
        S.path([P(max(0, a - 1.6)), P(a - .6 if a > .6 else a * .5), P(a)], lambda s: .0052 * (1 - a / L) * (.2 + s), 1 if i % 3 else 2, 3)


def i_sigil(S, x, D=70, R=.95, at='t'):
    if x.a > D:
        return
    g = (1 - (1 - min(1, x.a / 9)) ** 3) * sm((D - x.a) / 8)
    sigil(S, add(base(x, at), [0, 0, .012]), [0, 0, 1], R * g, -x.t * .032 + (1 - g) * 2, x.sig, 1, .0062)
    sigil(S, add(base(x, at), [0, 0, .014]), [0, 0, 1], R * .55 * g, x.t * .055, [x.sig[0], 1, 2], 2, .0042)


def i_burst(S, x, n=40, R=1, at='t'):
    if x.a > 13:
        return
    q = (x.a + .6) / 13.6
    o = body(x, at)
    for i in range(n):
        Q = Rng(x.seed * 43 + i)
        d = Q.d()
        L = R * Q.u(.35, 1)
        S.path([mad(o, d, L * q ** .45 * .55), mad(o, d, L * q ** .45 * .85), mad(o, d, L * q ** .45 * 1.05)], lambda s: .0095 * (1 - q) * sin(s * pi) + .0001, 0 if i % 3 == 0 else 1 + i % 2, 3.2)
    if x.a < 5:
        S.ball(o, R * .11 * (1 - x.a / 5) + .01, 0, 3.4)


def i_rings(S, x, n=2, R=1.2, at='t', down=0):
    for i in range(n):
        q = (x.a - i * 4 + .6) / 15
        if q > 0 and q < 1:
            d = [0, 0, 1] if down or at == 'c' else norm(add(x.ax, [0, .25 * sin(i * 2), .35 * sin(i * 3)]))
            o = add(base(x, at), [0, 0, 2.3 * (1 - q)]) if down else body(x, at)
            S.ring(o, d, R * (q ** .5 if not down else 1.1 - .5 * q), .016 * (1 - q), 0 if i == 0 else 1 + i % 2, 3.6, 0, 6.283, 64)


def i_shock(S, x, R=2.4, n=2, at='t'):
    for i in range(n):
        q = (x.a - i * 6 + .6) / 18
        if q > 0 and q < 1:
            o = add(base(x, at), [0, 0, .015])
            S.ring(o, [0, 0, 1], R * q ** .6, .022 * (1 - q), 1 if i % 2 == 0 else 2, 3, 0, 6.283, 72)
            for j in range(22):
                a = j * .2856 + i
                S.path([pol(o, R * q ** .6 * .9, a, 0), pol(o, R * q ** .6 * 1.02, a, .07 * (1 - q)), pol(o, R * q ** .6 * 1.10, a, .22 * (1 - q) * abs(hash1(j, i)))], lambda s: .010 * (1 - q) * (1 - s), 2, 2.6)


def i_scorch(S, x, n=11, R=1.4, D=60):
    if x.a > D:
        return
    g = env(x.a, D, 3, 20)
    for i in range(n):
        Q = Rng(x.seed * 83 + i)
        a = i * 6.283 / n + Q.u(-.2, .2)
        o = add(x.T, [0, 0, .01])
        k = min(1, (x.a + 1) / 6)
        P = jag(o, pol(o, R * Q.u(.6, 1) * k, a, 0), Q, .16, 4)
        for j in range(len(P)):
            P[j][2] = .01
        S.path(P, lambda s: .010 * (1 - s) * g * (.8 + .2 * sin(x.t * .7 + i)) + .0003, 1 if i % 3 else 0, 3.2)


def i_ghost(S, x, D=60):
    """맞은 순간의 자세를 한 혼이 빠져나와 떠오른다."""
    a = x.a - 7
    if a < 0 or a > D:
        return
    g = env(a, D, 8, 26)
    for j in range(3):
        skel(S, x, x.a - 4, [-.004 * a, .10 * sin(a * .11 + j) * j, .020 * a - .07 * j], .0062 * g / (1 + .7 * j) + .0001, 1 if j else 0)


def i_wisps(S, x, n=30, D=70, c=1, at='t'):
    for i in range(n):
        Q = Rng(x.seed * 29 + i)
        a = x.a - Q.r() ** 1.4 * D * .7
        L = Q.u(34, 60)
        if a <= 0 or a >= L or x.a > D + 24:
            continue
        o = pol(base(x, 'c'), Q.u(.1, .4), Q.u(0, 6.28), Q.u(.1, 1.4)) if at == 'c' else skin(x, Q, floor(Q.r() * 17.9))
        h = Q.u(.7, 1.7)
        p = a / L
        ph = Q.u(0, 50)
        P = lambda s: add(o, [(.30 * vn(s * h * 2.4 + a * .02, i) + .10 * vn(s * h * 7 + ph, i + 3)) * (s * h) ** .7, (.30 * vn(s * h * 2.4 + a * .02 + ph, i + 7) + .10 * vn(s * h * 7 + ph, i + 9)) * (s * h) ** .7, s * h])
        S.line(20, lambda s: P(max(0, p - .46 * (1 - s))), lambda s: .013 * sin(p * pi) ** .7 * sin(s ** 1.5 * pi) + .0001, (4 if i % 2 else 1) if c == 1 else (5 if i % 2 else 2), 3)


def i_fog(S, x, n=40, R=1, h=1.4, D=70, at='t'):
    if x.a > D:
        return
    g = env(x.a, D, 12, 20)
    for i in range(n):
        Q = Rng(x.seed * 37 + i)
        a0 = Q.u(0, 6.283) + x.t * Q.u(.008, .035)
        q = R * sqrt(Q.u(.05, 1)) * (.6 + .4 * g)
        z = Q.u(.03, 1) * h
        w = Q.u(.6, 1.5)
        S.line(18, lambda s: pol(base(x, at), q * (1 + .22 * vn(s * 3 + x.t * .03, i)), a0 + s * w, z + .10 * vn(s * 4 + x.t * .04, i + 5)), lambda s: .034 * g * sin(s * pi) ** 1.2 + .0002, 4 if i % 3 else 5, 1.9)


def i_vines(S, x, n=5, R=.3, turns=2.4, thorn=0, leaf=0, D=74):
    if x.a > D:
        return
    k = 1 - (1 - min(1, x.a / 18)) ** 2
    g = sm((D - x.a) / 10)
    H = 1.62
    for i in range(n):
        a0 = i * 6.283 / n
        o = x.axis()
        P = lambda s: pol([o[0] * min(1, s * 2) + x.T[0] * (1 - min(1, s * 2)), o[1] * min(1, s * 2) + x.T[1] * (1 - min(1, s * 2)), x.zl()], (R + .55 * (1 - min(1, s * 5)) + .03 * sin(s * 20 + i)) * (1 - .30 * s), a0 + s * turns * 6.283 * (1 if i % 2 else -1), s * H)
        S.line(56, lambda s: P(s * k), lambda s: .017 * g * (1 - .75 * s) + .0004, 1 if i % 3 else 2, 2.3)
        if thorn or leaf:
            for j in range(13):
                s = (j + .5) / 13
                if s < k:
                    p = P(s)
                    d = norm([p[0] - o[0], p[1] - o[1], .5])
                    if thorn:
                        S.path([p, mad(p, d, .075 * g)], lambda q: .009 * (1 - q), 0, 2.4)
                    else:
                        S.line(7, lambda q: add(mad(p, d, .12 * q * g), [0, 0, .04 * sin(q * 3)]), lambda q: .017 * g * sin(q * pi) + .0002, 2, 2.2)


def i_hands(S, x, n=8, R=.62, h=1.3, D=80):
    if x.a > D:
        return
    g = env(x.a, D, 12, 14)
    for i in range(n):
        a = i * 6.283 / n + .2
        o = pol(x.T, R, a, 0)
        H = h * g * (.7 + .3 * abs(hash1(i, 3))) * (1 + .05 * sin(x.t * .25 + i))
        q = add(lerp(o, x.axis(), .45 * g), [0, 0, H])
        q[2] = H + x.zl()
        m = pol(o, .16, a, H * .6)
        P = lambda s: lerp(lerp(o, m, s), lerp(m, q, s), s)
        S.line(16, P, lambda s: .040 * g * (1 - .55 * s) + .001, 4, 1.7)
        S.line(16, P, lambda s: .012 * g * (1 - .3 * s), 1, 2.4)
        d = norm(sub(P(1), P(.9)))
        u = norm(cross(d, [cos(a), sin(a), .1]))
        w = cross(u, d)
        for j in range(5):
            f = (j - 2) * .5
            cl = .5 + .45 * sin(x.t * .3 + i + j * .4)
            S.path([q, add(mad(q, d, .07), mul(u, .05 * f)), add(mad(q, d, .13), add(mul(u, .075 * f), mul(w, -.05 * cl))), add(mad(q, d, .14 - .04 * cl), add(mul(u, .07 * f), mul(w, -.12 * cl)))], lambda s: .011 * g * (1 - .8 * s), 1 if j % 2 else 2, 2.4)


def eye(S, p, d, z, o, c, look):
    u = norm(cross([0, 0, 1], d))
    for j in range(2):
        q = 1 - 2 * j
        S.line(14, lambda s: add(mad(p, u, z * (s * 2 - 1)), [0, 0, q * z * .52 * o * sin(s * pi)]), lambda s: .0075 * z * 5 * (.3 + sin(s * pi)), c, 2.6)
    if o > .25:
        S.ring(add(p, mul(u, look * z * .25)), d, z * .30 * min(1, o), .0055 * z * 5, 0, 2.6, 0, 6.283, 18)
        S.path([add(add(p, mul(u, look * z * .25)), [0, 0, z * .2 * o]), add(add(p, mul(u, look * z * .25)), [0, 0, -z * .2 * o])], lambda s: .012 * z * 4 * sin(s * pi), 3, 2)


def i_eyes(S, x, n=6, D=76):
    if x.a > D:
        return
    for i in range(n):
        Q = Rng(x.seed * 47 + i)
        a = i * 6.283 / n + Q.u(-.2, .2) + (1.57 if n < 3 else 0)
        o = env(x.a - i * 2, D - i, 6, 8) * (0 if mod(x.t * .05 + Q.r(), 1) > .94 else 1)
        if o > .02:
            p = pol(x.T, Q.u(.75, 1.25), a, Q.u(.6, 2.2))
            eye(S, p, norm(sub([x.B[0], x.B[1], p[2]], p)), Q.u(.10, .19) * (1.5 if n < 3 else 1), o, 1 if i % 2 else 2, sin(x.t * .15 + i))


def i_veil(S, x, D=74):
    if x.a > D:
        return
    g = env(x.a, D, 6, 12)
    o = x.tp('head', 0, .11, 0)
    S.ball(o, .16 * g, 4, 1.6)
    for i in range(26):
        Q = Rng(x.seed + i * 3)
        d = Q.d()
        e = norm(cross(d, Q.d()))
        a = x.t * Q.u(.10, .24) + i
        S.line(16, lambda s: fr(o, d, e, (.17 + .06 * s) * g * cos(a + s * 2.4), (.17 + .06 * s) * g * sin(a + s * 2.4)), lambda s: .013 * g * sin(s * pi), 1 if i % 3 else (2 if i % 2 else 4), 2.4)


def i_cross(S, x, D=80):
    if x.a > D:
        return
    g = env(x.a, D, 6, 8)
    o = add(x.T, [0, 0, 3.4])
    w = .25 * sin(x.t * .35)
    for a in range(2):
        d = [cos(a * 1.57 + .5) * .5, sin(a * 1.57 + .5) * .5, w * (1 if a else -1)]
        S.path([mad(o, d, -1), o, mad(o, d, 1)], .020 * g, 2 if a else 0, 2.4)
    for i in range(5):
        S.line(10, lambda s: add(o, [.10 * (i - 2) + .05 * s, -.10 + .24 * s, .26 - .30 * s + .05 * sin(x.t * .4 + i)]), lambda s: .015 * g * (1 - .5 * s), 4 if i % 2 else 1, 2.2)


def i_blades(S, x, n=7, D=46):
    for i in range(n):
        Q = Rng(x.seed * 59 + i)
        a = x.a - i * D / n
        if a < 0 or a > 8:
            continue
        g = 1 - a / 8
        r = Q.u(-.9, .9) + (3.14 if i % 2 else 0)
        o = mad(x.B, x.ax, -.14)
        k = min(1, (a + 1) / 3)
        for j in range(2):
            S.line(24, lambda s: add(o, [-.10 * sin(s * pi) - .02 * j, (.80 + .1 * j) * (s * k * 2 - 1) * cos(r) - .16 * sin(s * pi) * sin(r), (.80 + .1 * j) * (s * k * 2 - 1) * sin(r) + .16 * sin(s * pi) * cos(r)]), lambda s: .022 * g * sin(s * pi) ** .8 / (1 + 2 * j) + .0001, 0 if j == 0 else 1 + i % 2, 3)


def i_coil(S, x, r=.038, R=.36, turns=3, D=70):
    if x.a > D:
        return
    g = env(x.a, D, 12, 10)
    o = x.axis()
    P = lambda s: pol([o[0], o[1], x.zl()], R * (1.15 - .35 * s) * (1.25 - .25 * g), s * turns * 6.283 + x.t * .11, .08 + 1.42 * s)
    S.line(90, lambda s: P(s * g), lambda s: r * g * (.25 + .75 * min(1, s * 3)) * (.85 + .15 * sin(s * 90)), 0, 2.2)
    S.line(90, lambda s: mad(P(s * g), [0, 0, 1], r * 1.1), lambda s: r * .4 * g * abs(sin(s * 80)), 2, 2.6)
    serpent_head(S, P(g), norm(add(sub(P(g), P(g - .02)), [-.02, 0, .01])), r * g, 1, x.t)


def i_smoke(S, x, n=20, D=66, c=1, at='t'):
    for i in range(n):
        Q = Rng(x.seed * 67 + i)
        a = x.a - Q.r() * D * .45
        L = Q.u(26, 48)
        if a <= 0 or a >= L:
            continue
        p = a / L
        o = pol(base(x, at), Q.u(.05, .5) + .5 * p, Q.u(0, 6.283), .10 + 1.7 * p ** .7)
        z = Q.u(.07, .15) * (.5 + 1.6 * p)
        w = x.t * .06 * (1 if i % 2 else -1) + i
        S.line(26, lambda s: add(o, [z * (1 - .75 * s) * cos(w + s * 9), z * .5 * (1 - .75 * s) * sin(w + s * 9 + 1), z * (1 - .75 * s) * sin(w + s * 9)]), lambda s: .024 * sin(p * pi) ** .8 * (1 - .6 * s) * sin(min(1, s * 5) * 1.57) + .0002, (4 if i % 2 else 1) if c == 1 else (5 if i % 2 else 2), 2.2)


def i_wings(S, x, R=1.4, D=60, at='t'):
    if x.a > D:
        return
    g = (1 - (1 - min(1, x.a / 12)) ** 3) * sm((D - x.a) / 10)
    if at == 'c':
        o = x.cp('chest', 0, .20, -.10)
        f = [1, 0, 0]
    else:
        o = x.tp('chest', 0, .20, -.10)
        f = [-1, 0, 0]
    fl = .28 * sin(x.t * .22) + .25
    wing(S, o, f, [0, 1, 0], [0, 0, 1], R * g, fl, g)
    wing(S, o, f, [0, -1, 0], [0, 0, 1], R * g, fl, g)


def i_halo(S, x, D=60, at='c'):
    if x.a > D:
        return
    g = env(x.a, D, 10, 10)
    o = x.cp('head', 0, .30, -.03)
    S.ring(o, norm([.15, 0, 1]), .17 * g, .0085 * g, 0, 3.4, 0, 6.283, 40)
    for i in range(16):
        a = i * .3927 + x.t * .04
        S.path([pol(o, .20 * g, a, 0), pol(o, (.25 + .05 * (i % 2)) * g, a, 0)], lambda s: .006 * (1 - s), 2, 3)


def i_feather(S, x, n=50, D=80, at='t', up=0):
    for i in range(n):
        Q = Rng(x.seed * 73 + i)
        a = x.a - Q.r() * D * .6
        L = Q.u(40, 66)
        if a <= 0 or a >= L or x.a > D + 10:
            continue
        p = a / L
        z = Q.u(.0, .5) + 2.0 * p if up else Q.u(1.6, 2.7) * (1 - p) + .02
        o = pol(base(x, at), Q.u(.15, 1.1), Q.u(0, 6.283) + .4 * sin(a * .12), z)
        w = .9 * sin(a * .17 + i)
        feather(S, o, norm([cos(i) * cos(w), sin(i) * cos(w), sin(w)]), [0, 0, 1], .13, .0085 * sin(p * pi) ** .5, 1 + i % 2)


def i_pillar(S, x, R=.4, D=60, big=0, at='t'):
    if x.a > D:
        return
    g = env(x.a, D, 4, 16)
    o = base(x, at)
    for i in range(26 if big else 16):
        Q = Rng(x.seed * 79 + i)
        a = i * 2.4 + x.t * .03
        q = R * g * sqrt(Q.u(.15, 1))
        S.line(8, lambda s: pol(o, q, a + s * .3, 4.6 * s), lambda s: (.019 if big else .008) * g * (.6 + .4 * vn(s * 4 - x.t * .5, i)) * (1 - .4 * s), 0 if i % 4 == 0 else (1 if i % 2 else 2), 3)
    for i in range(6):
        z = mod(i / 6 + x.t * .028, 1)
        S.ring(add(o, [0, 0, 3.6 * z]), [0, 0, 1], R * g * (1.15 + .2 * sin(i)), .008 * g * (1 - z), 1 + i % 2, 3, 0, 6.283, 40)


def i_crystal(S, x, n=26, R=.6, h=1, D=76):
    if x.a > D:
        return
    for i in range(n):
        Q = Rng(x.seed * 89 + i)
        g = (1 - (1 - min(1, max(0, x.a - Q.u(0, 7)) / 5)) ** 3) * sm((D - x.a) / 9)
        if g < .01:
            continue
        a = i * 2.39996
        q = R * Q.u(.55, 1.05)
        H = h * Q.u(.35, 1.05) * g
        o = pol(x.T, q, a, 0)
        t = pol(o, H * Q.u(-.28, .34), a, H)
        w = .045 * Q.u(.6, 1.5) * g * (.6 + .4 * h)
        for j in range(3):
            b = j * 2.094 + i
            S.path([pol(o, w, b, 0), pol(lerp(o, t, .72), w * .8, b, 0), t], lambda s: .0058 * g * (1 - .4 * s), 1 if j else 0, 2.6)
            S.path([pol(lerp(o, t, .72), w * .8, b, 0), pol(lerp(o, t, .72), w * .8, b + 2.094, 0)], .0034 * g, 2, 2.6)
        S.path([o, lerp(o, t, .6), t], lambda s: w * .62 * (1 - s) ** .6 + .0005, 4, 1.15)


def i_fall(S, x, n=60, kind=0, D=80, wind=0):
    for i in range(n):
        Q = Rng(x.seed * 101 + i)
        a = x.a + 6 - Q.r() * D * .75
        L = Q.u(26, 50) if kind != 3 else Q.u(6, 9)
        if a <= 0 or a >= L or x.a > D + 8:
            continue
        p = a / L
        o = pol(x.T, 1.35 * sqrt(Q.r()), Q.u(0, 6.283) + .35 * sin(a * .1 + i), 2.8 * (1 - p) + .02)
        o[0] += wind * (p - .5) + .12 * sin(a * .16 + i)
        z = sin(p * pi) ** .4
        if kind == 0:
            w = a * .2 + i
            S.line(6, lambda s: add(o, [.055 * (s - .5) * cos(w), .055 * (s - .5) * sin(w), .022 * sin(s * pi) * sin(w * 1.3)]), lambda s: .0135 * z * sin(s * pi) + .0002, 1 + i % 2, 2)
        if kind == 1:
            for j in range(3):
                b = j * 1.047 + a * .05
                S.path([add(o, [.026 * cos(b), 0, .026 * sin(b)]), add(o, [-.026 * cos(b), 0, -.026 * sin(b)])], .0026 * z, 2 if i % 2 else 0, 2.6)
        if kind == 2:
            star(S, o, .055 * z * abs(sin(a * .3 + i)), i, .006, 1 + i % 2)
        if kind == 3:
            S.path([o, add(o, [.03, 0, .26])], .0032 * z, 2, 2.4)


def i_vortex(S, x, n=9, R=.9, h=2.4, D=64):
    if x.a < D:
        tornado(S, x.T, R, h, n * 4, x.t, env(x.a, D, 8, 14), 1)


def i_flower(S, x, n=8, R=.9, D=80):
    if x.a > D:
        return
    for l in range(3):
        g = (1 - (1 - min(1, max(0, x.a - l * 5) / 14)) ** 2) * sm((D - x.a) / 10)
        for i in range(n):
            a = (i + .5 * l) * 6.283 / n + .01 * x.t * (1 if l % 2 else -1)
            q = R * (1 - .24 * l) * g
            up = (.10 + .42 * l) * g
            for j in range(2):
                w = (1 - 2 * j) * 2.6 / n
                S.line(14, lambda s: pol(x.T, q * (.12 + .88 * s), a + w * sin(s ** .8 * pi) * (1 - .45 * s) * .8, .012 + up * R * s ** 1.8), .0065 * g, 1 if l % 2 else 2, 2.6)
            S.line(8, lambda s: pol(x.T, q * (.12 + .75 * s), a, .012 + up * R * s ** 1.8), lambda s: .0055 * g * (1 - s), 0, 2.6)


def i_orbit(S, x, n=3, R=.6, D=76, rise=0, at='t'):
    if x.a > D:
        return
    g = env(x.a, D, 8, 10)
    o = base(x, at)
    if at == 't':
        o = [x.axis()[0], x.axis()[1], x.zl()]
    for i in range(n):
        z = mod(i / n + x.a * .012, 1) * 1.9 if rise else .35 + 1.25 * (i + .5) / n
        d = norm([.32 * sin(x.t * .06 + i * 2), .32 * cos(x.t * .05 + i * 2), 1])
        k = R * (.85 + .25 * sin(i * 2 + x.t * .08)) * (1.4 - .4 * g) * (sin(clamp(z / 1.9) * pi) * .4 + .7 if rise else 1)
        S.ring(add(o, [0, 0, z]), d, k, .0068 * g, 1 + i % 2, 3.2, 0, 6.283, 50)
        u = side(d)
        v = cross(d, u)
        for j in range(3):
            b = x.t * .12 * (1 if i % 2 else -1) + j * 2.094
            S.ball(fr(add(o, [0, 0, z]), u, v, k * cos(b), k * sin(b)), .021 * g, 0, 2.6)


def i_chainwrap(S, x, n=4, D=74):
    if x.a > D:
        return
    g = env(x.a, D, 7, 9)
    o = x.axis()
    for i in range(n):
        z = x.zl() + .45 + i * .30
        m = 17
        for j in range(m):
            if j / m < g:
                a = j * 6.283 / m + i + (1 - g) * 3
                q = .27 - .02 * abs(i - 1.5) + .25 * (1 - g)
                d = [-sin(a), cos(a), .22 * (1 if i % 2 else -1)]
                e = [cos(a), sin(a), 0]
                link(S, pol([o[0], o[1], 0], q, a, z + .10 * sin(a + i)), norm(d), e if j % 2 else [0, 0, 1], j, .0062, 1 if j % 2 else 0, .032)


def i_sphere(S, x, R=1, D=60, soft=0):
    if x.a > D:
        return
    g = (1 - (1 - min(1, x.a / 9)) ** 3) * sm((D - x.a) / 6)
    o = [x.B[0], x.B[1], max(R * .9, x.B[2] - .25)]
    for i in range(9):
        a = i * .349 + x.t * .035
        S.ring(o, norm([cos(a), sin(a), .15 * sin(x.t * .1 + i)]), R * g * (1 + .025 * sin(x.t * .4 + i)), .0048 * g, 1 if i % 2 else 2, 2.8, 0, 6.283, 48)
    if soft:
        for i in range(4):
            S.line(16, lambda s: add(o, [R * .80 * g * cos(.5 + s * 1.1), -R * .72 * g, R * (.2 + .12 * i + .25 * sin(s * 3)) * g]), lambda s: .016 * g * sin(s * pi), 0, 2)
    else:
        Q = Rng(x.seed + x.j)
        for i in range(10):
            S.path(jag(mad(o, Q.d(), R * g), mad(o, Q.d(), R * g), Q, .18, 4), .0034, 0, 4)


def i_net(S, x, R=.85, D=70):
    if x.a > D:
        return
    g = env(x.a, D, 3, 9)
    o = x.axis()
    z = x.zl()
    for i in range(14):
        a = i * .4488
        S.line(18, lambda s: pol([o[0], o[1], z], (.06 + .36 * sin(s * 2.6 + .35) + .02 * sin(x.t * .7 + i)) * (2 - g), a + .35 * s, 1.85 - 1.8 * s), .0036 * g, 1, 3.4)
    for j in range(9):
        s = (j + .5) / 9
        S.ring([o[0], o[1], z + 1.85 - 1.8 * s], [.06 * sin(x.t * .5 + j), .06, 1], (.06 + .36 * sin(s * 2.6 + .35)) * (2 - g), .0036 * g, 2, 3.4, 0, 6.283, 36)


def i_magnet(S, x, n=9, D=74):
    if x.a > D:
        return
    g = env(x.a, D, 9, 10)
    o = [x.B[0], x.B[1], x.B[2] - .25]
    for i in range(n):
        a = i * 6.283 / n + x.t * .03
        for j in range(3):
            q = (.42 + .30 * j) * g
            S.line(26, lambda s: pol(o, q * sin(s * pi) ** 1.1 + .06, a, .62 * (1 + .30 * j) * g * cos(s * pi)), .0045 * g, 1 if j % 2 else 2, 2.8)
            S.ball(pol(o, q * sin(mod(x.t * .03 + i * .37 + j * .2, 1) * pi) ** 1.1 + .06, a, .62 * (1 + .30 * j) * g * cos(mod(x.t * .03 + i * .37 + j * .2, 1) * pi)), .013 * g, 0, 2.4)


def i_cage(S, x, n=11, R=.62, h=2.2, wob=0, D=80):
    if x.a > D:
        return
    k = 1 - (1 - min(1, x.a / 14)) ** 2
    g = sm((D - x.a) / 10)
    for i in range(n):
        a = i * 6.283 / n
        S.line(26, lambda s: pol(x.T, R * (1.08 * cos(max(0, s * k - .55) * 3.3) + wob * .07 * vn(s * 7, i)), a + wob * .25 * vn(s * 5, i + 4) + .3 * s, h * s * k), lambda s: .021 * g * (1 - .6 * s) + .0004, 1 if i % 3 else 2, 2.2)
        S.line(10, lambda s: pol(x.T, R * (1.05 + .5 * s), a + .3 * sin(s * 4 + i), .03 * sin(s * 3)), lambda s: .015 * g * k * (1 - s), 1, 2.2)
    for j in range(3):
        if k > .3 + .2 * j:
            S.ring(add(x.T, [0, 0, h * (.25 + .22 * j)]), [.04, .03, 1], R * 1.06, .010 * g, 2, 2.4, 0, 6.283, 48)


def i_rocks(S, x, n=12, R=.95, D=72):
    if x.a > D:
        return
    g = env(x.a, D, 10, 12)
    for i in range(n):
        Q = Rng(x.seed * 103 + i)
        a = Q.u(0, 6.283) + x.t * Q.u(.05, .11)
        p = pol(x.T, R * Q.u(.6, 1.15), a, Q.u(.25, 2.0) * g + .06 * sin(x.t * .15 + i))
        S.octa(p, Q.u(.05, .13) * g, x.t * .08 + i, .0055 * g, 1 if i % 2 else 2)
        S.line(8, lambda s: pol([x.T[0], x.T[1], p[2]], leng(sub(p, [x.T[0], x.T[1], p[2]])), a - .5 * s - .1, 0), lambda s: .004 * g * (1 - s), 1, 2.4)


def i_bubble(S, x, n=30, r=.045, D=80):
    for i in range(n):
        Q = Rng(x.seed * 107 + i)
        a = x.a - Q.r() * D * .7
        L = Q.u(28, 50)
        if a > 0 and a < L and x.a < D + 8:
            p = a / L
            bub(S, pol(x.T, Q.u(.15, .95) + .05 * sin(a * .2 + i), Q.u(0, 6.283) + a * .012, .1 + 2.1 * p), r * Q.u(.5, 1.5) * sm(p * 6) * (1 if p < .95 else 1.5), 1 + i % 2, a + i)


def i_mushroom(S, x, n=9, R=.95, D=84):
    if x.a > D:
        return
    for i in range(n):
        Q = Rng(x.seed * 109 + i)
        g = (1 - (1 - min(1, max(0, x.a - i * 1.5) / 9)) ** 3) * sm((D - x.a) / 9) * Q.u(.6, 1.3)
        o = pol(x.T, R * Q.u(.6, 1.1), i * 2.4, 0)
        h = .26 * g
        S.path([o, add(o, [.01, 0, h])], .013 * g, 2, 2)
        for j in range(5):
            s0 = j / 5
            S.ring(add(o, [.01, 0, h + .10 * g * sin(s0 * 1.57)]), [0, 0, 1], .13 * g * cos(s0 * 1.5), .0065 * g, 1 if j else 0, 2.6, 0, 6.283, 22)


def branch(S, p, d, L, r, lv, Q, k, g):
    q = mad(p, d, L * clamp(k))
    S.line(6, lambda s: add(lerp(p, q, s), [0, .04 * L * sin(s * 3.1), 0]), lambda s: r * (1 - .35 * s) * g, 1 if lv > 1 else 2, 2.4)
    if lv > 0 and k > 1:
        for j in range(3 if lv > 2 else 2):
            branch(S, q, norm(add(d, mul(Q.d(), .85))), L * .72, r * .62, lv - 1, Q, k - 1, g)
    if lv == 0 and k > .8:
        S.ball(q, .017 * g, 0, 2.8)


def i_tree(S, x, h=2.9, D=84):
    if x.a > D:
        return
    g = sm((D - x.a) / 12)
    o = add(x.T, [.42, .30, 0])
    k = x.a / 6
    Q = Rng(x.seed * 3)
    branch(S, o, [0, 0, 1], h * .34, .045, 4, Q, k, g)
    for i in range(7):
        a = i * .9
        S.line(10, lambda s: pol(o, .85 * s * min(1, k), a + .3 * sin(s * 4 + i), .05 * sin(s * 3)), lambda s: .022 * g * (1 - s), 1, 2.3)


def i_geyser(S, x, R=.42, h=3, D=74):
    if x.a > D:
        return
    g = env(x.a, D, 6, 16)
    for i in range(44):
        Q = Rng(x.seed * 113 + i)
        a = Q.u(0, 6.283) + x.t * .06
        q = R * Q.u(.4, 1)
        p = mod(Q.r() + x.t * Q.u(.045, .08), 1)
        S.line(8, lambda s: pol(x.T, q * (1 + 1.5 * max(0, clamp(p - .16 * s) - .7) * 3), a + s * .4, h * g * (1.35 * clamp(p - .16 * s) - max(0, clamp(p - .16 * s) - .72) * 2.4)), lambda s: .016 * g * sin(s * pi) * sm((1 - p) * 5) + .0002, 1 if i % 3 else (0 if i % 2 else 2), 2.4)


def i_cloud(S, x, D=80):
    if x.a > D:
        return
    g = env(x.a, D, 10, 12)
    for i in range(34):
        Q = Rng(x.seed * 127 + i)
        a = Q.u(0, 6.283) - x.t * .05 * (1.4 - .3 * (i % 3))
        q = Q.u(.4, 2.2) * g
        S.line(16, lambda s: pol(x.T, q * (1 + .1 * sin(s * 9 + i)), a + s * 1.3, 3.5 + .22 * sin(i) + .12 * q), lambda s: .045 * g * sin(s * pi), 4 if i % 3 else 5, 1.7)


def i_lantern(S, x, n=16, R=1.2, D=80):
    if x.a > D:
        return
    g = env(x.a, D, 10, 12)
    for i in range(n):
        Q = Rng(x.seed * 131 + i)
        p = pol(x.T, R * Q.u(.45, 1.1), i * 2.4 + x.t * .012, Q.u(.3, 2.4) + .07 * sin(x.t * .1 + i))
        z = .055 * g * Q.u(.7, 1.3)
        S.ball(p, z * .42, 0, 3)
        S.ring(add(p, [0, 0, z]), [0, 0, 1], z * .6, .004, 1, 2.5, 0, 6.283, 14)
        S.ring(add(p, [0, 0, -z]), [0, 0, 1], z * .6, .004, 1, 2.5, 0, 6.283, 14)
        for j in range(4):
            S.line(6, lambda s: pol(p, z * (.6 + .45 * sin(s * pi)), j * 1.571 + .4, z * (1 - 2 * s)), .0032, 1 if i % 2 else 2, 2.5)


def i_plus(S, x, n=16, D=80):
    for i in range(n):
        Q = Rng(x.seed * 137 + i)
        a = x.a - i * D / n * .8
        L = 32
        if a > 0 and a < L:
            p = a / L
            o = pol(x.T, Q.u(.2, .65), Q.u(0, 6.283) + a * .03, .2 + 1.9 * p)
            z = Q.u(.035, .07) * sin(p * pi) ** .5
            S.path([add(o, [0, 0, -z]), add(o, [0, 0, z])], z * .22, 1, 2.6)
            S.path([add(o, [-z, 0, 0]), add(o, [z, 0, 0])], z * .22, 1, 2.6)


def i_sword(S, x, D=70):
    if x.a > D:
        return
    g = sm((D - x.a) / 10)
    z = .05 + 3.4 * (1 - min(1, (x.a + 2) / 5)) ** 2
    o = add(x.T, [.02, .34, z])
    P = lambda a, b: add(o, [a, 0, b])
    S.path([P(0, 0), P(-.09, .22), P(-.09, 1.55), P(0, 1.60)], .013 * g, 0, 3)
    S.path([P(0, 0), P(.09, .22), P(.09, 1.55), P(0, 1.60)], .013 * g, 0, 3)
    S.path([P(0, .10), P(0, 1.55)], .009 * g, 2, 3)
    S.line(12, lambda s: P(-.40 + .80 * s, 1.62 + .10 * (s * 2 - 1) ** 2), .022 * g, 1, 2.6)
    S.path([P(0, 1.66), P(0, 2.02)], .019 * g, 2, 2.4)
    S.ring(P(0, 2.10), [0, 1, 0], .07, .012 * g, 1, 2.8, 0, 6.283, 20)
    S.octa(P(0, 1.63), .06, x.t * .05, .006 * g, 0)


def i_stars(S, x, n=12, R=.8, D=76, bind=0):
    if x.a > D:
        return
    g = env(x.a, D, 6, 10)
    p = [0, 0, 0]
    for i in range(n):
        Q = Rng(x.seed * 139 + i)
        k = sm((x.a - i * 1.3) / 5)
        o = x.axis() if bind else x.T
        q = pol([o[0], o[1], x.zl() if bind else 0], R * (Q.u(.35, .6) if bind else Q.u(.7, 1.2)), i * 2.0 + (0 if bind else x.t * .01), .15 + 1.7 * (i + .5) / n if bind else Q.u(.4, 2.3))
        if k > .02:
            star(S, q, .13 * k * g * (.8 + .3 * sin(x.t * .3 + i * 2)), .4, .011 * g, 0)
            if i > 0:
                S.line(6, lambda s: lerp(p, q, s * k), .0040 * g, 1 if i % 2 else 2, 3)
        p = q


def hexa(S, p, u, v, r, w, c, g):
    S.path([fr(p, u, v, r * cos(j * 1.0472 + .5236), r * sin(j * 1.0472 + .5236)) for j in range(7)], w, c, g)


def i_hex(S, x, R=1, D=66):
    if x.a > D:
        return
    o = add(x.K, [1.0, 0, 1.18])
    for i in range(-4, 5):
        for j in range(-4, 5):
            y = (i + .5 * mod(j, 2)) * .29
            z = j * .251
            d = sqrt(y * y + z * z)
            if d < R:
                k = sm((x.a - d * 10) / 4) * sm((D - x.a - d * 5) / 6)
                pu = 0
                for m in range(5):
                    e = x.a - 9 - m * 9
                    if e > 0 and e < 12:
                        pu = pu + exp(-((d - .10 - e * .10) / .10) ** 2) * (1 - e / 12)
                if k > .02:
                    q = add(o, [-.30 * d * d, y, z])
                    hexa(S, q, [0, 1, 0], [-.35 * z, 0, 1], .152 * k, .0042 * (1 + 2.2 * pu), 1 if pu < .4 else 0, 3)
                    hexa(S, q, [0, 1, 0], [-.35 * z, 0, 1], .085 * k, .0022 * (1 + 2.5 * pu), 2, 3)


def i_deflect(S, x, n=7, D=56, back=0):
    """적탄이 날아와 방패에 튕긴다."""
    for i in range(n):
        Q = Rng(x.seed * 149 + i)
        a = x.a - 3 - i * (D - 20) / n
        if a < 0 or a > 18:
            continue
        w = [x.K[0] + 1.04, Q.u(-.45, .45), 1.18 + Q.u(-.40, .45)]
        s0 = x.B0
        e = s0 if back else add(w, [Q.u(.5, 1.3), Q.u(-1.6, 1.6), Q.u(.4, 1.7)])
        P = lambda q: lerp(s0, w, clamp(q / 7)) if q < 7 else lerp(w, e, clamp((q - 7) / 9))
        S.line(10, lambda s: P(max(0, a - 3 * s)), lambda s: .013 * (1 - s) * sm((18 - a) / 5), 2 if a < 7 else 0, 3)
        if a >= 7 and a < 13:
            S.ring(w, [1, 0, 0], .05 * (a - 5), .009 * (13 - a) / 6, 0, 3.4, 0, 6.283, 26)


def i_dome(S, x, R=1.35, D=70, at='c'):
    if x.a > D:
        return
    g = (1 - (1 - min(1, x.a / 10)) ** 3) * sm((D - x.a) / 8)
    o = base(x, at)
    for i in range(12):
        a = i * .5236 + x.t * .010
        for q in range(2):
            S.line(22, lambda s: pol(o, R * g * cos(s * 1.571), a + (1 - 2 * q) * s * 1.2, R * 1.45 * g * sin(s * 1.571)), .0046 * (1 + .8 * exp(-((mod(x.t * .05, 1.4) - .5) / .2) ** 2)), 1 if q else 2, 3)
    for j in range(5):
        b = j * .29
        S.ring(add(o, [0, 0, R * 1.45 * g * sin(b) + .01]), [0, 0, 1], R * g * cos(b), .0055 if j else .012, 0 if j == 0 else 1, 3, 0, 6.283, 60)


def i_mirror(S, x, D=66):
    if x.a > D:
        return
    g = env(x.a, D, 7, 8)
    o = add(x.K, [1.0, 0, 1.2])
    P = lambda a, q: add(o, [0, .55 * q * g * cos(a), .85 * q * g * sin(a)])
    for j in range(3):
        S.line(52, lambda s: P(s * 6.283, 1 - .07 * j), [.016, .005, .008][j] * g, [0, 2, 1][j], 2.8)
    for i in range(12):
        a = i * .5236
        S.line(8, lambda s: add(P(a, 1.02 + .16 * s), [0, .05 * sin(s * 4), 0]), lambda s: .013 * g * (1 - s), 1 + i % 2, 2.6)
    for i in range(6):
        q = mod(x.t * .02 + i / 6, 1) * 2 - 1
        S.path([add(o, [0, .55 * g * (q - .12) * .9, -.6 * g * sqrt(max(0, 1 - q * q))]), add(o, [0, .55 * g * (q + .12) * .9, .6 * g * sqrt(max(0, 1 - q * q))])], lambda s: .010 * g * sin(s * pi), 4 if i % 2 else 5, 2.4)


def i_wall(S, x, n=5, D=70):
    if x.a > D:
        return
    for i in range(n):
        for j in range(4):
            y = (i - (n - 1) / 2) * .44 + (.22 if j % 2 else 0)
            k = (1 - (1 - min(1, max(0, x.a - j * 3 - abs(i - 2)) / 5)) ** 3) * sm((D - x.a - (3 - j) * 2) / 5)
            if k < .02:
                continue
            o = [x.K[0] + 1.05, y, .23 + j * .45 - .5 * (1 - k)]
            P = lambda a, b: add(o, [0, a * .205 * k, b * .205 * k])
            S.path([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), P(-1, -1)], .0088 * k, 1, 2.6)
            Q = Rng(i * 7 + j * 31 + 3)
            for m in range(3):
                S.path([P(Q.u(-.6, .6), Q.u(-.7, .7)), P(Q.u(-.6, .6), Q.u(-.7, .7)), P(Q.u(-.6, .6), Q.u(-.7, .7))], .0052 * k * (.7 + .5 * sin(x.t * .2 + i + j)), 2 if m else 0, 3)


def i_shatter(S, x, n=46, R=1, D=70):
    if x.a > D:
        return
    for i in range(n):
        Q = Rng(x.seed * 151 + i)
        d = Q.d()
        q = R * (.30 + .9 * (1 - exp(-x.a * .10)) * Q.u(.5, 1.2))
        o = add(mad(x.B0, d, q), [0, 0, -.00035 * x.a * x.a])
        z = Q.u(.03, .10) * sm((D - x.a) / 26)
        u = norm(cross(d, [sin(x.a * .06 + i), cos(x.a * .05), .4]))
        v = cross(d, u)
        S.path([fr(o, u, v, z, 0), fr(o, u, v, -z * .6, z * .8), fr(o, u, v, -z * .4, -z * .9), fr(o, u, v, z, 0)], .0040, 1 + i % 2, 2.8)


def i_glyph(S, x, n=18, D=70):
    if x.a > D:
        return
    for i in range(n):
        Q = Rng(x.seed * 157 + i)
        p = pol(x.T, Q.u(.6, 1.2), i * 2.4 + x.t * .02, Q.u(.3, 2.2) + .004 * x.a)
        g = env(x.a - Q.u(0, 20), D - 14, 6, 26)
        if g > .02:
            for m in range(3):
                S.path([add(p, [Q.u(-.06, .06), 0, Q.u(-.08, .08)]), add(p, [Q.u(-.06, .06), 0, Q.u(-.08, .08)])], .0048 * g, 1 + m % 2, 3)


def i_whale(S, x, D=74):
    """하늘을 헤엄치는 빛고래 수호령."""
    if x.a + 10 > D + 10:
        return
    g = env(x.a + 4, D, 10, 14)
    k = x.a / D
    o = [x.K[0] - .4 + 3.3 * k, .55 * sin(k * 5) + .25, 2.05 + .16 * sin(x.t * .12)]
    bx = lambda s: [o[0] + 1.0 - 2.1 * s, o[1] + .10 * sin(s * 4 - x.t * .14) * s, o[2] + .20 * sin(s * 3 - x.t * .14) * s * s]
    rr = lambda s: .36 * sin(clamp(s * .93 + .05) ** .62 * pi) ** .85
    for i in range(12):
        a = i * .5236
        S.line(34, lambda s: add(bx(s), [0, rr(s) * cos(a), rr(s) * .86 * sin(a)]), .0058 * g, 0 if i % 4 == 0 else (1 if sin(a) > 0 else 2), 2.8)
    for i in range(9):
        s = .10 + .09 * i
        S.ring(bx(s), [1, 0, 0], rr(s) * .95, .0036 * g, 4, 3, 0, 6.283, 26)
    for q in range(2):
        w = 1 - 2 * q
        t = bx(1)
        fl = .22 * sin(x.t * .14 - 3)
        S.line(14, lambda s: add(t, [-.28 * sin(s * 2.4), w * .48 * s, fl * s + .10 * sin(s * 3)]), lambda s: .022 * g * (1 - .8 * s), 0, 2.6)
        S.line(14, lambda s: add(bx(.30), [-.42 * s * s, w * (.30 + .52 * s), -.16 * s + .16 * sin(x.t * .14) * s]), lambda s: .024 * g * (1 - .8 * s), 1, 2.6)
        S.ball(add(bx(.13), [0, w * .22, .03]), .020 * g, 0, 2.6)
    for i in range(5):
        S.line(10, lambda s: add(bx(.16), [-.10 * s * (i - 2) + .05 * sin(x.t * .3), .10 * (i - 2) * s, .30 + .42 * s - .30 * s * s * abs(i - 2)]), lambda s: .009 * g * (1 - s), 2, 3)


def i_press(S, x, n=46, R=.9, D=72):
    if x.a > D:
        return
    g = env(x.a, D, 5, 12)
    for i in range(n):
        Q = Rng(x.seed * 163 + i)
        p = mod(Q.r() + x.t * Q.u(.06, .10), 1)
        o = pol(x.T, R * sqrt(Q.r()), Q.u(0, 6.283), 0)
        S.path([add(o, [0, 0, 3.0 * (1 - p)]), add(o, [0, 0, 3.0 * (1 - p) + .20]), add(o, [0, 0, 3.0 * (1 - p) + .55])], lambda s: .0085 * g * (1 - s), 1 if i % 3 else 2, 3)
    for j in range(4):
        q = mod(x.t * .045 + j / 4, 1)
        S.ring(add(x.T, [0, 0, 2.7 * (1 - q) + .02]), [0, 0, 1], R * (1.2 - .2 * q), .011 * g * sin(q * pi), 1 + j % 2, 3, 0, 6.283, 54)


def i_clock(S, x, R=1.1, D=84, back=0):
    if x.a > D:
        return
    g = (1 - (1 - min(1, x.a / 10)) ** 3) * sm((D - x.a) / 8)
    o = add(x.T, [.55, 0, 1.25])
    P = lambda a, q: add(o, [0, R * q * g * sin(a), R * q * g * cos(a)])
    for j in range(3):
        S.ring(o, [1, 0, 0], R * g * [1, .93, .50][j], [.011, .005, .005][j] * g, [0, 1, 2][j], 2.8, 0, 6.283, 64)
    for i in range(12):
        a = i * .5236
        S.path([P(a, .80), P(a, .90)], (.012 if i % 3 == 0 else .006) * g, 1 if i % 3 else 0, 2.6)
    f = -x.a * .55 if back else (x.a * .35 if x.a < 8 else 2.8 + .02 * sin(x.t * 1.5))
    S.path([P(f, -.10), P(f, .35), P(f, .78)], lambda s: .015 * g * (1 - .6 * s), 2, 2.8)
    S.path([P(f / 12 + 1, -.08), P(f / 12 + 1, .28), P(f / 12 + 1, .48)], lambda s: .021 * g * (1 - .6 * s), 1, 2.8)


def i_dust(S, x, n=60, R=1.1, D=70, up=0):
    if x.a > D + 14:
        return
    for i in range(n):
        Q = Rng(x.seed * 167 + i)
        o = pol(x.T, R * sqrt(Q.r()), Q.u(0, 6.283), Q.u(.1, 2.3) + (.012 * x.a if up else 0))
        g = sm(x.a / 5) * (sm((D - x.a) / 14) if up else 1)
        if not up and x.a > D:
            o[2] = max(.01, o[2] - .012 * (x.a - D) ** 2)
        S.octa(o, .015 * g * (1 + .4 * sin(x.t * .3 + i)) if up else .017 * g, i, .0030, 1 + i % 2)


def gear(S, o, u, v, R, n, r, c, a0):
    P = lambda a, q: fr(o, u, v, R * q * cos(a + a0), R * q * sin(a + a0))
    for i in range(n):
        a = i * 6.283 / n
        w = 6.283 / n
        S.path([P(a, .82), P(a + w * .25, .82), P(a + w * .32, 1), P(a + w * .68, 1), P(a + w * .75, .82), P(a + w, .82)], r, c, 2.6)
    S.line(20, lambda s: P(s * 6.283, .45), r, c, 2.6)
    for i in range(4):
        S.path([P(i * 1.571, .45), P(i * 1.571, .82)], r, c, 2.6)


def i_gears(S, x, D=80):
    if x.a > D:
        return
    g = env(x.a, D, 8, 10)
    a = min(x.a, 9) * .08 + max(0, x.a - 66) * .08
    G = [[-1.02, 1.95, .34, 12, 1], [1.08, 1.85, .42, 14, -1], [-.98, .55, .28, 10, -1], [1.10, .62, .30, 11, 1]]
    for i in range(4):
        q = G[i]
        gear(S, add(x.T, [.45, q[0], q[1]]), [0, 1, 0], [0, 0, 1], q[2] * g, q[3], .0070 * g, 1 + i % 2, a * q[4] * 3)


def i_hole(S, x, R=.42, D=62):
    if x.a > D:
        return
    g = (1 - (1 - min(1, x.a / 9)) ** 3) * sm((D - x.a) / 5)
    if g < .01:
        return
    o = [x.T[0] + .12, .1, 1.45]
    d = norm([-.30, -.34, 1])
    u = side(d)
    v = cross(d, u)
    S.ring(o, norm([-1, -1.1, .2]), R * g, .017 * g, 0, 3.2, 0, 6.283, 54)
    for i in range(40):
        Q = Rng(x.seed * 173 + i)
        q = R * Q.u(1.2, 3.0) * g
        a = Q.u(0, 6.283) + x.t * .55 / (q / R / g + .1) ** 1.1
        S.line(16, lambda s: fr(o, u, v, q * (1 - .08 * s) * cos(a + s * 1.5), q * (1 - .08 * s) * sin(a + s * 1.5)), lambda s: .013 * g * sin(s * pi), 0 if q < R * 1.6 else (1 if i % 3 else 2), 2.8)
    for i in range(26):
        Q = Rng(x.seed * 179 + i)
        p = mod(Q.r() + x.t * Q.u(.03, .05), 1)
        e = Q.d()
        f = norm(cross(e, d))
        S.line(8, lambda s: fr(o, e, f, 1.9 * (1 - clamp(p - .15 * s)) ** 1.4 * cos(clamp(p - .15 * s) * 4) + R * .3, 1.9 * (1 - clamp(p - .15 * s)) ** 1.4 * sin(clamp(p - .15 * s) * 4)), lambda s: .0065 * g * (1 - s) * sin(p * pi), 2, 3)


def i_portal(S, x, R=1.1, D=84):
    if x.a > D:
        return
    g = (1 - (1 - min(1, x.a / 13)) ** 3) * sm((D - x.a) / 9)
    o = add(x.T, [.50, 0, 1.22])
    P = lambda a, q: add(o, [.0, R * .82 * q * g * cos(a), R * q * g * sin(a)])
    for i in range(18):
        Q = Rng(x.seed * 181 + i)
        a = Q.u(0, 6.283) - x.t * Q.u(.10, .20)
        S.line(22, lambda s: P(a + s * 1.9, 1 + .08 * vn(s * 5 + x.t * .2, i) + .05 * s), lambda s: .017 * g * sin(s * pi), 0 if i % 4 == 0 else 1 + i % 2, 2.8)
    for i in range(12):
        a0 = i * .5236 + x.t * .07
        S.line(22, lambda s: add(P(a0 + 2.6 * (1 - s), .95 * s), [.35 * (1 - s), 0, 0]), lambda s: .009 * g * s, 5 if i % 2 else 2, 2.8)
    for i in range(24):
        Q = Rng(x.seed + i * 5 + x.j * 3)
        a = Q.u(0, 6.283)
        S.path([P(a, 1.02), P(a - .16, 1.10 + .22 * Q.r())], lambda s: .006 * g * (1 - s), 1, 3)


def i_inrush(S, x, n=60, D=78):
    if x.a > D:
        return
    g = env(x.a, D, 6, 10)
    o = add(x.T, [.50, 0, 1.22])
    for i in range(n):
        Q = Rng(x.seed * 191 + i)
        p = mod(Q.r() + x.t * Q.u(.02, .045), 1)
        s0 = add(o, [-Q.u(.6, 1.7), Q.u(-1.3, 1.3), Q.u(-1.1, 1.1)])
        S.line(6, lambda s: lerp(s0, o, clamp(p - .12 * s) ** 1.8), lambda s: .0055 * g * (1 - s) * sin(p * pi), 1 + i % 2, 3)


def i_echo(S, x, n=5, D=76):
    if x.a > D:
        return
    g = env(x.a, D, 6, 12)
    for i in range(n):
        q = i + 1
        skel(S, x, q * 5 - 2, [.10 * q * (1 + .1 * sin(x.t * .2)), .09 * q * (1 if i % 2 else -1), 0], .0068 * g * (1 - .14 * q), 1 + i % 2)


def i_zzz(S, x, n=9, D=98):
    for i in range(n):
        a = x.a - 14 - i * 10
        if a > 0 and a < 40:
            p = a / 40
            z = .05 + .10 * p
            o = add(x.tpl(0, 'head', 0, .2, 0), [-.05 - .30 * p + .08 * sin(a * .15), -.1, .12 + .95 * p])
            g = sin(p * pi) ** .5
            S.path([add(o, [-z, 0, z]), add(o, [z, 0, z]), add(o, [-z, 0, -z]), add(o, [z, 0, -z])], .010 * g, 2 if i % 2 else 1, 2.6)


def i_moon(S, x, D=96):
    if x.a > D:
        return
    g = env(x.a, D, 16, 14)
    o = add(x.T, [.35, .5, 2.35 + .05 * sin(x.t * .05)])
    S.line(30, lambda s: add(o, [.36 * g * cos(.9 + s * 4.5), 0, .36 * g * sin(.9 + s * 4.5)]), .012 * g, 2, 3)
    S.line(26, lambda s: add(o, [.10 * g + .30 * g * cos(1.05 + s * 4.2), 0, .06 * g + .30 * g * sin(1.05 + s * 4.2)]), .008 * g, 2, 3)
    for i in range(9):
        Q = Rng(i * 9 + 2)
        star(S, add(o, [Q.u(-1.3, 1.1), Q.u(-.2, .4), Q.u(-.5, .6)]), .08 * g * (.6 + .4 * sin(x.t * .15 + i)), 0, .006, 1)


def i_hypno(S, x, R=.95, D=84):
    if x.a > D:
        return
    g = env(x.a, D, 10, 10)
    o = add(x.T, [.50, 0, 1.28])
    for j in range(3):
        S.line(90, lambda s: add(o, [-.25 * (1 - s), R * g * s * cos(s * 15 - x.t * .22 + j * 2.094), R * g * s * sin(s * 15 - x.t * .22 + j * 2.094)]), lambda s: .016 * g * (.25 + s), [0, 1, 2][j], 2.5)


def i_maw(S, x, R=1.05, D=76):
    if x.a > D:
        return
    g = env(x.a, D, 8, 10)
    o = add(x.T, [.35, 0, 1.15])
    op = .42 + .34 * abs(sin(x.a * .11))
    for q in range(2):
        w = 1 - 2 * q
        J = lambda s: add(o, [-.75 * sin(s * pi) * g, R * .95 * (s * 2 - 1) * g, w * (op * R * (.35 + .75 * sin(s * pi))) * g])
        S.line(36, J, .022 * g, 1, 2.4)
        S.line(36, lambda s: add(J(s), [.05, 0, w * .10]), .010 * g, 2, 2.6)
        for i in range(11):
            s = (i + .7) / 11.4
            p = J(s)
            z = (.20 + .12 * (i % 2)) * g
            S.path([add(p, [0, -.045, 0]), add(p, [-.03, 0, -w * z]), add(p, [0, .045, 0])], .0085 * g, 0, 2.6)


def i_hearts(S, x, n=16, D=78):
    for i in range(n):
        Q = Rng(x.seed * 193 + i)
        a = x.a - i * D / n * .8
        if a > 0 and a < 40:
            p = a / 40
            heart(S, pol(x.T, Q.u(.25, .85), Q.u(0, 6.283) + .3 * sin(a * .1), .5 + 1.9 * p), Q.u(.04, .11) * sin(p * pi) ** .4, a * .09 + i, .0055, 1 if i % 3 else (0 if i % 2 else 2))


def i_squeeze(S, x, n=8, D=40):
    if x.a > D:
        return
    for i in range(n):
        q = mod(x.a * .055 + i / n, 1)
        S.ring([x.T[0], x.T[1], .10 + 1.6 * x.sc * (i + .5) / n], [.1 * sin(i), .1 * cos(i), 1], (1.15 * (1 - q) + .10) * (.35 + .65 * x.sc), .009 * sin(q * pi), 1 + i % 2, 3.2, 0, 6.283, 44)


def i_beats(S, x, R=1.5, D=84):
    if x.a > D:
        return
    g = env(x.a, D, 6, 10)
    b = floor((x.a + 5) / 9)
    q = mod(x.a + 5, 9) / 9
    for i in range(-3, 4):
        for j in range(-3, 4):
            h = hash1(i * 7 + j * 13 + b * 29, 3)
            if h > .0:
                o = add(x.T, [i * .40, j * .40, .012])
                z = .18 * g
                S.path([add(o, [-z, -z, 0]), add(o, [z, -z, 0]), add(o, [z, z, 0]), add(o, [-z, z, 0]), add(o, [-z, -z, 0])], .0085 * (1 - .7 * q) * g, 10 + floor(mod(h * 50, 7)), 2.8)
    S.ring(add(x.T, [0, 0, .02]), [0, 0, 1], R * q ** .6 + .05, .015 * (1 - q) * g, 0, 3, 0, 6.283, 60)


def i_notes(S, x, n=13, D=84):
    for i in range(n):
        Q = Rng(x.seed * 197 + i)
        a = x.a - i * D / n * .85
        if a > 0 and a < 36:
            p = a / 36
            note(S, pol(x.T, .55 + .35 * Q.r(), i * 2.4 + a * .04, .5 + 1.8 * p + .05 * sin(a * .7)), Q.u(.09, .16) * sin(p * pi) ** .4, .0065, 10 + i % 7, i % 3 == 0)


def i_spot(S, x, D=84):
    if x.a > D:
        return
    g = env(x.a, D, 8, 10)
    o = add(x.T, [0, 0, 3.7])
    S.octa(o, .20 * g, x.t * .12, .008, 0)
    S.ring(o, [0, 0, 1], .17 * g, .006, 2, 3, 0, 6.283, 24)
    for i in range(10):
        a = i * .628 + x.t * .05
        S.path([o, pol(x.T, 1.25 + .4 * sin(x.t * .09 + i), a, .02)], lambda s: (.006 + .045 * s) * g, 4 if i % 2 else 5, 1.5)
### END
