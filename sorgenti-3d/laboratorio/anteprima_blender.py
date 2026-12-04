# Anteprima: apre un .blend e salva una immagine da un punto di vista (blender -b file.blend -P anteprima_blender.py -- out.png x y z tx ty tz)
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
out = a[0]; c = [float(v) for v in a[1:7]]
def P(x, y, z): return Vector((x, -z, y))
sc = bpy.context.scene
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
cam.location = P(*c[:3]); d = P(*c[3:]) - cam.location
cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 28
sc.camera = cam
w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.82, 0.9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.2; sc.world = w
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.9, 0.2, 0.6); sc.collection.objects.link(sun)
for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT', 'CYCLES'):
    try: sc.render.engine = e; break
    except Exception: pass
if sc.render.engine == 'CYCLES': sc.cycles.samples = 24
sc.render.resolution_x = 1000; sc.render.resolution_y = 640
sc.render.filepath = out; bpy.ops.render.render(write_still=True)
