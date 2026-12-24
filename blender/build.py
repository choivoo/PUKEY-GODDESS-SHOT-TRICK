"""블렌더 씬 빌드: 무대 · 마네킹 · 지팡이 · 주문 VFX · 카메라 · 조명을 코드만으로 만든다.

  blender -b -P blender/build.py -- --blend out/reel.blend                          지팡이 35종 진열 + 대표 주문 8개
  blender -b -P blender/build.py -- --blend out/one.blend --spell voidra --wand 19  주문 하나를 처음부터 끝까지
  python  blender/build.py --blend ...                                              (pip install bpy)
Blender GUI 에서는 Scripting 탭에서 열고 ▶ 를 누르면 현재 씬에 만들어진다.
"""
import argparse
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import numpy as np
from mathutils import Matrix, Vector
import materials as M
import choreo as C
import vfx
import wands as WD
from choreo import CM, TM
from geo import vnoise, smooth
from mannequin import build_character, key_pose, wand_matrix
from spells import BY_KEY, rgb

FPS, WALL, LENGTH = 30, 84, .452
WALL_AT = Vector((0, 0, 60))
#        주문          지팡이 번호  카메라 방위(도)
REEL = [('tormenca', 1, 0), ('necroviris', 11, -10), ('glacielo', 3, 14), ('fulgurcan', 4, -6), ('arborel', 5, 10), ('voidra', 8, -16), ('custodia', 6, 24), ('omegarion', 7, 0)]


def segments(items, full=False):
    """(주문, 지팡이, 방위, 전역 시작 프레임, t0, t1) 목록"""
    out, f = [], 1 if full else WALL + 1
    for key, wand, yaw in items:
        sp = BY_KEY[key]
        g = C.GESTURES[sp['g']]
        H = g['F'] + sp['trav']
        t0, t1 = (0, vfx.spell_len(sp)) if full else (max(0, g['F'] - 17), H + (46 if key in ('necroviris', 'arborel', 'omegarion') else 38))
        out.append((sp, wand - 1, yaw, f, t0, t1))
        f += t1 - t0
    return out, f - 1


def collection(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def look(loc, to, roll=0):
    m = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_matrix().to_4x4()
    return Matrix.Translation(loc) @ m @ Matrix.Rotation(roll, 4, 'Z')


def light(col, name, kind, loc, to, energy, color, size=1.0, **kw):
    l = bpy.data.lights.new(name, kind)
    l.energy, l.color = energy, color
    if kind == 'AREA':
        l.shape, l.size = 'DISK', size
    else:
        l.shadow_soft_size = size
    for k, v in kw.items():
        setattr(l, k, v)
    o = bpy.data.objects.new(name, l)
    o.matrix_world = look(loc, to)
    col.objects.link(o)
    return o


# ------------------------------------------------------------------ actors
def build_actors(segs, detail=.5):
    ca = collection('Actors')
    caster, _ = build_character('Caster', M.mannequin_materials('Caster', (1, 1, 1), (.30, .20, .09)), (.60, .47, .34), 'R', ca, 1)
    target, _ = build_character('Target', M.mannequin_materials('Target', (1, 1, 1), (.10, .11, .13)), (.105, .125, .17), None, ca, 1)
    caster.matrix_world, target.matrix_world = Matrix(CM.tolist()), Matrix(TM.tolist())
    rest = np.array(caster.data.bones['hand.R'].matrix_local)
    made = {}
    for sp, wi, _, f0, t0, t1 in segs:                  # 포즈를 넣기 전(레스트 자세)에 모두 쥐여 준다
        if wi not in made:
            spec = WD.SPECS[wi]
            w = WD.build(wi, M.wand_set(spec[0] + '_held', [WD.C(c) for c in spec[9]], spec[10]), detail, ca, 'Held_' + spec[0])
            w.parent, w.parent_type, w.parent_bone = caster, 'BONE', 'hand.R'
            bpy.context.view_layer.update()
            w.matrix_world = Matrix((CM @ wand_matrix(rest)).tolist())
            made[wi] = w
            vfx.vis(w, f0, f0 + t1 - t0)
    for sp, wi, _, f0, t0, t1 in segs:
        for t in range(t0, t1):
            f = f0 + t - t0
            m, sc = C.target(sp['r'], t - C.GESTURES[sp['g']]['F'] - sp['trav'])
            key_pose(caster, C.caster(sp['g'], t), f)
            key_pose(target, m, f)
            target.scale = (sc, sc, sc)
            target.keyframe_insert('scale', frame=f)
    return caster, target


# ------------------------------------------------------------------ stage
def build_stage():
    cs = collection('Stage')
    fl = bpy.data.meshes.new('Floor')
    fl.from_pydata([(-26, -26, 0), (26, -26, 0), (26, 26, 0), (-26, 26, 0)], [], [(0, 1, 2, 3)])
    fl.materials.append(M.floor_material())
    cs.objects.link(bpy.data.objects.new('Floor', fl))
    stone, nt, b = M.base('Monolith')
    M._set(b, Base_Color=(.030, .031, .042), Roughness=.62)
    ns = nt.nodes.new('ShaderNodeTexNoise')
    ns.inputs['Scale'].default_value = 3.5
    ns.inputs['Detail'].default_value = 9
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = .7
    bp.inputs['Distance'].default_value = .05
    nt.links.new(ns.outputs[0], bp.inputs['Height'])
    nt.links.new(bp.outputs[0], b.inputs['Normal'])
    rng = np.random.default_rng(4)
    for k in range(13):                               # 기울어진 육각 선돌 고리
        a = 2 * math.pi * k / 13 + .12
        R = 7.4 + rng.uniform(-.6, .9)
        if math.sin(a) < -.35:
            continue
        h, w = rng.uniform(3.6, 6.8), rng.uniform(.42, .72)
        vs, n = [], 6
        for z, s in ((-.2, 1), (h * .55, .86), (h * .93, .66), (h, .12)):
            for j in range(n):
                q = 2 * math.pi * j / n + .3 * k
                vs.append((s * w * math.cos(q) + z * .02 * rng.normal(), s * w * .7 * math.sin(q), z + (.12 * rng.normal() if z > 1 else 0)))
        fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(3) for j in range(n)] + [tuple(range(18, 24))]
        me = bpy.data.meshes.new('Monolith')
        me.from_pydata(vs, [], fs)
        me.materials.append(stone)
        o = bpy.data.objects.new(f'Monolith_{k:02d}', me)
        o.location = (R * math.cos(a), R * math.sin(a), 0)
        o.rotation_euler = (rng.normal() * .05, rng.normal() * .05, a)
        cs.objects.link(o)
    return cs


