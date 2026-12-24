"""지팡이 35종 카탈로그: 썸네일 렌더 / 웹용 GLB / 진열 .blend
  python blender/catalog.py --thumbs out/thumbs [--only 0 6]    python blender/catalog.py --glb web/wands    python blender/catalog.py --blend out/wands_35.blend"""
import argparse, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Matrix, Vector
import materials as M
import wands as WD


def look(loc, to, up='Y'):
    return Matrix.Translation(loc) @ (Vector(to) - Vector(loc)).to_track_quat('-Z', up).to_matrix().to_4x4()


def area(name, loc, to, size, e, col):
    l = bpy.data.lights.new(name, 'AREA')
    l.shape, l.size, l.energy, l.color = 'DISK', size, e, col
    o = bpy.data.objects.new(name, l)
    o.matrix_world = look(loc, to)
    bpy.context.scene.collection.objects.link(o)


def make(i, detail):
    s = WD.SPECS[i]
    return WD.build(i, M.wand_set(s[0], [WD.C(c) for c in s[9]], s[10]), detail)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--thumbs'), ap.add_argument('--glb'), ap.add_argument('--blend')
    ap.add_argument('--only', type=int, nargs=2, default=(0, 35))
    ap.add_argument('--detail', type=float, default=.45)
    ap.add_argument('--threads', type=int, default=0)
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    idx = range(*a.only)
    if a.glb:
        os.makedirs(a.glb, exist_ok=True)
        for i in idx:
            ob = make(i, .20 if i == 0 else .27)
            bpy.ops.object.select_all(action='DESELECT')
            ob.select_set(True)
            bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(a.glb, f'{i + 1:02d}.glb')), export_format='GLB', use_selection=True, export_animations=False, export_vertex_color='MATERIAL')
            print('VERTS', i + 1, WD.KEYS[i], len(ob.data.vertices))
            bpy.data.objects.remove(ob)
        return
    import addon_utils
    addon_utils.enable('cycles')
    sc.render.engine, sc.cycles.samples, sc.cycles.use_denoising = 'CYCLES', 40, True
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.color = (.012, .012, .018)
    if a.threads:
        sc.render.threads_mode, sc.render.threads = 'FIXED', a.threads
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    sc.collection.objects.link(cam)
    sc.camera, cam.data.clip_start = cam, .01
    if a.thumbs:
        os.makedirs(a.thumbs, exist_ok=True)
        area('k', (.25, -.55, .55), (0, 0, 0), .30, 5, (1, .94, .87)), area('r1', (-.45, .40, .25), (0, 0, 0), .3, 9, (.62, .72, 1)), area('r2', (.5, .35, -.2), (0, 0, 0), .3, 6, (.85, .65, 1)), area('l', (-.2, -.5, -.35), (0, 0, 0), .4, 2.2, (.75, .8, 1))
        cam.data.type, cam.data.ortho_scale = 'ORTHO', .485
        cam.matrix_world = look((0, -1, .0), (0, 0, 0), 'Y')
        sc.render.film_transparent = True
        sc.render.resolution_x, sc.render.resolution_y = 1200, 300
        for i in idx:
            ob = make(i, a.detail)
            ob.matrix_world = Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Rotation(-.5, 4, 'Z') @ Matrix.Translation((0, 0, -.219)) if i not in (6, 7, 8, 11, 12, 16, 19, 21, 22, 23) else Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Rotation(.12, 4, 'Z') @ Matrix.Translation((0, 0, -.219))
            sc.render.filepath = os.path.abspath(os.path.join(a.thumbs, f'{i + 1:02d}.png'))
            bpy.ops.render.render(write_still=True)
            bpy.data.objects.remove(ob)
    if a.blend:
        for i in idx:
            ob = make(i, a.detail)
            r, c = divmod(i, 7)
            ob.location = ((c - 3) * .13, 0, (2 - r) * .56)
        area('k', (.8, -2.4, 2.2), (0, 0, .2), 1, 90, (1, .94, .87)), area('r', (-2, 1.8, 1.5), (0, 0, .2), 1, 120, (.62, .72, 1))
        cam.matrix_world, cam.data.lens = look((0, -4.2, .22), (0, 0, .22)), 50
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend), compress=True)


if __name__ == '__main__':
    main()
