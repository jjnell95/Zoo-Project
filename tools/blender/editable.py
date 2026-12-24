"""Package a single temporary library as a standalone artist's workspace.

Runs only in a separate factory-startup Blender process. Saving an active
artist's entire file could otherwise include unrelated scenes and work.
"""
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from zoo_mesh import show_paint


def studio(source, output):
    # True for `blender --background --factory-startup` and for the bpy module.
    if not bpy.app.background or not bpy.app.factory_startup:
        raise RuntimeError("Use bake.mjs --blend to prepare the workspace")
    with bpy.data.libraries.load(str(source)) as (library, data):
        data.scenes = list(library.scenes)
    scene, = data.scenes
    previous = bpy.context.scene
    scene.world = previous.world.copy()
    bpy.context.window.scene = scene
    bpy.data.scenes.remove(previous)
    scene.view_settings.view_transform = 'Standard'
    mesh, = (obj for obj in scene.objects if obj.type == 'MESH')
    bpy.context.view_layer.objects.active = mesh
    for obj in scene.objects:
        obj.select_set(False)
        if obj.type == 'ARMATURE':
            obj.data.display_type = 'STICK'
            obj.show_in_front = False

    show_paint(mesh)
    bpy.context.view_layer.update()
    center = sum((Vector(p) for p in mesh.bound_box),Vector()) / 8
    tall = mesh.dimensions.z > 3
    eye = Vector((.52,-1,.27) if tall else (.65,-1,.55))
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.overlay.show_overlays = False
            view.shading.type = 'MATERIAL'
            view.region_3d.view_distance = max(mesh.dimensions) * 1.53
            view.region_3d.view_location = mesh.matrix_world @ center
            view.region_3d.view_rotation = eye.to_track_quat('Z','Y')
            view.region_3d.view_perspective = 'ORTHO'
    # The start-up cube, camera and lamp lost their scene above.
    bpy.data.orphans_purge(do_recursive=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()), compress=True)


if __name__ == "__main__":
    studio(*map(Path, sys.argv[sys.argv.index('--')+1:]))
