"""The chocolate mouse, hand-dipped and glossy, on the film's wood counter with the oven glowing behind.
mouse.py out W H samples deg[,deg] [tall]"""
import os;ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import sys;A=sys.argv[:]
sys.path.insert(0,ROOT+'/v2/render')
from stage import load;g=load();globals().update({k:v for k,v in g.items() if not k.startswith('__')})
import bpy,bmesh,math,numpy as np
from mathutils import Vector,Matrix
out,W,H,smp,degs=A[1],int(A[2]),int(A[3]),int(A[4]),[float(q) for q in A[5].split(',')]
for o in list(bpy.data.objects):
    if o.name.split('.')[0] in('pan','pn','rim','pizza','peel','peelm','grip','plate'):bpy.data.objects.remove(o)
E0=bpy.data.objects.new('mouse',None);col.objects.link(E0);MX,MY=0,3.12;E0.location=(MX,MY,CZ)
def choc(n,c,rough=.24,coat=1.,bump=.00022):
    m=mat(n,c,rough,coat=coat,bump=bump,bscale=95,var=.06,vscale=60);b=m.node_tree.nodes['Principled BSDF'];b.inputs['Coat Roughness'].default_value=.045;b.inputs['Coat IOR'].default_value=1.55;return m
DK=choc('dark',(60,26,12));ML=choc('milk',(150,88,48),.3,.6);WH=choc('whitec',(246,232,206),.3,.6,.0001);PK=choc('pinkc',(226,132,128),.32,.6,.0001);BK=choc('eye',(16,10,9),.08,1,0)
def sph(loc,sc,rot=(0,0,0),m=DK,seg=40):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,radius=1,location=loc,rotation=rot);o=bpy.context.object;o.scale=sc;o.data.materials.append(m);o.data.shade_smooth();return o
R=math.radians
parts=[sph((0,.016,.0205),(.0215,.0275,.0205)),sph((0,-.002,.0218),(.0197,.0245,.0195)),sph((0,-.015,.0222),(.0176,.02,.0168)),sph((0,-.0255,.0225),(.0165,.0175,.0152)),sph((0,-.0405,.0178),(.0088,.0125,.0078))]
for s in(-1,1):parts+=[sph((s*.0088,-.036,.0195),(.0074,.0085,.0066)),sph((s*.0155,.026,.0085),(.0085,.0135,.0085)),sph((s*.0105,-.026,.0052),(.0052,.0095,.0052)),sph((s*.0165,.0135,.0036),(.0055,.0115,.0036))]
bpy.ops.object.select_all(action='DESELECT')
for o in parts:o.select_set(True)
bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();B=bpy.context.object;bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
q=B.modifiers.new('r','REMESH');q.mode='VOXEL';q.voxel_size=.0008;q.use_smooth_shade=True;q=B.modifiers.new('s','SMOOTH');q.factor=.5;q.iterations=70;q=B.modifiers.new('d','SUBSURF');q.levels=q.render_levels=1;bpy.context.view_layer.update()
for m in('r','s'):bpy.ops.object.modifier_apply(modifier=m)
B.data.materials.clear();B.data.materials.append(DK);B.parent=E0
# ears: thin dipped discs with a paler dish
def ear(s):
    n=64;prof=[(0,-.0002),(.0062,.0002),(.0092,.0013),(.0107,.0026),(.0118,.0026),(.0124,.0013),(.0121,-.0003),(.0105,-.0016),(.006,-.0028),(0,-.0032)];o=lathe('ear',prof,DK,n,parent=E0);o.location=(s*.0148,-.0175,.0405);d=Vector((s*.34,-1,.26)).normalized();o.rotation_euler=d.to_track_quat('Z','Y').to_euler();q=o.modifiers.new('s','SUBSURF');q.levels=q.render_levels=2;p=lathe('dish',[(0,.0006),(.006,.0009),(.0086,.0016),(.0092,.0012)],PK,n,parent=E0);p.location=o.location;p.rotation_euler=o.rotation_euler;q=p.modifiers.new('s','SUBSURF');q.levels=q.render_levels=2
for s in(-1,1):
    ear(s)
    for o in(sph((s*.0091,-.0372,.0278),(.0036,.0024,.0038),(R(-24),0,s*R(34)),WH),sph((s*.0096,-.0393,.0280),(.0023,.0014,.0025),(R(-24),0,s*R(34)),BK),sph((s*.0091,-.0407,.0290),(.0006,.0005,.0006),(0,0,0),WH,16)):o.parent=E0
    for j in range(3):a=R(-10+j*13);tube('wh',[(s*.0062,-.0470,.0172+j*.0012),(s*.0165,-.0500,.0180+math.sin(a)*.010),(s*.0265,-.0480,.0168+math.sin(a)*.021)],.00026,ML,E0,res=2)
