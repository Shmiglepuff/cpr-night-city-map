"""Close range street meshes in millimetres. Blender Z up, +Y forward."""
import sys,bpy,bmesh,json
from math import sin,cos,tau,pi,radians
from mathutils import Vector
from pathlib import Path
out=Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
mats={}
palette={'coat':'D8E9FC','rubber':'151920','black':'242937','iron':'566077','chrome':'B5CDDD',
         'trim':'979EA5','glass':'10304A','tan':'9E603F','visor':'E94317','red':'FF2A19','aqua':'79FAFF',
         'blue':'7067FF','gold':'FF9D29','white':'EFE6D9','moss':'49AE8F','wine':'932347','denim':'344463'}
for k,hex in palette.items():
    m=mats[k]=bpy.data.materials.new(k)
    m.diffuse_color=(*(pow(int(hex[j:j+2],16)/255,2.2) for j in (0,2,4)),1)
    m.metallic=.67 if k in ['iron','chrome','coat','trim'] else .07
    m.roughness=.19 if k in ['chrome','glass'] else .42
groups={}
def skin(m,rings,closed=False):
    vs,fs=groups.setdefault((model,m),([],[]));n=len(rings[0]);a=len(vs)
    for r in rings:
        assert len(r)==n
        vs.extend(r)
    for j in range(len(rings)-(0 if closed else 1)):
        lo=a+n*j;hi=a+n*((j+1)%len(rings))
        for i in range(n):
            t=(i+1)%n;fs.append((lo+i,lo+t,hi+t,hi+i))
    if not closed: fs.extend([tuple(range(a,a+n)),tuple(range(len(vs)-n,len(vs)))])
def oval(x,y,z,rx,ry,n=16):
    return [(x+rx*cos(tau*i/n),y+ry*sin(tau*i/n),z) for i in range(n)]
def loft(m,rows,n=16):skin(m,[oval(*v,n) for v in rows])
def orb(m,x,y,z,w,d,h,n=16):
    loft(m,[(x,y,z+h*.5*sin(a),w*.5*cos(a),d*.5*cos(a)) for a in [-1.47,-1.23,-.88,-.43,0,.43,.88,1.23,1.47]],n)
def bar(m,a,b,r,n=10,r2=None):
    a=Vector(a);b=Vector(b);q=(b-a).to_track_quat("Z","Y")
    skin(m,[[p+q@Vector(x) for x in oval(0,0,0,t,t,n)] for p,t in [(a,r),(b,r2 or r)]])
def rim(m,x,y,z,r,w,n=32,flat=False):
    rings=[]
    steps=6 if model in ['lantern','bollard'] else 12
    for j in range(steps):
        a=tau*j/steps;v=w*sin(a);s=r+w*cos(a)
        rings.append([(x+s*cos(tau*i/n),y+s*sin(tau*i/n),z+v) if flat else (x+v,y+s*cos(tau*i/n),z+s*sin(tau*i/n)) for i in range(n)])
    skin(m,rings,True)
def rect(x,y,z,w,d,b,n=4):
    b=min(w*.499,d*.499,b)
    return [(x+u*(w*.5-b)+b*cos((i+j/n)*pi/2),y+v*(d*.5-b)+b*sin((i+j/n)*pi/2),z)
     for i,(u,v) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for j in range(n+1)]
def block(m,x,y,z,w,d,h,b=1.2):
    b=min(b,h*.43,w*.43,d*.43)
    skin(m,[rect(x,y,z+k,w-s,d-s,b,2) for k,s in [(0,b),(b,0),(h-b,0),(h,b)]])
def tube(m,points,r,n=9):
    for a,b in zip(points,points[1:]):bar(m,a,b,r,n)
