"""Original transparent Blender stills for the three Murshid workspaces.
From the repo root use Python 3.11 with bpy 4.5 and Pillow.
    python scripts/art/desks.py campus desk field
"""
from math import pi, sin, cos
from pathlib import Path
from tempfile import TemporaryDirectory
import sys

from PIL import Image
import objects as geo
from objects import b, sc, cam, colors, box, ball, cylinder, hoop, sparkle, aim, out, finish

def paint(name, value, roughness=.54):
    mat = colors['paper'].copy()
    node = mat.node_tree.nodes['Principled BSDF']
    node.inputs['Base Color'].default_value = tuple((int(value[i:i+2],16)/255)**2.2 for i in (0,2,4)) + (1,)
    node.inputs['Roughness'].default_value = roughness
    colors[name] = mat

for key, value in dict(grass='74B935', pine='157857', jade='00A078', lemon='FFBB19', amber='FBB264',
                       brick='E74224', pink='FC7876', navy='0B3550', coffee='91462A', azure='3485FA',
                       lavender='AC8BFE', stone='E0B181', milk='FFF9E9', gold='F3A027', mint='AAEFA3').items():
    paint(key, value)
cam.location=(2.65,-19,4.45)
aim(cam)
sc.render.resolution_x, sc.render.resolution_y = 1152,464
sc.cycles.samples = 28
sc.cycles.max_bounces=6
sc.view_settings.look='AgX - High Contrast'
sc.world.color=(.45,.51,.6)
for light in [o for o in sc.objects if o.type=='LIGHT']:
    light.data.energy *= 1.2

def group(pos=(0,0,0), rot=(0,0,0)):
    b.ops.object.empty_add(type='PLAIN_AXES', location=pos, rotation=rot)
    geo.root=b.context.object
    return geo.root

def clock(x,y,z,r):
    rot=(pi/2,0,0)
    cylinder('navy',(x,y,z),r*1.13,.22,rot)
    cylinder('milk',(x,y-.13,z),r,.12,rot)
    hoop('gold',(x,y-.17,z),r,.034,rot)
    for i in range(12):
        t=i*pi/6
        ball('coffee',(x+sin(t)*r*.81,y-.195,z+cos(t)*r*.81),(.025,.017,.025))
    for t,length in [(-1.09,.52),(.35,.69)]:
        half=length*r/2
        box('navy',(x+sin(t)*half,y-.22,z+cos(t)*half),(.057,.06,2*half),.028,(0,t,0))
    ball('brick',(x,y-.245,z),(.065,.043,.065))

def tree(x,y,z,s,c,round_top=False):
    cylinder('coffee',(x,y,z+.53*s),s*.082,s*1.2)
    ball(c,(x,y,z+1.32*s),(s*(.52 if round_top else .39),.43*s,(.65 if round_top else 1.04)*s))
    if round_top:
        for a in [-1,1]: ball(c,(x+a*.32*s,y-.03,z+1.17*s),(.32*s,.35*s,.39*s))

