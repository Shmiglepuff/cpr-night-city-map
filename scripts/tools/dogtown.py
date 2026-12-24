"""Blender background build: blender -b --factory-startup -P dogtown.py -- OUTPUT
Produces editable .blend and .glb previews, plus small indexed map buffers.
Each component uses the same local origin in Blender, glTF and the map.
"""
import bpy
import bmesh
import math
import sys
import json
from pathlib import Path
from math import sin, cos, pi

out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
parts={}
materials={}
for key, rgb in dict(concrete=(.21,.25,.31),steel=(.33,.45,.56),obsidian=(.025,.042,.08),
                     darkMetal=(.083,.095,.15),crimsonAccent=(1,.055,.09),
                     amberAccent=(1,.56,.035),cyanAccent=(.18,.85,.96)).items():
    mat=bpy.data.materials.new(key)
    mat.diffuse_color=(*rgb,1)
    mat.metallic=.55 if 'Accent' not in key else .16
    mat.roughness=.38
    materials[key]=mat

def loft(material,rings):
    """Build a closed shell through ordered rings, including ends."""
    verts,faces=parts.setdefault((building,material),([],[]))
    n=len(rings[0])
    start=len(verts)
    for ring in rings:
        assert len(ring)==n
        verts.extend(ring)
    for r in range(len(rings)-1):
        a=start+r*n
        for j in range(n):
            u,v=a+j,a+(j+1)%n
            faces.append((u,v,v+n,u+n))
    faces.append(tuple(reversed(range(start,start+n))))
    faces.append(tuple(range(len(verts)-n,len(verts))))

def rect(x,y,z,w,d,a=0):
    return [(x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z)
            for u,v in [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]]

def box(material,x,y,z,w,d,h,a=0):
    loft(material,[rect(x,y,z,w,d,a),rect(x,y,z+h,w,d,a)])

def arc(material,a,b,profile,count):
    loft(material,[[(r*cos(t),r*.81*sin(t),z) for r,z in profile]
                   for t in (a+(b-a)*i/count for i in range(count+1))])

building='stadium'
# Broken northwest concourse. Each section is individually capped.
step=pi/16
for i in range(32):
    if i in (12,13,14):continue
    a,b=i*step,(i+1)*step
    height=(1.34 if i in (11,15,23) else 2.15+.18*cos(a*2))
    arc('concrete',a+.0009,b-.0009,[(5.72,0),(6.12,height*.73),(5.76,height),(4.94,height),(4.05,.34),(4.05,0)],1)
    arc('darkMetal',a+.002,b-.002,[(5.99,.64),(6.16,1.08),(6.2,1.29),(5.84,1.29)],1)
    arc('amberAccent' if i%5==1 else 'crimsonAccent',a+.009,b-.009,
        [(6.13,1.09),(6.22,1.09),(6.23,1.17),(6.13,1.17)],1)
    if i not in (11,15,23,24,8):
        arc('steel',a+.003,b-.003,[(5.98,height-.06),(6.28,height+.08),(4.48,height+.36),(4.38,height+.26)],1)
        arc('crimsonAccent',a+.005,b-.005,[(4.38,height+.17),(4.48,height+.17),(4.48,height+.26),(4.38,height+.26)],1)
    for r,h in [(3.54,.18),(3.85,.40),(4.15,.62)]:
        arc('darkMetal' if r==3.85 else 'steel',a+.006+(r-3.54)*.01,b-.006-(r-3.54)*.01,[(r,.012),(r+.32,.012),(r+.32,h),(r,h)],1)
    loft('concrete',[rect(5.96*cos(a),4.83*sin(a),.018,.64,.29,a),
                     rect(6.08*cos(a),4.93*sin(a),height+.24,.38,.16,a)])
    if i in (1,6,9,17,22,26,30):
        x,y=5.8*cos(a),4.7*sin(a)
        box('steel',x,y,height-.022,.13,.14,1.072)
        box('cyanAccent',x,y,height+.94,.23,.63,.18,a)
# Infield market stalls and two gatehouses.
for i in range(-2,3):
    for j in (-1,1):
        box('obsidian',i*.89,j*.9,.02,.78,.62,.34)
        box('amberAccent' if i%2 else 'steel',i*.89,j*.9,.352,.83,.68,.063)
for s in (-1,1):
    box('darkMetal',s*.89,-4.95,.021,.81,.82,1.76)
    box('amberAccent',s*.89,-5.375,1.29,.62,.055,.14)

building='sapphire'
# Faceted, twisting glass shaft with split crown and offset terraces.
def gem(z,r,turn=0):
    return [(r*cos(i*pi/4+turn),r*.77*sin(i*pi/4+turn),z) for i in range(8)]
