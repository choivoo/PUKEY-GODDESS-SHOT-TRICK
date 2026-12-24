"""지팡이 35종 – 폼멜 · 손잡이 · 칼라 · 몸통 · 촉 부품을 조합하는 절차적 생성기.

로컬 +Z = 폼멜 → 끝.  쥐는 중심 z=0.100, 손잡이 0.050–0.146, 칼라 0.146–0.166, 몸통 0.160–0.428, 끝 0.452
1번 「글룸스파이어」는 wand.py 의 원본 고정밀 모델을 그대로 쓴다.
"""
import math
import numpy as np
from geo import Geo, norm, smooth, vnoise, fbm, catmull, sweep, lathe, ball, round_ends
import wand as W0

BODY, METAL, CRYSTAL, VEIN = range(4)
LENGTH, GRIP_Z = W0.LENGTH, W0.GRIP_Z
Z0, Z1 = 0.050, 0.146
S0, S1 = 0.160, 0.428
PI2 = 2 * math.pi


def C(h):
    """#rrggbb → 선형 RGB"""
    v = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)


# id, 이름, 부제, 특징, 폼멜, 손잡이, 칼라, 몸통, 촉, (몸통색1, 몸통색2, 금속, 마력), 몸통질감
SPECS = [
    ('gloamspire', '글룸스파이어', '흑가시 나선', '세 가닥 흑단 꼬임과 은가시 왕관', 'claw', 'braid', 'crown', 'thorn', 'shard', ('#2a1a20', '#6b3d34', '#e2e3ea', '#7a4dff'), 'wood'),
    ('emberroot', '엠버루트', '불씨 뿌리', '갈라진 숯 껍질 틈으로 용암이 흐른다', 'flame', 'bark', 'claws', 'cracked', 'flame', ('#17100d', '#4a2415', '#a5613a', '#ff5a14'), 'wood'),
    ('frostneedle', '프로스트니들', '서리 바늘', '투명한 얼음 기둥이 층층이 자란 몸통', 'snow', 'facet', 'icicles', 'icicle', 'needle', ('#a9d4ee', '#eaf7ff', '#dfe8f2', '#62c8ff'), 'ice'),
    ('stormcoil', '스톰코일', '폭풍 권선', '구리 코일이 감긴 유리관 속 번개', 'coil', 'ribs', 'gear', 'coil', 'fork', ('#1c2230', '#3a4a66', '#d98a4e', '#5fa8ff'), 'lacquer'),
    ('verdantcrook', '버던트크룩', '새순 지팡이', '잎이 돋고 덩굴이 감아 오른 생목', 'leaf', 'vine', 'leaves', 'sprout', 'bud', ('#4a3a1e', '#8a7038', '#a7b86a', '#7dff5a'), 'wood'),
    ('tidecaller', '타이드콜러', '파도 부름', '물결치는 청록 몸통과 진주 폼멜', 'pearl', 'scales', 'wave', 'wavy', 'drop', ('#0b4a57', '#2f9aa0', '#d9e6e6', '#38f0e0'), 'lacquer'),
    ('sunlance', '선랜스', '태양창', '햇살 바퀴 폼멜과 곧은 금빛 창대', 'sun', 'flute', 'rays', 'square', 'spear', ('#f1e3bd', '#d3a94d', '#ffc84a', '#ffd23c'), 'lacquer'),
    ('moonsickle', '문시클', '초승달 낫', '초승달 두 개가 맞물린 은백 지팡이', 'moon', 'wrap', 'crescent', 'smooth', 'moon', ('#232a48', '#59648f', '#eef1ff', '#bcd0ff'), 'lacquer'),
    ('gearwright', '기어라이트', '태엽 장인', '톱니와 망원 황동관으로 된 기계 지팡이', 'gear', 'pipes', 'gear', 'telescope', 'lens', ('#5b3a1c', '#8a5c2c', '#e0a94c', '#ffb04a'), 'metal'),
    ('serpentine', '서펀틴', '뱀 비늘', '비늘 덮인 몸이 심재를 감고 오른다', 'coilsnake', 'scales', 'ring', 'serpent', 'fang', ('#143524', '#3f8a4e', '#c9b45a', '#a8ff3c'), 'scale'),
    ('bloodthistle', '블러드시슬', '핏빛 엉겅퀴', '바늘 가시가 촘촘한 진홍 꽃 폼멜', 'thistle', 'wrap', 'spikes', 'bramble', 'needle', ('#3a0c14', '#8a1c2a', '#c8a2a2', '#ff2440'), 'wood'),
    ('astrolabe', '아스트롤라베', '별 측량기', '겹고리 천구의가 폼멜에서 돈다', 'astro', 'facet', 'halo', 'constell', 'star', ('#0d1536', '#2c3c7c', '#e6c36a', '#9fb8ff'), 'lacquer'),
    ('papercrane', '페이퍼크레인', '종이학', '접은 종이 날개와 각진 주름 몸통', 'crane', 'fold', 'wings', 'fold', 'spear', ('#f3efe6', '#d8432f', '#d8432f', '#ff8f70'), 'matte'),
    ('coralreef', '코랄리프', '산호 가지', '가지를 친 분홍 산호와 기포', 'coral', 'bumps', 'leaves', 'coral', 'bud', ('#e8605a', '#ffb09a', '#ffe6d6', '#5ff0ff'), 'matte'),
    ('obsidianshard', '옵시디언샤드', '흑요석 파편', '깨진 흑요석 조각이 빛의 심 위에 떠 있다', 'shardball', 'facet', 'claws', 'floating', 'shard', ('#08080c', '#23232e', '#55576a', '#ff3b6b'), 'glass'),
    ('bamboosage', '뱀부세이지', '죽림 현자', '마디진 대나무와 매듭 술', 'tassel', 'bamboo', 'cord', 'bamboo', 'cut', ('#7a8a34', '#c9cf74', '#b3262a', '#c8ff70'), 'lacquer'),
    ('phoenixquill', '피닉스퀼', '불새 깃', '몸통 전체가 한 장의 깃털', 'featherfan', 'flute', 'wings', 'quill', 'nib', ('#b32b12', '#ff9a2e', '#ffd27a', '#ffae2b'), 'matte'),
    ('voidprism', '보이드프리즘', '공허 분광', '속이 빈 삼각 격자 안에 떠 있는 마력 심', 'void', 'lattice', 'halo', 'lattice', 'prism', ('#191326', '#3b2c66', '#8c7fc4', '#c04dff'), 'metal'),
    ('honeycomb', '허니콤', '벌집 여왕', '육각 벌집과 흐르는 꿀', 'hive', 'hex', 'drip', 'hex', 'drop', ('#8a4d0c', '#f0a92a', '#ffd86a', '#ffb800'), 'lacquer'),
    ('clockhand', '클록핸드', '시침', '시곗바늘 몸통과 문자판 폼멜', 'clock', 'ribs', 'ring', 'clockhand', 'hand', ('#151515', '#3c3c40', '#d9d2c0', '#5cf0c0'), 'metal'),
    ('mistlantern', '미스트랜턴', '안개 등불', '새장 등불 속에 도깨비불이 산다', 'lantern', 'wrap', 'cord', 'smooth', 'bud', ('#33413c', '#6f867a', '#8fa39a', '#9dffcf'), 'wood'),
    ('dragonspine', '드래곤스파인', '용등 지느러미', '등지느러미 판이 한 줄로 솟았다', 'talon', 'scales', 'horns', 'spine', 'fang', ('#3c1230', '#8b2f5a', '#d8b98a', '#ff5ad0'), 'scale'),
    ('heartglass', '하트글라스', '유리 심장', '금 간 유리 심장과 리본 손잡이', 'heart', 'ribbon', 'petals', 'twistglass', 'drop', ('#ff9ec4', '#ffe1ec', '#ffe9f2', '#ff4f9a'), 'glass'),
    ('ravenlock', '레이븐록', '까마귀 열쇠', '열쇠 머리 폼멜과 열쇠 이빨 끝', 'key', 'facet', 'ring', 'square', 'keybit', ('#121318', '#2f323c', '#9aa2b4', '#4d8bff'), 'metal'),
    ('mushroomkin', '머시룸킨', '버섯 요정', '발광 버섯이 옹기종기 자란다', 'mushroom', 'bark', 'mushrooms', 'mossy', 'bud', ('#3f2c22', '#7d6148', '#e7d9c4', '#5affc8'), 'wood'),
    ('inkbrush', '잉크브러시', '먹붓', '붓털 끝이 살아 있는 서예 붓', 'jade', 'bamboo', 'cord', 'smooth', 'brush', ('#3b1210', '#7d2620', '#4fae86', '#dfe6ff'), 'lacquer'),
    ('trinityfork', '트리니티포크', '삼지 갈래', '끝이 세 갈래로 갈라져 빛을 문다', 'trefoil', 'braid', 'waveguard', 'fork3', 'none', ('#123a4a', '#2c7f8c', '#cfd9dc', '#46ffd5'), 'metal'),
    ('sakurabough', '사쿠라바우', '벚가지', '꽃 핀 가지, 시전하면 꽃이 진다', 'blossom', 'bark', 'petals', 'blossom', 'bud', ('#3a2320', '#7a4a3e', '#ffd9e4', '#ff9cc2'), 'wood'),
    ('opalwave', '오팔웨이브', '오팔 소용돌이', '무지갯빛 두 줄기가 서로를 감는다', 'opal', 'swirl', 'halo', 'double', 'pearl', ('#cfe8ea', '#f3d3ea', '#f4f4ff', '#a0fff0'), 'glass'),
    ('ironvow', '아이언바우', '강철 서약', '쇠사슬을 감은 전투용 철봉', 'mace', 'chain', 'spikes', 'hexbar', 'spear', ('#24272c', '#50565f', '#aeb6c0', '#ff7a2e'), 'metal'),
    ('sandglass', '샌드글라스', '모래시계', '폼멜 모래시계에서 금모래가 흐른다', 'hourglass', 'flute', 'rays', 'dune', 'needle', ('#b98a4a', '#efd49a', '#e6b85a', '#ffe07a'), 'matte'),
    ('spidersilk', '스파이더실크', '거미줄', '거미줄이 걸린 검은 다리 여덟', 'spider', 'wrap', 'legs', 'webbed', 'needle', ('#120f14', '#3a2f44', '#d9d6e6', '#d9b8ff'), 'lacquer'),
    ('harlequin', '할리퀸', '광대 마름모', '색 마름모와 방울 달린 익살 지팡이', 'jester', 'check', 'bells', 'candy', 'star', ('#6a1fb0', '#ffcf3a', '#ffd86a', '#ff4df0'), 'lacquer'),
    ('eyewarden', '아이워든', '감시자의 눈', '따라보는 눈동자와 눈꺼풀 칼라', 'eye', 'ribs', 'lids', 'eyes', 'lens', ('#2b1b3a', '#5f3f7a', '#cbb0e6', '#ffe14d'), 'lacquer'),
    ('auroraspire', '오로라스파이어', '극광 첨탑', '다섯 개의 빛 띠가 나선 계단을 이룬다', 'crownorb', 'swirl', 'crown', 'aurora', 'shard', ('#0e1f2c', '#245a5e', '#dff5f0', '#4dffa6'), 'metal'),
]
KEYS = [s[0] for s in SPECS]