def wheel(x,y,z,r,w,bike=False):
    s=-1 if x<0 else 1
    rim('rubber',x,y,z,r-w*.48,w*.48,36)
    bar('black',(x-w*.38,y,z),(x+w*.38,y,z),r*.73,36)
    for side in ([-1,1] if bike else [s]):
        u=x+side*w*.421
        bar('iron',(x,y,z),(u,y,z),r*.575,28)
        rim('chrome',u+side*.86,y,z,r*.684,1.08,32)
        rim('black',u+side*.11,y,z,r*.47,1.24,28)
        bar('chrome',(u,y,z),(u+side*2.7,y,z),r*.213,16)
        bar('red',(u+side*2.7,y,z),(u+side*3.1,y,z),r*.138,12)
        for j in range(7):
            a=tau*j/7
            bar('trim',(u+side*1.6,y+r*.168*cos(a),z+r*.168*sin(a)),(u+side*.5,y+r*.676*cos(a+.29),z+r*.676*sin(a+.29)),1.44,6,1.08)
model="coupe"
def coach(m,sections):
    skin(m,[[(u,y,v) for u,v,_ in rect(0,z+h*.5,0,w,h,b,4)] for y,z,w,h,b in sections])
coach('black',[(-161,20,104,11,4),(-148,13,121,22,6),(137,14,119,19,4),(160,19,109,9,3)])
coach('coat',[(-161,34,119,23,4),(-153,27,135,36,6),(-128,26,141,42,8),(-108,28,143,44,9),(-78,24,139,47,9),
 (4,21,138,46,9),(72,24,141,42,8),(107,27,143,38,10),(141,27,132,27,6),(159,29,115,19,4),(162,34,105,11,4)])
skin('glass',[rect(0,y,z,w,d,b,5) for z,y,w,d,b in [(62,-15,130,203,29),(73,-17,129,181,27),(97,-25,111,113,24),(103,-26,103,92,17)]])
skin('coat',[rect(0,-26,z,w,d,b,5) for z,w,d,b in [(101,109,99,19),(105,104,95,20),(108,92,84,21)]])
block('glass',0,-24,107,81,66,2)
for s in (-1,1):
    for y in [-105,104]:
        wheel(66.3*s,y,27,27,19)
        tube('black',[(s*71,y+30*cos(.08+j*.161),27+30*sin(.08+j*.161)) for j in range(20)],2.3)
    bar('coat',(s*53,10,101),(s*61,62,64),2.6)
    bar('black',(s*61,-21,68),(s*53,-22,101),2.9)
    bar('coat',(s*58,-99,70),(s*49,-61,103),4.5)
    bar('iron',(s*59,49,71),(s*72,45,75),1.8)
    block('coat',s*73,46,74,10,15,5,2)
    block('chrome',s*72.8,38,74.9,8,1.4,3)
    block('black',s*68,0,18,6,144,8)
    block('trim',s*70.8,0,25,1.7,140,1.7)
    for y in [-60,59]:bar('black',(s*68.6,y,25),(s*68.3,y-3,58),.64,6)
    block('black',s*69,-37,55,2.8,16,3.8)
    block('chrome',s*70.3,-37,56.2,1.3,12,1.5)
    block('black',s*38,157,39,39,8,10,2)
    block('aqua',s*38,161.3,44,36,1.7,2.4)
    for j in range(4):block('aqua',s*(26+8*j),161.4,40,5,1.6,2)
    block('black',s*40,-160,41,38,6,12)
    for j in range(3):block('red',s*(29+j*11),-163,43,8,1.9,8)
    block('chrome',s*42,-154,21,20,16,7,3)
    block('black',s*42,-162,22,17,1.7,5)
    bar('iron',(s*39,-133,65),(s*39,-139,79),2)
    for j in range(5):block('black',s*37,85+j*5,64-j*.1,23,2,2)
block('black',0,160,29,45,6,13)
for j in range(3):block('iron',0,163,31+j*3,41,1,1)
block('red',0,-161,47,57,2,2)
block('black',0,-161,31,34,3,11)
block('gold',0,-163,32,28,1,8)
block('black',0,-139,78,134,13,4)
model="bike"
for y in [-112,110]:
    wheel(0,y,34,34,23,True)
    tube('coat',[(0,y+38*cos(.38+j*.153),34+38*sin(.38+j*.153)) for j in range(16)],5)
