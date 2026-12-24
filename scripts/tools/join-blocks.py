import bpy,bmesh,sys
from pathlib import Path
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.object.select_all(action='DESELECT')
for ob in list(bpy.data.collections["Structures"].objects):
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    # Exact self-union removes interfaces where the two fabrication modules meet.
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.intersect_boolean(operation='UNION', use_self=True, solver='EXACT')
    bpy.ops.object.mode_set(mode='OBJECT')
    bm=bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
    bmesh.ops.dissolve_limit(bm,angle_limit=.00001,verts=list(bm.verts),edges=list(bm.edges),delimit={'MATERIAL'})
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bad=sum(1 for e in bm.edges if not e.is_manifold)
    print(ob.name,len(bm.faces),'open:',bad)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    bpy.ops.object.material_slot_remove_unused()
    ob.select_set(False)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"Blocks-joined.blend"),compress=True)

# The QA profile expects one asset at a time. Grid neighbours are intentionally separate.
if len(sys.argv)>sys.argv.index('--')+2:
    import json
    sys.path.insert(0,sys.argv[sys.argv.index('--')+2])
    import qa_check
    checks={}
    for ob in bpy.data.collections['Structures'].objects:
        a=qa_check.run(objects=[ob.name],profile='game',uv=False)
        print(ob.name,a['pass'],a['errors'],a['warnings'])
        checks[ob.name]=a
    (out/'checks.json').write_text(json.dumps(checks,indent=2),encoding='utf8')
