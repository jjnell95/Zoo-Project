"""Shared construction of a skinned animal. A species file such as
zoo_giraffe.py holds only its own sections, colours and extra joints."""
from math import cos, sin, pi, tau

import bpy
from mathutils import Vector
import numpy as np

from zoo_mesh import Mesh, ROOT, local, color, basis

# Left of the coat painting: vertex paint only. (The exporter turns V over.)
PLAIN = (-1., 2.)


def tint(shade,amount):
    return tuple(min(1,max(0,t*amount)) for t in color(shade))


def blend(a,b,s):
    return tuple(x*(1-s)+y*s for x,y in zip(color(a),color(b)))


def mix(a,b,t):
    if t <= .0001:
        return {a:1.}
    if t >= .9999:
        return {b:1.}
    s=t*t*(3-2*t)
    return {a:1-s,b:s}


def smooth(rows,steps=2):
    """Cubic interpolation through the section landmarks."""
    for i in range(len(rows)-1):
        a,b,c,d = rows[max(0,i-1)],rows[i],rows[i+1],rows[min(i+2,len(rows)-1)]
        for j in range(steps):
            t=j/steps
            yield tuple(y+.5*t*(z-x+t*(2*x-5*y+4*z-w+t*(3*(y-z)+w-x)))
                        for x,y,z,w in zip(a,b,c,d))
    yield rows[-1]


class Skin(Mesh):
    """One smooth weighted surface. `group` is a joint name or a dictionary
    of joint names and weights that sum to one. Leave `uv` out for parts
    that carry only vertex paint, such as a face, hooves or a tail."""
    def __init__(self,name,surface,plate=None,bare='FFFFFF'):
        super().__init__(name)
        self.shade=True
        self.surface=surface
        self.plate=plate
        self.bare=bare

    def coat(self,x,y):
        """The UV of a point of the standing animal's side elevation on its
        species' shared coat painting, the one the distant herd wears. The
        game multiplies the vertex paint by the painting, or by `bare`
        where its markings fade out, so paint these vertices as shading."""
        x0,y0,x1,y1=self.plate['frame']
        return ((x-x0)/(x1-x0),1-(y-y0)/(y1-y0))

    def v(self,point,ink,group,uv=PLAIN):
        return self.vertex(point,ink,uv,group if isinstance(group,dict) else {group:1.})

    def bridge(self,rings):
        prev=None
        for row in rings:
            if prev:
                self.join(prev,row)
            else:
                self.face(row[::-1])
            prev=row
        self.face(prev)

    def spindle(self,centers,ink,group,sides=8):
        # Cross-sections transported along a centreline. Used for the
        # eyebrow ridges, nostril rims, tufts, mane, lips and tail.
        points=[Vector(p[:3]) for p in centers]
        rim=[]
        u=None
        for i,(p,values) in enumerate(zip(points,centers)):
            axis=(points[min(len(points)-1,i+1)]-points[max(0,i-1)]).normalized()
            if u is None:
                u,v=basis(axis)
            else:
                v=axis.cross(u).normalized()
                u=v.cross(axis)
            shade=ink[i] if isinstance(ink,list) else ink
            joint=group[i] if isinstance(group,list) else group
            rim.append([self.v(p+values[3]*cos(tau*j/sides)*u+
                               values[-1]*sin(tau*j/sides)*v,shade,joint)
                        for j in range(sides)])
        self.bridge(rim)

    def oval(self,p,radii,ink,joint,angle=0,sides=10,bands=6):
        rings=[]
        for i in range(bands+1):
            a=(i/bands-.5)*pi*.97
            row=[]
            for j in range(sides):
                b=j*tau/sides
                x=radii[0]*cos(a)*cos(b)
                y=radii[1]*sin(a)
                z=-radii[2]*cos(a)*sin(b)
                row.append(self.v((p[0]+x*cos(angle)-y*sin(angle),
                                   p[1]+y*cos(angle)+x*sin(angle),p[2]+z),
                                  tint(ink,.914+.086*sin(a)),joint))
            rings.append(row)
        self.bridge(rings)


def plate_image(plate,bare):
    """The species' cell of the game's coat painting over the bare coat,
    for looking at in Blender. It is never linked for export."""
    sheet=bpy.data.images.load(str(ROOT/'src'/'render'/'patterns.webp'),check_existing=False)
    w,h=sheet.size
    pixels=np.empty(w*h*4,np.float32)
    sheet.pixels.foreach_get(pixels)
    bpy.data.images.remove(sheet)
    side=plate['side']
    col,row=plate['cell']
    # Blender counts rows from the bottom of the file.
    cell=pixels.reshape(h,w,4)[h-(row+1)*side:h-row*side,col*side:(col+1)*side]
    alpha=cell[:,:,3:]
    cell[:,:,:3]=cell[:,:,:3]*alpha+np.array(color(bare),np.float32)*(1-alpha)
    cell[:,:,3]=1
    image=bpy.data.images.new('Coat plate',side,side,alpha=False)
    image.pixels.foreach_set(cell.ravel())
    image.pack()
    return image


def bind(obj,weights,name,joints,bare=None):
    """Give the mesh an armature whose joints are the game's own pivots,
    from the anchors, plus any of jaw, blinkL, blinkR and tassel."""
    # glTF uses absolute inverse binds. The same pivots exist in the game
    # and drive the articulated procedural versions at greater distances.
    arm=bpy.data.armatures.new(name)
    owner=bpy.data.objects.new(name,arm)
    if bare:
        owner['zooCoat']=bare
    bpy.context.scene.collection.objects.link(owner)
    bpy.context.view_layer.objects.active=owner
    bpy.ops.object.mode_set(mode='EDIT')
    for joint in joints:
        bone=arm.edit_bones.new(joint['name'])
        bone.head=local(joint['at'])
        bone.tail=Vector(bone.head)+Vector((0,0,.126))
        if joint.get('parent'):
            bone.parent=arm.edit_bones[joint['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.parent=owner
    groups={j['name']:obj.vertex_groups.new(name=j['name']) for j in joints}
    for i,vertex in enumerate(weights):
        for group,w in vertex.items():
            groups[group].add([i],w,'REPLACE')
    obj.modifiers.new('Skin','ARMATURE').object=owner