class B:
    """부품 빌더."""

    def __init__(self, spec, detail):
        self.G, self.d = Geo(), detail
        a, b, m, g = (C(x) for x in spec[9])
        self.c1, self.c2, self.m, self.g = a, b, m, g
        self.tex = spec[10]

    def n(self, x, lo=6):
        return max(lo, int(x * self.d))

    def col(self, P, tone=None, cav=0):
        """몸통색: 질감별 무늬."""
        P = np.asarray(P)
        k = {'wood': (420, 420, 30), 'lacquer': (60, 60, 14), 'scale': (300, 300, 300), 'ice': (120, 120, 60)}.get(self.tex, (90, 90, 60))
        g = .5 + 1.1 * fbm(P * np.array(k), 4, 5) if tone is None else np.broadcast_to(np.asarray(tone, float), P.shape[:-1])
        g = np.clip(g, 0, 1) * (1 - np.clip(cav, 0, 1))
        return self.c1 + (self.c2 - self.c1) * g[..., None]

    # --- 기본 도형
    def tube(self, keys, r, mat=METAL, nu=14, nv=40, color=None, taper=0.0, ends=.12):
        P = catmull(keys, self.n(nv, 10))
        s = np.linspace(0, 1, len(P))
        r = np.asarray(r(s) if callable(r) else r * (1 - taper * s) * round_ends(len(s), ends))
        S = sweep(P, r + 4e-5, self.n(nu, 6))
        self.G.grid(S, (self.m if mat == METAL else self.g if mat != BODY else self.col(S)) if color is None else color, mat)

    def lathe(self, prof, mat=METAL, nu=90, nv=60, color=None, off=(0, 0)):
        P = lathe(prof, self.n(nu, 16), self.n(nv, 12))
        P = P + np.array([off[0], off[1], 0])
        self.G.grid(P, (self.m if mat == METAL else self.g if mat != BODY else self.col(P)) if color is None else color, mat)

    def ball(self, c, r, mat=METAL, nu=28, color=None):
        P = ball(c, r, self.n(nu, 10), self.n(nu * .7, 8))
        self.G.grid(P, (self.m if mat == METAL else self.g if mat != BODY else self.col(P)) if color is None else color, mat)

    def gem(self, c, rings, sides=6, mat=CRYSTAL, axis=(0, 0, 1), color=None, twist=.5):
        """깎은 보석: rings=[(높이, 반경)]"""
        axis = norm(axis)
        u = norm(np.cross(axis, [.31, .95, .05]))
        v = np.cross(axis, u)
        R = []
        for k, (h, r) in enumerate(rings):
            a = np.linspace(0, PI2, sides, endpoint=False) + k * math.pi / sides * twist * 2
            R.append(np.asarray(c) + axis * h + r * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v))
        self.G.grid(np.array(R), self.g * .6 + .4 if color is None else color, mat, flat=True)

    def plate(self, pts, thick, normal=(0, 1, 0), mat=METAL, color=None, bulge=.35):
        """윤곽선 2D 판 → 볼록한 양면 판."""
        p = np.asarray(pts, float)
        n = norm(normal)
        c = p.mean(0)
        rows = [c + (p - c) * k + n * (thick * (bulge if k < .5 else z)) for k, z in ((.02, 1), (.55, .9), (.9, .5), (1, 0))]
        rows += [c + (p - c) * k - n * (thick * (bulge if k < .5 else z)) for k, z in ((.9, .5), (.55, .9), (.02, 1))]
        R = np.array(rows)
        if np.dot(np.cross(p[1] - p[0], c - p[0]), n) < 0:
            R = R[:, ::-1]
        R = R[::-1]
        self.G.grid(R, (self.m if mat == METAL else self.g if mat != BODY else self.col(R)) if color is None else color, mat, flat=len(p) < 14)

    def ring(self, c, R, r, normal=(0, 0, 1), mat=METAL, n=70, a0=0, a1=PI2, taper=False, color=None):
        nrm = norm(normal)
        u = norm(np.cross(nrm, [.21, .43, .87] if abs(nrm[2]) < .8 else [1, 0, 0]))
        v = np.cross(nrm, u)
        a = np.linspace(a0, a1, self.n(n, 18))
        P = np.asarray(c) + R * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v)
        rr = r * (np.sin(np.linspace(0, math.pi, len(a))) ** .7 + .02 if taper else np.ones(len(a)))
        S = sweep(P, rr, self.n(14, 6))
        self.G.grid(S, (self.m if mat == METAL else self.g if mat != BODY else self.col(S)) if color is None else color, mat, caps=a1 - a0 < PI2 - .01)

    def surf(self, z0, z1, fn, mat=BODY, nu=96, nv=600, tone=None, center=None):
        """fn(a, t) → 반경.  tone(a, t, r) → 0..1 색조."""
        t = np.linspace(0, 1, self.n(nv, 40))[:, None]
        a = np.linspace(0, PI2, self.n(nu, 16), endpoint=False)[None]
        r = np.broadcast_to(fn(a, t), (t.shape[0], a.shape[1]))
        P = np.stack([r * np.cos(a), r * np.sin(a), np.broadcast_to(z0 + (z1 - z0) * t, r.shape)], -1)
        if center:
            P[..., :2] += center(t[:, 0])[:, None]
        tn = None if tone is None else np.broadcast_to(tone(a, t), r.shape)
        self.G.grid(P, self.col(P, tn) if mat == BODY else self.m if mat == METAL else self.g, mat)
        return P


def pol(r, a, z):
    return np.array([r * math.cos(a), r * math.sin(a), z])


base = lambda t: 0.0082 * (1 - t) ** 1.1 + 0.0032 * t          # 몸통 기본 반경
grip = lambda t: 0.0112 + 0.0018 * np.sin(np.clip(t, 0, 1) * math.pi)


def cap(b, z=.050, r=.0118):
    b.lathe([(z - .021, .0016), (z - .018, .0034), (z - .014, .0044), (z - .010, .0040), (z - .006, .0062)])
    b.lathe([(z - .008, .006), (z - .007, r * .86), (z - .0045, r), (z - .002, r * .88), (z, r * .96), (z + .002, r * .84), (z + .003, r * .6)])


