"""Build the street kit in a blank Blender session. Units are map units.
blender -b --factory-startup --python-exit-code 1 -P scripts/tools/street.py -- OUTPUT
"""
import bpy
import bmesh
import json
import sys
from pathlib import Path
from math import sin, cos, pi, tau
from mathutils import Vector

out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
parts={}
palette={'concrete':(.23,.29,.34),'steel':(.43,.58,.67),'darkMetal':(.056,.076,.12),
         'obsidian':(.043,.13,.2),'blue':(.03,.44,1),'aqua':(.03,1,.77),
         'gold':(1,.48,.06),'rust':(.52,.175,.057),'red':(1,.04,.08),'leaf':(.04,.31,.16)}
mats={}
for k,c in palette.items():
    mats[k]=bpy.data.materials.new(k)
    mats[k].diffuse_color=(*c,1)

def shell(key,rings,closed=False):
    v,f=parts.setdefault((name,key),([],[]))
    n=len(rings[0])
    start=len(v)
    for r in rings:
        assert len(r)==n
        v.extend(r)
    for j in range(len(rings)-(0 if closed else 1)):
        a,b=start+j*n,start+((j+1)%len(rings))*n
        for i in range(n):
            t=(i+1)%n
            f.append((a+i,a+t,b+t,b+i))
    if not closed:
        f.extend([tuple(reversed(range(start,start+n))),tuple(range(len(v)-n,len(v)))])
def rect(x,y,z,w,d,a=0):
    return [(x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z) for u,v in
            [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]]
def box(m,x,y,z,w,d,h,a=0):
    shell(m,[rect(x,y,t,w,d,a) for t in (z,z+h)])
def line(m,a,b,r):
    a,b=Vector(a),Vector(b)
    rot=(b-a).to_track_quat('Z','Y')
    shell(m,[[p+rot@Vector((u*r,v*r,0)) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]] for p in (a,b)])
def lathe(m,rz,n=24):
    shell(m,[[(r*cos(i*tau/n),r*sin(i*tau/n),z) for r,z in rz] for i in range(n)],True)

