"""Render the utility glyphs from the checkout with the Blender 4.5 Python module.

dist/clay-tools/renderer/bin/python -B design/personal-agent/art/glyphs/render.py
Use --proof to preview the models without replacing the shipped WebPs.
"""
from math import cos, sin, radians, hypot, pi, tau, ceil
from pathlib import Path
import argparse

import bpy
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFont


HERE = Path(__file__).resolve().parent
STUDIO = HERE.parents[3] / 'dist/clay-glyphs'
DELIVERY = HERE.parents[1] / 'src/clay/glyphs'
PITCH = 28
SIDES = 16
TONES = ('Graphite', 'Ivory')


def arc(x, y, rx, ry=None, start=0, end=360):
    ry = rx if ry is None else ry
    n = max(4, ceil(abs(end - start) / 8))
    angles = [radians(start + (end - start) * i / n) for i in range(n + 1)]
    return [(x + rx * cos(t), y + ry * sin(t)) for t in angles]


def bend(a, b, c, d):
    """A cubic bend, including the two ends."""
    def point(t):
        return tuple((1 - t)**3 * p + 3 * t * (1 - t)**2 * q +
                     3 * t*t * (1 - t) * r + t**3 * s for p, q, r, s in zip(a, b, c, d))
    return [point(i / 12) for i in range(13)]


def turn(points, degrees, pivot=(12, 12)):
    c, s = cos(radians(degrees)), sin(radians(degrees))
    a, b = pivot
    return [(a + (x-a) * c - (y-b) * s, b + (x-a) * s + (y-b) * c) for x, y in points]


def corners(left, top, right, bottom, r):
    return (arc(right-r, top+r, r, start=-90, end=0) +
            arc(right-r, bottom-r, r, start=0, end=90) +
            arc(left+r, bottom-r, r, start=90, end=180) +
            arc(left+r, top+r, r, start=180, end=270))


def unit(p, q):
    dx, dy = q[0] - p[0], q[1] - p[1]
    d = hypot(dx, dy)
    return dx / d, dy / d


