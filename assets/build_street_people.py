"""Original Blender street crowd: smooth sculpted clothing, weighted limbs and details.
Run: blender -b -t 4 --python assets/build_street_people.py -- --render
Exports editable Blender scene plus lightweight WebGL mesh/weight data.
"""
import bpy,bmesh,math,array,base64,json,sys
from math import sin,cos,pi,sqrt,exp
from mathutils import Vector
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def B(p):return Vector((p[0],-p[2],p[1]))
def W(p):return (p[0],p[2],-p[1])
def mat(name,hexcol):
    m=bpy.data.materials.new(name);m.use_nodes=True
    rgb=tuple(int(hexcol[i:i+2],16)/255 for i in (0,2,4))
    m.diffuse_color=(*rgb,1)
    n=m.node_tree.nodes.get('Principled BSDF');n.inputs['Base Color'].default_value=(*tuple(v**2.2 for v in rgb),1);n.inputs['Roughness'].default_value=.7
    return m
topmat=mat('Brushed cotton · green','50857e');denim=mat('Tailored denim','354553');skin=mat('Warm skin','d4a082');hairmat=mat('Espresso hair','49352b');shoeMat=mat('Sneaker upper','26343a');soleMat=mat('Sneaker sole','c0bbb0');detailMat=mat('Face details','54403a');whiteMat=mat('Eye whites','e4dfcc');trimMat=mat('Collar / cuff rib','3c6762')
def make(name,verts,faces,material):
    mesh=bpy.data.meshes.new(name+' topology');mesh.from_pydata([B(p) for p in verts],[],faces);mesh.update()
    bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free();mesh.update()
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);o.data.materials.append(material)
    for f in mesh.polygons:f.use_smooth=True
    return o
def signpow(x,p):return math.copysign(abs(x)**p,x)
def rings(name,sections,material,n=24,power=.86):
    # horizontal sections: y, horizontal radius, depth radius, depth shift
    vv=[];ff=[]
    for i,(y,rx,rz,z0) in enumerate(sections):
        for j in range(n):
            a=2*pi*j/n;vv.append((rx*signpow(sin(a),power),y,z0+rz*signpow(cos(a),power)))
    for i in range(len(sections)-1):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n;ff.append((a,b,b+n,a+n))
    ff.extend([tuple(range(n-1,-1,-1)),tuple((len(sections)-1)*n+j for j in range(n))])
    return make(name,vv,ff,material)
def sweep(name,sections,material,n=20):
    # arbitrary limb cross sections [center, transverse radius, depth radius]
    vv=[];ff=[]
    for i,(p,rx,rz) in enumerate(sections):
        dir=(Vector(sections[min(i+1,len(sections)-1)][0])-Vector(sections[max(0,i-1)][0])).normalized()
        x=Vector((1,0,0));x=(x-dir*x.dot(dir)).normalized();z=x.cross(dir)
        for j in range(n):
            a=2*pi*j/n;v=Vector(p)+x*(rx*signpow(sin(a),.90))+z*(rz*signpow(cos(a),.90));vv.append(tuple(v))
    for i in range(len(sections)-1):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n;ff.append((a,b,b+n,a+n))
    ff.extend([tuple(range(n-1,-1,-1)),tuple((len(sections)-1)*n+j for j in range(n))])
    return make(name,vv,ff,material)
def unify(name,objs,material,voxel=.029,ratio=.7):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();o=bpy.context.object;o.name=name
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    for source_mod in list(o.modifiers):o.modifiers.remove(source_mod)
    m=o.modifiers.new('Continuous sculpt, sealed seams','REMESH');m.mode='VOXEL';m.voxel_size=voxel;m.use_smooth_shade=True;bpy.ops.object.modifier_apply(modifier=m.name)
    m=o.modifiers.new('Smooth fabric transitions','SMOOTH');m.factor=.82;m.iterations=4;bpy.ops.object.modifier_apply(modifier=m.name)
    m=o.modifiers.new('Game mesh optimisation','DECIMATE');m.ratio=ratio;bpy.ops.object.modifier_apply(modifier=m.name)
    for f in o.data.polygons:f.use_smooth=True
    o.data.materials.clear();o.data.materials.append(material)
    return o
