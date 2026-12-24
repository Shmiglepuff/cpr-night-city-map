"""Build the district kit in a blank Blender session. Units are map units.
blender -b --factory-startup --python-exit-code 1 -P scripts/tools/districts.py -- OUTPUT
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

# Heavy Hearts. Four inclined glazed elevations, a seam lattice, an entry
# portico, submerged front steps and illuminated corner spars.
name='hearts'
box('darkMetal',0,0,0,4.7,4.7,.32)
shell('obsidian',[rect(0,0,.313,4.46,4.46),rect(0,0,3.98,.09,.09)])
for i in range(4):
    a=pi*i/2
    def p(u,v,h):return (u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),h)
    line('aqua',p(-2.256,2.256,.295),p(-.066,.066,4.0),.044)
    for bay in range(-4,5):
        # Mullions converge on the apex and stop at the crown.
        q=bay/5
        line('steel',p(q*2.235,2.235,.337),p(q*.256,.256,3.682),.013)
    for j in range(1,10):
        t=j/10
        w=2.26-2.185*t
        z=.32+3.66*t
        line('aqua' if j in (1,7,9) else 'steel',p(-w,w,z),p(w,w,z),.019)

# One continuous folded stair profile. Treads and risers share edges.
steps=[(-2.67,.006)]
for i in range(5):
    steps.extend([(-2.67+.086*j,.064+.062*i) for j in (i,i+1)])
steps.append((-2.24,.006))
shell('steel',[[(x,y,z) for y,z in steps] for x in (-.95,.95)])
for s in [-1,1]:
    box('darkMetal',s*.89,-2.08,.306,.115,.83,.696)
    box('gold',s*.89,-2.51,.34,.067,.042,.6)
box('darkMetal',0,-2.09,.98,2.1,1.04,.138)
box('aqua',0,-2.614,1.053,2.04,.018,.036)
shell('gold',[rect(0,0,3.969,.23,.23),rect(0,0,4.28,.018,.018)])

# Arroyo, a hollow cooling stack with a curved throat, safety rail
# and an open colonnade under a load-bearing ring.
name='stack'
profile=[(1.38,.69),(1.375,.84),(1.17,1.67),(.96,2.76),(.842,3.87),(.85,4.62),(.938,5.4)]
lathe('concrete',profile+[(r-.088,z) for r,z in reversed(profile)],40)
lathe('darkMetal',[(1.43,.57),(1.43,.71),(1.26,.71),(1.26,.57)])
lathe('rust',[(.993,5.36),(.993,5.54),(.846,5.54),(.846,5.36)],40)
# Safety gallery with flanged supports, inspection rail and access ladder.
lathe('steel',[(.962,5.468),(1.073,5.468),(1.073,5.516),(.962,5.516)],40)
lathe('steel',[(1.038,5.67),(1.057,5.67),(1.057,5.69),(1.038,5.69)],40)
for i in range(40):
    a=tau*i/40
    box('steel',1.044*cos(a),1.044*sin(a),5.511,.013,.017,.168,a)
for s in (-1,1):
    shell('steel',[rect(s*.091,-r-.035,z,.032,.032) for r,z in profile])
for (r,z),(R,Z) in zip(profile,profile[1:]):
    for j in range(max(1,round((Z-z)/.108))):
        q=(j+.5)/max(1,round((Z-z)/.108))
        box('steel',0,-r-(R-r)*q-.036,z+(Z-z)*q,.196,.016,.018)
for i in range(20):
    a=i*pi/10
    for s in (-1,1):
        line('steel',(1.54*cos(a),1.54*sin(a),.024),(1.31*cos(a+.131*s),1.31*sin(a+.131*s),.61),.051)
    if i%4==0:box('red',.939*cos(a),.939*sin(a),5.533,.087,.09,.103)
lathe('darkMetal',[(1.25,1.16),(1.25,1.19),(.03,1.19),(.03,1.16)])

# Coastview's abandoned crescent. Missing outer bays and narrow exposed
# edge beams make the top read as a construction site from a distance.
name='hotel'
def arc(m,a,b,r,R,z,h,n=12):
    shell(m,[[(s*cos(t),s*sin(t),u) for s,u in [(r,z),(R,z),(R,z+h),(r,z+h)]]
             for t in [a+(b-a)*i/n for i in range(n+1)]])
a,b=.44,pi-.44
arc('darkMetal',a,b,1.26,2.58,0,.664,24)
for k in range(12):
    z=.66+k*.62
    end=b-.188*max(0,k-8)
    arc('steel',a,end,1.28,2.55,z,.092,24)
    arc('steel',a+.009,end-.009,2.534,2.57,z+.014,.049,24)
    if k<9:
        for j in range(1,24):
            q=a+j*(end-a)/24
            box('steel',2.352*cos(q),2.352*sin(q),z+.077,.059,.044,.562,q)
    if k<9:arc('obsidian',a+.037,end-.046,1.515,2.36,z+.086,.541,24)
    if k<8 and k%3==0:arc('gold',a+.1,end-.09,1.252,1.29,z+.034,.034)
    for j in range(13):
        t=a+j*(b-a)/12
        if t>end+.005:continue
        if k>=9:
            for r in (1.42,2.417):box('concrete',r*cos(t),r*sin(t),z+.083,.129,.102,.557,t)
        elif j%2==0:box('concrete',1.484*cos(t),1.484*sin(t),z+.084,.277,.108,.552,t)
box('concrete',.07,2.535,.023,.71,.67,8.287)
box('rust',.07,2.56,8.301,.84,.83,.18)

# Memorial Park, two curved, tapered koi bodies with swept bifurcated
# tails and thin ventral fins. Geometry is static in the map.
name='koi'
def fish(t,v=0,z=0):return (t,.19*sin(t*2.7)+v, .16*sin(t*2)+z+.3822)
shell('aqua',[[fish(t,r*cos(i*tau/16),r*1.14*sin(i*tau/16)) for i in range(16)]
    for t,r in [(-1.07,.041),(-.87,.097),(-.56,.158),(-.04,.315),(.18,.334),(.42,.34),(.56,.325),(.68,.289),(.94,.169),(1,.039)]])
for s in (-1,1):
    for pts in [[(-.88,.047,.034),(-1.32,.23,.21),(-1.71,.39,.027)],
                [(.32,.23,.08),(.03,.57,.17),(-.46,.65,.025)]]:
        shell('blue',[[fish(t,v*s+q,z) for q,z in [(-w,-.03),(w,-.03),(w,.03),(-w,.03)]] for t,v,w in pts])
    q=fish(.714,.226*s,.08)
    box('gold',*q,.079,.068,.071)
shell('blue',[[fish(t,v,z) for v,z in [(-.03,h),(.03,h),(.03,H),(-.03,H)]]
              for t,h,H in [(-.8,.08,.17),(-.38,.24,.49),(.15,.32,.53),(.38,.31,.37)]])

buffers={}
for (model,k),(verts,faces) in parts.items():
    mesh=bpy.data.meshes.new(model+'_'+k)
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
    ob.location.x=['hearts','stack','hotel','koi'].index(model)*6
    mesh.materials.append(mats[k])
    xyz=[round(v*1000) for p in mesh.vertices for v in (p.co.x,p.co.z,-p.co.y)]
    indices=[i for tri in mesh.loop_triangles for i in tri.vertices]
    buffers.setdefault(model,{})[k]=[xyz,indices]
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Districts.blend'),compress=True)
for model in buffers:
    for ob in scene.objects:
        ob.select_set(ob.name.startswith(model+'_'))
        if ob.select_get():ob.location.x=0
    bpy.ops.export_scene.gltf(filepath=str(out/(model+'.glb')),export_format='GLB',use_selection=True,export_yup=True)
    print(model,sum(len(p[1])//3 for p in buffers[model].values()),'triangles')
target=Path(__file__).resolve().parents[1]/'data'/'district-mesh.js'
target.write_text('// Generated in Blender by scripts/tools/districts.py\nexport const DISTRICT_MESH='+json.dumps(buffers,separators=(',',':'))+';\n',encoding='utf-8')