for s in [-1,1]:
    bar('chrome',(s*13,110,34),(s*13,58,139),3.7)
    bar('gold',(s*13,82,92),(s*13,61,134),4.7)
    bar('iron',(s*13,-112,34),(s*17,-20,53),4.9)
    tube('coat',[(s*16,-107,94),(s*19,-15,39),(s*18,53,60),(s*15,58,119),(s*16,-11,91),(s*16,-99,95)],3.3)
    bar('chrome',(s*24,-12,58),(s*27,-114,69),6.1)
    bar('rubber',(s*27,-109,68),(s*27,-116,69),4.2)
    bar('chrome',(s*12,56,138),(s*41,46,147),3.1)
    bar('rubber',(s*33,46,147),(s*57,44,147),4.5)
    bar('iron',(s*38,44,148),(s*48,52,170),1.7)
    orb('glass',s*48,51,170,17,6,11)
block('black',0,5,44,43,72,48,9)
for i in range(6):block('iron',0,14,54+i*5,48,36,2)
orb('coat',0,25,109,57,73,53,24)
orb('rubber',0,-47,97,46,95,23,20)
block('coat',0,-96,90,39,45,21,8)
block('red',0,-118,95,29,4,8)
orb('black',0,78,120,54,34,58)
orb('aqua',0,93,119,39,9,21)
bar('iron',(-16,-11,48),(-38,-13,1),2.8)

