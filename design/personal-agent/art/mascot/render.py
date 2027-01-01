"""Bake the two Murshid looks from the original, read-only Blender shot.

Run from the checkout with Python 3.11, bpy 4.5.3, NumPy and Pillow.
    dist/clay-tools/renderer/bin/python design/personal-agent/art/mascot/render.py --preview
    dist/clay-tools/renderer/bin/python design/personal-agent/art/mascot/render.py
The neighbouring launch/art directory contains Murshid-look.blend and studio.py.
Override its location with --source. Intermediate frames stay in dist/clay-mascot.
"""
import argparse
import json
from shutil import copyfile
import sys
from math import cos, pi, radians, sin, sqrt
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
CACHE = ROOT / 'dist' / 'clay-mascot'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source', type=Path, default=ROOT.parent / 'launch' / 'art')
parser.add_argument('--variant', choices=['peach', 'lime', 'both'], default='both')
parser.add_argument('--preview', action='store_true', help='Render only the neutral pose')
parser.add_argument('--proof', action='store_true', help='Render eight poses to a contact sheet')
parser.add_argument('--blend', action='store_true', help='Save only the editable marked timelines')
parser.add_argument('--pack', action='store_true', help='Repack the cached frames without rendering')
parser.add_argument('--samples', type=int, default=18)
parser.add_argument('--size', type=int, default=256)
parser.add_argument('--threads', type=int, default=4)
parser.add_argument('--resume', action='store_true')
args = parser.parse_args()
sys.path.insert(0, str(args.source))
from PIL import Image
import bpy
import studio

# The source shot is in metres. Companion.tsx uses 80 drawing units.
U = .04
N = 32

from timing import REST, cues


def cubic(points, t):
    a = 1.0 - t
    b = a**3, 3*a*a*t, 3*a*t*t, t**3
    return tuple(sum(x*w for x, w in zip(axis, b)) for axis in zip(*points))


def curve(segments, count=N):
    for segment in segments:
        for i in range(count):
            x, z = cubic(segment, i / count)
            yield (x-40)*U, (44-z)*U


def shell(head, face, gasket):
    """Loft the original head mesh to the two exact closed Companion paths.

    Moving inward from the rim, a rolled edge surrounds a separate recessed,
    gently convex display. Both materials respond to the shot's studio lamps.
    """
    outside = list(curve((
        ((40,16),(56,16),(69,25),(69,45)),
        ((69,45),(69,62),(58,70),(40,70)),
        ((40,70),(22,70),(11,61),(11,45)),
        ((11,45),(11,24),(24,16),(40,16)),
    )))
    inside = list(curve((
        ((40,28),(55,28),(62,33),(62,45)),
        ((62,45),(62,57),(54,61),(40,61)),
        ((40,61),(26,61),(18,57),(18,45)),
        ((18,45),(18,32),(25,28),(40,28)),
    )))
    graphite = head.data.materials[0]
    vertices, faces, materials = [], [], []
    count = len(inside)

    def ring(points, material):
        off = len(vertices)
        vertices.extend(points)
        if off:
            for i in range(count):
                j = (i+1) % count
                faces.append((off+i-count, off+j-count, off+j, off+i))
                materials.append(material)
        else:
            faces.append(tuple(reversed(range(count))))
            materials.append(material)

    def screen(r, y, material):
        ring(((x*r, y, (z+.02)*r-.02) for x,z in inside), material)

    for i in range(1, 20):
        r = i / 20
        screen(r, -.95+.22*r*r, 1)
    screen(.973, -.741, 1)
    screen(.985, -.732, 1)
    screen(.990, -.732, 2)
    screen(.994, -.756, 2)
    screen(1, -.770, 0)
    screen(1.012, -.775, 0)
    screen(1.023, -.771, 0)
    for i in range(1, 29):
        a = .72 + (.5*pi-.72)*i/28
        r = (sin(a)-sin(.72))/(1-sin(.72))
        y = -1.025*cos(a)
        ring(((x*1.023*(1-r)+x2*r, y, ((z+.02)*1.023-.02)*(1-r)+z2*r)
              for (x,z),(x2,z2) in zip(inside, outside)), 0)
    for i in range(1, 31):
        a = pi/2 * i/31
        ring(((x*cos(a), sin(a)*1.02, (z-.04)*cos(a)+.04) for x,z in outside), 0)
    faces.append(tuple(range(len(vertices)-count, len(vertices))))
    materials.append(0)
    mesh = bpy.data.meshes.new('Companion • shell and recessed glass')
    mesh.from_pydata(vertices, [], faces)
    for mat in (graphite, face, gasket):
        mesh.materials.append(mat)
    for poly, slot in zip(mesh.polygons, materials):
        poly.use_smooth = True
        poly.material_index = slot
    mesh.update()
    head.data = mesh
    head.scale = (1,1,1)


