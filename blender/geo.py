"""절차적 지오메트리 도구 (numpy) – 노이즈, 로프트, 스윕, 회전체, 메시 누적기."""
import math
import numpy as np
import bpy


def norm(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


# ---------------------------------------------------------------- noise
def vnoise(p, seed=0):
    """3D 밸류 노이즈, 결과 범위 -1..1."""
    p = np.asarray(p, float)
    i = np.floor(p).astype(np.int64)
    f = p - i
    u = f * f * (3 - 2 * f)

    def h(dx, dy, dz):
        n = ((i[..., 0] + dx) * 73856093) ^ ((i[..., 1] + dy) * 19349663) \
            ^ ((i[..., 2] + dz) * 83492791) ^ (seed * 6542989)
        n &= 0x7FFFFFFF
        n = ((n ^ (n >> 13)) * 1274126177) & 0x7FFFFFFF
        n = ((n ^ (n >> 16)) * 1103515245) & 0x7FFFFFFF
        return n / 0x7FFFFFFF * 2 - 1

    def mix(a, b, t):
        return a + (b - a) * t
    x0 = mix(mix(h(0, 0, 0), h(1, 0, 0), u[..., 0]), mix(h(0, 1, 0), h(1, 1, 0), u[..., 0]), u[..., 1])
    x1 = mix(mix(h(0, 0, 1), h(1, 0, 1), u[..., 0]), mix(h(0, 1, 1), h(1, 1, 1), u[..., 0]), u[..., 1])
    return mix(x0, x1, u[..., 2])


def fbm(p, octaves=4, seed=0):
    p = np.asarray(p, float)
    s, a = 0, 0.5
    for o in range(octaves):
        s = s + a * vnoise(p * 2 ** o, seed + o * 17)
        a *= 0.5
    return s


# ---------------------------------------------------------------- curves
def catmull(keys, n):
    """행(row) 단위 Catmull-Rom 보간. 모든 열을 함께 보간한다."""
    k = np.asarray(keys, float)
    m = len(k)
    k = np.vstack([2 * k[0] - k[1], k, 2 * k[-1] - k[-2]])
    t = np.linspace(0, m - 1, n)
    i = np.minimum(t.astype(int), m - 2)
    f = (t - i)[:, None]
    p0, p1, p2, p3 = k[i], k[i + 1], k[i + 2], k[i + 3]
    return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f ** 2
                  + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)


def frames(path):
    """평행 이동 프레임(비틀림 최소)."""
    T = norm(np.gradient(path, axis=0))
    a = np.array([0, 0, 1.0]) if abs(T[0][2]) < 0.9 else np.array([1.0, 0, 0])
    N = np.zeros_like(T)
    N[0] = norm(np.cross(np.cross(T[0], a), T[0]))
    for i in range(1, len(T)):
        v = N[i - 1] - T[i] * np.dot(N[i - 1], T[i])
        N[i] = norm(v)
    return T, N, np.cross(T, N)


def sweep(path, radius, nu=16):
    """경로를 따라 원형 단면을 훑은 격자 (nv, nu, 3)."""
    path = np.asarray(path, float)
    r = np.broadcast_to(np.asarray(radius, float), (len(path),))
    _, N, B = frames(path)
    a = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    c, s = np.cos(a)[None, :, None], np.sin(a)[None, :, None]
    return path[:, None] + r[:, None, None] * (c * N[:, None] + s * B[:, None])


def round_ends(n, k=0.12):
    """양 끝이 둥글게 닫히는 0..1 반경 프로파일."""
    t = np.linspace(0, 1, n)
    e = np.minimum(np.minimum(t, 1 - t) / k, 1)
    return np.sqrt(np.clip(1 - (1 - e) ** 2, 0, 1)) + 1e-3


def lathe(profile, nu=64, nv=None):
    """(z, r) 프로파일을 z축으로 회전."""
    p = np.asarray(profile, float)
    if nv:
        p = catmull(p, nv)
    a = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    r = np.maximum(p[:, 1:2], 1e-5)
    return np.stack([r * np.cos(a), r * np.sin(a), np.repeat(p[:, :1], nu, 1)], -1)


