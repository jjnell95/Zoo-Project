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
SOURCES = {"rainforest_cafe": "zoo_cafe.py", "giraffe": "zoo_giraffe.py"}


def export(ids=(), folder=None, save_blend=False):
    dest = Path(folder or ROOT / "src" / "render" / "assets")
    dest.mkdir(parents=True, exist_ok=True)
    data = json.loads((ROOT / ".tmp" / "blender" / "anchors.json").read_text())
    window = bpy.context.window
    previous = window.scene
    if bpy.context.mode != 'OBJECT':
        raise RuntimeError("Switch Blender to Object Mode before exporting")
    for key in ids or SOURCES:
        source = STUDIO / SOURCES[key]
        scene = bpy.data.scenes.new("Zoo / " + key)
        window.scene = scene
        # Run from disk each time so changes also appear in interactive Blender.
        sys.path.insert(0, str(STUDIO))
        try:
            build = runpy.run_path(str(source))["build"]
            build(data[key], ROOT / ".tmp" / "blender")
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
