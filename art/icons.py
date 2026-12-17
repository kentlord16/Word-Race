"""Word Tower icon set, modelled and rendered in Blender.

Every icon is built from code (no hand-edited .blend files), so the whole set can
be re-rendered in one consistent style: glossy candy plastic and gold, lit the
same way, framed the same way, with transparent backgrounds.

    python art/build.py            # render everything, then export WebP into src/art/
    python art/build.py coin star  # just these

Needs Blender's Python module (`pip install bpy`, Python 3.13). See art/README.md.
"""

import math
import os
import sys

import bpy  # first: bmesh only exists once bpy is loaded
import bmesh
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(ROOT, "fonts", "Fredoka-Bold.ttf")
SIZE = 512

# --- Colours (sRGB hex, matching the app's palette) ---

PAL = {
    "mint": "#2be0ae",
    "sun": "#ffd84d",
    "orange": "#ffab2e",
    "pink": "#ff5fa2",
    "violet": "#9b6bff",
    "sky": "#7fd4ff",
    "red": "#ff4d6d",
    "gold": "#ffc93c",
    "white": "#fff7ec",
    "ink": "#2a1250",
    "wood": "#c8743a",
    "green": "#3ddc84",
    "blue": "#4f8bff",
    "silver": "#dfe4f2",
}


def lin(c):
    """sRGB 0..1 → linear."""
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(hexstr):
    h = hexstr.lstrip("#")
    return tuple(lin(int(h[i : i + 2], 16) / 255) for i in (0, 2, 4))


# --- Scene ---


def reset(samples=64):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.exposure = 0.15
    world()
    lights()
    camera()
    return sc


def world():
    w = bpy.data.worlds.new("world")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    bg = nt.nodes.new("ShaderNodeBackground")
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], ramp.inputs[0])
    # Below the horizon a deep violet, above it a warm white sky: gold and gloss
    # pick up a bright top edge and a coloured underside.
    e = ramp.color_ramp.elements
    e[0].position, e[1].position = 0.0, 0.62
    e[0].color = (*rgb("#5a36c0"), 1)
    e[1].color = (*rgb("#fff4e6"), 1)
    # A warm band just above the horizon: what front-facing gold reflects.
    warm = e.new(0.2)
    warm.color = (*rgb("#ffb347"), 1)
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.75
    nt.links.new(bg.outputs[0], out.inputs[0])


def area(name, loc, energy, size, color="#ffffff"):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.size = size
    data.color = rgb(color)
    ob = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    look_at(ob, Vector((0, 0, 0)))
    return ob


def lights():
    area("key", (-3.5, -5, 6), 900, 5)  # big soft key, top left
    area("fill", (5, -4, 1), 260, 4, "#dfe8ff")  # cool fill, right
    area("rim", (1.5, 5, 5), 900, 3, "#fff0f6")  # rim from behind: a bright edge
    area("under", (0, -3, -4), 120, 4, "#ffd2e6")  # a little bounce from below


def look_at(ob, target):
    d = target - ob.location
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def camera(elevation=14):
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    ob = bpy.data.objects.new("cam", cam)
    bpy.context.scene.collection.objects.link(ob)
    e = math.radians(elevation)
    ob.location = (0, -20 * math.cos(e), 20 * math.sin(e))
    look_at(ob, Vector((0, 0, 0)))
    bpy.context.scene.camera = ob
    return ob


def fit(margin=1.12):
    """Frame every visible mesh: centre it and size the orthographic view to fit."""
    sc = bpy.context.scene
    cam = sc.camera
    bpy.context.view_layer.update()
    inv = cam.matrix_world.inverted()
    xs, ys = [], []
    dg = bpy.context.evaluated_depsgraph_get()
    for ob in sc.objects:
        if ob.type not in {"MESH", "CURVE", "FONT"} or ob.hide_render:
            continue
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        for v in me.vertices:
            p = inv @ (ev.matrix_world @ v.co)
            xs.append(p.x)
            ys.append(p.y)
        ev.to_mesh_clear()
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    cam.data.ortho_scale = max(w, h) * margin
    # Shift is in units of the larger frame side.
    cam.data.shift_x = cx / cam.data.ortho_scale
    cam.data.shift_y = cy / cam.data.ortho_scale


def render(path):
    sc = bpy.context.scene
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


# --- Materials ---

_mats = {}


def principled(name, color, rough=0.28, metal=0.0, coat=0.6, coat_rough=0.06, emit=0.0, transmission=0.0):
    key = (name, color, rough, metal, coat, emit, transmission)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    c = rgb(color) if isinstance(color, str) else color
    p.inputs["Base Color"].default_value = (*c, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Coat Roughness"].default_value = coat_rough
    if emit:
        p.inputs["Emission Color"].default_value = (*c, 1)
        p.inputs["Emission Strength"].default_value = emit
    if transmission:
        p.inputs["Transmission Weight"].default_value = transmission
    _mats[key] = m
    return m


def candy(color, **kw):
    return principled("candy", PAL.get(color, color), **kw)


def gold():
    return principled("gold", "#ffbf2e", rough=0.2, metal=1.0, coat=0.5)


def silver():
    return principled("silver", "#e6ebf7", rough=0.18, metal=1.0, coat=0.4)


def gradient(name, bottom, top, axis="Z", lo=-1.0, hi=1.0, **kw):
    """Candy plastic that shades from one colour to another along an object axis."""
    m = principled(name + bottom + top, PAL.get(bottom, bottom), **kw)
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    mr = nt.nodes.new("ShaderNodeMapRange")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    nt.links.new(sep.outputs[axis], mr.inputs["Value"])
    mr.inputs["From Min"].default_value = lo
    mr.inputs["From Max"].default_value = hi
    nt.links.new(mr.outputs["Result"], ramp.inputs[0])
    ramp.color_ramp.elements[0].color = (*rgb(PAL.get(bottom, bottom)), 1)
    ramp.color_ramp.elements[1].color = (*rgb(PAL.get(top, top)), 1)
    nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    return m


def outline_material():
    if "outline" in _mats:
        return _mats["outline"]
    m = bpy.data.materials.new("outline")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    lp = nt.nodes.new("ShaderNodeLightPath")
    inv = nt.nodes.new("ShaderNodeMath")
    inv.operation = "SUBTRACT"
    inv.inputs[0].default_value = 1.0
    nt.links.new(lp.outputs["Is Camera Ray"], inv.inputs[1])
    mx = nt.nodes.new("ShaderNodeMath")
    mx.operation = "MAXIMUM"
    nt.links.new(geo.outputs["Backfacing"], mx.inputs[0])
    nt.links.new(inv.outputs[0], mx.inputs[1])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*rgb("#2a1250"), 1)
    em.inputs["Strength"].default_value = 1.0
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(mx.outputs[0], mix.inputs["Fac"])
    nt.links.new(em.outputs[0], mix.inputs[1])
    nt.links.new(tr.outputs[0], mix.inputs[2])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    _mats["outline"] = m
    return m


def outline(ob, t=0.045):
    """A dark rim around the silhouette (inverted hull), so icons read at small sizes."""
    ob.data.materials.append(outline_material())
    mod = ob.modifiers.new("outline", "SOLIDIFY")
    mod.thickness = t
    mod.offset = 1
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = len(ob.data.materials) - 1
    return ob


# --- Modelling helpers ---


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def from_bm(name, bm, material=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    if material:
        me.materials.append(material)
    return ob


def smooth(ob, angle=35):
    for p in ob.data.polygons:
        p.use_smooth = True
    with bpy.context.temp_override(object=ob, selected_editable_objects=[ob], active_object=ob):
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    return ob


def bevel(ob, width, segs=6, angle=40):
    mod = ob.modifiers.new("bevel", "BEVEL")
    mod.width = width
    mod.segments = segs
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(angle)
    mod.use_clamp_overlap = True
    mod.harden_normals = True
    return mod


def subsurf(ob, levels=2):
    mod = ob.modifiers.new("subsurf", "SUBSURF")
    mod.levels = mod.render_levels = levels
    return mod


def chaikin(pts, n=3):
    """Round a closed polygon's corners by corner cutting."""
    for _ in range(n):
        out = []
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            out.append((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]))
            out.append((0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))
        pts = out
    return pts