# Store rig references for the short, input-triggered animation sheets.
rig = {}
def campus():
    cam.data.ortho_scale=11.85
    group((.12,.12,-1.37),(0,0,-.095))
    box('pine',(0,.1,-.20),(6.47,2.32,.35),.17)
    for sign in [-1,1]:
        x=sign*1.82
        box('lemon',(x,0,.93),(2.11,1.53,1.94),.115)
        for y,z,h,c in [(0,1.91,.19,'brick'),(0,1.785,.1,'milk'),(0,.85,.10,'paper')]:
            box(c,(x,y,z),(2.27,1.68,h),.046)
        for j in [-.62,0,.62]:
            for z in [.44,1.31]:
                box('milk',(x+j,-.786,z),(.46,.12,.625),.055)
                box('navy',(x+j,-.848,z+.007),(.36,.046,.49),.022)
                box('sky',(x+j,-.87,z+.12),(.326,.026,.21),.01)
                box('cream',(x+j,-.87,z-.287),(.53,.115,.075),.03)
    box('paper',(0,-.13,1.22),(1.91,1.86,2.56),.14)
    box('brick',(0,-.13,2.52),(2.13,2.03,.195),.08)
    for x in [-.825,.825]:
        box('amber',(x,-1.06,1.16),(.16,.16,2.4),.06)
    for c,r,depth in [('amber',.612,-1.066),('jade',.505,-1.121)]:
        cylinder(c,(0,depth,.78),r,.12,(pi/2,0,0))
        box(c,(0,depth,.39),(r*2,.12,.84),.045)
    box('pine',(0,-1.19,.615),(.033,.056,1.24),.025)
    for x in [-.11,.11]: ball('sun',(x,-1.215,.59),(.048,.047,.048))
    for n in range(3): box('stone' if n==1 else 'milk',(0,-1.23-.149*n,.074-.081*n),(1.47+.22*n,.29,.12),.044)
    clock(0,-1.072,1.903,.402)
    cylinder('navy',(0,0,3.038),.041,1.03)
    ball('sun',(0,0,3.59),(.085,.085,.085))
    for i in range(21):
        panel=box('jade',(.052+i*.044,.108*sin(i*.31),3.26+.045*sin(i*.34)),(.085,.1,.435-i*.003),.036)
        rig.setdefault('flag',[]).append(panel)
    for x,y,s,c in [(-3.24,.81,1.16,'pine'),(-3.77,-.18,.77,'grass'),(3.27,.48,1.35,'jade'),(3.92,.33,.79,'pine'),(4.54,.12,.48,'grass'),(-4.46,-.15,.5,'jade')]:
        tree(x,y,0,s,c,s<1)
    for a in (-1,1):
        for i in range(9):
            ball(['grass','pine','jade','grass'][i%4],(a*(1.47+i*.39),-1.09+.19*sin(i*1.56),.03),(.45,.4,.20+.26*(i%3)/3))
        for i in range(3): ball('sun' if a<0 else 'pink',(a*(2+i*.24),-1.381,.32+.06*(i%2)),(.09,.09,.094))
    group((-3.9,.95,1.05))
    sparkle(-.53,0,.22,.21,'sun')
    sparkle(-.23,0,.53,.116,'paper')
    group((4.6,0,1.08))
    sparkle(0,0,0,.23,'milk')
    sparkle(-.31,0,.32,.13,'sun')

def book(pos, color, yaw, width=3.28):
    group(pos,(0,0,yaw))
    box('paper',(0,0,.05),(width-.12,1.68,.33),.088)
    box(color,(0,.777,.05),(width, .315,.52),.148)
    for z in [-.151,.25]: box(color,(0,0,z),(width,1.86,.115),.074)
    for z in [-.017,.085]: box('stone',(.07,-.841,z),(width-.51,.018,.014),.008)
    box('brick' if color!='brick' else 'sun',(-.84,-.94,.062),(.277,.59,.043),.02,(.29,0,0))

def pencil(pos, color, lean, height):
    group(pos,(0,lean,0))
    cylinder(color,(0,0,height/2),.118,height)
    for col,lo,hi,z,h in [('stone',.117,.039,.075,.18),('navy',.045,.009,.226,.13)]:
        b.ops.mesh.primitive_cone_add(vertices=48,radius1=lo,radius2=hi,depth=h,location=(0,0,height+z))
        finish(col)
        b.ops.object.shade_smooth()

