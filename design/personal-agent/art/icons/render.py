"""Murshid • classroom miniatures, authored for 25–32px and 74px placements.

From the checkout, use Python with Blender 4.5 (bpy) and Pillow:
    dist/clay-tools/renderer/bin/python design/personal-agent/art/icons/render.py
    dist/clay-tools/renderer/bin/python design/personal-agent/art/icons/render.py --proof physics chat

Full runs write the editable multi-scene Blender file and a two-theme proof to
dist/clay-icons. The React component consumes only the transparent WebPs.
"""
import argparse
from math import atan2, cos, degrees, sin, radians, pi, tau, copysign
from pathlib import Path

import bpy
from mathutils import Matrix
from PIL import Image


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
STUDIO = ROOT / 'dist' / 'clay-icons'
OUTPUT = HERE.parent.parent / 'src/clay/icons'
CLAY = {
    'apricot': 'f49b62', 'melon': 'ffb479', 'brick': 'da5a37', 'rose': 'ef7468',
    'honey': 'ffb832', 'butter': 'ffdf8d', 'cream': 'fff0d3', 'milk': 'fffcf5',
    'graphite': '353245', 'ink': '201f2d', 'slate': '656686', 'ash': 'a09ab1',
    'iris': '8989d9', 'lilac': 'b2b1ed', 'violet': '5355a7',
    'teal': '329489', 'mint': '78d2ba', 'spruce': '246667',
}
MATERIALS = {}
ZERO = (0, 0, 0)
FRONT = (90, 0, 0)


def rgb(hex_value):
    return tuple(((int(hex_value[i:i+2], 16)/255+.055)/1.055)**2.4 for i in (0, 2, 4))


def material(pigment):
    if pigment in MATERIALS:
        return MATERIALS[pigment]
    mat = bpy.data.materials.new('Clay • ' + pigment)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes['Principled BSDF']
    mat.diffuse_color = (*rgb(CLAY[pigment]), 1)
    bsdf.inputs['Base Color'].default_value = mat.diffuse_color
    bsdf.inputs['Roughness'].default_value = .61
    bsdf.inputs['Specular IOR Level'].default_value = .34
    coord = tree.nodes.new('ShaderNodeTexCoord')
    coord.location = (-1000, 10)
    previous = None
    # A shallow uneven surface beneath the fine, dry grain.
    for i, (scale, strength, width) in enumerate(((5.5, .12, .033), (70, .21, .01))):
        grain = tree.nodes.new('ShaderNodeTexNoise')
        grain.location = (-770, 170-i*470)
        grain.inputs['Scale'].default_value = scale
        grain.inputs['Detail'].default_value = 2
        tree.links.new(coord.outputs['Object'], grain.inputs['Vector'])
        relief = tree.nodes.new('ShaderNodeBump')
        relief.location = (-500+i*220, 90-i*200)
        relief.inputs['Strength'].default_value = strength
        relief.inputs['Distance'].default_value = width
        tree.links.new(grain.outputs['Fac'], relief.inputs['Height'])
        if previous:
            tree.links.new(previous.outputs['Normal'], relief.inputs['Normal'])
        previous = relief
    tree.links.new(previous.outputs['Normal'], bsdf.inputs['Normal'])
    MATERIALS[pigment] = mat
    return mat


def place(ob, name, color, at, rotation, parent):
    ob.name = name
    ob.parent = parent
    ob.location = at
    ob.rotation_euler = tuple(map(radians, rotation))
    if color:
        ob.data.materials.append(material(color))
    return ob


def group(name, at=ZERO, rotation=ZERO, parent=None):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_size = .08
    bpy.context.collection.objects.link(ob)
    return place(ob, name, None, at, rotation, parent)


def softened(ob, radius):
    if radius:
        bevel = ob.modifiers.new('Rolled edges', 'BEVEL')
        bevel.width = radius
        bevel.segments = 8
        bevel.harden_normals = True
        ob.modifiers.new('Surface normals', 'WEIGHTED_NORMAL').keep_sharp = True
    return ob


def block(name, color, at, dims, radius, parent, rot=ZERO):
    bpy.ops.mesh.primitive_cube_add(size=1)
    ob = bpy.context.object
    ob.data.transform(Matrix.Diagonal((*dims, 1)))
    return softened(place(ob, name, color, at, rot, parent), radius)


def disc(name, color, at, r, depth, parent, bevel=.02, rot=FRONT, top=None):
    bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=r, radius2=r if top is None else top, depth=depth)
    ob = bpy.context.object
    for p in ob.data.polygons:
        p.use_smooth = len(p.vertices) <= 4
    return softened(place(ob, name, color, at, rot, parent), bevel)