loft('darkMetal',[gem(0,1.65),gem(1.7,1.43),gem(2.14,1.09)])
loft('obsidian',[gem(1.9,1.13),gem(7.6,.98,.12),gem(10.2,1.21,.24),gem(12.3,.73,.32),gem(13.45,.31,.38)])
for i in range(8):
    a=pi*i/4
    def rib(z,r,t,w):
        return rect(r*cos(a+t),r*.77*sin(a+t),z,w,.095,a+t)
    loft('steel' if i%2 else 'cyanAccent',[rib(1.1,1.31,0,.13),rib(7.6,1,.12,.08),
         rib(10.2,1.22,.24,.1),rib(12.32,.74,.32,.065),rib(13.71,.31,.38,.05)])
for z,r in [(1.52,1.53),(2.12,1.37),(7.7,1.09),(9.48,1.26),(10.23,1.31),(10.55,1.24),(11.55,1.05)]:
    loft('steel',[gem(z,r,.24),gem(z+.15,r*.96,.24)])
    loft('amberAccent',[gem(z+.142,r*.964,.24),gem(z+.20,r*.964,.24)])
loft('steel',[gem(13.29,.34,.38),gem(14,.05,.38)])

# Arena framing. Use the local ellipse tangent, with separate steel and
# concrete layers. The break in the canopy exposes the market and trusses.
building='canopy'
for i in range(32):
    if i in (11,12,13,14,15,23,24,8):continue
    a=i*step+.039
    h=2.15+.18*cos(a*2)
    loft('darkMetal',[rect(6.03*cos(a),4.88*sin(a),h-.075,.31,.11,a),
                      rect(6.02*cos(a),4.87*sin(a),h+.54,.21,.11,a),
                      rect(4.44*cos(a),3.6*sin(a),h+.41,.24,.1,a)])
    if i%2==0:
        # Raised service bridge. Its vertical ties land on the two roof trusses.
        for t in (a+.051,a+step*1.76):
            box('darkMetal',5.742*cos(t),4.65*sin(t),h+.068,.105,.094,.39,t)
        h+=.194
        arc('steel',a+.018,a+step*1.83,[(5.92,h+.147),(5.96,h+.214),(5.38,h+.344),(5.33,h+.247)],3)
        arc('cyanAccent',a+.021,a+step*1.81,[(5.36,h+.257),(5.39,h+.327),(5.34,h+.357),(5.32,h+.267)],3)
for i in range(6):
    for j in [-1,1]:
        box('steel',(i-2.5)*.81,j*1.92,.1,.76,.55,.49)
        box('crimsonAccent',(i-2.5)*.81,j*1.92,.585,.72,.51,.035)
for j in [-1,1]:
    box('darkMetal',0,j*1.31,0,5.4,2.52,.11)

# Corporate headquarters. The long fins have a clipped section so their
# silhouette, lit bevels and recessed red reveals survive a distant camera.
building='arasaka'
def facet(x,y,z,w,d,b):
    b=min(b,w*.42,d*.42)
    a,c=w/2,d/2
    return [(x+u,y+v,z) for u,v in [(-a+b,-c),(a-b,-c),(a,-c+b),(a,c-b),
              (a-b,c),(-a+b,c),(-a,c-b),(-a,-c+b)]]
def prism(mat,x,y,z,w,d,h,b=.12):
    loft(mat,[facet(x,y,j,w,d,b) for j in (z,z+h)])
def tier(mat,z,h,w,d,inset):
    loft(mat,[facet(0,0,z-.012 if z else 0,w,d,.38),facet(0,0,z+h-.14,w,d,.38),
              facet(0,0,z+h,w-inset,d-inset,.29)])
tier('darkMetal',0,.52,6.17,5.72,.24)
tier('steel',.52,.42,5.78,5.4,.15)
tier('obsidian',.94,1.63,5.52,4.84,.23)
tier('darkMetal',2.57,.45,5.68,4.95,.3)
tier('obsidian',3.02,12.33,3.8,3.22,.19)
tier('steel',15.35,.34,3.91,3.31,.2)
tier('darkMetal',15.69,.67,3.42,2.98,.12)
tier('obsidian',16.36,3.27,3.72,3.22,.31)
tier('darkMetal',19.63,.43,3.32,2.89,.23)
tier('steel',20.06,.53,2.23,1.76,.18)
for sign in [-1,1]:
    for face in [-1,1]:
        x,y=sign*1.41,face*1.54
        prism('darkMetal',x,y,2.91,.56,.47,15.87,.09)
        prism('crimsonAccent',x-sign*.13,face*1.786,3.33,.051,.035,11.65,.008)
        prism('steel',x+sign*.17,face*1.776,2.994,.105,.14,14.426,.03)
        for floor in range(4,15,2):
            box('steel',x,y+face*.247,floor,.44,.066,.095)
    # Tall outboard service cores shoulder the cantilevered executive floors.
    loft('steel',[facet(sign*x,0,z,w,d,.17) for x,z,w,d in
                  [(2.13,.91,1.19,3.2),(2.13,10.8,1.19,3.2),
                   (2.05,12.23,.91,2.64),(2.05,16.79,.91,2.64),(1.99,17.4,.6,2.21)]])
    # Recessed mechanical bays with continuous jambs and offset louvers.
    for side in (-1,1):
        for z in (4.11,7.27,9.44):
            prism('darkMetal',sign*2.733,side*.956,z,.099,.612,1.039,.028)
            for i in range(7):
                box('steel',sign*2.81,side*.956,z+.081+i*.138,.093,.523,.036)
            for edge in (-1,1):
                box('steel',sign*2.794,side*.956+edge*.29,z-.007,.112,.042,1.064)
    prism('darkMetal',sign*2.71,0,1.47,.38,1.01,9.44)
    prism('crimsonAccent',sign*2.9,0,1.74,.045,.18,8.94,.014)
    for k in range(3):
        prism('steel',sign*(.39+k*.21),0,20.54,.12,1.4,.23+k*.065,.028)
    for floor in [3.7,7.85,11.85,14.95,16.5,19.37]:
        box('crimsonAccent',0,sign*1.628,floor,2.27,.042,.057)
    # Monumental red light wells, split by a recessed central strip.
    for side in [-1,1]:
        prism('darkMetal',side*.86,sign*1.64,3.36,.27,.15,11.71,.045)
        box('crimsonAccent',side*.84,sign*1.72,3.49,.083,.05,11.35)
    prism('darkMetal',0,sign*1.652,17.58,2.96,.21,1.34,.1)
    box('crimsonAccent',0,sign*1.77,17.64,2.7,.04,.055)
    # Forked aerial cluster.
    x=sign*.937
    prism('darkMetal',x,0,20.32,.27,.33,.77,.07)
    prism('steel',x,0,21.078,.076,.085,1.819+.41*sign,.02)
    prism('crimsonAccent',x,0,22.88+.41*sign,.083,.1,.1,.02)