def slab(name, pts, depth, material, edge=0.08, segs=6, round_corners=0.0):
    """A flat shape (points in the X/Z plane, facing the camera) given thickness and soft edges."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    face = bm.faces.new(vs)
    if round_corners:
        bmesh.ops.bevel(bm, geom=list(face.verts), offset=round_corners, segments=8, affect="VERTICES", profile=0.5)
    faces = list(bm.faces)
    ext = bmesh.ops.extrude_face_region(bm, geom=faces)
    moved = [g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, depth, 0), verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    ob = from_bm(name, bm, material)
    bevel(ob, edge, segs)
    smooth(ob)
    return ob


def box(name, size, material, loc=(0, 0, 0), edge=0.06, segs=5):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    ob = from_bm(name, bm, material)
    ob.location = loc
    bevel(ob, edge, segs)
    smooth(ob)
    return ob


def lathe(name, profile, material, segs=64, loc=(0, 0, 0)):
    """Spin a (radius, height) profile around Z."""
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in profile]
    es = [bm.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]
    bmesh.ops.spin(bm, geom=vs + es, axis=(0, 0, 1), cent=(0, 0, 0), angle=2 * math.pi, steps=segs, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    ob = from_bm(name, bm, material)
    ob.location = loc
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def cylinder(name, r, depth, material, loc=(0, 0, 0), rot=(0, 0, 0), edge=0.04, segs=64):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=depth)
    ob = from_bm(name, bm, material)
    ob.location = loc
    ob.rotation_euler = rot
    if edge:
        bevel(ob, edge, 5)
    smooth(ob)
    return ob


def sphere(name, r, material, loc=(0, 0, 0), scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=r)
    ob = from_bm(name, bm, material)
    ob.location = loc
    ob.scale = scale
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def torus(name, major, minor, material, loc=(0, 0, 0), rot=(0, 0, 0), arc=None):
    bm = bmesh.new()
    seg_major, seg_minor = 64, 24
    rings = []
    count = seg_major if arc is None else seg_major + 1
    span = 2 * math.pi if arc is None else arc
    for i in range(count):
        a = span * i / seg_major
        ring = []
        for j in range(seg_minor):
            b = 2 * math.pi * j / seg_minor
            r = major + minor * math.cos(b)
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), minor * math.sin(b))))
        rings.append(ring)
    n = len(rings)
    for i in range(n if arc is None else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        for j in range(seg_minor):
            bm.faces.new((a[j], a[(j + 1) % seg_minor], b[(j + 1) % seg_minor], b[j]))
    if arc is not None:
        for ring in (rings[0], rings[-1]):
            bm.faces.new(ring)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    ob = from_bm(name, bm, material)
    ob.location = loc
    ob.rotation_euler = rot
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def text(name, body, size, depth, material, loc=(0, 0, 0), bevel_depth=0.02):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    cu.size = size
    cu.extrude = depth
    cu.bevel_depth = bevel_depth
    cu.bevel_resolution = 4
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    ob = link(bpy.data.objects.new(name, cu))
    ob.data.materials.append(material)
    ob.rotation_euler = (math.radians(90), 0, 0)
    ob.location = loc
    return to_mesh(ob)


def to_mesh(ob):
    with bpy.context.temp_override(object=ob, selected_objects=[ob], selected_editable_objects=[ob], active_object=ob):
        bpy.ops.object.convert(target="MESH")
    return bpy.data.objects[ob.name]


def union(name, sizes, material):
    """One mesh from several overlapping boxes (bevel it afterwards for soft joins)."""
    bm = bmesh.new()
    for sx, sy, sz in sizes:
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        for v in tmp.verts:
            v.co.x *= sx
            v.co.y *= sy
            v.co.z *= sz
        me = bpy.data.meshes.new("tmp")
        tmp.to_mesh(me)
        tmp.free()
        bm.from_mesh(me)
    ob = from_bm(name, bm, material)
    # Merge the overlapping boxes into one closed surface.
    mod = ob.modifiers.new("weld", "BOOLEAN")
    mod.operation = "UNION"
    mod.operand_type = "OBJECT"
    mod.solver = "EXACT"
    mod.use_self = True
    dummy = link(bpy.data.objects.new("dummy", bpy.data.meshes.new("dummy")))
    mod.object = dummy
    apply_mods(ob)
    bpy.data.objects.remove(dummy)
    return ob


def apply_mods(ob):
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob], selected_editable_objects=[ob]):
        for m in list(ob.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


def group(obs, rot=(0, 0, 0), loc=(0, 0, 0), scale=1.0):
    """Parent objects to an empty so the whole icon can be turned toward the camera."""
    e = bpy.data.objects.new("pivot", None)
    link(e)
    for o in obs:
        o.parent = e
    e.rotation_euler = tuple(math.radians(a) for a in rot)
    e.location = loc
    e.scale = (scale, scale, scale)
    return e


def star_points(n=5, outer=1.0, inner=0.5, start=90):
    pts = []
    for i in range(n * 2):
        r = outer if i % 2 == 0 else inner
        a = math.radians(start + i * 180 / n)
        pts.append((r * math.cos(a), r * math.sin(a)))
    return pts


def mirror_half(half):
    """Points from the top centre clockwise down the right side → a closed symmetric outline."""
    right = half
    left = [(-x, z) for x, z in reversed(half[1:-1])]
    return right + left


# --- The icons ---

ICONS = {}

# Flat icons tip back by the camera's elevation so their faces look straight out, with a slight turn.
FACE = (-12, 0, -8)


def icon(fn):
    ICONS[fn.__name__] = fn
    return fn


@icon
def coin():
    g = gold()
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=96, radius1=1, radius2=1, depth=0.26)
    # Inset the faces into a raised rim and a recessed field.
    tops = [f for f in bm.faces if abs(f.normal.z) > 0.9]
    bmesh.ops.inset_individual(bm, faces=tops, thickness=0.14, depth=-0.035)
    ob = from_bm("coin", bm, g)
    bevel(ob, 0.035, 4, 30)
    smooth(ob, 30)
    w = text("w", "W", 1.05, 0.03, principled("goldhi", "#ffd36b", rough=0.15, metal=1.0, coat=0.6), loc=(0, 0, 0))
    w.rotation_euler = (0, 0, 0)
    w.location = (0, 0.02, 0.13)
    parts = [ob, w]
    outline(ob, 0.04)
    group(parts, rot=(72, 0, -18))


@icon
def medallion():
    # A blank gold medallion seen face-on: the level number sits on it in the app.
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=96, radius1=1, radius2=1, depth=0.28)
    tops = [f for f in bm.faces if abs(f.normal.z) > 0.9]
    bmesh.ops.inset_individual(bm, faces=tops, thickness=0.15, depth=-0.04)
    ob = from_bm("medallion", bm, principled("medalgold", "#ffb81f", rough=0.22, metal=0.65, coat=0.7))
    bevel(ob, 0.04, 4, 30)
    smooth(ob, 30)
    # A domed candy-yellow field so a dark number reads on it.
    field = sphere("field", 0.85, candy("#ffcf33", rough=0.25, coat=0.9), loc=(0, 0, 0.09), scale=(1, 1, 0.16))
    outline(ob, 0.04)
    group([ob, field], rot=(80, 0, 0))


@icon
def heart():
    """Lives: a plump candy heart, deep at the point and bright at the lobes, with a glint."""
    pts = []
    for i in range(96):
        t = 2 * math.pi * i / 96
        # Leave out the cusp between the lobes, so the dip is soft rather than a spike.
        if t < 0.2 or t > 2 * math.pi - 0.2:
            continue
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((x / 17, z / 17))
    pts = chaikin(pts, 2)
    body = slab("heart", pts, 0.6, gradient("hrt", "#d10f3f", "#ff5a8c", lo=-1.0, hi=0.9, rough=0.16, coat=1.0), edge=0.29, segs=12)
    outline(body, 0.045)
    shine = principled("shine", "#ffffff", rough=0.2, coat=0.0, emit=2.0)
    glints = [
        place(sphere("g1", 1.0, shine, scale=(0.2, 0.02, 0.06)), (-0.5, -0.31, 0.38), (0, -38, 0)),
        place(sphere("g2", 1.0, shine, scale=(0.05, 0.02, 0.05)), (-0.76, -0.27, 0.12), (0, 0, 0)),
    ]
    group([body, *glints], rot=FACE)


@icon
def star():
    ob = slab("star", star_points(5, 1, 0.52), 0.36, candy("#ffd02e", rough=0.2, coat=0.9), edge=0.17, segs=10, round_corners=0.1)
    outline(ob, 0.045)
    group([ob], rot=FACE)


@icon
def star_empty():
    ob = slab("star", star_points(5, 1, 0.52), 0.3, candy("#5a3fb0", rough=0.35, coat=0.4), edge=0.15, segs=10, round_corners=0.1)
    outline(ob, 0.04)
    group([ob], rot=FACE)


@icon
def shield():
    half = [(0, 1.0), (0.3, 0.96), (0.62, 1.04), (0.86, 0.94), (0.88, 0.45), (0.8, -0.05), (0.6, -0.5), (0.3, -0.85), (0, -1.02)]
    pts = chaikin(mirror_half(half), 3)
    body = slab("shield", pts, 0.34, candy("#3f7bff", rough=0.22, coat=0.9), edge=0.13, segs=8)
    inner = [(x * 0.74, z * 0.74 + 0.02) for x, z in pts]
    face = slab("face", inner, 0.36, candy("#7fc4ff", rough=0.2, coat=0.9), edge=0.07, segs=6)
    face.location.y = -0.06
    st = slab("st", star_points(5, 0.36, 0.17), 0.2, candy("#ffd02e", rough=0.2, coat=0.9), edge=0.06, segs=6, round_corners=0.03)
    st.location = (0, -0.22, 0.04)
    outline(body, 0.045)
    group([body, face, st], rot=FACE)


@icon
def flame():
    """Streaks: a three-layer candy flame, red at the edge, orange through the middle, a glowing heart."""
    half = [(0, 1.15), (0.18, 0.78), (0.42, 0.62), (0.55, 0.3), (0.72, 0.42), (0.78, 0.05), (0.7, -0.45), (0.4, -0.8), (0, -0.92)]
    left = [(-0.7, -0.45), (-0.78, 0.0), (-0.66, 0.35), (-0.5, 0.18), (-0.38, 0.55), (-0.2, 0.62), (-0.12, 0.95)]
    pts = chaikin(half[:-1] + [(0, -0.92), (-0.4, -0.8)] + left, 3)
    outer = slab("flame", pts, 0.4, gradient("fl", "#f0263a", "#ff9a2e", lo=-0.9, hi=1.1, rough=0.2, coat=0.9), edge=0.17, segs=8)
    # The middle layer: the same flame, smaller, its tip leaning the other way.
    mid_pts = [(x * 0.74 - 0.02, z * 0.74 - 0.2) for x, z in chaikin([(0, 0.95), (0.3, 0.45), (0.55, 0.2), (0.6, -0.3), (0.38, -0.72), (0, -0.82), (-0.38, -0.72), (-0.6, -0.3), (-0.52, 0.12), (-0.32, 0.05), (-0.22, 0.5)], 3)]
    mid = slab("mid", mid_pts, 0.36, gradient("fm", "#ff7a1f", "#ffc23a", lo=-0.85, hi=0.6, rough=0.2, coat=0.9, emit=0.12), edge=0.13, segs=7)
    mid.location.y = -0.1
    core_half = [(0, 0.5), (0.2, 0.2), (0.38, -0.05), (0.38, -0.4), (0.2, -0.62), (0, -0.68)]
    core = chaikin(mirror_half(core_half), 3)
    inner = slab("core", [(x * 0.8, z * 0.8 - 0.3) for x, z in core], 0.3, gradient("fc", "#ffd23d", "#fffbd0", lo=-0.85, hi=0.1, rough=0.2, coat=0.8, emit=0.6), edge=0.11, segs=6)
    inner.location.y = -0.2
    outline(outer, 0.045)
    shine = principled("shine", "#ffffff", rough=0.2, coat=0.0, emit=2.0)
    glint = place(sphere("g", 1.0, shine, scale=(0.05, 0.02, 0.14)), (-0.47, -0.23, -0.08), (0, 18, 0))
    group([outer, mid, inner, glint], rot=(-12, 0, 0))


@icon
def bolt():
    pts = [(0.18, 1.0), (-0.55, -0.08), (-0.02, -0.08), (-0.25, -1.0), (0.6, 0.18), (0.06, 0.18), (0.42, 1.0)]
    ob = slab("bolt", pts, 0.36, gradient("bo", "#ff9d1f", "#ffe14d", lo=-1, hi=1, rough=0.2, coat=0.9), edge=0.1, segs=8, round_corners=0.05)
    outline(ob, 0.045)
    group([ob], rot=FACE)


@icon
def plus():
    m = candy("#2bd99a", rough=0.2, coat=0.9)
    ob = union("plus", [(0.62, 0.38, 1.9), (1.9, 0.38, 0.62)], m)
    bevel(ob, 0.17, 8)
    smooth(ob)
    outline(ob, 0.045)
    group([ob], rot=FACE)


@icon
def gift():
    body_m = candy("#ff5fa2", rough=0.25, coat=0.8)
    rib = candy("#ffd84d", rough=0.2, coat=0.9)
    base = box("base", (0.82, 0.82, 0.62), body_m, loc=(0, 0, -0.32), edge=0.07)
    lid = box("lid", (0.92, 0.92, 0.2), body_m, loc=(0, 0, 0.08), edge=0.07)
    r1 = box("r1", (0.2, 0.84, 0.64), rib, loc=(0, 0, -0.32), edge=0.03)
    r2 = box("r2", (0.84, 0.2, 0.64), rib, loc=(0, 0, -0.32), edge=0.03)
    r3 = box("r3", (0.22, 0.94, 0.22), rib, loc=(0, 0, 0.08), edge=0.03)
    r4 = box("r4", (0.94, 0.22, 0.22), rib, loc=(0, 0, 0.08), edge=0.03)
    loops = [
        torus("bl", 0.22, 0.07, rib, loc=(-0.2, 0, 0.36), rot=(math.radians(90), math.radians(-35), 0)),
        torus("br", 0.22, 0.07, rib, loc=(0.2, 0, 0.36), rot=(math.radians(90), math.radians(35), 0)),
        sphere("knot", 0.11, rib, loc=(0, 0, 0.22)),
    ]
    for o in [base, lid]:
        outline(o, 0.035)
    group([base, lid, r1, r2, r3, r4, *loops], rot=(0, 0, -32))


def chest_model(wood, band="gold"):
    wood_m = candy(wood, rough=0.35, coat=0.5)
    metal = gold() if band == "gold" else silver()
    base = box("base", (1.0, 0.7, 0.55), wood_m, loc=(0, 0, -0.3), edge=0.06)
    # The lid: half a cylinder lying along X.
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=0.36, radius2=0.36, depth=1.0)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    bmesh.ops.contextual_create(bm, geom=[e for e in bm.edges if e.is_boundary])
    lid = from_bm("lid", bm, wood_m)
    lid.rotation_euler = (0, math.radians(-90), 0)
    lid.location = (0, 0, -0.03)
    lid.scale = (1, 0.98, 1)
    bevel(lid, 0.04, 4, 40)
    smooth(lid)
    bands = [
        box("b1", (0.12, 0.74, 0.57), metal, loc=(-0.32, 0, -0.3), edge=0.02),
        box("b2", (0.12, 0.74, 0.57), metal, loc=(0.32, 0, -0.3), edge=0.02),
        torus("t1", 0.36, 0.035, metal, loc=(-0.32, 0, -0.03), rot=(0, math.radians(90), 0), arc=math.pi),
        torus("t2", 0.36, 0.035, metal, loc=(0.32, 0, -0.03), rot=(0, math.radians(90), 0), arc=math.pi),
        box("trim", (1.03, 0.73, 0.06), metal, loc=(0, 0, -0.03), edge=0.02),
    ]
    for t in bands[2:4]:
        t.rotation_euler = (math.radians(90), 0, math.radians(90))
    lock = box("lock", (0.2, 0.08, 0.24), metal, loc=(0, -0.37, -0.1), edge=0.03)
    hole = cylinder("hole", 0.035, 0.04, candy("#2a1250", rough=0.5, coat=0), loc=(0, -0.42, -0.09), rot=(math.radians(90), 0, 0), edge=0)
    outline(base, 0.035)
    outline(lid, 0.035)
    return [base, lid, *bands, lock, hole]


@icon
def chest():
    group(chest_model("#c8743a"), rot=(0, 0, -28))


@icon
def chest_rare():
    group(chest_model("#3f7bff", "silver"), rot=(0, 0, -28))


@icon
def chest_epic():
    group(chest_model("#9b5cff"), rot=(0, 0, -28))


@icon
def chest_jackpot():
    group(chest_model("#ff4fa0"), rot=(0, 0, -28))


@icon
def chest_star():
    """The Tower City star chest: a starry-blue chest with a big gold star where the lock would be."""
    parts = chest_model("#2f6bff")
    lock, hole = parts[-2:]
    for ob in (lock, hole):
        bpy.data.objects.remove(ob, do_unlink=True)
    st = slab("emblem", star_points(5, 0.25, 0.115), 0.1, candy("#ffd02e", rough=0.18, coat=0.95), edge=0.035, segs=6, round_corners=0.025)
    st.location = (0, -0.385, -0.17)
    outline(st, 0.022)
    group([*parts[:-2], st], rot=(0, 0, -28))


def tapered(name, r0, r1, z0, z1, material, segs=64):
    """A closed truncated cone from z0 (radius r0) to z1 (radius r1), smooth sides and crisp rims."""
    ob = lathe(name, [(0, z0), (r0, z0), (r1, z1), (0, z1)], material, segs)
    smooth(ob, 30)
    bevel(ob, 0.015, 3, 30)
    return ob


@icon
def lighthouse():
    """Harbor Lights: a candy-striped lighthouse on its rock, lamp glowing, a ring of sea around it."""
    parts = []
    rock = lathe("rock", chaikin([(0, -1.02), (0.98, -1.02), (1.04, -0.9), (0.86, -0.76), (0.62, -0.7), (0, -0.7)], 2), candy("#7684d8", rough=0.55, coat=0.2))
    smooth(rock, 50)
    outline(rock, 0.03)
    sea = torus("sea", 1.02, 0.07, candy("#3ee0d0", rough=0.2, coat=0.9), loc=(0, 0, -0.97))
    z0, z1, n = -0.72, 0.42, 4
    for i in range(n):
        za, zb = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
        ra, rb = 0.56 - 0.2 * i / n, 0.56 - 0.2 * (i + 1) / n
        seg = tapered(f"s{i}", ra, rb, za, zb, candy("#ff4f6d" if i % 2 == 0 else "#fff6ef", rough=0.24, coat=0.9))
        outline(seg, 0.025)
        parts.append(seg)
    deck = cylinder("deck", 0.47, 0.09, candy("#2f3a8f", rough=0.3, coat=0.7), loc=(0, 0, 0.46), edge=0.03)
    outline(deck, 0.025)
    rail = torus("rail", 0.45, 0.022, candy("#2f3a8f", rough=0.3, coat=0.7), loc=(0, 0, 0.62))
    posts = [cylinder(f"p{k}", 0.018, 0.16, candy("#2f3a8f", rough=0.3, coat=0.7), loc=(0.45 * math.cos(a), 0.45 * math.sin(a), 0.55), edge=0)
             for k, a in enumerate([math.radians(d) for d in range(0, 360, 30)])]
    lamp = cylinder("lamp", 0.27, 0.34, principled("lamp", "#ffc21f", rough=0.15, coat=0.5, emit=1.1), loc=(0, 0, 0.68), edge=0.02)
    frame = [box(f"f{k}", (0.04, 0.04, 0.34), candy("#2f3a8f", rough=0.3, coat=0.7), loc=(0.28 * math.cos(a), 0.28 * math.sin(a), 0.68), edge=0.01, segs=2)
             for k, a in enumerate([math.radians(d) for d in range(-90, 270, 60)])]
    roof = tapered("roof", 0.36, 0.0, 0.85, 1.14, candy("#ff4f6d", rough=0.24, coat=0.9), segs=48)
    outline(roof, 0.025)
    tip = sphere("tip", 0.06, gold(), loc=(0, 0, 1.17))
    door = slab("door", [(-0.12, -0.72), (-0.12, -0.52), (-0.085, -0.455), (0, -0.425), (0.085, -0.455), (0.12, -0.52), (0.12, -0.72)], 0.06, candy("#2f3a8f", rough=0.4, coat=0.4), edge=0.015, segs=2)
    door.location = (0, -0.545, 0)
    door.rotation_euler = (math.radians(-4.6), 0, 0)
    window = slab("win", [(-0.065, -0.09), (0.065, -0.09), (0.065, 0.04), (0.045, 0.085), (0, 0.105), (-0.045, 0.085), (-0.065, 0.04)], 0.05, candy("#2f3a8f", rough=0.4, coat=0.4), edge=0.012, segs=2)
    window.location = (0, -0.43, 0.02)
    window.rotation_euler = (math.radians(-4.6), 0, 0)
    group([rock, sea, *parts, deck, rail, *posts, lamp, *frame, roof, tip, door, window], rot=(0, 0, -20))


def crenels(prefix, r, z, n, size, material, center=(0, 0)):
    """Battlement teeth around the top of a round tower."""
    out = []
    for k in range(n):
        a = 2 * math.pi * k / n
        b = box(f"{prefix}{k}", size, material, loc=(center[0] + r * math.cos(a), center[1] + r * math.sin(a), z), edge=0.025, segs=3)
        b.rotation_euler = (0, 0, a)
        out.append(b)
    return out


def arch(name, w, h, depth, material, loc, tilt=0.0):
    """A flat round-topped doorway facing the camera."""
    pts = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(math.radians(a)), h - w / 2 + w / 2 * math.sin(math.radians(a))) for a in range(0, 181, 20)]
    ob = slab(name, pts, depth, material, edge=0.012, segs=2)
    ob.location = loc
    ob.rotation_euler = (math.radians(tilt), 0, 0)
    return ob


@icon
def sandcastle():
    """Sandbox Square: a sandcastle on its mound, a pink flag up top and a starfish in the sand."""
    sand = gradient("sand", "#ffb347", "#ffd98a", lo=-0.8, hi=0.4, rough=0.6, coat=0.25)
    dark = candy("#d98a3a", rough=0.6, coat=0.2)
    mound = lathe("mound", chaikin([(0, -1.0), (1.02, -1.0), (1.06, -0.9), (0.84, -0.78), (0, -0.76)], 2), candy("#ffe2a0", rough=0.6, coat=0.2))
    smooth(mound, 50)
    outline(mound, 0.03)
    keep = tapered("keep", 0.4, 0.34, -0.8, 0.18, sand)
    keep_top = tapered("keept", 0.4, 0.4, 0.18, 0.24, sand)
    teeth = crenels("kc", 0.35, 0.31, 8, (0.12, 0.1, 0.14), sand)
    parts = [keep, keep_top, *teeth]
    for side in (-1, 1):
        cx = side * 0.66
        t = lathe(f"t{side}", [(0, -0.8), (0.26, -0.8), (0.22, -0.2), (0, -0.2)], sand)
        smooth(t, 30)
        t.location = (cx, 0.05, 0)
        tt = lathe(f"tt{side}", [(0, -0.2), (0.26, -0.2), (0.26, -0.15), (0, -0.15)], sand)
        smooth(tt, 30)
        tt.location = (cx, 0.05, 0)
        parts += [t, tt, *crenels(f"tc{side}", 0.22, -0.09, 6, (0.1, 0.09, 0.12), sand, center=(cx, 0.05))]
        outline(t, 0.025)
    wall = box("wall", (1.3, 0.3, 0.4), sand, loc=(0, 0.12, -0.6), edge=0.04)
    outline(wall, 0.025)
    outline(keep, 0.025)
    door = arch("door", 0.24, 0.34, 0.06, dark, (0, -0.37, -0.8), tilt=-3.5)
    win = arch("win", 0.11, 0.16, 0.05, dark, (0, -0.355, -0.18), tilt=-3.5)
    pole = cylinder("pole", 0.022, 0.5, silver(), loc=(0, 0, 0.5), edge=0)
    flag = slab("flag", [(0, 0), (0.36, -0.1), (0, -0.22)], 0.045, candy("#ff4f8b", rough=0.3, coat=0.8), edge=0.02, segs=3, round_corners=0.02)
    flag.location = (0.02, 0, 0.74)
    star = slab("starfish", star_points(5, 0.16, 0.075), 0.06, candy("#ff7a9c", rough=0.4, coat=0.6), edge=0.025, segs=4, round_corners=0.03)
    star.location = (0.55, -0.62, -0.79)
    star.rotation_euler = (math.radians(-70), 0, math.radians(12))
    group([mound, *parts, wall, door, win, pole, flag, star], rot=(0, 0, -18))


def plinth(name, rx, ry, color="#3ddc84"):
    """A soft oval of ground for a landmark to stand on."""
    ob = lathe(name, chaikin([(0, -1.0), (1.0, -1.0), (1.04, -0.92), (0.96, -0.84), (0, -0.84)], 2), candy(color, rough=0.45, coat=0.4))
    ob.scale = (rx, ry, 1)
    smooth(ob, 50)
    outline(ob, 0.03)
    return ob


@icon
def brickhouse():
    """Brick Lane: a little brick townhouse with a purple roof, lit windows and a mint door."""
    brick = gradient("brick", "#e0533d", "#ff8a5c", lo=-0.85, hi=0.35, rough=0.45, coat=0.5)
    brick_d = candy("#c9432f", rough=0.5, coat=0.4)
    trim = candy("#fff6ef", rough=0.3, coat=0.7)
    roof_m = candy("#7a4fe0", rough=0.3, coat=0.8)
    ground = plinth("ground", 1.0, 0.72)
    body = box("body", (1.2, 0.8, 1.0), brick, loc=(0, 0, -0.34), edge=0.05)
    outline(body, 0.03)
    # Bricks proud of the front wall, staggered row by row.
    bricks = []
    for r in range(7):
        z = -0.78 + r * 0.14
        off = 0.0 if r % 2 else 0.12
        for k in range(-3, 4):
            x = k * 0.24 + off
            if abs(x) > 0.5 or (abs(x) < 0.2 and z < -0.3) or (0.22 < abs(x) < 0.5 and -0.3 < z < 0.05):
                continue
            bricks.append(box(f"br{r}{k}", (0.2, 0.03, 0.1), brick_d, loc=(x, -0.41, z), edge=0.012, segs=2))
    roof = slab("roof", [(-0.74, 0), (0.74, 0), (0, 0.62)], 0.96, roof_m, edge=0.06, segs=5, round_corners=0.04)
    roof.location = (0, 0, 0.14)
    outline(roof, 0.03)
    chimney = box("chimney", (0.18, 0.18, 0.36), brick, loc=(0.4, 0.15, 0.5), edge=0.03)
    outline(chimney, 0.025)
    door = arch("door", 0.3, 0.46, 0.06, candy("#2bd99a", rough=0.3, coat=0.8), (0, -0.42, -0.84))
    knob = sphere("knob", 0.025, gold(), loc=(0.08, -0.46, -0.62))
    windows = []
    for x in (-0.36, 0.36):
        windows.append(box(f"wf{x}", (0.3, 0.05, 0.3), trim, loc=(x, -0.42, -0.12), edge=0.02))
        windows.append(box(f"wg{x}", (0.22, 0.06, 0.22), principled("glow", "#ffd84d", rough=0.2, coat=0.6, emit=0.6), loc=(x, -0.43, -0.12), edge=0.01, segs=2))
        windows.append(box(f"wb{x}", (0.03, 0.07, 0.22), trim, loc=(x, -0.44, -0.12), edge=0.005, segs=1))
    attic = cylinder("attic", 0.12, 0.06, principled("glow", "#ffd84d", rough=0.2, coat=0.6, emit=0.6), loc=(0, -0.49, 0.36), rot=(math.radians(90), 0, 0), edge=0.01)
    attic_rim = torus("atr", 0.12, 0.025, trim, loc=(0, -0.52, 0.36), rot=(math.radians(90), 0, 0))
    step = box("step", (0.44, 0.16, 0.06), trim, loc=(0, -0.48, -0.87), edge=0.02)
    group([ground, body, *bricks, roof, chimney, door, knob, *windows, attic, attic_rim, step], rot=(0, 0, -22))


@icon
def gardengate():
    """Garden Gate: a white arch wound with flowers between two hedges, a picket gate below."""
    white = candy("#fff8f0", rough=0.3, coat=0.7)
    hedge = gradient("hedge", "#03683a", "#18b062", lo=-0.3, hi=0.3, rough=0.5, coat=0.3)
    ground = plinth("ground", 1.06, 0.7, "#a6ec6e")
    parts = []
    for side in (-1, 1):
        h = box(f"hedge{side}", (0.46, 0.5, 0.62), hedge, loc=(side * 0.76, 0.06, -0.53), edge=0.14, segs=6)
        outline(h, 0.025)
        parts.append(h)
        post = cylinder(f"post{side}", 0.08, 1.08, white, loc=(side * 0.44, 0, -0.32), edge=0.02)
        outline(post, 0.02)
        parts.append(post)
    bow = torus("arch", 0.44, 0.08, white, loc=(0, 0, 0.22), rot=(math.radians(90), 0, 0), arc=math.pi)
    outline(bow, 0.02)
    parts.append(bow)
    for k in range(-2, 3):
        x = k * 0.15
        p = box(f"pk{k}", (0.09, 0.04, 0.46), white, loc=(x, 0, -0.6), edge=0.02, segs=3)
        tip = slab(f"pt{k}", [(-0.045, 0), (0.045, 0), (0, 0.07)], 0.04, white, edge=0.01, segs=2)
        tip.location = (x, 0, -0.37)
        parts += [p, tip]
    for z in (-0.72, -0.48):
        parts.append(box(f"rail{z}", (0.78, 0.035, 0.06), white, loc=(0, -0.03, z), edge=0.015, segs=2))
    # Flowers wound around the arch and dotted on the hedges.
    cols = ["#ff5fa2", "#ffd84d", "#ff8a5c", "#c86bff"]
    i = 0
    for a in range(5, 180, 16):
        r = math.radians(a)
        x, z = 0.44 * math.cos(r), 0.22 + 0.44 * math.sin(r)
        parts.append(sphere(f"fl{a}", 0.075 if i % 2 else 0.06, candy(cols[i % 4], rough=0.3, coat=0.8), loc=(x, -0.05, z)))
        if i % 3 == 0:
            leaf = sphere(f"lf{a}", 0.05, candy("#2bd99a", rough=0.4, coat=0.5), loc=(x * 1.12, -0.02, z + 0.02), scale=(1.3, 0.6, 0.8))
            parts.append(leaf)
        i += 1
    for side in (-1, 1):
        for j, (dx, dz) in enumerate([(-0.12, -0.3), (0.1, -0.42), (0.02, -0.62)]):
            parts.append(sphere(f"hf{side}{j}", 0.055, candy(cols[(j + (side > 0)) % 4], rough=0.3, coat=0.8), loc=(side * 0.76 + dx, -0.2, dz)))
    stone = cylinder("stone", 0.16, 0.04, candy("#d9d2f2", rough=0.5, coat=0.3), loc=(0, -0.42, -0.85), edge=0.015)
    stone.scale = (1.3, 0.7, 1)
    group([ground, *parts, stone], rot=(0, 0, -16))


@icon
def glasstowers():
    """Glass Heights: two glassy skyscrapers with bright mullions and a spire, on a city block."""
    ground = plinth("ground", 1.0, 0.72, "#b9c2ff")
    frame = candy("#f4f7ff", rough=0.25, coat=0.8)
    parts = []
    specs = [(-0.3, 0.02, 0.62, 1.75, ("#1f6fe0", "#7fe0ff")), (0.42, -0.08, 0.48, 1.05, ("#7b3fe0", "#ff8ad8"))]
    for i, (x, y, w, h, (c0, c1)) in enumerate(specs):
        z0 = -0.84
        glass = gradient(f"glass{i}", c0, c1, lo=-h / 2, hi=h / 2, rough=0.08, coat=1.0)
        b = box(f"tw{i}", (w, w * 0.8, h), glass, loc=(x, y, z0 + h / 2), edge=0.05)
        outline(b, 0.028)
        parts.append(b)
        # Mullions: bright bands across the front and down it.
        rows = int(h / 0.22)
        for r in range(1, rows):
            parts.append(box(f"mr{i}{r}", (w + 0.01, 0.03, 0.025), frame, loc=(x, y - w * 0.4 - 0.005, z0 + r * h / rows), edge=0.008, segs=1))
        for c in (-1, 1):
            parts.append(box(f"mc{i}{c}", (0.025, 0.03, h - 0.06), frame, loc=(x + c * w / 6, y - w * 0.4 - 0.005, z0 + h / 2), edge=0.008, segs=1))
        cap = box(f"cap{i}", (w + 0.06, w * 0.8 + 0.06, 0.08), frame, loc=(x, y, z0 + h + 0.02), edge=0.025)
        outline(cap, 0.02)
        parts.append(cap)
    spire = tapered("spire", 0.055, 0.018, 0.95, 1.38, candy("#f4f7ff", rough=0.25, coat=0.8), segs=24)
    spire.location = (-0.3, 0.02, 0)
    ball = sphere("beacon", 0.05, principled("beacon", "#ff4f6d", rough=0.2, coat=0.6, emit=1.5), loc=(-0.3, 0.02, 1.42))
    group([ground, *parts, spire, ball], rot=(0, 0, -24))


@icon
def neonsign():
    """Neon Row: a night-time shopfront with a glowing ring-and-star sign and a striped awning."""
    ground = plinth("ground", 1.0, 0.7, "#6a6fc0")
    wall = gradient("nwall", "#2a1366", "#5a2fb0", lo=-0.6, hi=0.6, rough=0.35, coat=0.6)
    body = box("body", (1.3, 0.7, 1.24), wall, loc=(0, 0.05, -0.22), edge=0.05)
    outline(body, 0.03)
    roof = box("roof", (1.38, 0.78, 0.08), candy("#ff4f8b", rough=0.3, coat=0.7), loc=(0, 0.05, 0.42), edge=0.03)
    pink = principled("neonp", "#ff4fd8", rough=0.2, coat=0.3, emit=2.2)
    cyan = principled("neonc", "#3ff0ff", rough=0.2, coat=0.3, emit=2.0)
    ring = torus("ring", 0.3, 0.035, cyan, loc=(0, -0.33, 0.06), rot=(math.radians(90), 0, 0))
    star = slab("star", star_points(5, 0.2, 0.09), 0.05, pink, edge=0.02, segs=3, round_corners=0.02)
    star.location = (0, -0.33, 0.06)
    # Awning: alternating stripes over the shop window.
    stripes = []
    for k in range(7):
        x = -0.6 + k * 0.2
        m = candy("#ff4f8b" if k % 2 == 0 else "#fff6ef", rough=0.3, coat=0.7)
        st = box(f"aw{k}", (0.2, 0.34, 0.035), m, loc=(x, -0.43, -0.3), edge=0.012, segs=2)
        st.rotation_euler = (math.radians(-28), 0, 0)
        lip = cylinder(f"al{k}", 0.1, 0.035, m, loc=(x, -0.585, -0.385), rot=(math.radians(90), 0, 0), edge=0.01, segs=24)
        stripes += [st, lip]
    shop = box("shop", (0.9, 0.05, 0.34), principled("shopglow", "#ffcf4d", rough=0.2, coat=0.5, emit=0.9), loc=(-0.12, -0.31, -0.66), edge=0.02, segs=2)
    door = box("door", (0.22, 0.06, 0.4), candy("#1c0c4a", rough=0.4, coat=0.4), loc=(0.45, -0.31, -0.64), edge=0.02, segs=2)
    windows = [box(f"w{k}", (0.16, 0.05, 0.14), principled("winglow", "#ffd84d", rough=0.2, coat=0.5, emit=0.7), loc=(x, -0.31, 0.3), edge=0.015, segs=2)
               for k, x in enumerate((-0.45, 0.45))]
    mast = cylinder("mast", 0.02, 0.4, silver(), loc=(0.45, 0.05, 0.62), edge=0)
    tip = sphere("tip", 0.045, pink, loc=(0.45, 0.05, 0.84))
    group([ground, body, roof, ring, star, *stripes, shop, door, *windows, mast, tip], rot=(0, 0, -20))


def puff(prefix, blobs, material):
    """A cloud from overlapping spheres: (x, y, z, r) each."""
    out = []
    for i, (x, y, z, r) in enumerate(blobs):
        out.append(sphere(f"{prefix}{i}", r, material, loc=(x, y, z)))
    return out


@icon
def floatisland():
    """Sky Gardens: a floating island of grass on a rocky underside, a round tree and flowers on top."""
    rock = lathe("rock", chaikin([(0, -1.05), (0.25, -0.98), (0.6, -0.62), (0.92, -0.3), (0.98, -0.22), (0, -0.22)], 2), gradient("isl", "#7a4fd0", "#b48cff", lo=-1.0, hi=-0.2, rough=0.55, coat=0.3))
    smooth(rock, 50)
    outline(rock, 0.03)
    grass = lathe("grass", chaikin([(0, -0.24), (1.0, -0.24), (1.04, -0.16), (0.98, -0.08), (0, -0.07)], 2), candy("#4fe07a", rough=0.4, coat=0.5))
    smooth(grass, 50)
    outline(grass, 0.025)
    trunk = cylinder("trunk", 0.07, 0.4, candy("#a0603a", rough=0.5, coat=0.3), loc=(-0.2, 0.1, 0.12), edge=0.02)
    leaves = gradient("leaves", "#18b062", "#7ff07a", lo=-0.35, hi=0.35, rough=0.4, coat=0.6)
    crown = [sphere("c0", 0.34, leaves, loc=(-0.2, 0.1, 0.55)), sphere("c1", 0.24, leaves, loc=(-0.44, 0.08, 0.42)), sphere("c2", 0.24, leaves, loc=(0.04, 0.06, 0.44))]
    for c in crown:
        outline(c, 0.02)
    apples = [sphere(f"ap{i}", 0.045, candy("#ff4f6d", rough=0.3, coat=0.8), loc=loc) for i, loc in enumerate([(-0.3, -0.2, 0.6), (-0.05, -0.15, 0.4), (-0.48, -0.12, 0.36)])]
    cols = ["#ff5fa2", "#ffd84d", "#c86bff", "#ff8a5c"]
    flowers = []
    for i, (x, y) in enumerate([(0.45, -0.35), (0.6, -0.05), (0.3, -0.55), (-0.55, -0.45), (0.75, -0.3)]):
        flowers.append(cylinder(f"st{i}", 0.012, 0.12, candy("#18b062", rough=0.4, coat=0.4), loc=(x, y, -0.02), edge=0))
        flowers.append(sphere(f"fl{i}", 0.055, candy(cols[i % 4], rough=0.3, coat=0.8), loc=(x, y, 0.05)))
    drips = [sphere(f"dr{i}", r, candy("#3ee0d0", rough=0.15, coat=1.0), loc=loc) for i, (loc, r) in enumerate([((0.3, -0.3, -0.72), 0.05), ((-0.35, -0.2, -0.62), 0.035)])]
    group([rock, grass, trunk, *crown, *apples, *flowers, *drips], rot=(0, 0, -16))


@icon
def cloudcastle():
    """Cloud Nine: a little white-and-lilac castle sitting on a big soft cloud."""
    cloud = candy("#ffffff", rough=0.45, coat=0.4)
    blobs = puff("cl", [(0, 0, -0.62, 0.42), (-0.5, 0.05, -0.7, 0.32), (0.52, 0.0, -0.7, 0.34), (-0.86, 0.1, -0.78, 0.22), (0.88, 0.08, -0.8, 0.2), (0.2, -0.22, -0.74, 0.3), (-0.25, -0.2, -0.76, 0.28)], cloud)
    for b in blobs:
        outline(b, 0.022)
    wall_m = gradient("ccw", "#c9b6ff", "#fff6ff", lo=-0.5, hi=0.6, rough=0.3, coat=0.8)
    roof_m = candy("#8f63ff", rough=0.25, coat=0.9)
    keep = tapered("keep", 0.26, 0.24, -0.45, 0.45, wall_m)
    outline(keep, 0.022)
    cone = tapered("cone", 0.32, 0.0, 0.45, 0.95, roof_m, segs=48)
    outline(cone, 0.022)
    parts = [keep, cone]
    for side in (-1, 1):
        cx = side * 0.46
        t = lathe(f"t{side}", [(0, -0.5), (0.17, -0.5), (0.16, 0.05), (0, 0.05)], wall_m)
        smooth(t, 30)
        t.location = (cx, 0.05, 0)
        c = lathe(f"c{side}", [(0, 0.05), (0.22, 0.05), (0, 0.4)], roof_m)
        smooth(c, 30)
        c.location = (cx, 0.05, 0)
        outline(t, 0.02)
        outline(c, 0.02)
        parts += [t, c]
    wall = box("wall", (0.9, 0.24, 0.4), wall_m, loc=(0, 0.1, -0.32), edge=0.04)
    door = arch("door", 0.18, 0.28, 0.05, candy("#ff8ad8", rough=0.3, coat=0.8), (0, -0.26, -0.47), tilt=-1.2)
    win = arch("win", 0.09, 0.14, 0.04, principled("ccglow", "#ffd84d", rough=0.2, coat=0.5, emit=0.8), (0, -0.25, 0.12), tilt=-1.2)
    pole = cylinder("pole", 0.018, 0.3, silver(), loc=(0, 0, 1.05), edge=0)
    flag = slab("flag", [(0, 0), (0.26, -0.07), (0, -0.15)], 0.04, candy("#ffd84d", rough=0.3, coat=0.8), edge=0.015, segs=3, round_corners=0.015)
    flag.location = (0.015, 0, 1.19)
    sparkle_m = principled("ccsp", "#ffe27a", rough=0.2, coat=0.6, emit=0.6)
    sparkles = []
    for i, (x, z, r) in enumerate([(-0.78, 0.35, 0.12), (0.8, 0.55, 0.09)]):
        sp = slab(f"sp{i}", chaikin(star_points(4, r, r * 0.3), 1), 0.04, sparkle_m, edge=0.012, segs=2)
        sp.location = (x, 0, z)
        sparkles.append(sp)
    group([*blobs, *parts, wall, door, win, pole, flag, *sparkles], rot=(0, 0, -14))


@icon
def starspire():
    """Starlight Spire: a slender night-blue tower, windows lit, a glowing star on its point."""
    ground = plinth("ground", 0.86, 0.62, "#3a3fa8")
    wall = gradient("spw", "#1d2a8f", "#5a6cff", lo=-0.85, hi=0.55, rough=0.3, coat=0.8)
    trim = candy("#ffd84d", rough=0.25, coat=0.8)
    tower = tapered("tower", 0.36, 0.26, -0.86, 0.5, wall)
    outline(tower, 0.025)
    bands = [torus(f"band{i}", r, 0.03, trim, loc=(0, 0, z)) for i, (r, z) in enumerate([(0.345, -0.45), (0.3, 0.05), (0.265, 0.48)])]
    roof = tapered("roof", 0.34, 0.0, 0.5, 1.12, gradient("spr", "#7a3fe0", "#c08bff", lo=0.5, hi=1.1, rough=0.25, coat=0.9), segs=48)
    outline(roof, 0.025)
    glow = principled("spglow", "#ffe27a", rough=0.2, coat=0.5, emit=1.4)
    star = slab("star", star_points(5, 0.24, 0.11), 0.1, glow, edge=0.035, segs=5, round_corners=0.03)
    star.location = (0, 0, 1.36)
    outline(star, 0.02)
    windows = [arch(f"w{i}", 0.1, 0.17, 0.05, principled("spwin", "#ffcf4d", rough=0.2, coat=0.5, emit=0.8), (0, -0.33 + i * 0.035, z), tilt=-4) for i, z in enumerate([-0.32, 0.12])]
    door = arch("door", 0.18, 0.28, 0.05, candy("#140c4a", rough=0.4, coat=0.4), (0, -0.37, -0.86), tilt=-4)
    sparkles = []
    for i, (x, z, r) in enumerate([(-0.7, 0.9, 0.13), (0.68, 0.55, 0.1), (0.55, 1.25, 0.07), (-0.6, 0.25, 0.07)]):
        sp = slab(f"sp{i}", chaikin(star_points(4, r, r * 0.3), 1), 0.04, glow, edge=0.012, segs=2)
        sp.location = (x, 0, z)
        sparkles.append(sp)
    moon = slab("moon", chaikin([(math.cos(math.radians(a)) * 0.2, math.sin(math.radians(a)) * 0.2) for a in range(40, 330, 20)] + [(math.cos(math.radians(a)) * 0.13 + 0.08, math.sin(math.radians(a)) * 0.13) for a in range(320, 40, -20)], 1), 0.06, candy("#fff2b0", rough=0.3, coat=0.7), edge=0.02, segs=3)
    moon.location = (-0.72, 0.1, 0.55)
    group([ground, tower, *bands, roof, star, *windows, door, *sparkles], rot=(0, 0, -14))


def snowy_mountain(name, r, h, low, high, loc, **kw):
    """A smooth mountain with a wavy snow cap (as in the peak icon), coloured low to high."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=r, radius2=0.04, depth=h)
    m = from_bm(name, bm, gradient(name, low, high, lo=-h / 2, hi=h / 2, **kw))
    m.location = (loc[0], loc[1], loc[2] + h / 2)
    bevel(m, 0.06, 4, 30)
    smooth(m, 50)
    outline(m, 0.03)
    snow_h = h * 0.34
    cap_r = r * 0.34 + 0.03
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=cap_r, radius2=0.05, depth=snow_h)
    slope = r / h
    for v in bm.verts:
        if v.co.z < 0:
            a = math.atan2(v.co.y, v.co.x)
            v.co.z -= 0.07 + 0.08 * math.sin(a * 7)
            rad = slope * (snow_h / 2 - v.co.z) * 1.05 + 0.03
            v.co.x, v.co.y = rad * math.cos(a), rad * math.sin(a)
    sn = from_bm(name + "snow", bm, candy("#ffffff", rough=0.3, coat=0.7))
    sn.location = (loc[0], loc[1], loc[2] + h - snow_h / 2 + 0.01)
    bevel(sn, 0.04, 4, 30)
    smooth(sn, 50)
    return [m, sn]


