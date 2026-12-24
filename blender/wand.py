"""글룸스파이어(흑가시 나선) – 오리지널 마법지팡이 고정밀 모델.

로컬 +Z = 폼멜 → 지팡이 끝.  단위 m,  전체 길이 약 0.45 m.
구성: 수정 폼멜 · 4갈래 은 발톱 · 세 가닥 꼬임 손잡이(안쪽 수정 심) · 가시 왕관 칼라
      · 비틀린 5각 흑단 몸통 + 나선 마력 홈 · 생가시 · 은 페룰 · 수정 촉
"""
import math
import numpy as np
import bpy
from geo import Geo, norm, smooth, vnoise, fbm, catmull, sweep, lathe, ball

LENGTH = 0.452
GRIP_Z = 0.100          # 손이 쥐는 중심
WOOD, SILVER, CRYSTAL, VEIN = range(4)


def wood_color(p, axis_scale=(420, 420, 26), cavity=0):
    """결을 따라 흐르는 흑자단 색."""
    g = fbm(p * np.array(axis_scale), 4, 5)
    line = smooth((vnoise(p * np.array(axis_scale) * 2.3, 9) + 0.15) * 1.6)
    a = np.array([0.030, 0.016, 0.022])
    b = np.array([0.150, 0.062, 0.048])
    t = np.clip(0.42 + g * 0.9, 0, 1) * (0.55 + 0.45 * line)
    t = t * (1 - np.clip(cavity, 0, 1))
    return a + (b - a) * t[..., None]