def shader(material, color, roughness, metal=0, coat=0, emission=0, specular=.5):
    inputs = material.node_tree.nodes['Principled BSDF'].inputs
    rgb = studio.rgba(color)
    for name, value in (
        ('Base Color',rgb), ('Roughness',roughness), ('Metallic',metal),
        ('Coat Weight',coat), ('Coat Roughness',.26), ('Emission Color',rgb),
        ('Emission Strength',emission), ('Specular IOR Level',specular),
    ):
        inputs[name].default_value = value
    return material


def replace_curve(obj, points, radius):
    data = obj.data
    data.splines.clear()
    data.bevel_depth = radius
    data.bevel_resolution = 6
    line = data.splines.new('POLY')
    line.use_smooth = True
    line.points.add(len(points)-1)
    for dst, xyz in zip(line.points, points):
        dst.co = (*xyz, 1)


def peach_headphones(ob, root):
    """Keep the original ear assemblies, compass details and paired sliders."""
    band = ob['Band'].data.materials[0]
    seam = ob['Inset'].data.materials[0]
    shader(band, 'FF985B', .38, .025, .09, .22, .36)
    shader(seam, 'B55D3D', .5, .05)
    shader(ob['Padding'].data.materials[0], '332B2C', .59, .05)
    shader(ob['Trim'].data.materials[0], '6B3D34', .36, .12)
    shader(ob['Slider'].data.materials[0], 'E78952', .34, .32)
    vent = studio.mat('Recessed ear slots', '7E3C2B', .46)
    band_line = list(curve((
        ((9,43),(9,22),(20,8),(40,8)),
        ((40,8),(60,8),(71,22),(71,43)),
    ), 64)) + [(31*U,U)]
    replace_curve(ob['Band'], [(x,.08,z) for x,z in band_line], 3*U)
    replace_curve(ob['Lining'], [(x*.97,.09,z-.088) for x,z in band_line], .061)
    for sign,side,ext in ((-1,'L',''),(1,'R','.001')):
        ear = ob['Ear '+side]
        ear.location = (sign*1.03, -.19, -.04)
        ear.scale = (.95, .90, .85)
        holder = ob['Slider'+ext]
        holder.location = (1.193*sign,.08,.47)
        holder.rotation_euler.y = -sign*.18
        shell = ob['Housing'+ext]
        shell.location.x = sign*.21
        shell.scale.x = .245
        # A round-ended ear cup, as in the reference's 12 × 24 pill.
        for v in shell.data.vertices:
            z = v.co.z
            v.co.z = .53*z + .47*z/sqrt(.028+z*z)
        # The slots follow the front contour of the existing housings.
        x = sign*(1.22-1.03)/.95
        slot = []
        for i in range(17):
            t = i/8-1
            slot.append((x, -.537+.013*t*t, t*.2/.85))
        studio.tube(vent,slot,.041,ear,'Ear slot')
        for cap in (slot[0],slot[-1]):
            studio.ball(vent,cap,.041,ear,'Slot end',24)