# Distinct silhouettes: an armoured courier with a sling and a long collared coat.
for model in ['walker','visitor','resident']:
    courier=model=='walker'
    local=model=='resident'
    loft('black',[(0,0,97,18,14),(0,-1,107,21,16),(0,0,120,18,13)])
    loft('coat',[(0,0,110 if courier else 82,25 if courier else 30,21),(0,0,108 if not courier else 113,25,20),(0,0,124,20,16),(0,-1,148,25,17),
                 (0,0,167,29,18),(0,0,176,25,16),(0,0,184,12,11)],24)
    loft('rubber',[(0,0,114,25,20),(0,0,121,23,19)],20)
    block('chrome',0,17,115,8,2,5)
    loft('black',[(0,0,166,19,15),(0,-2,177,20,18),(0,-2,190,17,16)],24)
    rim('gold' if courier else 'blue',0,-2,187,16,.91,24,True)
    bar('black',(0,0,178),(0,0,199),9.2)
    tube('iron',[(0,15,120),(0,17,147),(0,18,168),(0,14,177)],1.35)
    if courier:
        block('black',0,-20,130,38,18,42,6)
        block('iron',0,-29,135,31,5,28,2)
        block('red',0,-32,155,25,1.3,1.8)
        bar('black',(-18,10,177),(15,15,122),3.7)
        block('gold',-8,16,156,5,3,7)
    else:
        for i in [-1,1]:
            tube('trim',[(i*9,13,121),(i*7,16,148),(i*17,13,172)],1.1)
        block('iron',0,-16,153,25,4,14)
        block('aqua',0,-18,160,20,1.4,1.8)
    for s in (-1,1):
        x=s*(13 if courier else 15)
        loft('denim' if courier else 'black',[(x,0,17,7,8),(x,-1,37,9,10),(x,2,56,8,9),(x,3,66,9,10),
            (s*12,1,86,11,13),(s*10,0,105,11.8,14),(s*10,0,111,10,12)])
        block('iron',x,10,53,14,6,16,2.3)
        block('black',x,2,1.8,17,31,9,3.8)
        block('trim',x,2,0,17.3,31.5,2.1,.94)
        bar('rubber',(x,-3,8),(x,-3,28),10.2,14,9.3)
        for i in range(3):block('chrome',x,6,12+i*4,11,2,1.2)
        block('iron',s*(21 if courier else 26),0,81,9,15,18,2)
        a=(s*25,0,167);b=(s*35,-3,135);c=(s*35,7,110)
        orb('coat',*a,23,26,22)
        bar('coat',a,b,11,16,8.2)
        bar('black',(s*29,-1,156),(s*30,-1.6,151),11.1,16,10.6)
        orb('black',*b,20,21,21)
        bar('iron',(s*35,-2,140),(s*35,-3,131),10.75,22)
        bar('trim',(s*35,-2,141),(s*35,-2,139.5),10.9,22)
        bar('iron' if courier else 'coat',b,c,8.5,16,6.1)
        bar('chrome',(s*35,4,117),(s*35,6,113),7.8,14)
        orb('rubber',s*35,8,104,12,15,21)
        orb('black',s*32,14,105,7,8,12,10)
        block('iron',s*19,13,155,9,4,12)
        block('aqua' if courier else 'gold',s*19,15,162,7,1.2,1.3)
    if local:
        # Cropped undercut, high collar, face shield and headphones.
        loft("tan",[(0,8,189,6,6),(0,5,193,10,12),(0,2,202,13,16),(0,1,210,14,16),(0,-1,218,13,14),(0,-1,225,9,10)],24)
        orb("black",0,-4,217,30,32,26)
        for i in range(10):
            orb('wine',0,10-i*3.1,222+6*sin(i*.46),13.3,9,16,16)
            bar('visor',(0,10-i*3,223),(0,9-i*3,229+6*sin(i*.46)),.42,8)
        orb('black',0,10,207,30,18,14)
        orb('visor',0,12,208,29,16,8,24)
        tube('aqua',[(-12,16,209),(-8,19.5,209),(0,20.55,209),(8,19.5,209),(12,16,209)],.52)
        loft("rubber",[(0,10,188,7,9),(0,10,194,12,12),(0,10,201,13,11),(0,11,205,13,9)],24)
        for t in [-1,1]:
            bar('iron',(t*6,14,195),(t*9,22,195),4.4,18)
            bar('chrome',(t*9,22,195),(t*9.4,23.1,195),3.7,18)
            bar('black',(t*9.4,23.1,195),(t*9.53,23.6,195),2.74,16)
        for j in range(4):block('iron',0,22,191.5+j*2.35,8.35,2.4,1.25,.48)
        for s in [-1,1]:
            bar('black',(s*12,0,204),(s*18,0,204),8,22)
            bar('coat',(s*18,0,204),(s*19,0,204),6,20)
            bar('gold',(s*19,0,204),(s*19.7,0,204),2,12)
        block('gold',0,22,201,5,1.8,1.3,.52)
        for j in range(3):block("white",0,-17.35,137+j*4,28-j*5,3.8,1.8)
        block("black",0,16,128,26,6,15,2)
        block("trim",0,19,139,23,1.4,1.2)
        for s in [-1,1]:
            for j in range(4):block('iron',s*10,16,150+j*2,5,1.6,.85)
        continue
    # A segmented wraparound helmet, mirrored visor and respirator.
    loft('black',[(0,3,191,9,10),(0,1,197,13,15),(0,1,210,15,17),(0,-1,219,14,16),(0,-2,224,11,12)],24)
    loft('coat' if courier else 'iron',[(0,-3,205,15,16),(0,-2,215,16,18),(0,-1,222,14,15),(0,-1,226,11,12),(0,-1,229,6,7),(0,-1,230,2,2)],24)
    orb('glass',0,10,211,31,22,20,24)
    orb('visor' if courier else 'blue',0,13,211,29,17,10,24)
    tube('aqua' if courier else 'gold',[(-12,18,213),(-7,21,213),(5,21.5,213),(12,18,213)],.64)
    block('black',0,16,193,15,8,10,3)
    for i in range(3):block('iron',0,20,195+i*2.35,11,1.45,1.1,.46)
    for s in [-1,1]:
        bar('black',(s*12,0,206),(s*17,0,206),7.4,20)
        bar('trim',(s*17,0,206),(s*18,0,206),4.8,18)
        bar('red',(s*18,0,206),(s*18.6,0,206),1.8,12)
model='bistro'
def turn(m,x,y,p,n=32):
    loft(m,[(x,y,h,r,r) for h,r in p],n)
