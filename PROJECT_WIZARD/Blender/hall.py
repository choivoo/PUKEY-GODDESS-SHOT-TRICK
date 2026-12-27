"""Original gothic stone hall. Usage: python hall.py <cam> <out.png> [samples] [w] [h] ; also saves hall.blend with cam=save"""
import bpy,sys,math,random,os
from mathutils import Vector
cam,out=sys.argv[1],sys.argv[2]; spp=int(sys.argv[3]) if len(sys.argv)>3 else 32
W=int(sys.argv[4]) if len(sys.argv)>4 else 2240; H=int(sys.argv[5]) if len(sys.argv)>5 else 1260
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def mat(name,col,rough=.8,bump=.35,scale=3,wet=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n["Principled BSDF"]
    tc=n.new("ShaderNodeTexCoord"); no=n.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=scale; no.inputs["Detail"].default_value=9
    l.new(tc.outputs["Object"],no.inputs["Vector"])
    r=n.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].color=(*[c*.35 for c in col],1); r.color_ramp.elements[1].color=(*[min(1,c*1.35) for c in col],1)
    r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72
    l.new(no.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs["Base Color"])
    bp=n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value=bump; l.new(no.outputs[0],bp.inputs["Height"]); l.new(bp.outputs[0],b.inputs["Normal"])
    if wet:
        rr=n.new("ShaderNodeMapRange"); rr.inputs[1].default_value=.42; rr.inputs[2].default_value=.62; rr.inputs[3].default_value=.12; rr.inputs[4].default_value=.75
        l.new(no.outputs[0],rr.inputs[0]); l.new(rr.outputs[0],b.inputs["Roughness"])
    else: b.inputs["Roughness"].default_value=rough
    return m
def emi(name,c,s):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); e=n.new("ShaderNodeEmission"); o=n.new("ShaderNodeOutputMaterial"); e.inputs[0].default_value=(*c,1); e.inputs[1].default_value=s; m.node_tree.links.new(e.outputs[0],o.inputs[0]); return m
stone=mat("stone",(.23,.215,.2)); dark=mat("dark",(.10,.10,.11)); floor=mat("floor",(.13,.125,.13),wet=True,scale=1.3,bump=.15)
glass=emi("moon",(.32,.52,1),5.5); flame=emi("flame",(1,.42,.1),60)
def box(loc,size,m,bev=.03,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=bpy.context.object; o.scale=size; bpy.ops.object.transform_apply(location=False,rotation=False)
    o.data.materials.append(m)
    if bev: b=o.modifiers.new("b","BEVEL"); b.width=bev; b.segments=2
    return o
def cyl(loc,r,h,m,v=20):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=loc,vertices=v); o=bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth_by_angle(); return o
def arch(pts,r,m):
    cu=bpy.data.curves.new("arch","CURVE"); cu.dimensions="3D"; cu.bevel_depth=r; cu.bevel_resolution=4; s=cu.splines.new("POLY"); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    o=bpy.data.objects.new("arch",cu); sc.collection.objects.link(o); cu.materials.append(m)
def gothic(x0,x1,z0,rise,n=16):
    # pointed arch in x,z
    w=x1-x0; P=[]
    for i in range(n+1):
        t=i/n*2-1; a=abs(t); P.append((x0+w*(t+1)/2, z0+rise*(1-a**2.2)**.62*(1+.10*(1-a))))
    return P
# floor slabs
for i in range(-6,6):
    for j in range(-3,19):
        box((i*1.5+.75,j*1.5,-.1+random.uniform(-.012,.012)),(1.47,1.47,.2),floor,.02)
L=27; HW=6.2
for y in range(0,28,4):
    for s in (-1,1):
        x=s*4.2
        box((x,y,.35),(1.3,1.3,.7),dark); cyl((x,y,4),.42,7.4,stone)
        for a in range(8): cyl((x+math.cos(a*math.pi/4)*.42,y+math.sin(a*math.pi/4)*.42,4),.12,7.2,stone,10)
        box((x,y,7.75),(1.25,1.25,.35),dark)
        # bay arches
        if y<24: arch([(x,y+4*t,z) for (t,z) in [((p[0]),p[1]) for p in gothic(0,1,7.9,2.2)]],.2,stone)
        # torch
        if y%8==4:
            box((x-s*.62,y,3.0),(.12,.12,.5),dark); bpy.ops.mesh.primitive_uv_sphere_add(radius=.1,location=(x-s*.68,y,3.42)); o=bpy.context.object; o.scale=(1,1,2); o.data.materials.append(flame)
            ld=bpy.data.lights.new("t","POINT"); ld.energy=150; ld.color=(1,.5,.2); ld.shadow_soft_size=.15; lo=bpy.data.objects.new("t",ld); lo.location=(x-s*.95,y,3.6); sc.collection.objects.link(lo)
    arch([(p[0],y,p[1]) for p in gothic(-4.2,4.2,7.9,4.2)],.24,stone)
    for s in (-1,1): arch([(s*4.2+(-s)*p[0]*8.4, y+4*p[0], p[1]) for p in gothic(0,1,7.9,4.2)],.13,stone) if y<24 else None