@icon
def goldpeak():
    """Golden Summit: three golden mountains with snowy caps, a flag on the top and coins at the foot."""
    ground = plinth("ground", 1.04, 0.72, "#ffcf5a")
    gk = dict(rough=0.2, metal=0.35, coat=0.9)
    parts = [
        *snowy_mountain("big", 0.78, 1.8, "#ff8a1f", "#ffe066", (0.0, 0.1, -0.86), **gk),
        *snowy_mountain("left", 0.52, 1.1, "#ff9a2e", "#ffd84d", (-0.66, 0.22, -0.86), **gk),
        *snowy_mountain("right", 0.56, 1.25, "#ff7a2e", "#ffcf4d", (0.66, 0.18, -0.86), **gk),
    ]
    pole = cylinder("pole", 0.022, 0.42, silver(), loc=(0.0, 0.1, 1.12), edge=0)
    flag = slab("flag", [(0, 0), (0.34, -0.09), (0, -0.2)], 0.045, candy("#ff4f8b", rough=0.3, coat=0.8), edge=0.02, segs=3, round_corners=0.02)
    flag.location = (0.02, 0.1, 1.32)
    outline(flag, 0.018)
    coins = []
    for i, (x, y, z, rx) in enumerate([(0.42, -0.52, -0.8, 70), (0.62, -0.42, -0.79, 62), (-0.5, -0.52, -0.8, 75)]):
        coins.append(cylinder(f"coin{i}", 0.12, 0.045, gold(), loc=(x, y, z), rot=(math.radians(rx), 0, math.radians(20 * i)), edge=0.012, segs=32))
    group([ground, *parts, pole, flag, *coins], rot=(0, 0, -10))


@icon
def sailboat():
    """A little candy sailboat for Harbor Lights' stretch of the map."""
    hull_pts = chaikin([(-0.85, 0.0), (0.95, 0.0), (0.62, -0.42), (-0.6, -0.42)], 2)
    hull = slab("hull", hull_pts, 0.5, gradient("hull", "#e0245a", "#ff5f8f", lo=-0.42, hi=0.0, rough=0.25, coat=0.9), edge=0.1, segs=6)
    hull.location = (0, 0, -0.35)
    outline(hull, 0.03)
    deck = box("deck", (1.5, 0.36, 0.05), candy("#fff6ef", rough=0.3, coat=0.7), loc=(0.05, 0, -0.33), edge=0.02)
    stripe = box("stripe", (1.62, 0.52, 0.05), candy("#fff6ef", rough=0.3, coat=0.7), loc=(0.05, 0, -0.5), edge=0.02)
    mast = cylinder("mast", 0.035, 1.5, candy("#a0603a", rough=0.5, coat=0.3), loc=(0.0, 0, 0.38), edge=0.01)
    sail = slab("sail", chaikin([(0.06, 1.05), (0.06, -0.22), (0.78, -0.22)], 1), 0.05, candy("#ffffff", rough=0.35, coat=0.6), edge=0.025, segs=3, round_corners=0.03)
    sail.location = (0, 0, 0.0)
    outline(sail, 0.025)
    jib = slab("jib", chaikin([(-0.06, 0.9), (-0.06, -0.18), (-0.62, -0.18)], 1), 0.05, candy("#3ee0d0", rough=0.3, coat=0.7), edge=0.025, segs=3, round_corners=0.03)
    outline(jib, 0.025)
    flag = slab("flag", [(0, 0), (0.24, -0.06), (0, -0.13)], 0.035, candy("#ffd84d", rough=0.3, coat=0.8), edge=0.012, segs=2)
    flag.location = (0.02, 0, 1.16)
    waves = [torus(f"wv{i}", 0.16, 0.045, candy("#3ee0d0", rough=0.2, coat=0.9), loc=(x, 0.05, -0.72), rot=(math.radians(90), 0, 0), arc=math.pi) for i, x in enumerate((-0.6, -0.27, 0.06, 0.39, 0.72))]
    group([hull, deck, stripe, mast, sail, jib, flag, *waves], rot=(-8, 0, -14))