def loft(rings, nu=48, nv=56):
    """rings: (y, cx, cz, rx, rz, 지수) – y축을 뼈 방향으로 하는 초타원 로프트."""
    k = catmull(rings, nv)
    a = -np.linspace(0, 2 * math.pi, nu, endpoint=False)      # 바깥쪽 법선 유지
    c, s = np.cos(a)[None], np.sin(a)[None]
    e = 2 / np.maximum(k[:, 5:6], 1)
    x = k[:, 1:2] + np.maximum(k[:, 3:4], 1e-4) * np.sign(c) * np.abs(c) ** e
    z = k[:, 2:3] + np.maximum(k[:, 4:5], 1e-4) * np.sign(s) * np.abs(s) ** e
    return np.stack([x, np.repeat(k[:, :1], nu, 1), z], -1)


def ball(c, r, nu=32, nv=20):
    t = np.linspace(math.pi - 0.02, 0.02, nv)
    a = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    r = np.broadcast_to(np.asarray(r, float), (3,))
    return np.asarray(c) + np.stack([r[0] * np.sin(t)[:, None] * np.cos(a),
                                     r[1] * np.sin(t)[:, None] * np.sin(a),
                                     r[2] * np.repeat(np.cos(t)[:, None], nu, 1)], -1)


# ---------------------------------------------------------------- mesh accumulator
class Geo:
    """여러 격자를 하나의 메시로 모은다 (정점색·재질·뼈 가중치 포함)."""

    def __init__(self):
        self.v, self.f, self.c, self.m, self.g, self.flat = [], [], [], [], [], []
        self.n = 0

    def add(self, verts, faces, color=(1, 1, 1), mat=0, bone=None, flat=False):
        verts = np.asarray(verts, float).reshape(-1, 3)
        col = np.broadcast_to(np.asarray(color, float), (len(verts), 3))
        for f in faces:
            f = np.asarray(f, int)
            if len(f):
                self.f.append(f + self.n)
                self.m.append(np.full(len(f), mat))
                self.flat.append(np.full(len(f), not flat))
        self.v.append(verts)
        self.c.append(col)
        self.g.append((bone, self.n, len(verts)))
        self.n += len(verts)

    def grid(self, P, color=(1, 1, 1), mat=0, bone=None, caps=True, flat=False):
        nv, nu = P.shape[:2]
        i = np.arange(nv * nu).reshape(nv, nu)
        j = np.roll(i, -1, 1)
        q = np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1).reshape(-1, 4)
        v = P.reshape(-1, 3)
        col = np.broadcast_to(np.asarray(color, float), P.shape).reshape(-1, 3)
        faces = [q]
        if caps:
            v = np.vstack([v, P[0].mean(0), P[-1].mean(0)])
            col = np.vstack([col, col[:1], col[-1:]])
            a, b = nv * nu, nv * nu + 1
            faces.append(np.stack([np.full(nu, a), j[0], i[0]], -1))
            faces.append(np.stack([np.full(nu, b), i[-1], j[-1]], -1))
        self.add(v, faces, col, mat, bone, flat)

    def build(self, name, mats, collection=None, color_layer=True):
        V = np.vstack(self.v)
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(V))
        me.vertices.foreach_set('co', V.astype(np.float32).ravel())
        sizes = np.concatenate([np.full(len(f), f.shape[1]) for f in self.f])
        loops = np.concatenate([f.ravel() for f in self.f])
        me.loops.add(len(loops))
        me.loops.foreach_set('vertex_index', loops.astype(np.int32))
        me.polygons.add(len(sizes))
        me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(sizes)[:-1]]).astype(np.int32))
        for m in mats:
            me.materials.append(m)
        me.polygons.foreach_set('material_index', np.concatenate(self.m).astype(np.int32))
        me.polygons.foreach_set('use_smooth', np.concatenate(self.flat).astype(bool))
        me.update(calc_edges=True)
        if color_layer:
            C = np.vstack(self.c)
            at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
            at.data.foreach_set('color', np.hstack([C, np.ones((len(C), 1))]).astype(np.float32).ravel())
        me.validate()
        ob = bpy.data.objects.new(name, me)
        (collection or bpy.context.scene.collection).objects.link(ob)
        for bone, start, count in self.g:
            if bone:
                vg = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone)
                vg.add(list(range(start, start + count)), 1.0, 'REPLACE')
        return ob
