"""Moulds for Murshid's time-by-day graph.

Run with the same Blender 4.5 bpy environment as art/icons/render.py.
The web client computes the heights from minutes and labels every bar.
The rendered surfaces and the editable Blender scene contain no student data.
"""
from pathlib import Path
from math import radians
import bpy
from mathutils import Vector

BASE = Path(__file__).resolve().parents[2]
WORK = BASE.parents[1] / "dist" / "clay-chart-molds"
OUT = BASE / "src" / "clay" / "overview"
WORK.mkdir(exist_ok=True,parents=True)
OUT.mkdir(exist_ok=True,parents=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='Murshid • calendar pigments'
scene.render.engine='CYCLES'
scene.cycles.samples=20
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.threads_mode='FIXED'
scene.render.threads=4
scene.render.resolution_percentage=100
scene.render.resolution_x=180
scene.render.resolution_y=180
scene.render.film_transparent=True
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.color_mode='RGBA'
scene.render.image_settings.quality=95
scene.view_settings.view_transform='Standard'
scene.world=bpy.data.worlds.new('Warm white wrap')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value=(1,.968,.938,1)
bg.inputs['Strength'].default_value=.58

def area(name,power,pos,size,color):
    light=bpy.data.lights.new(name,type='AREA')
    light.energy=power
    light.size=size
    light.color=color
    ob=bpy.data.objects.new(name,light)
    scene.collection.objects.link(ob)
    ob.location=pos
    ob.rotation_euler=(Vector((0,0,0))-ob.location).to_track_quat('-Z','Y').to_euler()
area('Left softbox',295,(-3,3,4.5),3.4,(1,.93,.84))
area('Bounce',120,(4,-2,4),5,(.84,.9,1))
area('Rake along the rim',190,(-1,4,.8),2.1,(1,.99,.92))
cam=bpy.data.cameras.new('Frontal relief')
scene.camera=bpy.data.objects.new('Straight down',cam)
scene.collection.objects.link(scene.camera)
scene.camera.location=(0,0,7)
cam.type='ORTHO'
cam.ortho_scale=2.035

def linear(hexcode):
    return tuple(((int(hexcode[k:k+2],16)/255+.055)/1.055)**2.4 for k in (0,2,4))
def tint(pigment,factor):
    return tuple(min(1,k*factor) for k in linear(pigment))+(1,)

def model(name,color,n):
    bpy.ops.mesh.primitive_cube_add()
    ob=bpy.context.active_object
    ob.name=name.title()+' • pressed clay'
    ob.scale=(1,1,.335)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    # A pillowed, hand-pressed die with a small radius in the centre.
    lip=ob.modifiers.new('Finger-rounded rim','BEVEL')
    lip.width=.312
    lip.segments=12
    lip.profile=.58
    mesh=ob.modifiers.new('Cloth resolution','SUBSURF')
    mesh.levels=2
    mesh.render_levels=2
    displace=ob.modifiers.new('Worked surface','DISPLACE')
    clouds=bpy.data.textures.new(name+' variance',type='CLOUDS')
    clouds.noise_scale=.33
    displace.texture=clouds
    displace.strength=.027
    for f in ob.data.polygons:f.use_smooth=True
    pigment=bpy.data.materials.new(name.title())
    pigment.diffuse_color=tint(color,1)
    pigment.use_nodes=True
    ob.data.materials.append(pigment)
    tree=pigment.node_tree
    node=tree.nodes.get('Principled BSDF')
    node.inputs['Roughness'].default_value=.76
    node.inputs['Specular IOR Level'].default_value=.24
    noise=tree.nodes.new('ShaderNodeTexNoise')
    noise.location=(-690,110)
    noise.inputs['Scale'].default_value=80+n*2.8
    noise.inputs['Detail'].default_value=3
    noise.inputs['Roughness'].default_value=.70
    mixed=tree.nodes.new('ShaderNodeValToRGB')
    mixed.location=(-380,285)
    for point,factor,pos in zip(mixed.color_ramp.elements,(.49,1.5),(.28,.74)):
        point.color=tint(color,factor)
        point.position=pos
    tree.links.new(noise.outputs['Fac'],mixed.inputs['Fac'])
    tree.links.new(mixed.outputs['Color'],node.inputs['Base Color'])
    bump=tree.nodes.new('ShaderNodeBump')
    bump.location=(-325,-130)
    bump.inputs['Strength'].default_value=.40
    bump.inputs['Distance'].default_value=.034
    tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'],node.inputs['Normal'])
    return ob
molds=[]
for i,(name,tone) in enumerate([('mint','64baa8'),('iris','ae9de3'),('apricot','f49461'),('ochre','efbd59'),('rose','d97780')]):
    shape=model(name,tone,i)
    scene.render.filepath=str(OUT/(name+'.webp'))
    bpy.ops.render.render(write_still=True)
    shape.hide_render=True
    molds.append(shape)
for i,ob in enumerate(molds):
    ob.hide_render=False
    ob.location.x=(i-2)*2.28
cam.ortho_scale=11.6
scene.render.resolution_x=1100
scene.render.resolution_y=240
scene.render.filepath='//Pigments.webp'
bpy.ops.wm.save_as_mainfile(filepath=str(WORK/'Murshid chart pigments.blend'))
scene.render.filepath=str(WORK/'Pigments.webp')
bpy.ops.render.render(write_still=True)
