"""The Pineapple, a timber juice bar with a woven hip roof and tiled terrace."""
from math import sin, cos, tau, pi
from random import Random
from zoo_mesh import Mesh

DARK, WOOD, HONEY, GOLD = '472A24', '79503A', 'A36333', 'F0B349'
IVORY, JADE, PALM, SHADE = 'FFECC0', '16837C', '044643', '062D30'
CORAL, FRUIT = 'DF5031', 'F79B24'
TIMBER, REED, STONE = 'rough_wood', 'reed_roof_03', 'stone_brick_wall_001'


def sign(m, large, x, y, z):
    # A little four-letter sign drawn on two faces of the cafe.
    m.surface = 'enamel'
    def box(u,v,t,w,h,d,ink):
        if large:
            m.box((x+u,y+v,z+t),(w,h,d),ink)
        else:
            m.box((x-t,y+v*.86,z+u*.86),(d,h*.86,w*.86),ink)
    box(0,0,0,.827,.29,.054,DARK)
    box(0,0,.026,.8,.267,.021,GOLD)
    box(0,0,.04,.776,.239,.014,PALM)
    box(0,-.087,.048,.64,.009,.01,HONEY)
    for u in [-.347,.347]:
        box(u,0,.047,.022,.022,.009,GOLD)
    for i,word in enumerate(('C','A','F','E')):
        u = (i-1.5)*.157
        box(u-.05,0,.049,.025,.144,.012,IVORY)
        box(u,.067,.049,.118,.026,.013,IVORY)
        if word != 'C':
            box(u-.005,.006,.049,.101,.023,.012,IVORY)
        if word in 'CE':
            box(u,-.061,.049,.122,.023,.012,IVORY)
        if word == 'A':
            box(u+.05,0,.049,.025,.144,.012,IVORY)
    for i in range(3):
        box(.244+.009*i,.092+.006*i,.051,.017,.012,.01,IVORY)


