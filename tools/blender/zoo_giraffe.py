"""Waffles. Authored in the coordinates of the game's standing giraffe."""
from math import asin, cos, sin, pi, tau
from random import Random
import struct
import zlib

import bpy
from mathutils import Vector
import numpy as np

from zoo_mesh import Mesh, local, color, basis

PLAIN = (.951, .954)
BEIGE, IVORY, SEAL, COCOA = 'E0AC69', 'FFE7BE', '271A1A', '774026'


def coat_image(path):
    """A reticulated coat. The grain runs through the patches. Compute
    distances in rest space so the markings stay put under deformation."""
    w,h = 512,768
    rng = np.random.default_rng(3185)
    y,x = np.mgrid[0:h,0:w]
    a = x * 4 / w - 1.32
    b = (h-1-y) * 5.58 / h - .1
    u = a + .015*np.sin(b*15 + a*6) + .021*np.cos(8*b-6*a)
    v = b + .014*np.sin(21*a + 9*b) + .022*np.cos(8*b+7*a)
    d1,d2 = np.full_like(u,100),np.full_like(u,100)
    dye = np.zeros_like(u)
    for row in range(14):
        for col in range(10):
            x0 = -.66 + col*.411 + .198*(row%2) + rng.uniform(-.156,.156)
            y0 = .87 + row*.345 + rng.uniform(-.133,.133)
            patch = rng.uniform(.8,1.107)
            d = (u-x0)**2 + (v-y0)**2
            dye = np.where(d<d1,patch,dye)
            d2 = np.minimum(d2,np.maximum(d,d1))
            d1 = np.minimum(d1,d)
    band = np.sqrt(d2)-np.sqrt(d1)
    edge = .034 + .009*np.cos(a*20+b*6) + .008*np.sin(b*9-a*13)
    ink = np.clip((band-edge)*53+.4,0,1)*np.clip((b-1.14)*4.1,0,1)
    grain = .021*np.cos(b*23-a*8)+.035*np.sin(a*17+b*6)
    light = np.array([255,226,183])*(1+grain[:,:,None]*.56)
    umber = np.array([170,79,31])*(dye+grain-.174*np.minimum(d1*10,1))[:,:,None]
    tex = light + (umber-light)*ink[:,:,None]
    # Limit tiny tonal changes in the embedded PNG without banding edges.
    tex = np.clip(np.round(tex/3)*3,0,255).astype(np.uint8)
    tex[:95,-83:] = 255
    def chunk(kind,data):
        return (struct.pack('>I',len(data)) + kind + data +
                struct.pack('>I',zlib.crc32(kind+data)))
    rows = b''.join(b'\0'+row.tobytes() for row in tex)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' +
                     chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0)) +
                     chunk(b'IDAT',zlib.compress(rows,9))+chunk(b'IEND',b''))
    image = bpy.data.images.load(str(path),check_existing=False)
    image.pack()
    return image


def tint(shade,amount):
    return tuple(min(1,max(0,t*amount)) for t in color(shade))


def blend(a,b,s):
    return tuple(x*(1-s)+y*s for x,y in zip(color(a),color(b)))


def patch(x,y):
    return ((x+1.32)/4,(y+.1)/5.58)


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
    def __init__(self):
        super().__init__("Reticulated giraffe")
        self.shade=True
        self.surface='velvet'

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


def spine(y):
    if y<3.4:
        return mix('torso','neck',(y-2.42)/.693)
    if y<4.32:
        return mix('neck','neck2',(y-3.383)/.76)
    return mix('neck2','head',(y-4.42)/.416)