buffers={}
for (name,mat),(verts,faces) in parts.items():
    mesh=bpy.data.meshes.new(name+'_'+mat)
    mesh.from_pydata(verts,[],faces)
    mesh.validate()
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.calc_loop_triangles()
    obj=bpy.data.objects.new(mesh.name,mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(materials[mat])
    if name=='sapphire':obj.location=(-6.91,2.4,0)
    if name=='arasaka':obj.location=(12,0,0)
    # glTF/Three Y-up. Map storage uses 1/1000 world unit precision.
    xyz=[round(c*1000) for v in mesh.vertices for c in (v.co.x,v.co.z,-v.co.y)]
    indices=[i for tri in mesh.loop_triangles for i in tri.vertices]
    buffers.setdefault(name,{})[mat]=[xyz,indices]

bpy.context.preferences.filepaths.save_version=0
scene.render.film_transparent=True
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Night-City.blend'),compress=True)
# A secondary web export collapses the seven authoring materials to two.
# Tint is carried by COLOR_0; the map buffers above keep semantic material
# names to allow Foundry's per-district color controls.
web={}
for kind in ['shell','signs']:
    mat=bpy.data.materials.new(kind)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    bsdf=nodes.get('Principled BSDF')
    attr=nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Color'
    mat.node_tree.links.new(attr.outputs['Color'],bsdf.inputs['Base Color'])
    bsdf.inputs['Metallic'].default_value=.48 if kind=='shell' else 0
    bsdf.inputs['Roughness'].default_value=.34
    web[kind]=mat
authoring=list(scene.objects)
for name in buffers:
    for kind in web:
        verts,faces,colors=[],[],[]
        for o in authoring:
            if not o.name.startswith(name+'_'):continue
            mat=o.data.materials[0]
            if mat.name.endswith('Accent')!=(kind=='signs'):continue
            offset=len(verts)
            verts.extend(tuple(v.co) for v in o.data.vertices)
            faces.extend(tuple(offset+i for i in tri.vertices) for tri in o.data.loop_triangles)
            colors.extend([tuple(mat.diffuse_color)]*len(o.data.vertices))
        if not verts:continue
        mesh=bpy.data.meshes.new(name+'_'+kind)
        mesh.from_pydata(verts,[],faces)
        mesh.update()
        attr=mesh.color_attributes.new('Color','BYTE_COLOR','POINT')
        for c,rgb in zip(attr.data,colors):c.color=rgb
        mesh.materials.append(web[kind])
        obj=bpy.data.objects.new(mesh.name,mesh)
        scene.collection.objects.link(obj)
        if name=='sapphire':obj.location=(-6.91,2.4,0)
        if name=='arasaka':obj.location=(12,0,0)
for o in authoring:bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Night-City-web.blend'),compress=True)
for name in buffers:
    for obj in scene.objects:
        obj.select_set(obj.name.startswith(name+'_') or (name=='stadium' and obj.name.startswith('canopy_')))
        if obj.select_get():obj.location=(0,0,0)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',use_selection=True,export_yup=True)
    print(name,sum(len(o.data.loop_triangles) for o in scene.objects if o.select_get()),'GLB triangles')
target=Path(__file__).resolve().parents[1]/'data'/'dogtown-mesh.js'
target.write_text('// Generated by scripts/tools/dogtown.py in Blender.\nexport const DOGTOWN_MESH='+json.dumps(buffers,separators=(',',':'))+';\n',encoding='utf-8')