# Traffic runs along +Y in Blender (local -Z in the viewer).
# Shallow chamfers in the sill, hood and trunk keep the glints at distance.
def cut(x,y,z,w,d,r):
    a,b=w/2,d/2
    return [(x+u,y+v,z) for u,v in [(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),
        (a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]]
name='coupe'
shell('darkMetal',[cut(0,0,z,w,d,.019) for z,w,d in [(.018,.114,.292),(.026,.139,.318),(.043,.144,.324)]])
shell('steel',[cut(0,0,z,w,d,.025) for z,w,d in [(.041,.144,.326),(.062,.147,.317),(.077,.127,.276)]])
shell('obsidian',[cut(0,y,z,w,d,.021) for y,z,w,d in [(-.022,.076,.124,.202),(-.029,.11,.105,.116)]])
shell('steel',[cut(0,-.029,z,w,d,.018) for z,w,d in [(.109,.108,.122),(.115,.098,.101)]])
for s in (-1,1):
    box('aqua',.037*s,.159,.048,.045,.009,.012)
    box('red',.037*s,-.159,.05,.043,.009,.011)
    for axle in (-.099,.098):
        for k,r,p,q in [('darkMetal',.029,.051,.075),('concrete',.016,.074,.077)]:
            shell(k,[[(s*x,axle+r*cos(j*tau/10),.029+r*sin(j*tau/10)) for j in range(10)] for x in (p,q)])
name='cooler'
# Roof-mounted fan housing. Blades and protective grille have actual depth.
shell('concrete',[cut(0,0,z,w,d,.023) for z,w,d in [(0,.435,.307),(.159,.435,.307),(.177,.409,.281)]])
for j in range(5):
    box('darkMetal',0,-.154,.017+j*.027,.354,.016,.018)
for x in [-.088,.088]:
    shell('darkMetal',[[(x+r*cos(j*tau/12),r*sin(j*tau/12),z) for j in range(12)]
        for r,z in [(.079,.176),(.079,.209),(.069,.215),(.067,.186)]],True)
    box('obsidian',x,0,.176,.123,.123,.005)
    for i in range(3):box('steel',x,0,.184+i*.005,.129,.019,.004,i*pi/3)
    box('darkMetal',x,0,.175,.026,.026,.035)
name='kiosk'
# Freestanding cabinet, ventilated sides, chip reader and recessed lightbox.
shell('darkMetal',[cut(0,0,z,w,d,.019) for z,w,d in [(0,.269,.192),(.027,.299,.209),(.538,.299,.209),(.557,.273,.183)]])
box('steel',0,-.111,.079,.253,.023,.421)
box('obsidian',0,-.128,.128,.227,.018,.342)
box('blue',0,-.139,.449,.209,.007,.012)
box('gold',.073,-.127,.092,.057,.012,.017)
for i in range(3):box('concrete',0,.106,.08+i*.051,.245,.016,.03)
# Figures use the same local forward axis as the cars. Model in metres, then
# convert to tabletop units so an adult is about the height of a car cabin and its roof.
def limb(m,points,n=6):
    shell(m,[[(.132*(x+r*cos(a*tau/n)),.132*(y+d*sin(a*tau/n)),.132*z)
              for a in range(n)] for x,y,z,r,d in points])
for step in [0,1]:
    name='walker' if step else 'visitor'
    limb('steel',[(0,0,.81,.206,.149),(0,0,1.04,.179,.154),
                  (0,.021,1.365,.254,.166),(0,.03,1.46,.18,.115)])
    limb('darkMetal',[(0,.02,1.37,.204,.128),(0,.035,1.49,.179,.141),(0,.044,1.541,.106,.08)])
    limb('concrete',[(0,.065,1.49,.061,.084),(0,.064,1.545,.108,.116),
                     (0,.048,1.684,.106,.13),(0,.04,1.721,.081,.072)])
    limb('darkMetal',[(0,.018,1.625,.119,.133),(0,.032,1.711,.129,.15),(0,.022,1.782,.057,.091)])
    box('aqua',0,.0224,.213,.019,.005,.004)
    for s in [-1,1]:
        dx=.1*s
        sy=.19*s if step else .049*s
        limb('darkMetal',[(dx*1.52,sy,.077,.064,.071),(dx*1.21,.06+sy*.54,.47,.074,.098),
                          (dx,0,.834,.108,.119),(dx,0,.951,.089,.083)])
        limb('obsidian',[(dx*1.52,sy+.05,0,.084,.162),(dx*1.52,sy+.06,.079,.084,.155),
                          (dx*1.52,sy,.145,.072,.097)])
        elbow=-.14*s if step else -.026
        hand=elbow*1.29+.111 if step else .11
        limb('steel',[(.268*s,hand,.826,.055,.057),(.272*s,elbow,1.061,.08,.079),
                      (.218*s,.016,1.359,.098,.116),(.199*s,.014,1.402,.079,.084)])
        limb('concrete',[(.277*s,hand+.027,.731,.037,.042),(.271*s,hand+.013,.838,.048,.052)])
    box('aqua',0,-.017,.165,.032,.006,.003)
# Chamfered commuter car and recessed windows. The local nose is +Y.
name='shuttle'
for m,rings in [
    ('darkMetal',[(.02,.37,1.66),(.112,.48,1.8)]),
    ('steel',[(.106,.478,1.802),(.226,.491,1.823)]),
    ('obsidian',[(.225,.49,1.82),(.438,.456,1.67)]),
    ('steel',[(.436,.459,1.678),(.477,.36,1.63)])]:
    shell(m,[cut(0,0,z,w,d,.065) for z,w,d in rings])
for s in [-1,1]:
    box('gold',.245*s,0,.187,.011,.862,.029)
    for k in [-1,1]:box('gold',.245*s,k*.735,.187,.011,.168,.029)
    box('aqua',.238*s,0,.399,.024,.859,.012)
    for k in [-1,1]:box('aqua',.238*s,.711*k,.399,.024,.123,.012)
    for k in [-1,1]:
        box('steel',.186*s,k*.836,.261,.049,.043,.178)
        box('gold',.112*s,k*.857,.353,.089,.029,.024)
        box('obsidian',.136*s,k*.832,.082,.061,.094,.084)
    for j in [-1,0,1]:
        box('concrete',.245*s,.222*j,.145,.012,.179,.038)
    for n in range(-4,5):
        box('steel',.237*s,n*.18,.22,.018,.022,.21)
    for y in [-.54,.54]:
        box('darkMetal',.246*s,y,.115,.013,.21,.313)
        for t in [-1,1]:
            box('blue',.254*s,y+t*.049,.239,.008,.077,.113)
            box('concrete',.254*s,y+t*.048,.122,.009,.086,.084)
        if s>0:box('obsidian',0,y,0,.324,.256,.086)
    box('aqua' if s>0 else 'red',0,.905*s,.168,.346,.018,.03)
    box('darkMetal',0,.44*s,.473,.256,.35,.038)
    for j in range(5):box('concrete',0,.44*s+(j-2)*.061,.509,.217,.024,.013)
# Motorbike with drilled wheels, fuel tank, forks and panniers.
name='bike'
for s in [-1,1]:
    for m,r,b,x in [('darkMetal',.052,.031,.018),('steel',.0328,.024,.021)]:
        def wheel(R,side):
            return [(side,.102*s+R*cos(i*tau/12),.052+R*sin(i*tau/12)) for i in range(12)]
        shell(m,[wheel(r,-x),wheel(r,x),wheel(b,x),wheel(b,-x)],True)
    # Solid axle, two grille braces and headstock.
    shell('darkMetal',[wheel(.012,-.023),wheel(.012,.023)])
    for k in range(3):
        q=k*pi/3
        line('steel',(0,.102*s-.029*cos(q),.052-.029*sin(q)),(0,.102*s+.029*cos(q),.052+.029*sin(q)),.0038)
    line('steel',(s*.021,.102,.049),(s*.021,.055,.162),.005)
    line('darkMetal',(s*.022,-.102,.053),(s*.022,.028,.087),.009)
    box('steel',s*.036,-.084,.089,.024,.072,.054)
shell('steel',[cut(0,y,z,w,d,.012) for y,z,w,d in
    [(0,.045,.053,.089),(0,.111,.066,.136),(.026,.15,.062,.078),(.026,.154,.049,.074)]])
box('darkMetal',0,-.076,.134,.061,.092,.012)
box('red',0,-.123,.127,.053,.012,.014)
box('aqua',0,.089,.129,.054,.027,.02)
box('darkMetal',0,.052,.161,.124,.012,.014)
for s in [-1,1]:
    line('concrete',(.042*s,-.123,.067),(.025*s,-.032,.062),.008)
    line('steel',(.049*s,.052,.169),(.056*s,.061,.185),.003)
    box('obsidian',.056*s,.061,.185,.021,.011,.012)
# Street food cart with cloth valance, stacked bowls, warmer and light strip.
name='cart'
box('darkMetal',0,0,0,.499,.261,.049)
shell('steel',[cut(0,0,z,w,d,.019) for z,w,d in [(.045,.525,.264),(.062,.535,.271),(.173,.535,.271)]])
for x in [-.123,.123]:
    box('darkMetal',x,-.137,.087,.194,.013,.047)
    box('concrete',x,-.144,.103,.122,.007,.012)
box('gold',0,-.138,.143,.47,.012,.009)
box('obsidian',0,0,.169,.598,.353,.028)
for s in [-1,1]:
    for t in [-1,1]:box('darkMetal',s*.256,t*.111,.194,.019,.019,.286)
    box('aqua',0,s*.138,.443,.504,.013,.017)
    for n in range(3):
        shell('concrete',[[((.066+n*.062)*s+r*cos(i*tau/8),-.104+r*sin(i*tau/8),z)
            for i in range(8)] for z,r in [(.195,.015),(.229,.027)]])
for i in range(9):
    x=(i-4)*.068
    box('rust' if i%2 else 'red',x,-.174,.368+(.008 if i%2 else 0),.063,.01,.087)
shell('steel',[rect(0,0,z,w,d) for z,w,d in [(.451,.672,.39),(.506,.601,.292)]])
box('gold',0,-.194,.448,.665,.013,.014)
name='lantern'
shell('gold',[[(r*cos(i*tau/12),r*sin(i*tau/12),z) for i in range(12)]
              for z,r in [(0,.038),(.03,.065),(.1,.072),(.17,.065),(.2,.038)]])
for z,r in [(-.003,.043),(.035,.068),(.093,.074),(.162,.069),(.197,.043)]:
    shell('darkMetal',[[(r*cos(i*tau/12),r*sin(i*tau/12),y) for i in range(12)] for y in [z,z+.006]])
name='bistro'
for z,r,h in [(0,.075,.016),(.015,.017,.127),(.136,.134,.021)]:
    shell('steel',[[(r*cos(i*tau/12),r*sin(i*tau/12),y) for i in range(12)] for y in [z,z+h]])
for s in [-1,1]:
    box('concrete',.195*s,0,0,.067,.067,.089)
    box('rust',.195*s,0,.087,.094,.094,.017)
    box('gold',.06*s,.035*s,.155,.018,.018,.041)
name='palm'
shell('rust',[[(.088*z+r*cos(i*tau/8),.05*z*z+r*sin(i*tau/8),z) for i in range(8)]
    for z,r in [(0,.092),(.07,.068),(.72,.042),(1.32,.047),(1.42,.085)]])
for i in range(15):
    a=i*2.4
    rings=[]
    for j,(d,h,w) in enumerate([(.018,0,.028),(.19,.168,.066),(.4,.187,.085),(.61,.12,.064),(.72,0,.007)]):
        z=1.393+.003*i+h+(.28*(i%3-1)-.127)*d
        rings.append([(.125+d*cos(a)-v*sin(a),.103+d*sin(a)+v*cos(a),z+u) for v,u in
                      [(-w,0),(0,.021),(w,0),(0,-.006)]])
    shell('leaf' if i%2 else 'steel',rings)
buffers={}
for (model,k),(verts,faces) in parts.items():
    mesh=bpy.data.meshes.new(model+'_'+k)
    if model=='lantern':verts=[(x,y,z+.003) for x,y,z in verts]
    mesh.from_pydata(verts,[],faces)
    assert not mesh.validate(),mesh.name
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.calc_loop_triangles()
    ob=bpy.data.objects.new(mesh.name,mesh)
    scene.collection.objects.link(ob)
    ob.location.x=['coupe','cooler','kiosk','visitor','walker','shuttle','bike','cart','lantern','bistro','palm'].index(model)*1.46
    mesh.materials.append(mats[k])
    xyz=[round(v*10000) for p in mesh.vertices for v in (p.co.x,p.co.z,-p.co.y)]
    indices=[i for tri in mesh.loop_triangles for i in tri.vertices]
    buffers.setdefault(model,{})[k]=[xyz,indices]
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Street.blend'),compress=True)
for model in buffers:
    for ob in scene.objects:
        ob.select_set(ob.name.startswith(model+'_'))
        if ob.select_get():ob.location.x=0
    bpy.ops.export_scene.gltf(filepath=str(out/(model+'.glb')),export_format='GLB',use_selection=True,export_yup=True)
    print(model,sum(len(p[1])//3 for p in buffers[model].values()),'triangles')
target=Path(__file__).resolve().parents[1]/'data'/'street-mesh.js'
target.write_text('// Generated in Blender by scripts/tools/street.py\nexport const STREET_MESH='+json.dumps(buffers,separators=(',',':'))+';\n',encoding='utf-8')
