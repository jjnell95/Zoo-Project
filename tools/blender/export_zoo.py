"""Export Zoo Director sources with Blender 4.3 or the bpy module 5.x.

No editing of the user's objects."""
from pathlib import Path
import json
import runpy
import subprocess
import sys
import tempfile

import bpy

ROOT = Path(__file__).resolve().parents[2]
STUDIO = ROOT / "tools" / "blender"
ANCHORS = ROOT / ".tmp" / "blender" / "anchors.json"


def sources():
    """Every model with a source here: zoo_<content ID>.py. bake.mjs lists
    them and measures each one's rig or lot in the game's own code."""
    return {key: STUDIO / ("zoo_" + key + ".py") for key in json.loads(ANCHORS.read_text())}


def identify(scene, key, spec):
    """The importer matches a file to its content by these two properties
    of the first object. A source never names itself."""
    root, = (obj for obj in scene.objects if obj.parent is None)
    extras = {name: root[name] for name in root.keys()}
    for name in extras:
        del root[name]
    root['zooId'] = key
    root['zooKind'] = spec['kind']
    for name, value in extras.items():
        root[name] = value
    return root


def measure(key, spec, scene):
    """Stop here on what the game would refuse on loading, with the numbers."""
    mesh, = (obj for obj in scene.objects if obj.type == 'MESH')
    points = [mesh.matrix_world @ v.co for v in mesh.data.vertices]
    # The game's X, Y (up) and Z from Blender's X, Z and -Y.
    low, high = ([f(p[i] for p in points) for i in (0,2)] for f in (min, max))
    if spec['kind'] == 'species':
        (x0, _), (x1, top), size = spec['box']['min'], spec['box']['max'], spec['len']
        fits = (abs(high[1]-top) < .08*size and abs(low[1]) < .04*size and
                abs(high[0]-x1) < .09*size and abs(low[0]-x0) < .09*size)
        want = f"x {x0:.3f} to {x1:.3f}, y 0 to {top:.3f}"
    else:
        deep = max(abs(p[1]) for p in points)
        wide = max(abs(low[0]), abs(high[0]))
        fits = (wide < spec['w']/2+.36 and deep < spec['d']/2+.36 and
                abs(high[1]-spec['height']) < .06 and abs(low[1]) < .06)
        want = f"{spec['w']} by {spec['d']} tiles, {spec['height']} tall, on the ground"
    if not fits:
        raise ValueError(f"{key} spans x {low[0]:.3f} to {high[0]:.3f}, y {low[1]:.3f} to {high[1]:.3f}. "
                         f"The game expects {want}")


def export(ids=(), folder=None, save_blend=False):
    dest = Path(folder or ROOT / "src" / "render" / "assets")
    dest.mkdir(parents=True, exist_ok=True)
    data = json.loads(ANCHORS.read_text())
    files = sources()
    window = bpy.context.window
    previous = window.scene
    if bpy.context.mode != 'OBJECT':
        raise RuntimeError("Switch Blender to Object Mode before exporting")
    for key in ids or files:
        if key not in files:
            raise KeyError(f"No tools/blender/zoo_{key}.py for a species or building called {key}")
        source = files[key]
        scene = bpy.data.scenes.new("Zoo / " + key)
        window.scene = scene
        # Run from disk each time so changes also appear in interactive Blender.
        sys.path.insert(0, str(STUDIO))
        try:
            build = runpy.run_path(str(source))["build"]
            build(data[key], ROOT / ".tmp" / "blender")
            identify(scene, key, data[key])
            measure(key, data[key], scene)
            path = dest / (key + ".glb")
            result = bpy.ops.export_scene.gltf(
                filepath=str(path), export_format='GLB', use_active_scene=True,
                export_texcoords=True, export_normals=True, export_materials='EXPORT',
                export_vertex_color='ACTIVE', export_yup=True, export_skins=True,
                export_animations=False, export_extras=True, export_cameras=False,
                export_lights=False, export_copyright='Zoo Director / original artwork',
                # A third of the PNG's bytes. The game ships WebP already.
                export_image_format='WEBP', export_image_quality=90)
            if 'FINISHED' not in result:
                raise RuntimeError("GLB export failed")
            if save_blend:
                with tempfile.TemporaryDirectory() as tmp:
                    library = Path(tmp) / "drawing.blend"
                    bpy.data.libraries.write(str(library), {scene})
                    # The bpy module has no executable. Its interpreter is Blender.
                    blender = ([bpy.app.binary_path, '--background', '--factory-startup', '-t', '2',
                                '--python-exit-code', '1', '--python'] if bpy.app.binary_path
                               else [sys.executable])
                    subprocess.run(blender + [str(STUDIO / "editable.py"), '--', str(library),
                                              str(dest / (key + ".blend"))], check=True)
            print(key, path.stat().st_size, "bytes")
        finally:
            sys.path.pop(0)
            window.scene = previous
            objects = list(scene.objects)
            materials = {slot.material for ob in objects for slot in ob.material_slots if slot.material}
            meshes = [o.data for o in objects if o.type == 'MESH']
            rigs = [o.data for o in objects if o.type == 'ARMATURE']
            images = {n.image for m in materials if m.node_tree for n in m.node_tree.nodes
                      if n.type == 'TEX_IMAGE' and n.image}
            bpy.data.scenes.remove(scene)
            for group, items in ((bpy.data.objects, objects), (bpy.data.meshes, meshes),
                                 (bpy.data.armatures, rigs), (bpy.data.materials, materials),
                                 (bpy.data.images, images)):
                for item in items:
                    if not item.users:
                        group.remove(item)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path)
    parser.add_argument("--blend", action='store_true')
    parser.add_argument("ids", nargs="*")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    export(args.ids, args.out, args.blend)