def ell(name,p,s,material,segments=24,rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=B(p));o=bpy.context.object;o.name=name;o.scale=(s[0],s[2],s[1]);o.data.materials.append(material)
    for f in o.data.polygons:f.use_smooth=True
    return o
def box(name,p,s,material,bev=.025):
    bpy.ops.mesh.primitive_cube_add(size=2,location=B(p));o=bpy.context.object;o.name=name;o.scale=(s[0],s[2],s[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    m=o.modifiers.new('Soft rounded edges','BEVEL');m.width=bev;m.segments=4;bpy.ops.object.modifier_apply(modifier=m.name)
    for f in o.data.polygons:f.use_smooth=True
    m=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');m.keep_sharp=True;o.data.materials.append(material);return o
# Adult-like body proportions, shoulder-to-waist taper, separate fabric layers.
torso=rings('Torso work mesh',[(.845,.205,.133,0),(.87,.216,.151,0),(.91,.218,.154,0),(.99,.230,.155,.003),(1.1,.239,.158,.008),(1.20,.265,.170,.011),(1.32,.296,.177,.014),(1.43,.31,.172,.009),(1.51,.287,.152,-.003),(1.555,.213,.133,-.005),(1.59,.115,.102,0),(1.61,.104,.097,0)],topmat)
arms=[]
for s in [-1,1]:
    x=lambda p:s*p
    arms.append(sweep('Sleeve work mesh '+str(s),[((x(.265),1.465,0),.100,.107),((x(.310),1.425,0),.109,.113),((x(.350),1.37,0),.106,.108),((x(.379),1.315,0),.094,.094),((x(.400),1.245,0),.084,.087),((x(.409),1.175,0),.084,.088),((x(.414),1.085,0),.079,.079),((x(.420),1.015,0),.066,.067),((x(.421),.978,0),.062,.061),((x(.422),.95,0),.063,.062)],topmat))
shirt=unify('Sculpted shirt · continuous torso and sleeves',[torso]+arms,topmat,.026,.58)
pelvis=rings('Pelvis work mesh',[(.748,.187,.126,-.008),(.78,.209,.141,-.012),(.845,.224,.152,-.008),(.91,.224,.145,0),(.965,.207,.132,0)],denim)
legs=[]
for s in [-1,1]:
    legs.append(sweep('Trouser leg work mesh '+str(s),[((s*.126,.895,0),.140,.151),((s*.135,.822,0),.133,.142),((s*.142,.742,0),.126,.135),((s*.149,.642,0),.111,.116),((s*.153,.536,0),.100,.104),((s*.157,.486,0),.096,.097),((s*.159,.423,-.006),.100,.102),((s*.160,.342,-.013),.104,.103),((s*.161,.24,-.009),.089,.09),((s*.162,.155,0),.072,.076),((s*.162,.10,0),.071,.072)],denim))
pants=unify('Sculpted trousers · connected pelvis and legs',[pelvis]+legs,denim,.026,.60)
# Collar, shoes and hands are rigid accessories; use the same local coordinate frame in the browser.
collar=rings('Ribbed crew neck',[(1.565,.121,.116,0),(1.585,.124,.117,0),(1.61,.116,.105,0),(1.625,.102,.095,0)],trimMat,n=28)
neck=rings('Neck',[(1.535,.096,.090,0),(1.60,.093,.087,0),(1.65,.081,.082,0),(1.725,.085,.087,0)],skin)
shoe=box('Sneaker upper',[0,.025,.064],[.089,.074,.167],shoeMat,.057)
toe=ell('Sneaker toe',[0,.008,.159],[.086,.051,.079],shoeMat,20,12)
shoe=unify('Rounded sculpted sneaker upper',[shoe,toe],shoeMat,.014,.8)
sole=box('Layered sole',[0,-.035,.076],[.094,.022,.176],soleMat,.021)
hand=ell('Palm',[0,-.048,0],[.058,.081,.042],skin)
thumb=ell('Thumb',[-.045,-.035,.025],[.022,.051,.025],skin,16,10)
fingers=ell('Relaxed fingers',[0,-.095,.004],[.055,.052,.037],skin,20,12)
hand=unify('Sculpted hand · thumb and fingers',[hand,thumb,fingers],skin,.012,.80)
# Neutral NPC head mesh: shaped jaw and cheeks, integrated nose, orbital sockets.
def headpt(t,p):
    c=cos(t);s=sin(t);front=max(0,cos(p));jaw=1+.11*exp(-((c+.45)/.27)**2)-.19*exp(-((c+.94)/.20)**2)
    x=.164*s*sin(p)*jaw;y=1.867+.247*c;z=.147*s*cos(p)
    if front>0:
        z+=front**3*(.011*exp(-((abs(x)-.105)/.043)**2-((y-1.83)/.061)**2)-.010*exp(-((abs(x)-.067)/.037)**2-((y-1.917)/.046)**2)+.041*exp(-(x/.031)**2-((y-1.86)/.058)**2)+.009*exp(-(x/.09)**2-((y-1.775)/.039)**2))
    return (x,y,z)
def face_mesh():
    vv=[];ff=[];N=32;M=44
    for i in range(N+1):
        t=.004+(pi-.008)*i/N
        for j in range(M):vv.append(headpt(t,2*pi*j/M))
    for i in range(N):
        for j in range(M):a=i*M+j;b=i*M+(j+1)%M;ff.append((a,b,b+M,a+M))
    ff.extend([tuple(range(M-1,-1,-1)),tuple(N*M+j for j in range(M))]);return make('Sculpted face',vv,ff,skin)
face=face_mesh()
ears=[ell('Ear '+str(s),[s*.162,1.865,-.005],[.033,.059,.035],skin,16,12) for s in [-1,1]]
# Hair hats are scalp-following hairstyles, not spheres; 3 distinct profiles.
def haircap(kind):
    vv=[];ff=[];N=14;M=40
    for i in range(N+1):
        for j in range(M):
            p=2*pi*j/M;f=max(0,cos(p))
            ma=1.50+.39*(1-cos(p))/2-.57*f**5
            if kind==1:ma+=.14
            t=.006+(ma-.006)*i/N;v=list(headpt(t,p));q=.012 if kind==1 else .022
            bulk=q+(.012 if kind==0 else .035 if kind==2 else .001)*max(0,cos(t))**2+(.003 if kind!=1 else .001)*sin(p*13+t*9)*sin(t)
            v[0]+=(sin(t)*sin(p))*bulk;v[1]+=cos(t)*bulk;v[2]+=sin(t)*cos(p)*bulk
            if kind==2:v[1]+=.024*max(0,cos(t))*(.5+.5*sin(p))
            vv.append(v)
    for i in range(N):
        for j in range(M):a=i*M+j;b=i*M+(j+1)%M;ff.append((a,b,b+M,a+M))
    ff.append(tuple(range(M-1,-1,-1)));return make('Hair style '+str(kind),vv,ff,hairmat)
hairs=[haircap(k) for k in range(3)]
whites=[];details=[]
for s in [-1,1]:
    whites.append(ell('Eye white '+str(s),[s*.064,1.918,.132],[.032,.015,.012],whiteMat,16,12))
    details.append(ell('Pupil '+str(s),[s*.064,1.918,.143],[.010,.011,.005],detailMat,16,10))
    details.append(ell('Eyebrow '+str(s),[s*.066,1.953,.133],[.042,.010,.009],hairmat,16,10))
details.append(ell('Mouth',[0,1.777,.151],[.057,.009,.007],detailMat,16,10))
# Mesh export: compact per-vertex 3-influence skin weights from the rest pose.
def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
joints=[[[0,0,0],[0,1,0]],[[-.30,1.49,0],[-.40,1.245,0]],[[-.40,1.245,0],[-.422,.95,0]],[[.30,1.49,0],[.40,1.245,0]],[[.40,1.245,0],[.422,.95,0]],[[-.126,.895,0],[-.157,.486,0]],[[-.157,.486,0],[-.162,.10,0]],[[.126,.895,0],[.157,.486,0]],[[.157,.486,0],[.162,.10,0]]]
def weights(p,kind):
    x,y,z=p;s=x>0
    if kind=='shirt':
        a=(3 if s else 1);q=smooth(.235,.352,abs(x));q=max(q,smooth(.280,.355,abs(x))*smooth(1.39,1.26,y));lower=smooth(1.33,1.17,y)
        return [0,1-q,a,q*(1-lower),a+1,q*lower]
    if kind=='pants':
        a=7 if s else 5;q=smooth(.94,.77,y);lower=smooth(.57,.40,y)
        return [0,1-q,a,q*(1-lower),a+1,q*lower]
    return [0,1,0,0,0,0]
def encode(a,typ):return base64.b64encode(array.array(typ,a).tobytes()).decode()
def export(objs,kind='static',tone=None):
    vv=[];ii=[];ww=[];dg=bpy.context.evaluated_depsgraph_get()
    for o in objs:
        eo=o.evaluated_get(dg);m=eo.to_mesh(preserve_all_data_layers=True,depsgraph=dg);m.calc_loop_triangles();M=o.matrix_world;N=M.to_3x3().inverted_safe().transposed();off=len(vv)//11
        for v in m.vertices:
            p=W(M@v.co);n=W((N@v.normal).normalized());x,y,z=p
            # Fabric has restrained crease/hem tones rather than primitive flat shading.
            c=1
            if kind=='shirt':c=.94+.04*sin(x*19+y*14)*sin(z*22+y*27)-(.09 if y<.89 or (abs(x)>.35 and y<.99) else 0)
            elif kind=='pants':c=.92+.06*sin(y*19+x*12)*cos(z*17)-(.08 if y<.14 else 0)
            elif tone is not None:c=tone
            vv.extend([*p,*n,c,c,c,0,0]);ww.extend(weights(p,kind))
        for t in m.loop_triangles:ii.extend(off+i for i in t.vertices)
        eo.to_mesh_clear()
    assert len(vv)//11<65536, (kind,len(vv)//11,[o.name for o in objs]);return dict(v=encode(vv,'f'),i=encode(ii,'H'),w=encode(ww,'f'),vertices=len(vv)//11,triangles=len(ii)//3)
payload={'joints':joints,'shirt':export([shirt],'shirt'),'pants':export([pants],'pants'),'collar':export([collar]),'neck':export([neck]),'hand':export([hand]),'shoe':export([shoe]),'sole':export([sole]),'head':export([face,*ears]),'hair':[export([h]) for h in hairs],'whites':export(whites),'details':export(details)}
(ROOT/'dist'/'street-people.js').write_text('/* Blender sculpted crowd anatomy and weighted clothes. */\nwindow.STREET_PEOPLE='+json.dumps(payload,separators=(',',':'))+';\n')
print('CROWD MESHES',[(k,v['vertices']) for k,v in payload.items() if isinstance(v,dict)])
# Arrange the first original figure for a visual check and save editable source.
for o in [hand,shoe,sole]:
    o.hide_render=True
for s in [-1,1]:
    for source,pos in [(hand,[s*.422,.95,0]),(shoe,[s*.162,.1,0]),(sole,[s*.162,.1,0])]:
        o=source.copy();o.data=source.data.copy();bpy.context.collection.objects.link(o);o.location+=B(pos);o.hide_render=False
for h in hairs[1:]:h.hide_render=True
bpy.ops.object.camera_add(location=B((3.3,2.1,5.1)));cam=bpy.context.object;cam.rotation_euler=(B((0,1.1,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.74;bpy.context.scene.camera=cam
for p,power,size in [((-3,4.5,4),650,4),((3,3,2),400,3),((0,3,-3),500,3)]:
    bpy.ops.object.light_add(type='AREA',location=B(p));o=bpy.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(B((0,1,0))-o.location).to_track_quat('-Z','Y').to_euler()
box('Studio floor',[0,-.008,0],[3,.05,3],mat('Warm concrete','555f60'),.005)
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=28;scene.cycles.use_denoising=False;scene.render.resolution_x=600;scene.render.resolution_y=680;scene.render.resolution_percentage=100
scene.world.color=(.28,.28,.28);scene.render.filepath=str(ROOT/'assets'/'street-person-preview.png');bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets'/'street-people.blend'),compress=True)
if '--render' in sys.argv:bpy.ops.render.render(write_still=True)
