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
def heart():
    pts = []
    for i in range(48):
        t = 2 * math.pi * i / 48
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((x / 17, z / 17))
    pts = chaikin(pts, 2)
    ob = slab("heart", pts, 0.42, candy("#ff3d6e", rough=0.22, coat=0.9), edge=0.2, segs=10)
    outline(ob, 0.045)
    group([ob], rot=FACE)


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
    # An outer flame (orange to red) with a yellow heart.
    half = [(0, 1.15), (0.18, 0.78), (0.42, 0.62), (0.55, 0.3), (0.72, 0.42), (0.78, 0.05), (0.7, -0.45), (0.4, -0.8), (0, -0.92)]
    left = [(-0.7, -0.45), (-0.78, 0.0), (-0.66, 0.35), (-0.5, 0.18), (-0.38, 0.55), (-0.2, 0.62), (-0.12, 0.95)]
    pts = chaikin(half[:-1] + [(0, -0.92), (-0.4, -0.8)] + left, 3)
    outer = slab("flame", pts, 0.4, gradient("fl", "#ff3d3d", "#ffb02e", lo=-0.9, hi=1.0, rough=0.25, coat=0.8), edge=0.17, segs=8)
    core_half = [(0, 0.5), (0.2, 0.2), (0.38, -0.05), (0.38, -0.4), (0.2, -0.62), (0, -0.68)]
    core = chaikin(mirror_half(core_half), 3)
    inner = slab("core", [(x, z - 0.14) for x, z in core], 0.3, gradient("fc", "#ffc43d", "#fff3a0", lo=-0.8, hi=0.4, rough=0.2, coat=0.8, emit=0.25), edge=0.12, segs=6)
    inner.location.y = -0.16
    outline(outer, 0.045)
    group([outer, inner], rot=(-12, 0, 0))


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
def trophy():
    g = gold()
    cup = lathe(
        "cup",
        [(0.0, 0.0), (0.12, 0.0), (0.2, 0.05), (0.42, 0.25), (0.6, 0.55), (0.68, 0.95), (0.7, 1.12), (0.62, 1.12), (0.58, 0.95), (0.5, 0.6), (0.0, 0.42)],
        g,
    )
    stem = lathe("stem", [(0.0, -0.45), (0.13, -0.45), (0.09, -0.3), (0.07, -0.05), (0.14, 0.02), (0.0, 0.05)], g)
    base = box("base", (0.75, 0.55, 0.22), candy("#7b3fe4", rough=0.3, coat=0.8), loc=(0, 0, -0.6), edge=0.06)
    h1 = torus("h1", 0.27, 0.06, g, loc=(-0.66, 0, 0.72), rot=(math.radians(90), 0, 0), arc=math.pi * 1.1)
    h1.rotation_euler = (math.radians(90), math.radians(-81), 0)
    h2 = torus("h2", 0.27, 0.06, g, loc=(0.66, 0, 0.72), rot=(math.radians(90), math.radians(99), 0), arc=math.pi * 1.1)
    st = slab("st", star_points(5, 0.22, 0.1), 0.1, candy("#ffffff", rough=0.2, coat=0.6), edge=0.03, segs=4)
    st.location = (0, -0.64, 0.72)
    st.rotation_euler = (math.radians(-8), 0, 0)
    for o in (cup, base):
        outline(o, 0.035)
    group([cup, stem, base, h1, h2, st], rot=(0, 0, 0), loc=(0, 0, -0.3))


@icon
def crown():
    g = gold()
    band = lathe("band", [(0.72, -0.35), (0.78, -0.3), (0.8, 0.05), (0.72, 0.05), (0.7, -0.3)], g, segs=64)
    spikes = []
    for i in range(5):
        a = math.radians(90 + (i - 2) * 38)
        x, y = 0.74 * math.cos(a) * -1, -0.74 * math.sin(a)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.2, radius2=0.03, depth=0.6)
        sp = from_bm("spike", bm, g)
        sp.location = (x, y, 0.3)
        sp.rotation_euler = (0, 0, 0)
        for p in sp.data.polygons:
            p.use_smooth = True
        spikes.append(sp)
        spikes.append(sphere("ball", 0.09, g, loc=(x, y, 0.64)))
    gems = [
        sphere("g0", 0.12, principled("ruby", "#ff3d6e", rough=0.05, coat=1.0, transmission=0.3), loc=(0, -0.8, -0.15), scale=(1, 0.6, 1)),
        sphere("g1", 0.08, principled("sapph", "#3fa2ff", rough=0.05, coat=1.0), loc=(-0.42, -0.68, -0.15), scale=(1, 0.6, 1)),
        sphere("g2", 0.08, principled("sapph", "#3fa2ff", rough=0.05, coat=1.0), loc=(0.42, -0.68, -0.15), scale=(1, 0.6, 1)),
    ]
    outline(band, 0.03)
    group([band, *spikes, *gems], rot=(0, 0, 0))