@icon
def pail():
    """A sand pail with a spade, for Sandbox Square's stretch of the map."""
    body = tapered("pail", 0.42, 0.56, -0.7, 0.25, gradient("pailm", "#18a3e0", "#58d0ff", lo=-0.7, hi=0.25, rough=0.25, coat=0.9))
    outline(body, 0.03)
    rim = torus("rim", 0.56, 0.05, candy("#18a3e0", rough=0.25, coat=0.9), loc=(0, 0, 0.25))
    band = torus("band", 0.5, 0.04, candy("#ffd84d", rough=0.25, coat=0.9), loc=(0, 0, -0.2))
    sand = lathe("sandtop", chaikin([(0, 0.42), (0.3, 0.38), (0.52, 0.27), (0.52, 0.2), (0, 0.2)], 2), candy("#ffcf6e", rough=0.6, coat=0.2))
    smooth(sand, 50)
    handle = torus("handle", 0.56, 0.03, silver(), loc=(0, 0, 0.25), rot=(math.radians(90), 0, 0), arc=math.pi)
    shaft = cylinder("shaft", 0.035, 0.9, candy("#ff5fa2", rough=0.3, coat=0.8), loc=(0.3, 0.05, 0.62), rot=(0, math.radians(-24), 0), edge=0.01)
    blade = slab("blade", chaikin([(-0.15, 0.1), (0.15, 0.1), (0.13, -0.16), (0, -0.26), (-0.13, -0.16)], 2), 0.05, candy("#ff5fa2", rough=0.3, coat=0.8), edge=0.02, segs=3)
    blade.location = (0.12, 0.05, 0.25)
    blade.rotation_euler = (0, math.radians(-24), 0)
    star = slab("star", star_points(5, 0.17, 0.08), 0.04, candy("#ffffff", rough=0.3, coat=0.7), edge=0.015, segs=3, round_corners=0.02)
    star.location = (0, -0.5, -0.24)
    star.rotation_euler = (math.radians(-8), 0, 0)
    group([body, rim, band, sand, handle, shaft, blade, star], rot=(0, 0, -18))


@icon
def balloon():
    """A hot-air balloon drifting over Sky Gardens and Cloud Nine."""
    env = lathe("env", chaikin([(0, -0.45), (0.25, -0.38), (0.58, -0.05), (0.7, 0.35), (0.62, 0.72), (0.36, 0.95), (0, 1.0)], 3), candy("#ff5fa2", rough=0.25, coat=0.9), segs=12)
    smooth(env, 60)
    outline(env, 0.03)
    # Stripes: thinner gores of another colour laid over every other panel.
    gores = []
    for k in range(6):
        g = lathe(f"g{k}", chaikin([(0, -0.46), (0.255, -0.385), (0.59, -0.05), (0.71, 0.35), (0.63, 0.72), (0.365, 0.955), (0, 1.005)], 3), candy("#ffd84d", rough=0.25, coat=0.9), segs=48)
        bm = bmesh.new()
        bm.from_mesh(g.data)
        a0 = math.radians(k * 60)
        cut = [v for v in bm.verts if math.cos(math.atan2(v.co.y, v.co.x) - a0) < math.cos(math.radians(12)) and (v.co.x ** 2 + v.co.y ** 2) > 1e-6]
        bmesh.ops.delete(bm, geom=cut, context="VERTS")
        bm.to_mesh(g.data)
        bm.free()
        smooth(g, 60)
        gores.append(g)
    basket = box("basket", (0.3, 0.3, 0.24), candy("#c8743a", rough=0.5, coat=0.3), loc=(0, 0, -0.85), edge=0.04)
    outline(basket, 0.025)
    ropes = [cylinder(f"r{i}", 0.012, 0.42, candy("#7a4a2a", rough=0.6, coat=0), loc=(x * 0.15, y * 0.15, -0.58), rot=(math.radians(-y * 14), math.radians(x * 14), 0), edge=0) for i, (x, y) in enumerate([(1, 1), (-1, 1), (1, -1), (-1, -1)])]
    group([env, *gores, basket, *ropes], rot=(0, 0, -10))


def buddy_model(mood):
    """Brix, the tower's builder: a letter tile with a face, a hard hat and stubby arms.

    mood: "wave" (hi there), "cheer" (both arms up, happy squint) or "sad" (droopy, sweat drop).
    """
    obs = []
    body = box("body", (1.3, 0.95, 1.22), gradient("bodym", "#12c995", "#4ff0c4", lo=-0.61, hi=0.61, rough=0.22, coat=0.9), edge=0.28, segs=8)
    outline(body, 0.035)
    obs.append(body)
    # A lighter face plate, like a tile's top.
    plate = box("plate", (1.06, 0.1, 0.98), candy("#8ff7da", rough=0.25, coat=0.8), loc=(0, -0.44, 0.0), edge=0.045, segs=6)
    obs.append(plate)
    ink = candy("#24163f", rough=0.2, coat=0.9)
    white = principled("eyeshine", "#ffffff", rough=0.2, coat=0.5, emit=0.6)
    fy = -0.51
    if mood == "cheer":
        # Happy squint: little upside-down arcs.
        for x in (-0.25, 0.25):
            obs.append(torus(f"eye{x}", 0.11, 0.035, ink, loc=(x, fy - 0.01, 0.1), rot=(math.radians(90), 0, 0), arc=math.pi))
    else:
        dz = 0.08 if mood == "wave" else 0.03
        for x in (-0.25, 0.25):
            e = sphere(f"eye{x}", 0.115, ink, loc=(x, fy, dz), scale=(1, 0.45, 1.25))
            obs.append(e)
            obs.append(sphere(f"shine{x}", 0.04, white, loc=(x + 0.035, fy - 0.06, dz + 0.06), scale=(1, 0.5, 1)))
        if mood == "sad":
            for x in (-0.25, 0.25):
                brow = cylinder(f"brow{x}", 0.022, 0.17, ink, loc=(x, fy - 0.01, 0.26), rot=(0, math.radians(90 + (-24 if x < 0 else 24)), 0), edge=0.01, segs=16)
                obs.append(brow)
    for x in (-0.38, 0.38):
        obs.append(sphere(f"cheek{x}", 0.09, candy("#ff7ab6", rough=0.4, coat=0.3), loc=(x, fy + 0.02, -0.13), scale=(1, 0.3, 0.6)))
    if mood == "sad":
        obs.append(torus("mouth", 0.09, 0.028, ink, loc=(0, fy - 0.01, -0.26), rot=(math.radians(90), 0, 0), arc=math.pi))
        drop = lathe("drop", chaikin([(0, 0.16), (0.03, 0.1), (0.075, 0.02), (0.07, -0.04), (0.035, -0.075), (0, -0.08)], 2), candy("#7fd4ff", rough=0.1, coat=1.0))
        drop.location = (0.56, fy + 0.05, 0.42)
        smooth(drop, 60)
        obs.append(drop)
    elif mood == "cheer":
        mouth = lathe("mouth", chaikin([(0, 0.0), (0.16, 0.0), (0.13, -0.08), (0.06, -0.13), (0, -0.14)], 2), candy("#c42f74", rough=0.3, coat=0.6))
        mouth.scale = (1, 0.25, 1)
        mouth.location = (0, fy + 0.02, -0.14)
        obs.append(mouth)
    else:
        obs.append(torus("mouth", 0.1, 0.028, ink, loc=(0, fy - 0.01, -0.08), rot=(math.radians(-90), 0, 0), arc=math.pi))
    # Hard hat: a yellow dome with a brim and a ridge.
    hatm = gradient("hatm", "#ffb21e", "#ffe36b", lo=0.0, hi=0.42, rough=0.2, coat=1.0)
    dome = lathe("dome", chaikin([(0, 0.42), (0.3, 0.38), (0.48, 0.2), (0.52, 0.0), (0, 0.0)], 2), hatm)
    smooth(dome, 60)
    brim = cylinder("brim", 0.66, 0.07, candy("#ffc935", rough=0.2, coat=1.0), loc=(0, -0.06, 0.0), edge=0.03)
    brim.scale = (1, 1.02, 1)
    ridge = torus("ridge", 0.5, 0.045, candy("#ff8a3d", rough=0.25, coat=1.0), loc=(0, 0, 0.09))
    knob = sphere("knob", 0.1, candy("#ffc935", rough=0.2, coat=1.0), loc=(0, 0, 0.41), scale=(1, 1, 0.7))
    hat = group([dome, brim, ridge, knob], rot=(0, -6 if mood != "sad" else 4, 0), loc=(0.04, 0.02, 0.69))
    for o in (dome, brim, ridge):
        outline(o, 0.03)
    obs.append(hat)
    # Arms: round-ended stubs; angles per mood (degrees from hanging straight down).
    arm_m = candy("#12c995", rough=0.22, coat=0.9)
    angles = {"wave": (-25, 150), "cheer": (-145, 145), "sad": (-12, 12)}[mood]
    for side, ang in zip((-1, 1), angles):
        a = math.radians(ang)
        cx, cz = side * 0.66, -0.1
        L = 0.42
        ex, ez = cx + side * abs(math.sin(a)) * L * 0.5, cz - math.cos(a) * L * 0.5
        arm = cylinder(f"arm{side}", 0.1, L, arm_m, loc=(ex, -0.02, ez), rot=(0, -side * abs(a) if True else 0, 0), edge=0.045, segs=32)
        outline(arm, 0.03)
        hx, hz = cx + side * abs(math.sin(a)) * L, cz - math.cos(a) * L
        hand = sphere(f"hand{side}", 0.13, arm_m, loc=(hx, -0.02, hz))
        outline(hand, 0.03)
        obs += [arm, hand]
    for x in (-0.3, 0.3):
        foot = sphere(f"foot{x}", 0.18, candy("#7d5ae0", rough=0.3, coat=0.8), loc=(x, -0.06, -0.66), scale=(1.1, 1.3, 0.6))
        outline(foot, 0.03)
        obs.append(foot)
    return obs


@icon
def buddy():
    group(buddy_model("wave"), rot=(-4, 0, -12))


@icon
def buddy_cheer():
    group(buddy_model("cheer"), rot=(-4, 0, 8))


@icon
def buddy_sad():
    group(buddy_model("sad"), rot=(-4, 0, -6))


@icon
def trophy():
    """A candy-gold cup with a white star, on a violet plinth."""
    g = gradient("tc", "#ff9500", "#ffe03a", axis="Z", lo=-0.2, hi=1.15, rough=0.2, metal=0.35, coat=0.9)
    trim = gradient("tt", "#ffaa1f", "#ffe98a", axis="Z", lo=-0.6, hi=1.2, rough=0.16, metal=0.45, coat=0.9)
    # A smooth bowl: the profile is sampled from a curve so the lathe has no facets.
    prof = [(0.0, 0.42)]
    for k in range(25):
        t = k / 24
        prof.append((0.08 + 0.62 * math.sin(t * math.pi / 2) ** 0.9, 0.05 + 1.05 * t ** 1.25))
    prof += [(0.71, 1.12), (0.64, 1.12), (0.6, 1.0), (0.0, 0.62)]
    cup = lathe("cup", prof, g, segs=96)
    smooth(cup, 60)
    outline(cup, 0.03)
    lip = torus("lip", 0.68, 0.05, trim, loc=(0, 0, 1.12))
    stem = lathe("stem", [(0.0, -0.32), (0.12, -0.32), (0.08, -0.2), (0.065, -0.02), (0.13, 0.04), (0.1, 0.1), (0.0, 0.1)], g, segs=64)
    collar = cylinder("collar", 0.3, 0.1, trim, loc=(0, 0, -0.36), edge=0.04)
    outline(collar, 0.02)
    base = box("base", (0.8, 0.56, 0.24), gradient("tb", "#6a2fd6", "#9a6cff", axis="Z", lo=-0.12, hi=0.12, rough=0.3, coat=0.8), loc=(0, 0, -0.53), edge=0.07)
    outline(base, 0.03)
    h1 = torus("h1", 0.27, 0.065, g, loc=(-0.66, 0, 0.74), arc=math.pi * 1.1)
    h1.rotation_euler = (math.radians(90), math.radians(-81), 0)
    h2 = torus("h2", 0.27, 0.065, g, loc=(0.66, 0, 0.74), arc=math.pi * 1.1)
    h2.rotation_euler = (math.radians(90), math.radians(99), 0)
    for h in (h1, h2):
        outline(h, 0.02)
    st = slab("st", star_points(5, 0.3, 0.14), 0.08, candy("#ffffff", rough=0.2, coat=0.8), edge=0.03, segs=4)
    st.location = (0, -0.63, 0.72)
    st.rotation_euler = (math.radians(-12), 0, 0)
    outline(st, 0.02)
    group([cup, lip, stem, collar, base, h1, h2, st], rot=(6, 0, 0), loc=(0, 0, -0.3))