class Clay:
    """Build an armature of individually editable rolled strands and pinched beads.

    Coordinates use a 24 mm square sketch pad. Swept circular profiles close with
    hemispheres. The live Blender remesh joins them, then softens the crossings.
    """
    def __init__(self, name):
        self.name = name
        self.vertices = []
        self.faces = []

    def loft(self, sections, loop=False):
        first = len(self.vertices)
        count = len(sections[0])
        for section in sections:
            self.vertices.extend((x - 12, 12 - y, z) for x, y, z in section)
        for i in range(len(sections) if loop else len(sections) - 1):
            a = first + i * count
            b = first + ((i + 1) % len(sections)) * count
            for j in range(count):
                k = (j + 1) % count
                self.faces.append((a+j, b+j, b+k, a+k))
        if not loop:
            tail = len(self.vertices) - count
            self.faces.extend([tuple(range(first, first + count)),
                               tuple(reversed(range(tail, tail + count)))])

    def cord(self, pts, diameter=2.8, *, z=0, loop=False, tilt=0, pressure=0, depth=.82):
        # Split only at sharp bends. Curved sections stay continuous.
        points = []
        for p in pts:
            if not points or hypot(p[0]-points[-1][0], p[1]-points[-1][1]) > .035:
                points.append(p)
        if loop and hypot(points[-1][0]-points[0][0], points[-1][1]-points[0][1]) < .035:
            points.pop()
        if tilt:
            points = turn(points, tilt)
        n = len(points)
        cuts = []
        for i in range(0 if loop else 1, n if loop else n-1):
            u = unit(points[i-1], points[i])
            v = unit(points[i], points[(i+1) % n])
            if u[0]*v[0] + u[1]*v[1] < .79:
                cuts.append(i)
        if cuts:
            if loop:
                start = cuts.pop(0)
                points = points[start:] + points[:start+1]
                cuts = [(i-start) % n for i in cuts]
            start = 0
            for stop in [*cuts, len(points)-1]:
                self.cord(points[start:stop+1], diameter, z=z, pressure=pressure, depth=depth)
                start = stop
            return

        sections = []
        def section(p, direction, radius, offset=0):
            ux, uy = direction
            x, y = p[0] + ux*offset, p[1] + uy*offset
            sections.append([(x - uy*radius*cos(t), y + ux*radius*cos(t), z + depth*radius*sin(t))
                             for t in (tau*j/SIDES for j in range(SIDES))])

        r = diameter/2
        if not loop:
            for a in (-89, -72, -54, -36, -18):
                section(points[0], unit(*points[:2]), r*cos(radians(a)), r*sin(radians(a)))
        for i, p in enumerate(points):
            u = unit(points[i-1] if loop or i else p, points[(i+1) % n] if loop or i<n-1 else p)
            pinch = 1 - pressure*sin(pi*i/(n-1))
            section(p, u, r*pinch)
        if not loop:
            for a in (18, 36, 54, 72, 89):
                section(points[-1], unit(*points[-2:]), r*cos(radians(a)), r*sin(radians(a)))
        self.loft(sections, loop)

    def pillow(self, outline, *, z=0, height=1.65, pinch=.22):
        # Press a rounded tile from a clockwise footprint. The first cut controls
        # corner roundness and the other two ease the transition into each edge.
        for t in (pinch, .255, .255):
            outline = [((1-a)*x + a*u, (1-a)*y + a*v)
                       for (x, y), (u, v) in zip(outline, outline[1:]+outline[:1])
                       for a in (t, 1-t)]
        cx = sum(x for x, _ in outline)/len(outline)
        cy = sum(y for _, y in outline)/len(outline)
        sections = []
        for t in range(-90, 91, 10):
            f = cos(radians(t)) ** .37
            sections.append([(cx+(x-cx)*f, cy+(y-cy)*f, z+height*sin(radians(t)))
                             for x, y in outline])
        self.loft(sections)

    def bead(self, x, y, diameter=3.2, *, z=0, depth=.79):
        r = diameter/2
        sections = []
        for angle in range(-90, 91, 9):
            t = radians(angle)
            sections.append([(x+r*cos(t)*cos(a), y+r*cos(t)*sin(a), z+r*sin(t)*depth)
                             for a in (tau*j/32 for j in range(32))])
        self.loft(sections)

    def ring(self, x, y, r, diameter=2.5, **kw):
        self.cord(arc(x, y, r), diameter, loop=True, **kw)

    def box(self, left, top, right, bottom, radius=3.1, diameter=2.45, **kw):
        self.cord(corners(left, top, right, bottom, radius), diameter, loop=True, **kw)

    def install(self, scene, at, material):
        mesh = bpy.data.meshes.new(self.name + ' • rolled clay')
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        mesh.materials.append(material)
        ob = bpy.data.objects.new(self.name, mesh)
        scene.collection.objects.link(ob)
        ob.location = at
        remesh = ob.modifiers.new('Press the strands together', 'REMESH')
        remesh.mode = 'VOXEL'
        remesh.voxel_size = .19
        remesh.use_smooth_shade = True
        smooth = ob.modifiers.new('Roll the seams', 'SMOOTH')
        smooth.factor = .84
        smooth.iterations = 5
        ob.scale.z = .96
        return ob


def clay(name, rgb):
    mat = bpy.data.materials.new(name + ' • soft modeller’s clay')
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get('Principled BSDF')
    mat.diffuse_color = (*[((c/255 + .055)/1.055)**2.4 for c in rgb], 1)
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = .43
    shader.inputs['Specular IOR Level'].default_value = .46
    coords = tree.nodes.new('ShaderNodeTexCoord')
    coords.location = (-1030, 180)
    previous = None
    for i, (scale, strength, distance) in enumerate(((.82, .23, .077), (8.2, .19, .033))):
        noise = tree.nodes.new('ShaderNodeTexNoise')
        noise.location = (-800, 220 - i*460)
        noise.inputs['Scale'].default_value = scale
        noise.inputs['Detail'].default_value = 2
        bump = tree.nodes.new('ShaderNodeBump')
        bump.location = (-550 + 210*i, 190 - 240*i)
        bump.inputs['Strength'].default_value = strength
        bump.inputs['Distance'].default_value = distance
        tree.links.new(coords.outputs['Object'], noise.inputs['Vector'])
        tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
        if previous:
            tree.links.new(previous.outputs['Normal'], bump.inputs['Normal'])
        previous = bump
    tree.links.new(previous.outputs['Normal'], shader.inputs['Normal'])
    return mat


