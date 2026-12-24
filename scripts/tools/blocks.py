"""Create editable module examples from the same structural profiles as the live map.
Run blocks.mjs first, then blender -b --factory-startup -P blocks.py -- EXPORT_DIRECTORY.
Map space is Y-up. Model space is Z-up. The front of a parcel faces -Y.
"""
import bpy
import sys
import json
from pathlib import Path
from mathutils import Vector, Euler
from collections import defaultdict

out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.resolution_x=1920
scene.render.resolution_y=1080
scene.render.resolution_percentage=100
body=bpy.data.collections.new("Structures")
scene.collection.children.link(body)
details=bpy.data.collections.new("Fittings")
scene.collection.children.link(details)
cache={}
def mat(style,tint):
    k=(style,tint)
    if k not in cache:
        m=bpy.data.materials.new(f"{style}_{tint:06x}")
        rgb=[((tint>>bit&255)/255.)**2.2 for bit in (16,8,0)]
        if style==0:rgb=[.052,.171,.29]
        if style==4:rgb=[.23,.29,.35]
        m.diffuse_color=(*rgb,1)
        m.metallic=.59 if style in (0,3,4) else .18
        m.roughness=.21 if style==0 else .44
        cache[k]=m
    return cache[k]

def mesh(name,verts,faces,collection):
    me=bpy.data.meshes.new(name)
    me.from_pydata(verts,[],faces)
    assert not me.validate(),name
    me.update()
    ob=bpy.data.objects.new(name,me)
    collection.objects.link(ob)
    return ob

def series(ob,offsets):
    # A reusable source mesh feeds a point set. No expanded copies of the ribs.
    g=bpy.data.node_groups.new(ob.name+'_Repeat','GeometryNodeTree')
    g.interface.new_socket(name="Geometry",in_out="INPUT",socket_type="NodeSocketGeometry")
    g.interface.new_socket(name="Geometry",in_out="OUTPUT",socket_type="NodeSocketGeometry")
    inp=g.nodes.new("NodeGroupInput");inp.location=(-540,-80)
    repeat=g.nodes.new("GeometryNodeInstanceOnPoints");repeat.location=(-140,70)
    output=g.nodes.new("NodeGroupOutput");output.location=(160,70)
    step=offsets[1]
    if all((d-i*step).length<1e-5 for i,d in enumerate(offsets)):
        pts=g.nodes.new("GeometryNodeMeshLine")
        pts.mode='OFFSET'
        pts.inputs["Count"].default_value=len(offsets)
        pts.inputs["Offset"].default_value=step
        source=pts.outputs["Mesh"]
    else:
        layout=mesh(ob.name+"_Placement",offsets,[],guides)
        layout.hide_render=True
        layout.location=ob.location
        pts=g.nodes.new("GeometryNodeObjectInfo")
        pts.inputs["Object"].default_value=layout
        source=pts.outputs["Geometry"]
    pts.location=(-540,240)
    g.links.new(source,repeat.inputs["Points"])
    g.links.new(inp.outputs["Geometry"],repeat.inputs["Instance"])
    g.links.new(repeat.outputs["Instances"],output.inputs["Geometry"])
    mod=ob.modifiers.new("Repeats",type="NODES")
    mod.node_group=g
def axis(v): return Vector((v[0],-v[2],v[1]))
guides=bpy.data.collections.new("Layout points")
scene.collection.children.link(guides)
box=[(a,b,c) for c in (-.5,.5) for a,b in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]]
faces=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
for num,site in enumerate(json.loads((out/'blocks.json').read_text('utf8'))):
    prefix=site['name']
    # Pivot at the ground contact, on an orthogonal six-metre grid.
    pos=Vector(((num%4-1.5)*6,(1-num//4)*7,0))
    coll=bpy.data.collections.new(prefix)
    details.children.link(coll)
    root=bpy.data.objects.new(prefix+"-origin",None)
    root.empty_display_size=.2
    root.location=pos
    coll.objects.link(root)
    verts=[];tri=[];ms=[]
    dz=site['depth']
    for part in site['solids']:
        base=len(verts)
        for q in part['v']: verts.append(axis(q)+Vector((0,0,dz)))
        for a,b,c,m,col in part['faces']:
            tri.append((a+base,b+base,c+base));ms.append(mat(m,col))
    ob=mesh(prefix,verts,tri,body);ob.parent=root
    ob['district']=site['district']
    materials=list(dict.fromkeys(ms))
    for m in materials:ob.data.materials.append(m)
    for face,m in zip(ob.data.polygons,ms):face.material_index=materials.index(m)
    grouped=defaultdict(list)
    for x,y,z,w,h,d,r,color,light,pitch,roll in site['details']:
        k=tuple(round(q,7) for q in (w,h,d,r,color,light,pitch,roll))
        grouped[k].append(axis([x,y+dz,z]))
    for i,((w,h,d,r,color,light,pitch,roll),points) in enumerate(grouped.items()):
        rotation=Euler((pitch,-roll,r),'ZXY').to_matrix()
        corners=[rotation@Vector((x*w,y*d,z*h)) for x,y,z in box]
        block=mesh(prefix+"_"+str(i),corners,faces,coll)
        block.data.materials.append(mat(6 if light>0 else 0 if light<0 else 3,int(color)))
        block.parent=root
        block.location=points[0]
        if len(points)>1:series(block,[p-points[0] for p in points])
bpy.context.view_layer.update()
for ob in scene.objects:
    if ob.modifiers:
        assert not any(mod.execution_time<0 for mod in ob.modifiers)
print('structures',len(body.objects),'instance groups',len(bpy.data.node_groups))
bpy.ops.wm.save_as_mainfile(filepath=str(out/"Blocks.blend"),compress=True)