@icon
def crown():
    """A candy-gold crown with eight points, pearls on the tips and jewels round the band."""
    body_m = gradient("cr", "#ff9500", "#ffe03a", axis="Z", lo=-0.4, hi=0.6, rough=0.22, metal=0.35, coat=0.9)
    trim_m = gradient("ct", "#ffb21f", "#ffe98a", axis="Z", lo=-0.45, hi=0.1, rough=0.16, metal=0.45, coat=0.9)
    # The crown wall: a ring whose top edge rises into eight points.
    bm = bmesh.new()
    segs, points = 192, 8
    bottom, top = [], []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        f = (i * points / segs) % 1.0
        h = (1 - abs(2 * f - 1)) ** 1.35
        x, y = 0.74 * math.sin(a), -0.74 * math.cos(a)
        bottom.append(bm.verts.new((x, y, -0.36)))
        top.append(bm.verts.new((x, y, 0.06 + 0.5 * h)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((bottom[i], bottom[j], top[j], top[i]))
    wall = from_bm("wall", bm, body_m)
    sol = wall.modifiers.new("thick", "SOLIDIFY")
    sol.thickness = 0.07
    sol.offset = 0
    bevel(wall, 0.02, 3, 50)
    smooth(wall, 50)
    outline(wall, 0.022)
    parts = [wall]
    # A rounded rim round the bottom.
    rim = torus("rim", 0.75, 0.065, trim_m, loc=(0, 0, -0.36))
    outline(rim, 0.02)
    parts.append(rim)
    for k in range(points):
        a = 2 * math.pi * (k + 0.5) / points
        parts.append(sphere(f"pearl{k}", 0.075, candy("#fff4e0", rough=0.12, coat=1.0), loc=(0.74 * math.sin(a), -0.74 * math.cos(a), 0.6)))
    # Jewels set in the band, the big ruby at the front.
    for k, (ang, col, r) in enumerate([(0, "#ff2e63", 0.12), (-0.62, "#2f9bff", 0.085), (0.62, "#2f9bff", 0.085), (-1.2, "#2bd99f", 0.07), (1.2, "#2bd99f", 0.07)]):
        g = sphere(f"jewel{k}", r, principled("jw" + col, col, rough=0.05, coat=1.0, emit=0.15), loc=(0.79 * math.sin(ang), -0.79 * math.cos(ang), -0.15), scale=(1, 0.55, 1))
        g.rotation_euler = (0, 0, ang)
        outline(g, 0.015)
        parts.append(g)
    group(parts, rot=(10, 0, 0))


@icon
def bulb():
    """The Letter power-up: a glowing candy bulb, warm at the neck, on a pale screw base."""
    glass = gradient("bulbglass", "#ffa51f", "#fff27a", lo=0.15, hi=1.15, rough=0.12, coat=1.0, emit=0.35)
    # A smooth profile: a round dome, then an S-curve down into the neck.
    prof = []
    for i in range(25):
        t = math.radians(118 * i / 24)
        prof.append((0.62 * math.sin(t), 0.66 + 0.56 * math.cos(t)))
    r0, z0 = prof[-1]
    for i in range(1, 13):
        u = i / 12
        e = (1 - math.cos(math.pi * u)) / 2
        prof.append((r0 + (0.32 - r0) * e, z0 + (0.05 - z0) * u))
    prof.append((0.0, 0.05))
    globe = lathe("globe", prof, glass, segs=96)
    base = lathe(
        "base",
        [(0.0, -0.45), (0.12, -0.45), (0.22, -0.35), (0.3, -0.3), (0.33, -0.24), (0.3, -0.18), (0.33, -0.12), (0.3, -0.06), (0.33, 0.0), (0.33, 0.08), (0.0, 0.08)],
        candy("#cfd5ea", rough=0.3, coat=0.7),
    )
    tip = cylinder("tip", 0.13, 0.08, candy("#4a2a8a", rough=0.4, coat=0.3), loc=(0, 0, -0.47), edge=0.03)
    outline(globe, 0.035)
    outline(base, 0.03)
    # Highlights on the glass, front-left.
    shine = principled("shine", "#ffffff", rough=0.2, coat=0.0, emit=2.0)
    streaks = [
        place(sphere("s1", 1.0, shine, scale=(0.07, 0.02, 0.2)), (-0.33, -0.53, 0.86), (0, 0, -30)),
        place(sphere("s2", 1.0, shine, scale=(0.05, 0.02, 0.05)), (-0.42, -0.45, 0.58), (0, 0, -36)),
    ]
    group([globe, base, tip, *streaks], rot=(0, 0, 0), loc=(0, 0, -0.4))


@icon
def broom():
    handle = cylinder("handle", 0.07, 1.7, candy("#c8743a", rough=0.4, coat=0.4), loc=(0, 0, 0.55), edge=0.02)
    straw = lathe(
        "straw",
        [(0.0, 0.0), (0.18, 0.0), (0.3, -0.2), (0.42, -0.55), (0.5, -0.85), (0.48, -0.9), (0.0, -0.9)],
        candy("#ffc94a", rough=0.45, coat=0.3),
        segs=48,
    )
    straw.scale = (1, 0.55, 1)
    band = cylinder("band", 0.2, 0.12, candy("#ff4d6d", rough=0.25, coat=0.8), loc=(0, 0, -0.05), edge=0.02)
    band.scale = (1, 0.7, 1)
    outline(straw, 0.03)
    group([handle, straw, band], rot=(0, -32, 0))


@icon
def tower():
    colors = ["#2be0ae", "#ffd84d", "#ffab2e", "#ff5fa2"]
    parts = []
    z = -0.9
    for i, c in enumerate(colors):
        w = 1.5 - i * 0.18
        h = 0.36
        f = box(f"f{i}", (w, 0.62, h), candy(c, rough=0.24, coat=0.9), loc=((0.06 if i % 2 else -0.06), 0, z + h / 2), edge=0.08)
        outline(f, 0.03)
        parts.append(f)
        # Windows: little light tiles across the front.
        n = 3 if i < 2 else 2
        for k in range(n):
            x = (k - (n - 1) / 2) * 0.34 + (0.06 if i % 2 else -0.06)
            parts.append(box(f"w{i}{k}", (0.2, 0.06, 0.18), candy("#fff7ec", rough=0.2, coat=0.6), loc=(x, -0.31, z + h / 2), edge=0.03, segs=3))
        z += h + 0.03
    pole = cylinder("pole", 0.03, 0.6, silver(), loc=(0, 0, z + 0.28), edge=0)
    flag = slab("flag", [(0, 0), (0.42, -0.12), (0, -0.26)], 0.05, candy("#ff3d6e", rough=0.3, coat=0.7), edge=0.02, segs=3, round_corners=0.02)
    flag.location = (0.02, 0, z + 0.56)
    ground = box("ground", (1.9, 0.8, 0.16), candy("#3ddc84", rough=0.35, coat=0.5), loc=(0, 0, -0.98), edge=0.07)
    outline(ground, 0.03)
    group(parts + [pole, flag, ground], rot=(0, 0, -16))


@icon
def skyclimb():
    """Sky Climb: a tall candy tower rising through a cloud, a gold star on the roof."""
    colors = ["#2be0ae", "#ffd84d", "#ffab2e", "#ff5fa2", "#b99cff", "#7fd4ff", "#2be0ae"]
    parts = []
    z = -1.02
    for i, c in enumerate(colors):
        w = 0.98 - i * 0.07
        h = 0.25
        x = 0.05 if i % 2 else -0.05
        f = box(f"f{i}", (w, 0.5, h), candy(c, rough=0.24, coat=0.9), loc=(x, 0, z + h / 2), edge=0.07)
        outline(f, 0.026)
        parts.append(f)
        n = 3 if w > 0.75 else 2
        for k in range(n):
            wx = x + (k - (n - 1) / 2) * 0.22
            parts.append(box(f"w{i}{k}", (0.12, 0.05, 0.11), candy("#fff7ec", rough=0.2, coat=0.6), loc=(wx, -0.25, z + h / 2), edge=0.025, segs=3))
        z += h + 0.022
    # A band of cloud around the middle: the top floors are above the sky.
    cloud = candy("#ffffff", rough=0.45, coat=0.4)
    cz = -0.12
    blobs = puff("cc", [(-0.62, -0.28, cz, 0.2), (-0.36, -0.36, cz - 0.06, 0.17), (0.38, -0.36, cz - 0.05, 0.18), (0.64, -0.26, cz + 0.02, 0.21), (0.88, -0.16, cz - 0.08, 0.14), (-0.86, -0.16, cz - 0.07, 0.14)], cloud)
    blobs += puff("cs", [(-0.78, -0.1, 0.62, 0.13), (-0.6, -0.12, 0.6, 0.1), (-0.94, -0.08, 0.58, 0.09)], cloud)
    for b in blobs:
        outline(b, 0.02)
    star = slab("star", star_points(5, 0.3, 0.155, 90), 0.12, candy("#ffd02e", rough=0.2, coat=0.9), edge=0.05, segs=6, round_corners=0.03)
    outline(star, 0.025)
    star_up = empty("starg", [star], loc=(0, -0.05, z + 0.3), rot=(0, 0, 10))
    sparks = [sphere(f"sp{i}", r, candy("#ffe066", rough=0.2, coat=0.9, emit=0.6), loc=loc) for i, (loc, r) in enumerate([((0.5, -0.2, 0.95), 0.05), ((0.68, -0.2, 0.72), 0.035)])]
    group(parts + blobs + [star_up] + sparks, rot=(0, 0, -14))


@icon
def city():
    parts = []
    specs = [(-0.62, 1.0, "#7fd4ff"), (0.0, 1.55, "#9b6bff"), (0.6, 1.2, "#ff5fa2")]
    for i, (x, h, c) in enumerate(specs):
        w = 0.5 if i != 1 else 0.58
        b = box(f"b{i}", (w, 0.5, h), candy(c, rough=0.24, coat=0.9), loc=(x, 0.0 if i == 1 else 0.08, -0.8 + h / 2), edge=0.06)
        outline(b, 0.03)
        parts.append(b)
        rows = int(h / 0.28)
        for r in range(rows):
            for k in (-1, 1):
                parts.append(
                    box(
                        f"w{i}{r}{k}",
                        (0.12, 0.05, 0.12),
                        candy("#fff4b0", rough=0.2, coat=0.5, emit=0.3),
                        loc=(x + k * w * 0.22, -0.26 + (0.08 if i != 1 else 0), -0.8 + 0.22 + r * 0.28),
                        edge=0.02,
                        segs=2,
                    )
                )
    parts.append(cylinder("ant", 0.025, 0.35, silver(), loc=(0, 0, 0.92), edge=0))
    parts.append(sphere("tip", 0.06, candy("#ff3d6e", emit=0.6), loc=(0, 0, 1.1)))
    ground = box("ground", (1.95, 0.75, 0.14), candy("#3ddc84", rough=0.35, coat=0.5), loc=(0, 0, -0.86), edge=0.06)
    outline(ground, 0.03)
    group(parts + [ground], rot=(0, 0, -14))


@icon
def medal():
    # Two satin ribbons in a V behind the medal (matte, so they keep their colour under the lights).
    ribbon_l = slab("rl", [(-0.55, 1.1), (-0.15, 1.1), (0.15, 0.1), (-0.2, 0.1)], 0.08, gradient("rbl", "#1f4fd8", "#4f86ff", axis="Z", lo=0.1, hi=1.1, rough=0.6, coat=0.0), edge=0.02, segs=3)
    ribbon_r = slab("rr", [(0.15, 1.1), (0.55, 1.1), (0.2, 0.1), (-0.15, 0.1)], 0.08, gradient("rbr", "#e0245a", "#ff5f8f", axis="Z", lo=0.1, hi=1.1, rough=0.6, coat=0.0), edge=0.02, segs=3)
    ribbon_l.location.y = 0.16
    ribbon_r.location.y = 0.08
    outline(ribbon_l, 0.025)
    outline(ribbon_r, 0.025)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=96, radius1=0.62, radius2=0.62, depth=0.18)
    tops = [f for f in bm.faces if abs(f.normal.z) > 0.9]
    bmesh.ops.inset_individual(bm, faces=tops, thickness=0.1, depth=-0.03)
    disc = from_bm("disc", bm, gold())
    disc.rotation_euler = (math.radians(90), 0, 0)
    disc.location = (0, 0, -0.3)
    bevel(disc, 0.03, 4, 30)
    smooth(disc, 12)
    st = slab("st", star_points(5, 0.32, 0.15), 0.08, principled("goldhi", "#ffd36b", rough=0.15, metal=1.0, coat=0.6), edge=0.03, segs=4)
    st.location = (0, -0.1, -0.3)
    outline(disc, 0.035)
    group([ribbon_l, ribbon_r, disc, st], rot=(-20, 0, -10))


@icon
def bag():
    body = slab("bag", [(-0.72, 0.45), (0.72, 0.45), (0.85, -0.9), (-0.85, -0.9)], 0.55, candy("#ff5fa2", rough=0.25, coat=0.85), edge=0.1, segs=6)
    flap = box("flap", (1.5, 0.58, 0.14), candy("#ff86bd", rough=0.25, coat=0.85), loc=(0, 0, 0.45), edge=0.05)
    handle = torus("handle", 0.38, 0.07, candy("#ffd84d", rough=0.25, coat=0.8), loc=(0, 0, 0.52), rot=(math.radians(90), 0, 0), arc=math.pi)
    st = slab("st", star_points(5, 0.3, 0.14), 0.12, candy("#ffd84d", rough=0.2, coat=0.9), edge=0.04, segs=5)
    st.location = (0, -0.3, -0.22)
    outline(body, 0.035)
    group([body, flap, handle, st], rot=(0, 0, -14))


@icon
def envelope():
    paper = candy("#fff1f6", rough=0.35, coat=0.5)
    body = box("env", (1.6, 0.18, 1.08), paper, edge=0.06)
    flap = slab("flap", [(-0.78, 0.5), (0.78, 0.5), (0, -0.12)], 0.06, candy("#ffd0e2", rough=0.35, coat=0.5), edge=0.03, segs=3, round_corners=0.06)
    flap.location = (0, -0.1, 0)
    pts = []
    for i in range(72):
        t = 2 * math.pi * i / 72
        pts.append((16 * math.sin(t) ** 3 / 17 * 0.32, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17 * 0.32))
    h = slab("heart", pts, 0.16, candy("#ff3d6e", rough=0.2, coat=0.9), edge=0.06, segs=6)
    h.location = (0, -0.2, -0.08)
    outline(body, 0.035)
    group([body, flap, h], rot=(0, 0, -10))


@icon
def wheel():
    parts = []
    cols = ["#2be0ae", "#ff5fa2", "#ffab2e", "#7fd4ff", "#ffd84d", "#9b6bff", "#2be0ae", "#ff5fa2"]
    n = len(cols)
    for i, c in enumerate(cols):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        pts = [(0, 0)] + [(0.92 * math.cos(a0 + (a1 - a0) * k / 12), 0.92 * math.sin(a0 + (a1 - a0) * k / 12)) for k in range(13)]
        s = slab(f"s{i}", pts, 0.14, candy(c, rough=0.25, coat=0.8), edge=0.015, segs=2)
        parts.append(s)
    rim = torus("rim", 0.96, 0.08, gold(), rot=(math.radians(90), 0, 0))
    parts.append(rim)
    for i in range(n):
        a = 2 * math.pi * i / n
        parts.append(sphere(f"p{i}", 0.05, candy("#fff7ec", emit=0.5), loc=(0.96 * math.cos(a), -0.09, 0.96 * math.sin(a))))
    hub = cylinder("hub", 0.2, 0.22, gold(), rot=(math.radians(90), 0, 0), edge=0.04)
    pointer = slab("ptr", [(-0.16, 1.25), (0.16, 1.25), (0, 0.9)], 0.16, candy("#ff3d6e", rough=0.2, coat=0.9), edge=0.04, segs=4, round_corners=0.04)
    pointer.location.y = -0.12
    outline(rim, 0.03)
    group(parts + [hub, pointer], rot=(0, 0, -12))


@icon
def rosette():
    """The weekly-event badge: a scalloped rosette with two ribbon tails."""
    pts = []
    for k in range(240):
        a = 2 * math.pi * k / 240
        r = 0.78 + 0.06 * math.cos(12 * a)
        pts.append((r * math.cos(a), r * math.sin(a) + 0.25))
    body = slab("rosette", pts, 0.26, gradient("ro", "#ff4f9a", "#ff9f3d", lo=-0.6, hi=1.0, rough=0.22, coat=0.9), edge=0.07, segs=6)
    inner = []
    for k in range(120):
        a = 2 * math.pi * k / 120
        inner.append((0.52 * math.cos(a), 0.52 * math.sin(a) + 0.25))
    disc = slab("disc", inner, 0.3, candy("#fff1c2", rough=0.25, coat=0.8), edge=0.06, segs=6)
    disc.location.y = -0.04
    st = slab("st", [(x, z + 0.25) for x, z in star_points(5, 0.36, 0.17)], 0.16, candy("#ffc21f", rough=0.2, coat=0.9), edge=0.05, segs=5, round_corners=0.03)
    st.location.y = -0.16
    tails = [
        slab("t1", [(-0.5, -0.2), (-0.12, -0.2), (-0.2, -1.05), (-0.36, -0.86), (-0.56, -1.0)], 0.1, candy("#ff4f9a", rough=0.3, coat=0.6), edge=0.03, segs=3),
        slab("t2", [(0.12, -0.2), (0.5, -0.2), (0.56, -1.0), (0.36, -0.86), (0.2, -1.05)], 0.1, candy("#ff9f3d", rough=0.3, coat=0.6), edge=0.03, segs=3),
    ]
    for t in tails:
        t.location.y = 0.1
    outline(body, 0.04)
    for t in tails:
        outline(t, 0.03)
    group([body, disc, st, *tails], rot=FACE)


@icon
def lock():
    body = box("body", (1.2, 0.5, 0.95), gold(), loc=(0, 0, -0.35), edge=0.12, segs=6)
    shackle = torus("shackle", 0.38, 0.1, silver(), loc=(0, 0, 0.12), rot=(math.radians(90), 0, 0), arc=math.pi)
    legs = [cylinder(f"leg{k}", 0.1, 0.3, silver(), loc=(k * 0.38, 0, 0.0), edge=0) for k in (-1, 1)]
    hole = slab("hole", chaikin([(-0.1, 0.1), (0.1, 0.1), (0.06, -0.08), (0.1, -0.3), (-0.1, -0.3), (-0.06, -0.08)], 2), 0.06, candy("#3a1d6e", rough=0.5, coat=0), edge=0.01, segs=2)
    hole.location = (0, -0.25, -0.3)
    outline(body, 0.04)
    outline(shackle, 0.035)
    group([body, shackle, *legs, hole], rot=(-14, 0, -14))


def coin_model(name, radius=1.0, mark=True):
    """One gold coin lying flat (axis along Z) under its own pivot."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=72, radius1=radius, radius2=radius, depth=0.26 * radius)
    tops = [f for f in bm.faces if abs(f.normal.z) > 0.9]
    bmesh.ops.inset_individual(bm, faces=tops, thickness=0.14 * radius, depth=-0.035 * radius)
    ob = from_bm(name, bm, gold())
    bevel(ob, 0.035 * radius, 3, 30)
    smooth(ob, 30)
    parts = [ob]
    if mark:
        w = text(name + "w", "W", 1.05 * radius, 0.03 * radius, principled("goldhi", "#ffd36b", rough=0.15, metal=1.0, coat=0.6))
        w.rotation_euler = (0, 0, 0)
        w.location = (0, 0.02 * radius, 0.13 * radius)
        parts.append(w)
    outline(ob, 0.04 * radius)
    pivot = bpy.data.objects.new(name + "pivot", None)
    link(pivot)
    for p in parts:
        p.parent = pivot
    return pivot


def place(ob, loc, rot):
    ob.location = loc
    ob.rotation_euler = tuple(math.radians(a) for a in rot)
    return ob


@icon
def coins_stack():
    """A small pile: two short stacks and one coin standing in front."""
    parts = []
    for i in range(4):
        parts.append(place(coin_model(f"a{i}", 0.62, mark=i == 3), (-0.42 + 0.03 * math.sin(i * 2.1), 0.25 + 0.03 * math.cos(i * 1.7), i * 0.165), (0, 0, i * 23)))
    for i in range(2):
        parts.append(place(coin_model(f"b{i}", 0.62, mark=i == 1), (0.55 + 0.03 * math.sin(i * 2.6), 0.32, i * 0.165), (0, 0, i * 31)))
    parts.append(place(coin_model("front", 0.7), (0.12, -0.45, 0.62), (50, 0, -14)))
    group(parts, rot=(22, 0, -10))


@icon
def coins_pile():
    """A heap of coins, for the bigger coin pack."""
    import random

    rnd = random.Random(7)
    parts = []
    n = 0
    for ring, (r, z, count) in enumerate([(1.45, 0.0, 14), (1.05, 0.28, 11), (0.62, 0.55, 8), (0.18, 0.8, 3)]):
        for k in range(count):
            a = 2 * math.pi * (k + rnd.random() * 0.5) / count + ring
            rr = r * (0.85 + 0.2 * rnd.random())
            # Tilt each coin so it lies on the slope of the heap.
            tilt = 18 + rnd.random() * 18
            parts.append(place(coin_model(f"p{n}", 0.42, mark=False), (rr * math.cos(a), rr * math.sin(a), z + rnd.random() * 0.06), (tilt * math.sin(a), -tilt * math.cos(a), rnd.random() * 90)))
            n += 1
    core = sphere("core", 1.0, gold(), loc=(0, 0, 0.0), scale=(1.45, 1.45, 0.75))
    parts.append(core)
    parts.append(place(coin_model("front", 0.62), (0.5, -1.25, 0.52), (56, 0, -18)))
    parts.append(place(coin_model("front2", 0.55), (-0.75, -1.1, 0.44), (52, 0, 22)))
    group(parts, rot=(16, 0, -8))


@icon
def coin_jar():
    """A glass jar of coins with a slot in the lid and one coin dropping in: the coin jar."""
    import random

    rnd = random.Random(5)
    # See-through glass done with alpha rather than refraction, so the coins inside stay lit. Clear in
    # the middle, frosting toward the edges, and a dark rim at the silhouette in place of the usual
    # inverted-hull outline (whose far side would show through the glass and muddy it).
    glass = bpy.data.materials.new("jarglass")
    glass.use_nodes = True
    nt = glass.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*rgb("#8fd3ff"), 1)
    p.inputs["Roughness"].default_value = 0.04
    p.inputs["Coat Weight"].default_value = 1.0
    p.inputs["Coat Roughness"].default_value = 0.03
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.5
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.06, 0.06, 0.06, 1)
    ramp.color_ramp.elements[1].position = 0.9
    ramp.color_ramp.elements[1].color = (0.5, 0.5, 0.5, 1)
    nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], p.inputs["Alpha"])
    rim = nt.nodes.new("ShaderNodeEmission")
    rim.inputs["Color"].default_value = (*rgb("#2a1250"), 1)
    edge = nt.nodes.new("ShaderNodeMath")
    edge.operation = "GREATER_THAN"
    edge.inputs[1].default_value = 0.86
    nt.links.new(lw.outputs["Facing"], edge.inputs[0])
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(edge.outputs[0], mix.inputs["Fac"])
    nt.links.new(p.outputs[0], mix.inputs[1])
    nt.links.new(rim.outputs[0], mix.inputs[2])
    out = nt.nodes["Material Output"]
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    prof = [(0.0, -0.95), (0.58, -0.95), (0.72, -0.87), (0.8, -0.62), (0.8, 0.36), (0.72, 0.56), (0.57, 0.67), (0.54, 0.73), (0.54, 0.8)]
    body = lathe("jar", prof, glass, segs=96)
    # Two soft highlights down the front-left of the glass.
    shine = principled("shine", "#ffffff", rough=0.2, coat=0.0, emit=2.0)
    streaks = [
        place(sphere("s1", 1.0, shine, scale=(0.06, 0.02, 0.4)), (-0.56, -0.66, 0.06), (0, 0, -42)),
        place(sphere("s2", 1.0, shine, scale=(0.045, 0.02, 0.08)), (-0.5, -0.66, 0.6), (0, 0, -36)),
    ]
    parts = [body, *streaks]
    # Coins heaped inside, up to about the middle.
    n = 0
    for layer, (z, count, rmax) in enumerate([(-0.86, 7, 0.44), (-0.7, 7, 0.46), (-0.54, 7, 0.46), (-0.38, 6, 0.44), (-0.24, 5, 0.38), (-0.12, 3, 0.28)]):
        for k in range(count):
            a = 2 * math.pi * (k + rnd.random() * 0.6) / count + layer * 0.7
            r = rmax * (0.25 + 0.75 * rnd.random()) if k else rmax * 0.1
            tilt = rnd.random() * 40
            parts.append(place(coin_model(f"j{n}", 0.26, mark=False), (r * math.cos(a), r * math.sin(a), z + rnd.random() * 0.05), (tilt * math.sin(a), -tilt * math.cos(a), rnd.random() * 90)))
            n += 1
    lid = cylinder("lid", 0.6, 0.22, candy("#ff5fa2", rough=0.25, coat=0.9), loc=(0, 0, 0.9), edge=0.06)
    outline(lid, 0.035)
    slot = box("slot", (0.42, 0.09, 0.06), principled("slot", "#2a0b3a", rough=0.6), loc=(0, 0, 1.0), edge=0.025)
    parts += [lid, slot]
    # One coin standing in the slot, half in.
    parts.append(place(coin_model("drop", 0.4), (0, 0, 1.2), (90, 0, 0)))
    group(parts, rot=(14, 0, -10))


@icon
def coins_chest():
    """An open chest brimming with coins, for the biggest pack."""
    wood_m = candy("#ff4fa0", rough=0.35, coat=0.5)
    metal = gold()
    base = box("base", (1.0, 0.7, 0.55), wood_m, loc=(0, 0, -0.3), edge=0.06)
    bands = [
        box("b1", (0.12, 0.74, 0.57), metal, loc=(-0.32, 0, -0.3), edge=0.02),
        box("b2", (0.12, 0.74, 0.57), metal, loc=(0.32, 0, -0.3), edge=0.02),
        box("trim", (1.03, 0.73, 0.06), metal, loc=(0, 0, -0.03), edge=0.02),
    ]
    lockplate = box("lock", (0.2, 0.08, 0.24), metal, loc=(0, -0.37, -0.12), edge=0.03)
    # The lid, swung open on a hinge along the back edge.
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=0.36, radius2=0.36, depth=1.0)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    bmesh.ops.contextual_create(bm, geom=[e for e in bm.edges if e.is_boundary])
    lid = from_bm("lid", bm, wood_m)
    # The underside of the open lid is the chest's inside: a deeper pink, so it reads as a lid, not a wall.
    lid.data.materials.append(candy("#8e1a63", rough=0.55, coat=0.15))
    for poly in lid.data.polygons:
        if poly.normal.x < -0.9 and poly.area > 0.3:
            poly.material_index = 1
    lid.rotation_euler = (0, math.radians(-90), 0)
    lid.location = (0, -0.35, 0)
    lid.scale = (1, 0.98, 1)
    bevel(lid, 0.04, 4, 40)
    smooth(lid)
    lid_bands = [
        torus("t1", 0.36, 0.035, metal, loc=(-0.32, -0.35, 0), rot=(math.radians(90), 0, math.radians(90)), arc=math.pi),
        torus("t2", 0.36, 0.035, metal, loc=(0.32, -0.35, 0), rot=(math.radians(90), 0, math.radians(90)), arc=math.pi),
    ]
    hinge = bpy.data.objects.new("hinge", None)
    link(hinge)
    hinge.location = (0, 0.35, -0.03)
    hinge.rotation_euler = (math.radians(-112), 0, 0)
    for p in [lid, *lid_bands]:
        p.parent = hinge
    # The treasure: a heap of coins over a low bed of gold, two standing up front to show the W.
    import random

    rnd = random.Random(11)
    heap = sphere("heap", 1.0, principled("heap", "#ffc53a", rough=0.3, metal=0.7, coat=0.4, emit=0.1), loc=(0, 0, -0.06), scale=(0.47, 0.31, 0.12))
    loose = []
    for i in range(16):
        a = 2 * math.pi * rnd.random()
        r = 0.4 * math.sqrt(rnd.random())
        x, y = 1.1 * r * math.cos(a), 0.7 * r * math.sin(a)
        z = 0.0 + 0.16 * (1 - (r / 0.42) ** 2)
        tilt = 10 + 30 * rnd.random()
        loose.append(place(coin_model(f"h{i}", 0.15, mark=False), (x, y, z), (tilt * math.sin(a), -tilt * math.cos(a), rnd.random() * 90)))
    loose += [
        place(coin_model("c0", 0.2), (-0.2, -0.14, 0.14), (62, 0, 18)),
        place(coin_model("c1", 0.2), (0.18, -0.1, 0.16), (58, 0, -24)),
        place(coin_model("c5", 0.2), (0.48, -0.42, -0.47), (64, 0, -30)),
    ]
    outline(base, 0.035)
    outline(lid, 0.035)
    group([base, *bands, lockplate, hinge, heap, *loose], rot=(8, 0, -24))


@icon
def no_ads():
    """Remove ads: an "AD" screen behind a red no-entry sign."""
    screen = slab("screen", [(-0.62, -0.46), (0.62, -0.46), (0.62, 0.46), (-0.62, 0.46)], 0.22, candy("#3f7bff", rough=0.25, coat=0.8), edge=0.08, segs=6, round_corners=0.16)
    screen.location.y = 0.1
    # A and D set apart, so the slash runs between them rather than through them.
    letters = []
    for ch, x in (("A", -0.3), ("D", 0.3)):
        t = text("ad" + ch, ch, 0.66, 0.06, candy("#ffffff", rough=0.3, coat=0.5))
        t.location = (x, -0.06, -0.03)
        outline(t, 0.018)
        letters.append(t)
    ring = torus("ring", 0.86, 0.11, candy("#ff3d5a", rough=0.2, coat=0.9), loc=(0, -0.12, 0), rot=(math.radians(90), 0, 0))
    # A slimmer slash than the ring, outlined, so the letters still read either side of it.
    bar = box("bar", (1.66, 0.15, 0.15), candy("#ff3d5a", rough=0.2, coat=0.9), loc=(0, -0.16, 0), edge=0.07)
    bar.rotation_euler = (0, math.radians(45), 0)
    outline(screen, 0.035)
    outline(ring, 0.03)
    outline(bar, 0.025)
    group([screen, *letters, ring, bar], rot=FACE)


@icon
def palette():
    """A painter's palette, for tile themes."""
    pts = []
    for k in range(96):
        a = 2 * math.pi * k / 96
        r = 1.0 + 0.08 * math.cos(2 * a)
        x, z = 1.08 * r * math.cos(a), 0.82 * r * math.sin(a)
        # A thumb notch on the lower right.
        d = math.hypot(x - 0.72, z + 0.5)
        if d < 0.34:
            k2 = 0.34 / max(d, 1e-3)
            x, z = 0.72 + (x - 0.72) * k2, -0.5 + (z + 0.5) * k2
        pts.append((x, z))
    board = slab("board", chaikin(pts, 1), 0.16, candy("#ffe3b8", rough=0.4, coat=0.5), edge=0.06, segs=5)
    # A real thumb hole, cut through the board.
    cutter = cylinder("hole", 0.15, 1.0, candy("#000000"), loc=(0.5, 0, -0.38), rot=(math.pi / 2, 0, 0), edge=0)
    cutter.hide_render = True
    cut = board.modifiers.new("hole", "BOOLEAN")
    cut.operation = "DIFFERENCE"
    cut.object = cutter
    board.modifiers.move(len(board.modifiers) - 1, 0)
    blobs = []
    for i, (c, x, z) in enumerate([("#ff5fa2", -0.62, 0.12), ("#ffd84d", -0.28, 0.46), ("#2be0ae", 0.18, 0.5), ("#4f8bff", 0.58, 0.22), ("#9b6bff", -0.46, -0.36), ("#ff8a3d", 0.02, -0.1)]):
        blobs.append(sphere(f"blob{i}", 0.2, candy(c, rough=0.15, coat=1.0), loc=(x, -0.1, z), scale=(1.0, 0.55, 0.85)))
    outline(board, 0.035)
    # A brush resting across the lower right, its tip dipped in pink.
    handle = cylinder("brush", 0.055, 1.1, candy("#7b3fe4", rough=0.3, coat=0.8), edge=0.02)
    ferrule = cylinder("ferrule", 0.07, 0.2, silver(), loc=(0, 0, 0.62), edge=0.02)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=0.075, radius2=0.0, depth=0.32)
    tip = from_bm("tip", bm, candy("#ff5fa2", rough=0.3, coat=0.6))
    tip.location = (0, 0, 0.86)
    smooth(tip)
    for o in (handle, ferrule, tip):
        outline(o, 0.02)
    brush = empty("brushpivot", [handle, ferrule, tip], loc=(0.35, -0.24, -0.2), rot=(0, 52, 0))
    group([board, *blobs, cutter, brush], rot=FACE)