turn('iron',0,0,[(0,57),(3,62),(7,60),(10,46),(12,22),(18,13),(96,11),(103,19),(107,57)],40)
turn('coat',0,0,[(105,108),(109,113),(116,113),(119,108)],48)
turn('black',0,0,[(119,103),(120,103)],48)
rim('aqua',0,0,111,113,1.2,48,True)
for s in [-1,1]:
    x=s*166
    for j in range(4):
        a=j*tau/4+.785
        bar('iron',(x+37*cos(a),37*sin(a),1.2),(x+24*cos(a),24*sin(a),68),3.35)
        bar('black',(x+37*cos(a),37*sin(a),0),(x+37*cos(a),37*sin(a),6),4.1)
    rim('chrome',x,0,22,33,2.6,24,True)
    turn('iron',x,0,[(62,32),(65,40),(69,40)])
    turn('wine',x,0,[(69,38),(72,41),(80,40),(83,34),(84,24)])
    for a in [-1,1]:bar('iron',(x+30*s,a*23,66),(x+42*s,a*22,128),2.7)
    for j in range(2):block('tan',x+42*s,0,105+j*15,8,63,12,3)
    x=s*52;y=s*23
    turn('white',x,y,[(120,10),(147,14),(149,14.4)],24)
    turn('coat',x,y,[(127,11.6),(140,13.4)],24)
    turn('black',x,y,[(149,15),(152,15),(153,12)],24)
    bar('red',(x,y,152),(x+s*3,y,172),1.5)
turn('iron',0,-68,[(120,14),(125,14),(128,8),(141,7)])
turn('gold',0,-68,[(141,11),(164,13),(165,11)])
turn('iron',0,-68,[(165,12),(168,12)])
# Bevelled bin and counter with slats, lit dispenser, framed payment screen.
model='kiosk'
block('iron',0,4,0,278,216,540,14)
block('coat',0,0,22,290,226,508,10)
block('black',0,-114,115,250,42,350,10)
block('glass',0,-134,135,225,6,307,3)
for j in range(5):block('chrome',0,-138,154+61*j,215,5,4)
for s in [-1,1]:block('aqua',s*135,-114,86,6,6,391)
block('black',0,-113,36,164,18,60)
block('iron',0,-124,49,138,8,33)
block('gold',0,-131,63,103,7,7)
block('black',0,0,523,296,235,32,8)
block('aqua',0,-120,535,268,6,7)
model='foliage'
# Clusters of folded leaves, with varied lengths, folds and growth angles.
for i in range(24):
    ang=i*2.39996;u=cos(ang);v=sin(ang);h=75+(i*37)%57;dist=21+36*(1-i/25)
    rings=[]
    for f,t in [(0,1.3),(.22,5),(.48,8.7),(.72,6.1),(.94,2.4),(1,.57)]:
        r=dist*(.122+.878*f**1.62);z=h*(f-.49*f**4*(1-i/25))
        rings.append([(u*r-v*a*t,v*r+u*a*t,z+b*t) for a,b in [(-1,0),(0,.48),(1,0),(0,-.12)]])
    skin(['moss','coat','moss','coat','moss','tan'][i%6],rings)
turn('black',0,0,[(0,22),(3,21),(8,12)],16)
model='bollard'
turn('black',0,0,[(0,25),(5,26),(12,25),(18,20),(55,20),(65,16),(193,16),(196,13)])
for z in [19,26,33,117,129,160,192]:
    rim('iron',0,0,z,20 if z<44 else 16,1.3,24,True)
