"""Procedural 3-D Patronus stag, gallop cycle. python stag.py <view side|front> <outdir> <start> <end> [w h]"""
import bpy,sys,math,os
from mathutils import Vector
view,out,a,b=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); W,H=(int(sys.argv[5]),int(sys.argv[6])) if len(sys.argv)>6 else (800,640); N=18
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
m=bpy.data.materials.new("spirit"); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear()
lw=n.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value=.38; pw=n.new("ShaderNodeMath"); pw.operation="POWER"; pw.inputs[1].default_value=1.5; l.new(lw.outputs["Facing"],pw.inputs[0])
tc=n.new("ShaderNodeTexCoord"); no=n.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=5; no.inputs["Detail"].default_value=6; l.new(tc.outputs["Object"],no.inputs["Vector"])
mr=n.new("ShaderNodeMapRange"); mr.inputs[1].default_value=.40; mr.inputs[2].default_value=.70; mr.inputs[3].default_value=.10; mr.inputs[4].default_value=.75; l.new(no.outputs[0],mr.inputs[0])
ge=n.new("ShaderNodeNewGeometry"); sx=n.new("ShaderNodeSeparateXYZ"); l.new(ge.outputs["Normal"],sx.inputs[0]); tp=n.new("ShaderNodeMapRange"); tp.inputs[1].default_value=-.3; tp.inputs[3].default_value=0; tp.inputs[4].default_value=.28; l.new(sx.outputs[2],tp.inputs[0])
ad=n.new("ShaderNodeMath"); ad.operation="MULTIPLY_ADD"; l.new(pw.outputs[0],ad.inputs[0]); ad.inputs[1].default_value=1.5; l.new(mr.outputs[0],ad.inputs[2]); ad2=n.new("ShaderNodeMath"); l.new(ad.outputs[0],ad2.inputs[0]); l.new(tp.outputs[0],ad2.inputs[1])
e=n.new("ShaderNodeEmission"); l.new(ad2.outputs[0],e.inputs[1]); e.inputs[0].default_value=(1,1,1,1); o=n.new("ShaderNodeOutputMaterial"); l.new(e.outputs[0],o.inputs[0])
def rot(p,o,a): x,z=p[0]-o[0],p[2]-o[2]; c,s=math.cos(a),math.sin(a); return (o[0]+x*c-z*s,p[1],o[2]+x*s+z*c)
def build(f):
    ph=f/N*2*math.pi; ch=[]; bob=.10*math.sin(ph); pit=.09*math.sin(ph+.9)
    B=lambda x,y,z:(lambda q:(q[0],q[1],q[2]+bob))(rot((x,y,z),(0,0,1.5),pit)); nk=.10*math.sin(ph+2.2)
    NK=lambda x,y,z:B(*rot((x,y,z),(.8,0,1.6),nk))
    ch.append([(B(-1.12,0,1.55),.17),(B(-.95,0,1.56),.29),(B(-.5,0,1.57),.27),(B(0,0,1.52),.29),(B(.45,0,1.5),.34),(B(.78,0,1.62),.29),(NK(1.0,0,1.93),.19),(NK(1.17,0,2.25),.135),(NK(1.3,0,2.5),.125),(NK(1.42,0,2.52),.125),(NK(1.6,0,2.43),.09),(NK(1.80,0,2.33),.062),(NK(1.88,0,2.29),.045)])
    ch.append([(B(-1.1,0,1.66),.09),(B(-1.28,0,1.72+.05*math.sin(ph)),.06),(B(-1.42,0,1.6),.03)])
    ch.append([(NK(.95,0,1.75),.2),(NK(1.08,0,1.95),.17),(NK(1.22,0,2.15),.12)])
    for s in (-1,1):
        ch.append([(NK(1.3,s*.08,2.58),.045),(NK(1.22,s*.22,2.68),.05),(NK(1.15,s*.33,2.70),.012)])
        A=lambda x,y,z,s=s:NK(1.33+x,s*(.06+y),2.6+z)
        beam=[(0,0,0),(-.10,.10,.18),(-.24,.25,.38),(-.30,.40,.62),(-.24,.50,.88),(-.08,.52,1.10),(.10,.46,1.26)]
        ch.append([(A(*p),.036-.0038*i) for i,p in enumerate(beam)])
        for i,(dx,dy,dz) in ((1,(.26,.03,.12)),(2,(.27,.06,.20)),(3,(.27,.05,.26)),(4,(.24,-.02,.28)),(4,(-.16,.08,.26)),(5,(-.10,.03,.26))):
            p=beam[i]; ch.append([(A(*p),.026),(A(p[0]+dx*.6,p[1]+dy*.6,p[2]+dz*.45),.02),(A(p[0]+dx,p[1]+dy,p[2]+dz),.007)])
        # legs: (upper swing, knee flex)
        fo=ph+(0 if s>0 else .55); up=.75*math.sin(fo); kn=1.35*max(0,math.sin(fo+1.35))**1.2
        sh=B(.62,s*.17,1.42); e1=(sh[0]+.04,sh[1],sh[2]-.42); e1=rot(e1,sh,up); k1=rot((e1[0],e1[1],e1[2]-.44),e1,up*.75-kn*.35); f1=rot((k1[0],k1[1],k1[2]-.42),k1,up*.55-kn*1.15); h1=rot((f1[0]+.05,f1[1],f1[2]-.13),f1,up*.4-kn*1.3)
        ch.append([(sh,.19),(e1,.105),(k1,.06),(f1,.043),(h1,.055)])
        ho=ph+2.6+(0 if s>0 else .5); up=.72*math.sin(ho); kn=1.1*max(0,math.sin(ho+1.2))**1.2
        hp=B(-.85,s*.17,1.5); s1=rot((hp[0]+.12,hp[1],hp[2]-.45),hp,up); k1=rot((s1[0]-.30,s1[1],s1[2]-.36),s1,up*.7+kn*-.2); f1=rot((k1[0]+.06,k1[1],k1[2]-.46),k1,up*.6-kn*.9); h1=rot((f1[0]+.06,f1[1],f1[2]-.13),f1,up*.4-kn)
        ch.append([(hp,.25),(s1,.155),(k1,.068),(f1,.045),(h1,.055)])
    obs=[]
    for c in ch:
        me=bpy.data.meshes.new("c"); me.from_pydata([p for p,_ in c],[(i,i+1) for i in range(len(c)-1)],[]); ob=bpy.data.objects.new("c",me); sc.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob
        ob.modifiers.new("s","SKIN"); 
        for i,(_,r) in enumerate(c): me.skin_vertices[0].data[i].radius=(r*(1.32 if r>.1 else 1.12),)*2
        me.skin_vertices[0].data[0].use_root=True; sb=ob.modifiers.new("d","SUBSURF"); sb.levels=sb.render_levels=2; obs.append(ob)
    dg=bpy.context.evaluated_depsgraph_get(); V=[];F=[]
    for ob in obs:
        me=ob.evaluated_get(dg).to_mesh(); k=len(V); V+=[v.co.copy() for v in me.vertices]; F+=[[k+i for i in p.vertices] for p in me.polygons]
    for ob in obs: bpy.data.objects.remove(ob)
    me=bpy.data.meshes.new("stag"); me.from_pydata(V,[],F); ob=bpy.data.objects.new("stag",me); sc.collection.objects.link(ob); me.materials.append(m)
    r=ob.modifiers.new("r","REMESH"); r.mode="VOXEL"; r.voxel_size=.017; r.use_smooth_shade=True; sm=ob.modifiers.new("sm","SMOOTH"); sm.iterations=4; sm.factor=.5; return ob
cd=bpy.data.cameras.new("c"); co=bpy.data.objects.new("c",cd); sc.collection.objects.link(co); sc.camera=co
P,T,L={"side":((2.6,-8.2,1.7),(.22,0,1.98),62),"front":((7.6,-3.4,1.15),(.35,0,1.98),60)}[view]
co.location=P; co.rotation_euler=(Vector(T)-Vector(P)).to_track_quat("-Z","Y").to_euler(); cd.lens=L
sc.render.engine="CYCLES"; c=sc.cycles; c.device="CPU"; c.samples=8; c.use_denoising=False; sc.render.film_transparent=True; sc.render.resolution_x=W; sc.render.resolution_y=H; sc.view_settings.view_transform="Raw"
sc.render.threads_mode="FIXED"; sc.render.threads=int(os.environ.get("TH","2")); sc.render.image_settings.file_format="PNG"; sc.render.image_settings.color_mode="RGBA"
for f in range(a,b):
    ob=build(f)
    if len(sys.argv)>7: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[7])); break
    sc.render.filepath=os.path.abspath(f"{out}/{view}_{f:02d}.png"); bpy.ops.render.render(write_still=True); bpy.data.objects.remove(ob)