# --- Badge, district and twist icons ---


def empty(name, obs, loc=(0, 0, 0), rot=(0, 0, 0)):
    """A sub-group: parent objects to an empty placed and turned as one."""
    e = bpy.data.objects.new(name, None)
    link(e)
    for o in obs:
        o.parent = e
    e.location = loc
    e.rotation_euler = tuple(math.radians(a) for a in rot)
    return e


def flat(ob):
    for p in ob.data.polygons:
        p.use_smooth = False
    return ob


@icon
def gem():
    bm = bmesh.new()
    n = 10
    table, girdle = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        table.append(bm.verts.new((0.52 * math.cos(a), 0.52 * math.sin(a), 0.4)))
        b = a + math.pi / n
        girdle.append(bm.verts.new((1.0 * math.cos(b), 1.0 * math.sin(b), 0.08)))
    tip = bm.verts.new((0, 0, -0.95))
    bm.faces.new(table)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((table[i], table[j], girdle[i]))
        bm.faces.new((girdle[i - 1], table[i], girdle[i]))
        bm.faces.new((girdle[i], girdle[i - 1], tip))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    ob = from_bm("gem", bm, gradient("gem", "#1f4fe0", "#6fe8ff", lo=-0.9, hi=0.45, rough=0.08, coat=1.0))
    bevel(ob, 0.015, 2, 20)
    flat(ob)
    outline(ob, 0.04)
    group([ob], rot=(6, 0, -8))


@icon
def rocket():
    white = candy("#fff7ec", rough=0.25, coat=0.8)
    red = candy("#ff3d6e", rough=0.22, coat=0.9)
    body = lathe("body", [(0, -0.62), (0.3, -0.62), (0.38, -0.3), (0.41, 0.1), (0.37, 0.45), (0, 0.45)], white)
    nose = lathe("nose", [(0, 0.43), (0.37, 0.43), (0.31, 0.66), (0.17, 0.88), (0, 0.98)], red)
    win = cylinder("win", 0.16, 0.1, candy("#7fd4ff", rough=0.1, coat=1.0, emit=0.2), loc=(0, -0.36, 0.12), rot=(math.radians(90), 0, 0), edge=0.02)
    rim = torus("rim", 0.17, 0.045, candy("#ffc93c", rough=0.25, coat=0.8), loc=(0, -0.38, 0.12), rot=(math.radians(90), 0, 0))
    finl = slab("finl", [(-0.3, -0.1), (-0.66, -0.6), (-0.62, -0.84), (-0.3, -0.58)], 0.1, red, edge=0.03, segs=3)
    finr = slab("finr", [(0.3, -0.1), (0.3, -0.58), (0.62, -0.84), (0.66, -0.6)], 0.1, red, edge=0.03, segs=3)
    finc = box("finc", (0.09, 0.3, 0.42), red, loc=(0, -0.36, -0.52), edge=0.03)
    nozzle = cylinder("noz", 0.22, 0.16, candy("#b9c2dd", rough=0.3, coat=0.5), loc=(0, 0, -0.7), edge=0.03)
    fl = slab("fl", chaikin([(0, -1.55), (0.24, -1.0), (0.18, -0.78), (-0.18, -0.78), (-0.24, -1.0)], 2), 0.12, gradient("rf", "#ff6a2e", "#ffe66b", lo=-1.5, hi=-0.8, rough=0.3, coat=0.4, emit=0.6), edge=0.04, segs=3)
    for o in (body, nose, finl, finr):
        outline(o, 0.03)
    group([body, nose, win, rim, finl, finr, finc, nozzle, fl], rot=(-10, 38, 0))


@icon
def calendar():
    page = box("page", (1.5, 0.3, 1.35), candy("#fff7ec", rough=0.3, coat=0.6), loc=(0, 0, -0.15), edge=0.12)
    top = box("top", (1.5, 0.34, 0.42), candy("#ff4d6d", rough=0.22, coat=0.9), loc=(0, 0, 0.62), edge=0.1)
    posts = [cylinder(f"post{k}", 0.075, 0.34, candy("#b9c2dd", rough=0.25, coat=0.6), loc=(k * 0.42, -0.02, 0.9), edge=0.03) for k in (-1, 1)]
    num = text("num", "7", 0.95, 0.05, candy("#2a1250", rough=0.4, coat=0.3))
    num.location = (0, -0.16, -0.2)
    outline(page, 0.035)
    outline(top, 0.035)
    group([page, top, *posts, num], rot=FACE)


@icon
def calendar_star():
    """A full month: a calendar with a gold binding and a star where the date goes."""
    page = box("page", (1.5, 0.3, 1.35), candy("#fff7ec", rough=0.3, coat=0.6), loc=(0, 0, -0.15), edge=0.12)
    top = box("top", (1.5, 0.34, 0.42), candy("#2be0ae", rough=0.22, coat=0.9), loc=(0, 0, 0.62), edge=0.1)
    posts = [cylinder(f"post{k}", 0.075, 0.34, gold(), loc=(k * 0.42, -0.02, 0.9), edge=0.03) for k in (-1, 1)]
    st = slab("st", star_points(5, 0.5, 0.25), 0.22, candy("#ffd02e", rough=0.2, coat=0.9), edge=0.08, segs=8, round_corners=0.04)
    st.location = (0, -0.2, -0.2)
    outline(page, 0.035)
    outline(top, 0.035)
    outline(st, 0.03)
    group([page, top, *posts, st], rot=FACE)


@icon
def target():
    from mathutils import Vector

    rings = []
    for i, (r, c) in enumerate([(1.0, "#ff4d6d"), (0.78, "#fff7ec"), (0.56, "#ff4d6d"), (0.34, "#fff7ec"), (0.15, "#ff4d6d")]):
        rings.append(cylinder(f"r{i}", r, 0.2, candy(c, rough=0.25, coat=0.8), loc=(0, -i * 0.035, 0), rot=(math.radians(90), 0, 0), edge=0.03))
    outline(rings[0], 0.035)
    shaft = cylinder("shaft", 0.045, 1.0, candy("#ffc93c", rough=0.25, coat=0.8), loc=(0, 0, 0.5), edge=0)
    fins = [box(f"fin{k}", (0.3 if k == 0 else 0.03, 0.03 if k == 0 else 0.3, 0.32), candy("#3f7bff", rough=0.25, coat=0.8), loc=(0, 0, 0.88), edge=0.01) for k in (0, 1)]
    dart = empty("dart", [shaft, *fins], loc=(0.03, -0.2, 0.02))
    dart.rotation_euler = Vector((0.55, -0.6, 0.55)).normalized().to_track_quat("Z", "Y").to_euler()
    group([*rings, dart], rot=FACE)


@icon
def tiles():
    parts = []
    for i, (c, ch) in enumerate([("#2be0ae", "A"), ("#ffd84d", "B"), ("#ff8fc0", "C")]):
        t = box(f"t{i}", (0.82, 0.3, 0.82), candy(c, rough=0.22, coat=0.9), edge=0.13, segs=6)
        outline(t, 0.03)
        letter = text(f"l{i}", ch, 0.62, 0.05, candy("#2a1250", rough=0.4, coat=0.3))
        letter.location = (0, -0.16, -0.02)
        parts.append(empty(f"tile{i}", [t, letter], loc=((i - 1) * 0.9, -0.05 * (i == 1), 0.16 if i == 1 else -0.06), rot=(0, (i - 1) * 12, 0)))
    group(parts, rot=FACE)


def sword(name):
    steel = candy("#e8ecf8", rough=0.18, coat=1.0)
    blade = slab(name + "b", [(-0.1, -0.3), (0.1, -0.3), (0.1, 1.0), (0, 1.22), (-0.1, 1.0)], 0.07, steel, edge=0.025, segs=3)
    ridge = box(name + "r", (0.025, 0.09, 1.25), candy("#c5cde6", rough=0.25, coat=0.6), loc=(0, 0, 0.45), edge=0.01)
    guard = box(name + "g", (0.62, 0.16, 0.13), candy("#ffc93c", rough=0.25, coat=0.8), loc=(0, 0, -0.36), edge=0.05)
    grip = cylinder(name + "h", 0.065, 0.36, candy("#7b3fe4", rough=0.4, coat=0.5), loc=(0, 0, -0.6), edge=0.02)
    pommel = sphere(name + "p", 0.1, candy("#ffc93c", rough=0.25, coat=0.8), loc=(0, 0, -0.82))
    outline(blade, 0.03)
    outline(guard, 0.025)
    return [blade, ridge, guard, grip, pommel]


@icon
def swords():
    a = empty("a", sword("a"), loc=(0, 0, 0), rot=(0, 38, 0))
    b = empty("b", sword("b"), loc=(0, -0.12, 0), rot=(0, -38, 0))
    group([a, b], rot=FACE)


@icon
def stopwatch():
    body = cylinder("body", 0.92, 0.3, candy("#3f7bff", rough=0.22, coat=0.9), rot=(math.radians(90), 0, 0), edge=0.08)
    face = cylinder("face", 0.74, 0.32, candy("#fff7ec", rough=0.3, coat=0.6), loc=(0, -0.03, 0), rot=(math.radians(90), 0, 0), edge=0.04)
    ticks = []
    for k in range(12):
        a = 2 * math.pi * k / 12
        t = box(f"tk{k}", (0.05, 0.04, 0.13 if k % 3 == 0 else 0.08), candy("#2a1250", rough=0.4, coat=0.2), loc=(0.6 * math.sin(a), -0.2, 0.6 * math.cos(a)), edge=0.01, segs=2)
        t.rotation_euler = (0, a, 0)
        ticks.append(t)
    hand = box("hand", (0.07, 0.05, 0.5), candy("#ff3d6e", rough=0.25, coat=0.8), loc=(0, 0, 0.22), edge=0.02)
    hand_e = empty("handpivot", [hand], loc=(0, -0.22, 0), rot=(0, 48, 0))
    cap = cylinder("cap", 0.08, 0.06, candy("#2a1250", rough=0.4, coat=0.3), loc=(0, -0.25, 0), rot=(math.radians(90), 0, 0), edge=0.02)
    stem = cylinder("stem", 0.09, 0.22, candy("#ffc93c", rough=0.25, coat=0.8), loc=(0, 0, 1.0), edge=0.02)
    btn = cylinder("btn", 0.2, 0.12, candy("#ffc93c", rough=0.25, coat=0.8), loc=(0, 0, 1.14), edge=0.04)
    side = cylinder("side", 0.09, 0.2, candy("#ffc93c", rough=0.25, coat=0.8), loc=(0.72, 0, 0.72), rot=(0, math.radians(45), 0), edge=0.02)
    outline(body, 0.035)
    group([body, face, *ticks, hand_e, cap, stem, btn, side], rot=FACE)


@icon
def flag_checkered():
    pole = cylinder("pole", 0.05, 2.1, candy("#e8ecf8", rough=0.2, coat=0.8), loc=(-0.78, 0, -0.05), edge=0)
    ball = sphere("ball", 0.1, candy("#ffc93c", rough=0.2, coat=0.9), loc=(-0.78, 0, 1.04))
    cells = []
    cols, rows, s = 4, 3, 0.36
    for r in range(rows):
        for c in range(cols):
            x = -0.72 + s / 2 + c * s
            wave = 0.07 * math.sin(c * 1.4)
            z = 0.88 - s / 2 - r * s + wave
            dark = (r + c) % 2 == 0
            cells.append(box(f"c{r}{c}", (s, 0.05, s), candy("#2a1250" if dark else "#fff7ec", rough=0.35, coat=0.4), loc=(x, -0.02, z), edge=0.012, segs=2))
    back = slab("back", [(-0.76, 0.93), (0.76, 0.98), (0.76, -0.27), (-0.76, -0.25)], 0.04, candy("#2a1250", rough=0.5, coat=0.1), edge=0.01, segs=2)
    back.location.y = 0.03
    outline(pole, 0.025)
    group([pole, ball, *cells, back], rot=FACE)