# side walls with tall windows
for s in (-1,1):
    for y in range(-2,28,4):
        box((s*HW,y+2,1.5),(.6,4,3),stone); box((s*HW,y+.35,7),(.6,1.1,9),stone); box((s*HW,y+3.65,7),(.6,1.1,9),stone); box((s*HW,y+2,11.3),(.6,4,2),stone)
        box((s*(HW+.4),y+2,6.7),(.05,2.6,7.6),glass,0)
        for k in (-.6,0,.6): box((s*HW,y+2+k,6.7),(.12,.09,7.6),dark,0)
        for k in range(5): box((s*HW,y+2,3.6+k*1.5),(.12,2.4,.08),dark,0)
# end wall + rose window
E=26
for a in range(48):
    t=a/48*2*math.pi; box((3.0*math.cos(t),E,7+3.0*math.sin(t)),(.5,.7,.5),stone,.04,(0,-t,0))
for a in range(12):
    t=a/12*2*math.pi; box((1.6*math.cos(t),E,7+1.6*math.sin(t)),(2.6,.25,.12),dark,.02,(0,-t,0))
bpy.ops.mesh.primitive_torus_add(location=(0,E,7),rotation=(math.pi/2,0,0),major_radius=1.1,minor_radius=.12); bpy.context.object.data.materials.append(dark)
bpy.ops.mesh.primitive_cylinder_add(radius=3,depth=.05,location=(0,E+.3,7),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(glass)
for x in (-5,5): box((x,E,6),(4.2,.6,13),stone)
box((0,E,1.8),(6.4,.6,4),stone); box((0,E,11.6),(6.4,.6,3),stone)
for k in range(4): box((0,E-1-k*.6,.55-k*.16),(7-0*k,1.2+k*.6,.17),dark)
box((0,12,13.6),(14,32,.3),dark,0)
for i in range(46):
    x=random.choice((-1,1))*random.uniform(2.4,3.9); r=random.uniform(.06,.28); box((x,random.uniform(1,22),r/2),(r,r*1.3,r),stone,.03,(random.random(),random.random(),random.random()*3))
# moon shafts
for s,e in ((-1,900),(1,350)):
    ld=bpy.data.lights.new("m","AREA"); ld.energy=e; ld.color=(.35,.55,1); ld.size=6; lo=bpy.data.objects.new("m",ld); lo.location=(s*5.5,10,9); lo.rotation_euler=(0,s*-.9 if s<0 else .9,0); sc.collection.objects.link(lo)
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=(.02,.035,.07,1); w.node_tree.nodes["Background"].inputs[1].default_value=.6
C={"center":((0,-3.5,1.7),(0,20,4.0),26),"left":((-2.6,1,1.5),(4,16,3.4),28),"right":((2.6,1,1.5),(-4,16,3.4),28),"low":((.5,-2,.5),(0,16,6.2),22),"duel":((0,-5,1.9),(0,20,3.3),24),"high":((0,-4,8.5),(0,14,2.5),22),"close":((-1.2,8,1.8),(3.5,26,4.5),40)}
cd=bpy.data.cameras.new("c"); co=bpy.data.objects.new("c",cd); sc.collection.objects.link(co); sc.camera=co
p,t,f=C.get(cam,C["center"]); co.location=p; co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat("-Z","Y").to_euler(); cd.lens=f
if cam=="save": bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out)); sys.exit()
if os.environ.get("DEPTH"):  # linear view depth / 40 m
    m=bpy.data.materials.new("z"); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); g=n.new("ShaderNodeCameraData"); d=n.new("ShaderNodeMath"); d.operation="DIVIDE"; d.inputs[1].default_value=40
    e=n.new("ShaderNodeEmission"); o=n.new("ShaderNodeOutputMaterial"); l=m.node_tree.links; l.new(g.outputs["View Z Depth"],d.inputs[0]); l.new(d.outputs[0],e.inputs[0]); l.new(e.outputs[0],o.inputs[0]); bpy.context.view_layer.material_override=m
sc.render.engine="CYCLES"; c=sc.cycles; c.device="CPU"; c.samples=spp; c.use_denoising=not os.environ.get("DEPTH"); c.max_bounces=5; c.sample_clamp_indirect=3
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.view_settings.view_transform="Raw" if os.environ.get("DEPTH") else "Standard"
sc.render.image_settings.file_format="PNG"; sc.render.image_settings.color_depth="16"; sc.render.filepath=os.path.abspath(out); bpy.ops.render.render(write_still=True)