def body(m):
    # Dorsal and ventral silhouette, then half the width. A single mesh
    # sweeps from the haunch right through the shoulder into the poll.
    sections = [
        (-1.021,2.352,-1.017,2.289,.046),
        (-.979,2.464,-.981,2.09,.182),
        (-.852,2.597,-.843,1.942,.303),
        (-.668,2.672,-.615,1.842,.393),
        (-.413,2.726,-.332,1.742,.433),
        (-.128,2.819,.011,1.676,.456),
        (.137,2.957,.355,1.675,.448),
        (.315,3.032,.62,1.732,.388),
        (.417,3.063,.819,1.88,.302),
        (.489,3.108,.935,2.13,.285),
        (.543,3.143,.968,2.442,.264),
        (.635,3.253,1.008,2.767,.219),
        (.743,3.444,1.082,3.114,.182),
        (.904,3.705,1.21,3.452,.154),
        (1.063,3.966,1.353,3.776,.134),
        (1.19,4.204,1.459,4.059,.12),
        (1.285,4.434,1.536,4.325,.112),
        (1.365,4.653,1.623,4.52,.131),
        (1.408,4.773,1.578,4.682,.126),
        (1.459,4.802,1.543,4.723,.072)]
    rings=[]
    for tx,ty,bx,by,rz in smooth(sections):
        row=[]
        for j in range(20):
            ang=j*tau/20
            s=(cos(ang)+1)*.5
            x,y,z = tx*s+bx*(1-s),ty*s+by*(1-s),rz*sin(ang)
            # Cream runs further up the brisket and underside.
            brightness=.775+.21*s**.47
            shade=(brightness,min(1,brightness+.01),min(1,brightness+.024))
            # Follow the arc over the back rather than projecting the
            # broad tops of the shoulders onto one thin strip of paint.
            turn = max(0., min(1., (y-2.61)*1.64))
            cap = rz * (asin(cos(ang))-cos(ang))
            uv=patch(x+.051*z-.7*cap*turn,
                     y+.055*cos(ang)+cap*(.85-.59*turn))
            row.append(m.v((x,y,z),shade,spine(y) if x>.19 else 'torso',uv))
        rings.append(row)
    m.bridge(rings)

    # A short dark crest with irregular, individually tapered tips.
    random=Random(350)
    for i in range(42):
        t=i/41
        at = 7.36+9.61*t
        k=int(at)
        x,y=(a+(b-a)*(at-k) for a,b in zip(sections[k][:2],sections[k+1][:2]))
        length=.082+random.uniform(.01,.049)
        tilt=random.uniform(-.018,.018)
        m.spindle([(x+.062,y-.061,0,.053,.033),(x-.008,y+.009,0,.041,.031),
                   (x-length*.707,y+length*.52,tilt,.005,.004)],
                  ['924C27','492A1B',random.choice(['35241A','44291D','552616'])],
                  spine(y),5)

def leg(m,front,side,sole):
    label = 'front' if front else 'hind'
    name = 'R' if side>0 else 'L'
    upper,lower = label+'Upper'+name,label+'Lower'+name
    toe,_,z0=sole
    if front:
        rows = [
            (.502,2.737,.082,.053),(.54,2.52,.221,.16),(.627,2.229,.245,.192),
            (.627,1.996,.213,.191),(.57,1.813,.163,.149),(.569,1.619,.109,.101),
            (.604,1.378,.081,.079),(.618,1.152,.068,.061),(.638,1.012,.089,.072),
            (.639,.946,.086,.073),(.629,.887,.064,.058),(.61,.722,.047,.047),
            (.599,.421,.046,.041),(.596,.278,.056,.055),(.595,.235,.064,.064),
            (.61,.164,.049,.054),(toe,.109,.06,.065)]
    else:
        rows = [
            (-.623,2.539,.198,.104),(-.639,2.381,.295,.194),(-.633,2.134,.329,.232),
            (-.601,1.937,.287,.214),(-.551,1.773,.217,.168),(-.584,1.592,.155,.126),
            (-.642,1.454,.129,.106),(-.753,1.252,.087,.076),(-.811,1.088,.091,.072),
            (-.795,1.016,.089,.077),(-.774,.94,.07,.057),(-.768,.754,.049,.044),
            (-.763,.412,.048,.041),(-.761,.262,.064,.055),(-.743,.204,.06,.052),
            (-.727,.153,.044,.05),(toe,.108,.064,.066)]
    rings = []
    for x,y,w,d in smooth(rows):
        weight = mix('torso',upper,(2.51-y)/.391) if y>1.46 else mix(upper,lower,(1.15-y)/.3)
        row = []
        for i in range(12):
            a=i*tau/12
            # Slight inner shading at the knees and on the belly.
            inner = max(0,-side*sin(a))
            shade = tint('FFFFFF',.984-.164*inner-.156*max(0,1-y))
            px,pz=x+cos(a)*w,z0+d*sin(a)
            row.append(m.v((px,y,pz),shade,weight,patch(px,y)))
        rings.append(row)
    m.bridge(rings)
    # Each weight-bearing hoof has a paired set of toes with a cleft.
    for digit in [-1,1]:
        rings=[]
        for x,y,w,h in [(toe-.022,.155,.056,.034),(toe-.003,.123,.088,.046),
                        (toe+.016,.043,.107,.05),(toe+.014,.004,.103,.05)]:
            row=[]
            for j in range(8):
                a=j*tau/8
                spread=digit*(.037+.012*max(0,cos(a)))
                row.append(m.v((x+w*cos(a),y,z0+spread+h*sin(a)),
                               blend('2B2123','71534B',y/.16),lower))
            rings.append(row)
        m.bridge(rings)
        m.spindle([(toe-.046,.218,z0+.056*digit,.019),
                   (toe-.071,.168,z0+.06*digit,.007)],'6C5349',lower,5)


