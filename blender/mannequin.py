"""관절 마네킹 – 메시, 아마추어, 자체 IK 포즈 솔버.

캐릭터 좌표계: 앞 +X, 왼쪽 +Y, 위 +Z.   세그먼트 좌표계: +Y = 뼈 방향, +Z = 앞(손은 손등).
"""
import math
import numpy as np
import bpy
from mathutils import Matrix
from geo import Geo, norm, smooth, catmull, sweep, loft, ball, round_ends, vnoise, fbm
import wand as W

UA, FA, TH, SH = 0.285, 0.255, 0.410, 0.405
HIP, SHO = 0.093, 0.188
GRIP_A = math.radians(50)
BODY, JOINT = 0, 1
PARENT = {'pelvis': None, 'abdomen': 'pelvis', 'chest': 'abdomen', 'neck': 'chest', 'head': 'neck'}
for _s in 'LR':
    PARENT.update({f'upperarm.{_s}': 'chest', f'forearm.{_s}': f'upperarm.{_s}', f'hand.{_s}': f'forearm.{_s}',
                   f'thigh.{_s}': 'pelvis', f'shin.{_s}': f'thigh.{_s}', f'foot.{_s}': f'shin.{_s}'})
BLEN = dict(pelvis=.1, abdomen=.12, chest=.3, neck=.09, head=.24, upperarm=UA, forearm=FA, hand=.18, thigh=TH, shin=SH, foot=.2)


# ================================================================= mesh
def grip_frame(side):
    """손 좌표계에서 지팡이 손잡이의 중심과 방향."""
    ts = -1 if side == 'R' else 1
    d = np.array([ts * math.cos(GRIP_A), math.sin(GRIP_A), 0])
    q = np.array([-ts * math.sin(GRIP_A), math.cos(GRIP_A), 0])
    return np.array([0, 0.070, -0.0295]), d, q, ts


def finger(G, path, r0, r1, bone, col, joints=(.36, .68)):
    n = 60
    P = catmull(path, n)
    s = np.linspace(0, 1, n)
    r = (r0 + (r1 - r0) * s) * round_ends(n, .10)
    for j in joints:
        r = r * (1 - .20 * np.exp(-((s - j) / .018) ** 2))
    G.grid(sweep(P, r, 18), col, BODY, bone)


