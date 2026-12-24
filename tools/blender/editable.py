"""Package a single temporary library as a standalone artist's workspace.

Runs only in a separate factory-startup Blender process. Saving an active
artist's entire file could otherwise include unrelated scenes and work.
"""
from pathlib import Path
import sys

import bpy
from mathutils import Vector


def studio(source, output):
    if not bpy.app.background or '--factory-startup' not in sys.argv:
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

    # Blender's glTF exporter writes the active vertex paint separately.
    # Preview the same product of linear paint and colour map in Blender.
    for mat in mesh.data.materials:
        tree = mat.node_tree
        base = tree.nodes.get('Principled BSDF').inputs['Base Color']
        attr = tree.nodes.new('ShaderNodeVertexColor')
        attr.layer_name = 'Paint'
        attr.location = (-710,-100)
        ink = attr.outputs['Color']
        if base.is_linked:
            image = base.links[0].from_node
            image.location = (-760,300)
            combine = tree.nodes.new('ShaderNodeMixRGB')
            combine.blend_type = 'MULTIPLY'
            combine.inputs['Fac'].default_value = 1
            combine.location = (-398,185)
            tree.links.new(image.outputs['Color'], combine.inputs[1])
            tree.links.new(ink, combine.inputs[2])
            ink = combine.outputs['Color']
        tree.links.new(ink, base)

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
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()), compress=True)


if __name__ == "__main__":
    studio(*map(Path, sys.argv[sys.argv.index('--')+1:]))