def bead(name, color, at, radius, parent):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=radius)
    ob = bpy.context.object
    for p in ob.data.polygons:
        p.use_smooth = True
    return place(ob, name, color, at, ZERO, parent)


def pillow(name, color, at, dims, parent, edge=.6, depth=.58, rot=ZERO):
    """Loft a gently domed superellipsoid. Front silhouette and profile vary independently."""
    def power(x, e):
        return copysign(abs(x)**e, x) if abs(x) > 1e-9 else 0
    x, y, z = (d/2 for d in dims)
    n, rings = 72, 32
    vertices = [(0, -y, 0)]
    faces = []
    for i in range(1, rings):
        t = (i/rings-.5)*pi
        k = power(cos(t), depth)
        for j in range(n):
            u = tau*j/n
            vertices.append((k*x*power(cos(u), edge), y*power(sin(t), depth),
                             k*z*power(sin(u), edge)))
            a, b = 1+(i-1)*n+j, 1+(i-1)*n+(j+1)%n
            faces.append((0, a, b) if i == 1 else (a-n, a, b, b-n))
            if i == rings-1:
                faces.append((a, 1+n*(rings-1), b))
    vertices.append((0, y, 0))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    for p in mesh.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    return place(ob, name, color, at, rot, parent)


def coil(name, color, points, radius, parent, *, loop=False, smooth=False, caps=False):
    data = bpy.data.curves.new(name, 'CURVE')
    data.dimensions = '3D'
    data.resolution_u = 20
    data.bevel_depth = radius
    data.bevel_resolution = 5
    data.use_fill_caps = True
    spline = data.splines.new('BEZIER' if smooth else 'POLY')
    spline.use_cyclic_u = loop
    line = spline.bezier_points if smooth else spline.points
    line.add(len(points)-1)
    for dest, xyz in zip(line, points):
        if smooth:
            dest.co = xyz
            dest.handle_left_type = dest.handle_right_type = 'AUTO'
        else:
            dest.co = (*xyz, 1)
    ob = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(ob)
    if caps:
        for point in (points[0], points[-1]):
            bead(name + ' • end', color, point, radius, parent)
    return place(ob, name, color, ZERO, ZERO, parent)


def cutout(name, color, path, thickness, radius, parent, at=ZERO):
    """A die-cut slab with rounded edges, shaped with editable Bezier handles."""
    data = bpy.data.curves.new(name, 'CURVE')
    data.dimensions = '2D'
    data.fill_mode = 'BOTH'
    data.resolution_u = 16
    data.extrude = thickness/2
    data.bevel_depth = radius
    data.bevel_resolution = 8
    spline = data.splines.new('BEZIER')
    spline.use_cyclic_u = True
    spline.bezier_points.add(len(path)-1)
    for p, (x, z) in zip(spline.bezier_points, path):
        p.co = (x, z, 0)
        p.handle_left_type = p.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(ob)
    return place(ob, name, color, at, FRONT, parent)


