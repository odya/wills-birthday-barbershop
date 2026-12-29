"""Blender 4.3 modeling and WebGL mesh bake for Will's Barbershop.
Run: blender -b -t 4 --python assets/build_blender.py
This exports editable .blend, a standard GLB and runtime assets.
"""
import bpy, bmesh, math, json, base64, array, mathutils, os, random, sys
from pathlib import Path
from mathutils import Vector, Matrix
from math import sin, cos, pi, exp, sqrt
TAU=2*pi
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for col in list(bpy.data.collections):
    if col.name!='Collection' and col.users==0: bpy.data.collections.remove(col)
def collection(name):
    c=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(c);return c
character=collection('01 · Will – sculpted character')
chair=collection('02 · Barber chair – leather and metal')
cape=collection('03 · Draped cape')
hairlib=collection('04 · Curl library – 4 styles × 12 lengths')
groom=collection('05 · Reference groom – linked mesh instances')
room=collection('06 · Barbershop room – set and fixtures')
studio=collection('07 · Studio lighting')
def B(p): return Vector((p[0],-p[2],p[1]))
def W(p): return (p[0],p[2],-p[1])
def vec(p):return Vector(p)
def srgb(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def rgb(h):
    h=h.lstrip('#')
    return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
def mat(name,col,rough=.48,metal=0,vertex=False):
    m=bpy.data.materials.new(name);m.diffuse_color=(*map(srgb,rgb(col)),1)
    m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    m['game_rgb']=rgb(col);m['game_gloss']=round(1-rough,2)
    if vertex:
        ca=m.node_tree.nodes.new('ShaderNodeVertexColor');ca.layer_name='Tint';m.node_tree.links.new(ca.outputs['Color'],p.inputs['Base Color'])
    return m
skin=mat('Skin · warm sculpted', '#e6b092',.56,vertex=True)
skinPlain=mat('Skin · cartilage details','#e2aa8e',.55)
earDark=mat('Ear · concha shadow','#a76b56',.75)
noseDark=mat('Nostril shadow','#895e50',.8)
lip=mat('Lips · muted rose','#b76f65',.52)
lipDark=mat('Mouth crease','#764943',.8)
teeth=mat('Teeth · ivory','#e9dbc7',.34)
white=mat('Sclera · warm ivory','#eee2cf',.28)
iris=mat('Iris · hazel gold-green','#a58a4f',.34)
irisGold=mat('Iris · amber flecks','#c59a52',.33)
irisDark=mat('Iris · olive limbal ring','#626f3d',.34)
pupil=mat('Pupil','#243231',.24)
shine=mat('Eye glint','#fff6e5',.22)
lid=mat('Upper eyelid','#c38d78',.55)
brow=mat('Brows · espresso','#634a3d',.65)
browLight=mat('Brows · highlights','#8a6d56',.60)
black=mat('Black metal','#303631',.40,.4)
metal=mat('Brushed chrome','#aeb8b6',.23,.78)
brass=mat('Aged brass','#ad8956',.27,.68)
leather=mat('Oxblood upholstery','#753d33',.34)
leatherTop=mat('Warm leather bolsters','#945144',.39)
leatherSeam=mat('Stitching','#b06e58',.62)
cloth=mat('Cape · forest fabric','#29483e',.68,vertex=True)
trim=mat('Cape collar','#d6c7aa',.63)
hairm=mat('Curl template · vertex tint','#ffffff',.51,vertex=True)
groomm=mat('Preview espresso','#3f2c25',.52)
stubblemat=mat('Preview beard','#665149',.78)
allmat={}
def link_to(obj,col):
    for c in list(obj.users_collection):c.objects.unlink(obj)
    col.objects.link(obj);return obj
def object_mesh(name,verts,faces,material,col,colors=None,smooth=True,recalc=True):
    mesh=bpy.data.meshes.new(name+' mesh');mesh.from_pydata([B(p) for p in verts],[],faces);mesh.update()
    if recalc:
        bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free();mesh.update()
    obj=bpy.data.objects.new(name,mesh);col.objects.link(obj);obj.data.materials.append(material)
    for p in mesh.polygons:p.use_smooth=smooth
    if colors:
        ca=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
        for i,color in enumerate(colors):ca.data[i].color_srgb=(*color,1)
    return obj
def assign(obj,name,material,col,smooth=True):
    obj.name=name;link_to(obj,col);obj.data.materials.append(material)
    for f in obj.data.polygons:f.use_smooth=smooth
    return obj
def ellipsoid(name,p,s,material,col=character,segments=32,rings=20,ang=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=B(p))
    o=bpy.context.object;o.scale=(s[0],s[2],s[1]);o.rotation_euler[1]=ang
    return assign(o,name,material,col)
def bevelbox(name,p,s,material,col=chair,bevel=.10):
    bpy.ops.mesh.primitive_cube_add(size=2,location=B(p));o=bpy.context.object;o.scale=(s[0],s[2],s[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mod=o.modifiers.new('Rounded upholstery edges','BEVEL');mod.width=bevel;mod.segments=5
    mod=o.modifiers.new('Weighted surface normals','WEIGHTED_NORMAL');mod.keep_sharp=True
    return assign(o,name,material,col,True)
def cylinder(name,p,r,h,material,col=chair,ry=None,bev=.025):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=2*h,location=B(p))
    o=bpy.context.object
    if ry:o.scale.y=ry/r
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bev:
        mod=o.modifiers.new('Machined bevels','BEVEL');mod.width=bev;mod.segments=4;mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return assign(o,name,material,col)
def bezier_tube(name,pts,radius,material,col=character,closed=False):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=10;cu.bevel_depth=radius;cu.bevel_resolution=3;cu.use_fill_caps=True
    spl=cu.splines.new('BEZIER');spl.bezier_points.add(len(pts)-1)
    for bp,p in zip(spl.bezier_points,pts):
        bp.co=B(p);bp.handle_left_type='AUTO';bp.handle_right_type='AUTO'
    spl.use_cyclic_u=closed
    o=bpy.data.objects.new(name,cu);col.objects.link(o);cu.materials.append(material);return o
# Matt neck and shoulder silhouette
ellipsoid('Neck',[0,2.10,0],[.29,.32,.26],skinPlain,character)
# Anatomical seated body: sweater, trouser legs, bent arms, hands, shoes.
sweater=mat('Will · black cotton sweatshirt','#22292b',.78)
sweaterRib=mat('Will · ribbed cuffs','#333c3d',.75)
pants=mat('Will · charcoal trousers','#344049',.83)
pantsSeam=mat('Will · trouser folds','#46515a',.84)
shoe=mat('Will · black leather sneakers','#252b2c',.52)
sole=mat('Will · cream rubber soles','#b7b6a5',.75)
def limb(name,a,b,r1,r2,material,extra=.04,segments=28):
    p=tuple((x+y)*.5 for x,y in zip(a,b))
    direction=B(b)-B(a);length=direction.length
    o=ellipsoid(name,p,[r1,length*.5+extra,r2],material,character,segments=segments,rings=20)
    o.rotation_mode='QUATERNION';o.rotation_quaternion=direction.to_track_quat('Z','Y')
    return o
ellipsoid('Sweater · torso',[0,1.28,-.015],[.57,.62,.34],sweater)
ellipsoid('Sweater · shoulders',[0,1.67,-.015],[.73,.25,.36],sweater)
ellipsoid('Seated hips',[0,.79,.12],[.58,.19,.34],pants)
for side in (-1,1):
    x=side*.36
    # Thighs sit on the leather cushion and angle slightly out toward the knee.
    limb(f'Trouser {side} thigh',[x,.83,-.02],[side*.42,.72,.71],.225,.207,pants,.145)
    ellipsoid(f'Trouser {side} bent knee',[side*.42,.70,.72],[.216,.204,.217],pants)
    limb(f'Trouser {side} lower leg',[side*.42,.70,.74],[side*.40,.24,.92],.153,.164,pants,.12)
    ellipsoid(f'Trouser {side} ankle cuff',[side*.40,.25,.92],[.14,.085,.14],pantsSeam)
    bevelbox(f'Shoe {side} sole',[side*.40,.142,1.00],[.17,.048,.251],sole,character,.042)
    ellipsoid(f'Shoe {side} leather upper',[side*.40,.222,1.00],[.168,.099,.248],shoe)
    ellipsoid(f'Shoe {side} toe',[side*.40,.196,1.14],[.16,.071,.125],shoe)
    for j in range(3):
        bevelbox(f'Shoe {side} lace {j}',[side*.40,.304-j*.006,.97+j*.047],[.075,.008,.011],sole,character,.004)
    for j in range(2):
        bezier_tube(f'Trouser {side} knee crease {j}',[(side*.42-.12,.77-j*.045,.882),(side*.42,.75-j*.045,.906),(side*.42+.12,.77-j*.045,.882)],.006,pantsSeam)
    # Folded sleeves and forearms rest naturally on the chair armrests.
    limb(f'Sweater {side} upper arm',[side*.57,1.67,-.03],[side*.91,1.36,.03],.182,.174,sweater,.12)
    ellipsoid(f'Sweater {side} elbow',[side*.94,1.355,.06],[.174,.153,.18],sweater)
    limb(f'Sweater {side} forearm',[side*.94,1.36,.07],[side*.96,1.36,.46],.144,.124,sweater,.09)
    ellipsoid(f'Sweater {side} cuff',[side*.96,1.36,.49],[.124,.105,.072],sweaterRib)
    ellipsoid(f'Hand {side} palm',[side*.96,1.36,.61],[.116,.063,.123],skinPlain)
    for j in range(4):
        xx=side*.96+(j-1.5)*.052
        limb(f'Hand {side} finger {j}',[xx,1.36,.648],[xx,1.31,.772-(.018*abs(j-1.5))],.024,.028,skinPlain,.016,segments=16)
    limb(f'Hand {side} thumb',[side*.89,1.37,.57],[side*.84,1.335,.67],.035,.036,skinPlain,.022,segments=18)

# Sculpted watertight head: independent topology for cheek, orbital hollows and nose.
def head_point(t,p):
    k=cos(t);s=sin(t);front=cos(p);jaw=1+.035*exp(-((k+.53)/.30)**2)-.19*exp(-((k+.93)/.21)**2)
    x=.75*s*sin(p)*jaw;y=2.66+1.015*k;z=.66*s*front
    if front>0:
        z+=.045*s*front**5+.026*exp(-((k+.22)/.35)**2)*front**3
        orb=-.045*exp(-((abs(x)-.285)/.165)**2-((y-2.765)/.125)**2)
        cheek=.027*exp(-((abs(x)-.36)/.18)**2-((y-2.53)/.18)**2)
        bridge=.087*exp(-(x/.108)**2-((y-2.61)/.235)**2)
        tip=.155*exp(-(x/.114)**2-((y-2.44)/.093)**2)
        wings=.04*exp(-((abs(x)-.105)/.054)**2-((y-2.41)/.073)**2)
        muzzle=.013*exp(-(x/.25)**2-((y-2.27)/.18)**2)+.021*exp(-(x/.28)**2-((y-1.98)/.15)**2)
        z+=(orb+cheek+bridge+tip+wings+muzzle)*front**3
    return (x,y,z)
def normal(t,p):
    a=vec(head_point(min(pi-.00001,t+.0003),p))-vec(head_point(max(.00001,t-.0003),p))
    b=vec(head_point(t,p+.0003))-vec(head_point(t,p-.0003));n=a.cross(b).normalized()
    if n.dot(vec(head_point(t,p))-Vector((0,2.66,0)))<0:n=-n
    if n.length<1e-6:n=Vector((0,1 if t<pi/2 else -1,0))
    return n
def skin_tint(pos,t,p):
    base=rgb('#e6b092');front=max(0,cos(p));k=(pos[1]-2.66)/1.015;x=pos[0];y=pos[1]
    warm=.044*exp(-((k+.11)/.18)**2)*sin(p)**2*front
    shadow=.065*max(0,-k-.5)
    blush=.026*exp(-((abs(x)-.36)/.19)**2-((y-2.52)/.16)**2)*front
    pores=.004*sin(t*181+p*139)*sin(p*211-t*102)
    return (min(1,base[0]+warm+blush-shadow+pores),base[1]-warm*.25-blush*.48-shadow+pores,base[2]-warm*.2-blush*.30-shadow+pores)
r,c=88,120;vv=[head_point(0,0)];cc=[skin_tint(vv[0],0,0)];ff=[]
for i in range(1,r):
    t=pi*i/r
    for j in range(c):
        p=TAU*j/c;pos=head_point(t,p);vv.append(pos);cc.append(skin_tint(pos,t,p))
vv.append(head_point(pi,0));cc.append(skin_tint(vv[-1],pi,0));bottom=len(vv)-1
for j in range(c):ff.append((0,1+j,1+(j+1)%c))
for i in range(r-2):
    for j in range(c):
        a=1+i*c+j;b=1+i*c+(j+1)%c;ff.append((a,a+c,b+c,b))
for j in range(c):ff.append((bottom,1+(r-2)*c+(j+1)%c,1+(r-2)*c+j))
head=object_mesh('Will · high-resolution anatomical head',vv,ff,skin,character,cc)
head['notes']='Shared analytic scalp and jaw surface used for curl roots and interactive shaving. Smooth watertight topology.'
# Ears: base cartilage, curved helix, concha, tragus.
for side in (-1,1):
    x=side*.730
    ellipsoid(f'Ear {side} cartilage',[x,2.57,.005],[.148,.235,.097],skinPlain,segments=40,rings=24)
    ellipsoid(f'Ear {side} concha',[side*.785,2.566,.060],[.065,.134,.040],earDark)
    pts=[(side*(.735+.075*sin(i/15*TAU)),2.57+.177*cos(i/15*TAU),.080+.021*cos(i/15*TAU)) for i in range(15)]
    bezier_tube(f'Ear {side} helix',pts,.026,skinPlain,closed=True)
    bezier_tube(f'Ear {side} antihelix',[(side*.79,2.46,.088),(side*.82,2.55,.088),(side*.78,2.67,.091)],.021,skinPlain)
    ellipsoid(f'Ear {side} tragus',[side*.735,2.555,.095],[.029,.057,.025],skinPlain)
    ellipsoid(f'Ear {side} lobe',[side*.759,2.41,.034],[.062,.058,.056],skinPlain)
    ex=side*.284;ey=2.765;ez=.629
    ellipsoid(f'Eye {side} shaped sclera',[ex,ey,ez],[.146,.062,.067],white,ang=side*.045)
    ellipsoid(f'Eye {side} limbal ring',[ex+.003,ey+.001,ez+.061],[.059,.056,.013],irisDark)
    ellipsoid(f'Eye {side} iris',[ex+.003,ey+.001,ez+.068],[.049,.049,.010],iris)
    # tiny radial iris ridges add depth in the zoomed-in view
    for j in range(24):
        a=TAU*j/24
        bezier_tube(f'Iris {side} detail {j}',[(ex+.003+.030*cos(a),ey+.001+.030*sin(a),ez+.078),(ex+.003+.046*cos(a),ey+.001+.046*sin(a),ez+.074)],.0011,irisGold if j%3 else irisDark)
    ellipsoid(f'Eye {side} pupil',[ex+.003,ey+.001,ez+.077],[.025,.025,.007],pupil)
    ellipsoid(f'Eye {side} catchlight',[ex-.012,ey+.020,ez+.082],[.009,.011,.006],shine,segments=16,rings=12)
    bezier_tube(f'Eye {side} upper lid',[(ex-.145,ey,ez+.008),(ex-.083,ey+.046,ez+.041),(ex,ey+.058,ez+.046),(ex+.09,ey+.039,ez+.035),(ex+.145,ey-.003,ez+.005)],.021,lid)
    bezier_tube(f'Eye {side} lower lid',[(ex-.145,ey,ez+.008),(ex-.08,ey-.043,ez+.032),(ex+.01,ey-.049,ez+.039),(ex+.10,ey-.031,ez+.024),(ex+.145,ey-.003,ez+.005)],.012,skinPlain)
    by=ey+.175
    bezier_tube(f'Brow {side} silhouette',[(ex-.145,by-.02,.627),(ex-.08,by+.023,.647),(ex+.025,by+.033,.640),(ex+.105,by+.005,.616),(ex+.145,by-.025,.585)],.022,brow)
    for j in range(15):
        a=j/14;xx=ex-.133+.266*a;yy=by+sin(a*pi)*.035
        bezier_tube(f'Brow {side} strand {j}',[(xx,yy-.010,.637-.035*abs(a-.5)),(xx+.014,yy+.014,.641-.037*abs(a-.5))],.0032,browLight)
    # Alar nostrils, embedded in integrated nose
    ellipsoid(f'Nose {side} nostril',[side*.079,2.392,.803],[.027,.015,.012],noseDark,segments=24,rings=14,ang=side*.13)
# Subtle relaxed smile. Curved lips and individually shaped, unobtrusive teeth.
lip_path=[(-.206,2.253,.584),(-.105,2.220,.654),(0,2.215,.680),(.105,2.220,.654),(.206,2.253,.584)]
bezier_tube('Smile · mouth opening',lip_path,.032,lipDark)
bezier_tube('Smile · upper lip',[(-.206,2.253,.584),(-.102,2.241,.661),(0,2.238,.685),(.102,2.241,.661),(.206,2.253,.584)],.016,lip)
bezier_tube('Smile · lower lip',[(-.200,2.250,.584),(-.100,2.189,.655),(0,2.183,.679),(.100,2.189,.655),(.200,2.250,.584)],.020,lip)
for i in range(8):
    x=(i-3.5)*.036;y=2.218+.021*(abs(x)/.135)**1.5;z=.697-.041*(abs(x)/.135)**1.75
    bevelbox(f'Tooth {i+1}',[x,y,z],[.016,.013,.007],teeth,character,.004)
# Chair: turned chrome pedestal, stitched upholstery, arm supports and a ribbed footrest.
cylinder('Cast base',[0,-.30,0],.92,.095,black,ry=.82,bev=.055)
cylinder('Chrome base rim',[0,-.21,0],.87,.032,metal,ry=.77)
cylinder('Hydraulic piston',[0,.035,0],.22,.245,metal,bev=.035)
cylinder('Hydraulic cover',[0,.31,0],.32,.09,black,bev=.045)
bevelbox('Seat cushion',[0,.60,.08],[.93,.17,.68],leatherTop,bevel=.16)
bevelbox('Seat pan',[0,.43,.08],[.97,.065,.69],black,bevel=.05)
bevelbox('Backrest shell',[0,1.20,-.49],[.88,.75,.17],leather,bevel=.17)
bevelbox('Backrest padded insert',[0,1.22,-.305],[.77,.64,.10],leatherTop,bevel=.10)
# piping and stitched border on the back
pts=[(-.71,.65,-.193),(-.71,1.73,-.193),(-.56,1.85,-.193),(.56,1.85,-.193),(.71,1.73,-.193),(.71,.65,-.193)]
bezier_tube('Backrest welt',pts,.014,leatherSeam,chair,closed=True)
for x in (-.96,.96):
    bezier_tube(f'Arm {x} chrome support',[(x,.57,.20),(x,.83,.25),(x,1.11,.25)],.082,metal,chair)
    bevelbox(f'Arm {x} leather cushion',[x,1.20,.16],[.18,.11,.59],leatherTop,bevel=.095)
    # Piping is inset along the leather side, rather than floating above the arm.
for x in (-.41,.41):
    bezier_tube(f'Footrest support {x}',[(x,.41,.39),(x,.16,.65),(x,.06,.92)],.042,metal,chair)
bevelbox('Chrome footrest',[0,.04,.90],[.58,.06,.26],metal,bevel=.045)
for i in range(-4,5):
    bevelbox(f'Footrest grip rib {i}',[i*.121,.105,.90],[.032,.009,.206],black,bevel=.007)
# Cape: structured shoulder drape, irregular fabric folds, shallow stitched seam
vv=[];ff=[];cc=[];r=52;c=96
for i in range(r+1):
    t=i/r
    for j in range(c):
        a=TAU*j/c;shoulder=sin(min(1,t*3.25)*pi/2)
        rx=.35+.42*shoulder+.035*t;rz=.275+.30*shoulder+.10*t
        fold=(sin(a*13+.5*t)+.54*cos(a*8-1.2*t)+.25*sin(a*23+3*t))*.023*t**.72
        y=2.026-1.035*t + .044*cos(a*4)*t+.028*sin(a*7)*t
        pos=(sin(a)*(rx+fold),y,cos(a)*(rz+fold)+.055*t*max(0,cos(a)))
        vv.append(pos);base=rgb('#29483e');tone=1+.065*sin(a*13+.5*t)*t-.055*cos(a*8)*t
        cc.append(tuple(min(1,x*tone) for x in base))
for i in range(r):
    for j in range(c):
        a=i*c+j;b=i*c+(j+1)%c;ff.append((a,a+c,b+c,b))
cap=object_mesh('Cape · sculpted cloth drape',vv,ff,cloth,cape,cc,recalc=False)
mod=cap.modifiers.new('Cape fabric thickness','SOLIDIFY');mod.thickness=.012;mod.offset=0
cylinder('Cape paper collar',[0,1.998,0],.365,.045,trim,cape,ry=.305,bev=.014)
# Thin seams match the folds, without obscuring the beard.
bezier_tube('Cape front hem seam',[(0,1.92,.31),(-.045,1.63,.565),(0,1.26,.69),(.045,1.02,.72)],.006,trim,cape)
# Curl library. Each segment is a sculpted bundle of three tapered strand ribbons.
def curl_pos(t,kind):
    phase=kind*1.08;tap=min(t*6,1);a=t*(1.00+kind*.11)*TAU+phase
    return Vector((sin(a)*.059*tap,t*.27+sin(a*.6)*.016*tap,cos(a)*.057*tap))
def basis(n):
    n=n.normalized();ref=Vector((0,0,1)) if abs(n.y)>.91 else Vector((0,1,0))
    x=n.cross(ref).normalized();z=x.cross(n);return x,n,z
def tube_geometry(pts,radius,ks,shade,variation=0):
    vv=[];ff=[];cc=[]
    for i,p in enumerate(pts):
        t=i/max(1,len(pts)-1);d=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized();x,_,z=basis(d);rad=radius*(.92+.12*sin(pi*t))*(.62 if i==len(pts)-1 else 1)
        for j in range(ks):
            a=j*TAU/ks;vv.append(tuple(p+(x*cos(a)+z*sin(a))*rad));q=shade*(.91+.09*cos(a*3+variation));cc.append((q,q,q))
    for i in range(len(pts)-1):
        for j in range(ks):
            a=i*ks+j;b=i*ks+(j+1)%ks;ff.append((a,a+ks,b+ks,b))
    ff.append(tuple(reversed(range(ks))));ff.append(tuple((len(pts)-1)*ks+j for j in range(ks)))
    return vv,ff,cc
curl_objects=[]
for kind in range(4):
    row=[]
    for length in range(1,13):
        limit=length/12;N=max(5,int(28*limit));vv=[];ff=[];cc=[]
        for strand in range(3):
            pts=[]
            for i in range(N+1):
                t=limit*i/N;p=curl_pos(t,kind);a=TAU*strand/3+t*2.7
                offset=.015*min(t*11,1);p.x+=cos(a)*offset;p.z+=sin(a)*offset
                p.y+=.010*sin(a)*min(t*6,1);pts.append(p)
            v0,f0,c0=tube_geometry(pts,.024 if strand==0 else .0165,8,.97 if strand==0 else .86+.045*strand,strand)
            ix=len(vv);vv.extend(v0);cc.extend(c0);ff.extend([tuple(ix+j for j in f) for f in f0])
        ob=object_mesh(f'Curl {kind+1:02d} · length {length:02d}',vv,ff,hairm,hairlib,cc)
        ob['type']=kind;ob['cut_length']=length;row.append(ob)
    curl_objects.append(row)
# Create full original groom in Blender for visual reference (not baked into playable scalp).
class LCG:
    def __init__(self,s):self.s=s
    def __call__(self):self.s=(self.s*1664525+1013904223)&0xffffffff;return self.s/4294967296
R=LCG(937129)
for ring in range(19):
    t=.06+ring*.115;n=max(3,int(TAU*.75*sin(t)/.084+.5))
    for j in range(n):
        p=(j+ring*.44)*TAU/n;maxT=1.14+.74*(1-cos(p))/2+.48*abs(sin(p))-.10*max(0,cos(p))**4
        if t>maxT+R()*.08:continue
        tt=t+(R()-.5)*.065;pp=p+(R()-.5)*.05;root=head_point(tt,pp);N=normal(tt,pp);length=.26+.10*R()+.035*abs(sin(p));shade=.74+R()*.31;angle=R()*TAU;kind=int(R()*4)
        front=max(0,cos(pp));part=max(0,1-tt/1.32)*front;direction=(N+Vector(((1 if root[0]>=0 else -1)*.33*part,-.64-.20*part,-.19*part))).normalized();xx,yy,zz=basis(direction)
        xx2=xx*cos(angle)+zz*sin(angle);zz2=zz*cos(angle)-xx*sin(angle)
        ob=bpy.data.objects.new('Reference curl',curl_objects[kind][11].data);groom.objects.link(ob)
        # Local vertex coordinates are mapped to Blender; rotate the local game basis into world.
        m=Matrix((B(xx2),B(yy),B(zz2))).transposed() @ Matrix(((1,0,0),(0,0,1),(0,-1,0)))
        ob.matrix_world=m.to_4x4();ob.location=B(root)
        ob.scale*=min(1.25,length/.30)
        ob.material_slots[0].link='OBJECT';ob.material_slots[0].material=groomm
hairlib.hide_render=True;hairlib.hide_viewport=True
# Reference beard stubble, only for viewing in Blender. Live game owns individual shaving.
R=LCG(112872);vv=[];ff=[]
for i in range(7800):
    t=1.54+R()*1.24;p=(R()-.5)*2.55;pt=head_point(t,p);x=abs(pt[0]);y=pt[1];edge=2.28+.53*(x/.72)**1.7
    moustache=x<.22 and 2.30<y<2.40;jaw=y<edge and y>1.73 and not (x<.23 and 2.15<y<2.28)
    if not (moustache or jaw) or R()<.20:continue
    rr=R();sh=R()
    if i%2:continue
    N=normal(t,p);root=vec(pt)+N*.007;xx,yy,zz=basis(N);a=rr*TAU;side=(xx*cos(a)+zz*sin(a))*.0028;tip=root+N*(.011+rr*.012)+xx*.004;ix=len(vv);vv.extend([tuple(root+side),tuple(root-side),tuple(tip)]);ff.append((ix,ix+1,ix+2))
object_mesh('Reference beard · preview only',vv,ff,stubblemat,groom,recalc=False)
# Art-directed barbershop scene: bevelled antique fixtures, real panel geometry, cabinetry and a sculpted pole.
wall=mat('Wall · deep eucalyptus','#345e4e',.82)
panels=mat('Wainscot · painted timber','#233f34',.74)
panelEdge=mat('Wainscot edge','#385449',.65)
walnut=mat('Walnut · cabinet','#614334',.50)
walnutLight=mat('Walnut · raised panels','#805839',.42)
mirror=mat('Mirror · muted glass','#7faaa1',.19,.48)
tile1=mat('Floor · cream stone','#b7a381',.48)
tile2=mat('Floor · charcoal green tile','#3a5348',.49)
glass=mat('Amber product bottles','#a26d42',.35)
bottlegreen=mat('Green product bottles','#43796e',.35)
ivory=mat('Ivory packaging','#d8c5a0',.50)
lightCream=mat('Sconce glass','#ffe6ac',.34)
polemat=mat('Pole stripes','#ffffff',.35,vertex=True)
bevelbox('Back wall',[0,1.90,-2.90],[5.5,3.1,.14],wall,room,.025)
bevelbox('Wainscot lower wall',[0,.48,-2.70],[5.5,.96,.085],panels,room,.025)
bevelbox('Continuous oak cap rail',[0,1.45,-2.605],[5.5,.056,.10],walnutLight,room,.022)
for i in range(-6,7):
    x=i*.84
    bevelbox('Wall vertical bead',[x,2.66,-2.735],[.012,1.27,.015],panelEdge,room,.006)
    bevelbox('Raised wainscot panel',[x,.47,-2.596],[.345,.73,.035],panelEdge,room,.025)
    bevelbox('Wainscot inset',[x,.47,-2.548],[.296,.65,.018],panels,room,.014)
for i in range(-5,6):
    for j in range(-3,5):
        bevelbox('Individual checker tile',[i*.86,-.49,j*.86-.4],[.427,.025,.427],tile1 if (i+j)%2==0 else tile2,room,.008)
bevelbox('Large walnut mirror frame',[0,2.72,-2.45],[1.85,1.50,.105],walnutLight,room,.075)
bevelbox('Mirror inner brass moulding',[0,2.72,-2.335],[1.765,1.415,.052],brass,room,.037)
bevelbox('Large glass mirror',[0,2.72,-2.269],[1.69,1.34,.025],mirror,room,.028)
for x in [-2.65,2.65]:
    bevelbox('Barber station counter',[x,1.25,-1.95],[.85,.11,.54],walnutLight,room,.065)
    bevelbox('Barber station cabinet',[x,.72,-2.02],[.78,.46,.44],walnut,room,.035)
    for yy in [.50,.88]:
        bevelbox('Raised drawer face',[x,yy,-1.56],[.71,.155,.042],walnutLight,room,.03)
        bezier_tube('Drawer pull',[(x-.20,yy,-1.49),(x-.13,yy,-1.415),(x+.13,yy,-1.415),(x+.20,yy,-1.49)],.026,brass,room)
    for i in range(4):
        xx=x-.62+i*.32;hh=[.20,.26,.15,.22][i];co=[glass,bottlegreen,ivory,bottlegreen][i]
        cylinder('Styling product bottle',[xx,1.37+hh/2,-1.87],.098,hh/2,co,room,bev=.021)
        cylinder('Bottle neck',[xx,1.39+hh,-1.87],.058,.031,brass,room,bev=.009)
        cylinder('Bottle cap',[xx,1.44+hh,-1.87],.076,.027,black,room,bev=.008)
        bevelbox('Bottle label',[xx,1.37+hh*.54,-1.768],[.060,.045,.006],ivory,room,.006)
    cylinder('Sconce mounting plate',[x,3.15,-2.50],.17,.055,brass,room,bev=.022)
    bezier_tube('Brass sconce arm',[(x,3.15,-2.44),(x,3.15,-2.18),(x,3.34,-2.08)],.042,brass,room)
    ellipsoid('Frosted globe',[x,3.43,-2.08],[.165,.16,.165],lightCream,room)
    cylinder('Sconce brass shade',[x,3.55,-2.08],.20,.046,brass,room,bev=.016)
bevelbox('Birthday print frame',[0,4.60,-2.66],[.49,.35,.08],walnutLight,room,.035)
# Gallery wall: separate frames and mounting mats for six very questionable AI masterpieces.
for j,(x,y) in enumerate([(-3.47,3.53),(-2.37,2.35),(-3.36,2.35),(2.37,2.35),(3.36,2.35),(3.47,3.53)]):
    bevelbox(f'AI slop gallery frame {j+1}',[x,y,-2.65],[.475,.46,.07],walnutLight,room,.036)
    bevelbox(f'AI slop gallery mat {j+1}',[x,y,-2.568],[.437,.422,.018],ivory,room,.014)
# Pack the generated gallery atlas inside the editable Blender scene as well.
gallery_atlas=ROOT/'dist'/'slop-gallery.png'
if gallery_atlas.exists():
    printcol=collection('08 · Gallery artworks – packed image atlas')
    art_image=bpy.data.images.load(str(gallery_atlas),check_existing=True);art_image.pack()
    art_mat=mat('Gallery · AI slop artwork','#ffffff',.70)
    image_node=art_mat.node_tree.nodes.new('ShaderNodeTexImage');image_node.image=art_image
    art_mat.node_tree.links.new(image_node.outputs['Color'],art_mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    for j,(x,y,index) in enumerate([(-3.47,3.53,0),(-2.37,2.35,3),(-3.36,2.35,1),(2.37,2.35,4),(3.36,2.35,2),(3.47,3.53,5)]):
        dx=.409;dy=.396;z=-2.542
        ob=object_mesh(f'Gallery artwork {j+1}',[(x-dx,y-dy,z),(x+dx,y-dy,z),(x+dx,y+dy,z),(x-dx,y+dy,z)],[(0,1,2,3)],art_mat,printcol,smooth=False,recalc=False)
        uv=ob.data.uv_layers.new(name='Atlas coordinates')
        u0=(index%3)/3;u1=u0+1/3;v1=1-(index//3)/2;v0=v1-.5
        coords=[(u0,v0),(u1,v0),(u1,v1),(u0,v1)]
        for poly in ob.data.polygons:
            for li in poly.loop_indices:uv.data[li].uv=coords[ob.data.loops[li].vertex_index]
# The live game supplies the personalised typographic print texture.
vv=[];ff=[];cc=[];r=60;c=64
pcols=[rgb('#f4e5c7'),rgb('#ab463a'),rgb('#467384')]
for i in range(r+1):
    y=-1+2*i/r
    for j in range(c):
        a=TAU*j/c;vv.append((-4.45+.22*sin(a),2.58+.76*y,-2.24+.22*cos(a)))
        cc.append(pcols[math.floor((y*4+a/TAU*3)*1.5)%3])
for i in range(r):
    for j in range(c):
        a=i*c+j;b=i*c+(j+1)%c;ff.append((a,a+c,b+c,b))
object_mesh('Barber pole · spiral enamel cylinder',vv,ff,polemat,room,cc,recalc=False)
for y in [1.77,3.39]:
    cylinder('Pole brass end cap',[-4.45,y,-2.24],.28,.085,brass,room,bev=.035)
    ellipsoid('Pole brass finial',[-4.45,y+(.12 if y>2.6 else -.12),-2.24],[.24,.13,.24],brass,room)

# Runtime exporter: evaluated Blender mesh data, grouped by shader roughness, not JS primitives.
def export_parts(objs,override_color=False,maxn=59000):
    groups={};dg=bpy.context.evaluated_depsgraph_get()
    for ob in objs:
        if ob.type not in ('MESH','CURVE'):continue
        eo=ob.evaluated_get(dg);m=eo.to_mesh(preserve_all_data_layers=True,depsgraph=dg)
        if not m or len(m.vertices)==0:
            if m:eo.to_mesh_clear()
            continue
        m.calc_loop_triangles();M=ob.matrix_world;N=M.to_3x3().inverted_safe().transposed();material=ob.material_slots[0].material if ob.material_slots else None
        col=list(material.get('game_rgb',(1,1,1))) if material else [1,1,1]
        gloss=float(material.get('game_gloss',.25)) if material else .25
        key=round(gloss*4)/4
        ca=m.color_attributes.get('Tint')
        if key not in groups:groups[key]=[([],[])]
        data,idx=groups[key][-1]
        if len(data)//11+len(m.vertices)>maxn:
            data,idx=[],[];groups[key].append((data,idx))
        off=len(data)//11
        for v in m.vertices:
            pp=W(M@v.co);nn=W((N@v.normal).normalized())
            rgb0=list(ca.data[v.index].color_srgb[:3]) if ca and ca.domain=='POINT' else col
            data.extend([*pp,*nn,*rgb0,0,0])
        for tri in m.loop_triangles:idx.extend([off+j for j in tri.vertices])
        eo.to_mesh_clear()
    out=[]
    for key,parts in groups.items():
        for data,idx in parts:
            if not idx:continue
            assert max(idx)<65536 and len(data)%11==0
            da=array.array('f',data);ia=array.array('H',idx)
            out.append({'gloss':key,'v':base64.b64encode(da.tobytes()).decode(),'i':base64.b64encode(ia.tobytes()).decode(),'vertices':len(data)//11,'triangles':len(idx)//3})
    return out
# Hidden collection still must evaluate templates for export.
hairlib.hide_viewport=False;bpy.context.view_layer.update()
human=export_parts(list(character.objects)+list(cape.objects)+list(chair.objects))
curls=[]
for row in curl_objects:
    curls.append([export_parts([o])[0] for o in row])
room_parts=export_parts(list(room.objects))
payload={'version':2,'authoring':'Blender '+bpy.app.version_string,'human':human,'room':room_parts,'curls':curls}
(ROOT/'dist'/'blender-meshes.js').write_text('/* Blender-authored mesh buffers; autogenerated by assets/build_blender.py. */\nwindow.WILL_MESHES='+json.dumps(payload,separators=(',',':'))+';\n')
street_head=export_parts([o for o in character.objects if o.name.startswith(('Will · high-resolution','Ear ','Eye ','Iris ','Brow ','Nose ','Smile','Tooth'))])
(ROOT/'dist'/'street-head.js').write_text('/* The standing player reuses Will’s Blender-sculpted head. */\nwindow.WILL_STREET_HEAD='+json.dumps(street_head,separators=(',',':'))+';\n')
print('EXPORTED',sum(x['vertices'] for x in human),'character/chair vertices;',sum(x['triangles'] for x in human),'triangles;',sum(x['vertices'] for r in curls for x in r),'curl template vertices;',sum(x['vertices'] for x in room_parts),'room vertices')
hairlib.hide_viewport=True
# Standard GLB of playable static client, cape and chair (no irreversible baked groom).
bpy.ops.object.select_all(action='DESELECT')
for ob in list(character.objects)+list(cape.objects)+list(chair.objects):ob.select_set(True)
bpy.context.view_layer.objects.active=head
bpy.ops.export_scene.gltf(filepath=str(OUT/'will-character-chair.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True)
bpy.ops.object.select_all(action='DESELECT')
# Lighting and camera for opening and inspecting the project.
scene=bpy.context.scene
bpy.ops.object.camera_add(location=B((0,2.68,6.7)));cam=bpy.context.object;link_to(cam,studio);cam.rotation_euler=(B((0,2.02,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=43;scene.camera=cam
for name,loc,energy,size,clr in [('Key',(-3.0,5.5,4.1),800,4.5,(1,.80,.66)),('Fill',(3.5,3.4,3.3),530,4.0,(.73,.86,1)),('Rim',(1,4.7,-3),950,3,(.84,1,.92))]:
    bpy.ops.object.light_add(type='AREA',location=B(loc));o=bpy.context.object;o.name=name;link_to(o,studio);o.data.energy=energy;o.data.shape='DISK';o.data.size=size;o.data.color=clr;o.rotation_euler=(B((0,2,0))-o.location).to_track_quat('-Z','Y').to_euler()
scene.world.color=(.18,.18,.18)
scene.render.engine='CYCLES';scene.cycles.samples=40;scene.cycles.use_denoising=False
scene.render.resolution_x=720;scene.render.resolution_y=720;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.render.filepath=str(OUT/'preview.png')
# Ground plane kept in studio collection, not in game export.

bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'wills-barbershop.blend'),compress=True)
if '--render' in sys.argv:
    bpy.ops.render.render(write_still=True)