sph((0,-.0528,.0202),(.0031,.0027,.0027),(0,0,0),PK).parent=E0
# tail, tapering and curled to one side
c=bpy.data.curves.new('tail','CURVE');c.dimensions='3D';c.bevel_depth=.0021;c.bevel_resolution=6;s=c.splines.new('NURBS');pts=[(0,.036,.010),(.004,.050,.0045),(.018,.062,.0022),(.038,.058,.0019),(.048,.042,.0017),(.043,.027,.0015),(.034,.026,.0013),(.032,.034,.0011)];s.points.add(len(pts)-1)
for i,(p,q) in enumerate(zip(s.points,pts)):p.co=(*q,1);p.radius=1.15-.75*i/(len(pts)-1)
s.use_endpoint_u=True;s.order_u=4;s.resolution_u=20;c.materials.append(DK);t=bpy.data.objects.new('tail',c);col.objects.link(t);t.parent=E0
# milk chocolate drizzle across the back
bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();ev=B.evaluated_get(dg);Mi=B.matrix_world.inverted();pt=[]
for i in range(260):
    u=i/259;y=-.008+u*.046;x=.0205*math.sin(u*math.pi*9.0)*(1-.25*u);ok,loc,nn,_=ev.ray_cast(Mi@(E0.matrix_world@Vector((x,y,.09))),Mi.to_3x3()@Vector((0,0,-1)))
    if ok and loc.z>.003:p=E0.matrix_world.inverted()@(B.matrix_world@loc);pt.append((p.x,p.y,p.z+.0001))
tube('drz',pt[::2],.00085,ML,E0,res=4)
# light it like a dessert: warm key, long soft top light, oven glow behind
def aim(o,to):o.rotation_euler=(Vector(to)-o.location).to_track_quat('-Z','Y').to_euler()
C0=(MX,MY,CZ+.022)
l=area('mk',(-.32,MY-.30,CZ+.36),(0,0,0),.22,1.5,(255,226,190));aim(l,C0);l.visible_glossy=True
l=area('mt',(.05,MY+.16,CZ+.40),(0,0,0),.42,1.7,(255,214,168),.10);aim(l,C0);l.visible_glossy=True
l=area('mr',(.34,MY+.10,CZ+.14),(0,0,0),.10,.55,(255,170,96),.26);aim(l,C0);l.visible_glossy=True
TALL='tall' in A
cam.animation_data_clear();cd.animation_data_clear();cd.shift_x=cd.shift_y=0;cd.sensor_fit='HORIZONTAL';cd.sensor_width=36
cam.location=(0,MY-.36,CZ+.082);cd.lens=84 if TALL else 80;tg=Vector((0,MY,CZ+(.050 if TALL else .030)));aim(cam,tg);cd.dof.aperture_fstop=5.0;cd.dof.focus_distance=(Vector((0,MY-.025,CZ+.025))-cam.location).length
if not TALL:cd.shift_x=-.20
g['M']['spark'].node_tree.nodes['Emission'].inputs[1].default_value=1.6
for o in bpy.data.objects:
    if o.type=='LIGHT' and o.name.split('.')[0] in('og','og2'):o.data.energy*=.45
    if o.type=='LIGHT' and o.name.split('.')[0] in('key','kfill','hoodlight','pl','fill'):o.data.energy*=.42
for m in bpy.data.materials:m.cycles.emission_sampling='NONE'
r=sc.render;r.engine='CYCLES';cy=sc.cycles;cy.device='CPU';cy.samples=smp;cy.use_adaptive_sampling=True;cy.adaptive_threshold=.03;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.denoising_input_passes='RGB_ALBEDO_NORMAL';cy.denoising_prefilter='ACCURATE';cy.max_bounces=6;cy.diffuse_bounces=2;cy.glossy_bounces=3;cy.sample_clamp_indirect=4;cy.caustics_reflective=cy.caustics_refractive=False;cy.use_light_tree=True;r.use_motion_blur=False;r.use_persistent_data=True
r.resolution_x,r.resolution_y,r.resolution_percentage=W,H,100;sc.view_settings.view_transform='Khronos PBR Neutral';sc.view_settings.look='None';r.image_settings.file_format='PNG'
import time
sc.frame_set(150)
for i,d in enumerate(degs):
    E0.rotation_euler=(0,0,R(d));t0=time.time();r.filepath=f'{out}_{i:02d}.png';bpy.ops.render.render(write_still=True);print('DONE',i,d,round(time.time()-t0,1),flush=True)
