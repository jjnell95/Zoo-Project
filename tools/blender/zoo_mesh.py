"""Small construction primitives shared by the two original Blender studies."""
from math import cos, sin, tau
from functools import lru_cache

from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]


@lru_cache(maxsize=512)
def rgb(ink):
    return tuple(bytes.fromhex(ink.lstrip("#"))[i] / 255 for i in range(3))


def color(ink):
    return rgb(ink) if isinstance(ink, str) else ink


def local(p):
    """Model space is +Y up, positive X forward for a standing animal."""
    return (p[0], -p[2], p[1])


def basis(axis):
    d = Vector(axis).normalized()
    ref = Vector((1, 0, 0) if abs(d.x) < .9 else (0, 0, 1))
    v = d.cross(ref).normalized()
    return v.cross(d), v


class Mesh:
    def __init__(self, name):
        self.name = name
        self.points, self.colors, self.uv, self.weights = [], [], [], []
        self.faces, self.paint, self.soft = [], [], []
        self.surface = 'enamel'
        self.shade = False

    def vertex(self, p, ink, uv=(0, 0), weight=None):
        self.points.append(local(p))
        self.colors.append(color(ink))
        self.uv.append(uv)
        self.weights.append(weight)
        return len(self.points) - 1

    def face(self, indices):
        self.faces.append(indices)
        self.paint.append(self.surface)
        self.soft.append(self.shade)

    def polygon(self, corners, ink):
        self.face([self.vertex(p, ink) for p in corners])

    def join(self, row, end, closed=True):
        for i in range(len(row) if closed else len(row) - 1):
            j = (i + 1) % len(row)
            self.face((row[i], row[j], end[j], end[i]))

    def box(self, p, size, ink, angle=0):
        x, y, z = p
        w, h, d = (v / 2 for v in size)
        points = [self.vertex((x+sx*cos(angle)+sz*sin(angle), y+sy, z+sz*cos(angle)-sx*sin(angle)), ink)
                  for sy in [-h,h] for sx,sz in [(-w,-d),(-w,d),(w,d),(w,-d)]]
        self.face(points[:4][::-1])
        self.face(points[4:])
        self.join(points[:4], points[4:])

    def rod(self, a, b, radius, ink, sides=6, end=None, caps=True):
        u, v = basis(Vector(b)-Vector(a))
        rim = [cos(tau*i/sides)*u + sin(tau*i/sides)*v for i in range(sides)]
        bottom = [self.vertex(Vector(a)+radius*d,ink) for d in rim]
        top = [self.vertex(Vector(b)+(radius if end is None else end)*d,ink) for d in rim]
        self.join(bottom,top)
        if caps:
            self.face(bottom[::-1])
            self.face(top)

    def object(self, texture=None, embed=True):
        """`texture` is the colour map of the `Coat` UVs. With `embed` off it
        is for viewing in Blender only and the export carries the UVs alone."""
        geo = bpy.data.meshes.new(self.name)
        geo.from_pydata(self.points, [], self.faces)
        geo.update()
        if geo.validate():
            raise ValueError("Invalid source mesh")
        obj = bpy.data.objects.new(self.name, geo)
        bpy.context.scene.collection.objects.link(obj)
        colors = geo.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='POINT')
        for dest, value in zip(colors.data, self.colors):
            dest.color_srgb = (*value,1)
        geo.color_attributes.active_color = colors
        if texture:
            uv = geo.uv_layers.new(name="Coat")
            for loop in geo.loops:
                uv.data[loop.index].uv = self.uv[loop.vertex_index]
        slots = {}
        for name in dict.fromkeys(self.paint):
            mat = bpy.data.materials.new(name)
            if mat.node_tree is None:  # Blender 4. Later materials always have nodes.
                mat.use_nodes = True
            tree = mat.node_tree
            bsdf = tree.nodes.get('Principled BSDF')
            bsdf.inputs['Base Color'].default_value = (1,1,1,1)
            bsdf.inputs['Roughness'].default_value = .83
            if texture:
                image = tree.nodes.new('ShaderNodeTexImage')
                image.image = texture
                if embed:
                    tree.links.new(image.outputs['Color'], bsdf.inputs['Base Color'])
            slots[name] = len(geo.materials)
            geo.materials.append(mat)
        for face, material, soft in zip(geo.polygons, self.paint, self.soft):
            face.material_index = slots[material]
            face.use_smooth = soft
        return obj


def show_paint(obj):
    """Blender's glTF exporter writes the active vertex paint separately.
    Show the same product of linear paint and colour map in Blender. Use
    only on a copy for viewing. An export needs the white base factor."""
    for mat in obj.data.materials:
        tree = mat.node_tree
        base = tree.nodes.get('Principled BSDF').inputs['Base Color']
        attr = tree.nodes.new('ShaderNodeVertexColor')
        attr.layer_name = 'Paint'
        attr.location = (-710,-100)
        ink = attr.outputs['Color']
        image = next((n for n in tree.nodes if n.type == 'TEX_IMAGE' and n.image), None)
        if image:
            image.location = (-760,300)
            combine = tree.nodes.new('ShaderNodeMixRGB')
            combine.blend_type = 'MULTIPLY'
            combine.inputs['Fac'].default_value = 1
            combine.location = (-398,185)
            tree.links.new(image.outputs['Color'], combine.inputs[1])
            tree.links.new(ink, combine.inputs[2])
            ink = combine.outputs['Color']
        tree.links.new(ink, base)