def ear(m,side):
    # A concave shell around the inner ear. The rim is a warmer, pale buff.
    joint='earR' if side>0 else 'earL'
    direction=Vector((-.194,.189,.358*side))
    origin=Vector((1.456,4.798,.107*side))
    normal=Vector((.986,.24,.121*side)).normalized()
    up=direction.cross(normal).normalized()
    normal=up.cross(direction).normalized()
    def leaf(u,v,z):
        return origin+direction*u+up*v+normal*z
    rings=[]
    for t,w in [(0,.023),(.18,.049),(.43,.094),(.61,.111),(.78,.094),(.936,.052),(1,.008)]:
        ring=[]
        for q,depth,ink in [(-1,.016,'D1A06B'),(-.845,.028,'FFE5BC'),(-.72,.017,'C08561'),
                            (0,-.024,'7E4433'),(.72,.017,'CB8A61'),(.845,.028,'FFE5BC'),
                            (1,.016,'CC8A4B'),(.64,-.025,'AB6E3C'),(0,-.046,'95532F'),(-.64,-.025,'BD7E3C')]:
            ring.append(m.v(leaf(t,w*q,depth*(.23+w*6.8)),ink,joint))
        rings.append(ring)
    m.bridge(rings)
    for q in [-.54,0,.54]:
        m.spindle([(*leaf(.213,0,.015),.013),(*leaf(.52,.066*q,.008),.003)],'F0BD87',joint,4)


def head(m):
    # Broad cheek bones give way to a convex bridge, a mobile upper lip
    # and a separate jaw. Keep the bridge lighter than the eye sockets.
    rings=[]
    for x,top,bottom,w in smooth([
        (1.317,4.785,4.69,.061),(1.357,4.864,4.608,.12),
        (1.469,4.931,4.539,.172),(1.562,4.933,4.506,.193),
        (1.669,4.887,4.497,.178),(1.751,4.856,4.489,.15),
        (1.839,4.752,4.447,.124),(1.942,4.653,4.393,.116),
        (2.048,4.567,4.346,.135),(2.121,4.489,4.322,.119),
        (2.154,4.403,4.332,.088),(2.16,4.366,4.344,.033)]):
        row=[]
        for j in range(16):
            a=j*tau/16
            h=(cos(a)+1)*.5
            y=bottom+(top-bottom)*h
            ink=blend('FFE6BC','D6914E',min(1,h*1.65))
            ink=blend(ink,'A26536',max(0,(h-.86)*6))
            muzzle=blend('CBA584','624338',h)
            ink=blend(ink,muzzle,max(0,min(1,(x-1.905)/.166)))
            row.append(m.v((x,y,w*sin(a)),ink,'head'))
        rings.append(row)
    m.bridge(rings)
    m.spindle([(1.558,4.543,0,.058,.124),(1.698,4.51,0,.064,.11),
               (1.872,4.411,0,.059,.087),(2.011,4.326,0,.062,.089),
               (2.087,4.306,0,.047,.096),(2.132,4.324,0,.021,.061)],
              [IVORY,IVORY,'EFCEA4','D6AF8F','BE9074','865C47'],'jaw',12)
    # The dark interior spans both moving lips. Vertices anchored to
    # different joints keep a soft corner at the hinge when calling.
    for side in [-1,1]:
        top,base=[],[]
        for x,y,d in [(1.836,4.438,.056),(1.951,4.38,.073),
                      (2.028,4.347,.078),(2.106,4.318,.061)]:
            top.append(m.v((x,y+.052,d*side),'392027','head'))
            base.append(m.v((x,y-.011,d*side),'693335','jaw'))
        if side > 0:
            m.join(base, top, False)
        else:
            m.join(top, base, False)
    m.oval((2.035,4.353,0),(.073,.024,.083),'864C48','jaw',-.2,8,4)
    m.oval((1.663,4.836,0),(.103,.073,.076),'BB7A3A','head',-.43)
    m.oval((1.734,4.833,0),(.069,.053,.066),'AE6E38','head')
    for s in [-1,1]:
        ear(m,s)
        # Ossicones. Dark tufts crown the permanent horns.
        m.spindle([(1.501,4.831,.086*s,.073),(1.478,4.91,.104*s,.061),
                   (1.441,5.037,.114*s,.036),(1.426,5.081,.116*s,.052),
                   (1.422,5.119,.116*s,.046),(1.418,5.14,.116*s,.021)],
                  ['CC8843','B16E35','996333','492918',SEAL,SEAL],'head',9)
        for j in range(6):
            m.spindle([(1.38+.014*j,5.091,.121*s,.014),
                       (1.358+.017*j,5.148+.014*sin(j*2.3),.13*s,.002)],SEAL,'head',4)
        # The teardrop nostril is bordered by a raised flexible lip.
        m.oval((2.06,4.461,.117*s),(.058,.041,.024),'AC8061','head',-.37)
        m.oval((2.076,4.466,.132*s),(.041,.022,.014),SEAL,'head',-.47)
        m.spindle([(1.922,4.392,.091*s,.006),(2.012,4.357,.107*s,.009),
                   (2.084,4.34,.094*s,.011),(2.142,4.342,.062*s,.004)],'422D27','jaw',6)
        m.spindle([(2.14,4.344,.061*s,.006),(2.15,4.34,0,.006)],'412523','head',6)
        # Individual cheek flecks and brow.
        for x,y,z,w in [(1.418,4.747,.154,.038),(1.49,4.694,.172,.026),
                        (1.558,4.635,.18,.022),(1.563,4.856,.163,.029),
                        (1.655,4.593,.15,.017),(1.809,4.653,.13,.009)]:
            m.oval((x,y,s*z),(w*1.14,w,w*.41),'A0592B','head',.1,6,3)
        eye='blinkR' if s>0 else 'blinkL'
        m.oval((1.636,4.748,.174*s),(.116,.098,.046),'F9D493','head',-.32)
        m.oval((1.645,4.756,.194*s),(.081,.063,.039),'A66D39','head',-.21)
        m.oval((1.658,4.761,.213*s),(.063,.05,.038),'261A17',eye,-.174)
        m.oval((1.672,4.761,.238*s),(.041,.039,.019),'824722',eye)
        m.oval((1.678,4.767,.246*s),(.032,.034,.015),'17151A',eye)
        m.oval((1.691,4.787,.261*s),(.012,.012,.006),'FFFBE9',eye,0,8,4)
        m.oval((1.651,4.751,.255*s),(.006,.006,.004),'DEDAAC',eye,0,6,3)
        m.spindle([(1.556,4.781,.192*s,.008),(1.602,4.81,.221*s,.014),
                   (1.66,4.812,.223*s,.011),(1.722,4.783,.197*s,.006)],SEAL,eye,6)
        for j in range(6):
            x=1.587+.02*j
            m.spindle([(x,4.809,.223*s,.005),(x-.013,4.827-.008*cos(j),.249*s,.001)],
                      '291B15',eye,4)