# ================================================================= 폼멜
def pommel(b, k):
    z = .024
    if k == 'claw' or k == 'flame':
        if k == 'claw':
            b.gem((0, 0, z), [(-.019, .002), (-.011, .009), (0, .0104), (.012, .007), (.018, .002)], 7)
        n = 4 if k == 'claw' else 7
        for i in range(n):
            a = i * PI2 / n
            if k == 'claw':
                b.tube([pol(.005, a, .002), pol(.0125, a + .2, .012), pol(.0135, a + .4, .028), pol(.008, a + .7, .046)], .0017)
            else:
                h = .030 + .012 * (i % 2)
                b.tube([pol(.008, a, .044), pol(.014, a + .5, .044 - h * .35), pol(.007, a + 1.1, .044 - h * .7), pol(.0085, a + 1.5, .044 - h)], lambda s: .0042 * (1 - s) ** .8 + .0002, VEIN if i % 2 else METAL)
        if k == 'flame':
            b.ball((0, 0, .034), .0085, CRYSTAL)
    elif k == 'snow':
        for i in range(6):
            d = pol(1, i * PI2 / 6, 0)
            d = np.array([d[0], 0, d[1]])
            c = np.array([0, 0, .018])
            b.gem(c, [(0, .0022), (.013, .0019), (.0215, .0002)], 6, CRYSTAL, d)
            for s in (-1, 1):
                q = np.array([d[0] * .5 - s * d[2] * .87, 0, d[2] * .5 + s * d[0] * .87])
                b.gem(c + d * .0115, [(0, .0013), (.005, .0010), (.0085, .0001)], 6, CRYSTAL, q)
        b.gem((0, 0, .018), [(-.004, .001), (0, .0052), (.004, .001)], 6, METAL, (0, 1, 0))
    elif k == 'coil':
        b.ball((0, 0, .020), .0105, CRYSTAL)
        s = np.linspace(0, 1, 60)
        b.tube([pol(.0125 * math.sin(math.pi * (.08 + .84 * x)) + .001, x * 34, .004 + .040 * x) for x in s], .0011, METAL, 10, 420)
    elif k == 'leaf':
        for i in range(3):
            a = i * PI2 / 3
            P = [pol(.004, a, .046), pol(.012, a + .15, .030), pol(.016, a + .35, .012), pol(.010, a + .5, -.004)]
            n, u = b.n(40, 12), b.n(16, 8)
            c = catmull(P, n)
            s = np.linspace(0, 1, n)
            w = .0085 * np.sin(s ** .8 * math.pi) + .0004
            t = norm(np.stack([-c[:, 1], c[:, 0], c[:, 2] * 0], -1))
            o = norm(np.cross(np.gradient(c, axis=0), t))
            x = np.concatenate([np.linspace(-1, 1, u), np.linspace(1, -1, u)])
            y = np.concatenate([np.full(u, .0005), np.full(u, -.0005)])
            R = c[:, None] + t[:, None] * (w[:, None] * x)[..., None] + o[:, None] * (y + .002 * x ** 2 - .0008 * np.abs(np.sin(x * 3 + s[:, None] * 40)))[..., None]
            b.G.grid(R, C('#2f6b22') + (C('#9fd65a') - C('#2f6b22')) * (np.abs(x)[None, :, None] * .8), BODY)
        b.ball((0, 0, .032), .006, CRYSTAL)
    elif k in ('pearl', 'opal', 'jade'):
        b.ball((0, 0, .026), .0135 if k != 'jade' else (.0115, .0115, .017), {'pearl': METAL, 'opal': CRYSTAL, 'jade': METAL}[k], 44)
        if k == 'pearl':
            for i in range(5):
                a = i * PI2 / 5
                b.tube([pol(.004, a, .046), pol(.0148, a + .3, .036), pol(.0155, a + .7, .024), pol(.012, a + 1.2, .012)], .0018, BODY, taper=.8)
        elif k == 'opal':
            for q in range(3):
                b.ring((0, 0, .026), .0165, .0009, pol(1, q * 2.1, .5))
        else:
            b.ring((0, 0, .026), .0118, .0012), b.tube([(0, 0, .010), (.002, 0, .0), (-.001, .002, -.012)], .0012, VEIN, taper=.5)
    elif k in ('sun', 'gear', 'clock'):
        c = np.array([0, 0, .022])
        if k == 'gear':
            for R, y, n in ((.018, 0, 14), (.010, .006, 9)):
                a = np.repeat(np.linspace(0, PI2, n, endpoint=False), 4) + np.tile(np.array([-.3, -.18, .18, .3]) * PI2 / n * 1.25, n)
                r = np.tile([.82, 1, 1, .82], n) * R
                b.plate(np.stack([r * np.cos(a), a * 0 + y, .022 + r * np.sin(a)], -1), .0022, bulge=.9)
            b.ball((0, 0, .022), .0052, CRYSTAL)
        elif k == 'sun':
            b.ball(c, .0092, CRYSTAL, 40), b.ring(c, .0115, .0015, (0, 1, 0))
            for i in range(16):
                d = np.array([math.cos(i * PI2 / 16), 0, math.sin(i * PI2 / 16)])
                b.gem(c + d * .011, [(0, .0021), (.011 if i % 2 == 0 else .006, .0001)], 4, METAL, d)
        else:
            a = np.linspace(0, PI2, 40, endpoint=False)
            b.plate(np.stack([.0165 * np.cos(a), a * 0, .022 + .0165 * np.sin(a)], -1), .002, bulge=1, color=C('#e8e0cc'))
            b.ring(c, .0172, .0017, (0, 1, 0))
            for i in range(12):
                d = np.array([math.cos(i * PI2 / 12), 0, math.sin(i * PI2 / 12)])
                for s in (-1, 1):
                    b.tube([c + d * .0125 + [0, s * .0022, 0], c + d * .0152 + [0, s * .0022, 0]], .0006, VEIN, 8, 10)
            for s in (-1, 1):
                b.tube([c + [0, s * .003, 0], c + [.007, s * .003, .008]], .0008, METAL, 8, 12), b.tube([c + [0, s * .003, 0], c + [-.004, s * .003, .0055]], .0011, METAL, 8, 12)
    elif k == 'moon':
        for s, R in ((1, .017), (-1, .011)):
            b.ring((0, 0, .021), R, .0038 if s > 0 else .0026, (0, 1, .0), METAL, 80, .6 + (0 if s > 0 else 2.6), 5.2 + (0 if s > 0 else 2.6), True)
        b.ball((0, 0, .021), .0048, CRYSTAL)
    elif k == 'coilsnake':
        s = np.linspace(0, 1, 40)
        b.tube([pol(.0135 - .006 * x, 11 * x, .042 - .036 * x) for x in s], lambda q: .0040 * (1 - .15 * q) * round_ends(len(q), .05), BODY, 20, 260)
        h = pol(.0075, 11.4, .002)
        b.ball(h, (.0062, .0045, .0036), BODY, 30)
        for q in (-1, 1):
            b.ball(h + [.002, q * .0032, -.0018], .0011, VEIN, 12)
    elif k in ('thistle', 'mace', 'hive', 'shardball'):
        c = np.array([0, 0, .024])
        n = {'thistle': 90, 'mace': 16, 'hive': 46, 'shardball': 20}[k]
        b.ball(c, {'thistle': .0085, 'mace': .0115, 'hive': .0125, 'shardball': .006}[k], {'shardball': VEIN, 'mace': METAL}.get(k, BODY), 36)
        for i in range(n):
            y = 1 - 2 * (i + .5) / n
            a = i * 2.39996
            r = math.sqrt(1 - y * y)
            d = np.array([r * math.cos(a), r * math.sin(a), y])
            if y > .82:
                continue
            if k == 'thistle':
                b.tube([c + d * .007, c + d * .013 + [0, 0, -.001], c + d * (.017 + .004 * (i % 3) / 2) + [0, 0, -.004]], lambda s: .0009 * (1 - s) + .0001, VEIN if i % 3 == 0 else BODY, 8, 10)
            elif k == 'mace':
                b.gem(c + d * .010, [(0, .0036), (.0085, .0002)], 4, METAL, d)
            elif k == 'hive':
                b.gem(c + d * .0112, [(0, .0030), (.0016, .0027), (.0017, .0017), (.0004, .0015)], 6, BODY, d, C('#ffcf5a')), b.gem(c + d * .0114, [(0, .0015), (.0009, .0012)], 6, VEIN, d)
            else:
                b.gem(c + d * .0088, [(-.0012, .0008), (.0004, .0042), (.0018, .0030), (.0024, .0006)], 5, BODY, d, b.c1 + (b.c2 - b.c1) * (i % 3) / 2)
    elif k == 'astro':
        c = (0, 0, .022)
        b.ball(c, .0060, CRYSTAL)
        for i, (R, nrm) in enumerate(((.0185, (0, 1, 0)), (.0160, (.8, .3, .5)), (.0135, (-.4, .7, .7)), (.0110, (.2, -.5, .9)))):
            b.ring(c, R, .0010, nrm)
            u = norm(np.cross(nrm, [.2, .5, .8]))
            b.ball(np.array(c) + u * R, .0019, VEIN, 14)
    elif k == 'crane':
        c = np.array([0, 0, .030])
        for s in (-1, 1):
            b.plate([c + [s * .001, 0, .008], c + [s * .024, .002 * s, -.016], c + [s * .015, 0, -.004], c + [s * .010, 0, -.012], c + [s * .001, 0, -.010]], .0011, color=C('#f6f2e8'))
        b.plate([c + [0, -.001, -.004], c + [0, -.012, -.022], c + [0, -.0145, -.016], c + [0, -.019, -.018], c + [0, -.013, -.012], c + [0, -.002, .008]], .0011, (1, 0, 0))
        b.plate([c + [0, .001, -.004], c + [0, .017, -.020], c + [0, .003, .008]], .0011, (1, 0, 0), color=C('#f6f2e8'))
    elif k == 'coral':
        rng = np.random.default_rng(3)

        def br(p, d, L, r, g):
            q = p + d * L
            b.tube([p, (p + q) / 2 + rng.normal(size=3) * L * .10, q], lambda s: r * (1 - .3 * s) * round_ends(len(s), .15), BODY, 12, 14)
            if g:
                for _ in range(3 if g > 1 else 2):
                    br(q, norm(d + rng.normal(size=3) * .75), L * .72, r * .72, g - 1)
            else:
                b.ball(q, r * 1.1, VEIN, 10)
        for a in range(3):
            br(np.array([0, 0, .046]), norm(pol(.55, a * 2.1, -1)), .014, .0034, 3)
    elif k == 'tassel':
        b.ball((0, 0, .036), .0078, METAL), b.lathe([(.020, .0030), (.022, .0058), (.027, .0062), (.031, .0035)], METAL)
        for i in range(30):
            a, r = i * 2.4, .0052 * math.sqrt((i + .5) / 30)
            b.tube([pol(r * .8, a, .024), pol(r, a, .010), pol(r * 1.5, a + .1, -.012), pol(r * 1.35, a + .3, -.030)], .00062, METAL, 6, 14)
        b.ring((0, 0, .040), .0035, .0010, (0, 1, 0))
    elif k == 'featherfan':
        for i in range(7):
            a = (i - 3) * .36
            d = np.array([math.sin(a), 0, -math.cos(a)])
            c = np.array([0, 0, .044])
            L = .040 - abs(i - 3) * .003
            s = np.linspace(0, 1, 16)
            q = np.array([d[2], 0, -d[0]])
            w = .0058 * np.sin(s ** .7 * math.pi) ** .8
            pts = np.vstack([[c + d * L * x + q * y for x, y in zip(s, w)], [c + d * L * x - q * y for x, y in zip(s[::-1], w[::-1])]])
            b.plate(pts, .0008, color=b.c1 + (b.c2 - b.c1) * (1 - abs(i - 3) / 3), mat=BODY)
            b.tube([c, c + d * L * .97], .0007, METAL, 6, 12), b.ball(c + d * L * .74, (.0024, .0012, .0024), VEIN, 14)
    elif k == 'void':
        c = np.array([0, 0, .022])
        b.ball(c, .0062, VEIN, 24)
        V = [c + .019 * norm(v) for v in ((1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1))]
        for i in range(4):
            for j in range(i):
                b.tube([V[i], V[j]], .0012, METAL, 8, 12)
            b.gem(V[i], [(-.003, .0003), (0, .0026), (.003, .0003)], 4, METAL)
    elif k == 'lantern':
        b.ball((0, 0, .020), .0058, VEIN), b.lathe([(.035, .0095), (.038, .0125), (.041, .009), (.046, .005)]), b.lathe([(-.002, .004), (.001, .0105), (.004, .0115), (.006, .009)])
        for i in range(8):
            a = i * PI2 / 8
            b.tube([pol(.0098, a, .004), pol(.0138, a, .020), pol(.0105, a, .037)], .0008, METAL, 8, 20)
        b.ring((0, 0, .020), .0137, .0007), b.ring((0, 0, -.007), .0048, .0009, (0, 1, 0))
    elif k == 'talon':
        b.ball((0, 0, .021), .0088, CRYSTAL)
        for i in range(5):
            a = i * PI2 / 5
            b.tube([pol(.006, a, .046), pol(.0145, a, .036), pol(.0150, a, .020), pol(.0065, a, .004)], lambda s: .0042 * (1 - s) ** .7 + .0002, BODY, 16, 40)
    elif k == 'heart':
        a = np.linspace(0, PI2, 44, endpoint=False)
        x, y = 16 * np.sin(a) ** 3, 13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)
        b.plate(np.stack([x * .00105, a * 0, .024 - y * .00105 * -1], -1), .0082, mat=CRYSTAL, bulge=1)
        b.tube([(-.004, -.008, .032), (.001, -.0088, .025), (-.003, -.0085, .020), (.002, -.0072, .012)], .0007, VEIN, 6, 20)
    elif k == 'key':
        for i in range(3):
            a = math.pi / 2 + i * PI2 / 3
            b.ring((.0092 * math.cos(a), 0, .018 - .0092 * math.sin(a)), .0070, .0019, (0, 1, 0))
        b.gem((0, 0, .018), [(-.004, .0005), (0, .0040), (.004, .0005)], 6, CRYSTAL, (0, 1, 0)), b.tube([(0, 0, .024), (0, 0, .046)], .0030)
    elif k == 'mushroom':
        for x, y, h, r in ((0, 0, -.004, .0135), (.010, .004, .018, .0075), (-.009, -.005, .015, .0082), (.001, .011, .022, .0055)):
            b.tube([(x * .3, y * .3, .048), (x * .9, y * .9, .030), (x, y, h + .004)], r * .25, METAL, 12, 20)
            b.lathe([(h + .006, r * .3), (h + .0062, r * .9), (h + .004, r), (h, r * .82), (h - r * .42, r * .42), (h - r * .52, .0003)][::-1], BODY, 48, 40, C('#a8442c') + 0, off=(x, y))
            for i in range(6):
                a = i * 2.4
                b.ball((x + r * .62 * math.cos(a), y + r * .62 * math.sin(a), h - r * .23), r * .11, VEIN, 10)
    elif k == 'trefoil':
        t = np.linspace(0, PI2, 60)
        b.tube(np.stack([.0052 * (np.sin(t) + 2 * np.sin(2 * t)), -.0030 * np.sin(3 * t), .022 + .0052 * (np.cos(t) - 2 * np.cos(2 * t))], -1), .0024, METAL, 14, 260, ends=.001)
        b.ball((0, 0, .022), .0035, VEIN)
    elif k == 'blossom':
        for j, (c, s) in enumerate((((0, 0, .020), 1), ((.011, .003, .034), .6), ((-.010, -.004, .036), .55))):
            flower(b, np.array(c, float), norm((c[0] * 30, -1, -.4)), .0135 * s)
    elif k == 'hourglass':
        for z0, z1 in ((.0245, .042), (.0245, .007)):
            s = np.linspace(0, 1, 8)
            b.lathe(sorted([(z0 + (z1 - z0) * x, .0016 + .0105 * math.sin(x * math.pi * .62) ** 1.3) for x in s]), CRYSTAL, 48, 30)
        b.lathe([(.004, .002), (.0045, .0125), (.007, .013), (.009, .0115)]), b.lathe([(.040, .0115), (.042, .013), (.0445, .0125), (.047, .006)])
        for i in range(3):
            b.tube([pol(.0118, i * 2.094, .006), pol(.0118, i * 2.094, .043)], .0010, METAL, 8, 12)
        b.lathe([(.008, .0095), (.012, .0070), (.016, .0004)], VEIN, 30, 16)
    elif k == 'spider':
        b.ball((0, 0, .016), (.0095, .0095, .0125), BODY, 36), b.ball((0, 0, .034), .0062, BODY, 24)
        b.gem((0, -.0088, .014), [(-.0012, .0008), (.0006, .0036), (.0016, .0010)], 4, CRYSTAL, (0, -1, 0))
        for i in range(8):
            a = (i % 4 - 1.5) * .42 + (0 if i < 4 else math.pi)
            b.tube([pol(.004, a, .034), pol(.017, a, .040 + .003 * (i % 4 - 1.5)), pol(.021, a, .026 - .006 * (i % 4 - 1.5)), pol(.018, a, .010 - .009 * (i % 4 - 1.5))], .0010, METAL, 8, 26, taper=.7)
    elif k == 'jester':
        for i in range(3):
            a = i * PI2 / 3
            b.tube([pol(.003, a, .046), pol(.010, a, .026), pol(.019, a, .016), pol(.0235, a, .026)], lambda s: .0062 * (1 - s) ** .8 + .0007, BODY, 22, 50, [b.c1, b.c2, C('#e0245e')][i])
            b.ball(pol(.0238, a, .029), .0030, METAL, 18)
    elif k in ('eye',):
        c = np.array([0, 0, .023])
        b.ball(c, .0135, BODY, 60, C('#f2ead8'))
        for s in (-1, 1):
            q = c + [0, s * .0098, 0]
            b.ball(q, (.0078, .0046, .0078), CRYSTAL, 40), b.ball(q + [0, s * .0036, 0], (.0017, .0014, .0062), BODY, 20, (.002, .002, .003)), b.ring(q + [0, s * .0005, 0], .0082, .0010, (0, 1, 0))
        for i in range(7):
            a = i * .9
            b.tube([pol(.0045, a, .046), pol(.0125, a, .034), pol(.0138, a + .15, .026)], .0008, METAL, 6, 20, C('#b3223a'), taper=.7)
    elif k == 'crownorb':
        b.ball((0, 0, .026), .0095, CRYSTAL, 36)
        for i in range(5):
            a = i * PI2 / 5
            b.tube([pol(.0080, a, .046), pol(.0145, a + .5, .030), pol(.0115, a + 1.1, .012), pol(.0030, a + 1.5, -.006 - .002 * i)], lambda s: .0017 * (1 - .6 * s), VEIN if i % 2 else METAL, 12, 60)
    cap(b)