turn('coat',0,0,[(70,16.3),(78,16.4),(108,16.4),(112,16.2)])
turn('gold',0,0,[(162,16.4),(172,16.4),(175,16.4)])
turn('iron',0,0,[(196,13),(199,11),(201,4)])
model='counter'
block("black",0,0,0,219,94,5,2)
block("trim",0,0,4,210,86,3)
for i in [-1,0,1]:
    u=i*68
    if i==-1:
        turn('iron',u,0,[(7,23),(15,25),(62,25),(66,23),(69,15)])
        turn("black",u,0,[(69,15),(72,11),(77,8)])
        rim("gold",u,0,55,25,1.1,24,True)
        tube("black",[(u-22,0,55),(u-34,0,54),(u-34,0,23),(u-22,0,23)],2)
    else:
        turn("coat",u,0,[(7,15),(12,18),(27,28),(34,29)])
        rim("white",u,0,34,29,1.7,30,True)
        turn("tan",u,0,[(34,26),(35,25)])
        for j in [0,1]:
            bar('tan',(u-6+j*5,-3,31),(u+8+j*7,-12,82),1.35)
model='lantern'
turn("gold",0,0,[(2,39),(10,46),(26,60),(50,69),(90,72),(117,72),(156,67),(184,53),(200,34)],36)
for z in range(18,193,15):
    profile=[(0,39),(10,46),(26,60),(50,69),(90,72),(117,72),(156,67),(184,53),(200,34)]
    r=next(a+(b-a)*(z-u)/(v-u) for (u,a),(v,b) in zip(profile,profile[1:]) if u<=z<=v)
    rim('wine',0,0,z,r,1.56,28,True)
for z in [0,194]:turn("black",0,0,[(z,38),(z+10,38)])
for i in range(3):
    block("wine",0,-71,62+i*30,31,5,6)
    block("wine",i*6-7,-72,54+i*30,5,4,22)

# Retain the split corner normals on export (creases around rims and flat panels).
meshes={};audit={}
for (model,k),(verts,faces) in groups.items():
    me=bpy.data.meshes.new(model+'_'+k)
    me.from_pydata([tuple(a*.001 for a in v) for v in verts],[],faces)
    assert not me.validate(),me.name
    bm=bmesh.new();bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for f in bm.faces:f.smooth=True
    for e in bm.edges:e.smooth=e.calc_face_angle(0)<radians(41)
    # Fan the planar end caps of machined components. Ear clipping
    # a small corner fillet can leave extremely thin triangles.
    caps=[f for f in bm.faces if len(f.verts)>4]
    if caps:bmesh.ops.poke(bm,faces=caps,center_mode="MEAN")
    bmesh.ops.triangulate(bm,faces=list(bm.faces));bm.normal_update()
    assert all(e.is_manifold and e.is_contiguous for e in bm.edges),me.name
    assert min(f.calc_area() for f in bm.faces)>1e-14,me.name
    bm.to_mesh(me);bm.free();me.update();me.calc_loop_triangles()
    ob=bpy.data.objects.new(me.name,me);bpy.context.scene.collection.objects.link(ob)
    ob.location.x=['coupe','bike','visitor','walker','bistro','kiosk','foliage','resident','bollard','counter','lantern'].index(model)*.6
    me.materials.append(mats[k])
    unique={};data=[];index=[]
    normals=me.corner_normals
    for tri in me.loop_triangles:
        for j in tri.loops:
            p=me.vertices[me.loops[j].vertex_index].co;n=normals[j].vector
            row=tuple(round(q*1e6) for q in (p.x,p.z,-p.y))+tuple(round(q*1023) for q in (n.x,n.z,-n.y))
            if row not in unique:
                unique[row]=len(unique);data.extend(row)
            index.append(unique[row])
    meshes.setdefault(model,{})[k]=[data,index]
    audit[model]=audit.get(model,0)+len(index)//3
print('Triangles:',audit)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Street-close.blend'),compress=True)
for model in meshes:
    for ob in bpy.context.scene.objects:
        ob.select_set(ob.name.startswith(model+'_'))
        if ob.select_get():ob.location.x=0
    bpy.ops.export_scene.gltf(filepath=str(out/(model+'.glb')),export_format='GLB',use_selection=True,export_yup=True)
target=Path(__file__).resolve().parents[1]/'data'/'curb-mesh.js'
target.write_text('// Generated by scripts/tools/curb.py\nexport const CURB='+json.dumps([palette,meshes],separators=(',',':'))+';\n',encoding='utf-8')
(out/'triangles.json').write_text(json.dumps(audit,indent=2))

