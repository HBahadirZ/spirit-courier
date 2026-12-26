"""Prepare, rig and export the generated courier and staff for the game.

Run headless:
  blender -b --factory-startup -P tools/blender/build_courier.py -- <body.fbx> <staff.fbx> <out_dir> [render_dir]

Output: courier.glb (skinned mesh + skeleton, no clips: the game poses the
bones in code) and staff.glb (rigid prop, origin at the grip, shaft along +Y).
Conventions: metres, Y up, origin at the feet, character facing +Z in glTF.
The script also poses test frames and prints a deformation audit.
"""
import bpy
import bmesh
import math
import sys
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
BODY_SRC, STAFF_SRC, OUT = argv[0], argv[1], argv[2]
RENDER = argv[3] if len(argv) > 3 else None

HEIGHT = 1.65      # courier stature in game units
STAFF_LEN = 1.45   # slightly taller than the shoulder
STAFF_GRIP = 0.42  # grip point as a share of length from the foot
TEX = 512          # texture size: the courier fills ~20% of a 1080p frame

# Landmarks in the source's normalised frame (x right-is-negative, -y forward,
# z from -0.5 at the soles to 0.5 at the crown), read from orthographic renders.
L = {
    'hips': (0, 0.0, -0.03), 'spine': (0, 0.0, 0.10), 'chest': (0, 0.0, 0.22),
    'neck': (0, 0.005, 0.31), 'head': (0, 0.0, 0.365), 'crown': (0, 0.0, 0.5),
    'clav': (0.02, 0.0, 0.285), 'shoulder': (0.105, 0.0, 0.29), 'elbow': (0.177, 0.01, 0.14),
    'wrist': (0.25, 0.0, 0.049), 'hand_end': (0.287, -0.005, -0.022),
    'hip': (0.05, 0.0, -0.035), 'knee': (0.058, -0.008, -0.244), 'ankle': (0.095, 0.012, -0.415),
    'toe': (0.1, -0.075, -0.485),
}


def P(name, side=1):
    x, y, z = L[name]
    return Vector((x * side * HEIGHT, y * HEIGHT, (z + 0.5) * HEIGHT))