def flower(b, c, n, R, petals=5):
    u = norm(np.cross(n, [.1, .2, .97]))
    v = np.cross(n, u)
    for i in range(petals):
        a = i * PI2 / petals
        d, q = math.cos(a) * u + math.sin(a) * v, -math.sin(a) * u + math.cos(a) * v
        s = np.linspace(0, 1, 10)
        w = R * .46 * np.sin(s ** 1.25 * math.pi * .93) ** .7 + R * .02
        up = R * .35 * s ** 2
        e = [c + d * (R * x - (R * .10 if j == 9 else 0)) + q * y + n * z for j, (x, y, z) in enumerate(zip(s, w, up))]
        f = [c + d * R * x - q * y + n * z for x, y, z in zip(s[::-1], w[::-1], up[::-1])]
        b.plate(np.array(e + f), R * .05, n, BODY, C('#ffc2d6') if i % 2 else C('#ffdbe7'))
    b.ball(c + n * R * .12, R * .16, VEIN, 14)


# ================================================================= 손잡이
def handle(b, k):
    th = lambda P: P
    if k in ('braid', 'swirl', 'vine', 'ribbon', 'chain', 'pipes', 'wrap', 'cord'):
        if k == 'braid':
            b.surf(Z0, Z1, lambda a, t: grip(t) * (.86 + .15 * np.abs(np.cos(1.5 * (a - 9 * t)))), nu=120, tone=lambda a, t: np.abs(np.cos(1.5 * (a - 9 * t))) * .9 + .15 * vnoise(np.stack(np.broadcast_arrays(np.cos(a) * 9, np.sin(a) * 9, t * 90), -1), 1))
        elif k == 'swirl':
            b.surf(Z0, Z1, lambda a, t: grip(t) * (.93 + .09 * np.cos(4 * a - 16 * t)), nu=120, tone=lambda a, t: .5 + .5 * np.cos(4 * a - 16 * t))
        else:
            b.surf(Z0, Z1, lambda a, t: grip(t) * (.90 if k != 'pipes' else .72), nv=200)
        if k == 'vine':
            for j in range(2):
                b.tube([pol(grip(x) * 1.0, j * math.pi + x * 9 + .3 * math.sin(x * 20), Z0 + (Z1 - Z0) * x) for x in np.linspace(0, 1, 30)], .0017, BODY, 12, 260, C('#4f7a2c'))
            for i in range(9):
                x, s = (i + .5) / 9, i % 2
                p = pol(grip(x) * 1.05, s * math.pi + x * 9, Z0 + (Z1 - Z0) * x)
                o = norm(p * [1, 1, 0])
                q = np.cross(o, [0, 0, 1])
                b.plate([p, p + q * .003 + o * .0012 + [0, 0, .004], p + o * .003 + [0, 0, .010], p - q * .003 + o * .0012 + [0, 0, .004]], .0006, o, BODY, C('#7fb548'))
        if k == 'ribbon':
            for j, c in ((0, b.c1), (1, b.c2)):
                b.tube([pol(grip(x) * .93, j * math.pi + x * 24, Z0 + (Z1 - Z0) * x) for x in np.linspace(0, 1, 60)], .0024, BODY, 12, 420, c)
        if k == 'wrap':
            b.tube([pol(grip(x) * .90, x * 118, Z0 + .002 + (Z1 - Z0 - .004) * x) for x in np.linspace(0, 1, 230)], .0024, BODY, 12, 1300, b.c1 * .8 + b.c2 * .2)
            b.tube([pol(grip(x) * 1.07, -x * 22, Z0 + .002 + (Z1 - Z0 - .004) * x) for x in np.linspace(0, 1, 60)], .0009, METAL, 8, 360)
        if k == 'chain':
            n = 34
            for i in range(n):
                x = (i + .5) / n
                a = x * 17
                p = pol(grip(x) * 1.0, a, Z0 + (Z1 - Z0) * x)
                b.ring(p, .0034, .0010, pol(1, a, 0) if i % 2 else (0, 0, 1), n=24)
        if k == 'pipes':
            for i in range(7):
                a = i * PI2 / 7
                b.tube([pol(.0096, a, Z0), pol(.0112, a, .070), pol(.0112, a, .125), pol(.0092, a, Z1)], .0032, METAL if i % 2 else BODY, 16, 50, ends=.02)
            for z in (.066, .098, .130):
                b.lathe([(z - .003, .0125), (z - .0025, .0148), (z + .0025, .0148), (z + .003, .0125)])
            for i in range(6):
                b.ball(pol(.0150, i * PI2 / 6, .098), .0013, METAL, 10)
    elif k in ('facet', 'hex', 'lattice', 'fold', 'check'):
        n = {'facet': 8, 'hex': 6, 'lattice': 6, 'fold': 10, 'check': 24}[k]
        poly = lambda a, n, ph=0: math.cos(math.pi / n) / np.cos(((a - ph) % (PI2 / n)) - math.pi / n)
        if k == 'facet':
            b.surf(Z0, Z1, lambda a, t: grip(t) * poly(a, n) * (1 - .10 * np.exp(-((t * 4 % 1 - .5) / .05) ** 2)), nu=128)
            for z in (.074, .098, .122):
                b.ring((0, 0, z), .0112, .0009, mat=VEIN)
        elif k == 'hex':
            def cell(a, t):
                u, v = a / PI2 * 12, t * 13
                r = np.floor(v)
                x = np.abs((u + (r % 2) * .5) % 1 - .5)
                return np.maximum(x * 2, np.abs(v % 1 - .5) * 1.7 + x * .6)
            b.surf(Z0, Z1, lambda a, t: grip(t) * (.93 + .09 * smooth((cell(a, t) - .72) / .12)), nu=200, nv=700, tone=lambda a, t: smooth((cell(a, t) - .7) / .15))
        elif k == 'lattice':
            b.surf(Z0, Z1, lambda a, t: 0 * a + .0052, VEIN, 24, 40)
            for j in range(4):
                for s in (-1, 1):
                    b.tube([pol(grip(x), j * PI2 / 4 + s * x * 7, Z0 + (Z1 - Z0) * x) for x in np.linspace(0, 1, 26)], .0016, METAL if s > 0 else BODY, 10, 160)
        elif k == 'fold':
            b.surf(Z0, Z1, lambda a, t: grip(t) * (.88 + .14 * np.abs(((a / PI2 * n + np.abs(t * 6 % 2 - 1) * 1.0) % 1) * 2 - 1)), nu=160, tone=lambda a, t: (np.floor(t * 6) % 2 == 0) * .0 + (np.floor(t * 6) % 3 == 1) * 1.0)
        else:
            b.surf(Z0, Z1, lambda a, t: grip(t) * .98, nu=180, tone=lambda a, t: ((np.floor(a / PI2 * 8 + t * 6) + np.floor(a / PI2 * 8 - t * 6)) % 2 == 0) * 1.0)
    elif k == 'ribs':
        b.surf(Z0, Z1, lambda a, t: grip(t) * (.90 + .13 * np.abs(np.sin(t * math.pi * 11)) ** .6), nu=96)
        for i in range(1, 11, 2):
            b.ring((0, 0, Z0 + (Z1 - Z0) * i / 11), grip(i / 11) * .93, .0011)
    elif k == 'flute':
        b.surf(Z0, Z1, lambda a, t: grip(t) * (1 - .12 * np.abs(np.cos(6 * a + 2.5 * t)) ** 3), nu=160, tone=lambda a, t: 1 - np.abs(np.cos(6 * a + 2.5 * t)) ** 3)
    elif k == 'scales':
        def sc(a, t):
            v = t * 22
            r = np.floor(v)
            u = a / PI2 * 12 + (r % 2) * .5
            x, y = (u % 1 - .5) * 2, v % 1
            return np.clip(1 - np.sqrt(x ** 2 * .9 + (1 - y) ** 2 * 1.0), 0, 1)
        b.surf(Z0, Z1, lambda a, t: grip(t) * (.93 + .14 * sc(a, t) ** .6), nu=220, nv=900, tone=lambda a, t: sc(a, t) * 1.3)
    elif k == 'bamboo':
        nd = lambda t: np.exp(-((t * 3 % 1 - .5) / .045) ** 2)
        b.surf(Z0, Z1, lambda a, t: grip(t) * (.93 + .10 * nd(t) - .05 * np.exp(-((t * 3 % 1 - .56) / .02) ** 2)), nu=90, tone=lambda a, t: np.clip(.8 - .8 * nd(t) + .25 * vnoise(np.stack(np.broadcast_arrays(np.cos(a) * 14, np.sin(a) * 14, t * 5), -1), 3), 0, 1))
    elif k == 'bark':
        q = lambda a, t: np.stack(np.broadcast_arrays(np.cos(a) * 3.4, np.sin(a) * 3.4, t * 7), -1)
        f = lambda a, t: 1 - np.abs(fbm(q(a, t), 5, 8)) * 3
        b.surf(Z0, Z1, lambda a, t: grip(t) * (.93 + .12 * f(a, t)), nu=170, nv=800, tone=lambda a, t: np.clip(f(a, t), 0, 1))
    elif k == 'bumps':
        q = lambda a, t: np.stack(np.broadcast_arrays(np.cos(a) * 3, np.sin(a) * 3, t * 14), -1)
        b.surf(Z0, Z1, lambda a, t: grip(t) * (.95 + .10 * vnoise(q(a, t), 2)), nu=150, nv=600, tone=lambda a, t: .5 + .6 * vnoise(q(a, t), 2))
    b.lathe([(Z1 - .003, .0085), (Z1 - .002, .0120), (Z1, .0128), (Z1 + .002, .0118), (Z1 + .003, .0095)])