def shell(m,r):
    m.surface = STONE
    m.box((0,.017,0),(2.992,.062,1.963),'845543')
    m.box((0,.061,0),(2.936,.04,1.935),'C17D4C')
    # Fired clay square paving, inlaid edge visible at park zoom.
    for i in range(16):
        for j in range(5):
            m.box(((i-7.5)*.181,.078,.142+j*.179),(.175,.012,.174),
                  r.choice(['D9A062','D89B62','C58B56','CC9365','DCA36C']))
    m.box((0,.065,.967),(2.94,.03,.022),'FFC466')
    m.surface = 'white_plaster_02'
    m.box((0,.561,-.931),(2.67,1,.049),'FFE7B9')
    for side in [-1,1]:
        m.box((side*1.31,.56,-.465),(.055,1,.908),'EDC78E')
    m.surface = TIMBER
    for j in range(3):
        m.box((0,.151+j*.102,-.025),(2.71,.094,.089),[WOOD,HONEY,'8B5230'][j])
    m.box((0,.422,.018),(2.75,.061,.214),DARK)
    m.box((0,.45,.018),(2.76,.027,.216),'C67B47')
    for x in (-1.346,-.456,.456,1.346):
        for z in (-.892,.012):
            m.box((x,.572,z),(.085,1.09,.094),WOOD)
            m.box((x,.16,z),(.11,.181,.116),DARK)
            m.box((x,.246,z),(.114,.026,.125),GOLD)
            m.box((x,.935,z),(.138,.086,.152),DARK)
            m.rod((x,.737,z),(x,1.011,z+(.24 if z>-.2 else -.19)),.042,HONEY,5)
    for z in (-.973,.088):
        m.box((0,1.016,z),(2.971,.16,.123),DARK)
        m.box((0,.994,z+.067),(2.966,.022,.019),GOLD)
    for side in [-1,1]:
        x = 1.342*side
        for i in range(8):
            m.box((x,.531,-.82+i*.101),(.044,.877,.095),
                  r.choice(['98603F','B37447','B77947','AA6B41']))
        for y in [.193,.369,.902]:
            m.box((x+side*.04,y,-.44),(.032,.058,.861),DARK)
        m.box((x+side*.061,.416,-.446),(.062,.066,.84),HONEY)
        m.box((x+side*.082,.457,-.446),(.066,.025,.842),GOLD)
    m.surface = 'enamel'
    sign(m,False,-1.377,.667,-.45)
    # A projecting sign clears the foremost course of reeds and the
    # lamps. Brass pegs and a pair of leaves frame the lettering.
    for dx in [-.352,.352]:
        m.box((dx,1.102,.214),(.029,.18,.216),DARK)
        m.rod((dx,1.241,.322),(dx,1.298,.322),.023,GOLD)
    sign(m,True,0,1.143,.321)
    # Broad open service windows, shadowed shelves and a chalk menu.
    m.box((0,.69,-.352),(2.641,.73,.042),'342525')
    for j in range(3):
        x = (j-1)*.9
        for offset in (-.368,.368):
            for k in range(6):
                m.box((x+offset,.485+.077*k,-.01),(.097,.069,.037),JADE if k%2 else '09605C')
        for y in (.51,.729):
            m.box((x,y,-.269),(.74,.036,.169),HONEY)
        if j==1:
            m.box((x,.72,-.122),(.457,.355,.032),'9A603D')
            m.box((x,.72,-.104),(.42,.323,.02),SHADE)
            for k in range(5):
                m.box((x-.047,.82-k*.047,-.088),(.18+.08*r.random(),.011,.009),IVORY)
                m.box((x+.136,.82-k*.047,-.088),(.034,.013,.009),GOLD)
        else:
            for k in range(8):
                u = x+(k-3.5)*.079
                high = .798+.042*r.random()
                m.rod((u,.747,-.212),(u,high,-.212),.029,r.choice([FRUIT,JADE,CORAL,IVORY]),6)
                m.rod((u,high,-.212),(u,high+.034,-.212),.014,GOLD,5)
            m.box((x,.481,.004),(.44,.049,.133),HONEY)
            for k in range(7):
                u = x-.177+k*.057
                m.rod((u,.494,.021),(u,.549+.027*r.random(),.021),.035,
                      r.choice([FRUIT,'AEB83A',CORAL,GOLD]),6,.023)
        for dx in [-.23,.265]:
            m.rod((x+dx,.467,.048),(x+dx,.561,.048),.023,IVORY,8,.036)
            m.rod((x+dx,.549,.048),(x+dx,.567,.048),.037,CORAL,8)
        m.rod((x,.952,.037),(x,.865,.037),.009,DARK,5)
        m.rod((x,.865,.037),(x,.791,.037),.025,GOLD,8,.088)
        m.rod((x,.791,.037),(x,.769,.037),.058,'FFF69E',7)

def kitchen(m):
    # Back-of-house entrance and shuttered kitchen windows. Stay inside
    # the paved lot at the bottom and below the overhang at the top.
    m.surface = TIMBER
    m.box((0,.152,-.969),(2.677,.201,.051),WOOD)
    m.box((0,.26,-.984),(2.677,.038,.056),HONEY)
    for x in [-1.312,-.405,.405,1.312]:
        m.box((x,.547,-.981),(.078,1.016,.085),DARK)
        m.box((x,.229,-.981),(.096,.05,.099),GOLD)
    m.box((0,.463,-.999),(.537,.838,.067),DARK)
    m.surface = 'enamel'
    m.box((0,.457,-1.04),(.429,.784,.035),PALM)
    for i in range(5):
        m.box(((i-2)*.079,.268,-1.059),(.068,.345,.017),JADE)
    m.box((0,.637,-1.061),(.357,.292,.043),HONEY)
    m.box((0,.637,-1.09),(.301,.241,.017),SHADE)
    m.box((0,.637,-1.1),(.017,.247,.017),GOLD)
    m.box((0,.637,-1.1),(.302,.016,.017),GOLD)
    m.rod((-.168,.395,-1.076),(-.168,.395,-1.125),.026,GOLD,8)
    for side in [-1,1]:
        x=side*.866
        m.box((x,.62,-.963),(.475,.426,.05),WOOD)
        m.box((x,.62,-.996),(.402,.354,.031),'1D4750')
        m.box((x,.626,-1.026),(.025,.367,.023),IVORY)
        m.box((x,.606,-1.026),(.413,.029,.024),IVORY)
        m.box((x,.398,-1.054),(.638,.046,.177),HONEY)
        m.box((x,.836,-1.022),(.611,.044,.091),GOLD)
        for edge in [-.294,.294]:
            m.box((x+edge,.628,-.983),(.129,.39,.055),PALM)
            for i in range(6):
                m.box((x+edge,.478+i*.059,-1.02),(.127,.042,.026),JADE)
        m.box((x,.452,-1.076),(.546,.092,.104),'BE5633')
        for i in range(9):
            pos = (x-.224+i*.057,.497,-1.083)
            blade(m,pos,i*2.4,.072,.08+.042*(i%3),.04,['29632B','65952B','A4BC2A'][i%3])
    # A painted sun and radiating fronds on the opposite gable.
    m.rod((1.363,.659,-.445),(1.392,.659,-.445),.195,PALM,16)
    m.rod((1.391,.659,-.445),(1.404,.659,-.445),.167,GOLD,16)
    m.rod((1.403,.659,-.445),(1.417,.659,-.445),.139,CORAL,16)
    for i in range(10):
        a = i*tau/10
        m.polygon([(1.422,.66,-.447),(1.422,.66+.127*cos(a),-.447+.127*sin(a)),
                   (1.422,.66+.136*cos(a+.29),-.447+.136*sin(a+.29))],IVORY)