@icon
def podium():
    parts = []
    for i, (x, h, c, n) in enumerate([(0, 1.0, "#ffd84d", "1"), (-0.74, 0.7, "#c9d2ee", "2"), (0.74, 0.5, "#ff9a5a", "3")]):
        b = box(f"p{i}", (0.72, 0.72, h), candy(c, rough=0.24, coat=0.9), loc=(x, 0, -0.5 + h / 2), edge=0.07)
        outline(b, 0.03)
        t = text(f"n{i}", n, 0.42, 0.04, candy("#2a1250", rough=0.4, coat=0.3))
        t.location = (x, -0.37, -0.5 + h / 2)
        parts += [b, t]
    st = slab("st", star_points(5, 0.32, 0.15), 0.14, candy("#ffd02e", rough=0.2, coat=0.9), edge=0.05, segs=5, round_corners=0.03)
    st.location = (0, 0, 0.86)
    outline(st, 0.03)
    group(parts + [st], rot=(0, 0, -14))


@icon
def laurel():
    parts = []
    leaf_m = candy("#3ddc84", rough=0.25, coat=0.8)
    stem_m = candy("#22a652", rough=0.3, coat=0.6)
    for side in (-1, 1):
        # The branch: a thin arc from the bottom up the side.
        parts.append(torus(f"stem{side}", 0.82, 0.028, stem_m, rot=(math.radians(90), math.radians(100 if side > 0 else -124), 0), arc=math.radians(156)))
        for k in range(7):
            a = math.radians(-92 + k * 24)
            bx, bz = 0.82 * math.cos(a), 0.82 * math.sin(a)
            for off in (-34, 34):
                psi = a + math.pi / 2 + math.radians(off)
                x, z = bx + 0.15 * math.cos(psi), bz + 0.15 * math.sin(psi)
                if side < 0:
                    x, psi = -x, math.pi - psi
                lf = slab(f"l{side}{k}{off}", chaikin([(0, -0.17), (0.075, 0.0), (0, 0.19), (-0.075, 0.0)], 2), 0.06, leaf_m, edge=0.02, segs=3)
                lf.location = (x, -0.02, z)
                lf.rotation_euler = (0, math.pi / 2 - psi, 0)
                outline(lf, 0.018)
                parts.append(lf)
    st = slab("st", star_points(5, 0.46, 0.21), 0.2, candy("#ffd02e", rough=0.2, coat=0.9), edge=0.07, segs=6, round_corners=0.04)
    st.location = (0, -0.05, 0.05)
    outline(st, 0.035)
    rib = [
        slab("r1", [(-0.05, -0.8), (-0.4, -1.15), (-0.28, -1.22), (0.0, -0.92)], 0.06, candy("#ff4d6d", rough=0.3, coat=0.6), edge=0.02, segs=2),
        slab("r2", [(0.05, -0.8), (0.0, -0.92), (0.28, -1.22), (0.4, -1.15)], 0.06, candy("#ff4d6d", rough=0.3, coat=0.6), edge=0.02, segs=2),
    ]
    for r in rib:
        r.location.y = -0.06
    group(parts + [st, *rib], rot=FACE)


@icon
def megaphone():
    pink = candy("#ff5fa2", rough=0.22, coat=0.9)
    cone = lathe("cone", [(0, -0.62), (0.17, -0.62), (0.2, -0.5), (0.6, 0.5), (0.66, 0.56), (0.6, 0.6), (0.5, 0.52), (0.0, 0.42)], pink)
    rim = torus("rim", 0.62, 0.065, candy("#ffd84d", rough=0.22, coat=0.9), loc=(0, 0, 0.56))
    mouth = cylinder("mouth", 0.14, 0.22, candy("#fff7ec", rough=0.3, coat=0.6), loc=(0, 0, -0.72), edge=0.03)
    handle = box("handle", (0.16, 0.16, 0.42), candy("#7b3fe4", rough=0.3, coat=0.6), loc=(0.3, 0, -0.32), edge=0.05)
    handle.rotation_euler = (0, math.radians(-90), 0)
    outline(cone, 0.03)
    horn = empty("horn", [cone, rim, mouth, handle], loc=(-0.25, 0, -0.05), rot=(0, 62, 0))
    waves = []
    for i, r in enumerate((0.5, 0.78)):
        w = torus(f"w{i}", r, 0.05, candy("#ffd84d", rough=0.25, coat=0.8), loc=(0.55, -0.05, 0.3), rot=(math.radians(90), math.radians(35), 0), arc=math.radians(70))
        waves.append(w)
    group([horn, *waves], rot=FACE)


@icon
def golf():
    """Hole in One: a putting green on a floating island, the flag up and the ball on the lip of the cup."""
    rock = lathe("grock", chaikin([(0, -0.98), (0.14, -0.97), (0.3, -0.9), (0.56, -0.62), (0.8, -0.34), (0.86, -0.26), (0, -0.26)], 2), gradient("grk", "#7a4fd0", "#b48cff", lo=-1.0, hi=-0.26, rough=0.55, coat=0.3))
    smooth(rock, 50)
    outline(rock, 0.03)
    green = lathe("green", chaikin([(0, -0.28), (0.88, -0.28), (0.92, -0.19), (0.86, -0.1), (0, -0.09)], 2), gradient("grn", "#0c8f45", "#33c967", lo=-0.28, hi=-0.09, rough=0.45, coat=0.45))
    smooth(green, 50)
    outline(green, 0.025)
    hx, hy = 0.22, 0.05
    cup = cylinder("cup", 0.17, 0.05, candy("#0d2a1a", rough=0.7, coat=0), loc=(hx, hy, -0.085), edge=0.01)
    rim = torus("rim", 0.17, 0.02, candy("#d9ffe6", rough=0.3, coat=0.6), loc=(hx, hy, -0.075))
    pole = cylinder("pole", 0.035, 1.3, candy("#fff7ec", rough=0.25, coat=0.6), loc=(hx, hy, 0.56), edge=0)
    bands = [cylinder(f"pb{i}", 0.039, 0.11, candy("#ff3d6e", rough=0.3, coat=0.7), loc=(hx, hy, 0.08 + i * 0.27), edge=0.005) for i in range(3)]
    flag_pts = chaikin([(0, 0), (0.32, -0.03), (0.66, -0.17), (0.34, -0.26), (0, -0.42)], 2)
    pen = slab("pen", flag_pts, 0.05, gradient("flg", "#ff2f63", "#ff86b0", axis="X", lo=0.0, hi=0.66, rough=0.25, coat=0.8), edge=0.02, segs=3)
    pen.location = (hx + 0.03, hy, 1.18)
    outline(pen, 0.022)
    knob = sphere("knob", 0.06, gold(), loc=(hx, hy, 1.23))
    bx, by, bz, br = hx - 0.36, hy - 0.26, 0.11, 0.2
    ball = sphere("ball", br, candy("#ffffff", rough=0.22, coat=0.9), loc=(bx, by, bz))
    outline(ball, 0.022)
    # Dimples on the side facing the camera, so it reads as a golf ball.
    dimples = []
    for i, (u, v) in enumerate([(-0.45, 0.35), (0.0, 0.5), (0.42, 0.3), (-0.22, 0.0), (0.22, -0.02), (-0.5, -0.32), (0.48, -0.36), (0.0, -0.42)]):
        dx, dz = u * br, v * br
        dy = -((br * 0.98) ** 2 - dx * dx - dz * dz) ** 0.5
        dimples.append(sphere(f"dp{i}", 0.03, candy("#d8e0ef", rough=0.5, coat=0.2), loc=(bx + dx, by + dy, bz + dz), scale=(1, 0.4, 1)))
    group([rock, green, cup, rim, pole, *bands, pen, knob, ball, *dimples], rot=(4, 0, -12))


@icon
def books():
    parts = []
    for i, (c, rz) in enumerate([("#ff5fa2", -6), ("#3f7bff", 7), ("#2be0ae", -2)]):
        cover = box(f"c{i}", (1.45, 0.92, 0.27), candy(c, rough=0.38, coat=0.45), edge=0.05)
        pages = box(f"p{i}", (1.32, 0.95, 0.17), candy("#fff3dc", rough=0.5, coat=0.2), loc=(0.05, 0, 0), edge=0.02)
        band = box(f"b{i}", (0.1, 0.94, 0.29), candy("#ffffff", rough=0.3, coat=0.6), loc=(-0.5, 0, 0), edge=0.02)
        outline(cover, 0.03)
        parts.append(empty(f"book{i}", [cover, pages, band], loc=(0.04 * (i - 1), 0, -0.4 + i * 0.29), rot=(0, 0, rz)))
    group(parts, rot=(14, 0, -18))


@icon
def quill():
    left, right = [], []
    for k in range(73):
        t = k / 72
        cx = 0.28 * math.sin(t * 1.3)
        z = -0.75 + 2.0 * t
        w = 0.36 * math.sin(math.pi * min(1, t ** 0.7 * 1.02)) + 0.01
        # A few V-shaped splits in the vane make it read as a feather.
        cut_r = 1 - 0.7 * max(0.0, 1 - abs(t - 0.5) / 0.03)
        cut_l = 1 - 0.65 * max(0.0, 1 - abs(t - 0.36) / 0.03) - 0.6 * max(0.0, 1 - abs(t - 0.68) / 0.028)
        right.append((cx + w * 0.9 * cut_r, z))
        left.append((cx - w * 1.1 * cut_l, z))
    pts = chaikin(right + list(reversed(left)), 1)
    feather = slab("feather", pts, 0.08, gradient("qf", "#ff4f9a", "#ffd6ea", lo=-0.7, hi=1.1, rough=0.3, coat=0.7), edge=0.03, segs=3)
    outline(feather, 0.03)
    shaft = slab("shaft", [(-0.02, -1.05), (0.02, -1.05), (0.3, 1.15), (0.27, 1.17)], 0.06, candy("#fff7ec", rough=0.3, coat=0.6), edge=0.01, segs=2)
    shaft.location.y = -0.06
    nib = slab("nib", [(-0.07, -0.78), (0.07, -0.78), (0.02, -1.12), (-0.02, -1.12)], 0.07, candy("#ffc93c", rough=0.2, coat=0.9), edge=0.02, segs=2)
    nib.location.y = -0.03
    pen = empty("pen", [feather, shaft, nib], loc=(0.12, 0, 0.18), rot=(0, 24, 0))
    pot = lathe("pot", [(0, -0.42), (0.36, -0.42), (0.4, -0.3), (0.38, -0.12), (0.2, -0.06), (0.2, 0.02), (0, 0.02)], candy("#4a22c4", rough=0.2, coat=0.9))
    pot.location = (-0.34, 0, -0.88)
    outline(pot, 0.03)
    group([pen, pot], rot=FACE)


@icon
def grad_cap():
    v = candy("#3b1aa3", rough=0.7, coat=0.0)
    board = box("board", (1.6, 1.6, 0.1), v, loc=(0, 0, 0.2), edge=0.03)
    board.rotation_euler = (0, 0, math.radians(45))
    base = lathe("base", [(0, -0.35), (0.62, -0.35), (0.6, 0.0), (0.55, 0.16), (0, 0.16)], v)
    btn = cylinder("btn", 0.1, 0.08, candy("#ffc93c", rough=0.25, coat=0.8), loc=(0, 0, 0.28), edge=0.02)
    cord = box("cord", (0.035, 0.035, 1.12), candy("#ffc93c", rough=0.3, coat=0.6), loc=(0.55, -0.55, 0.26), edge=0.01)
    cord.rotation_euler = (math.radians(90), 0, math.radians(-45))
    drop = cylinder("drop", 0.03, 0.5, candy("#ffc93c", rough=0.3, coat=0.6), loc=(0.8, -0.8, 0.0), edge=0)
    tassel = sphere("tassel", 0.1, candy("#ffc93c", rough=0.3, coat=0.6), loc=(0.8, -0.8, -0.28), scale=(1, 1, 1.8))
    outline(board, 0.03)
    outline(base, 0.03)
    group([board, base, btn, cord, drop, tassel], rot=(18, 0, 0))


@icon
def beachball():
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=1.0)
    cols = ["#ff4d6d", "#fff7ec", "#3f9bff", "#fff7ec", "#ffd84d", "#fff7ec"]
    for f in bm.faces:
        c = f.calc_center_median()
        if abs(c.z) > 0.93:
            f.material_index = 6
        else:
            a = (math.atan2(c.y, c.x) + math.pi) / (2 * math.pi)
            f.material_index = int(a * 6) % 6
    ob = from_bm("ball", bm)
    for c in cols:
        ob.data.materials.append(candy(c, rough=0.2, coat=0.9))
    ob.data.materials.append(candy("#fff7ec", rough=0.2, coat=0.9))
    for p in ob.data.polygons:
        p.use_smooth = True
    outline(ob, 0.04)
    group([ob], rot=(30, 20, 10))


@icon
def bricks():
    parts = []
    shades = ["#ff7a4d", "#ff8a5c", "#f2683f"]
    for r in range(3):
        n = 3 if r % 2 == 0 else 2
        for k in range(n):
            x = (k - (n - 1) / 2) * 0.66
            b = box(f"b{r}{k}", (0.6, 0.4, 0.3), candy(shades[(r + k) % 3], rough=0.35, coat=0.6), loc=(x, 0, -0.36 + r * 0.34), edge=0.05)
            outline(b, 0.025)
            parts.append(b)
        if n == 2:
            for s in (-1, 1):
                b = box(f"h{r}{s}", (0.27, 0.4, 0.3), candy(shades[r % 3], rough=0.35, coat=0.6), loc=(s * 0.83, 0, -0.36 + r * 0.34), edge=0.05)
                outline(b, 0.025)
                parts.append(b)
    group(parts, rot=(6, 0, -16))


@icon
def tulip():
    green = candy("#2fbf5a", rough=0.3, coat=0.7)
    stem = cylinder("stem", 0.05, 1.2, green, loc=(0, 0, -0.55), edge=0)
    leaves = [
        slab("l1", chaikin([(0, -1.15), (-0.45, -0.55), (-0.5, -0.1), (-0.12, -0.6)], 2), 0.08, green, edge=0.03, segs=3),
        slab("l2", chaikin([(0, -1.15), (0.12, -0.7), (0.42, -0.35), (0.38, -0.75)], 2), 0.08, green, edge=0.03, segs=3),
    ]
    pink = candy("#ff5fa2", rough=0.2, coat=0.9)
    petals = [
        sphere("p0", 0.27, pink, loc=(-0.2, 0.05, 0.25), scale=(1, 0.9, 1.6)),
        sphere("p1", 0.27, pink, loc=(0.2, 0.05, 0.25), scale=(1, 0.9, 1.6)),
        sphere("p2", 0.27, candy("#ff7ab6", rough=0.2, coat=0.9), loc=(0, -0.14, 0.2), scale=(1, 0.9, 1.5)),
    ]
    petals[0].rotation_euler = (0, math.radians(-14), 0)
    petals[1].rotation_euler = (0, math.radians(14), 0)
    for p in petals:
        outline(p, 0.03)
    group([stem, *leaves, *petals], rot=FACE)


@icon
def moon():
    # A crescent: the unit circle minus a circle shifted to the upper right.
    cx, cz, r1 = 0.42, 0.2, 0.84
    d = math.hypot(cx, cz)
    tc = math.atan2(cz, cx)
    beta = math.acos((1 + d * d - r1 * r1) / (2 * d))
    n = 48
    outer = [(math.cos(tc + beta + (2 * math.pi - 2 * beta) * k / n), math.sin(tc + beta + (2 * math.pi - 2 * beta) * k / n)) for k in range(n + 1)]
    p0, p1 = outer[-1], outer[0]
    g0, g1 = math.atan2(p0[1] - cz, p0[0] - cx), math.atan2(p1[1] - cz, p1[0] - cx)
    # Walk the inner circle from p0 back to p1 through the side facing the origin.
    span = (g1 - g0) % (2 * math.pi)
    mid = g0 + span / 2
    if math.hypot(cx + r1 * math.cos(mid), cz + r1 * math.sin(mid)) > 1:
        span -= 2 * math.pi
    inner = [(cx + r1 * math.cos(g0 + span * k / n), cz + r1 * math.sin(g0 + span * k / n)) for k in range(1, n)]
    pts = outer + inner
    ob = slab("moon", pts, 0.36, gradient("mo", "#ffb02e", "#fff07a", lo=-1, hi=1, rough=0.2, coat=0.9, emit=0.1), edge=0.13, segs=8)
    outline(ob, 0.04)
    st = slab("st", star_points(4, 0.3, 0.09), 0.12, candy("#fff7ec", rough=0.2, coat=0.8, emit=0.3), edge=0.03, segs=3)
    st.location = (0.55, 0, 0.62)
    st2 = slab("st2", star_points(4, 0.18, 0.06), 0.1, candy("#fff7ec", rough=0.2, coat=0.8, emit=0.3), edge=0.02, segs=3)
    st2.location = (0.78, 0, -0.05)
    group([ob, st, st2], rot=FACE)


@icon
def anchor():
    navy = gradient("anchorm", "#1f47c8", "#5b8dff", lo=-0.9, hi=1.0, rough=0.22, coat=0.9)
    gold_m = candy("#ffc93c", rough=0.22, coat=0.9)
    shaft = box("shaft", (0.26, 0.26, 1.5), navy, loc=(0, 0, 0.05), edge=0.1)
    bar = cylinder("bar", 0.11, 1.0, navy, loc=(0, 0, 0.47), rot=(0, math.radians(90), 0), edge=0.03)
    caps = [sphere(f"cap{x}", 0.15, gold_m, loc=(x, 0, 0.47)) for x in (-0.52, 0.52)]
    ring = torus("ring", 0.22, 0.085, gold_m, loc=(0, 0, 1.02), rot=(math.radians(90), 0, 0))
    arc = torus("arc", 0.72, 0.13, navy, loc=(0, 0, -0.05), rot=(math.radians(90), math.radians(-200), 0), arc=math.radians(140))
    flukes = [
        slab("f1", chaikin([(-0.98, 0.04), (-0.56, -0.3), (-0.86, -0.5)], 1), 0.22, navy, edge=0.06, segs=3, round_corners=0.03),
        slab("f2", chaikin([(0.98, 0.04), (0.86, -0.5), (0.56, -0.3)], 1), 0.22, navy, edge=0.06, segs=3, round_corners=0.03),
    ]
    # A candy-striped rope coiled round the shaft.
    rope = [torus(f"rope{i}", 0.2, 0.055, candy("#ff5f8f" if i % 2 else "#fff3e6", rough=0.35, coat=0.6), loc=(0, 0, 0.0 + i * 0.1), rot=(math.radians(-12), 0, 0)) for i in range(3)]
    for o in (shaft, bar, arc, ring, *flukes, *caps):
        outline(o, 0.03)
    group([shaft, bar, *caps, ring, arc, *flukes, *rope], rot=FACE)