def set_up(glyphs, columns, density, proof):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = 'Murshid • Little controls'
    scene.world = bpy.data.worlds.new('Warm paper')
    scene.world.color = (.26, .25, .25)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 8 if proof else 32
    scene.cycles.seed = 701
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.use_denoising = True
    scene.cycles.adaptive_threshold = .022
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 3
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.exposure = -.29
    rows = ceil(len(glyphs)/columns)
    scene.render.resolution_x = columns * PITCH * density
    scene.render.resolution_y = rows * PITCH * density
    scene.render.resolution_percentage = 100
    bpy.ops.object.camera_add(location=(0, 0, 320))
    scene.camera = camera = bpy.context.object
    camera.name = 'Control tray • overhead'
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = max(columns, rows) * PITCH
    camera.data.clip_end = 600
    for label, at, energy, angle, tint in [
        ('Window light', (-3, 5, 5), 3.25, 30, (1, .96, .89)),
        ('Warm edge', (3, 4, .8), 1.35, 33, (1, .85, .72)),
        ('Sky bounce', (5, -2.8, 3), .64, 50, (.82, .87, 1)),
    ]:
        bpy.ops.object.light_add(type='SUN', location=Vector(at)*24)
        light = bpy.context.object
        light.name = label
        light.rotation_euler = (-Vector(at)).to_track_quat('-Z', 'Y').to_euler()
        light.data.energy = energy
        light.data.angle = radians(angle)
        light.data.color = tint
    graphite = clay('Graphite', (59, 55, 65))
    ivory = clay('Ivory', (240, 230, 213))
    ivory.use_fake_user = True
    for i, glyph in enumerate(glyphs):
        xy = (i % columns - (columns-1)/2, (rows-1)/2 - i//columns)
        glyph.install(scene, (PITCH*xy[0], PITCH*xy[1], 0), graphite)
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_perspective = 'CAMERA'
            area.spaces.active.overlay.show_overlays = False
            area.spaces.active.shading.color_type = 'MATERIAL'
    return scene, (graphite, ivory)


def print_sheet(sprites, columns, target):
    w, h = 168, 156
    rows = ceil(len(sprites)/columns)
    pad = 22
    sheet = Image.new('RGB', (w*columns + 2*pad, h*rows + 2*pad), '#eee9e2')
    pen = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 13)
    except OSError:
        font = ImageFont.load_default()
    for i, (name, pair) in enumerate(sprites.items()):
        x, y = pad + i % columns * w, pad + i//columns * h
        for j, bg in enumerate(('#faf8f4', '#29282a')):
            l = x + j * w//2
            pen.rectangle((l, y, l+w//2-1, y+h-30), fill=bg)
            for size, dx, dy in [(68, 42, 43), (24, 18, 100), (18, 46, 100), (14, 68, 100)]:
                img = pair[j].resize((size, size), Image.Resampling.LANCZOS)
                sheet.paste(img, (l+dx-size//2, y+dy-size//2), img)
        pen.text((x+w//2, y+h-16), name, font=font, fill='#373239', anchor='mm')
    sheet.save(target)


def render(glyphs, proof):
    STUDIO.mkdir(exist_ok=True, parents=True)
    DELIVERY.mkdir(exist_ok=True, parents=True)
    columns = min(9, ceil(len(glyphs)**.5))
    density = 4 if proof else 6
    scene, materials = set_up(glyphs, columns, density, proof)
    if not proof:
        scene.render.filepath = '//Graphite.png'
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(STUDIO / 'Murshid • Clay controls.blend'), compress=True)
    plates = []
    for name, mat in zip(TONES, materials):
        scene.view_layers[0].material_override = mat
        path = STUDIO / (('draft-' if proof else '') + name + '.png')
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        plates.append(Image.open(path).convert('RGBA'))
    sprites = {}
    for i, glyph in enumerate(glyphs):
        x, y = ((k * PITCH + (PITCH - 24)//2) * density for k in (i % columns, i//columns))
        crop = (x, y, x+24*density, y+24*density)
        pair = [plate.crop(crop).resize((96, 96), Image.Resampling.LANCZOS) for plate in plates]
        sprites[glyph.name] = pair
        if not proof:
            strip = Image.new('RGBA', (96, 192))
            for j, image in enumerate(pair):
                strip.paste(image, (0, 96*j))
            strip.save(DELIVERY / (glyph.name + '.webp'), quality=91, method=6)
    print_sheet(sprites, columns, STUDIO / ('draft.png' if proof else 'proof.png'))


if __name__ == '__main__':
    from models import make_tray
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--proof', action='store_true')
    args = parser.parse_args()
    render(make_tray(Clay, arc, bend, turn), args.proof)