def stage(variant):
    bpy.ops.wm.open_mainfile(filepath=str(args.source / 'Murshid-look.blend'),
                             use_scripts=False, load_ui=False)
    scene = bpy.context.scene
    ob = bpy.data.objects
    root = ob['Murshid • headphone rig']
    eyes = ob['Eye L'], ob['Eye R']
    for node in (root,*eyes):
        node.animation_data_clear()
    root.location = (0,0,0)
    root.scale = (1,1,1)
    root.rotation_euler = (0,0,0)
    scene.cycles.device = 'CPU'
    scene.cycles.samples = args.samples
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = True
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_animated_seed = False
    scene.cycles.seed = 23
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = args.threads
    scene.render.resolution_x = scene.render.resolution_y = args.size
    scene.render.resolution_percentage = 100
    scene.render.use_motion_blur = False
    scene.render.use_persistent_data = True
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.frame_set(0)
    scene.camera.data.ortho_scale = 3.2
    scene.camera.location = (0,-9,.16 if variant=='peach' else .225)
    studio.aim(scene.camera, (0,0,scene.camera.location.z))
    led = ob['Lime LED'].data.materials[0]
    if variant == 'peach':
        graphite = ob['Head'].data.materials[0]
        shader(graphite, '29292E', .4, .20, .14, .008, .34)
        screen = shader(studio.mat('Recessed glass','101013'), '17161A', .39, .07, .02, .25, .10)
        gasket = studio.mat('Display gasket','0D0C11', .51)
        shell(ob['Head'],screen,gasket)
        peach_headphones(ob, root)
        shader(led, 'FFB830', .28, 0, .03, 3.0, .22)
        for name in ('Lime LED','Lime LED.001'):
            obj = ob[name]
            for v in obj.data.vertices:
                v.co.x *= .232/.144
                v.co.y *= .232/.12
                v.co.z *= .52/.424
            obj.modifiers[0].width = .115
            obj.modifiers[0].segments = 10
            obj.scale.y = .26
        # The original Key, Fill and paired backlights become larger softboxes.
        ob['Key'].location = (-3.75,-3.65,5.6)
        ob['Key'].data.energy = 435
        ob['Key'].data.size = 4.9
        ob['Key'].data.size_y = 2.2
        ob['Key'].data.color = (1,.945,.89)
        studio.aim(ob['Key'],(0,0,.3))
        ob['Fill'].data.energy = 170
        ob['Fill'].data.size = 3.3
        ob['Fill'].data.color = (.85,.91,1)
        ob['Edge'].data.energy = 410
        ob['Edge'].data.color = (.88,.9,1)
        ob['Edge • amber'].data.energy = 245
        ob['Edge • amber'].data.color = (1,.72,.53)
        scene.world.color = (.21,.21,.24)
        studio.area((-1.2,-2.7,-3.9),70,5,3,(0,0,0),(1,.8,.7),'Table bounce')
    else:
        scene.view_settings.look = 'None'
        scene.view_settings.view_transform = 'Khronos PBR Neutral'
        scene.view_settings.exposure = -.18
    return scene, root, eyes, *expressions(root,led,variant)


def expressions(root, led, variant):
    scale = 1 if variant == 'peach' else .82
    rings = []
    for side in ('L','R'):
        arc = studio.empty('Smile '+side,parent=root)
        points = []
        for i in range(21):
            t = i/10-1
            # The quadratic smile in Companion.tsx, raised just above the visor.
            points.append((t*5*U*scale, .016*t*t, (.10-.18*t*t)*scale))
        radius = 2.2*U*scale
        studio.tube(led,points,radius,arc,'Happy LED')
        for cap in (points[0],points[-1]):
            studio.ball(led,cap,radius,arc,'Happy end',24)
        rings.append(arc)
    dots = [studio.ball(led,(0,0,0),1,root,'Checking',36) for _ in range(3)]
    return rings,dots


def set_pose(rig, variant, pose):
    scene, root, eyes, rings, dots = rig
    # Euler axes and pitch direction are those of the original animation rig.
    root.rotation_euler = tuple(radians(v) for v in (pose.pitch,pose.roll,pose.yaw))
    peach = variant == 'peach'

    def depth(x,z):
        if peach:
            return -.955+.22*((x/.88)**2+(z/.66)**2)
        return -.994+.37*(x*x-.299**2)+.38*(z*z-.04**2)

    for sign, eye, arc in zip((-1,1),eyes,rings):
        x = sign*(.304+.016*pose.smile if peach else .299) + pose.gaze_x*U
        z = (0 if peach else .04) - pose.gaze_y*U + sign*pose.curious*.14
        y = depth(x,z)
        eye.location = arc.location = (x,y,z)
        eye.rotation_euler = arc.rotation_euler = (0,0,x*(.56 if peach else .87))
        eye.scale = (1,1,max(.125,pose.open*(1+sign*pose.curious)))
        arc.scale = (.55+.45*pose.smile, .44, .25+.75*pose.smile)
        for child in eye.children:
            child.hide_render = pose.smile > 0 or pose.scanning > 0
        for child in arc.children:
            child.hide_render = pose.smile == 0
    for i, dot in enumerate(dots):
        dot.hide_render = pose.scanning == 0
        x = (i-1)*(.304+.056*pose.scanning)
        wave = .5-.5*cos(2*pi*pose.phase-i*.8)
        z = (0 if peach else .04) + pose.scanning*(wave-.18)*.154
        r = (2.8*U if peach else .082)*(.98-.12*wave)
        if i == 1:
            r *= pose.scanning
        dot.location = (x,depth(x,z),z)
        dot.scale = (r,r*.53,r)