def build_lights(segs):
    cl = collection('Lights')
    stage = [(light(cl, 'Key', 'AREA', (-1.2, -3.6, 4.6), (0, 0, .9), 150, (1, .90, .78), 2.0), 150),
             (light(cl, 'Rim_Warm', 'AREA', (-4.2, 3.6, 3.4), (-1.2, 0, 1.1), 210, (1, .70, .52), 1.6), 210),
             (light(cl, 'Rim_Cool', 'AREA', (4.4, 3.4, 3.2), (1.4, 0, 1.0), 230, (.60, .72, 1), 1.6), 230),
             (light(cl, 'Backdrop', 'AREA', (0, 2.6, .3), (0, 8, 3.2), 260, (.50, .32, .26), 5), 260)]
    tip, hit = light(cl, 'VFX_Tip', 'POINT', (0, 0, 1), (1, 0, 1), 0, (1, 0, 0), .05), light(cl, 'VFX_Target', 'POINT', (0, 0, 1), (1, 0, 1), 0, (1, 0, 0), .16)
    for sp, _, _, f0, t0, t1 in segs:
        g = C.GESTURES[sp['g']]
        F, H, E = g['F'], g['F'] + sp['trav'], g['F'] + g['hold']
        a, b = (vfx.lin(rgb(sp[k])) for k in ('c1', 'c2'))
        for t in range(t0, t1):
            f, w = f0 + t - t0, C.world(sp, t)
            fl = 1 + .30 * float(vnoise(np.array([t * .9, sp['id'], 0]), 3))
            e = (smooth((t - g['C']) / (F - g['C'])) * smooth((E + 4 - t) / 10) * 12 + 60 * math.exp(-((t - F) / 2.6) ** 2)) * fl
            h = (190 * math.exp(-(t - H) / 5) + 62 * smooth((H + 72 - t) / 26)) * fl if t >= H else 0
            for o, p, c, v in ((tip, w['tip'], a, e), (hit, w['chest'] + np.array([-.30, -.55, .20]), [.65 * x + .35 * y for x, y in zip(a, b)], h)):
                o.location, o.data.color, o.data.energy = p, c, float(v)
                o.keyframe_insert('location', frame=f)
                o.data.keyframe_insert('color', frame=f)
                o.data.keyframe_insert('energy', frame=f)
            dim = 1 - .60 * min(1, (e + h) / 60)
            for l, v in stage:
                l.data.energy = v * dim
                l.data.keyframe_insert('energy', frame=f)


