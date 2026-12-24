"""재질 – 흑단, 은, 수정, 마력 심, 마네킹, 바닥, VFX 발광."""
import bpy


def _set(b, **kw):
    for k, v in kw.items():
        k = k.replace('_', ' ')
        for s in b.inputs:
            if s.name.lower() == k.lower():
                s.default_value = v if not isinstance(v, tuple) else (*v, 1)[:4]
                break


def base(name):
    m = bpy.data.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    nt = m.node_tree
    b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if b is None:
        b = nt.nodes.new('ShaderNodeBsdfPrincipled')
        o = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(b.outputs[0], o.inputs[0])
    return m, nt, b


def vcol(nt, b):
    a = nt.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'Col'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return a


def wand_materials():
    wood, nt, b = base('Wand_Ebony')
    vcol(nt, b)
    _set(b, Roughness=0.36, Coat_Weight=0.35, Coat_Roughness=0.16)
    silver, nt, b = base('Wand_Silver')
    vcol(nt, b)
    _set(b, Metallic=1.0, Roughness=0.24)
    crystal, nt, b = base('Wand_Crystal')
    _set(b, Base_Color=(.42, .28, .75), Roughness=0.04, Transmission_Weight=.75, IOR=1.55,
         Emission_Color=(.35, .18, .9), Emission_Strength=0.25)
    vein, nt, b = base('Wand_Vein')
    _set(b, Base_Color=(.05, .03, .09), Roughness=.3, Emission_Color=(.42, .22, 1), Emission_Strength=1.2)
    return [wood, silver, crystal, vein]


def wand_set(key, colors, tex):
    """35종 지팡이용 재질 4종 (몸통·금속·수정·마력 심)."""
    if key == 'gloamspire':
        ms = wand_materials()
    else:
        g = tuple(colors[3])
        body, nt, b = base(f'W_{key}_Body')
        vcol(nt, b)
        r, m, c, t = dict(wood=(.42, 0, .25, 0), lacquer=(.22, 0, .7, 0), ice=(.10, 0, .3, .45), metal=(.32, .85, 0, 0), scale=(.30, .25, .4, 0),
                          matte=(.62, 0, .05, 0), glass=(.06, 0, .5, .35))[tex]
        _set(b, Roughness=r, Metallic=m, Coat_Weight=c, Coat_Roughness=.12, Transmission_Weight=t)
        metal, nt, b = base(f'W_{key}_Metal')
        vcol(nt, b)
        _set(b, Metallic=.0 if tex == 'matte' else 1.0, Roughness=.26)
        cr, nt, b = base(f'W_{key}_Crystal')
        _set(b, Base_Color=tuple(.35 + .65 * x for x in g), Roughness=.04, Transmission_Weight=.65, IOR=1.5, Emission_Color=g, Emission_Strength=.45)
        v, nt, b = base(f'W_{key}_Vein')
        _set(b, Base_Color=tuple(.2 * x for x in g), Roughness=.3, Emission_Color=g, Emission_Strength=2.2)
        ms = [body, metal, cr, v]
    return ms


def mannequin_materials(tag, body, joint):
    m, nt, b = base(f'Mannequin_{tag}_Body')
    vcol(nt, b)
    _set(b, Roughness=.42, Coat_Weight=.25, Coat_Roughness=.2)
    j, nt, b = base(f'Mannequin_{tag}_Joint')
    _set(b, Base_Color=joint, Roughness=.28, Metallic=.85)
    return [m, j]


def emission(name, color, strength, soft=False):
    """VFX 발광 재질. soft=True 이면 윤곽으로 갈수록 투명해지는 글로우 껍질."""
    m = bpy.data.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value = (*color, 1)
    e.inputs[1].default_value = strength
    if not soft:
        nt.links.new(e.outputs[0], o.inputs[0])
        return m
    t = nt.nodes.new('ShaderNodeBsdfTransparent')
    lw = nt.nodes.new('ShaderNodeLayerWeight')
    lw.inputs[0].default_value = .5
    p = nt.nodes.new('ShaderNodeMath')
    p.operation = 'POWER'
    p.inputs[1].default_value = 2.2
    inv = nt.nodes.new('ShaderNodeMath')
    inv.operation = 'SUBTRACT'
    inv.inputs[0].default_value = 1
    mx = nt.nodes.new('ShaderNodeMath')
    mx.operation = 'MULTIPLY'
    mx.inputs[1].default_value = .55
    add = nt.nodes.new('ShaderNodeAddShader')
    nt.links.new(lw.outputs['Facing'], inv.inputs[1])
    nt.links.new(inv.outputs[0], p.inputs[0])
    nt.links.new(p.outputs[0], mx.inputs[0])
    es = nt.nodes.new('ShaderNodeMath')
    es.operation = 'MULTIPLY'
    es.inputs[1].default_value = strength
    nt.links.new(mx.outputs[0], es.inputs[0])
    nt.links.new(es.outputs[0], e.inputs[1])
    nt.links.new(e.outputs[0], add.inputs[0])
    nt.links.new(t.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], o.inputs[0])
    return m


def floor_material():
    m, nt, b = base('Floor_Slate')
    n, l = nt.nodes, nt.links
    tc = n.new('ShaderNodeTexCoord')
    ns = n.new('ShaderNodeTexNoise')
    ns.inputs['Scale'].default_value = 1.7
    ns.inputs['Detail'].default_value = 8
    rmp = n.new('ShaderNodeValToRGB')
    rmp.color_ramp.elements[0].color = (.010, .011, .016, 1)
    rmp.color_ramp.elements[1].color = (.040, .040, .052, 1)
    l.new(tc.outputs['Object'], ns.inputs['Vector'])
    l.new(ns.outputs[0], rmp.inputs[0])
    br = n.new('ShaderNodeTexBrick')
    br.inputs['Scale'].default_value = .62
    br.inputs['Mortar Size'].default_value = .006
    br.inputs['Color1'].default_value = (1, 1, 1, 1)
    br.inputs['Color2'].default_value = (.82, .82, .82, 1)
    br.inputs['Mortar'].default_value = (0, 0, 0, 1)
    l.new(tc.outputs['Object'], br.inputs['Vector'])
    mul = n.new('ShaderNodeVectorMath')
    mul.operation = 'MULTIPLY'
    l.new(rmp.outputs[0], mul.inputs[0])
    l.new(br.outputs[0], mul.inputs[1])
    l.new(mul.outputs[0], b.inputs['Base Color'])
    mr = n.new('ShaderNodeMapRange')
    mr.inputs['To Min'].default_value = .16
    mr.inputs['To Max'].default_value = .42
    l.new(ns.outputs[0], mr.inputs[0])
    l.new(mr.outputs[0], b.inputs['Roughness'])
    bp = n.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = .35
    bp.inputs['Distance'].default_value = .02
    l.new(br.outputs[0], bp.inputs['Height'])
    l.new(bp.outputs[0], b.inputs['Normal'])
    return m