@icon
def leaf():
    parts = []
    for i, (rot, s, c) in enumerate([(-28, 1.0, ("#22a652", "#8ff06a")), (32, 0.8, ("#2fbf5a", "#b6ff3b"))]):
        pts = chaikin([(0, -0.05), (0.42, 0.45), (0, 1.25), (-0.42, 0.45)], 3)
        lf = slab(f"leaf{i}", [(x * s, z * s) for x, z in pts], 0.12, gradient(f"lf{i}", c[0], c[1], lo=0, hi=1.2 * s, rough=0.25, coat=0.9), edge=0.05, segs=4)
        vein = box(f"v{i}", (0.03, 0.03, 0.72 * s), candy("#e8ffd0", rough=0.3, coat=0.5), loc=(0, -0.07, 0.48 * s), edge=0.01)
        outline(lf, 0.03)
        parts.append(empty(f"lp{i}", [lf, vein], loc=(0, -0.05 * i, -0.55), rot=(0, rot, 0)))
    stem = cylinder("stem", 0.045, 0.5, candy("#22a652", rough=0.3, coat=0.6), loc=(0, 0, -0.75), edge=0)
    group(parts + [stem], rot=FACE)


@icon
def cloud():
    mb = bpy.data.metaballs.new("cloud")
    mb.resolution = 0.04
    mb.render_resolution = 0.04
    for x, z, r in [(-0.62, -0.08, 0.48), (0.0, 0.18, 0.66), (0.6, -0.02, 0.5), (-0.25, -0.25, 0.5), (0.3, -0.25, 0.5)]:
        e = mb.elements.new()
        e.co = (x, 0, z)
        e.radius = r
    mbo = link(bpy.data.objects.new("cloud", mb))
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(mbo.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(mbo)
    ob = link(bpy.data.objects.new("cloudmesh", me))
    ob.scale = (1, 0.6, 1)
    ob.data.materials.append(gradient("cl", "#bcd4ff", "#ffffff", lo=-0.5, hi=0.5, rough=0.3, coat=0.7))
    for p in ob.data.polygons:
        p.use_smooth = True
    outline(ob, 0.04)
    group([ob], rot=FACE)


@icon
def sparkle():
    big = slab("big", star_points(4, 1.0, 0.26), 0.3, gradient("sp", "#ffb02e", "#fff3a0", lo=-1, hi=1, rough=0.2, coat=0.9, emit=0.15), edge=0.11, segs=6, round_corners=0.05)
    outline(big, 0.04)
    s1 = slab("s1", star_points(4, 0.36, 0.1), 0.14, candy("#ff7ab6", rough=0.2, coat=0.9), edge=0.04, segs=3)
    s1.location = (0.78, -0.05, 0.72)
    s2 = slab("s2", star_points(4, 0.26, 0.08), 0.12, candy("#7fd4ff", rough=0.2, coat=0.9), edge=0.03, segs=3)
    s2.location = (-0.8, -0.05, -0.68)
    outline(s1, 0.025)
    outline(s2, 0.025)
    group([big, s1, s2], rot=FACE)




@icon
def flag():
    pole = cylinder("pole", 0.06, 2.0, candy("#e8ecf8", rough=0.2, coat=0.8), loc=(-0.55, 0, 0), edge=0)
    ball = sphere("ball", 0.12, candy("#ffc93c", rough=0.2, coat=0.9), loc=(-0.55, 0, 1.04))
    pts = []
    for k in range(13):
        t = k / 12
        pts.append((-0.5 + 1.25 * t, 0.92 + 0.07 * math.sin(t * 5)))
    for k in range(12, -1, -1):
        t = k / 12
        pts.append((-0.5 + 1.25 * t, 0.08 + 0.36 * t + 0.07 * math.sin(t * 5)))
    pts[12] = (0.75, 0.55)
    cloth = slab("cloth", pts, 0.08, gradient("fg", "#ff2e63", "#ff6b8f", lo=0, hi=1, rough=0.25, coat=0.85), edge=0.03, segs=3)
    outline(cloth, 0.035)
    outline(pole, 0.03)
    group([pole, ball, cloth], rot=FACE)


@icon
def tree():
    trunk = cylinder("trunk", 0.13, 0.7, candy("#a0602c", rough=0.6, coat=0.1), loc=(0, 0, -0.65), edge=0.03)
    green = candy("#2fbf5a", rough=0.3, coat=0.7)
    blobs = [sphere("c0", 0.58, green, loc=(0, 0, 0.2)), sphere("c1", 0.42, candy("#3fd46a", rough=0.3, coat=0.7), loc=(-0.38, -0.1, -0.05)), sphere("c2", 0.4, candy("#27a84f", rough=0.3, coat=0.7), loc=(0.4, -0.05, -0.02))]
    for b in blobs:
        outline(b, 0.035)
    outline(trunk, 0.03)
    group([trunk, *blobs], rot=(0, 0, 0))


@icon
def pine():
    trunk = cylinder("trunk", 0.11, 0.5, candy("#a0602c", rough=0.6, coat=0.1), loc=(0, 0, -0.85), edge=0.03)
    tiers = []
    for i, (r, z) in enumerate([(0.7, -0.45), (0.55, 0.05), (0.4, 0.5)]):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=r, radius2=0.02, depth=0.75)
        c = from_bm(f"t{i}", bm, candy(["#1f9e55", "#25b060", "#2fc46c"][i], rough=0.3, coat=0.7))
        c.location = (0, 0, z)
        bevel(c, 0.05, 3, 40)
        smooth(c)
        outline(c, 0.03)
        tiers.append(c)
    group([trunk, *tiers], rot=(0, 0, 0))


@icon
def racecar():
    red = candy("#ff3d6e", rough=0.2, coat=0.95)
    body = slab("body", chaikin([(-1.0, -0.2), (1.05, -0.2), (1.05, 0.02), (0.55, 0.12), (0.25, 0.42), (-0.35, 0.42), (-0.55, 0.12), (-0.95, 0.1)], 1), 0.7, red, edge=0.1, segs=6)
    glass = slab("glass", [(0.18, 0.14), (0.42, 0.14), (0.2, 0.36), (-0.28, 0.36), (-0.32, 0.14)], 0.72, candy("#7fd4ff", rough=0.1, coat=1.0, emit=0.15), edge=0.04, segs=3)
    # The rear wing sits on two struts that stand on the deck, so it can't look like it's floating.
    wing = box("wing", (0.26, 0.86, 0.07), candy("#fff7ec", rough=0.25, coat=0.8), loc=(-0.86, 0, 0.36), edge=0.03)
    outline(wing, 0.025)
    strut = [box(f"strut{y}", (0.08, 0.07, 0.3), candy("#2a1250", rough=0.4, coat=0.3), loc=(-0.84, y, 0.2), edge=0.02) for y in (-0.26, 0.26)]
    stripe = slab("stripe", [(-0.9, -0.05), (0.95, -0.05), (0.95, 0.03), (-0.9, 0.03)], 0.72, candy("#fff7ec", rough=0.25, coat=0.8), edge=0.02, segs=2)
    num = cylinder("num", 0.16, 0.74, candy("#fff7ec", rough=0.25, coat=0.8), loc=(0.62, 0, 0.02), rot=(math.radians(90), 0, 0), edge=0.02)
    wheels = []
    for x in (-0.6, 0.62):
        for y in (-0.36, 0.36):
            wheels.append(cylinder(f"w{x}{y}", 0.27, 0.2, candy("#2a1250", rough=0.5, coat=0.2), loc=(x, y, -0.22), rot=(math.radians(90), 0, 0), edge=0.05))
            wheels.append(cylinder(f"h{x}{y}", 0.12, 0.22, candy("#ffc93c", rough=0.25, coat=0.8), loc=(x, y, -0.22), rot=(math.radians(90), 0, 0), edge=0.03))
    outline(body, 0.035)
    group([body, glass, wing, *strut, stripe, num, *wheels], rot=(0, 0, -20))


def tube(name, pts, r, material, closed=False):
    """A round tube along a path of 3D points (ribs, strings, handles)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts):
        p.co = (*co, 1)
    sp.use_cyclic_u = closed
    ob = link(bpy.data.objects.new(name, cu))
    ob.data.materials.append(material)
    ob = to_mesh(ob)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


@icon
def lantern():
    # A paper lantern lit from inside: a squashed glowing globe with gold ribs and caps.
    rx, rz = 0.82, 0.64
    paper = gradient("ln", "#b30d26", "#ff4a2e", lo=-0.7, hi=0.7, rough=0.42, coat=0.35, emit=0.06)
    body = sphere("body", 1.0, paper, scale=(rx, rx, rz))
    outline(body, 0.035)
    ribs = []
    goldm = gold()
    for k in range(6):
        a = math.radians(k * 30 + 15)
        pts = []
        for j in range(33):
            t = math.radians(-80 + 160 * j / 32)
            x, z = (rx + 0.005) * math.cos(t), rz * math.sin(t)
            pts.append((x * math.cos(a), x * math.sin(a), z))
        ribs.append(tube(f"rib{k}", pts, 0.022, goldm))
        ribs.append(tube(f"rib{k}b", [(-x, -y, z) for x, y, z in pts], 0.022, goldm))
    top = cylinder("top", 0.34, 0.16, goldm, loc=(0, 0, rz - 0.02), edge=0.04)
    bot = cylinder("bot", 0.3, 0.14, goldm, loc=(0, 0, -rz + 0.02), edge=0.04)
    loop = torus("loop", 0.14, 0.035, goldm, loc=(0, 0, rz + 0.2), rot=(math.radians(90), 0, 0))
    string = cylinder("string", 0.03, 0.22, goldm, loc=(0, 0, -rz - 0.16), edge=0)
    tassel = lathe("tassel", [(0.0, 0.0), (0.08, 0.0), (0.13, -0.15), (0.17, -0.42), (0.0, -0.42)], candy("#ff3b4e", rough=0.45, coat=0.3))
    tassel.location = (0, 0, -rz - 0.26)
    knot = sphere("knot", 0.08, goldm, loc=(0, 0, -rz - 0.27))
    for o in (top, bot, tassel):
        outline(o, 0.025)
    group([body, *ribs, top, bot, loop, string, tassel, knot], rot=(8, 0, 0))


def stripes(name, a, b, scale=3.0, angle=0.6, **kw):
    """Two-colour candy stripes running diagonally across an object."""
    m = principled(name + a + b, a, **kw)
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, angle, 0)
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = scale
    wave.inputs["Distortion"].default_value = 0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "EASE"
    els = ramp.color_ramp.elements
    els[0].position, els[1].position = 0.45, 0.55
    els[0].color = (*rgb(a), 1)
    els[1].color = (*rgb(b), 1)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs[0])
    nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    return m


@icon
def sweet():
    # A wrapped sweet: a striped ball with a twisted wrapper fanning out each side.
    ball = sphere("ball", 0.62, stripes("cs", "#ff4f9a", "#fff2f8", scale=2.2, angle=0.7, rough=0.18, coat=1.0), scale=(1.12, 0.9, 0.9))
    outline(ball, 0.035)
    wrap = candy("#ff8cc6", rough=0.25, coat=0.9)
    ends = []
    for side in (-1, 1):
        prof = [(0.0, 0.0), (0.13, 0.0), (0.16, 0.12), (0.3, 0.34), (0.48, 0.52), (0.52, 0.6), (0.0, 0.6)]
        e = lathe(f"end{side}", prof, wrap, segs=12)
        e.rotation_euler = (0, math.radians(90 * side), 0)
        e.location = (side * 0.62, 0, 0)
        e.scale = (1, 1, 1)
        smooth(e, 20)
        outline(e, 0.03)
        ends.append(e)
        knot = sphere(f"knot{side}", 0.15, wrap, loc=(side * 0.66, 0, 0), scale=(0.8, 1, 1))
        ends.append(knot)
    group([ball, *ends], rot=(0, -18, 0))


@icon
def peak():
    # Twin snowy mountains with a flag on the summit.
    def mountain(name, r, h, low, high, loc):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=r, radius2=0.04, depth=h)
        m = from_bm(name, bm, gradient(name, low, high, lo=-h / 2, hi=h / 2, rough=0.26, coat=0.8))
        m.location = (loc[0], loc[1], loc[2] + h / 2)
        bevel(m, 0.06, 4, 30)
        smooth(m, 50)
        outline(m, 0.035)
        # A snow cap whose lower edge drips in soft waves.
        snow_h = h * 0.36
        cap_r = r * 0.34 + 0.03
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=cap_r, radius2=0.05, depth=snow_h)
        slope = r / h
        for v in bm.verts:
            if v.co.z < 0:
                # Push the rim down in waves, and out so it stays on the mountain's surface.
                a = math.atan2(v.co.y, v.co.x)
                v.co.z -= 0.08 + 0.09 * math.sin(a * 7)
                rad = slope * (snow_h / 2 - v.co.z) * 1.05 + 0.03
                v.co.x, v.co.y = rad * math.cos(a), rad * math.sin(a)
        s = from_bm(name + "snow", bm, candy("#ffffff", rough=0.3, coat=0.7))
        s.location = (loc[0], loc[1], loc[2] + h - snow_h / 2 + 0.01)
        bevel(s, 0.04, 4, 30)
        smooth(s, 50)
        return [m, s]

    big = mountain("big", 1.0, 1.7, "#2448c8", "#5f93ff", (0.15, 0, -0.85))
    small = mountain("small", 0.7, 1.1, "#128c74", "#3fd6a6", (-0.7, 0.35, -0.85))
    pole = cylinder("pole", 0.025, 0.5, silver(), loc=(0.15, 0, 0.1 + 0.25 + 0.75), edge=0)
    flagm = slab("flag", [(0, 0), (0.38, -0.1), (0, -0.22)], 0.05, candy("#ff3d6e", rough=0.3, coat=0.7), edge=0.02, segs=3, round_corners=0.02)
    flagm.location = (0.17, 0, 1.33)
    outline(flagm, 0.02)
    group([*big, *small, pole, flagm], rot=(0, 0, 12))


@icon
def sun():
    """The sun in the play-screen sky: a glossy disc in a ring of soft rays."""
    sun_model("su", ("#ff8f1a", "#ffe04a"), ("#ff9f1c", "#ffd84d"))


@icon
def sun_set():
    """The same sun at sunset, deep orange to coral, for the middle of a climb."""
    sun_model("ss", ("#ff2a4a", "#ff9426"), ("#ff3a3a", "#ff8a26"))


def sun_model(key, core_cols, ray_cols):
    core = cylinder("core", 0.62, 0.34, gradient(key, *core_cols, axis="Z", lo=-0.62, hi=0.62, rough=0.16, coat=0.95, emit=0.12), rot=(math.pi / 2, 0, 0), edge=0.16)
    outline(core, 0.035)
    ray_mat = gradient(key + "r", *ray_cols, axis="Z", lo=-1, hi=1, rough=0.22, coat=0.85, emit=0.2)
    rays = []
    for k in range(10):
        a = math.pi / 2 + 2 * math.pi * k / 10
        r = slab(f"ray{k}", [(-0.16, 0.0), (0.16, 0.0), (0.0, 0.34)], 0.16, ray_mat, edge=0.05, segs=4, round_corners=0.05)
        r.location = (0.8 * math.cos(a), 0, 0.8 * math.sin(a))
        r.rotation_euler = (0, math.pi / 2 - a, 0)
        outline(r, 0.03)
        rays.append(r)
    group([core, *rays], rot=FACE)


@icon
def bell():
    """Reminders: a glossy gold bell with a clapper, tipped as if ringing."""
    body = lathe(
        "bell",
        [(0.0, 0.92), (0.2, 0.9), (0.36, 0.82), (0.46, 0.6), (0.52, 0.3), (0.6, 0.0), (0.74, -0.32), (0.9, -0.5), (0.92, -0.58), (0.86, -0.62), (0.0, -0.62)],
        gradient("bl", "#e97a00", "#ffcf33", axis="Z", lo=-0.7, hi=0.9, rough=0.18, coat=0.95),
    )
    bevel(body, 0.03, 3, 30)
    outline(body, 0.035)
    knob = sphere("knob", 0.14, gradient("kn", "#e97a00", "#ffcf33", axis="Z", lo=-0.15, hi=0.15, rough=0.2, coat=0.9), loc=(0, 0, 1.0))
    outline(knob, 0.025)
    clapper = sphere("clapper", 0.17, candy("#ff5fa2", rough=0.2, coat=0.9), loc=(0.12, 0, -0.74))
    outline(clapper, 0.025)
    # Two little motion arcs on either side.
    arcs = []
    for side in (-1, 1):
        a = torus(f"arc{side}", 1.12, 0.055, candy("#fff7ec", rough=0.25, coat=0.8, emit=0.2), loc=(0, 0, 0.18), rot=(math.pi / 2, math.radians(25 if side > 0 else -155), 0), arc=math.radians(50))
        outline(a, 0.02)
        arcs.append(a)
    group([body, knob, clapper, *arcs], rot=(-12, 14, 8))


def flat_faces(ob):
    """Keep long flat faces flat under smooth shading (bevelled thin shapes streak otherwise)."""
    mod = ob.modifiers.new("wn", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    mod.weight = 100
    return ob


@icon
def comet():
    """On Fire: a blazing candy ball trailing a flame tail up and away."""
    # The tail: a long flame lying along +X, round at the ball, tongues flickering off to a point.
    L = 2.1
    top, bot = [], []
    for i in range(1, 49):
        u = i / 48
        w = max(0.06, 0.6 * (1 - u) ** 0.75)
        top.append((u * L, w * (1 + 0.22 * math.sin(u * math.pi * 4.5) * u)))
        bot.append((u * L * 0.92, -w * (0.9 + 0.18 * math.sin(u * math.pi * 3.5 + 1) * u)))
    cap = [(-0.6 * math.sin(a), 0.6 * math.cos(a)) for a in (math.pi * k / 16 for k in range(17))]
    pts = chaikin(cap[:-1] + bot + top[::-1][1:], 2)
    tail = slab("tail", pts, 0.34, gradient("ct", "#ffa21f", "#e8173c", axis="X", lo=0.2, hi=1.9, rough=0.2, coat=0.9, emit=0.12), edge=0.075, segs=6)
    tail.location.y = 0.1
    flat_faces(tail)
    inner = slab("tin", [(x * 0.6, z * 0.52) for x, z in pts], 0.26, gradient("ci", "#fff6b0", "#ffb02e", axis="X", lo=0.0, hi=1.2, rough=0.2, coat=0.9, emit=0.4), edge=0.05, segs=5)
    inner.location.y = -0.04
    flat_faces(inner)
    outline(tail, 0.045)
    ball = sphere("ball", 0.44, gradient("cb", "#ff6a1f", "#ffd84a", lo=-0.4, hi=0.42, rough=0.15, coat=1.0, emit=0.25))
    ball.location.y = -0.1
    outline(ball, 0.04)
    shine = principled("shine", "#ffffff", rough=0.2, coat=0.0, emit=2.0)
    glint = place(sphere("g", 1.0, shine, scale=(0.12, 0.02, 0.05)), (-0.17, -0.53, 0.22), (0, -35, 0))
    dot = place(sphere("g2", 1.0, shine, scale=(0.035, 0.02, 0.035)), (-0.32, -0.5, 0.06), (0, 0, 0))
    tail_group = group([tail, inner], rot=(0, -34, 0))
    group([tail_group, ball, glint, dot], rot=(-6, 0, -4))


def main(names):
    out = os.path.join(ROOT, "renders")
    os.makedirs(out, exist_ok=True)
    for name in names or ICONS:
        reset()
        _mats.clear()
        ICONS[name]()
        fit()
        render(os.path.join(out, f"{name}.png"))
        print("rendered", name, flush=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    main(args)