def tail(m):
    m.spindle([(-.914,2.491,0,.067),(-1.026,2.327,0,.043),
               (-1.091,2.081,0,.029),(-1.119,1.806,0,.021),
               (-1.122,1.62,0,.03),(-1.129,1.433,0,.057),(-1.124,1.234,0,.061),
               (-1.081,1.058,0,.019)], [COCOA,BEIGE,IVORY,IVORY,COCOA,'351E1B',SEAL,SEAL],
              [mix('torso','tail',.51),'tail','tail','tail',mix('tail','tassel',.31),'tassel','tassel','tassel'])
    for i in range(10):
        a=i*tau/10
        m.spindle([(-1.121,1.59,0,.023),(-1.125+.051*cos(a),1.319,.048*sin(a),.021),
                   (-1.08+.079*cos(a),1.083+.115*sin(a),.071*sin(a),.005)],
                  '342222' if i%2 else SEAL,'tassel',4)


def bind(obj,weights,joints):
    # glTF uses absolute inverse binds. The same pivots exist in the game
    # and drive the articulated procedural versions at greater distances.
    arm=bpy.data.armatures.new('Giraffe')
    owner=bpy.data.objects.new('Giraffe',arm)
    owner['zooId']='giraffe'
    owner['zooKind']='species'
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


def build(spec,scratch):
    mesh=Skin()
    body(mesh)
    for i,sole in enumerate(spec['feet']):
        leg(mesh,i<2,1 if i%2==0 else -1,sole)
    head(mesh)
    tail(mesh)
    texture=coat_image(scratch/'reticulation.png')
    obj=mesh.object(texture)
    bind(obj,mesh.weights,spec['bones']+[
        {'name':'jaw','at':[1.578,4.574,0],'parent':'head'},
        {'name':'blinkR','at':[1.655,4.762,.222],'parent':'head'},
        {'name':'blinkL','at':[1.655,4.762,-.222],'parent':'head'},
        {'name':'tassel','at':[-1.125,1.61,0],'parent':'tail'},
    ])