# ================================================================= 칼라
def guard(b, k):
    z = .157
    b.lathe([(.147, .0090), (.150, .0096), (.156, .0100), (.162, .0098), (.166, .0084), (.169, .0076)], BODY if k in ('leaves', 'mushrooms', 'cord') else METAL)
    if k in ('crown', 'claws', 'icicles', 'horns', 'rays', 'spikes', 'legs', 'petals', 'leaves', 'waveguard', 'wave'):
        n = dict(crown=8, claws=5, icicles=9, horns=2, rays=12, spikes=6, legs=8, petals=6, leaves=5, waveguard=3, wave=4)[k]
        for i in range(n):
            a = i * PI2 / n
            if k == 'crown':
                h = .030 if i % 2 == 0 else .019
                b.tube([pol(.010, a, z), pol(.0145, a + .1, z + h * .3), pol(.0125, a + .3, z + h * .7), pol(.0110, a + .5, z + h)], lambda s: .0021 * (1 - s) ** .75 + .0001)
            elif k == 'claws':
                b.tube([pol(.009, a, z), pol(.016, a, z + .004), pol(.0165, a, z + .016), pol(.0095, a, z + .027)], lambda s: .0030 * (1 - s) ** .7 + .0001)
            elif k == 'icicles':
                b.gem(pol(.0098, a, z - .002), [(0, .0026), (.010, .0021), (.020 + .009 * (i % 3) / 2, .0001)], 6, CRYSTAL, pol(.30, a, 1))
            elif k == 'horns':
                b.tube([pol(.008, a, z), pol(.022, a, z - .001), pol(.034, a, z + .010), pol(.032, a, z + .028)], lambda s: .0048 * (1 - s) ** .8 + .0002, METAL, 20, 60)
            elif k == 'rays':
                b.gem(pol(.0098, a, z), [(0, .0023), (.018 if i % 2 == 0 else .010, .0001)], 4, METAL, pol(1, a, .45))
            elif k == 'spikes':
                b.gem(pol(.0092, a, z), [(0, .0031), (.006, .0026), (.016, .0001)], 5, METAL, pol(1, a, .15))
            elif k == 'legs':
                b.tube([pol(.009, a, z), pol(.022, a, z + .008), pol(.026, a, z - .006), pol(.030, a, z - .016)], .0012, METAL, 8, 30, taper=.7)
            elif k in ('petals', 'leaves'):
                o, q = pol(1, a, 0), pol(1, a + math.pi / 2, 0)
                s = np.linspace(0, 1, 12)
                L = .020 if k == 'petals' else .026
                w = (.0058 if k == 'petals' else .0042) * np.sin(s ** .9 * math.pi) ** .8 + .0003
                c = [o * (.0095 + .010 * math.sin(x * 1.9)) + np.array([0, 0, z + L * x]) for x in s]
                b.plate(np.array([p + q * y for p, y in zip(c, w)] + [p - q * y for p, y in zip(c[::-1], w[::-1])]), .0010, o, BODY if k == 'leaves' else METAL, C('#6fa83e') if k == 'leaves' and b.tex == 'wood' else None)
            else:
                b.tube([pol(.009, a, z), pol(.018, a + .5, z + .002), pol(.020, a + 1.1, z + .012), pol(.0135, a + 1.5, z + .018), pol(.0125, a + 1.2, z + .012)], lambda s: .0030 * (1 - .75 * s), METAL, 14, 60)
    elif k == 'gear':
        for zz, R, n in ((z - .003, .0175, 16), (z + .004, .0130, 11)):
            a = np.repeat(np.linspace(0, PI2, n, endpoint=False), 4) + np.tile(np.array([-.3, -.18, .18, .3]) * PI2 / n * 1.25, n)
            r = np.tile([.84, 1, 1, .84], n) * R
            b.plate(np.stack([r * np.cos(a), r * np.sin(a), a * 0 + zz], -1), .0022, (0, 0, 1), bulge=1)
    elif k in ('ring', 'cord', 'drip', 'bells', 'lids'):
        for zz in (z - .005, z, z + .005):
            b.ring((0, 0, zz), .0108, .0019)
        if k == 'cord':
            b.tube([(0, -.011, z), (.004, -.016, z - .006), (.002, -.017, z - .018), (.005, -.016, z - .034)], .0011), b.ball((.005, -.016, z - .037), .0026)
        if k == 'drip':
            for i in range(9):
                a, L = i * PI2 / 9, .006 + .011 * ((i * 5) % 9) / 9
                b.tube([pol(.0112, a, z), pol(.0100, a, z + L * .8), pol(.0092, a, z + L * 1.4)], lambda s: .0022 * (1 - .5 * np.sin(s * math.pi)) * round_ends(len(s), .2), VEIN, 12, 30)
        if k == 'bells':
            for i in range(6):
                a = i * PI2 / 6
                b.tube([pol(.010, a, z), pol(.017, a, z + .002), pol(.020, a, z - .003)], .0012, BODY, 10, 16), b.ball(pol(.0205, a, z - .006), .0036, METAL, 20)
        if k == 'lids':
            for i in range(4):
                a = i * PI2 / 4
                c = pol(.0115, a, z + .001)
                b.ball(c, .0044, CRYSTAL, 24), b.ring(c + pol(.0012, a, 0), .0052, .0011, pol(1, a, 0)), b.ball(c + pol(.0036, a, 0), (.0013, .0013, .0026), BODY, 12, (.002, .002, .003))
    elif k == 'crescent':
        b.ring((0, 0, z + .012), .021, .0036, (0, 1, 0), METAL, 80, math.pi * 1.05 + .8, math.pi * 1.95 + 1.0, True), b.ring((0, 0, z), .0108, .0020)
    elif k == 'halo':
        for i, R in enumerate((.017, .0215)):
            b.ring((0, 0, z + .004), R, .0010, (.28 * (1 - 2 * i), .2, 1), n=110)
            for j in range(3):
                b.ball(pol(R, j * 2.1 + i, z + .004), .0021, VEIN, 14)
    elif k == 'wings':
        for s in (-1, 1):
            for j in range(5):
                L, a = .034 - .005 * j, .95 - .24 * j
                d = np.array([s * math.cos(a), 0, math.sin(a)])
                q = np.array([-d[2] * s, 0, d[0] * s])
                p = np.array([s * .007, 0, z - .003 + .001 * j])
                x = np.linspace(0, 1, 10)
                w = .0040 * np.sin(x ** .6 * math.pi) ** .8 + .0002
                b.plate(np.array([p + d * L * u + q * y for u, y in zip(x, w)] + [p + d * L * u - q * y for u, y in zip(x[::-1], w[::-1])]) + [0, .0008 * j, 0], .0010)
    elif k == 'mushrooms':
        for i in range(6):
            a, r = i * 1.9, .0035 + .0022 * (i % 3) / 2
            c = pol(.0125, a, z - .006 + .004 * i)
            b.tube([pol(.008, a, c[2] - .003), c], r * .3, METAL, 8, 10), b.lathe([(c[2] - .0004, r * .2), (c[2], r), (c[2] + r * .4, r * .7), (c[2] + r * .7, .0002)], VEIN, 24, 16, off=c[:2])


