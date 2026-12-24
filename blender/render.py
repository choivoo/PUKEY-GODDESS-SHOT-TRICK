"""저장된 .blend 를 프레임 단위로 렌더.  python blender/render.py in.blend outdir 시작 끝 [간격] [--scale 50] [--samples 24]"""
import argparse
import os
import sys
import bpy
import addon_utils

ap = argparse.ArgumentParser()
ap.add_argument('blend'), ap.add_argument('out')
ap.add_argument('frames', nargs='+', help='시작 끝 [간격] 또는 --list 와 함께 프레임 목록', type=int)
ap.add_argument('--list', action='store_true')
ap.add_argument('--scale', type=int, default=100)
ap.add_argument('--samples', type=int, default=24)
ap.add_argument('--res', type=int, nargs=2)
ap.add_argument('--threads', type=int, default=0)
ap.add_argument('--fast', action='store_true', help='디노이저 고속 모드 (CPU 렌더에서 프레임당 5초쯤 절약)')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
addon_utils.enable('cycles')
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a.blend))
s = bpy.context.scene
s.cycles.samples = a.samples
if a.fast:
    s.cycles.denoising_quality = 'FAST'
s.render.compositor_device = 'CPU'          # GPU 없는 서버에서도 동작
s.render.resolution_percentage = a.scale
if a.res:
    s.render.resolution_x, s.render.resolution_y = a.res
if a.threads:
    s.render.threads_mode, s.render.threads = 'FIXED', a.threads
os.makedirs(a.out, exist_ok=True)
fr = a.frames if a.list else range(a.frames[0], a.frames[1] + 1, a.frames[2] if len(a.frames) > 2 else 1)
for f in fr:
    p = os.path.abspath(os.path.join(a.out, f'{f:04d}.png'))
    if os.path.exists(p):
        continue
    s.frame_set(f)
    s.camera = max((m for m in s.timeline_markers if m.frame <= f), key=lambda m: m.frame).camera
    s.render.filepath = p
    bpy.ops.render.render(write_still=True)