def roof(m,r):
    m.surface = TIMBER
    m.box((0,1.091,-.458),(3.112,.073,1.33),'4D291E')
    # Overlapping reed courses run around the long ridge, with a broken
    # fringe. The hipped sides use the same pitches as the front.
    m.surface = REED
    center = -.441
    def ring(f,h,overhang=0):
        w,d = 1.57-f*.841+overhang,.709-f*.691+overhang
        return [(-w,h,center-d),(-w,h,center+d),(w,h,center+d),(w,h,center-d)]
    for i in range(6):
        t = i/6
        y = 1.094+t*.583
        low = ring(t,y-.037,.005)
        edge = ring(t,y,.026)
        high = ring((i+1)/6,y+.11)
        for j in range(4):
            k=(j+1)%4
            tint = ['C2853C','C88C48','D6984A','DBA357','DFAB5A','E1AB58'][i]
            m.polygon([low[j],low[k],edge[k],edge[j]],'955324')
            m.polygon([edge[j],edge[k],high[k],high[j]],tint)
            # Three-tone broken tips catch the sun across every course.
            # Follow the roof pitch to avoid a stack of flat-looking stripes.
            count = int((44-i*4) if j%2 else (22-i*3))
            def straw(t,up):
                return tuple(edge[j][b]*(1-t)*(1-up) + edge[k][b]*t*(1-up) +
                             high[j][b]*(1-t)*up + high[k][b]*t*up +
                             (.003 if b==1 else 0) for b in range(3))
            for strand in range(count):
                start = (strand+r.random()*.42)/count
                width = (.23+r.random()*.64)/count
                m.polygon([straw(start,.013),straw(start+width,0),
                           straw(start+.28*width,.2+r.random()*.44)],
                           r.choice(['BA7435','D08944','F2BA69','EDA854']))
    for j in range(4):
        a,b = ring(0,1.084,.019)[j],ring(0,1.084,.019)[(j+1)%4]
        n = 62 if j%2 else 26
        for i in range(n):
            t = (i+r.random()*.54)/n
            x = a[0]*(1-t)+b[0]*t
            z = a[2]*(1-t)+b[2]*t
            w = .025 + r.random()*.022
            dx,dz = (w,0) if j%2 else (0,w)
            drop = r.random()*.056
            m.polygon([(x-dx,1.09,z-dz),(x,1.033-drop,z),(x+dx,1.09,z+dz)],
                      r.choice(['B27636','C2853A','E6AC4C','996134']))
    m.surface = TIMBER
    for x in [-1,1]:
        for z in [-1,1]:
            m.rod((x*1.569,1.081,center+z*.723),(x*.733,1.684,center+z*.019),.028,WOOD)
    m.rod((-.922,1.68,center),(.922,1.68,center),.048,DARK,10)
    for x in [-.84,-.72,-.39,.39,.72,.84]:
        m.rod((x-.018,1.68,center),(x+.018,1.68,center),.054,GOLD,8)
    for x in [-.743,.743]:
        for side in [-1,1]:
            m.rod((x,1.576,center-.144*side),(x,1.811,center+.153*side),.023,HONEY)
    # Jewel-like pineapple finial with hand-laid diamond scales.
    m.surface = 'enamel'
    prev = None
    for j,rad in enumerate([.078,.151,.162,.164,.148,.107,.048]):
        row = [(rad*cos(tau*(i+.5*(j%2))/12),1.686+.049*j,
                center-rad*sin(tau*(i+.5*(j%2))/12)) for i in range(12)]
        if prev:
            for i in range(12):
                k = (i+1)%12
                pts = [prev[i],prev[k],row[k],row[i]]
                a = tau*(i+.75)/12
                peak = ((rad+.014)*cos(a),1.686+.049*(j-.5),center-(rad+.014)*sin(a))
                for h in range(4):
                    m.polygon([pts[h],pts[(h+1)%4],peak],['AA5020','E98215','FFC426','FFAD0B'][h])
        prev = row
    for i in range(14):
        a = i*2.4
        length = .224 if i<8 else .093
        y = 2.063 + .082*(i%3)/2
        blade(m,(0,1.941,center),a,length,y-1.941,.052,['336C29','97B628','6BA12A'][i%3])