# ================================================================= 몸통
def shaft(b, k):
    L = S1 - S0
    zt = lambda t: S0 + L * t
    N3 = lambda a, t, f=3.5, g=50: np.stack(np.broadcast_arrays(np.cos(a) * f, np.sin(a) * f, t * g), -1)
    sp = lambda turns, n=1, w=.16: (lambda a, t: np.exp(-((((a * n - PI2 * turns * n * t) + math.pi) % PI2 - math.pi) / (w * n)) ** 2))

    def vein(turns, j=0, k=1, r=.0009, rf=1.0):
        t = np.linspace(.02, .98, 160)
        b.tube(np.stack([base(t) * rf * np.cos(PI2 * (turns * t + j / k)), base(t) * rf * np.sin(PI2 * (turns * t + j / k)), zt(t)], -1), lambda s: r * (1 - .5 * s), VEIN, 10, 900)
    if k == 'thorn':
        b.surf(S0, S1, lambda a, t: base(t) * (1 + .05 * np.cos(5 * a - 20 * t)))
        vein(4)
    elif k == 'cracked':
        f = lambda a, t: np.abs(vnoise(N3(a, t, 1.6, 15), 4)) + .4 * np.abs(vnoise(N3(a, t, 4, 40), 6))
        b.surf(S0, S1, lambda a, t: base(t) * (1.14 - .36 * np.exp(-(f(a, t) / .17) ** 2)), nu=170, nv=1300, tone=lambda a, t: np.clip(f(a, t) * 1.4, 0, 1))
        b.surf(S0, S1, lambda a, t: base(t) * .93 + 0 * a, VEIN, 40, 200)
    elif k == 'icicle':
        for i in range(7):
            t0 = i / 7
            r = base(t0) * 1.15
            b.gem((0, 0, zt(t0) - .004), [(0, r * .6), (.004, r), (L / 7 + .002, r * .72), (L / 7 + .008, r * .35)], 6, BODY if i % 2 else CRYSTAL, twist=0, color=b.c2 if i % 2 else None)
            for j in range(3):
                a = i * 1.3 + j * 2.1
                b.gem(pol(r * .7, a, zt(t0) + .006), [(0, r * .36), (.012, r * .2), (.021, .0001)], 6, CRYSTAL, pol(.42, a, 1))
        vein(0, r=.0004, rf=.1)
    elif k == 'coil':
        b.surf(S0, S1, lambda a, t: base(t) * .80 + 0 * a, BODY, 48, 200)
        s = np.linspace(0, 1, 330)
        b.tube([pol(base(x) * .98, x * 170, zt(x)) for x in s], .0010, METAL, 8, 3000)
        for x in (.0, .33, .66, .97):
            r = float(base(x)) * 1.35
            b.lathe([(zt(x) - .004, r * .8), (zt(x) - .003, r), (zt(x) + .003, r), (zt(x) + .004, r * .8)], VEIN if 0 < x < .9 else METAL)
    elif k == 'sprout':
        q = lambda a, t: 1 - np.abs(fbm(N3(a, t, 4, 40), 4, 3)) * 2.2
        c = lambda t: np.stack([.0035 * np.sin(t * 7), .0030 * np.sin(t * 5 + 1)], -1) * smooth(t * 4)[..., None] * smooth((1 - t) * 6)[..., None]
        b.surf(S0, S1, lambda a, t: base(t) * (.95 + .08 * q(a, t)), center=c, tone=lambda a, t: np.clip(q(a, t), 0, 1))
        s = np.linspace(.02, .95, 50)
        b.tube([pol(base(x) * 1.12, x * 17, zt(x)) + np.append(c(np.array([x]))[0], 0) for x in s], .0011, BODY, 10, 500, C('#5e8a34'))
        for i in range(11):
            x = .08 + .08 * i
            p = pol(base(x) * 1.1, x * 17, zt(x)) + np.append(c(np.array([x]))[0], 0)
            o = pol(1, x * 17, 0)
            q2, l = np.cross(o, [0, 0, 1]), .013 * (1 - .45 * x)
            b.plate([p, p + o * l * .4 + q2 * l * .33 + [0, 0, l * .25], p + o * l * .8 + q2 * l * .2 + [0, 0, l * .6], p + o * l + [0, 0, l], p + o * l * .8 - q2 * l * .2 + [0, 0, l * .6], p + o * l * .4 - q2 * l * .33 + [0, 0, l * .25]], .0005, norm(o * -.6 + np.array([0, 0, 1.])), BODY, C('#86c04c'))
    elif k in ('wavy', 'serpent', 'dune'):
        amp = dict(wavy=.0050, serpent=0, dune=.0)[k]
        c = lambda t: np.stack([amp * np.sin(t * 26) * (1 - .7 * t), amp * .4 * np.cos(t * 26) * (1 - .7 * t)], -1) * smooth(t * 6)[..., None] * smooth((1 - t) * 8)[..., None]
        if k == 'dune':
            b.surf(S0, S1, lambda a, t: base(t) * (1 + .13 * np.abs(((t * 26 + .35 * np.sin(a * 2)) % 1) - .35)), nv=1000, tone=lambda a, t: (t * 26 + .35 * np.sin(a * 2)) % 1)
            vein(1.5)
        else:
            b.surf(S0, S1, lambda a, t: base(t) * (1.0 if k == 'wavy' else .55), center=c, tone=lambda a, t: .5 + .5 * np.sin(a * 2 + t * 40))
        if k == 'wavy':
            for j in range(2):
                t = np.linspace(.02, .98, 120)
                P = np.stack([base(t) * np.cos(t * 26 + j * math.pi), base(t) * np.sin(t * 26 + j * math.pi), zt(t)], -1)
                P[:, :2] += c(t)
                b.tube(P, .0010, VEIN if j else METAL, 10, 600)
        if k == 'serpent':
            t = np.linspace(0, 1, 90)
            P = np.stack([base(t) * .78 * np.cos(t * 31), base(t) * .78 * np.sin(t * 31), zt(t * .985)], -1)
            P = catmull(P, b.n(1500, 200))
            u = np.linspace(0, 1, len(P))
            n = b.n(26, 10)
            R = (.0040 * (1 - .55 * u))
            S = sweep(P, R, n)
            v, a = u[:, None] * 150, np.linspace(0, 6, n, endpoint=False)[None]
            sc = np.clip(1 - np.sqrt((((a + (np.floor(v) % 2) * .5) % 1 - .5) * 2) ** 2 + (1 - v % 1) ** 2), 0, 1)
            S = S + norm(S - P[:, None]) * (sc * R[:, None] * .22)[..., None]
            b.G.grid(S, b.col(S, np.clip(sc * 1.4, 0, 1)), BODY)
            b.tube([(0, 0, zt(x)) for x in (0, .5, 1)], .0026, VEIN, 8, 20)
    elif k in ('square', 'clockhand', 'hexbar', 'telescope', 'hex'):
        n = dict(square=4, clockhand=4, hexbar=6, telescope=16, hex=6)[k]
        poly = lambda a, m: math.cos(math.pi / m) / np.cos((a % (PI2 / m)) - math.pi / m)
        if k == 'telescope':
            for i in range(5):
                r = .0088 - .00125 * i
                z0, z1 = zt(i / 5) - .002, zt((i + 1) / 5) + .002
                b.lathe([(z0, r * .8), (z0 + .001, r * 1.18), (z0 + .005, r * 1.18), (z0 + .006, r), (z1 - .006, r), (z1 - .005, r * 1.1), (z1 - .002, r * 1.1), (z1, r * .8)], METAL if i % 2 == 0 else BODY)
                b.ring((0, 0, z0 + .0095), r * 1.02, .0008, mat=VEIN)
        elif k == 'clockhand':
            for s, m in ((1, METAL),):
                pts = [(-.0045, S0), (-.0032, zt(.25)), (-.0095, zt(.36)), (-.0032, zt(.47)), (-.0024, zt(.7)), (-.0062, zt(.78)), (-.0016, zt(.87)), (0, S1 + .004)]
                P = [(x, 0, z) for x, z in pts] + [(-x, 0, z) for x, z in pts[-2::-1]]
                b.plate(P, .0030, mat=m, bulge=1)
            b.gem((0, 0, zt(.36)), [(-.0045, .0004), (0, .0042), (.0045, .0004)], 6, CRYSTAL, (0, 1, 0)), b.gem((0, 0, zt(.78)), [(-.004, .0003), (0, .0028), (.004, .0003)], 6, CRYSTAL, (0, 1, 0))
            b.tube([(0, 0, S0), (0, 0, S1)], .0031, BODY, 12, 30, taper=.4)
        else:
            b.surf(S0, S1, lambda a, t: base(t) * poly(a, n) * (1.02 if k != 'hex' else 1.0 + .10 * (np.floor(t * 18) % 2)), nu=128, nv=800, tone=(lambda a, t: np.floor(t * 18) % 2) if k == 'hex' else None)
            if k == 'square':
                for j in range(4):
                    b.tube([pol(base(x) * .74, (j + .5) * PI2 / 4, zt(x)) for x in np.linspace(.03, .95, 12)], .0008, VEIN if j % 2 else METAL, 8, 60)
            if k == 'hexbar':
                for x in (.12, .30, .48, .66, .84):
                    r = float(base(x)) * 1.22
                    b.lathe([(zt(x) - .005, r * .85), (zt(x) - .004, r), (zt(x) + .004, r), (zt(x) + .005, r * .85)]), b.ring((0, 0, zt(x)), r, .0008, mat=VEIN)
            if k == 'hex':
                vein(2)
    elif k in ('bramble', 'spine', 'mossy', 'blossom', 'eyes', 'webbed', 'constell', 'smooth', 'candy', 'bamboo', 'fold', 'aurora', 'twistglass'):
        q = lambda a, t: 1 - np.abs(fbm(N3(a, t, 4, 44), 4, 9)) * 2.2
        f = dict(candy=lambda a, t: base(t) * (1 + .05 * np.cos(4 * a - 34 * t)), bamboo=lambda a, t: base(t) * (1.02 + .20 * np.exp(-((t * 6 % 1 - .5) / .03) ** 2)),
                 fold=lambda a, t: base(t) * (.90 + .24 * np.abs(((a / PI2 * 5 + np.abs(t * 12 % 2 - 1)) % 1) * 2 - 1)), aurora=lambda a, t: base(t) * .62 + 0 * a,
                 twistglass=lambda a, t: base(t) * (.95 + .13 * np.cos(3 * a - 30 * t)), smooth=lambda a, t: base(t) * (1 + .03 * np.sin(t * 9)),
                 constell=lambda a, t: base(t) + 0 * a, webbed=lambda a, t: base(t) * (1 + .06 * np.cos(4 * a)), eyes=lambda a, t: base(t) * (1 + .05 * np.sin(t * 60)),
                 spine=lambda a, t: base(t) * (1 + .06 * np.abs(np.sin(t * 60)))).get(k, lambda a, t: base(t) * (.93 + .11 * q(a, t)))
        tone = dict(candy=lambda a, t: (np.cos(4 * a - 34 * t) > 0) * 1.0, bamboo=lambda a, t: np.clip(.85 - .9 * np.exp(-((t * 6 % 1 - .5) / .05) ** 2), 0, 1),
                    fold=lambda a, t: (np.floor(t * 12) % 4 == 1) * 1.0, twistglass=lambda a, t: .5 + .5 * np.cos(3 * a - 30 * t)).get(k)
        b.surf(S0, S1, f, CRYSTAL if k == 'twistglass' else BODY, nu=130, nv=900, tone=tone)
        rng = np.random.default_rng(len(k))
        if k == 'bramble':
            for i in range(46):
                x, a = (i + .5) / 46, i * 2.4
                r = float(base(x))
                l = .0105 * (1 - .55 * x)
                b.tube([pol(r * .7, a, zt(x)), pol(r + l * .5, a, zt(x) + .001), pol(r + l, a + .1, zt(x) - l * .3)], lambda s: .0016 * (1 - s) ** 1.1 + .00005, BODY if i % 4 else VEIN, 8, 12)
            vein(3)
        elif k == 'spine':
            for i in range(17):
                x = .02 + .055 * i
                r, h = float(base(x)), .015 * math.sin((i + 2) / 19 * math.pi) ** .8 + .002
                b.plate([(r * .6, 0, zt(x) - .001), (r + h * .55, 0, zt(x) + .001), (r + h, 0, zt(x) + .010), (r + h * .35, 0, zt(x) + .010), (r * .6, 0, zt(x) + .015)], .0013, (0, 1, 0), METAL if i % 2 else BODY)
            vein(0, r=.0010)
        elif k == 'mossy':
            for i in range(26):
                x, a = rng.uniform(.03, .85), rng.uniform(0, PI2)
                b.ball(pol(base(x) * .95, a, zt(x)), (.0022, .0022, .0034 * rng.uniform(.6, 1.4)), BODY, 10, C('#5f8a3a') * rng.uniform(.6, 1.2))
            for i in range(9):
                x, a = .06 + .09 * i, i * 2.2
                r = .0050 * (1 - .06 * i)
                c = pol(base(x) + .0040, a, zt(x) + .004)
                b.tube([pol(base(x) * .8, a, zt(x)), pol(base(x) + .003, a, zt(x) + .001), c], r * .22, METAL, 8, 12), b.lathe([(c[2] - .0004, r * .2), (c[2], r), (c[2] + r * .45, r * .7), (c[2] + r * .75, .0002)], VEIN, 24, 14, off=c[:2])
        elif k == 'blossom':
            for i in range(10):
                x, a = .06 + .088 * i, i * 2.4
                o = pol(1, a, 0)
                p = pol(base(x), a, zt(x)) + (o * .006 + [0, 0, .005]) * (1 - .4 * x)
                b.tube([pol(base(x) * .6, a, zt(x) - .003), p], .0009, BODY, 8, 10), flower(b, p, norm(o + [0, 0, .5]), .0082 * (1 - .35 * x))
        elif k == 'eyes':
            for i in range(7):
                x, a = .07 + .13 * i, i * 2.4 - math.pi / 2
                r = float(base(x))
                e, o = .0052 * (1 - .4 * x), pol(1, a, 0)
                c = pol(r * .86, a, zt(x))
                b.ball(c, e, BODY, 22, C('#f2ead8')), b.ball(c + o * e * .55, e * .62, CRYSTAL, 18), b.ball(c + o * e * 1.02, e * .22, BODY, 10, (.002, .002, .003)), b.ring(c + o * e * .25, e * 1.02, e * .16, o)
        elif k == 'webbed':
            for j in range(6):
                b.tube([pol(base(x) * (1 + .8 * math.sin(x * math.pi * 4) ** 2), j * PI2 / 6 + .2 * x, zt(x)) for x in np.linspace(0, .97, 40)], .00042, METAL, 6, 160)
            for i in range(30):
                x = .02 + .031 * i
                R = float(base(x)) * (1 + .8 * math.sin(x * math.pi * 4) ** 2)
                b.tube([pol(R * (1 if h % 2 == 0 else .86), h * PI2 / 12 + .2 * x, zt(x)) for h in range(13)], .00034, METAL, 6, 60, ends=.001)
            for i in range(9):
                x = .06 + .1 * i
                b.ball(pol(float(base(x)) * (1 + .8 * math.sin(x * math.pi * 4) ** 2), i * PI2 / 6 + .2 * x, zt(x)), .0010, VEIN, 10)
        elif k == 'constell':
            P = [pol(float(base(x)) * 1.03, 2.4 * i * .55, zt(x)) for i, x in enumerate(np.linspace(.03, .95, 15))]
            b.tube(np.array([p * [1.02, 1.02, 1] for p in P]), .00045, METAL, 6, 400)
            for i, p in enumerate(P):
                b.gem(p, [(-.0002, .0004), (.0004, .0026 if i % 3 == 0 else .0017), (.0022, .0002)], 4, VEIN, p * [1, 1, 0])
        elif k == 'aurora':
            for j in range(5):
                t = np.linspace(j * .04, 1 - j * .02, 80)
                R = base(t) * (1.05 + .35 * np.sin(t * 9 + j) ** 2)
                b.tube(np.stack([R * np.cos(t * 13 + j * PI2 / 5), R * np.sin(t * 13 + j * PI2 / 5), zt(t)], -1), .0013, VEIN if j % 2 == 0 else METAL, 10, 500, C(['#4dffa6', '#dff5f0', '#4db8ff', '#dff5f0', '#b06bff'][j]))
        elif k == 'candy':
            for x in (.2, .5, .8):
                b.ring((0, 0, zt(x)), float(base(x)) * 1.05, .0016)
        elif k == 'twistglass':
            vein(0, r=.0016, rf=.05)
        elif k == 'smooth':
            vein(1.25)
            for x in (.10, .13, .60):
                b.ring((0, 0, zt(x)), float(base(x)) * 1.02, .0011)
    elif k == 'coral':
        rng = np.random.default_rng(8)
        c = lambda t: np.stack([.004 * np.sin(t * 6), .004 * np.sin(t * 4 + 2)], -1) * smooth(t * 4)[..., None] * smooth((1 - t) * 6)[..., None]
        b.surf(S0, S1, lambda a, t: base(t) * (.97 + .12 * vnoise(N3(a, t, 3, 60), 2)), center=c, tone=lambda a, t: .5 + .6 * vnoise(N3(a, t, 3, 60), 2))
        for i in range(13):
            x, a = .05 + .068 * i, i * 2.4
            p = np.append(c(np.array([x]))[0], zt(x))
            l = .020 * (1 - .6 * x)
            e = p + pol(l, a, l * .9)
            b.tube([p, p + pol(l * .6, a, l * .25), e], lambda s: float(base(x)) * .42 * (1 - .4 * s) * round_ends(len(s), .15), BODY, 12, 16)
            for s in (-1, 1):
                g = e + pol(l * .35, a + s * .9, l * .4)
                b.tube([p + pol(l * .75, a, l * .5), g], float(base(x)) * .22, BODY, 10, 10), b.ball(g, .0013, VEIN, 10)
    elif k == 'floating':
        b.tube([(0, 0, S0), (0, 0, zt(.5)), (0, 0, S1)], .0014, VEIN, 10, 30)
        rng = np.random.default_rng(5)
        for i in range(15):
            x = (i + .5) / 15
            r = float(base(x)) * 1.12
            for j in range(3):
                a = j * 2.094 + i * .7
                h = L / 15 * rng.uniform(.48, .66)
                b.gem(pol(r * .62, a, zt(x)), [(-h, r * .10), (-h * .5, r * .52), (h * .45, r * .46), (h, r * .06)], 5, BODY, (rng.normal() * .12, rng.normal() * .12, 1), b.c1 + (b.c2 - b.c1) * rng.uniform())
    elif k == 'quill':
        b.tube([(0, 0, S0), (0, 0, zt(.5)), (.002, 0, S1)], lambda s: .0042 * (1 - .6 * s), METAL, 14, 60)
        for i in range(64):
            x = .06 + .84 * i / 64
            w = .025 * math.sin(((x - .04) / .92) ** .65 * math.pi) ** .8 + .001
            for s in (-1, 1):
                if (i * 7 + (s > 0) * 3) % 23 == 0:
                    continue
                p = np.array([0, 0, zt(x)])
                e = p + [s * w, 0, w * 1.15]
                m = p + [s * w * .62, 0, w * .45]
                b.tube([p, m, e], lambda q: .0013 * np.sin(np.clip(q * .9 + .1, 0, 1) * math.pi) ** .6 + .0001, BODY, 8, 14, b.c1 + (b.c2 - b.c1) * min(1, abs(x - .5) * 1.6 + .1 * (i % 3)))
        vein(0, r=.0009, rf=.55)
    elif k == 'lattice':
        b.tube([(0, 0, S0), (0, 0, zt(.5)), (0, 0, S1)], .0016, VEIN, 10, 30)
        for j in range(3):
            b.tube([pol(base(x) * 1.15, j * 2.094, zt(x)) for x in np.linspace(0, 1, 12)], .0013, METAL, 10, 60)
        for i in range(16):
            x, y = i / 16, (i + 1) / 16
            for j in range(3):
                b.tube([pol(base(x) * 1.15, j * 2.094, zt(x)), pol(base(y) * 1.15, (j + (1 if i % 2 else -1)) * 2.094, zt(y))], .0008, BODY, 8, 10)
            b.ball((0, 0, zt(x + .03)), .0024 * (1 - .5 * x), CRYSTAL, 12)
    elif k == 'fork3':
        b.surf(S0, zt(.58), lambda a, t: base(t * .58) * (1 + .12 * np.cos(3 * a - 9 * t)), nv=500)
        for j in range(3):
            a = j * 2.094 - 9
            b.tube([pol(.0030, a, zt(.55)), pol(.0105, a, zt(.68)), pol(.0115, a, zt(.86)), pol(.0040, a, .446)], lambda s: .0034 * (1 - s) ** .6 + .0002, METAL, 16, 90)
        b.gem((0, 0, zt(.86)), [(-.016, .0004), (-.004, .0050), (.005, .0044), (.018, .0003)], 6, CRYSTAL)
        for i in range(3):
            b.ring((0, 0, zt(.63 + .07 * i)), .0072 + .001 * i, .0006, mat=VEIN)
        vein(1, r=.0008)
    elif k == 'double':
        for j in range(2):
            t = np.linspace(0, 1, 110)
            R = .0058 * (1 - .55 * t) + .0004
            P = np.stack([R * np.cos(t * 24 + j * math.pi), R * np.sin(t * 24 + j * math.pi), zt(t)], -1)
            S = sweep(catmull(P, b.n(900, 120)), .0036 * (1 - .55 * np.linspace(0, 1, b.n(900, 120))), b.n(26, 8))
            h = np.linspace(0, 1, len(S))[:, None, None] * 2.5 + j * .5
            b.G.grid(S, .62 + .38 * np.cos(PI2 * (h + np.array([0, .33, .67]))) * np.ones(S.shape), BODY)
        b.tube([(0, 0, S0), (0, 0, zt(.5)), (0, 0, S1)], .0013, VEIN, 8, 20)


