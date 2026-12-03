# Luci, fotocamera e pavimento per guardare i modelli in Blender (non entra nei file esportati).
# Si esegue dopo costruisci.py: definisce guarda(posizione, punto, obiettivo_mm, larghezza, altezza).
import bpy, math, mathutils
sc = bpy.context.scene
co = bpy.data.objects.get('cam_anteprima')
if not co:
    cam = bpy.data.cameras.new('cam_anteprima')
    co = bpy.data.objects.new('cam_anteprima', cam); sc.collection.objects.link(co)
    for n, rot, e, c in (('k', (50, 0, 30), 3.0, (1, 0.95, 0.88)), ('f', (65, 0, -60), 1.2, (0.75, 0.85, 1)), ('r', (-50, 0, 20), 1.6, (1, 0.9, 0.75))):
        l = bpy.data.lights.new(n, 'SUN'); l.energy = e; l.color = c
        o = bpy.data.objects.new(n, l); sc.collection.objects.link(o); o.rotation_euler = [math.radians(a) for a in rot]
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.06, 0.05, 0.07, 1); bg.inputs[1].default_value = 3
sc.camera = co


def guarda(pos, punto, mm=60, w=1400, h=700):
    co.data.lens = mm; sc.render.resolution_x = w; sc.render.resolution_y = h
    co.location = pos; co.rotation_euler = (mathutils.Vector(punto) - mathutils.Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