def blade(m,p,a,length,rise,w,ink):
    x,y,z = p
    def pt(t,side,h):
        return (x+length*t*cos(a)-w*side*sin(a), y+h*rise, z+length*t*sin(a)+w*side*cos(a))
    tip = pt(1,0,1)
    mid = pt(.41,0,.91)
    for side in [-1,1]:
        edge = pt(.45,side,.69)
        for tri in ([p,edge,mid],[mid,edge,tip]):
            m.polygon(tri,ink)
            m.polygon(tri[::-1],ink)


def patio(m,r,seats):
    m.surface = 'enamel'
    for i,seat in enumerate(seats):
        x,z,y = seat['x'],seat['z'],seat['y']
        m.rod((x,.08,z),(x,.18,z),.035,DARK,6,.025)
        m.rod((x,y-.047,z),(x,y-.028,z),.054,HONEY,7)
        m.rod((x,y-.028,z),(x,y,z),.064,PALM if i<6 else CORAL,8)
    for j,x in enumerate([-1.04,-.35,.35,1.04]):
        z=.61
        m.rod((x,.08,z),(x,.285,z),.036,DARK,8)
        m.rod((x,.275,z),(x,.303,z),.156,WOOD,12)
        m.rod((x,.295,z),(x,.313,z),.144,'DEAC71',12)
        m.rod((x,.309,z),(x,.927,z),.012,HONEY)
        m.rod((x,.916,z),(x,.963,z),.022,GOLD)
        for i in range(12):
            angle = tau*i/12+j*.52
            def p(t,d,y):
                return (x+cos(angle+t*tau/12)*d,y,z-sin(angle+t*tau/12)*d)
            ink = IVORY if i%2 else [JADE,'0D7365',CORAL,'CF412A'][j]
            a,b,d,e = p(0,.314,.746),p(1,.314,.746),p(0,.168,.879),p(1,.168,.879)
            m.polygon([a,b,e,d],ink)
            m.polygon([d,e,(x,.932,z)],ink)
            edge = 'F9D680' if i%2 else ('054940' if j<2 else '9B361E')
            m.polygon([p(0,.314,.719),p(1,.314,.719),b,a],edge)
            m.polygon([p(0,.314,.72),p(.5,.311,.681),p(1,.314,.72)],ink)
    for side in [-1,1]:
        for z in [-.8,.099]:
            x=side*1.354
            m.rod((x,.049,z),(x,.248,z),.088,'AC4922',9,.13)
            m.rod((x,.228,z),(x,.258,z),.144,'DD6D3A',9)
            for i in range(10):
                blade(m,(x,.249,z),i*2.4,.086+.138*r.random(),.16+.235*r.random(),
                      .031+.02*r.random(),r.choice(['166042','44953B','7EB42F','B8CD34']))
            for i in range(4):
                blade(m,(x,.27,z),i*2.4,.096,.368+r.random()*.107,.031,[FRUIT,CORAL][i%2])


def build(spec, _scratch):
    m = Mesh("Rainforest cafe")
    r = Random(143)
    shell(m,r)
    roof(m,r)
    kitchen(m)
    patio(m,r,spec['seats'])
    obj = m.object()
    obj['zooId'] = 'rainforest_cafe'
    obj['zooKind'] = 'building'
    obj['seats'] = len(spec['seats'])