def setup(name, proof):
    scene = bpy.data.scenes.new(name.capitalize())
    bpy.context.window.scene = scene
    scene.world = bpy.data.worlds.new('Paper bounce')
    scene.world.color = (.31, .30, .32)
    scene.render.engine = 'CYCLES'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 3
    scene.cycles.samples = 8 if proof else 36
    scene.cycles.seed = 37
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.use_denoising = True
    scene.cycles.adaptive_threshold = .026
    size = 384 if name in ('physics', 'robotics') else 224
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.resolution_percentage = 64 if proof else 100
    scene.render.film_transparent = True
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.exposure = -.56
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    for label, at, width, power, color in (
        ('North window', (-3.6, -4, 5), 4.5, 670, (1, .91, .82)),
        ('Paper fill', (3, -3.3, 1.8), 4.3, 190, (.8, .87, 1)),
        ('Warm edge', (1.9, 2.8, 3.2), 2.7, 420, (1, .86, .7)),
    ):
        bpy.ops.object.light_add(type='AREA', location=at)
        light = bpy.context.object
        light.name = label
        light.data.shape = 'DISK'
        light.data.size = width
        light.data.energy = power
        light.data.color = color
        light.rotation_euler = (-light.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.object.camera_add(location=(0, -10, 0), rotation=(pi/2, 0, 0))
    camera = scene.camera = bpy.context.object
    camera.data.type = 'ORTHO'
    return scene


def frame(scene):
    graph = bpy.context.evaluated_depsgraph_get()
    camera = scene.camera
    # Include bevels, orbit wires and tassels when centering the miniature.
    positions = []
    for obj in scene.objects:
        if obj.type in ('MESH', 'CURVE'):
            result = obj.evaluated_get(graph)
            mesh = result.to_mesh()
            transform = result.matrix_world
            positions.extend(transform @ v.co for v in mesh.vertices)
            result.to_mesh_clear()
    limits = [(min(q), max(q)) for q in zip(*positions)]
    (left, right), _, (bottom, top) = limits
    camera.location = ((left+right)/2, -10, (bottom+top)/2)
    camera.data.ortho_scale = max(right-left, top-bottom) / .94


def physics():
    book = group('Lab notebook', rotation=(19, -4, -20))
    for layer, z in (('Front board', -.68), ('Back board', -.93)):
        block(layer, 'violet', (0, 0, z), (1.85, 1.24, .11), .052, book)
    block('Vellum', 'cream', (0, 0, -.805), (1.75, 1.16, .19), .075, book)
    block('Spine', 'violet', (-.873, 0, -.805), (.145, 1.23, .34), .07, book)
    block('Ribbon', 'apricot', (.48, -.578, -.77), (.205, .37, .055), .024, book)
    block('Ribbon fold', 'brick', (.48, -.766, -.832), (.205, .066, .174), .029, book,
          (-19, 0, 0))
    disc('Foot', 'graphite', (0, 0, -.57), .46, .12, book, .052, ZERO)
    disc('Foot trim', 'honey', (0, 0, -.49), .315, .084, book, .032, ZERO)
    arm = group('Orbit assembly', at=(0, -.155, .324), rotation=(0, -7, 0))
    coil('Support', 'graphite', [(0, .316, -.85), (0, .22, -.13), (0, 0, 0)],
         .053, arm, smooth=True)
    bead('Nucleus', 'apricot', ZERO, .290, arm)
    for index, (angle, radius, phase, hue, track) in enumerate((
        (0, 1.075, 198, 'honey', 'iris'), (60, 1.028, -30, 'teal', 'violet'),
        (120, 1.00, -8, 'rose', 'iris'),
    )):
        def orbit(t):
            a = radians(angle)
            x, z = radius*cos(t), .394*sin(t)
            return (x*cos(a)-z*sin(a), .59*sin(t), x*sin(a)+z*cos(a))
        coil('Orbit ' + str(index+1), track, [orbit(tau*t/128) for t in range(128)],
             .052, arm, loop=True)
        bead('Electron', hue, orbit(radians(phase)), .162, arm)


def chat():
    def bubble(name, color, parent, flip=False):
        slab = [(-.708, .03), (-.55, .36), (0, .465), (.558, .353), (.698, -.015),
                (.48, -.335), (-.024, -.416), (-.19, -.412), (-.612, -.671),
                (-.493, -.339), (-.608, -.252)]
        if flip:
            slab = [(-x, z) for x, z in slab]
        cutout(name, color, slab, .136, .121, parent)
    reply = group('Reply', (.264, .13, -.084), (11, 9, 11))
    bubble('Second bubble', 'iris', reply, True)
    message = group('Question', (-.20, -.24, .25), (7, -8, -16))
    bubble('First bubble', 'apricot', message)
    for x in (-.36, 0, .36):
        disc('Typing dot', 'cream', (x, -.21, .033), .107, .10, message, .047)


def robotics():
    jig = group('Robotics club', rotation=(12, -4, -13))
    block('Work surface', 'teal', (0, 0, -.844), (2.04, .94, .237), .116, jig)
    block('Non-slip pad', 'graphite', (0, 0, -.97), (1.84, .78, .092), .044, jig)
    disc('Turntable', 'graphite', (-.406, 0, -.655), .431, .143, jig, .051, ZERO)
    disc('Collar', 'mint', (-.406, 0, -.54), .39, .152, jig, .056, ZERO, .321)
    for index, (a, b, width) in enumerate((
        ((-.4, -.365), (-.695, .568), .42),
        ((-.695, .568), (.362, .792), .325),
        ((.362, .792), (.618, .298), .214),
    )):
        x, z = a
        dx, dz = b[0]-x, b[1]-z
        length = (dx*dx+dz*dz)**.5
        beam = group('Servo link', (x+dx/2, 0, z+dz/2), (0, degrees(atan2(dx, dz)), 0), jig)
        block('Housing', 'teal' if index < 2 else 'graphite', ZERO,
              (width, width*.86, length), width*.38, beam)
        if index < 2:
            block('Enamel inlay', 'mint', (0, -width*.403, 0),
                  (width*.57, .069, length*.89), .034, beam)
        r = width*.707
        disc('Hub', 'graphite', (x, 0, z), r, width*1.25, jig, .066)
        disc('Hub • rim', 'apricot', (x, -width*.628, z), r*.715, .09, jig, .04)
        disc('Retainer', 'cream', (x, -width*.75, z), r*.309, .063, jig, .029)
    disc('Gripper wrist', 'teal', (.618, 0, .282), .187, .215, jig, .05, ZERO)
    for side in (-1, 1):
        claw = group('Claw', (.618, 0, .174), parent=jig)
        block('Finger', 'apricot', (.151*side, 0, -.074), (.125, .205, .337), .062,
              claw, (0, -57*side, 0))
        block('Finger pad', 'apricot', (.271*side, 0, -.229), (.129, .207, .257), .064,
              claw, (0, 9*side, 0))
    block('Sample cube', 'honey', (.617, 0, -.255), (.417, .425, .419), .078, jig)
    disc('Stud', 'butter', (.617, -.212, -.255), .09, .052, jig, .024)


def today():
    day = group('Midmorning', rotation=(4, -4, -10))
    sun = group('Sun', (-.208, .101, .196), (0, 8, 0), day)
    pillow('Sun disc', 'honey', ZERO, (1.235, .59, 1.235), sun, 1, .88)
    for ray in (0, 1, 2, 5, 6, 7):
        pivot = group('Sun ray', rotation=(0, 45*ray, 0), parent=sun)
        pillow('Ray tip', 'apricot', (0, 0, .907), (.174, .177, .34), pivot)
    cloud = group('Cumulus', (.253, -.237, -.36), (0, 8, 0), day)
    cutout('Cloud', 'milk', [(-.681, -.077), (-.601, .089), (-.472, .13),
                             (-.365, .095), (-.316, .225), (.014, .428),
                             (.35, .222), (.402, .077), (.568, .068),
                             (.724, -.122), (.579, -.318), (0, -.333), (-.514, -.314)],
           .083, .126, cloud)


def calendar():
    frame = group('Two weeks', rotation=(11, -6, -13))
    block('Card cover', 'brick', (0, .114, -.077), (1.852, .267, 1.668), .128, frame)
    block('Pages', 'cream', (0, -.058, -.137), (1.801, .309, 1.478), .148, frame)
    block('Heading', 'apricot', (0, -.016, .581), (1.869, .434, .438), .158, frame)
    for x in (-.516, 0, .516):
        coil('Binder', 'graphite', [(x, -.027+.255*cos(t*tau/64), .707+.32*sin(t*tau/64))
                                     for t in range(64)], .079, frame, loop=True)
    for row in range(2):
        for col in range(3):
            x, z = .485*(col-1), .023-.467*row
            selected = row == 0 and col == 1
            block('Day', 'teal' if selected else 'iris', (x, -.212, z),
                  (.392, .128, .376), .063, frame)
            if selected:
                coil('Check', 'milk', [(x-.11, -.287, z), (x-.035, -.287, z-.075),
                                       (x+.102, -.287, z+.083)], .038, frame, caps=True)


def insights():
    stand = group('Week at a glance', rotation=(15, -4, -18))
    block('Ruler', 'graphite', (0, 0, -.787), (2.052, .642, .19), .094, stand)
    for x, height, color in ((-.625, .687, 'honey'), (0, 1.256, 'apricot'), (.625, 1.765, 'iris')):
        block('Study hours', color, (x, 0, height/2-.723), (.498, .49, height), .177, stand)


def create():
    pencil = group('Sketch pencil', rotation=(2, 43, -12))
    disc('Barrel', 'honey', (0, 0, .026), .259, 1.45, pencil, .039, ZERO)
    disc('Wood', 'cream', (0, 0, -.887), .078, .438, pencil, .019, ZERO, .261)
    disc('Graphite', 'ink', (0, 0, -1.19), .025, .213, pencil, .022, ZERO, .103)
    disc('Rubber', 'rose', (0, 0, 1.014), .254, .404, pencil, .117, ZERO)
    disc('Ferrule', 'slate', (0, 0, .799), .269, .219, pencil, .028, ZERO)
    for z in (.743, .849):
        disc('Rib', 'ash', (0, 0, z), .273, .039, pencil, .016, ZERO)
    mark = group('Plus sign', (-.611, .064, .571), (8, -6, 8))
    for angle in (0, 90):
        pillow('Stroke', 'iris', ZERO, (.199, .188, .801), mark, .483, .66, (0, angle, 0))


def files():
    folder = group('Class folder', rotation=(13, -6, -20))
    block('Back', 'apricot', (0, .24, 0), (2.06, .24, 1.468), .119, folder)
    block('Tab', 'apricot', (-.537, .238, .714), (.978, .24, .408), .118, folder)
    for i, (color, rot) in enumerate((('iris', 4), ('cream', -3))):
        block('Paper', color, (0, .099-i*.133, .099-i*.117),
              (1.833, .135, 1.312), .064, folder, (-4, rot, 0))
    flap = group('Flap', (0, -.204, -.168), (10, 0, 0), folder)
    block('Pocket', 'honey', ZERO, (2.116, .284, 1.249), .141, flap)
    block('Label', 'cream', (-.451, -.143, .207), (.722, .06, .205), .029, flap)


def team():
    team = group('Group project', rotation=(8, -4, -10))
    for x, y, s, tint in ((-.864, .216, .797, 'teal'), (.747, .254, .84, 'iris'),
                          (-.035, -.295, 1, 'apricot')):
        pawn = group('Classmate', (x, y, -.67), parent=team)
        pawn.scale = (s, s, s)
        disc('Body', tint, (0, 0, .345), .524, .691, pawn, .175, ZERO, .322)
        bead('Head', tint, (0, 0, 1.054), .394, pawn)


def college():
    hat = group('Graduation', rotation=(24, -9, -10))
    disc('Cap', 'violet', (0, 0, -.246), .68, .614, hat, .115, ZERO, .634)
    disc('Band', 'graphite', (0, 0, -.471), .69, .167, hat, .058, ZERO)
    block('Mortarboard', 'slate', (0, 0, .132), (1.763, 1.763, .232), .106,
          hat, (0, 0, 44))
    coil('Cord', 'honey', [(0, 0, .26), (.601, -.134, .261), (.983, -.157, .222),
                           (1.015, -.171, -.084), (1.009, -.162, -.326)], .047,
         hat, smooth=True)
    disc('Button', 'honey', (0, 0, .271), .143, .097, hat, .046, ZERO)
    disc('Tassel', 'honey', (1.009, -.162, -.538), .158, .454, hat, .035, ZERO, .088)
    bead('Knot', 'apricot', (1.009, -.162, -.259), .125, hat)


def privacy():
    lock = group('Diary lock', rotation=(11, 6, -18))
    points = [(-.498, 0, .024)]
    points += [(-.498*cos(t*pi/40), 0, .475+.512*sin(t*pi/40)) for t in range(41)]
    points += [(.498, 0, .024)]
    coil('Shackle', 'slate', points, .151, lock)
    pillow('Case', 'teal', (0, 0, -.36), (1.812, .721, 1.342), lock, .438, .473)
    disc('Escutcheon', 'cream', (0, -.36, -.352), .387, .112, lock, .051)
    disc('Keyhole', 'graphite', (0, -.422, -.268), .147, .041, lock, .017)
    disc('Slot', 'graphite', (0, -.432, -.432), .112, .24, lock, .013, ZERO, .079).scale.y = .26


def connectors():
    chain = group('Linked accounts', rotation=(0, 46, -3))
    for sign, hue in ((1, 'apricot'), (-1, 'iris')):
        link = group('Link', (0, 0, .488*sign), (0, 0, 34*sign), chain)
        path = []
        for side in (1, -1):
            for i in range(37):
                a = side*pi*i/36
                path.append((.42*cos(a)*side, 0, side*(.253+.42*sin(abs(a)))))
        coil('Loop', hue, path, .15, link, loop=True)


def help():
    button = group('Help button', rotation=(12, -6, -20))
    disc('Back', 'violet', (0, .088, 0), .981, .328, button, .141)
    disc('Badge', 'iris', (0, -.079, 0), 1, .382, button, .181)
    coil('Question', 'cream', [(-.342, -.302, .312), (-.18, -.302, .553),
                               (.309, -.302, .455), (.31, -.302, .181),
                               (.06, -.302, -.014), (0, -.302, -.176)],
         .126, button, smooth=True, caps=True)
    disc('Dot', 'cream', (0, -.312, -.544), .139, .129, button, .061)


def school():
    pack = group('Sam’s schoolbag', rotation=(10, 6, 16))
    coil('Carry handle', 'spruce', [(-.322, 0, .583), (-.284, .032, .944), (0, 0, 1.073),
                                    (.291, 0, .927), (.322, 0, .583)], .093, pack, smooth=True)
    for side in (-1, 1):
        coil('Shoulder strap', 'brick', [(side*.438, .246, .601), (side*.588, .643, .291),
                                         (side*.574, .685, -.42), (side*.54, .22, -.742)],
             .107, pack, smooth=True)
        block('Side pocket', 'brick', (side*.744, .08, -.445), (.374, .585, .835), .164, pack)
    pillow('Canvas', 'apricot', ZERO, (1.636, .989, 1.849), pack, .578, .609)
    pillow('Pouch', 'teal', (0, -.497, -.456), (1.322, .413, .814), pack, .417, .62)
    block('Zipper', 'spruce', (0, -.697, -.317), (1.039, .075, .073), .033, pack)
    block('Zip pull', 'honey', (.289, -.738, -.421), (.136, .087, .269), .041, pack, (0, -13, 0))
    block('Name patch', 'cream', (0, -.489, .411), (.637, .108, .256), .053, pack)


def tasks():
    pad = group('Homework pad', rotation=(8, 8, 12))
    block('Book board', 'iris', (0, .099, 0), (1.656, .301, 2.03), .148, pad)
    block('Page block', 'milk', (-.047, -.074, -.013), (1.522, .251, 1.871), .124, pad)
    block('Page flag', 'apricot', (.691, -.075, -.576), (.4, .087, .275), .039, pad)
    for z in (-.612, -.204, .204, .612):
        coil('Wire binding', 'violet',
             [(-.773+.245*cos(t*tau/48), .293*sin(t*tau/48), z) for t in range(48)],
             .065, pad, loop=True)
    for i, z in enumerate((.479, -.009, -.512)):
        x = -.331
        if i == 2:
            disc('Still to do', 'apricot', (x, -.214, z), .134, .074, pad, .036)
        else:
            coil('Done', 'teal', [(x-.127, -.236, z+.014), (x-.027, -.236, z-.084),
                                  (x+.144, -.236, z+.126)], .064, pad, caps=True)
        block('Line', 'slate', (.248 if i < 2 else .139, -.219, z),
              (.605 if i < 2 else .399, .079, .112), .039, pad)


def opportunities():
    rig = group('Observatory', rotation=(10, 0, -4))
    for angle, tilt in ((-30, 8), (30, 8), (0, -31)):
        leg = group('Tripod leg', (0, 0, .196), (tilt, angle, 0), rig)
        disc('Leg', 'iris', (0, 0, -.629), .092, 1.31, leg, .029, ZERO)
        disc('Foot', 'violet', (0, 0, -1.202), .135, .249, leg, .038, ZERO)
    disc('Pivot', 'teal', (0, -.05, .148), .247, .464, rig, .055)
    disc('Thumbscrew', 'honey', (0, -.298, .148), .129, .106, rig, .046)
    barrel = group('Refractor', (0, 0, .474), (0, 66, -24), rig)
    disc('Eyepiece', 'graphite', (0, 0, -.989), .204, .364, barrel, .042, ZERO)
    disc('Rubber eyecup', 'iris', (0, 0, -1.174), .232, .132, barrel, .052, ZERO)
    disc('Focuser', 'apricot', (0, 0, -.611), .262, .649, barrel, .056, ZERO, .321)
    disc('Barrel', 'cream', (0, 0, .192), .349, 1.198, barrel, .052, ZERO, .437)
    disc('Trim', 'apricot', (0, 0, .599), .446, .118, barrel, .043, ZERO)
    disc('Hood', 'iris', (0, 0, .858), .515, .411, barrel, .076, ZERO)
    disc('Aperture', 'graphite', (0, 0, 1.069), .405, .067, barrel, .03, ZERO)
    disc('Lens', 'teal', (0, 0, 1.112), .325, .082, barrel, .039, ZERO)
    disc('Specular fleck', 'milk', (-.115, -.139, 1.149), .079, .039, barrel, .019, ZERO)


def routine():
    clock = group('Wake-up alarm', rotation=(10, -6, -21))
    for side in (-1, 1):
        axis = group('Bell axis', rotation=(0, side*37, 0), parent=clock)
        disc('Foot', 'slate', (0, 0, -1.036), .105, .561, axis, .048, ZERO, .076)
        disc('Post', 'graphite', (0, 0, 1.033), .083, .435, axis, .043, ZERO)
        pillow('Bell', 'apricot', (0, 0, 1.184), (.979, .597, .485), axis, .78, .81)
        disc('Bell rim', 'brick', (0, 0, 1.054), .457, .105, axis, .047, ZERO)
    disc('Plunger', 'graphite', (0, 0, .959), .071, .337, clock, .024, ZERO)
    disc('Stop', 'teal', (0, 0, 1.144), .144, .093, clock, .041, ZERO)
    disc('Housing', 'apricot', ZERO, 1, .733, clock, .208)
    disc('Dial', 'cream', (0, -.316, 0), .818, .193, clock, .085)
    for angle in range(0, 360, 90):
        mark = group('Dial mark', rotation=(0, angle, 0), parent=clock)
        block('Index', 'brick', (0, -.422, .675), (.086, .05, .158), .024, mark)
    for angle, length in ((-57, .448), (31, .61)):
        axis = group('Hand pivot', rotation=(0, angle, 0), parent=clock)
        block('Hand', 'graphite', (0, -.461, length/2), (.119, .105, length), .052, axis)
    disc('Pin', 'teal', (0, -.51, 0), .137, .124, clock, .057)


def teams():
    source = group('School source', rotation=(8, -4, -12))
    for x, y, s, tint in ((.672, .18, .718, 'lilac'), (.011, -.012, 1, 'iris')):
        person = group('Member', (x, y, -.774), parent=source)
        person.scale = (s, s, s)
        pillow('Body', tint, (0, 0, .515), (1.047, .792, 1.082), person, .528)
        bead('Head', tint, (0, 0, 1.524), .421, person)
    tile = group('Source pin', (-.531, -.484, -.082), (0, -4, -2), source)
    pillow('Letter tile', 'violet', ZERO, (1.319, .492, 1.317), tile, .388, .462)
    block('T crossbar', 'milk', (0, -.251, .292), (.778, .098, .184), .048, tile)
    block('T stem', 'milk', (0, -.253, -.061), (.213, .099, .711), .048, tile)


def mail():
    letter = group('School post', rotation=(13, -7, -14))
    block('Envelope', 'apricot', ZERO, (2.153, .474, 1.553), .211, letter)
    for side in (-1, 1):
        coil('Fold', 'brick', [(side*.927, -.22, -.601), (side*.14, -.237, .011)],
             .026, letter)
    cutout('Flap', 'melon', [(-.901, .559), (-.788, .692), (0, .697), (.788, .692),
                             (.901, .559), (.689, .26), (0, -.182), (-.689, .26)],
           .049, .08, letter, (0, -.199, 0))
    disc('Seal', 'brick', (0, -.322, -.157), .269, .136, letter, .061)
    disc('Seal • stamp', 'apricot', (0, -.386, -.157), .16, .068, letter, .031)


def profile():
    cameo = group('Student pin', rotation=(10, -4, -14))
    disc('Border', 'teal', (0, 0, 0), 1, .398, cameo, .143)
    disc('Field', 'mint', (0, -.152, 0), .867, .182, cameo, .09)
    bead('Portrait', 'cream', (0, -.256, .266), .315, cameo)
    pillow('Shoulders', 'cream', (0, -.266, -.368), (1.113, .48, .515), cameo, .795, .919)


def settings():
    gear = group('Adjustment wheel', rotation=(13, -5, -24))
    teeth = 7
    steps = teeth * 24
    vertices, faces = [], []
    # Section through the rolled lip, face of the cog and inner bore.
    contour = ((.359, -.114), (.393, -.191), (.461, -.226),
               (.887, -.226), (.968, -.184), (1, -.104), (1, .104),
               (.968, .184), (.887, .226), (.461, .226), (.393, .191), (.359, .114))
    for ring, (r, y) in enumerate(contour):
        for j in range(steps):
            a = j*tau/steps
            tooth = .128*(1+cos(teeth*a)/(.22+cos(teeth*a)**2)**.5)
            radius = r + (tooth if r > .5 else 0)
            vertices.append((radius*cos(a), y, radius*sin(a)))
            left, right = ring*steps, (ring+1)%len(contour)*steps
            k = (j+1)%steps
            faces.append((left+j, right+j, right+k, left+k))
    mesh = bpy.data.meshes.new('Seven lobes')
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    for p in mesh.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new('Cog', mesh)
    bpy.context.collection.objects.link(ob)
    place(ob, 'Cog', 'slate', ZERO, ZERO, gear)
    coil('Bushing', 'apricot', [(.475*cos(t*tau/80), -.219, .475*sin(t*tau/80))
                              for t in range(80)], .111, gear, loop=True)


def checkins():
    pulse = group('Check-in', rotation=(10, -8, -11))
    cutout('Heart', 'rose', [(0, .337), (-.453, .59), (-.797, .332), (-.768, -.135),
                             (-.309, -.649), (0, -.835), (.309, -.649),
                             (.768, -.135), (.797, .332), (.453, .59)],
           .134, .156, pulse)
    pin = group('Check', (.548, -.312, -.483), (0, 4, 4), pulse)
    disc('Badge', 'teal', ZERO, .504, .274, pin, .133)
    coil('Tick', 'cream', [(-.245, -.157, .015), (-.081, -.157, -.139),
                           (.229, -.157, .153)], .079, pin, caps=True)


def travel():
    # A small ochre school bus seen in profile. The axles share the body rig.
    chassis = group('Journey to school', rotation=(12, -3, -19))
    block('Cabin', 'honey', (0, 0, .05), (2.05, .98, 1.22), .202, chassis)
    block('Roof', 'butter', (0, 0, .587), (2.021, .936, .183), .089, chassis)
    block('Body line', 'apricot', (0, -.489, -.136), (1.924, .052, .085), .024, chassis)
    block('Bottom', 'slate', (0, 0, -.545), (2.099, .979, .146), .067, chassis)
    for x in (-.632, -.119, .434):
        block('Tinted window', 'graphite', (x, -.487, .228), (.427, .093, .457), .046, chassis)
        block('Reflected sky', 'slate', (x, -.532, .264), (.341, .026, .289), .012, chassis)
    block('Windscreen', 'graphite', (-1.019, 0, .194), (.084, .747, .516), .042, chassis)
    for y in (-.269, .269):
        disc('Lamp', 'cream', (-1.023, y, -.265), .111, .072, chassis,.032,(0, 90, 0))
    for x in (-.648,.648):
        disc('Tyre', 'ink', (x, -.425, -.54), .257, .254, chassis, .077)
        disc('Rim', 'ash', (x, -.549, -.54), .124, .059, chassis, .024)
        disc('Hub', 'cream', (x, -.58, -.54), .061, .027, chassis, .012)


def study():
    # The spine and folded bookmark remain legible even on a phone.
    volume = group('A marked page', rotation=(17, 11, -21))
    block('Back cover', 'brick', (0,.111,0), (1.529,.222,1.935), .107, volume)
    block('Folio', 'cream', (.015,-.096,0), (1.419,.313,1.796), .107, volume)
    block('Front cover', 'apricot', (0,-.286,0), (1.537,.172,1.935), .081, volume)
    block('Cloth spine', 'rose', (-.624,-.06,0), (.336,.608,1.939), .13, volume)
    block('Title plate', 'cream', (.136,-.369,.25), (.892,.094,.567), .046, volume)
    for x,z,length in ((.148,.355,.588),(.052,.162,.391)):
        block('Title', 'graphite', (x,-.417,z),(length,.028,.078), .014, volume)
    block('Ribbon','teal',(.381,-.15,-.862),(.218,.07,.501),.034,volume)


MODELS = {fn.__name__: fn for fn in (
    physics, robotics, chat, today, calendar, tasks, insights, create, files, school,
    team, college, opportunities, routine, privacy, connectors, help, teams, mail,
    profile, settings, checkins, travel, study,
)}


def proof_sheet(assets, names):
    width = 840
    height = 168*((len(names)+5)//6)
    sheet = Image.new('RGB', (width, 2*height), '#faf8f4')
    sheet.paste('#29282a', (0, height, width, height*2))
    for i, name in enumerate(names):
        art = Image.open(assets / (name+'.webp')).convert('RGBA')
        x, y = i%6*140, i//6*168
        for offset in (0, height):
            for size, dx, dy in ((106, 17, 9), (25, 34, 125), (32, 77, 121)):
                icon = art.resize((size, size), Image.Resampling.LANCZOS)
                sheet.paste(icon, (x+dx, y+dy+offset), icon)
    sheet.save(STUDIO / ('draft.png' if assets != OUTPUT else 'proof.png'))


def render(names, proof):
    STUDIO.mkdir(parents=True, exist_ok=True)
    assets = STUDIO / 'proof' if proof else OUTPUT
    assets.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    initial = bpy.context.scene
    scenes = []
    for name in names:
        dest = assets / (name+'.webp')
        scene = setup(name, proof)
        scenes.append(scene)
        MODELS[name]()
        frame(scene)
        bpy.ops.object.select_all(action='DESELECT')
        path = (assets if proof else STUDIO) / (name+'.png')
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        scene.render.filepath = '//'+name+'.png'
        square = Image.open(path)
        limit = 288 if name in ('physics', 'robotics') else 128
        square.thumbnail((limit, limit), Image.Resampling.LANCZOS)
        square.save(dest, quality=95, method=6)
    if not proof and tuple(names) == tuple(MODELS):
        bpy.context.window.scene = scenes[0]
        bpy.data.scenes.remove(initial)
        # Open on the apparatus, with the other miniatures in the Scene menu.
        for area in bpy.context.screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.region_3d.view_perspective = 'CAMERA'
                space.region_3d.view_camera_zoom = 15
                space.shading.color_type = 'MATERIAL'
                space.overlay.show_overlays = False
        bpy.ops.wm.save_as_mainfile(filepath=str(STUDIO / 'Classroom miniatures.blend'), compress=True)
    proof_sheet(assets, names)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--proof', action='store_true', help='Quick renders only in dist/clay-icons')
    parser.add_argument('names', nargs='*', help='Optional selection of icons')
    args = parser.parse_args()
    if any(name not in MODELS for name in args.names):
        parser.error('Available names are ' + ', '.join(MODELS))
    render(args.names or tuple(MODELS), args.proof)
