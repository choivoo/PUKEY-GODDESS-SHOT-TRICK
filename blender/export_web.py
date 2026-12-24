"""웹 프리뷰 데이터: 마네킹 GLB · 동작 클립(int16) · 주문 JSON.   python blender/export_web.py web"""
import json
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Matrix
import choreo as C
import materials as M
import spells
import vfx
import wands
from mannequin import PARENT, build_character, wand_matrix, solve, REST

out = sys.argv[1] if len(sys.argv) > 1 else 'web'
os.makedirs(out, exist_ok=True)
BONES = list(PARENT)
REST_M = solve(REST, None)
OFF = {b: (np.linalg.inv(REST_M[p]) @ REST_M[b])[:3, 3] if p else np.zeros(3) for b, p in PARENT.items()}   # 부모 기준 뼈 위치 (고정)
drift = 0.


def quat(m):
    q = Matrix(m.tolist()).to_quaternion()
    return [q.x, q.y, q.z, q.w]


def bake(name, n, pose):
    """프레임마다: 골반 위치 3 + 뼈 22 로컬 회전 4 (+ 크기 1)."""
    global drift
    rows, last = [], None
    for t in range(n + 1):
        m, s = pose(t)
        L = {b: np.linalg.inv(m[p]) @ m[b] if p else m[b] for b, p in PARENT.items()}
        drift = max([drift] + [np.abs(L[b][:3, 3] - OFF[b]).max() for b in BONES if PARENT[b]])
        q = np.array([quat(L[b][:3, :3]) for b in BONES])
        if last is not None:
            q[(q * last).sum(1) < 0] *= -1
        last = q
        rows.append(np.concatenate([m['pelvis'][:3, 3] / 4, q.ravel(), [s / 2]]))
    return (np.clip(np.array(rows), -1, 1) * 32767).round().astype('<i2')


data, meta, off = [], dict(bones=BONES, stride=3 + 4 * len(BONES) + 1, gestures={}, reactions={}), 0
for name, d in C.GESTURES.items():
    a = bake(name, d['len'], lambda t: (C.caster(name, t), 1))
    meta['gestures'][name] = dict(F=d['F'], hold=d['hold'], C=d['C'], len=d['len'], off=off)
    data.append(a), (off := off + len(a))
for name, d in C.REACTIONS.items():
    a = bake(name, d['len'], lambda t: C.target(name, t))
    meta['reactions'][name] = dict(len=d['len'], off=off)
    data.append(a), (off := off + len(a))
np.vstack(data).tofile(os.path.join(out, 'clips.bin'))
meta['parent'] = [BONES.index(PARENT[b]) if PARENT[b] else -1 for b in BONES]
meta['off'] = [OFF[b].round(5).tolist() for b in BONES]
meta['wandLocal'] = wand_matrix(np.eye(4)).T.ravel().round(6).tolist()              # 손 뼈 → 지팡이 (열 우선)
meta['spells'] = [{**{k: v for k, v in s.items()}, 'len': vfx.spell_len(s)} for s in spells.SPELLS]
meta['wands'] = [dict(key=s[0], name=s[1], sub=s[2], trait=s[3], glow=s[9][3]) for s in wands.SPECS]
json.dump(meta, open(os.path.join(out, 'data.json'), 'w'), ensure_ascii=False, separators=(',', ':'))

bpy.ops.wm.read_factory_settings(use_empty=True)
build_character('Caster', M.mannequin_materials('Caster', (1, 1, 1), (.30, .20, .09)), (.60, .47, .34), 'R', None, .6)
build_character('Target', M.mannequin_materials('Target', (1, 1, 1), (.10, .11, .13)), (.16, .19, .25), None, None, .6)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(out, 'mannequins.glb')), export_format='GLB', export_animations=False, export_vertex_color='MATERIAL')
print('bone offset drift', drift, 'frames', off, 'spells', len(meta['spells']))