def render(rig, variant, pose, target):
    set_pose(rig,variant,pose)
    target.parent.mkdir(parents=True,exist_ok=True)
    rig[0].render.filepath = str(target)
    bpy.ops.render.render(write_still=True)


def editable_scene(rig, variant, frames, meta):
    """The atlas omits repeated frames. The .blend keeps the actual timing."""
    scene, root, eyes, arcs, dots = rig
    scene.name = 'Murshid • '+ variant.title()
    scene.render.fps = meta['fps']
    scene.render.fps_base = 1
    scene.timeline_markers.clear()
    frame = 1
    for name,clip in meta['clips'].items():
        scene.timeline_markers.new(name.title(),frame=frame)
        order = clip['entry'] + clip['loop'] + meta['release'][clip['loop'][-1]]
        if name == 'saved':
            order = clip['entry'] + clip['loop'] * 18 + meta['release'][clip['loop'][-1]]
        for i in order:
            set_pose(rig,variant,frames[i])
            studio.key(root,frame,'rotation_euler')
            for node in (*eyes,*arcs,*dots):
                studio.key(node,frame,'scale','location','rotation_euler')
            for node in (*dots, *(child for assembly in (*eyes,*arcs) for child in assembly.children)):
                node.hide_viewport = node.hide_render
                studio.key(node,frame,'hide_viewport','hide_render')
            frame += 1
    scene.frame_start = 1
    scene.frame_end = frame-1
    scene.frame_set(1)
    scene.render.filepath = '//frames/'+variant+'-'
    # Leave the source file and its own shots completely intact.
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(CACHE / f'Murshid-{variant.title()}.blend'),
                               copy=True, compress=True, relative_remap=True)


def frame_path(variant, index):
    return CACHE / f'{variant}-{args.size}' / f'{index:03}.png'


def sheet(variant, indices, columns):
    rows = (len(indices)+columns-1)//columns
    image = Image.new('RGBA',(args.size*columns,args.size*rows))
    for pos,index in enumerate(indices):
        with Image.open(frame_path(variant,index)) as tile:
            assert tile.size == (args.size,args.size)
            x,y,x2,y2 = tile.getbbox()
            if min(x,y,args.size-x2,args.size-y2) < 2:
                raise ValueError(f'Clipped pose {variant} {index}: {(x,y,x2,y2)}')
            image.paste(tile,(args.size*(pos%columns),args.size*(pos//columns)))
    return image


def pack(variant, frames, meta, proof):
    posters = [group['poster'] for group in meta['clips'].values()]
    stills = sheet(variant,posters,4)
    stills.save(CACHE/f'{variant}-expressions.png')
    if proof:
        dest = CACHE/'poses'
        dest.mkdir(exist_ok=True)
        for name,index in zip(meta['clips'],posters):
            copyfile(frame_path(variant,index),dest/f'{variant}-{name}.png')
        return
    stills.save(HERE/f'{variant}-stills.webp',quality=94,method=6)
    atlas = sheet(variant,list(range(len(frames))),16)
    atlas.save(HERE/f'{variant}.webp',quality=89,method=6)
    # Square 256px tiles give a 4096 × 3072 atlas on the default settings.
    info = dict(size=args.size,columns=16,**meta)
    (HERE/'cues.json').write_text(json.dumps(info,separators=(',',':'))+'\n')
    print(f'{variant} atlas: {atlas.size}, {(HERE / (variant+".webp")).stat().st_size} bytes',flush=True)


def main():
    CACHE.mkdir(parents=True,exist_ok=True)
    frames,meta = cues()
    for variant in ('peach','lime') if args.variant == 'both' else (args.variant,):
        if args.pack:
            pack(variant,frames,meta,False)
            continue
        rig = stage(variant)
        if args.preview:
            render(rig,variant,REST,CACHE/f'{variant}.png')
            continue
        if not args.blend:
            indices = [clip['poster'] for clip in meta['clips'].values()] if args.proof else range(len(frames))
            for index in indices:
                target = frame_path(variant,index)
                if not (args.resume and target.exists()):
                    render(rig,variant,frames[index],target)
                print(f'{variant} {index+1}/{len(frames)}',flush=True)
            pack(variant,frames,meta,args.proof)
        if not args.proof:
            editable_scene(rig,variant,frames,meta)


if __name__ == '__main__':
    main()
