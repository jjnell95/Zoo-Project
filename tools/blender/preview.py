"""Studio stills of the source models, for a look before a game build.

Runs only in a separate background process, with a Blender executable or
the bpy module. Cycles on the processor is the only engine used. EEVEE and
Workbench need a display. Without one they abort the whole process, which
Python cannot catch. A new scene starts on EEVEE, so every scene made here
changes engine before anything else happens to it.
"""
from math import cos, radians, sin
from pathlib import Path
import json
import runpy
import sys

import bpy
from mathutils import Vector
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_zoo import ROOT, SOURCES, STUDIO
from zoo_mesh import show_paint

# 0 looks at the face or the entrance, 90 at the left side, 180 at the back.
ANGLES = (40, 90, 220)
TILT = 20
SAMPLES = 8
LONG = 640


def studio(key):
    scene = bpy.data.scenes.new("Preview / " + key)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = SAMPLES
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.render.use_persistent_data = True
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 3
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'Standard'
    bpy.context.window.scene = scene
    return scene


def lamp(scene, name, energy, spread):
    light = bpy.data.lights.new(name, 'SUN')
    light.energy = energy
    light.angle = radians(spread)
    obj = bpy.data.objects.new(name, light)
    scene.collection.objects.link(obj)
    return obj


def aim(obj, toward):
    obj.rotation_euler = (-toward).to_track_quat('-Z', 'Y').to_euler()


def render(key, spec, angles, folder):
    scene = studio(key)
    runpy.run_path(str(STUDIO / SOURCES[key]))["build"](spec, ROOT / ".tmp" / "blender")
    mesh, = (obj for obj in scene.objects if obj.type == 'MESH')
    show_paint(mesh)
    bpy.context.view_layer.update()
    corners = [mesh.matrix_world @ Vector(c) for c in mesh.bound_box]
    low = Vector(min(c[i] for c in corners) for i in range(3))
    high = Vector(max(c[i] for c in corners) for i in range(3))
    center, reach = (low + high) / 2, (high - low).length
    # Animals face +X. A building's entrance faces -Y here, +Z in the game.
    animal = any(obj.get('zooKind') == 'species' for obj in scene.objects)
    front, left = (Vector((1,0,0)), Vector((0,1,0))) if animal else (Vector((0,-1,0)), Vector((1,0,0)))
    up = Vector((0,0,1))

    # Neutral grey room. One soft key over the camera's left shoulder and a
    # weak light from behind turn with the camera, so each side reads alike.
    world = bpy.data.worlds.new("Studio")
    if world.node_tree is None:  # Blender 4
        world.use_nodes = True
    sky = world.node_tree.nodes['Background'].inputs
    sky['Color'].default_value = (.5,.5,.5,1)
    sky['Strength'].default_value = .9
    scene.world = world
    floor = bpy.data.meshes.new("Floor")
    r = reach * 40
    floor.from_pydata([(-r,-r,0),(r,-r,0),(r,r,0),(-r,r,0)], [], [(0,1,2,3)])
    paper = bpy.data.materials.new("Paper")
    paper.diffuse_color = (.42,.42,.42,1)
    if paper.node_tree:
        paper.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.42,.42,.42,1)
        paper.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
    floor.materials.append(paper)
    scene.collection.objects.link(bpy.data.objects.new("Floor", floor))
    key_light, rim = lamp(scene, "Key", 2.6, 9), lamp(scene, "Rim", .7, 20)
    camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    camera.data.type = 'ORTHO'
    camera.data.clip_end = reach * 12
    scene.collection.objects.link(camera)
    scene.camera = camera

    def eye(angle, tilt):
        a, t = radians(angle), radians(tilt)
        return (front * cos(a) + left * sin(a)) * cos(t) + up * sin(t)

    # One scale for every angle, so the turntable does not breathe.
    tall = high.z - low.z > max(high.x - low.x, high.y - low.y)
    width, height = (LONG * 3 // 4, LONG) if tall else (LONG, LONG * 3 // 4)
    views = [(str(a), eye(0, 89.9) if a == 'top' else eye(float(a), TILT)) for a in angles]
    span = 0
    for _, toward in views:
        across = up.cross(toward).normalized()
        rise = toward.cross(across)
        w = max(abs((c - center).dot(across)) for c in corners) * 2
        h = max(abs((c - center).dot(rise)) for c in corners) * 2
        span = max(span, w * max(1, height / width), h * max(1, width / height))
    camera.data.ortho_scale = span * 1.08
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = 100

    strip = np.zeros((height, width * len(views), 4), np.float32)
    for i, (name, toward) in enumerate(views):
        camera.location = center + toward * reach * 4
        aim(camera, toward)
        across = up.cross(toward).normalized()
        aim(key_light, (toward * .55 - across * .6 + up * .75).normalized())
        aim(rim, (-toward * .8 + across * .5 + up * .45).normalized())
        frame = folder / f"{key}-{name}.png"
        scene.render.filepath = str(frame)
        if scene.render.engine != 'CYCLES':
            raise RuntimeError("Only Cycles renders without a display")
        bpy.ops.render.render(write_still=True, scene=scene.name)
        image = bpy.data.images.load(str(frame))
        pixels = np.empty(width * height * 4, np.float32)
        image.pixels.foreach_get(pixels)
        strip[:, i*width:(i+1)*width] = pixels.reshape(height, width, 4)
        bpy.data.images.remove(image)
        frame.unlink()
    sheet = bpy.data.images.new("Sheet", width * len(views), height, alpha=False)
    sheet.pixels.foreach_set(strip.ravel())
    sheet.filepath_raw = str(folder / (key + ".png"))
    sheet.file_format = 'PNG'
    sheet.save()
    print(key, "preview", ", ".join(name for name, _ in views), "->", sheet.filepath_raw)


if __name__ == "__main__":
    import argparse
    if not bpy.app.background or not bpy.app.factory_startup:
        raise RuntimeError("Use bake.mjs --preview to render the stills")
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--angles", default=",".join(map(str, ANGLES)))
    parser.add_argument("ids", nargs="*")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    data = json.loads((ROOT / ".tmp" / "blender" / "anchors.json").read_text())
    args.out.mkdir(parents=True, exist_ok=True)
    for key in args.ids or SOURCES:
        render(key, data[key], args.angles.split(","), args.out.resolve())
