"""Run using Blender's bpy Python module from the project root. Motion sheets use 4 × 4 cells."""
import bpy as b
from math import pi, cos, sin
from pathlib import Path
from mathutils import Vector
from PIL import Image
import sys
out=Path('apps/web/public/classroom')
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=7
sc.cycles.max_bounces=4
sc.cycles.use_denoising=True
sc.render.resolution_x=sc.render.resolution_y=296
sc.render.resolution_percentage=100
sc.render.film_transparent=True
sc.render.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.world=b.data.worlds.new('Daylight')
sc.world.color=(.6,.68,.82)
colors={}
for label,h in dict(mango='FF8D27',carrot='E94618',sun='FFCE32',ocean='2262C8',sky='69BCFE',paper='FFF5D8',ink='172A51',violet='865ADB',leaf='1BA57C',cream='FFFFFF',lime='DAF942').items():
    m=b.data.materials.new(label)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=tuple((int(h[n:n+2],16)/255)**2.2 for n in (0,2,4))+(1,)
    p.inputs['Roughness'].default_value=.38
    colors[label]=m
def aim(obj):
    obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add(location=(3,-9,3.5))
cam=sc.camera=b.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=4.6
aim(cam)
for loc,power,size in [((-4,-5,7),740,4),((4,-1,4),270,5),((1,4,4),450,3)]:
    b.ops.object.light_add(type='AREA',location=loc)
    o=b.context.object
    o.data.energy=power
    o.data.shape='DISK'
    o.data.size=size
    aim(o)
def finish(col):
    obj=b.context.object
    obj.data.materials.append(colors[col])
    obj.parent=root
    return obj
def box(c,pos,dim,bev=.1,rotate=(0,0,0)):
    b.ops.mesh.primitive_cube_add(size=1,location=pos)
    o=finish(c)
    o.dimensions=dim
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler=rotate
    mod=o.modifiers.new('Soft edges','BEVEL')
    mod.width=bev
    mod.segments=6
    o.modifiers.new('Clay','WEIGHTED_NORMAL')
    return o
def ball(c,pos,scale):
    b.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=28,location=pos)
    o=finish(c)
    o.scale=scale
    b.ops.object.shade_smooth()
    return o
def hoop(c,pos,r,minor,rot=(pi/2,0,0)):
    b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=minor,major_segments=64,minor_segments=16,location=pos,rotation=rot)
    o=finish(c)
    b.ops.object.shade_smooth()
    return o
def badge(x,y,z,col='leaf'):
    ball(col,(x,y,z),(.34,.068,.34))
    box('cream',(x-.09,y-.09,z-.035),(.22,.067,.083),.031,(0,.78,0))
    box('cream',(x+.073,y-.09,z+.03),(.38,.068,.083),.03,(0,-.83,0))
def cylinder(c,pos,r,depth,rot=(0,0,0),edge=.04):
    b.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=depth,location=pos,rotation=rot)
    o=finish(c)
    mod=o.modifiers.new('Rounded rim','BEVEL')
    mod.width=edge
    mod.segments=5
    o.modifiers.new('Clay','WEIGHTED_NORMAL')
    return o
def sparkle(x,y,z,s,col='lime'):
    pieces=[]
    for i in [0,1]:
        p=ball(col,(x,y,z),(.25*s,.28*s,s))
        p.rotation_euler.y=i*pi/2
        pieces.append(p)
    return pieces