# ------------------------------------------------------------------ 지팡이 35종 진열
def build_wall():
    """가로 5 × 세로 7. 첫 지팡이를 훑고 뒤로 빠지며 전체를 드러낸다."""
    cw, h = collection('WandWall'), WALL_AT
    order = [i for i in range(35) if i]
    order.insert(17, 0)                                 # 1번을 한가운데에
    for n, i in enumerate(order):
        s = WD.SPECS[i]
        ob = WD.build(i, M.wand_set(s[0], [WD.C(c) for c in s[9]], s[10]), 1 if i == 0 else .4, cw, 'Wand_' + s[0])
        r, c = divmod(n, 5)
        base = Matrix.Translation(h + Vector(((c - 2) * .53, 0, (3 - r) * .185))) @ Matrix.Rotation(math.radians(-4), 4, 'Y') @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        ob.rotation_mode = 'QUATERNION'
        for f in (1, WALL):
            ob.matrix_world = base @ Matrix.Rotation(-.5 + 1.5 * f / WALL + i, 4, 'Z') @ Matrix.Translation((0, 0, -LENGTH / 2))
            ob.keyframe_insert('location', frame=f)
            ob.keyframe_insert('rotation_quaternion', frame=f)
        ob.hide_render = False
        ob.keyframe_insert('hide_render', frame=1)
        ob.hide_render = True
        ob.keyframe_insert('hide_render', frame=WALL + 1)
    light(cw, 'Wall_Key', 'AREA', h + Vector((.5, -1.5, 1.5)), h, 42, (1, .93, .85), .9)
    light(cw, 'Wall_Rim', 'AREA', h + Vector((-1.6, 1.3, .9)), h, 70, (.58, .70, 1), .9)
    light(cw, 'Wall_Rim2', 'AREA', h + Vector((1.7, 1.2, -.6)), h, 55, (1, .66, .50), .9)
    d = bpy.data.cameras.new('Cam_Wall')
    d.lens, d.clip_start = 50, .005
    d.dof.use_dof, d.dof.aperture_fstop = True, 5.6
    o = bpy.data.objects.new('Cam_Wall', d)
    cw.objects.link(o)
    for f in range(1, WALL + 1):
        x = (f - 1) / (WALL - 1)
        e, z = smooth(x * 1.5), smooth((x - .30) / .62)
        dist, cx = .20 + 3.95 * z ** 1.6, (-.17 + .22 * e) * (1 - z)
        o.matrix_world = look(h + Vector((cx + .25 * z * (1 - z), -dist, .05 * (1 - z))), h + Vector((cx, 0, 0)))
        d.dof.focus_distance = dist
        o.keyframe_insert('location', frame=f)
        o.keyframe_insert('rotation_euler', frame=f)
        d.dof.keyframe_insert('focus_distance', frame=f)
    return o