@icon
def bulb():
    glass = principled("glass", "#ffe066", rough=0.08, coat=1.0, emit=0.9)
    globe = lathe("globe", [(0.0, 1.2), (0.25, 1.17), (0.5, 1.05), (0.62, 0.8), (0.58, 0.5), (0.42, 0.25), (0.32, 0.05), (0.0, 0.05)], glass)
    base = lathe(
        "base",
        [(0.0, -0.45), (0.12, -0.45), (0.22, -0.35), (0.3, -0.3), (0.33, -0.24), (0.3, -0.18), (0.33, -0.12), (0.3, -0.06), (0.33, 0.0), (0.33, 0.08), (0.0, 0.08)],
        silver(),
    )
    outline(globe, 0.035)
    group([globe, base], rot=(0, 0, 0), loc=(0, 0, -0.4))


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
    ribbon_l = slab("rl", [(-0.55, 1.1), (-0.15, 1.1), (0.15, 0.1), (-0.2, 0.1)], 0.08, candy("#2f5fe8", rough=0.45, coat=0.3), edge=0.02, segs=3)
    ribbon_r = slab("rr", [(0.15, 1.1), (0.55, 1.1), (0.2, 0.1), (-0.15, 0.1)], 0.08, candy("#f0305a", rough=0.45, coat=0.3), edge=0.02, segs=3)
    ribbon_l.location.y = ribbon_r.location.y = 0.12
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
    # The treasure: a glowing heap of gold with loose coins on top.
    heap = sphere("heap", 1.0, principled("heap", "#ffc53a", rough=0.3, metal=0.7, coat=0.4, emit=0.15), loc=(0, 0, -0.04), scale=(0.47, 0.31, 0.2))
    loose = [
        place(coin_model("c0", 0.2), (-0.2, -0.12, 0.12), (62, 0, 18)),
        place(coin_model("c1", 0.2), (0.18, -0.08, 0.14), (58, 0, -24)),
        place(coin_model("c2", 0.18, mark=False), (0.0, 0.06, 0.16), (20, 10, 0)),
        place(coin_model("c3", 0.18, mark=False), (-0.32, 0.08, 0.06), (25, -20, 0)),
        place(coin_model("c4", 0.18, mark=False), (0.33, 0.1, 0.06), (25, 25, 0)),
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
    ad = text("ad", "AD", 0.62, 0.05, candy("#ffffff", rough=0.3, coat=0.5))
    ad.location = (0, -0.06, -0.02)
    ring = torus("ring", 0.86, 0.11, candy("#ff3d5a", rough=0.2, coat=0.9), loc=(0, -0.12, 0), rot=(math.radians(90), 0, 0))
    bar = box("bar", (1.72, 0.2, 0.2), candy("#ff3d5a", rough=0.2, coat=0.9), loc=(0, -0.12, 0), edge=0.08)
    bar.rotation_euler = (0, math.radians(45), 0)
    outline(screen, 0.035)
    outline(ring, 0.03)
    group([screen, ad, ring, bar], rot=FACE)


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
    blobs = []
    for i, (c, x, z) in enumerate([("#ff5fa2", -0.62, 0.12), ("#ffd84d", -0.28, 0.46), ("#2be0ae", 0.18, 0.5), ("#4f8bff", 0.58, 0.22), ("#9b6bff", -0.46, -0.36), ("#ff8a3d", 0.02, -0.1)]):
        blobs.append(sphere(f"blob{i}", 0.2, candy(c, rough=0.15, coat=1.0), loc=(x, -0.1, z), scale=(1.0, 0.55, 0.85)))
    outline(board, 0.035)
    group([board, *blobs], rot=FACE)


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