# ================================================================= 촉
def tip(b, k):
    z, e = .424, LENGTH
    if k == 'none':
        return
    if k not in ('brush', 'nib', 'keybit', 'cut', 'hand'):
        b.lathe([(z - .003, .0030), (z - .002, .0045), (z, .0047), (z + .002, .0038), (z + .005, .0040), (z + .006, .0028)])
    if k in ('shard', 'needle', 'prism', 'spear'):
        r = dict(shard=.0032, needle=.0019, prism=.0036, spear=.0044)[k]
        b.gem((0, 0, z + .004), [(0, r * .6), (.007, r), (e - z - .004, .0001)], dict(shard=6, needle=8, prism=3, spear=4)[k], METAL if k == 'spear' else CRYSTAL, twist=0 if k in ('prism', 'spear') else .3)
    elif k in ('drop', 'pearl', 'lens', 'bud'):
        b.ball((0, 0, .440), dict(drop=(.0040, .0040, .0100), pearl=.0060, lens=(.0062, .0026, .0062), bud=(.0045, .0045, .0075))[k], CRYSTAL if k != 'pearl' else METAL, 28)
        if k == 'lens':
            b.ring((0, 0, .440), .0066, .0012, (0, 1, 0))
        if k == 'bud':
            for i in range(4):
                a = i * PI2 / 4
                b.tube([pol(.002, a, z + .003), pol(.0052, a, .436), pol(.0038, a, .444)], .0011, BODY, 8, 18, taper=.7)
        b.gem((0, 0, .446), [(0, .0012), (e - .446, .0001)], 6, METAL)
    elif k == 'flame':
        for i in range(4):
            a = i * PI2 / 4
            b.tube([pol(.002, a, z), pol(.0055, a + .5, z + .009), pol(.0030, a + 1.1, z + .018), pol(.0008, a + 1.5, e)], lambda s: .0022 * (1 - s) ** .7 + .0001, VEIN if i % 2 else METAL, 10, 30)
    elif k in ('fork', 'fang'):
        for s in ((-1, 1) if k == 'fork' else (1,)):
            b.tube([(0, 0, z), (s * .0055, 0, z + .008), (s * .0055, 0, z + .018), (s * .0012, 0, e)], lambda q: .0020 * (1 - q) ** .5 + .0002, METAL, 12, 30)
        b.ball((0, 0, .441), .0022, VEIN, 14)
    elif k == 'moon':
        b.ring((0, 0, .441), .0085, .0021, (0, 1, 0), METAL, 50, -2.1 - .35, 2.1 - .35, True), b.ball((0, 0, .441), .0026, CRYSTAL, 16)
    elif k == 'star':
        a = np.arange(10) * PI2 / 10
        r = np.where(np.arange(10) % 2 == 0, .0110, .0045)
        b.plate(np.stack([r * np.sin(a), a * 0, .441 + r * np.cos(a)], -1), .0026, mat=METAL, bulge=1), b.ball((0, 0, .441), .0030, VEIN, 14)
    elif k == 'brush':
        b.lathe([(z - .006, .0036), (z - .005, .0056), (z + .002, .0058), (z + .003, .0050)])
        for i in range(70):
            a, r = i * 2.4, math.sqrt((i + .5) / 70)
            b.tube([pol(.0044 * r, a, z), pol(.0068 * r, a, z + .010), pol(.0040 * r, a, z + .020), pol(.0006, a, e + .002 * (1 - r))], .00055, BODY, 5, 14, C('#0c0c10') if r > .5 else C('#d8d4c8'), taper=.6)
    elif k == 'nib':
        b.plate([(-.0012, 0, z - .004), (-.0052, 0, z + .008), (-.0040, 0, z + .016), (0, 0, e), (.0040, 0, z + .016), (.0052, 0, z + .008), (.0012, 0, z - .004)], .0016), b.tube([(0, -.002, z + .009), (0, -.0014, e - .002)], .0004, VEIN, 6, 10)
    elif k == 'keybit':
        b.tube([(0, 0, z - .004), (0, 0, e)], .0030, METAL, 14, 20)
        for zz, l in ((.426, .012), (.433, .008), (.4405, .013)):
            b.plate([(.001, 0, zz), (l, 0, zz), (l, 0, zz + .004), (.001, 0, zz + .004)], .0016, bulge=1)
        b.ball((0, 0, .448), .0020, VEIN, 12)
    elif k == 'cut':
        P = b.surf(z - .004, .446, lambda a, t: .0036 + 0 * a, BODY, 40, 30)
        b.gem((0, 0, .443), [(0, .0028), (.004, .0022), (e - .443, .0001)], 6, CRYSTAL)
    elif k == 'hand':
        b.gem((0, 0, .434), [(-.006, .0004), (0, .0040), (.018, .0001)], 4, CRYSTAL)


def build(index, mats, detail=1.0, collection=None, name=None):
    """index: 0..34"""
    s = SPECS[index]
    if index == 0:
        return W0.build_wand(name or 'Wand_01_gloamspire', mats, detail, collection)
    b = B(s, detail)
    pommel(b, s[4]), handle(b, s[5]), guard(b, s[6]), shaft(b, s[7]), tip(b, s[8])
    return b.G.build(name or f'Wand_{index + 1:02d}_{s[0]}', mats, collection)