# ------------------------------------------------------------------ cameras
def build_cameras(segs, first=None):
    """시전자 가까이 → 발사 순간 넓게 → 표적으로 밀기. 날아가는 인물은 따라간다 (web/app.js 의 auto 와 같은 논리)."""
    cc, s = collection('Cameras'), bpy.context.scene
    cams = [(1, first)] if first else []
    V = lambda *a: np.array(a, float)
    for sp, _, yaw, f0, t0, t1 in segs:
        g = C.GESTURES[sp['g']]
        F, H = g['F'], g['F'] + sp['trav']
        d = bpy.data.cameras.new('Cam_' + sp['key'])
        d.angle, d.clip_start = math.radians(47), .02
        o = bpy.data.objects.new('Cam_' + sp['key'], d)
        cc.objects.link(o)
        eye = aim = None
        ca, sa = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
        for t in range(t0, t1):
            near, push = smooth(t / 8) * (1 - smooth((t - F + 3) / 7)), smooth((t - H - 2) / 26) * (0 if sp['school'] == '방어' else 1)
            p, a = V(-1.75, -5.9, 1.55), V(.02, 0, .98)
            p, a = p + (V(-.10, -2.9, 1.22) - p) * near * .95, a + (V(-1.10, 0, 1.30) - a) * near * .92
            p, a = p + (V(-1.0 + .6 * math.sin(t * .02), -4.1, 1.35) - p) * push * .62, a + (V(.75, 0, 1.0) - a) * push * .55
            w = C.world(sp, t)
            up = max(0, max(w['tb']['head'][2, 3], w['cb']['head'][2, 3], w['tip'][2] - .1) - 1.75)
            dx = max(0, max(w['tb']['head'][0, 3], w['tb']['pelvis'][0, 3]) - C.TARGET_X - .25)
            p, a = p + V(dx * .32, -dx * .55 - up * 1.1, up * .35), a + V(dx * .42, 0, up * .55)
            p = V(p[0] * ca - p[1] * sa, p[0] * sa + p[1] * ca, p[2])
            k = 1 - math.exp(-(11 if F - 3 < t < F + 14 else 5) / FPS)
            eye, aim = (p, a) if eye is None else (eye + (p - eye) * k, aim + (a - aim) * k)
            sh = .045 * math.exp(-(t - H) / 6) if t >= H else 0
            j = np.array([float(vnoise(np.array([t * 1.15, q * 9., sp['id']]), 8)) for q in range(3)]) * sh
            o.matrix_world = look(Vector(eye + j * .6), Vector(aim + j))
            o.keyframe_insert('location', frame=f0 + t - t0)
            o.keyframe_insert('rotation_euler', frame=f0 + t - t0)
        cams.append((f0, o))
    for f, o in cams:
        s.timeline_markers.new(o.name, frame=f).camera = o
    s.camera = cams[0][1]


def setup_render(s):
    import addon_utils
    addon_utils.enable('cycles')
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.samples, c.use_denoising, c.use_adaptive_sampling = 32, True, True
    c.max_bounces, c.transparent_max_bounces, c.caustics_reflective, c.caustics_refractive = 5, 24, False, False
    c.sample_clamp_indirect = 4
    s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y, s.render.fps = 1280, 720, FPS
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('Night')
    s.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.0050, .0060, .0130, 1), .6
    # 블룸
    try:
        ng = bpy.data.node_groups.new('SpellBloom', 'CompositorNodeTree')
        ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        rl, gl, go = (ng.nodes.new(k) for k in ('CompositorNodeRLayers', 'CompositorNodeGlare', 'NodeGroupOutput'))
        for k, v in dict(Type='Bloom', Threshold=1.1, Strength=.55, Size=.62, Saturation=1.0, Quality='High').items():
            if k in gl.inputs:
                gl.inputs[k].default_value = v
        ng.links.new(rl.outputs['Image'], gl.inputs['Image'])
        ng.links.new(gl.outputs[0], go.inputs[0])
        s.compositing_node_group = ng
        s.render.use_compositing = True
        s.render.compositor_device = 'CPU'
    except Exception as e:                             # 4.x 등: 블룸 없이도 렌더 가능
        print('bloom skipped:', e)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else (sys.argv[1:] if not bpy.app.binary_path else [])
    ap = argparse.ArgumentParser()
    ap.add_argument('--blend'), ap.add_argument('--spell'), ap.add_argument('--wand', type=int, default=1)
    a = ap.parse_args(argv)
    if a.blend:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    segs, end = segments([(a.spell, a.wand, 0)], True) if a.spell else segments(REEL)
    build_actors(segs)
    build_stage()
    build_lights(segs)
    cv = collection('VFX')
    for sp, _, _, f0, t0, t1 in segs:
        vfx.build(sp, f0, t0, t1, cv)
    build_cameras(segs, None if a.spell else build_wall())
    setup_render(s)
    s.frame_start, s.frame_end = 1, end
    s.frame_set(1)
    if a.blend:
        os.makedirs(os.path.dirname(os.path.abspath(a.blend)), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend), compress=True)
        cut = [dict(key=q[0]['key'], name=q[0]['name'], sub=q[0]['sub'], c1=q[0]['c1'], c2=q[0]['c2'], id=q[0]['id'], school=q[0]['school'], wand=WD.SPECS[q[1]][1], f0=q[3], t0=q[4], t1=q[5],
                    C=C.GESTURES[q[0]['g']]['C'], F=C.GESTURES[q[0]['g']]['F'], H=C.GESTURES[q[0]['g']]['F'] + q[0]['trav']) for q in segs]
        json.dump(dict(end=end, wall=0 if a.spell else WALL, cuts=cut), open(os.path.splitext(a.blend)[0] + '.json', 'w'), ensure_ascii=False, indent=1)
    print('frames', end)


if __name__ == '__main__':
    main()