def only(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def import_mesh(path):
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    new = [o for o in bpy.context.scene.objects if o not in before]
    mesh = [o for o in new if o.type == 'MESH'][0]
    for o in new:
        if o is not mesh:
            bpy.data.objects.remove(o, do_unlink=True)
    only(mesh)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return mesh


def flat_material(obj, name):
    """Base colour texture only, resized; the game shades it unlit in three bands."""
    src = obj.data.materials[0]
    img = None
    for n in src.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and 'normal' not in n.image.name and 'rough' not in n.image.name and 'metal' not in n.image.name:
            img = n.image
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 1.0
    bsdf.inputs['Metallic'].default_value = 0.0
    if img:
        img.scale(TEX, TEX)
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img
        nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def clean(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    for p in obj.data.polygons:
        p.use_smooth = True  # one normal per position: the ink hull stays closed


bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------------- body ----------------
body = import_mesh(BODY_SRC)
body.name = 'courier_body'
lo = Vector((min(v.co.x for v in body.data.vertices), min(v.co.y for v in body.data.vertices), min(v.co.z for v in body.data.vertices)))
hi = Vector((max(v.co.x for v in body.data.vertices), max(v.co.y for v in body.data.vertices), max(v.co.z for v in body.data.vertices)))
span = hi.z - lo.z
body.data.transform(Matrix.Translation((0, 0, -lo.z)))
body.data.transform(Matrix.Scale(HEIGHT / span, 4))
clean(body)
flat_material(body, 'courier')

# ---------------- skeleton ----------------
arm_data = bpy.data.armatures.new('courier_rig')
rig = bpy.data.objects.new('courier_rig', arm_data)
bpy.context.scene.collection.objects.link(rig)
only(rig)
bpy.ops.object.mode_set(mode='EDIT')
eb = arm_data.edit_bones


def bone(name, head, tail, parent=None, connect=False):
    b = eb.new(name)
    b.head, b.tail = head, tail
    if parent:
        b.parent = eb[parent]
        b.use_connect = connect
    return b


bone('hips', P('hips'), P('spine'))
bone('spine', P('spine'), P('chest'), 'hips', True)
bone('chest', P('chest'), P('neck'), 'spine', True)
bone('neck', P('neck'), P('head'), 'chest', True)
bone('head', P('head'), P('crown'), 'neck', True)
for s, side in (('R', -1), ('L', 1)):
    bone(f'clavicle_{s}', P('clav', side), P('shoulder', side), 'chest')
    bone(f'upperarm_{s}', P('shoulder', side), P('elbow', side), f'clavicle_{s}', True)
    bone(f'forearm_{s}', P('elbow', side), P('wrist', side), f'upperarm_{s}', True)
    bone(f'hand_{s}', P('wrist', side), P('hand_end', side), f'forearm_{s}', True)
    bone(f'thigh_{s}', P('hip', side), P('knee', side), 'hips')
    bone(f'shin_{s}', P('knee', side), P('ankle', side), f'thigh_{s}', True)
    bone(f'foot_{s}', P('ankle', side), P('toe', side), f'shin_{s}', True)
for b in eb:
    b.roll = 0
bpy.ops.object.mode_set(mode='OBJECT')

# automatic (bone heat) weights
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')

# weight cleanup: legs never reach the other side or above the crotch; the
# tunic above the crotch rides the hips; arms stay off the torso core
vg = {g.name: g for g in body.vertex_groups}
crotch = P('hip').z - 0.03
for v in body.data.vertices:
    x, z = v.co.x, v.co.z
    w = {body.vertex_groups[g.group].name: g.weight for g in v.groups}
    changed = False
    for s, side in (('R', -1), ('L', 1)):
        for part in ('thigh', 'shin', 'foot'):
            n = f'{part}_{s}'
            if n in w and w[n] > 0:
                k = 1.0
                if x * side < -0.01:
                    k = 0.0
                if part == 'thigh':
                    if z > crotch + 0.02:
                        k = 0.0
                    elif z > crotch - 0.07:
                        k *= max(0.0, (crotch + 0.02 - z) / 0.09)
                if k < 1:
                    w[n] *= k
                    changed = True
        for part in ('upperarm', 'forearm', 'hand', 'clavicle'):
            n = f'{part}_{s}'
            if n in w and w[n] > 0 and x * side < 0.0:
                w[n] = 0.0
                changed = True
    if changed:
        tot = sum(w.values())
        if tot < 1e-4:
            w = {'hips': 1.0} if z < P('spine').z else {'chest': 1.0}
            tot = 1.0
        for n in list(vg):
            if n in w:
                if w[n] > 0:
                    vg[n].add([v.index], w[n] / tot, 'REPLACE')
                else:
                    vg[n].remove([v.index])
        for n, val in w.items():
            if n not in vg and val > 0:
                body.vertex_groups.new(name=n).add([v.index], val / tot, 'REPLACE')

# ---------------- staff ----------------
staff = import_mesh(STAFF_SRC)
staff.name = 'staff'
zs = [v.co.z for v in staff.data.vertices]
slo, shi = min(zs), max(zs)
staff.data.transform(Matrix.Translation((0, 0, -slo)))
staff.data.transform(Matrix.Scale(STAFF_LEN / (shi - slo), 4))
staff.data.transform(Matrix.Translation((0, 0, -STAFF_LEN * STAFF_GRIP)))
clean(staff)
flat_material(staff, 'staff')

# ---------------- test poses + deformation audit ----------------
rest_edges = None
rest_co = [v.co.copy() for v in body.data.vertices]
edges = [(e.vertices[0], e.vertices[1]) for e in body.data.edges]
waist_z = P('spine').z


def posed_coords():
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    m = ev.to_mesh()
    co = [v.co.copy() for v in m.vertices]
    ev.to_mesh_clear()
    return co


def waist_width(co):
    xs = [c.x for c in co if abs(c.z - waist_z) < 0.03]
    return (max(xs) - min(xs)) if xs else 0


def aim(pb_name, direction):
    pb = rig.pose.bones[pb_name]
    bpy.context.view_layer.update()
    cur = pb.matrix.copy()
    y = (cur.to_3x3() @ Vector((0, 1, 0))).normalized()
    q = y.rotation_difference(Vector(direction).normalized())
    head = cur.translation.copy()
    rot = (q.to_matrix() @ cur.to_3x3()).to_4x4()
    rot.translation = head
    pb.matrix = rot
    bpy.context.view_layer.update()


def reset():
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()
    bpy.context.view_layer.update()


FWD = Vector((0, -1, 0))  # the source faces -Y


def d(fwd, up, side=0.0):
    return FWD * fwd + Vector((0, 0, up)) + Vector((side, 0, 0))


POSES = {
    'arms_down': {'upperarm_R': d(0, -1, -0.15), 'forearm_R': d(0.1, -1, -0.1), 'upperarm_L': d(0, -1, 0.15), 'forearm_L': d(0.1, -1, 0.1)},
    'stride': {'thigh_R': d(0.6, -0.8, -0.05), 'shin_R': d(0.1, -1, -0.05), 'thigh_L': d(-0.55, -0.85, 0.05), 'shin_L': d(-0.9, -0.6, 0.05),
               'upperarm_R': d(-0.4, -1, -0.15), 'upperarm_L': d(0.4, -1, 0.15)},
    'kneel': {'thigh_R': d(1, -0.1, -0.05), 'shin_R': d(0, -1, -0.05), 'thigh_L': d(-0.1, -1, 0.05), 'shin_L': d(-0.85, 0.5, 0.05)},
    'reach': {'upperarm_R': d(1, 0.2, -0.1), 'forearm_R': d(1, 0.3, -0.05), 'upperarm_L': d(0.2, 1, 0.15), 'forearm_L': d(0.1, 1, 0.1),
              'spine': d(0.35, 1), 'chest': d(0.3, 1)},
}

rest_waist = waist_width(rest_co)
print(f'AUDIT rest waist {rest_waist:.3f} m, {len(body.data.vertices)} verts, {len(body.data.polygons)} faces')
for name, aims in POSES.items():
    reset()
    order = ['hips', 'spine', 'chest', 'neck', 'head'] + [f'{p}_{s}' for s in 'RL' for p in ('clavicle', 'upperarm', 'forearm', 'hand', 'thigh', 'shin', 'foot')]
    for bn in order:
        if bn in aims:
            aim(bn, aims[bn])
    co = posed_coords()
    torn = 0
    worst = 1.0
    for a, b in edges:
        r0 = (rest_co[a] - rest_co[b]).length
        if r0 < 1e-6:
            continue
        r = (co[a] - co[b]).length / r0
        worst = max(worst, r, 1 / max(r, 1e-6))
        if r > 3 or r < 0.25:
            torn += 1
    ww = waist_width(co) / rest_waist if rest_waist else 0
    print(f'AUDIT {name}: torn {torn}/{len(edges)} ({100 * torn / len(edges):.2f}%), worst edge x{worst:.2f}, waist {ww:.2f}')
    if RENDER:
        sc = bpy.context.scene
        sc.render.engine = 'BLENDER_WORKBENCH'
        sc.display.shading.light = 'FLAT'
        sc.display.shading.color_type = 'TEXTURE'
        sc.render.resolution_x = sc.render.resolution_y = 700
        if not sc.world:
            sc.world = bpy.data.worlds.new('w')
        staff.hide_render = True
        cam = sc.camera
        if not cam:
            cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
            sc.collection.objects.link(cam)
            sc.camera = cam
            cam.data.type = 'ORTHO'
            cam.data.ortho_scale = HEIGHT * 1.25
        for view, loc in (('front', (0, -6, HEIGHT / 2)), ('side', (6, 0, HEIGHT / 2))):
            cam.location = loc
            cam.rotation_euler = (Vector((0, 0, HEIGHT / 2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = f'{RENDER}/pose_{name}_{view}.png'
            bpy.ops.render.render(write_still=True)
reset()

# ---------------- export ----------------
only(rig)
body.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=f'{OUT}/courier.glb', export_format='GLB', use_selection=True,
    export_animations=False, export_skins=True, export_yup=True, export_apply=False,
    export_tangents=False, export_image_format='WEBP', export_morph=False,
)
only(staff)
bpy.ops.export_scene.gltf(
    filepath=f'{OUT}/staff.glb', export_format='GLB', use_selection=True,
    export_animations=False, export_yup=True, export_image_format='WEBP',
)
print('EXPORTED', OUT)