def build(name):
    if name=='scope':
        # Pivot the tube as a unit, leaving the tripod planted on the ground.
        for az in [-pi/2-.5,pi/6-.5,5*pi/6-.5]:
            direction=Vector((.63*cos(az),.63*sin(az),-.87)).normalized()
            leg=cylinder('ocean',tuple(Vector((0,0,.06))+direction*.86),.117,1.72)
            leg.rotation_euler=direction.to_track_quat('Z','Y').to_euler()
            shoe=cylinder('ink',tuple(Vector((0,0,.06))+direction*1.65),.14,.29)
            shoe.rotation_euler=leg.rotation_euler
        ball('ink',(0,0,.07),(.36,.36,.38))
        cylinder('mango',(0,-.33,.09),.17,.21,(pi/2,0,0))
        b.ops.object.empty_add(type='PLAIN_AXES',location=(0,0,.48))
        tube=b.context.object
        tube.parent=root
        for col,x,r,w in [('ink',-1.44,.24,.35),('ocean',-1.61,.285,.14),('sun',-.78,.36,1.0),('mango',-.36,.42,.21),('paper',.37,.48,1.42),('mango',.08,.51,.16),('ocean',1.12,.60,.39),('sky',1.345,.59,.15),('ink',1.448,.48,.10)]:
            obj=cylinder(col,(x,0,0),r,w,(0,pi/2,0))
            obj.parent=tube
        for col,xyz,r in [('ocean',(1.49,0,0),(.10,.40,.40)),('cream',(1.58,-.12,.18),(.03,.07,.11)),('sky',(1.58,-.18,-.04),(.025,.04,.04))]:
            lens=ball(col,xyz,r)
            lens.parent=tube
        glints=sparkle(-1.31,0,1.08,.27,'mango')+sparkle(-.82,0,1.49,.18,'sun')
        def look(a):
            tube.rotation_euler.y=-.36-.21*sin(a)
            tube.rotation_euler.z=-.38+.18*cos(a)
            for i,o in enumerate(glints):
                o.delta_scale=(.82+.38*cos(a*2+3*(i//2)),)*3
            root.location.z=0
            root.rotation_euler.z=.04*sin(a)
        return look
    if name=='cup':
        cylinder('ink',(0,0,-1.31),.92,.3,edge=.10)
        cylinder('ocean',(0,0,-1.12),.77,.25,edge=.08)
        box('paper',(0,-.74,-1.14),(.65,.10,.24),.04)
        cylinder('mango',(0,0,-.74),.25,.58)
        cylinder('sun',(0,0,-.94),.48,.17,edge=.07)
        ball('sun',(0,0,.28),(.97,.97,.92))
        cylinder('sun',(0,0,.69),.97,.84,edge=.09)
        hoop('mango',(0,0,1.1),.96,.10,(0,0,0))
        cylinder('mango',(0,0,1.11),.89,.036,edge=.016)
        cylinder('carrot',(0,0,1.132),.74,.016,edge=.006)
        for side in [-1,1]:
            hoop('mango',(side*.995,0,.55),.51,.116)
        ball('ocean',(0,-.966,.43),(.41,.092,.41))
        for i in range(5):
            a=2*pi*i/5
            s=box('paper',(.088*sin(a),-1.061,.43+.088*cos(a)),(.135,.08,.417),.055,(0,a,0))
        twinkles=sparkle(-1.35,0,-.48,.21,'sky')+sparkle(1.39,0,1.45,.19,'sun')
        def award(a):
            root.rotation_euler.z=.22+.24*sin(a)
            root.rotation_euler.y=.10*cos(a)
            for i,o in enumerate(twinkles):
                o.delta_scale=(.77+.48*cos(a*2+i//2*pi),)*3
        return award
    if name=='basketball':
        radius=1.25
        ball('mango',(0,0,0),(radius,)*3)
        for ang in [0,pi/2]:
            hoop('ink',(0,0,0),radius-.019,.046,(ang,0,0))
        for sign in [-1,1]:
            x=sign*.84
            hoop('ink',(x,0,0),(radius**2-x**2)**.5-.018,.045,(0,pi/2,0))
        def bounce(a):
            root.rotation_euler.x=.6+2*a
            root.rotation_euler.y=.4+.35*cos(a)
            root.location.z=-.18+.46*abs(sin(a))
            root.scale.z=1-.09*max(0,1-7*abs(sin(a)))
        return bounce
    if name=='bag':
        hoop('ocean',(0,.08,1.21),.32,.094)
        for s in [-1,1]:
            box('ocean',(.65*s,.55,-.12),(.42,.48,2.35),.19,(0,s*.12,0))
            box('carrot',(s*1.13,0,-.63),(.44,.79,1.06),.19)
        box('mango',(0,0,0),(2.28,1.16,2.69),.48)
        box('sun',(0,-.44,.13),(2.15,.54,2.18),.26)
        box('ocean',(0,-.65,-.63),(1.92,.64,1.05),.23)
        box('sky',(0,-.87,-.69),(1.77,.3,.7),.14)
        box('ink',(0,-1,-.38),(1.5,.05,.048),.02)
        pull=box('mango',(.52,-1.056,-.5),(.12,.086,.28),.04)
        badge(0,-.731,.6)
        return lambda a:setattr(pull.rotation_euler,'y',sin(a)*.46)
    if name=='bell':
        ball('ink',(0,0,-.94),(.35,.35,.4))
        ball('carrot',(0,0,1.18),(.31,.31,.28))
        ball('sun',(0,0,.2),(.97,.97,1.03))
        b.ops.mesh.primitive_cone_add(vertices=80,radius1=1.17,radius2=.952,depth=1.12,location=(0,0,-.28))
        finish('sun')
        b.ops.object.shade_smooth()
        hoop('mango',(0,0,-.82),1.14,.125,(0,0,0))
        hoop('paper',(0,0,-.49),1.09,.045,(0,0,0))
        for s in [-1,1]:box('carrot',(1.32*s,0,.76),(.12,.17,.53),.06,(0,s*.7,0))
        return lambda a:setattr(root.rotation_euler,'y',.26*sin(2*a))
    if name=='print':
        box('ink',(0,.28,.37),(2.45,.62,1.16),.17)
        box('cream',(0,.31,1.05),(1.91,.12,1.28),.04)
        for n in range(3):box('sky',(-.12,.24,1.42-n*.21),(1.28,.035,.071),.015)
        box('ocean',(0,0,-.11),(2.99,1.69,1.54),.29)
        box('sky',(0,-.06,.37),(3.02,1.78,.72),.24)
        box('ink',(0,-.86,-.34),(2.41,.19,.38),.09)
        ball('lime',(1.04,-.959,.35),(.11,.05,.11))
        paper=box('paper',(0,-1.16,-.55),(2,.08,1.32),.03,(-1.1,0,0))
        for n in range(3):
            q=box(['carrot','violet','ocean'][n],(-.12,0,0),(1.4-.18*n,.04,.093),.01)
            q.parent=paper
            q.location=(-.095,-.06,.31-n*.26)
        return lambda a:setattr(paper,'location',(0,-1.19-.39*sin(a),-.53-.2*sin(a)))
    if name=='pin':
        for z,c in [(-1.24,'ocean'),(-1.04,'sky'),(-.85,'paper')]:
            box(c,(0,0,z),(2.67,1.76,.24),.11,(0,0,.24))
        hoop('carrot',(0,0,.64),.563,.26)
        b.ops.mesh.primitive_cone_add(vertices=64,radius1=.045,radius2=.676,depth=1.11,location=(0,0,-.19))
        o=finish('carrot')
        b.ops.object.shade_smooth()
        return lambda a:[setattr(o,'location',(0,0,z+.24*(.5-.5*cos(a)))) for o,z in zip(movers,[.64,-.19])]
    if name=='notes':
        box('violet',(0,0,0),(2.36,.7,2.92),.19)
        box('paper',(0,-.25,0),(2.21,.4,2.78),.13)
        for i in range(5):hoop('ocean',(-1.08,-.22,.96-i*.49),.252,.061,(0,0,0))
        for i,c in enumerate(['mango','ocean','leaf']):
            box(c,(-.62,-.48,.76-i*.48),(.23,.085,.23),.04)
            box('ink',(.27,-.465,.76-i*.48),(1.12,.06,.084),.028)
        badge(.42,-.49,-.81,'carrot')
        return lambda a:setattr(root.rotation_euler,'y',.13*cos(a))

if __name__ == '__main__':
    for name in sys.argv[1:] or ['bag','print','bell','pin','notes']:
        b.ops.object.empty_add(type='PLAIN_AXES')
        root=b.context.object
        anim=build(name)
        if name=='pin':movers=sorted([q for q in root.children if q.location.z>-.5],key=lambda q:-q.location.z)
        sheet=Image.new('RGBA',(296*4,296*4))
        for i in range(16):
            angle=i*pi/8
            root.rotation_euler.z=.29*sin(angle)
            root.location.z=.06*sin(angle*2)
            anim(angle)
            sc.render.filepath=str(Path('..',name+'-frame.png').resolve())
            b.ops.render.render(write_still=True)
            with Image.open(sc.render.filepath) as im: sheet.paste(im,(i%4*296,i//4*296))
        sheet.save(out/(name+'-loop.webp'),quality=88,method=5)
        sheet.crop((0,0,296,296)).save(out/(name+'.webp'),quality=93)
        for obj in list(root.children_recursive)+[root]: b.data.objects.remove(obj,do_unlink=True)