def desk():
    cam.data.ortho_scale=10.95
    for i,(color,a) in enumerate([('jade',.13),('brick',-.22),('lemon',-.055)]):
        book((-.01,.13,-1.285+i*.504),color,a,3.61-i*.18)
    rig['alarm']=group((-.35,.1,1.053),(0,.07,-.162))
    clock(0,0,0,.759)
    for a in [-1,1]:
        ball('brick',(a*.627,0,.69),(.43,.246,.23)).rotation_euler.y=a*.715
        cylinder('navy',(a*.476,0,-.717),.099,.422,(0,-a*.45,0))
    ball('brick',(0,0,.918),(.115,.094,.11))
    group((2.68,.27,-1.495),(0,0,.18))
    cylinder('azure',(0,0,.731),.645,1.461,edge=.129)
    cylinder('navy',(0,0,1.462),.56,.066)
    hoop('sky',(0,0,1.468),.60,.08,(0,0,0))
    sparkle(0,-.65,.75,.304,'sun')
    for s,angle,h,c in [(-.32,-.47,1.5,'brick'),(-.19,-.21,1.875,'lemon'),(.1,.058,1.255,'jade'),(.29,.359,1.69,'violet'),(.36,.639,1.15,'lemon')]:
        pencil((2.68+s,.255+sin(h*12)*.167,-.084),c,angle,h)
    group((-2.91,-.1,-.38),(0,-.106,-.26))
    geo.build('notes')
    geo.root.scale=(.726,)*3
    group((0,0,0))
    sparkle(-3.5,0,1.11,.252,'gold')
    sparkle(-3.018,0,1.381,.16,'milk')
    sparkle(1.215,-.148,.982,.208,'jade')

def field():
    cam.data.ortho_scale=11.12
    group((2.22,.17,-.064),(0,.07,.499))
    geo.build('bag')
    geo.root.scale=(.915,)*3
    rig['ball']=group((3.33,-1.1,-.84),(0,.258,0))
    geo.build('basketball')
    geo.root.scale=(.421,)*3
    for i,(col,yaw) in enumerate([('brick',.24),('lemon',-.041)]):
        book((-1.77,.133,-1.478+i*.51),col,yaw)
    group((0,0,0))
    sparkle(-3.15,0,.864,.307,'sun')
    sparkle(-3.638,0,.384,.18,'milk')
    sparkle(.361,.45,1.207,.204,'milk')

def pose(name,t):
    a=t*2*pi
    if name=='campus':
        for i,strip in enumerate(rig['flag']):
            # Pin the leading edge to the pole and pass the wave along the fabric.
            u=i/20
            strip.location.y=(1-u)*.108*sin(i*.31)+u*.265*sin(i*.31-a*2)
            strip.location.z=3.26+.045*sin(i*.34)+u*.145*sin(a*2-i*.3)*sin(a*.5)
    if name=='desk':
        alarm=rig['alarm']
        alarm.rotation_euler.y=.07+.22*sin(a*4)*sin(a*.5)
        alarm.location.z=1.053+.097*abs(sin(a*3))
    if name=='field':
        ball=rig['ball']
        # Two parabolic arcs, the second at half the height after contact.
        p=min(t/.6,1) if t<.6 else (t-.6)/.4
        lift=4*p*(1-p)*(1.92 if t<.6 else .89)
        ball.location.z=-.84+lift
        ball.location.x=3.33+.77*sin(a*.5)
        ball.rotation_euler.y=.258+a

def render(name):
    rig.clear()
    original=set(sc.objects)
    {'field':field,'campus':campus,'desk':desk}[name]()
    with TemporaryDirectory() as tmp:
        sc.render.filepath=str(Path(tmp,'landscape.png'))
        if '--motion' in sys.argv:
            w,h=792,319
            sc.render.resolution_x,sc.render.resolution_y=w,h
            sc.cycles.samples=14
            sheet=Image.new('RGBA',(4*w,4*h))
            for i in range(16):
                pose(name,i/16)
                b.ops.render.render(write_still=True)
                with Image.open(sc.render.filepath) as im:
                    sheet.paste(im,((i%4)*w,(i//4)*h))
            sheet.save(out/(name+'-motion.webp'),quality=80,method=5)
        else:
            b.ops.render.render(write_still=True)
            with Image.open(sc.render.filepath) as im: im.save(out/(name+'.webp'),quality=94,method=5)
    for o in set(sc.objects)-original: b.data.objects.remove(o,do_unlink=True)

if __name__=='__main__':
    for name in [a for a in sys.argv[1:] if a!='--motion'] or ['campus','desk','field']:
        render(name)