def build_wand(name, mats, detail=1.0, collection=None):
    G = Geo()
    D = lambda n, lo=8: max(lo, int(n * detail))
    silver = (0.78, 0.79, 0.84)

    # --- 폼멜: 바닥 장식 + 깎은 수정 + 은 발톱 4개 -------------------------
    G.grid(lathe([(-0.006, 0.0003), (-0.0045, 0.0026), (-0.0015, 0.0034), (0.0005, 0.0022), (0.0025, 0.0052),
                  (0.0042, 0.0070), (0.0056, 0.0062), (0.0066, 0.0035)], D(72, 24), D(60, 20)), silver, SILVER)
    # 7면 쌍뿔 수정 (평면 셰이딩)
    rings = [(0.0045, 0.0018), (0.0125, 0.0092), (0.0245, 0.0104), (0.0360, 0.0070), (0.0435, 0.0020)]
    rows = []
    for k, (z, r) in enumerate(rings):
        a = np.linspace(0, 2 * math.pi, 7, endpoint=False) + k * math.pi / 7
        rows.append(np.stack([r * np.cos(a), r * np.sin(a), np.full(7, z)], -1))
    cr = np.array(rows)
    v = cr.reshape(-1, 3)
    tris = []
    for k in range(len(rings) - 1):
        for j in range(7):
            a0, a1 = k * 7 + j, k * 7 + (j + 1) % 7
            b0, b1 = (k + 1) * 7 + j, (k + 1) * 7 + (j + 1) % 7
            if k % 1 == 0:
                tris += [(a0, a1, b0), (a1, b1, b0)]
    tris += [(0, j + 1, j) for j in range(1, 6)] + [(28, 28 + j, 28 + j + 1) for j in range(1, 6)]
    G.add(v, [np.array(tris)], (0.55, 0.45, 0.8), CRYSTAL, flat=True)
    for k in range(4):
        ang = k * math.pi / 2 + 0.4
        key = []
        for t, r, tw in [(0.002, 0.0050, 0), (0.008, 0.0112, .10), (0.018, 0.0142, .28), (0.030, 0.0132, .50),
                         (0.040, 0.0095, .70), (0.048, 0.0082, .82)]:
            key.append((r * math.cos(ang + tw), r * math.sin(ang + tw), t))
        P = catmull(key, D(90, 24))
        s = np.linspace(0, 1, len(P))
        rad = 0.0013 + 0.0009 * np.sin(s * math.pi) ** 2 + 0.00025 * np.sin(s * 46)
        G.grid(sweep(P, rad, D(24, 8)), silver, SILVER)

    # --- 폼멜 링 ----------------------------------------------------------
    G.grid(lathe([(0.0430, 0.0075), (0.0438, 0.0102), (0.0452, 0.0108), (0.0462, 0.0096), (0.0472, 0.0122),
                  (0.0490, 0.0130), (0.0508, 0.0122), (0.0518, 0.0098), (0.0530, 0.0104), (0.0540, 0.0090)],
                 D(120, 32), D(110, 30)), silver, SILVER)

    # --- 손잡이: 세 가닥 나무 꼬임 + 안쪽 수정 심 ----------------------------
    z0, z1 = 0.050, 0.1458
    nv, nu = D(900, 90), D(72, 14)
    t = np.linspace(0, 1, nv)
    swell = 1 + 0.17 * np.sin(t * math.pi) ** 1.5 - 0.10 * smooth((t - 0.8) / 0.2)
    for k in range(3):
        a = 2 * math.pi * (k / 3 + 1.55 * t)
        R = 0.0066 * swell
        path = np.stack([R * np.cos(a), R * np.sin(a), z0 + (z1 - z0) * t], -1)
        P = sweep(path, 0.0064 * swell, nu)
        # 나뭇결: 가닥을 따라 흐르는 능선
        u = np.linspace(0, 2 * math.pi, nu, endpoint=False)
        q = np.stack(np.broadcast_arrays(np.cos(u)[None] * 5 + k * 9, np.sin(u)[None] * 5, t[:, None] * 26), -1)
        ridge = 1 - np.abs(fbm(q, 4, 31 + k)) * 2.2
        scar = np.clip(vnoise(q * np.array([.5, .5, .35]), 77 + k) - .45, 0, 1)
        d = 0.00042 * (ridge - .6) - 0.0013 * scar
        P = P + norm(P - path[:, None]) * d[..., None]
        cav = np.clip(-(ridge - .55) * 1.3, 0, .8) + scar * 1.2
        G.grid(P, wood_color(q * 0.02, (60, 60, 20), cav), WOOD)
    G.grid(lathe([(z0, 0.0040), (0.075, 0.0052), (0.100, 0.0056), (0.13, 0.0050), (z1, 0.0040)], D(40, 12), D(60, 12)),
           (.6, .4, .9), VEIN)

    # --- 칼라: 층진 은 고리 + 구슬 + 가시 왕관 ------------------------------
    nu = D(160, 40)
    C = lathe([(0.1440, 0.0092), (0.1450, 0.0124), (0.1466, 0.0132), (0.1480, 0.0120), (0.1488, 0.0104),
               (0.1500, 0.0100), (0.1530, 0.0102), (0.1560, 0.0100), (0.1570, 0.0108), (0.1582, 0.0128),
               (0.1600, 0.0136), (0.1616, 0.0126), (0.1628, 0.0100), (0.1650, 0.0088), (0.1690, 0.0082)],
              nu, D(260, 50))
    ang = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    band = np.exp(-((C[..., 2] - 0.1545) / 0.0016) ** 2)       # 음각 마름모 문양 띠
    cut = band * (np.abs(((ang * 9 / math.pi) % 2 - 1))[None] > .5 + 160 * np.abs(C[..., 2] - 0.1545))
    C[..., :2] *= (1 - 0.055 * cut)[..., None]
    G.grid(C, np.array(silver) * (1 - 0.55 * cut)[..., None], SILVER)
    for k in range(18):
        a = 2 * math.pi * k / 18
        for z, r in ((0.1489, 0.0113), (0.1573, 0.0116)):
            G.grid(ball((r * math.cos(a), r * math.sin(a), z), 0.00115, D(16, 8), D(12, 6)), silver, SILVER)
    for k in range(8):                                         # 몸통을 감싸 오르는 가시 왕관
        a0, big = 2 * math.pi * k / 8, k % 2 == 0
        h = 0.030 if big else 0.019
        key = [(r, z, tw) for r, z, tw in [(0.0100, 0.1590, 0), (0.0142, 0.1590 + h * .28, .10),
                                           (0.0136, 0.1590 + h * .55, .24), (0.0106, 0.1590 + h * .8, .40),
                                           (0.0112, 0.1590 + h, .52)]]
        P = catmull([(r * math.cos(a0 + w), r * math.sin(a0 + w), z) for r, z, w in key], D(70, 16))
        s = np.linspace(0, 1, len(P))
        G.grid(sweep(P, (0.0021 if big else 0.0016) * (1 - s) ** .75 + 0.00006, D(20, 8)), silver, SILVER)

    # --- 몸통: 비틀린 오각 단면 + 나선 홈 + 마디 ----------------------------
    z0, z1 = 0.160, 0.428
    nv, nu = D(1500, 160), D(144, 24)
    t = np.linspace(0, 1, nv)[:, None]
    z = z0 + (z1 - z0) * t
    a = np.linspace(0, 2 * math.pi, nu, endpoint=False)[None]
    r0 = lambda t: 0.0084 * (1 - t) ** 1.15 + 0.0031 * t + 0.0009 * np.exp(-(t / .06) ** 2)
    spiral = lambda t: 2 * math.pi * (4.2 * t ** 0.85)
    bend = lambda t: np.stack([0.0022 * np.sin(t * 5.1), 0.0018 * np.sin(t * 3.7 + 1) - .0015], -1) * smooth(t * 4)[..., None] \
        * smooth((1 - t) * 6)[..., None]
    knots = [(0.10, 0.6), (0.235, 2.7), (0.37, 4.6), (0.53, .9), (0.70, 3.3)]
    da = (a - spiral(t) + math.pi) % (2 * math.pi) - math.pi
    groove = np.exp(-(da / 0.30) ** 2)
    q = np.stack(np.broadcast_arrays(np.cos(a - 2 * t) * 4, np.sin(a - 2 * t) * 4, t * 60), -1)
    ridge = 1 - np.abs(fbm(q, 5, 3)) * 2.4
    pit = np.clip(vnoise(q * np.array([.9, .9, .5]), 12) - .5, 0, 1)
    rr = r0(t) * (1 + 0.055 * np.cos(5 * (a - 5 * t)) - 0.17 * groove) + 0.00028 * (ridge - .6) - .0010 * pit * r0(t) / .008
    for kt, ka in knots:
        dk = (a - ka + math.pi) % (2 * math.pi) - math.pi
        rr = rr + 0.0013 * (1 - kt * .5) * np.exp(-((t - kt) / .018) ** 2 - (dk / .8) ** 2) \
            + 0.0004 * np.exp(-((t - kt) / .012) ** 2)
    P = np.stack(np.broadcast_arrays(rr * np.cos(a), rr * np.sin(a), z), -1)
    P[..., :2] += bend(t[:, 0])[:, None]
    G.grid(P, wood_color(q * .02, (55, 55, 22), np.clip(groove * .7 + (0.5 - ridge) * .8 + pit, 0, .9)), WOOD)
    # 홈에 박힌 마력 심
    tv = np.linspace(0.015, 0.985, D(1400, 200))
    rv = r0(tv) * 0.885
    path = np.stack([rv * np.cos(spiral(tv)), rv * np.sin(spiral(tv)), z0 + (z1 - z0) * tv], -1)
    path[:, :2] += bend(tv)
    G.grid(sweep(path, 0.00085 * (1 - .45 * tv), D(12, 6)), (.6, .4, .9), VEIN)
    # 생가시
    for kt, ka in knots:
        R = float(r0(np.array(kt)))
        n = np.array([math.cos(ka), math.sin(ka), 0])
        side = np.array([-math.sin(ka), math.cos(ka), 0])
        b = np.append(bend(np.array([kt]))[0], z0 + (z1 - z0) * kt)
        L = 0.0125 * (1 - .45 * kt)
        P = catmull([b + n * (R * .55) - [0, 0, .001], b + n * (R + L * .22), b + n * (R + L * .55) + [0, 0, L * .22],
                     b + n * (R + L * .8) + [0, 0, L * .62] + side * L * .1], D(60, 14))
        s = np.linspace(0, 1, len(P))
        rad = 0.0034 * (1 - .4 * kt) * (1 - s) ** 1.25 + .00005
        th = sweep(P, rad, D(28, 8))
        col = wood_color(th, (900, 900, 200)) * (1 - s[:, None, None] * .3) + np.array([.10, .07, .06]) * s[:, None, None] ** 3
        G.grid(th, col, WOOD)

    # --- 은 띠 / 페룰 / 수정 촉 --------------------------------------------
    for zz, tt in ((0.262, (0.262 - z0) / (z1 - z0)), (0.352, (0.352 - z0) / (z1 - z0))):
        R = float(r0(np.array(tt))) * 1.06
        b = lathe([(zz - .0030, R * .9), (zz - .0026, R * 1.12), (zz - .0014, R * 1.17), (zz - .0006, R * 1.06),
                   (zz + .0006, R * 1.06), (zz + .0014, R * 1.17), (zz + .0026, R * 1.12), (zz + .0030, R * .9)],
                  D(90, 24), D(48, 16))
        b[..., :2] += bend(np.array([tt]))[0]
        G.grid(b, silver, SILVER)
    G.grid(lathe([(0.4205, 0.0028), (0.4212, 0.0041), (0.4228, 0.0044), (0.4240, 0.0037), (0.4275, 0.0036),
                  (0.4290, 0.0043), (0.4302, 0.0040), (0.4310, 0.0026)], D(72, 20), D(60, 18)), silver, SILVER)
    for k in range(3):
        a0 = 2 * math.pi * k / 3
        P = catmull([(.0034 * math.cos(a0), .0034 * math.sin(a0), .4285), (.0044 * math.cos(a0 + .3), .0044 * math.sin(a0 + .3), .4335),
                     (.0024 * math.cos(a0 + .7), .0024 * math.sin(a0 + .7), .4400)], D(40, 10))
        G.grid(sweep(P, .0009 * (1 - np.linspace(0, 1, len(P))) ** .7 + .00005, D(14, 6)), silver, SILVER)
    tip = []
    for k, (zz, r) in enumerate([(0.4295, .0016), (0.4350, .0029), (0.4400, .0024), (LENGTH, .00008)]):
        aa = np.linspace(0, 2 * math.pi, 6, endpoint=False) + k * .25
        tip.append(np.stack([r * np.cos(aa), r * np.sin(aa), np.full(6, zz)], -1))
    G.grid(np.array(tip), (0.6, 0.5, 0.9), CRYSTAL, flat=True)

    ob = G.build(name, mats, collection)
    return ob