def build_mesh(name, mats, color, wand_hand=None, collection=None, detail=1.0):
    G = Geo()
    color = np.array(color)

    def part(rings, bone, nu=56, nv=64, fn=None):
        P = loft(rings, max(14, int(nu * detail)), max(14, int(nv * detail)))
        if fn:
            P = fn(P)
        g = fbm(np.stack([P[..., 0] * 90, P[..., 1] * 7 + len(bone), P[..., 2] * 90], -1), 4, len(bone))
        G.grid(P, color * (1 + .22 * g)[..., None], BODY, bone)

    def chest_fn(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        f = smooth(z / .05)
        d = .010 * np.exp(-((np.abs(x) - .068) / .048) ** 2 - ((y - .185) / .05) ** 2)      # 가슴판
        d -= .007 * np.exp(-(x / .010) ** 2) * smooth((y - .02) / .06) * smooth((.27 - y) / .05)
        d -= .006 * np.exp(-((y - .118 + .35 * np.abs(x)) / .008) ** 2)                     # 갈비 곡선 홈
        b = smooth(-z / .05)
        P[..., 2] += d * f + .008 * b * np.exp(-(x / .012) ** 2)
        return P
    part([(-.012, 0, 0, .052, .045, 2), (0, 0, .004, .098, .074, 2.1), (.06, 0, .012, .126, .094, 2.3), (.14, 0, .018, .150, .108, 2.4),
          (.20, 0, .012, .158, .104, 2.5), (.252, 0, 0, .142, .080, 2.4), (.288, 0, -.008, .088, .058, 2.1), (.308, 0, -.010, .050, .044, 2),
          (.313, 0, -.010, .02, .02, 2)], 'chest', 96, 110, chest_fn)
    part([(-.035, 0, 0, .03, .03, 2), (-.022, 0, 0, .078, .062, 2), (.03, 0, .003, .100, .080, 2), (.08, 0, .004, .102, .081, 2),
          (.125, 0, .002, .080, .064, 2), (.14, 0, 0, .03, .03, 2)], 'abdomen')
    part([(-.122, 0, 0, .025, .025, 2), (-.108, 0, 0, .078, .060, 2.2), (-.055, 0, -.004, .134, .094, 2.4), (.01, 0, -.004, .136, .093, 2.4),
          (.055, 0, 0, .112, .080, 2.2), (.076, 0, 0, .05, .045, 2)], 'pelvis', 72, 64)
    part([(-.012, 0, 0, .03, .03, 2), (0, 0, 0, .047, .046, 2), (.04, 0, .002, .041, .041, 2), (.085, 0, .006, .042, .044, 2), (.1, 0, .008, .025, .025, 2)], 'neck', 40, 40)

    def head_fn(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        f = smooth(z / .04)
        d = .013 * np.exp(-(x / .0105) ** 2) * smooth((y - .070) / .012) * smooth((.128 - y) / .05)      # 콧대
        d -= .010 * np.exp(-((np.abs(x) - .029) / .017) ** 2 - ((y - .114) / .014) ** 2)                 # 눈 음각
        d += .004 * np.exp(-((y - .136) / .010) ** 2) * np.exp(-(x / .05) ** 2)
        d -= .004 * np.exp(-(x / .02) ** 2 - ((y - .050) / .004) ** 2)
        P[..., 2] += d * f
        return P
    part([(-.004, 0, .030, .012, .018, 2), (.004, 0, .032, .030, .040, 2), (.028, 0, .030, .046, .056, 2.1), (.065, 0, .018, .062, .078, 2.1),
          (.112, 0, .006, .072, .091, 2.1), (.160, 0, -.002, .074, .093, 2), (.200, 0, -.006, .062, .078, 2), (.224, 0, -.008, .038, .048, 2),
          (.232, 0, -.008, .012, .015, 2)], 'head', 110, 120, head_fn)

    for s in 'LR':
        sg = 1 if s == 'R' else -1       # 바깥쪽 부호 (팔·다리 로컬 X = 오른쪽)
        G.grid(ball((0, 0, 0), .054), 1, JOINT, f'upperarm.{s}')
        part([(.018, 0, 0, .025, .025, 2), (.030, 0, 0, .042, .044, 2), (.085, 0, 0, .049, .052, 2.1), (.16, 0, .004, .044, .047, 2),
              (.225, 0, 0, .036, .037, 2), (.254, 0, 0, .031, .031, 2), (.262, 0, 0, .015, .015, 2)], f'upperarm.{s}')
        G.grid(ball((0, 0, 0), .0345), 1, JOINT, f'forearm.{s}')
        part([(.016, 0, 0, .018, .018, 2), (.026, 0, 0, .034, .035, 2), (.075, 0, 0, .041, .042, 2.1), (.15, 0, 0, .034, .035, 2),
              (.212, 0, 0, .025, .026, 2), (.234, 0, 0, .022, .022, 2), (.240, 0, 0, .01, .01, 2)], f'forearm.{s}')
        G.grid(ball((0, 0, 0), .0215), 1, JOINT, f'hand.{s}')
        part([(.008, 0, 0, .012, .010, 2.2), (.016, 0, 0, .025, .015, 2.4), (.045, 0, 0, .036, .0175, 2.6), (.080, 0, 0, .041, .016, 2.7),
              (.098, 0, -.001, .039, .012, 2.6), (.104, 0, -.002, .028, .006, 2.4)], f'hand.{s}', 40, 40)
        c, d, q, ts = grip_frame(s)
        n = np.array([0, 0, 1.0])
        b = f'hand.{s}'
        if wand_hand == s:
            for i in range(4):
                r = [.0092, .0095, .0090, .0078][i]
                K = np.array([ts * (.031 - .0205 * i), .096 - .0022 * i * i, -.002])
                C = c + d * ((K - c) @ d * .92)
                R = .0132 + r * .92
                circ = [C + R * (math.cos(p) * n + math.sin(p) * q) for p in np.radians([52, 95, 140, 185, 228, 262])]
                finger(G, [K - [0, .012, .003], K + [0, .004, 0]] + circ, r * 1.06, r * .86, b, color)
            R = .0132 + .0095
            pt = lambda a, sd: c + d * sd + R * (math.cos(math.radians(a)) * n + math.sin(math.radians(a)) * q)
            finger(G, [np.array([ts * .026, .022, -.004]), np.array([ts * .041, .040, -.012]), pt(-62, .030), pt(-88, .050), pt(-100, .070)],
                   .0125, .0092, b, color, (.45, .75))
        else:
            for i in range(4):
                r = [.0090, .0094, .0088, .0076][i]
                L = [.074, .082, .076, .060][i]
                x0 = ts * (.031 - .0205 * i)
                fan = ts * (.10 - .075 * i)
                pts = [np.array([x0, .088 - .002 * i * i, 0])]
                a = .10 + .04 * i
                for l, k in ((.16, 0), (.28, .22), (.28, .34), (.28, .34)):
                    a += k
                    pts.append(pts[-1] + L * 1.12 * l * np.array([math.sin(fan), math.cos(a), -math.sin(a)]))
                finger(G, pts, r * 1.05, r * .80, b, color, (.44, .72))
            finger(G, [np.array([ts * .022, .022, -.004]), np.array([ts * .044, .044, -.012]), np.array([ts * .058, .070, -.020]),
                       np.array([ts * .063, .094, -.028])], .0125, .0088, b, color, (.42, .74))

        G.grid(ball((0, 0, 0), .058), 1, JOINT, f'thigh.{s}')
        part([(.010, 0, 0, .03, .03, 2), (.024, sg * .004, 0, .062, .066, 2.1), (.09, sg * .004, .004, .073, .082, 2.1), (.19, 0, .006, .067, .076, 2.1),
              (.30, 0, .002, .052, .057, 2), (.362, 0, 0, .045, .047, 2), (.378, 0, 0, .02, .02, 2)], f'thigh.{s}', 60, 72)
        G.grid(ball((0, 0, .004), (.044, .044, .046)), 1, JOINT, f'shin.{s}')
        part([(.024, 0, 0, .02, .02, 2), (.036, 0, 0, .041, .043, 2), (.12, 0, -.012, .047, .054, 2.1), (.22, 0, -.008, .039, .043, 2),
              (.33, 0, 0, .029, .031, 2), (.376, 0, 0, .026, .028, 2), (.384, 0, 0, .012, .012, 2)], f'shin.{s}', 56, 68)
        G.grid(ball((0, 0, 0), .0305), 1, JOINT, f'foot.{s}')
        part([(-.066, 0, -.058, .012, .010, 2), (-.058, 0, -.055, .028, .024, 2.3), (-.02, 0, -.044, .035, .039, 2.4), (.03, 0, -.043, .037, .040, 2.5),
              (.09, 0, -.058, .043, .026, 2.6), (.145, 0, -.066, .045, .018, 2.6), (.182, 0, -.069, .036, .014, 2.4), (.196, 0, -.070, .014, .007, 2)], f'foot.{s}')
    ob = G.build(name, mats, collection)
    return ob


# ================================================================= solver
def rot(axis, a):
    c, s = math.cos(a), math.sin(a)
    x, y, z = norm(axis)
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
                     [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
                     [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


def ypr(yaw, pitch, roll):
    """yaw: 왼쪽 +, pitch: 앞으로 숙임 +, roll: 오른쪽 기울임 + (도)."""
    r = math.radians
    return rot((0, 0, 1), r(yaw)) @ rot((0, 1, 0), r(pitch)) @ rot((1, 0, 0), r(roll))


BASIS = np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0.0]])    # 몸통 세그먼트: X=왼쪽, Y=위, Z=앞


def seg(y, z):
    y = norm(y)
    z = norm(np.asarray(z) - y * np.dot(z, y))
    return np.stack([np.cross(y, z), y, z], 1)


def M4(R, p):
    m = np.eye(4)
    m[:3, :3], m[:3, 3] = R, p
    return m


def ik2(S, T, a, b, pole):
    v = T - S
    L = np.linalg.norm(v)
    d = min(max(L, abs(a - b) + 1e-3), (a + b) * .9985)
    u = v / (L + 1e-9)
    T = S + u * d
    c = (a * a + d * d - b * b) / (2 * a * d)
    p = norm(np.asarray(pole, float) - u * np.dot(pole, u))
    E = S + a * (u * c + p * math.sqrt(max(0, 1 - c * c)))
    return E, T, p


REST = dict(pos=(0, 0, 0), pel=(0, 0, 0), spine=(0, 0, 0), head=(0, 0, 0),
            rh=(.05, -.235, .885), re=(-1, -.35, 0), wd=(.15, 0, -1), wn=(0, -1, 0),
            lh=(.05, .235, .885), le=(-1, .35, 0), ld=(.1, 0, -1), ln=(0, 1, 0),
            rf=(0, -.10, .085), ry=(-8, 0), lf=(0, .10, .085), ly=(8, 0),
            root=(0, 0, 0), rrot=(0, 0, 0), pivot=(-.06, 0, 0))


def solve(p, wand_hand=None):
    """포즈 파라미터 → {뼈: 4x4 (캐릭터 공간)}"""
    P = {k: np.asarray(v, float) for k, v in p.items()}
    out = {}
    Rp = ypr(*P['pel'])
    pc = np.array([0, 0, .95]) + P['pos']
    out['pelvis'] = M4(Rp @ BASIS, pc)
    sp = P['spine']
    Ra = Rp @ ypr(*(sp * .45))
    a0 = pc + Rp @ np.array([0, 0, .085])
    out['abdomen'] = M4(Ra @ BASIS, a0)
    Rc = Rp @ ypr(*sp)
    c0 = a0 + Ra @ np.array([0, 0, .125])
    out['chest'] = M4(Rc @ BASIS, c0)
    n0 = c0 + Rc @ np.array([-.010, 0, .305])
    Rn = Rc @ ypr(*(P['head'] * .4))
    out['neck'] = M4(Rn @ BASIS, n0)
    Rh = Rc @ ypr(*P['head'])
    out['head'] = M4(Rh @ BASIS, n0 + Rn @ np.array([.004, 0, .092]))
    for s, sg in (('R', -1), ('L', 1)):
        k = s.lower()
        S = c0 + Rc @ np.array([-.004, sg * SHO, .243])
        E, Tw, pole = ik2(S, P[k + 'h'], UA, FA, P[k + 'e'])
        out[f'upperarm.{s}'] = M4(seg(E - S, -pole), S)
        out[f'forearm.{s}'] = M4(seg(Tw - E, -pole if np.linalg.norm(np.cross(Tw - E, pole)) > .02 else E - S), E)
        if s == wand_hand:
            w = norm(P['wd'])
            n = norm(P['wn'] - w * np.dot(P['wn'], w))
            q = np.cross(w, n) * (1 if s == 'R' else -1)
            y = math.sin(GRIP_A) * w + math.cos(GRIP_A) * q
            R = seg(y, n)
        elif s == 'R':
            R = seg(P['wd'], P['wn'])
        else:
            R = seg(P['ld'], P['ln'])
        out[f'hand.{s}'] = M4(R, Tw)
        H = pc + Rp @ np.array([0, sg * HIP, -.05])
        yaw, pit = P[k + 'y']
        Rf = ypr(yaw, pit, 0)
        fwd = Rf @ np.array([1, 0, 0])
        K, A, kp = ik2(H, P[k + 'f'], TH, SH, norm(rot((0, 0, 1), math.radians(yaw)) @ np.array([1, 0, 0]) + Rp @ np.array([.6, 0, 0])))
        out[f'thigh.{s}'] = M4(seg(K - H, kp), H)
        out[f'shin.{s}'] = M4(seg(A - K, kp), K)
        out[f'foot.{s}'] = M4(seg(fwd, Rf @ np.array([0, 0, 1])), A)
    if np.any(P['root']) or np.any(P['rrot']):
        R = ypr(*P['rrot'])
        X = M4(R, P['root'] + P['pivot'] - R @ P['pivot'])
        out = {b: X @ m for b, m in out.items()}
    return out


def wand_matrix(hand_m, side='R'):
    """손 행렬 → 지팡이 행렬 (캐릭터 공간)."""
    c, d, q, _ = grip_frame(side)
    y = np.array([0, 0, 1.0])
    R = np.stack([np.cross(y, d), y, d], 1)
    return hand_m @ M4(R, c - d * W.GRIP_Z)


# ================================================================= keys
class Track:
    """포즈 키프레임 트랙. key(t, ease, **params) – 지정하지 않은 값은 직전 키를 상속."""

    def __init__(self, **start):
        self.k = [(0, 'io', {**REST, **start})]

    def key(self, t, ease='io', **kw):
        self.k.append((t, ease, {**self.k[-1][2], **kw}))
        return self

    def at(self, t):
        if t <= self.k[0][0]:
            return dict(self.k[0][2])
        for (t0, _, a), (t1, e, b) in zip(self.k, self.k[1:]):
            if t <= t1:
                x = (t - t0) / max(t1 - t0, 1e-6)
                x = {'io': x * x * (3 - 2 * x), 'in': x ** 2.2, 'out': 1 - (1 - x) ** 2.6, 'lin': x}[e]
                return {k: np.asarray(a[k], float) * (1 - x) + np.asarray(b[k], float) * x for k in a}
        return dict(self.k[-1][2])


# ================================================================= armature
def build_character(name, mats, color, wand_hand=None, collection=None, detail=1.0):
    col = collection or bpy.context.scene.collection
    rest = solve(REST, wand_hand)
    me = build_mesh(name + '_Mesh', mats, color, wand_hand, col, detail)
    # 세그먼트 로컬 → 레스트 포즈
    V = np.empty(len(me.data.vertices) * 3, np.float32)
    me.data.vertices.foreach_get('co', V)
    V = V.reshape(-1, 3).astype(float)
    g = np.empty(len(V), int)
    for i, v in enumerate(me.data.vertices):
        g[i] = v.groups[0].group
    for vg in me.vertex_groups:
        m = rest[vg.name]
        s = g == vg.index
        V[s] = V[s] @ m[:3, :3].T + m[:3, 3]
    me.data.vertices.foreach_set('co', V.astype(np.float32).ravel())
    me.data.update()
    ad = bpy.data.armatures.new(name + '_Rig')
    arm = bpy.data.objects.new(name, ad)
    col.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for b, par in PARENT.items():
        e = ad.edit_bones.new(b)
        e.head, e.tail = (0, 0, 0), (0, BLEN[b.split('.')[0]], 0)
        e.matrix = Matrix(rest[b].tolist())
        if par:
            e.parent = ad.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    me.parent = arm
    me.modifiers.new('Rig', 'ARMATURE').object = arm
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    return arm, me


def key_pose(arm, pose, frame, last={}):
    """캐릭터 공간 행렬을 뼈 로컬 키프레임으로 굽는다."""
    for b, par in PARENT.items():
        pb = arm.pose.bones[b]
        R = np.array(pb.bone.matrix_local)
        base = pose[par] @ np.linalg.inv(np.array(arm.data.bones[par].matrix_local)) @ R if par else R
        l, q, _ = Matrix((np.linalg.inv(base) @ pose[b]).tolist()).decompose()
        k = (arm.name, b)
        if k in last and last[k].dot(q) < 0:
            q.negate()
        last[k] = q.copy()
        pb.rotation_quaternion = q
        pb.keyframe_insert('rotation_quaternion', frame=frame)
        if par is None or l.length > 2e-4:
            pb.location = l
            pb.keyframe_insert('location', frame=frame)
