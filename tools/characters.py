"""Build the Городок cast with Blender 4.3 after npm ci.

blender -b --factory-startup -t 4 -P tools/characters.py
Pass '-- aleksei maria' to work on just a few characters.
Coordinates in the pattern are millimetres, (right, front, up). Each person
uses one skinned draw call. Flecks of local colour, seams, eyes, spectacles
and silhouette details are geometry so the cast needs no texture downloads.
"""
import bpy
from mathutils import Euler, Vector
import math
from math import sin, cos, tau, radians, pi as PI
from pathlib import Path
import random
import subprocess
import sys

OUT = Path(__file__).resolve().parents[1] / 'public' / 'models' / 'characters'

# Height scale, body breadth, female, age, skin, hair, iris, coat,
# lining, base layer, scarf, trousers, boots, hair style, clothing.
CAST = {
    'aleksei': (1.00, 1, False, 25, 'f6c2a3', '643627', '465f78', '526e3f', '31442c', 'b8b5ab', 'ce5826', '324458', '693e29', 'swept', 'traveller'),
    'maria': (.914, .90, True, 27, 'ffcfb7', '191c36', '3978a3', 'b7412c', '642635', '3e68b0', 'eaebea', '292e48', '6b3f34', 'bob', 'alpine'),
    'ivan': (1.01, 1.16, False, 31, 'e1a280', 'c4773d', '4d664a', 'f1dfc2', 'b13532', '823830', 'ba3635', '344e74', '5d3828', 'curly', 'shirt'),
    'olga': (.89, .93, True, 68, 'f6c4a3', '9d9faf', '82614d', '76354a', '39273d', '813048', '38666d', '3e2c3e', '392337', 'bun', 'shawl'),
    'sergey': (1.025, 1.02, False, 45, 'e3ad92', '252335', '425b72', '35344b', '1c1d30', '9e642c', '48435a', '383845', '48342d', 'shaggy', 'greatcoat'),
    'elena': (.939, .89, True, 38, 'ffd0b2', 'a44229', '38816d', '2e4939', '1c2b2c', 'fbefd5', '9d3928', '35333f', '613622', 'braid', 'field'),
    'father': (.99, .96, False, 67, 'eac3a9', 'bcbcc3', '446283', 'eee2cb', '656473', '546486', '803431', '30384b', '3c3333', 'brushed', 'lab'),
    'nina': (.86, .99, True, 73, 'edb89b', 'ddd4bb', '506a56', '784943', '634036', '4f585d', 'd19143', '5a3937', '4e3432', 'bob', 'garden'),
    'pavel': (1.035, 1.10, False, 50, 'dba180', '644231', '583c34', '335671', '162735', '29334b', '7891aa', '273648', '362f2b', 'brushed', 'driver'),
    'anya': (.90, .87, True, 23, 'ffccb2', 'c79047', '45808b', 'b56738', '804632', 'ffecce', '537473', '354b58', '853c22', 'braid', 'market'),
    'boris': (.967, 1.01, False, 65, 'e8b89a', 'aea29b', '5c645e', '594535', '36283a', '886b3c', '33584a', '485450', '472e2a', 'curly', 'clock'),
    'sveta': (.972, .92, True, 36, 'ecbb9a', '573632', '75523c', '267780', '285356', '203548', 'ebc663', '254458', '42352c', 'bun', 'engineer'),
    'yuri': (.99, 1.04, False, 32, 'ecb694', '402430', '375e71', '485049', '293639', '4b5b67', 'e69732', '3c4951', '433833', 'swept', 'work'),
}

# Local shopkeepers and staff, in village and city order. Keep them part of
# the same batch so a complete rebuild uses the same rigs and compression.
STAFF = {
    'galina':  (.891, 1.03, True, 54, 'eeb593', '864533', '497463', 'e0c692', '683036', 'eee5c9', 'a93835', '363445', '60392f', 'bun', 'apron'),
    'matvei':  (1.03, 1.15, False, 40, 'db9e7f', '533328', '749398', '648285', '584735', 'd8d0b9', 'e9b857', '39474e', '473734', 'shaggy', 'work'),
    'inna':    (.912, .88, True, 27, 'f9d0b5', '9e642f', '3a6b83', '396756', 'a05530', 'f0e0b8', 'f9cc78', '45455c', '824330', 'bob', 'apron'),
    'viktor':  (1.015, 1.00, False, 57, 'ebbea6', '85888c', '797249', 'e8ece6', '5b8090', '89b6b6', '325172', '344760', '452f2d', 'brushed', 'lab'),
    'polina':  (.933, .90, True, 31, 'f3b69b', '442634', '59818c', '3658a5', '233261', 'f2edcf', 'cd4c3b', '2a3650', '5f3d29', 'braid', 'post'),
    'lydia':   (.901, .99, True, 48, 'fed2bc', 'c89167', '568178', 'd8eae0', '4a9383', '519384', '396956', '403345', '463240', 'bob', 'medical'),
    'timur':   (.993, .98, False, 32, 'd69b75', '241c21', '6a4331', '92a0ac', '53352c', 'ffedd7', '854c35', '2d3748', '5f4037', 'curly', 'apron'),
    'oleg':    (.978, 1.13, False, 46, 'e7a781', 'a06539', '46515d', '79502e', '402739', 'ba8058', '52a089', '3e495c', '543d36', 'brushed', 'market'),
    'kirill':  (.964, 1.02, False, 60, 'ecb79d', 'a6a29c', '455776', '323843', '21212d', '706459', '895840', '32343a', '493435', 'shaggy', 'greatcoat'),
    'roman':   (1.018, 1.08, False, 51, 'd79a78', '654436', '57796f', 'f0cf94', '793934', 'fff4cf', 'a7442c', '364b52', '59352a', 'curly', 'shirt'),
    'irina':   (.947, .94, True, 41, 'e9b18e', '954432', '674d34', '274580', '192c5a', 'fff0db', '5dade1', '243048', '352941', 'bun', 'post'),
    'alina':   (.886, .90, True, 28, 'ffd4b7', 'ca7a3d', '458975', 'df9eac', '26483d', 'f9d3ab', '4d805d', '3f3c56', '70473a', 'braid', 'apron'),
    'lev':     (.943, .97, False, 66, 'e5bba0', 'dad1bf', '4d7589', '555847', '3d3133', 'd5bd82', 'a95930', '4c3e36', '583932', 'brushed', 'clock'),
    'dina':    (.953, .92, True, 35, 'e2ac8b', '332731', '684c35', '69b6b5', '2a686d', 'edebe1', 'f2f7db', '284650', '423448', 'bun', 'medical'),
    'vera':    (.938, .94, True, 42, 'f9c6ab', '50232b', '648887', '902e46', '612238', 'fee8c7', 'd9aa5b', '322938', '452933', 'bob', 'formal'),
    'maksim':  (1.032, 1.04, False, 36, 'dfa489', '352439', '416577', '313852', '232437', 'e4ecef', 'ab3443', '272f42', '302c34', 'swept', 'formal'),
    'tatyana': (.869, .97, True, 58, 'f0c0ae', 'b19b8e', '625239', '414d69', '262b47', 'e8d4ad', 'b97640', '4b4854', '594042', 'bun', 'shawl'),
    'artem':   (.988, .96, False, 26, 'fac5a4', 'b67944', '6c7949', '427679', '324555', 'f4e3c5', 'eddeaa', '4b423a', '73452e', 'shaggy', 'formal'),
    'larisa':  (.921, .96, True, 50, 'e6bb9e', '554040', '506c7c', '524564', '372841', 'd9b8c6', 'd5969a', '423b4c', '44323c', 'braid', 'formal'),
    'denis':   (.994, 1.02, False, 30, 'f1b898', '6d392b', '518985', '384758', '212837', '8ba4ac', 'e28441', '30404a', '413b37', 'swept', 'engineer'),
}
CAST.update(STAFF)

ink = '211c2a'
brass = 'd79f5c'
steel = 'c6c8bc'


def tone(c, k):
    if isinstance(c, str):
        c = tuple(int(c[n:n+2], 16)/255 for n in (0, 2, 4))
    return tuple(min(1., max(0, x * k)) for x in c)


def linear(c):
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in tone(c, 1)) + (1.,)


def loc(pt):
    x, depth, height = pt
    return (scale*x*.001, -scale*depth*.001, scale*height*.001)


def vertex(pt, color, joint):
    positions.append(loc(pt))
    colors.append(linear(color))
    weights.append(joint if isinstance(joint, dict) else {joint: 1.})
    return len(positions) - 1


def poly(ids):
    faces.append(tuple(ids))


def ntri():
    return sum(len(p)-2 for p in faces)


def section(z, w, d, x=0, y=0, n=8, square=1, tilt=0, warp=0):
    def p(a):
        return math.copysign(abs(a)**square, a)
    return [(x+w*p(sin(t)), y+d*p(cos(t)), z+tilt*cos(t)+warp*sin(3*t+.3))
            for t in (tau*i/n for i in range(n))]


def join(bottom, top):
    for i in range(len(bottom)):
        poly([bottom[i-1], bottom[i], top[i], top[i-1]])


def shape(joint, c, rows, n=8, square=1, caps=3, warp=0, tilt=0):
    """Tailored loft. A row may override the bone, colour and depth centre."""
    last = None
    for i, row in enumerate(rows):
        z, w, d, x, y, value, bone = list(row) + [0, 0, 1, joint][len(row)-3:]
        color = tone(c, value) if isinstance(value, (int, float)) else value
        points = section(z, w, d, x, y, n, square, tilt, warp if i and i<len(rows)-1 else 0)
        ring = [vertex(p, tone(color, 1-.045*(1-cos(tau*k/n))), bone) for k, p in enumerate(points)]
        if last:
            join(last, ring)
        elif caps & 1:
            poly(ring[::-1])
        last = ring
    if caps & 2:
        poly(last)


def oval(joint, c, x, y, z, w, d, h, n=7):
    shape(joint, c, [(z-h, .36*w, .36*d, x, y, .74), (z, w, d, x, y),
                     (z+h, .38*w, .38*d, x, y, 1.14)], n)


def ribbon(joint, c, path, back=False):
    """A cloth strip or ink line defined by (x,depth,z,half width) knots."""
    previous = None
    for i, (x, y, z, width) in enumerate(path):
        a, b = path[max(0, i-1)], path[min(len(path)-1, i+1)]
        dx, dz = b[0]-a[0], b[2]-a[2]
        length = max(.1, math.hypot(dx, dz))
        h, v = width*dz/length, -width*dx/length
        pair = [vertex((x-h, y, z-v), c, joint), vertex((x+h, y, z+v), c, joint)]
        if previous:
            indices = [*previous, *pair[::-1]]
            poly(indices[::-1] if back else indices)
        previous = pair


def patch(joint, c, points, back=False):
    pts = list(points)
    area = sum(p[0]*pts[(i+1)%len(pts)][2]-p[2]*pts[(i+1)%len(pts)][0] for i,p in enumerate(pts))
    if (area < 0) != back:
        pts.reverse()
    poly([vertex(v, c, joint) for v in pts])


def badge(joint, c, x, y, z, w, h, n=7, back=False):
    patch(joint, c, [(x+w*cos(tau*i/n), y, z+h*sin(tau*i/n)) for i in range(n)], back)


def mix(a, b, f=.5):
    return {a: 1-f, b: f}


def tube(joint, c, path, radius, n=5):
    """Solid piping. Build a ring normal to the centreline at each knot."""
    last=None
    for i, pt in enumerate(path):
        a,b=path[max(0,i-1)],path[min(len(path)-1,i+1)]
        delta=Vector(loc(b))-Vector(loc(a))
        u=delta.normalized().cross(Vector((0,1,0))).normalized()
        v=delta.normalized().cross(u)
        ring=[]
        for k in range(n):
            angle=tau*k/n
            normal=u*cos(angle)+v*sin(angle)
            p=Vector(pt)+Vector((normal.x,-normal.y,normal.z))*radius
            ring.append(vertex(p, tone(c,.91+.16*normal.z), joint))
        if last:
            join(last,ring)
        last=ring


def legs():
    for s, side in [(-1, 'R'), (1, 'L')]:
        thigh, shin, foot = ('Thigh.'+side, 'Shin.'+side, 'Foot.'+side)
        knee = mix(thigh, shin)
        x = s*103*breadth
        hip = s*94*breadth
        girth = .92 if female else 1.02
        # Pattern narrows into the boot. Keep an open knee in silhouette.
        shape(shin, pants, [
            (155, 64, 67, x, -7, .69), (230, 78*girth, 77, x, -5, .84),
            (272, 68*girth, 69, x, -7), (320, 71*girth, 79, x, -7, 1.03),
            (372, 76*girth, 84, x, -9, .91),(407, 74*girth, 80, x, -8, .86),
            (428, 73*girth, 76, x, -3, .97),
            (463, 68*girth, 72, x, 8, .78), (512, 74*girth, 78, x, 18, 1.10, knee),
            (539, 76*girth, 79, x, 18, .92, thigh),
            (559, 79*girth, 77, x, 9, .94, thigh), (578, 82*girth, 82, x, 8, 1.05, thigh), (714, 92*girth, 104, hip, 0, 1, thigh),
            (866, 108*breadth, 122, hip, -5, .71, thigh), (974, 94*breadth, 116, hip, 0, .72, mix(thigh, 'Hips'))
        ], n=16, warp=8)
        shape(foot, '29262c', [(0, 70, 142, x, 51, .61), (23, 75, 149, x, 53, .81), (30, 75, 149, x, 53, .92), (38, 73, 147, x, 53, 'ae774b')], n=16, square=.54, caps=1)
        shape(foot, leather, [
            (38, 74, 148, x, 54, .72), (73, 72, 144, x, 50, 1.05), (98, 70, 123, x, 33, 1.12),
            (133, 66, 88, x, 6, .84, mix(foot, shin)), (185, 71, 77, x, -5, 1, shin),
            (197, 75, 81, x, -5, .67, shin), (219, 74, 78, x, -5, 1.24, shin)
        ], n=16, square=.71, caps=2)
        for j in range(2):
            tube(foot,tone(leather,.69),[(x+(j*2-1)*55,150,82),(x+(j*2-1)*48,74,120),
                (x+(j*2-1)*42,61,154),(x+(j*2-1)*50,52,188)],3)
            tube(shin,tone(pants,.72),[(x+(j*2-1)*w*girth,y,z) for w,y,z in
                [(78,-5,259),(72,-7,320),(76,-9,372),(74,-8,407),(68,8,463)]],2)
        for i in range(3):
            z = 103 + i*16
            y = [145, 115, 91][i]
            ribbon(foot, 'c49664', [(x-35, y-15, z, 4), (x, y+4, z+2, 4), (x+35, y-15, z, 4)])
        # Topstitching, boot pull and folded trouser cuffs.
        shape(shin, tone(pants,1.2), [(210,75*girth,78,x,-7,.64),
              (232,79*girth,80,x,-5,.98), (259,76*girth,77,x,-6,.9)],16,caps=0,tilt=6)
        ribbon(shin, tone(leather,1.16),[(x,-83,123,11),(x,-93,186,11),(x,-86,225,11)],True)
        badge(shin, brass,x,-95,184,5,5,6,True)
    shape('Hips', pants, [(815, 138*breadth, 63), (857, 181*breadth, 90), (980, 177*breadth, 115)], 10)


def sleeves():
    for s, side in [(-1, 'R'), (1, 'L')]:
        upper, lower, hand = 'Arm.'+side, 'Forearm.'+side, 'Hand.'+side
        ox = s*(181*breadth)
        elbow, wrist = ox+s*62, ox+s*63
        r = (.92 if female else .987) * (.88 if outfit in ('lab', 'shirt') else 1)
        shape(upper, coat, [
            (871, 57*r, 60, wrist, 54, .64, lower), (916, 73*r, 75, wrist, 47, .91, lower),
            (932, 71*r, 72, wrist+s*4, 36, 1.07, lower),
            (959, 66*r, 68, wrist+s*6, 32, .76, lower),(981, 75*r, 77, wrist+s*7, 31, 1.05, lower),
            (1011, 77*r, 80, wrist+s*6, 22, .96, lower), (1065, 75*r, 79, elbow+s*4, 4, 1, lower),
            (1094, 69*r, 72, elbow, -6, .72, lower), (1122, 71*r, 85, elbow, -10, .98, mix(upper, lower)),
            (1154, 73*r, 77, elbow, -12, .8),(1170, 76*r, 81, elbow, -10, .94), (1270, 79*r, 89, ox+s*51, -4),
            (1362, 81*r, 92, ox+s*24, -5, 1.03), (1412, 63*r, 76, ox+s*10, -4, 1.09),
            (1434, 46, 58, ox+s*3, -4, 1.13, mix(upper, 'Chest')),
            (1441, 26, 32, ox, -4, 1.16, mix(upper, 'Chest'))
        ], n=16, warp=10)
        shape(lower, lining, [(855, 57*r, 56, wrist, 59), (889, 63*r, 64, wrist, 54)], n=16, caps=1)
        if outfit in ('shirt', 'engineer', 'work', 'driver', 'alpine'):
            band = 'fbdfb2' if outfit=='shirt' else scarf
            shape(upper, band, [(1210, 81*r, 88, ox+s*55, -8), (1241, 82*r, 93, ox+s*51, -6)], 16, caps=0)
            shape(lower, band, [(870, 63*r, 63, wrist, 56), (878, 64*r, 65, wrist, 55)], 16, caps=0)
        if outfit not in ('shirt', 'lab', 'shawl', 'garden'):
            # Contrast elbow patches and sleeve edging.
            seam=tone(coat, .68)
            ribbon(upper,seam,[(elbow,-92,1124,37),(elbow,-98,1156,43),(ox+s*55,-94,1204,32)],True)
            ribbon(lower,seam,[(elbow,-86,1051,24),(elbow,-94,1095,39),(elbow,-92,1125,37)],True)
            shape(lower,tone(coat,1.21),[(892,69*r,68,wrist,54),(901,72*r,73,wrist,50)],16,caps=0)
            ribbon(upper,tone(coat,.76),[(ox+s*45,-96,1261,1),(ox+s*26,-100,1355,3),(ox+s*4,-80,1411,1)],True)
            if outfit=='traveller':
                shape(upper,lining,[(1260,81*r,93,ox+s*51,-4),(1272,81*r,93,ox+s*50,-4)],16,caps=0)
        glove = skin if outfit in ('lab', 'shirt', 'shawl', 'clock', 'post', 'medical', 'formal', 'apron') else tone(leather, .80)
        # Tapered palm with individual curved fingers and an opposed thumb.
        shape(hand,glove,[(775,18,33,wrist,81,.77),(793,30,46,wrist+3*s,78,1.03),
             (824,32,48,wrist+4*s,69),(852,29,38,wrist,59,.89),(869,30,37,wrist,57,.78)],12)
        for i in range(4):
            x=wrist+s*(5-abs(1.5-i)*3)
            y=115-i*22
            z=[731,724,730,741][i]
            shape(hand,glove,[(z,5,6,x-s*21,y+7,.63),(z+6,12,11,x-s*19,y+7,.84),
                  (z+24,15,12,x-s*8,y+4,.91),(776,15,12,x+s*3,y,.82),
                  (794,17,12,x+s*4,y-3,1.08),(805,12,9,x,y-5,.88)],8)
            if glove==skin:
                badge(hand,'ebaa91',x,y+11,z+13,5,6,6)
        shape(hand,glove,[(768,7,10,wrist-s*40,129,.7),(777,15,15,wrist-s*38,130,.92),
              (800,18,18,wrist-s*31,125),(824,21,22,wrist-s*18,102,1.08),
              (847,15,24,wrist-s*9,86,.91)],10)
        if glove!=skin:
            shape(hand,glove,[(830,37,48,wrist,69,.69),(835,38,48,wrist,69,1.13),
                              (846,36,48,wrist,66,.96)],12,caps=0)
        if outfit=='shirt':
            shape(lower,coat,[(866,66*r,67,wrist,58),(899,69*r,69,wrist,55)],16,caps=0)
            for j in range(12):
                a=j*tau/12
                tube(lower,lining,[(wrist+70*r*sin(a+k*PI/12),56+70*cos(a+k*PI/12),z)
                    for k,z in [(0,874),(1,891),(2,874)]],3,4)


def inner_layer(hem, mid):
    """A fitted sweater under an open jacket. The outer two strips
    join the coat, so no fabric ends in mid-air when viewed in profile."""
    travel = outfit in ('alpine', 'traveller')
    chest = 'Chest'
    if travel:
        pattern = [(hem+6, 64, 155, 16, 'Hips'), (920, 66, 154, 17, 'Hips'),
                   (980, 70, 145, 17, 'Hips'), (1040, 66, 137, 16, mid),
                   (1110, 66, 141, 17, mid), (1180, 69, 151, 16, chest)]
    else:
        pattern = [(1063, 0, 141, 8, mid), (1110, 12, 142, 21, mid), (1180, 31, 151, 36, chest)]
    pattern.extend([(1250, 73 if travel else 53, 159, 16 if travel else 67, chest),
                    (1311, 77 if travel else 68, 156, 18 if travel else 80, chest),
                    (1343, 79 if travel else 74, 150, 17 if travel else 31, chest),
                    (1360, 81 if travel else 76, 144, 17 if travel else 71, chest),
                    (1419, 82, 116, 17 if travel else 38, chest),
                    (1455, 70, 99, 17 if travel else 21, chest), (1461, 69, 92, 14, chest)])
    if travel:
        pattern=[(z,w,y+4,edge,bone) for z,w,y,edge,bone in pattern]
    facing = lining if travel else tone(coat, 1.28)
    for side in (-1, 1):
        last = []
        for z,w,y,edge,bone in pattern:
            # Three strips form each half of the shirt, lapel and turn-under.
            if travel and z>1350:
                y+=5+(z-1350)*.09
            panel = y-0.16*w
            columns = [(0,y,shirt), (w,panel,tone(shirt,.86)),
                       (w,panel+5,facing), (w+edge,panel+4-.20*edge,facing),
                       (w+edge,panel+4-.20*edge,tone(facing,.72)),
                       (w+edge+7,panel-28-.22*edge,tone(facing,.61))]
            row = [vertex((side*x,d,z),c,bone) for x,d,c in columns]
            if last:
                for i in (0,2,4):
                    ids = (last[i], last[i+1], row[i+1], row[i])
                    poly(ids if side == 1 else ids[::-1])
            last = row
    if outfit=='lab':
        shape(chest,shirt,[(1419,80,78,0,10,.66),(1460,88,81,0,9),(1502,76,73,0,1,1.09)],18,tilt=-18)
        ribbon(chest, scarf, [(0, 146, 1100, 1), (0, 153, 1150, 19), (0, 162, 1250, 22), (0, 156, 1350, 15),
                               (0, 127, 1418, 19), (0, 104, 1453, 29)])
        for side in (-1,1):
            patch(chest, tone(shirt,1.29), [(side*9,116,1464), (side*75,94,1485), (side*51,145,1379)])
        for i in range(2):
            ribbon(chest, (ink,scarf)[i], [(108+i*13,137,1220,5), (108+i*13,132,1288+9*i,5)])
            badge(chest, brass,108+i*13,136,1288+9*i,5,4)
    if outfit=='greatcoat':
        shape(chest, shirt, [(1406,86,78,0,43,.94),(1474,81,73,0,40,1.10)],10,caps=2)
        for x in range(-5,6):
            path=[(x*w*.155,y+4-abs(x)*w*.023,z,1.8) for z,w,y,_,_ in pattern[1:10]]
            ribbon(chest, tone(shirt,.77),path)
    if outfit == 'alpine':
        ribbon('Hips', steel, [(0, y+7,z,3.5) for z,_,y,_,_ in pattern[:3]])
        for i in range(4,10,2):
            z,w,y,_,bone = pattern[i]
            ribbon(bone, tone(shirt,.75),[(-w+3,y-w*.16+3,z,3),(0,y+3,z-10,3),(w-3,y-w*.16+3,z,3)])
        ribbon(chest, steel, [(0, y+8+(max(0,z-1350)*.14), z, 3.5) for z,_,y,_,_ in pattern[2:]])
        shape(chest, shirt, [(1411,76,68,0,54,.78),(1466,74,66,0,45),(1488,77,66,0,43,1.14)], 10, caps=2)
        ribbon(chest,steel,[(0,145,1411,4),(0,119,1487,4)])
        badge(chest,steel,2,123,1460,7,18,6)
    if outfit == 'traveller':
        for i in (2,4,6,8):
            z,w,y,_,bone = pattern[i]
            badge(bone, ink, w+9,y+8-w*.16,z,9,9)
            badge(bone, brass, w+9,y+10-w*.16,z,5,5)
            ribbon(bone,ink,[(-w-12,y+8-w*.16,z-6,2),(-w-12,y+8-w*.16,z+6,2)])

def torso():
    long = outfit in ('greatcoat', 'lab', 'field', 'shawl', 'garden', 'market', 'clock', 'medical', 'apron')
    hem = 690 if long else 874
    mid = mix('Hips', 'Chest', .37)
    b = breadth
    waist = 159 if female else 188
    chest = 'Chest'
    shape('Hips', coat, [
        (hem, 205*b, 146, 0, 1, .69), (hem+27, 208*b, 150, 0, 1, .97),
        (982, 193*b, 136, 0, 0, .91), (1040, waist*b, 128, 0, 0, .78, mid),
        (1110, (waist+6)*b, 133, 0, 0, 1, mid), (1250, 206*b, 142, 0, 10, 1, chest),
        (1350, 218*b, 134, 0, 6, .96, chest), (1419, 224*b, 107, 0, 0, 1.04, chest),
        (1458, 165*b, 86, 0, 0, 1.16, chest), (1472, 85, 72, 0, 0, .78, chest)
    ], 24, square=.83, warp=4)
    shape('Neck', skin, [(1422, 71, 69, 0, -9, .58), (1515, 62, 61, 0, -2, .83),
                         (1575, 74, 74, 0, -3, .91, mix('Neck', 'Head'))], 18, caps=0)
    # Collars, facing, lapels and fastenings.
    if outfit in ('lab', 'greatcoat', 'traveller', 'alpine', 'field', 'clock', 'medical', 'formal', 'post'):
        inner_layer(hem, mid)
    elif outfit == 'shirt':
        shape(chest, lining, [(1432, 103, 88), (1487, 86, 80)], 10, caps=2)
        ribbon(chest, lining, [(41, 160, 1230, 20), (41, 148, 1360, 20), (41, 84, 1477, 20)])
        for i in range(5):
            badge(chest, shirt, 40, (163, 161, 155, 147, 127)[i], 1250+i*43, 12, 14, 4)
        shape(chest,lining,[(1424,112,117,0,2),(1448,108,114,0,2),(1483,90,96,0,2)],20,tilt=-11)
        for z,d in [(1434,119),(1471,103)]:
            tube(chest,coat,[(102*sin(a),d*cos(a),z) for a in [j*PI/18 for j in range(37)]],5.3)
        for i in range(14):
            tube(chest,coat,[(107*sin(a),115*cos(a),z) for a,z in
                 [(i*PI/7,1443),((i+.5)*PI/7,1463),((i+1)*PI/7,1443)]],3.4)
        for direction in (-1,1):
            ribbon(chest,coat,[(41+direction*15,164,1236,2.6),(41+direction*15,153,1360,2.6),
                               (41+direction*15,93,1466,2.6)])
        for i in range(5):
            y=(166,164,158,150,130)[i]
            badge(chest,'f3d4a9',40,y,1250+i*43,8,11,4)
            badge(chest,lining,40,y+1,1250+i*43,4,5,4)
    elif outfit != 'apron':
        ribbon(chest, lining, [(0, 158, 938, 7), (0, 159, 1250, 7), (0, 149, 1350, 7), (0, 105, 1461, 7)])
    if outfit in ('shirt', 'field', 'driver', 'garden', 'lab', 'greatcoat', 'work', 'market'):
        belt = lining if outfit in ('lab', 'shirt') else leather
        shape(mid, belt, [(1011, (waist+23)*b, 148, 0, 0, .8), (1052, (waist+19)*b, 144)], 24, square=.8, caps=0)
        if outfit == 'shirt':
            ribbon(mid, belt, [(95, 165, 809, 13), (58, 160, 931, 18), (70, 143, 1044, 22)])
        else:
            patch(mid, brass, [(-28, 161, 1012), (28, 161, 1012), (28, 161, 1052), (-28, 161, 1052)])
    if outfit not in ('shirt', 'alpine', 'shawl', 'garden', 'apron', 'formal', 'post'):
        for s in [-1, 1]:
            x = s*125*b
            shape(chest, tone(coat, .83), [(1117, 37, 12, x, 116), (1136, 49, 20, x, 116), (1224, 50, 21, x, 121)], 12, square=.42, caps=0)
            shape(chest, tone(coat, 1.12), [(1210, 50, 23, x, 123), (1237, 52, 22, x, 122)], 12, square=.43, caps=2)
            badge(chest, brass, x, 148, 1222, 6, 6)
        if outfit != 'traveller':
            for i,y in enumerate((151, 157, 164, 165, 152)):
                if outfit in ('lab', 'greatcoat', 'field', 'clock', 'medical') and i > 0:
                    break
                badge('Hips' if i==0 else mid if i==1 else chest, brass, 14,y,956+98*i,9,9)
    if outfit in ('traveller','alpine'):
        # A split hood, with a rolled lip and visible contrast lining.
        wool='918e90' if outfit=='traveller' else lining
        for direction in (-1,1):
            path=[]
            previous=None
            for i in range(25):
                t=i/24
                a=.48+(PI-.48)*t
                x=direction*sin(a)
                y=cos(a)
                z=1486-61*y-47*max(0,1-t*7)
                row=[]
                for w,d,h,c in [(144,152,-83,lining),(182,157,-42,coat),(173,151,-5,coat),
                         (166,147,2,tone(coat,1.37)),(153,139,2,lining),(132,132,-17,wool),
                         (119,126,-11,tone(wool,1.27)),(105,113,-25,wool),(88,102,-58,ink)]:
                    row.append(vertex((x*w,-29+y*d,z+h),c,chest))
                path.append((166*x,-29+147*y,z+2))
                if previous:
                    for j in range(len(row)-1):
                        pts=[previous[j],row[j],row[j+1],previous[j+1]]
                        poly(pts if direction>0 else pts[::-1])
                previous=row
            tube(chest,lining,path,3)
            if outfit=='traveller':
                tube(chest,'dacebc',[(direction*73,148,1396),(direction*80,156,1354),
                    (direction*74,167,1271),(direction*77,166,1252)],3.4)
                oval(chest,ink,direction*77,166,1254,5,5,8)
                tube(chest,'77737d',[(0,136,1432),(direction*38,123,1439),
                     (direction*68,113,1454),(direction*76,63,1473)],6)
    if outfit in ('field','greatcoat','work','market','clock'):
        shape(chest, lining, [(1372, 129, 119, 0, -43, .65), (1445, 185, 164, 0, -40),
                              (1513, 153, 143, 0, -43, 1.28), (1490, 86, 76, 0, -15, .69)], 24, caps=0, tilt=-36)
    if outfit in ('field', 'clock', 'work', 'market', 'engineer'):
        shape(chest, scarf, [(1389, 85, 87, 0, 42, .75), (1430, 122, 112, 0, 31),
                             (1452, 120, 112, 5, 26, .83), (1472, 121, 115, -3, 26, 1.09),
                             (1495, 103, 94, -8, 20, .96)], 24, tilt=-24, warp=8)
        ribbon(chest, scarf, [(-33, 178, 1180, 29), (-55, 179, 1300, 34), (-46, 161, 1385, 35), (-74, 123, 1472, 31)])
        for i in range(2):
            ribbon(chest, tone(scarf, .66), [(-66, 182, 1190+12*i, 3), (-8, 182, 1196+12*i, 3)])
    if outfit in ('shawl', 'garden'):
        # A woven triangular shawl over a pleated, high-collared dress.
        shape(chest, coat, [(1422,89,77),(1487,83,79),(1499,77,73,0,0,.71)],20,tilt=-15)
        for z,y in [(1402,124),(1342,150),(1288,159)]:
            badge(chest,brass,0,y,z,7,7,8)
        for side in (-1,1):
            for x in (32,64,96):
                ribbon(chest,lining,[(x*side,158-x*.06,1240,2.1),
                    (x*.7*side,145-x*.03,1350,2.5),(x*.58*side,99-x*.03,1455,1.5)])
            previous=None
            for i in range(33):
                t=i/32
                a=PI*t
                f=cos(a)
                row=[]
                edge=0
                for j,(z,w,d,v) in enumerate([(1121,326,174,.6),(1160,321,178,.93),
                        (1166,320,178,'d0b891'),(1175,316,177,.99),(1185,316,176,'e3c89f'),
                        (1190,314,176,.78),(1254,310,175,1),(1389,277,157,.91),
                        (1448,213,119,1),(1487,129,92,.84),(1490,123,93,1.3)]):
                    xx=side*(w*b*abs(sin(a))**.85+max(0,f)**2*(30+(1-j/10)*47))
                    yy=d*f
                    zz=z+40*(1-j/10)*f+8*cos(4*a)
                    if j==0: edge=(xx,yy,zz)
                    row.append(vertex((xx,yy,zz),tone(scarf,v+.025*(i%2)) if isinstance(v,float) or isinstance(v,int) else v,chest))
                if previous:
                    for j in range(len(row)-1):
                        pts=[previous[j],row[j],row[j+1],previous[j+1]]
                        poly(pts if side>0 else pts[::-1])
                previous=row
                x,y,z=edge
                tube(chest,tone(scarf,1.18),[(x,y,z+6),(x+4*side,y+3,z-20),
                     (x+7*side,y+6,z-38-7*sin(i*2))],3,4)
    if outfit in ('traveller', 'alpine'):
        start=len(weights)
        backpack()
        for v in range(start,len(weights)):weights[v]={'Pack':1.}

    if outfit == 'field':
        shape(chest,shirt,[(1445,76,73,0,34,.9),(1496,82,77,0,25),(1504,78,69,0,19)],20,tilt=-13)
        for i in range(19):
            a=(i-9)*PI/18
            tube(chest,'c8ad99',[(83*sin(a),25+79*cos(a),1496-13*cos(a)),
                                 (77*sin(a),36+74*cos(a),1450)],2)
        ribbon(chest, 'a7673d', [(176, 140, 970, 15), (0, 188, 1230, 15), (-139, 115, 1453, 15)])
        shape('Hips', leather, [(808, 111, 37, 150, 134), (980, 118, 49, 150, 134)], 16, square=.39)
        shape('Hips', 'a7643e', [(902, 121, 60, 150, 135), (984, 120, 54, 150, 135)], 16, square=.4)
        badge('Hips', brass, 150, 196, 918, 13, 18, 6)
    if outfit in ('engineer', 'work'):
        shape(mid, 'dcd5b9', [(1072, (waist+15)*b, 145), (1108, (waist+17)*b, 144)], 10, caps=0)


def staff_details():
    """Workwear and occupational cues readable from across a room."""
    chest, hips = 'Chest', 'Hips'
    mid = mix(hips, chest, .37)
    b = breadth

    def tag(x, y, z, edge, face):
        shape(chest, edge, [(z-20,44,5,x,y), (z+20,44,5,x,y)], 10, square=.3)
        patch(chest, face, [(x-40,y+6,z-14),(x+40,y+6,z-14),
                            (x+40,y+6,z+14),(x-40,y+6,z+14)])
        badge(chest, edge, x-26,y+7,z,8,8)
        for dz, w in ((5,41),(-4,26)):
            ribbon(chest, edge, [(x-9,y+7,z+dz,2),(x-9+w,y+7,z+dz,2)])

    def bow(c):
        for s in (-1,1):
            oval(chest,c,31*s,125,1429,30,13,24)
            ribbon(chest,tone(c,.7),[(9*s,140,1429,2),(44*s,140,1426,1)])
        oval(chest,tone(c,1.14),0,135,1427,12,10,15)

    if outfit=='apron':
        # Conform the bib to the torso and skirt at each joint boundary.
        # The two strips of binding continue up and over the shoulders.
        shape(chest,lining,[(1433,99,89),(1483,83,80)],16,tilt=-10)
        for s in (-1,1):
            ribbon(chest,scarf,[(s*x*b,y,z,15) for x,y,z in
                    [(86,149,1321),(100,110,1405),(109,81,1451),(105,32,1464)]])
            ribbon(chest,scarf,[(s*x*b,y,z,15) for x,y,z in
                    [(125,-105,1050),(111,-137,1264),(107,-94,1403),
                     (107,-68,1457),(105,32,1464)]],True)
        last=None
        for z,w,d,bend,shade,bone in [
                (699,169,160,47,.76,hips),(719,170,164,47,1.08,hips),
                (731,170,164,47,shirt,hips),(743,170,164,47,.95,hips),
                (975,158,152,43,.88,hips),(1040,143,143,44,.8,mid),
                (1110,147,148,43,.92,mid),(1250,113,165,18,1,chest),
                (1322,104,160,16,1.02,chest),(1338,104,157,16,shirt,chest)]:
            dye=tone(scarf,shade) if isinstance(shade,(int,float)) else shade
            row=[]
            for i in range(-7,8):
                t=i/7
                c=lining if abs(i)==7 else dye
                row.append(vertex((w*t*b,d-bend*t*t,z),tone(c,.97+.03*cos(i*2)),bone))
            if last:
                for j in range(14):
                    poly((last[j],last[j+1],row[j+1],row[j]))
            last=row
        for s in (-1,1):
            badge(chest,brass,s*85*b,158,1311,8,8,9)
            ribbon(hips,lining,[(s*91*b,144,857,3),(s*101*b,142,974,3)])
        shape(mid,lining,[(1019,(170 if female else 199)*b,150),
                          (1059,(170 if female else 199)*b,148)],20,square=.79,caps=0)
        patch(hips,tone(scarf,.84),[(-101*b,141,978),(-90*b,144,854),(0,169,841),
                                   (90*b,144,854),(101*b,141,978),(0,165,978)])
        ribbon(hips,shirt,[(-101*b,145,972,4),(0,168,972,4),(101*b,145,972,4)])
        if name=='galina':
            tag(0,169,1244,lining,shirt)
        elif name=='alina':
            for x,z,c in ((-32,1239,'fff5dc'),(10,1270,'eb8d90'),(36,1227,'ffc061')):
                ribbon(chest,'bbce81',[(0,167,1155,4),(x,167,z,3)])
                for i in range(6):
                    a=tau*i/6
                    badge(chest,c,x+15*cos(a),169,z+15*sin(a),11,11)
                badge(chest,'b36735',x,170,z,11,11)
        else:
            bow(lining)
            # Cup, handle and steam on the café bib.
            badge(chest,shirt,38,168,1235,17,16,12)
            badge(chest,scarf,38,169,1235,10,10,12)
            patch(chest,shirt,[(-37,170,1252),(-24,170,1206),(24,170,1206),(37,170,1252)])
            ribbon(chest,shirt,[(-42,170,1197,3),(42,170,1197,3)])
            for x in (-10,9):
                ribbon(chest,shirt,[(x,168,1262,3),(x+7,168,1275,4),(x-1,168,1292,1)])
    if outfit in ('formal','post','medical'):
        shape(chest,shirt,[(1420,82,78),(1491,75,73)],16,tilt=-13)
        for s in (-1,1):
            patch(chest,tone(shirt,1.14),[(s*5,114,1455),(s*69,94,1479),(s*51,143,1380)])
        if outfit=='formal':
            for i in range(3):
                badge(hips if not i else mid,brass,0,153,929+66*i,8,8)
            if name=='maksim':
                ribbon(chest,scarf,[(0,154,1133,3),(0,167,1190,22),
                       (0,167,1301,18),(0,124,1417,11),(0,117,1457,25)])
            elif name=='vera':
                bow(scarf)
                for s in (-1,1):
                    ribbon(chest,brass,[(s*x,y,z,4) for x,y,z in
                            [(16,151,1120),(71,159,1297),(83,151,1350),(91,98,1458)]])
            elif name=='artem':
                # Knitted, ribbed turtle neck.
                shape(chest,shirt,[(1400,81,78,0,38),(1481,85,85,0,25)],14,caps=2)
                for x in range(-4,5):
                    ribbon(chest,tone(shirt,.76),[(x*14,122-x*x,1409,2),(x*15,115-x*x,1480,2)])
            else:
                for k in range(-6,7):
                    oval(chest,'faebcb',k*11,159-1.2*k*k,1343+2*k*k,6,6,7)
            if name!='larisa':
                tag(-118*b,155,1311,lining,brass if name!='artem' else shirt)
        elif outfit=='medical':
            tag(-117*b,155,1306,lining,'f8f8e7')
            for w,h in ((32,10),(10,32)):
                patch(chest,'188f65',[(112*b+s*w,157,1335+t*h)
                         for s,t in ((-1,-1),(1,-1),(1,1),(-1,1))])
            if name=='dina':
                shape(mid,lining,[(1019,170*b,143),(1057,170*b,141)],20,caps=0)
        else:
            bow(scarf)
            if name=='polina':
                # Cross-body letter bag. The strap and case move with the torso.
                ribbon(chest,leather,[(143,167,983,21),(0,178,1220,21),(-71,169,1344,21),(-134,99,1453,21)])
                shape(hips,leather,[(798,105,36,137,137),(995,113,47,137,137)],14,square=.42)
                shape(hips,lining,[(885,118,58,137,137),(999,119,53,137,137)],14,square=.46)
                y,x,z=198,137,941
            else:
                tag(-115*b,155,1307,lining,shirt)
                y,x,z=160,118*b,1311
            patch(hips if name=='polina' else chest,shirt,
                  [(x+s*42,y,z+t*27) for s,t in ((-1,-1),(1,-1),(1,1),(-1,1))])
            ribbon(hips if name=='polina' else chest,coat,
                   [(x-42,y+1,z+26,3),(x,y+1,z-7,3),(x+42,y+1,z+26,3)])
    if name=='viktor':
        # Stethoscope over the lapels, with metal bell and eartips.
        tube(chest,ink,[(-106,166,1210),(-121,151,1351),(-98,94,1456),(-76,0,1475),
                        (0,-85,1461),(76,0,1475),(103,95,1456),(126,144,1363),
                        (130,149,1291)],8,8)
        for s in (-1,1):
            tube(chest,steel,[(130,149,1291),(130+s*30,153,1246),
                              (130+s*36,154,1188),(130+s*23,155,1172)],4)
            oval(chest,ink,130+s*21,155,1172,9,6,7)
        oval(chest,steel,-106,167,1202,28,11,28,12)
        badge(chest,lining,-106,180,1202,20,20,12)
    if name=='roman':
        # Worn tool roll with turning tools and contrasting brass ferrules.
        for i in range(3):
            x=39+i*37
            shape(hips,leather,[(903,9,10,x,163),(970,11,12,x,163,brass),
                                (979,13,13,x,163,'ac7141'),(1003+11*i,15,15,x,163,'d28a52')])
        shape(hips,leather,[(818,69,24,76,143,.8),(948,78,42,76,143)],12,square=.43)
        for x in (24,129):
            badge(hips,brass,x,185,932,6,6)
    if name in ('lev','oleg'):
        # Sloped wool flat cap with a contrasting peak.
        shape('Head',lining,[(1654,132,146,0,-9,.62),(1680,148,164,0,-10),
              (1713,162,178,0,-13,1.16),(1771,148,154,-17,-25),
              (1812,68,81,-23,-35)],24,tilt=14)
        shape('Head',tone(lining,.79),[(1668,126,98,0,81),(1683,130,99,0,83)],18)
    if name=='kirill':
        tube(chest,brass,[(-79,92,1457),(-58,153,1357),(0,171,1224),
                          (58,153,1357),(79,92,1457)],3)
        ribbon(chest,brass,[(0,176,1159,6),(0,176,1228,6)])
        ribbon(chest,brass,[(-22,176,1204,6),(22,176,1204,6)])
    if name in ('denis','tatyana'):
        tag(113*b if name=='denis' else 0,154 if name=='denis' else 171,1306,lining,'f3e4c0')


def backpack():
    bone = 'Chest'
    bag = '885032' if name=='aleksei' else '364f89'
    trim = '4f3027' if name=='aleksei' else '202844'
    edge = 'bb8050' if name=='aleksei' else '547abd'
    for s in (-1, 1):
        shape(bone, trim, [(1048, 16, 16, s*177, 18, .72), (1150, 24, 28, s*162, 84),
                           (1331, 27, 27, s*151, 104), (1438, 26, 33, s*145, 68),
                           (1471, 25, 35, s*135, 0, edge), (1451, 26, 27, s*130, -81)], 12, square=.6)
        ribbon(bone, bag, [(s*162, 121, 1175, 19), (s*151, 136, 1330, 21), (s*147, 108, 1424, 22)])
        ribbon(bone, brass, [(s*182, 135, 1230, 7), (s*134, 135, 1230, 7)])
    tube(bone,trim,[(-50,-201,1380),(-44,-208,1421),(-28,-210,1432),(28,-210,1432),(44,-208,1421),(50,-201,1380)],10)
    shape(bone, bag, [(937, 142, 71, 0, -192, trim), (964, 164, 86, 0, -195, .70),
                       (1071, 175, 89, 0, -196), (1300, 159, 90, 0, -190), (1399, 131, 60, 0, -174, 1.14)],
          20, square=.53)
    shape(bone, trim, [(1206, 161, 90, 0, -200, .83), (1223, 168, 97, 0, -197),
                       (1255, 169, 100, 0, -195, bag), (1328, 165, 96, 0, -191, bag),
                       (1396, 137, 77, 0, -183, edge)], 20, square=.47, tilt=23)
    shape(bone, bag, [(985, 119, 31, 0, -275, trim), (1025, 139, 34, 0, -274),
                      (1124, 135, 29, 0, -275), (1145, 130, 28, 0, -274, edge)], 16, square=.52)
    ribbon(bone, trim, [(-125, -306, 1114, 5), (0, -310, 1114, 5), (125, -306, 1114, 5)], True)
    ribbon(bone, brass, [(78, -314, 1076, 7), (88, -314, 1118, 7)], True)
    for s in (-1, 1):
        x = 90*s
        shape(bone,trim, [(1154,5,3,x,-283), (1168,14,8,x,-283),
             (1220,16,9,x,-289),(1270,16,10,x,-288),(1332,16,10,x,-281),
             (1367,16,10,x,-260),(1382,14,9,x,-222)], 12, square=.53)
        ribbon(bone, brass, [(x-21, -305, 1215, 11), (x+21, -305, 1215, 11)], True)
        ribbon(bone, trim, [(x-13, -307, 1217, 6), (x+13, -307, 1217, 6)], True)
        badge(bone, brass, x, -294, 1178, 5, 5, 5, True)
    for sign in (-1,1):
        # Piped edges, stitch lines, and punched fastening holes.
        tube(bone,edge,[(0,-297,1215),(sign*51,-296,1217),(sign*106,-292,1218),(sign*148,-276,1228)],3.4)
        tube(bone,trim,[(0,-304,1000),(sign*66,-304,1004),(sign*110,-301,1012),
            (sign*127,-297,1038),(sign*126,-296,1102)],2.7)
        for k in range(8):
            z=1236+k*13
            y=-303+max(0,z-1259)*.115
            badge(bone,ink,90*sign,y,z,2.4,2.4,6,True)
            ribbon(bone,edge,[(sign*102,y,z,1.05),(sign*102,y,z+6,1.05)],True)
    badge(bone, edge, 0, -300, 1300, 41, 38, 4, True)
    # Leather side gussets and a steel-capped thermos peeking out.
    for s in (-1,1):
        x=167*s
        shape(bone,trim,[(988,24,43,x,-189),(1017,34,62,x,-189,.85),(1138,34,64,x,-189,1.06)],7,square=.73)
        shape(bone,bag,[(1123,37,64,x,-189,.88),(1142,37,65,x,-189,1.1)],7,caps=0,square=.72)
        ribbon(bone,edge,[(x,-239,1005,4),(x,-253,1114,4)],True)
        if s==-1:
            shape(bone,lining,[(1133,34,38,x,-184),(1236,34,37,x,-184),(1247,29,31,x,-184,steel),(1274,28,29,x,-184,.78)],8,caps=2)
        else:
            shape(bone,edge,[(1133,40,62,x,-189,.87),(1166,40,61,x,-189,1.13)],7,square=.61,caps=2)
    tube(bone,trim,[(-118,-296,1024),(-101,-309,1005),(101,-309,1005),(118,-296,1024)],4)
    # A pair of die-cut lashing slots in the diamond patch.
    for x in (-9, 9):
        ribbon(bone, trim, [(x, -302, 1290, 4), (x, -302, 1311, 4)], True)


# Shared topological landmarks keep a consistent rig. The individual masks
# control the jaw angle, prominence of the bridge, cheek plane and proportions.
# Head width, jaw width, eye centre/half-width, aperture, tilt, nose, smile.
MASKS = {
    'aleksei':(.88,.87,44,21,9,1,31,-1),
    'maria':(.93,.78,44,25,14,3,19,5),
    'ivan':(1.06,1.05,46,22,8,2,29,15),
    'olga':(.96,.93,45,22,10,2,25,6),
    'sergey':(.96,.97,45,21,8,4,31,-5),
    'elena':(.92,.81,45,23,11,4,22,4),
    'father':(.90,.96,42,20,7,3,35,-4),
    'nina':(.94,.91,43,22,9,1,25,5),
    'pavel':(1.02,1.03,46,21,8,1,29,0),
    'anya':(.91,.79,43,25,13,3,18,8),
    'boris':(1.01,1.04,45,20,8,-1,28,0),
    'sveta':(.92,.86,44,22,10,4,24,-1),
    'yuri':(.99,1,43,21,10,-1,27,2),
    'galina':(.99,.94,44,22,10,1,23,8),
    'matvei':(1.05,1.03,47,22,9,-1,32,2),
    'inna':(.90,.78,42,24,13,2,19,9),
    'viktor':(.95,1.01,44,20,7,1,34,0),
    'polina':(.92,.82,44,23,11,4,20,5),
    'lydia':(.96,.88,45,21,9,3,27,2),
    'timur':(.97,.95,46,23,8,4,27,7),
    'oleg':(1.04,1.04,45,21,9,1,30,12),
    'kirill':(.98,.97,44,20,8,-1,35,1),
    'roman':(1.02,1.02,47,22,7,2,30,4),
    'irina':(.93,.87,42,22,10,3,27,1),
    'alina':(.91,.81,43,24,14,2,18,10),
    'lev':(.94,.95,43,21,8,0,32,6),
    'dina':(.95,.85,45,23,10,4,21,4),
    'vera':(.92,.82,43,23,10,4,25,5),
    'maksim':(.96,.97,43,22,9,2,30,3),
    'tatyana':(.95,.92,44,21,9,1,24,7),
    'artem':(.91,.88,45,22,10,2,26,4),
    'larisa':(.94,.89,43,22,8,3,28,-1),
    'denis':(.98,.96,44,23,9,0,28,7),
}


def blend(c1,c2,t):
    t=min(1,max(0,t))
    return tuple(v*(1-t)+w*t for v,w in zip(tone(c1,1),tone(c2,1)))


def smooth(points, count):
    """Interpolate a pattern along a cardinal spline, with pinned ends."""
    pts=[Vector(p) for p in points]
    for k in range(count+1):
        f=(len(pts)-1)*k/count
        i=min(len(pts)-2,int(f))
        t=f-i
        a,b,c,d=pts[max(0,i-1)],pts[i],pts[i+1],pts[min(len(pts)-1,i+2)]
        yield b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)))


def mask_elevation():
    return 1621 if name in ('maria','anya') else 1626


def face():
    head='Head'
    width,jaw,cx,rx,ry,tilt,nose,smile=MASKS[name]
    cz=mask_elevation()
    older=age>55
    stern=name in ('sergey','father','sveta','irina','kirill','larisa','roman')
    # The ring table describes the skull in sagittal section. The cheek,
    # philtrum, eyelid, bridge and chin are continuous with the skin.
    profile=[
        (1497,10,78,40),(1503,32*jaw,88,18),(1513,51*jaw,91,-10),
        (1534,78*jaw,95,-58),(1554,91*jaw,103,-83),
        (1586,104*width,107,-118),(1601,108*width,109,-129),
        (1624,110*width,111,-133),(1647,109*width,116,-134),
        (1685,108*width,114,-127),(1724,89*width,99,-109),
        (1751,61*width,64,-87),(1765,14,9,-33)]
    levels=[tuple(p) for p in smooth(profile,40)]
    def bell(x,scale):
        return math.exp(-(x/scale)**2)
    def relief(x,z):
        # Alter the depth of the front hemisphere in millimetres.
        x=abs(x)
        bridge=bell(x,11.5+3.8*bell(z-1580,11))*(
            nose*.86*bell(z-1589,14)+nose*.44*bell(z-1610,26))
        alar=8*bell(x-11,7)*bell(z-1581,7)
        eye=6.8*bell(x-cx,26)*bell(z-cz,17)
        cheek=5.9*bell(x-57,25)*bell(z-1599,16)
        lip=5.75*bell(x,27)*bell(z-1555,12)
        philtrum=2.4*bell(x,3.2)*bell(z-1570,6)
        chin=5*bell(x,31)*bell(z-1520,10)
        return bridge+alar+cheek+lip+chin-eye-philtrum
    def arc(w,front,back,x):
        return (front+back)/2+(front-back)/2*max(0,1-(x/w)**2)**.418
    def surface(x,z):
        for i,(hi,w,d,b) in enumerate(levels[1:]):
            if hi>=z:
                lo,w0,d0,b0=levels[i]
                t=(z-lo)/(hi-lo)
                return arc(w0,d0,b0,x)*(1-t)+arc(w,d,b,x)*t+relief(x,z)
        return 0
    def face_line(joint,c,points,offset=2.1,n=9):
        ribbon(joint,c,[(x,surface(x,z)+offset,z,w) for x,z,w in smooth(points,n)])
    def half(s,points):
        return [(s*x,z,w) for x,z,w in points]

    last=None
    steps=56 if name in ('aleksei','elena','maria','ivan','father','sergey','olga') else 36
    # Concentrate vertices around the nose and mouth instead of the occiput.
    for z,w,d,b in levels:
        ring=[]
        for i in range(steps):
            a=tau*i/steps
            a-=.61*sin(a)
            x=w*sin(a)
            f=cos(a)
            y=arc(w,d,b,x)+relief(x,z) if f>0 else (d+b)/2+f*(d-b)/2
            paint=tone(skin,.79+.21*max(0,f)**.6)
            if f>0:
                blush=bell(abs(x)-59,23)*bell(z-1595,16)
                shadow=bell(abs(x)-cx,30)*bell(z-1630,17)
                paint=blend(paint,'e07b69',blush*(.48 if name in ('maria','ivan') else .24))
                paint=blend(paint,'9b5150',shadow*(.46 if stern else .29))
                paint=blend(paint,'d06e59',.47*bell(x,17)*bell(z-1581,9))
                paint=blend(paint,'fff3cf',.25*bell(x,6)*bell(z-1602,22))
                paint=blend(paint,'99504b',.32*bell(z-1504,9))
            hinge=.65*min(1,max(0,(1549-z)/28))*max(0,f)
            ring.append(vertex((x,y,z),paint,mix('Head','Jaw',hinge)))
        if last:join(last,ring)
        else:poly(ring[::-1])
        last=ring
    poly(last)

    for s,side in ((1,'L'),(-1,'R')):
        eye='Eye.'+side
        ox=width*110*s
        # Ears with a warm bowl, rolled helix and a separate lobe.
        shape(head,skin,[(1572,7,8,ox,2,.7),(1579,13,13,ox+2*s,6,.92),
            (1596,16,16,ox+5*s,6,.93),(1617,18,15,ox+8*s,5),
            (1627,11,11,ox+9*s,6,1.03),(1631,4,4,ox+7*s,5)],12)
        badge(head,'b96959',ox+8*s,22,1605,9,16,13)
        ribbon(head,'f8b291',[(ox+s*x,24,z,w) for x,z,w in [(5,1591,1),(10,1597,2),
                          (4,1607,3),(7,1617,2),(14,1614,1)]])
        if name in ('olga','elena','anya','galina','vera','larisa','dina','inna'):
            oval(head,brass,ox,15,1570,6,6,7,9)
            badge(head,'fff2ca',ox-2,23,1572,2,2,7)
        # Sclera and outlined irises share a convex surface. The apertures
        # clip the top of each iris, avoiding a permanently surprised stare.
        def aperture(u):
            span=max(0,1-u*u)**.71
            mid=cz+tilt*u+.65*sin(PI*u)
            return mid-ry*.77*span,mid+ry*1.06*span
        def eyeball(x,z):
            return surface(x,z)+2.7+4.1*max(0,1-((abs(x)-cx)/rx)**2-((z-cz)/(ry*1.7))**2)
        def lens(c,radius,offset,dx=0,dz=0,hscale=1,glow=None,segments=14):
            last=None
            for i in range(segments+1):
                a=PI*(i/segments-.5)
                x=cx+dx+radius*sin(a)
                x0=x*s
                lo,hi=aperture((x-cx)/rx)
                lo=max(lo,cz+dz-radius*cos(a)*hscale)
                hi=max(lo,min(hi,cz+dz+radius*cos(a)*hscale))
                pair=[vertex((x0,eyeball(x0,z)+offset,z),glow if glow and j==0 else c,eye)
                    for j,z in enumerate((lo,hi))]
                if last:
                    ids=[last[0],pair[0],pair[1],last[1]]
                    poly(ids if s>0 else ids[::-1])
                last=pair
        lens('c4b8b0',rx,0,hscale=1.32,glow='fffdf1',segments=24)
        radius=ry*.78+2.55
        lens('251e30',radius,1.6,-1.1,.8,1.12)
        lens(tone(iris,.63),radius*.82,2.45,-1.1,.75,1.06,tone(iris,1.92))
        lens(tone(iris,1.44),radius*.73,3.16,-1.1,-2.6,.69,tone(iris,1.76))
        lens('19182a',radius*.47,3.95,-1.1,.7,1.2)
        lens('fffefb',radius*.23,4.72,-1.1-s*radius*.38,radius*.34,1,segments=7)
        lens('e8fbff',radius*.113,4.76,-1.1+s*radius*.44,-radius*.38,1,segments=6)
        for lid in (0,1):
            path=[]
            for k in range(19):
                u=k/9-1
                x=s*(cx+rx*u)
                z=aperture(u)[lid]
                weight=(1.05 if lid else .58)+(.9 if lid else .31)*u
                if lid and female:weight*=1.45
                path.append((x,eyeball(x,z)+5.4,z,weight))
            if lid:
                x=s*(cx+rx+(8 if female else 4))
                z=cz+tilt+5
                path.append((x,surface(x,z)+6.9,z,.19))
            ribbon(eye,ink if lid else '834238',path)
        if female:
            for u in (.76,.90):
                x=s*(cx+rx*u);z=aperture(u)[1]
                ribbon(eye,ink,[(x,eyeball(x,z)+5,z,1.5),
                                (x+6*s,surface(x+6*s,z+6)+7,z+6,.12)])
        face_line(head,'9c574a',half(s,[(cx-rx+3,cz+6,.22),(cx-2,cz+ry+6,.91),
                       (cx+rx,cz+tilt+6,.27)]))
        # A separate line closes over the cornea at the midpoint of a blink.
        face_line('Lid.'+side,ink,half(s,[(cx-rx,cz,.2),(cx,cz-2,1.31),
                  (cx+rx-3,cz+1,1.62),(cx+rx+5,cz+3,.12)]),13,15)
        if name=='ivan':
            face_line(head,'ad5144',half(s,[(37,1570,.25),(44,1569,1.2),(49,1563,.3)]))
        # Brow bones vary throughout the conversation.
        arch=5 if stern else -2
        attitude=.82 if female else (1.43 if stern else 1.13)
        brow='514047' if older else tone(hair,.60)
        browpath=[(15,1646-arch,1.25),(26,1649-arch,4.3),(43,1652,4.1),(59,1653+arch*.36,3.18),(78,1647,.28)]
        face_line('Brow.'+side,brow,half(s,[(x,z,w*attitude) for x,z,w in browpath]),3.1,13)
        if older or name=='sergey' or (name in STAFF and age>=45):
            creases=[[(25,1615,.22),(48,1609,1.24),(66,1614,.31)],
                   [(65,1623,.14),(75,1623,.98),(85,1626,.19)],
                   [(27,1573,.4),(39,1560,1.28),(42,1543,.21)]]
            if older:
                creases.extend([[(33,1573,.15),(43,1562,.68),(48,1542,.15)],
                         [(3,1671,.4),(22,1670,.97),(46,1673,.15)],
                         [(2,1680,.3),(25,1681,.67),(43,1681,.18)]])
            for line in creases:
                face_line(head,blend(skin,'853b36',.65),half(s,line))
        if name in ('aleksei','olga','father','sveta','boris','viktor','lydia','lev','tatyana','artem','larisa','denis'):
            # The reading glasses sit lower than Aleksei's acetate frames.
            roundrim=name in ('olga','boris','lev','artem','lydia')
            frame='764533' if roundrim else ('342936' if name=='aleksei' else '3b313c')
            frame_width=3.35 if name=='aleksei' else (1.57 if roundrim else 2.12)
            outer=38 if roundrim else 36
            tall=27 if roundrim else (22 if name=='aleksei' else 18)
            power=1 if roundrim else .53
            center=1615 if roundrim else (1621 if name=='aleksei' else 1620)
            path=[]
            for i in range(33):
                a=i*tau/32
                x=47+outer*math.copysign(abs(cos(a))**power,cos(a))
                z=center+tall*math.copysign(abs(sin(a))**power,sin(a))+1.9*cos(a)
                path.append((s*x,131-.245*x,z))
            tube(head,frame,path,frame_width,6)
            tube(head,frame,[(0,130,center+7),(5*s,131,center+7),(s*11,128,center+5)],frame_width,6)
            tube(head,frame,[(s*(47+outer),111,center+10),(s*100,92,center+13),
                (s*(ox*s+2),39,center+7),(ox,10,center+4)],frame_width*1.12,6)
            badge(head,brass,s*83,114,center+11,2,1.6,7)
        face_line(head,blend(skin,'642630',.81),half(s,[(4,1580,.24),(9,1582,1.32),(13,1581,.37)]),2.7)
        if name in ('maria','elena','ivan','alina','inna','artem'):
            for x,z in [(47,1598),(54,1601),(63,1596)]:
                badge(head,'c88470',s*x,surface(x,z)+1.35,z,.79,.62,5)
    face_line(head,'ffc6a4',[(-3,1591,.2),(-1,1589,1.1),(1,1591,.43)],2.6)
    # The red border, parted lips, teeth and opening are separate surfaces.
    last=None
    halfwidth=44 if name=='ivan' else (28 if name=='maria' else 31)
    for i in range(25):
        u=i/12-1
        x=u*halfwidth
        t=1-u*u
        z=1550+smile*(u*u)+.85*sin(PI*abs(u)*1.65)+u*.91
        gap=(11 if name=='ivan' else 1.33)*t
        pigment=blend(skin,'8d2834',.81 if name=='elena' else (.59 if female else .4))
        lip=mix(head,'Jaw',t)
        tongue=mix(head,'Jaw',.75*t)
        enamel=mix(head,'Jaw',.19*t)
        crest=(3.7 if female else 2.4)*t*(1-.57*math.exp(-u*u*36))
        row=[]
        for dz,color,joint in [(-gap-5*t,skin,lip),(-gap-3*t,pigment,lip),
                              (-gap,'672b30',lip),(-gap*.94,'ae5253',tongue),
                              (-gap*.87,'592433',tongue),(-gap*.82,'4b2029',enamel),
                              (-gap*(.80 if name=='ivan' else .10),'fff8dc' if name=='ivan' else 'e0b595',enamel),
                              (0,'fffef3' if name=='ivan' else 'ffe5cb',head),
                              (.9*t,'63262f',head),(crest,pigment,head)]:
            row.append(vertex((x,surface(x,z+dz)+3.8,z+dz),color,joint))
        if last:
            for k in range(len(row)-1):poly([last[k],row[k],row[k+1],last[k+1]])
        last=row
    if name in ('sergey','boris','yuri','matvei','kirill','roman','timur'):
        # A fitted beard line with extra density below the chin.
        last=None
        for i in range(45):
            u=i/22-1
            x=103*u*width
            upper=1532+65*abs(u)**2+2.3*cos(36*u)
            lower=1477+78*abs(u)**1.8+2.1*sin(60*u)
            y=surface(x,upper)
            row=[vertex((x*1.02,y+3,upper+3),tone(hair,.79),'Jaw'),
                 vertex((x*.99,y+15,(upper+lower)/2),tone(hair,1.04+.26*sin(81*u)),'Jaw'),
                 vertex((x*.93,y+5,lower),tone(hair,.71),'Jaw')]
            if last:
                for k in range(2):poly([last[k+1],row[k+1],row[k],last[k]])
            last=row
        shape('Jaw',hair,[(1475,27,29,0,52,.79),(1496,57,56,0,35),
                          (1536,89*jaw,76,0,6),(1581,105*width,84,0,-19)],20,caps=1)
    if name in ('sergey','father','pavel','boris','yuri','matvei','kirill','roman','timur','oleg','lev'):
        for s in (-1,1):
            for k in range(8):
                dx=4.15*k
                face_line(head,tone(hair,.58 if k%2 else .79),half(s,[
                    (1+dx,1576-.22*dx,.74),(7+dx,1568-.21*dx,4.6),
                    (15+dx,1559-.31*dx,2.52),(18+dx,1558-.42*dx,.22)]),5+k%2,6)


def hairstyle():
    head='Head'
    tint=blend(hair,'ffe2b4',.44 if style not in ('bob','shaggy') else .21)

    def lock(path,k=1,normal=(0,1,0),n=8,count=10,joint=head,depth=.55):
        """One shaped lock. Run a darker ink edge and a broken glint down
        its length, keeping the cross-section perpendicular to the spine."""
        knots=list(smooth(path,count))
        prev=None
        fn=Vector(normal).normalized()
        for j,p in enumerate(knots):
            t=j/count
            d=Vector((knots[min(count,j+1)]-knots[max(0,j-1)])[:3]).normalized()
            w=d.cross(fn).normalized()
            h=w.cross(d)
            rad=max(.05,p.w)
            row=[]
            for i in range(n):
                a=tau*i/n
                q=Vector(p[:3])+rad*(cos(a)*w+sin(a)*h*depth)
                base=tone(hair,k*(.75+.25*sin(a)+.065*sin(3*a+1))*(1.03-.2*t**3))
                light=(.78*math.exp(-((t-.38)/.106)**2)+.29)*(1 if i==1 else (.5 if i==2 else .02))
                bone=joint(t) if callable(joint) else joint
                row.append(vertex(q,blend(base,tint,light),bone))
            if prev:join(prev,row)
            else:poly(row[::-1])
            prev=row
        poly(prev)
    # The underlying cap follows the hairline from forehead to sideburns.
    base=1712 if style in ('brushed','bun','braid') else (1687 if style!='bob' else 1663)
    segments=40
    last=None
    short=style not in ('bob','braid','shaggy')
    low=1539 if short else (1455 if style=='bob' else 1489)
    for j,(w,d,height,shade) in enumerate([
            (94,93,0,.54),(114,125,0,.7),(120,139,0,.8),(122,147,0,.87),
            (118,139,1712,.94),(100,119,1744,1),(70,80,1767,1.06),(36,43,1779,1.07),(5,8,1784,1.03)]):
        row=[]
        for i in range(segments):
            a=i*tau/segments
            u=min(1,max(0,(cos(a)-.28)*2.4))
            zmin=low+(base-low)*u+5*sin(5*a)
            zmin=max(zmin,1589 if short and abs(cos(a))<.42 else 0)
            if j<4:
                z=zmin+(1706-zmin)*[0,.14,.43,.79][j]
            else:z=height
            x=w*sin(a)-.66*j
            y=d*cos(a)-12
            row.append(vertex((x,y,z),tone(hair,shade+.045*sin(13*a)),head))
        if last:join(last,row)
        else:poly(row[::-1])
        last=row
    poly(last)
    # Directional layers on the crown, nape and temples. The player's camera
    # spends much of the game looking at these flowing back sections.
    for i in range(13):
        a=1.48+3.32*i/12
        sx,sy=sin(a),cos(a)
        end=low+72*abs(sx)**3+random.uniform(-20,10)
        lock([(-9+62*sin(a+.28),-12+78*cos(a+.28),1762,14),
              (116*sin(a+.13),-11+136*cos(a+.13),1715,31),
              (122*sx,-12+146*sy,1631,24),
              (112*sin(a-.11),-13+129*cos(a-.11),end+29,16),
              (101*sin(a-.12),-14+122*cos(a-.12),end-6,.2)],
             .93+.14*random.random(),(sx,sy,0),7,8)
    for s in (-1,1):
        if short:
            lock([(s*76,62,1739,11),(s*103,66,1680,22),(s*108,44,1633,14),(s*105,37,1580,.1)],1,(s,.6,0))
        if style in ('shaggy','braid','bob'):
            for i in range(4):
                flip=50 if style=='bob' else 12
                y=74-35*i
                z=1482-random.uniform(0,38)
                if style=='shaggy':
                    z+=95-i*14
                elif style=='braid':
                    z+=52-i*12
                    if s==1:z+=47
                elif style=='bob':
                    z+=17-5*i
                lock([(s*80,y*.8,1718,17),(s*116,y,1652,28),(s*(121-9*(i%2)),y+3,z+86,25),
                      (s*(124+flip*.21),y-5,z+36,21),(s*(122+flip),y+6,z+44,.15)],
                     1+.05*i,(s,.45,0),7,10,depth=.7)
    if style=='curly':
        # Rolled forelocks and whorls break up the silhouette of Ivan's curls.
        for j,(num,w,d,z,r) in enumerate([(16,111,136,1694,33),(11,79,89,1744,33),(5,32,34,1771,32)]):
            for i in range(num):
                a=tau*i/num+.18*j
                x,y=sin(a),cos(a)
                elev=z+random.uniform(-15,17)+9*sin(5*a)
                curl=[]
                start=random.uniform(0,PI)
                sign=1 if i%3 else -1
                for l in range(9):
                    t=start+l*.805*sign
                    b=r*(1-.72*l/8)
                    u,v=b*cos(t),r*(.08+.62*l/8)
                    curl.append((x*(w+v)+u*y,-13+y*(d+v)-u*x,elev+b*sin(t),[14,22,27,27,25,18,15,10,.4][l]))
                lock(curl,.94+.17*random.random(),(x,y,.35*j),7,12,depth=.93)
                if i%2==0 and j<2:
                    lock([(px+13*x,py+13*y,pz-3,r*.34) for px,py,pz,r in curl],
                         1.21,(x,y,.38*j),5,9,depth=.57)
    elif style=='bob':
        for i in range(5):
            x=-88+i*36
            lock([(x-3,97-abs(x)*.27,1734,8),(x-8,124-abs(x)*.25,1692,24),
                  (x+8,132-abs(x)*.27,1665,19),(x+27,125-abs(x)*.23,1655-14*(i==2),.1)],1+.06*i)
        for i in range(4):
            x=-63+i*34
            lock([(x-11,124,1689,6),(x-9,137,1674,12),
                  (x+3,137,1658,9),(x+17,129,1649-12*(i==2),.1)],1.06,depth=.33)
        for s in (-1,1):
            lock([(s*82,74,1680,21),(s*103,86,1613,25),(s*98,89,1541,17),
                  (s*85,86,1515,10),(s*64,89,1511,.2)],1.1)
    elif style=='swept':
        for i in range(5):
            lock([(48+6*i,23,1754,15),(20-i*16,72,1765-5*i,24),
                  (3-i*19,111-i*8,1738-i*7,25),
                  (-28-i*16,128-i*10,1707-i*7,16),(-60-i*9,122-i*10,1687-i*6,.1)],1+.035*i)
        lock([(46,79,1747,18),(19,116,1718,25),(-16,128,1700,20),
              (-48,129,1691,9),(-62,115,1671,.1)],1.12)
        lock([(31,67,1751,10),(12,92,1738,18),(-24,121,1705,12),(-32,122,1679,.2)],1.12)
        lock([(-86,12,1741,16),(-47,11,1774,20),(2,-17,1787,9),(40,-14,1790,.1)],1.09,(0,.52,.93))
        for i in range(3):
            lock([(48,58,1750,15),(76,84-i*17,1722,25),(91+i*10,78-i*16,1678,15),(106+i*8,53-i*18,1645,.3)],
                 1.08,(.56,1,0))
        # A short, broken fringe and a dozen finer strokes across the nape.
        for i in range(4):
            x=-80+18*i
            lock([(x+35,108-abs(x)*.39,1741,1),(x+19,134-abs(x)*.28,1712+4*i,8),
                 (x,133-abs(x)*.27,1696+i*3,5),(x-11,134-abs(x)*.22,1668+5*i,.1)],1.06,count=8,n=6)
        for i in range(13):
            a=1.57+PI*i/12
            x,y=sin(a),cos(a)
            z=1540+57*abs(x)**3+random.uniform(-18,10)
            lock([(84*sin(a+.26),-9+106*cos(a+.26),1751,4),
                  (121*sin(a+.18),-13+145*cos(a+.18),1710,10),
                  (127*sin(a+.11),-15+152*cos(a+.11),1654,10),
                  (117*x,-15+138*y,z+46,6),(116*sin(a-.08),-17+130*cos(a-.08),z,.1)],
                 .92+.16*(i%2),(x,y,0),6,9,depth=.45)
    elif outfit in ('driver','engineer') or name=='matvei':
        for i in range(3):
            x=-64+i*37
            lock([(x+24,86,1698,7),(x+11,98,1677,16),(x-13,97,1642+9*i,.2)],.88)
    elif style in ('bun','brushed','shaggy','braid'):
        # Offset part, successive waves, then loose flyaways.
        messy=style=='shaggy'
        for s in (-1,1):
            for i in range(4):
                x=13+16*s
                lock([(12,87-i*17,1719+i*12,14),(x+s*19,118-22*i,1741+8*i,23),
                      (x+s*60,98-19*i,1723+9*i,27),(s*(114+i*4),57-17*i,1678+7*i,23),
                      (s*(125+i*6),16-16*i,1634+8*i,16),(s*126,-28-16*i,1610+12*i,.15)],
                      1+i*.04,(s*.47,1,.23))
            if style in ('braid','bun'):
                lock([(s*85,69,1698,7),(s*111,89,1657,15),(s*113,86,1617,9),
                      (s*97,88,1592,6),(s*104,93,1563,3),(s*118,110,1552,.05)],1.13,count=15)
            if style=='braid':
                lock([(s*70,95,1724,8),(s*109,106,1681,23),
                      (s*132,93,1630,19),(s*106,103,1578,12),
                      (s*129,114,1540,6),(s*145,125,1510,.1)],1.09,count=16)
                lock([(s*56,98,1726,4),(s*103,116,1688,8),(s*123,113,1644,5),
                      (s*107,117,1622,3),(s*88,114,1593,.1)],1.12,count=16)
            if style in ('braid','bun','shaggy'):
                for i in range(3):
                    lock([(s*32,102-10*i,1749+i*6,3),(s*74,121-32*i,1745+i*5,6),
                     (s*109,96-32*i,1704+i*8,8),(s*138,58-27*i,1669+i*8,6),
                     (s*144,9-25*i,1624+17*i,.1)],1.07+.06*i,count=10,n=6)
        if style=='braid':
            # Elena's loose curls fall forward, in front of her cheek.
            for i in range(2):
                lock([(-18,118,1737,6),(-60,131,1711,14-i*6),
                    (-98,131,1672,15-i*8),(-151-i*10,125,1643,10-i*7),
                    (-162-i*7,128,1612,6-i*4),(-140,138,1584-i*14,.12)],1.13,count=16)
            lock([(-96,105,1681,5),(-138,127,1684,3),(-140,134,1642,2),
                  (-129,135,1623,.08)],1.2,n=5,count=12)
        if messy:
            for i in range(6):
                lock([(37-i*8,72,1753,11),(26-i*19,108-i*5,1731,25),
                      (-2-i*19,133-i*7,1695,18),(-3-i*22,126-i*6,1658,11),
                      (-22-i*24,127-i*10,[1621,1649,1632,1613,1597,1627][i],.1)],1.06+.18*(i%2))
            for s in (-1,1):
                for i in range(3):
                    lock([(s*81,-20,1724,11),(s*116,5,1711-i*47,24),
                          (s*142,17,1667-44*i,12),(s*162,3,1650-45*i,.2)],1.12)
                lock([(9,65,1755,9),(s*29,30,1786,11),(s*72,14,1790,4),(s*112,-7,1784,.2)],1.14)
            for i in range(6):
                x=12-i*19
                lock([(x+26,115-5*i,1750,6),(x+3,141-i*6,1716,8),(x-18,139-i*5,1673,6),
                      (x-7,137-i*5,1647-11*i,.08)],1.24,n=5,count=10)
        elif style!='brushed':
            lock([(2,92,1723,12),(-23,128,1725,19),(-62,124,1696,18),(-104,105,1668,11),(-117,106,1638,.1)],1.08)
            lock([(-24,129,1725,4),(-61,132,1689,9),(-72,139,1661,6),(-92,127,1643,.2)],1.15)
        else:
            for i in range(-2,3):
                x=22*i
                lock([(x,109-3*abs(i),1703,5),(x*1.1+9,111-10*abs(i),1738,18),
                      (x+22,75,1774-5*abs(i),22),(x+25,8,1784-5*abs(i),17),(x,-51,1762,.2)],
                      1.02,(0,.68,1))
        if style=='brushed':
            for i in range(6):
                x=-60+19*i
                lock([(x,114-abs(x)*.22,1702,2),(x+9,122-7*abs(i-3),1738,8),
                      (x+36,75,1791-5*abs(i-2),7),(x+38,-9,1789-3*abs(i-3),.2)],1.11,(0,.68,1))
    if style=='bun' or name=='nina':
        for i in range(6):
            t=i*PI/6
            lock([(42+69*cos(a)*sin(t),-147-80*sin(a),1624+66*cos(a)*cos(t),29)
                  for a in (0,.52,1.05,1.57,2.09,2.62,3.14)],.93+.04*(i%3),(cos(t),0,-sin(t)),8,10,depth=.91)
    if style=='braid':
        def braid_bone(t):
            return mix('Chest',head,max(.02,.78-t*2.1))
        for i in range(3):
            path=[]
            for j in range(33):
                t=j/32
                a=t*tau*2.59+i*tau/3
                q=1-.41*t
                path.append((122+25*q*sin(a)+17*sin(t*PI),60+min(1,t*2.6)*128+16*cos(2*a)*q,1568-299*t,23*q))
            lock(path,1+.06*i,n=8,count=36,joint=braid_bone,depth=.9)
        shape('Chest', lining, [(1253,27,24,122,190), (1275,29,25,122,190)],12)
        lock([(122,190,1258,15),(122,193,1224,30),(116,202,1193,26),
              (125,196,1164,.12)],1.03,joint='Chest')
    if outfit in ('alpine','work','garden'):
        shape(head,scarf,[(1644,125,139,0,-9,.6),(1658,145,158,0,-9,.93),
              (1677,148,162,0,-10,1.04),(1729,142,154,0,-11),(1741,131,147,0,-12,.75),
              (1752,133,145,0,-13), (1790,120,125,0,-18,1.03),(1827,90,104,0,-18),
              (1855,43,48,0,-22,1.06)],32,tilt=21)
        for i in range(44):
            a=tau*i/44
            x,y=sin(a),cos(a)
            tube(head,tone(scarf,.83),[(w*x,d*y-9,z+21*y) for w,d,z in
                 [(143,157,1658),(149,163,1676),(144,156,1728),(134,150,1738)]],2.4,5)
            if i%4==0:
                tube(head,tone(scarf,.79),[(w*x,d*y-b,z+21*y) for w,d,z,b in
                     [(131,145,1742,12),(135,146,1752,13),(122,127,1790,18),(91,105,1827,18),(43,48,1855,22)]],2.3)
        if outfit!='work':
            shape(head,scarf,[(1834,12,15,-2,-22,.72),(1847,44,45,-2,-22),
                              (1875,53,55,-2,-22),(1906,45,48,-2,-22),(1927,25,27,-2,-22),
                              (1931,9,11,-2,-22)],18,warp=6)
    if outfit in ('engineer','driver'):
        shape(head, scarf if outfit=='engineer' else lining,[(1657,139,154,0,-8,.7), (1687,150,166,0,-8),
             (1738,148,158,0,-8), (1792,126,132,0,-8,1.13), (1813,27,30,0,-8)],24)
        shape(head, scarf if outfit=='engineer' else ink, [(1665,127,99,0,78,.74), (1678,126,100,0,78)],18)
        badge(head, brass if outfit=='driver' else lining,0,163,1726,21,21,6)


def rig(mesh):
    arm = bpy.data.armatures.new('VillageRig')
    obj = bpy.data.objects.new('Rig', arm)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    def bone(label, parent, point, tail):
        b = arm.edit_bones.new(label)
        b.head = loc(point)
        b.tail = loc(tail)
        if parent:
            b.parent = arm.edit_bones[parent]

    bone('Hips', None, (0,0,877), (0,0,1040))
    bone('Chest', 'Hips', (0,0,1040), (0,0,1440))
    bone('Neck', 'Chest', (0,0,1440), (0,0,1516))
    if name in ('aleksei','maria'):
        bone('Pack','Chest',(0,-76,1230),(0,-76,1390))
    bone('Head', 'Neck', (0,0,1516), (0,0,1752))
    bone('Jaw', 'Head', (0,12,1574), (0,85,1520))
    for s, side in ((-1,'R'),(1,'L')):
        suffix = '.' + side
        eye, thigh, shin, foot, shoulder, lower, hand = (x+suffix for x in ['Eye','Thigh','Shin','Foot','Arm','Forearm','Hand'])
        leg = s*103*breadth
        ox = s*181*breadth
        bone(eye, 'Head', (46*s,102,mask_elevation()), (46*s,102,1648))
        bone('Lid.'+side,'Head',(44*s,102,mask_elevation()),(44*s,102,1649))
        bone('Brow.'+side,'Head',(44*s,102,1650),(44*s,102,1673))
        bone(thigh, 'Hips', (s*94*breadth,0,877), (leg,18,512))
        bone(shin, thigh, (leg,18,512), (leg,0,134))
        bone(foot, shin, (leg,0,134), (leg,181,48))
        bone(shoulder, 'Chest', (ox,0,1395), (ox+s*62,-10,1122))
        bone(lower, shoulder, (ox+s*62,-10,1122), (ox+s*63,54,862))
        bone(hand, lower, (ox+s*63,54,862), (ox+s*50,95,724))
    bpy.ops.object.mode_set(mode='OBJECT')
    mesh.parent = obj
    mod = mesh.modifiers.new('Skin', 'ARMATURE')
    mod.object = obj
    for b in arm.bones:
        group = mesh.vertex_groups.new(name=b.name)
        for i, skinning in enumerate(weights):
            if b.name in skinning and skinning[b.name]>0:
                group.add([i], skinning[b.name], 'REPLACE')
    return obj


def animate(arm):
    # Author poses around avatar-space axes, then convert into each bone's
    # local rest basis. All clips are in place, including the gait.
    bones = arm.pose.bones
    basis = {b.name: b.bone.matrix_local.to_quaternion() for b in bones}
    arm.animation_data_create()
    def turn(label, x=0, y=0, z=0):
        q = Euler(tuple(radians(a) for a in (x,y,z))).to_quaternion()
        bones[label].rotation_quaternion = basis[label].inverted() @ q @ basis[label]

    def shift(right, forward, up):
        bones['Hips'].location = basis['Hips'].inverted() @ Vector(loc((right, forward, up)))

    def footfall(side, forward, drop, bend=0):
        reach = min(743.6, math.hypot(drop, forward))
        upper = math.degrees(math.atan2(forward,drop) + math.acos((365.5**2+reach**2-378.5**2)/(731*reach)))
        flex = math.degrees(math.acos((reach**2-365.5**2-378.5**2)/(2*365.5*378.5)))
        turn('Thigh.'+side, 2.82-upper)
        turn('Shin.'+side, flex-5.55)
        turn('Foot.'+side, bend+upper-flex+2.73)

    def dining(reach,sip,drink):
        # Bake a two-link IK solve. The mug rim / edge of bread follows a
        # smooth arc from the table to the animated lips, including pitch.
        def rot(angle):
            return Euler((radians(angle),0,0)).to_quaternion()
        def set_relative(joint,q):
            bones[joint].rotation_quaternion = basis[joint].inverted() @ q @ basis[joint]
        chest=rot(8+5*reach-5*sip)
        neck=rot(-4+5*reach-3*sip)
        head=rot(9-6*reach-12*sip)
        set_relative('Chest',chest)
        set_relative('Neck',neck)
        set_relative('Head',head)
        pivot=Vector(loc((0,-306,703)))
        shoulder=pivot+chest @ Vector(loc((-181,0,355)))
        lips=pivot+chest @ (Vector(loc((0,0,400))) + neck @ (
             Vector(loc((0,0,76))) + head @ Vector(loc((0,106,34)))))
        pitch=rot(-30*sip if drink else 11*reach)
        edge=Vector(loc((0,-43,54))) if drink else Vector(loc((0,-61,4)))
        end=lips-pitch @ edge
        start=Vector(loc((-146,119,657 if drink else 638)))
        center=start.lerp(end,reach)+Vector(loc((-16,52,41)))*(reach*(1-reach)*4)
        wrist=center-pitch @ Vector(loc((67,69,21)))
        arm=Vector(loc((-62,-10,-273)))
        forearm=Vector(loc((-1,64,-260)))
        d=wrist-shoulder
        span=min(d.length,arm.length+forearm.length-.0001)
        along=d.normalized()
        depth=(arm.length_squared-forearm.length_squared+span**2)/(2*span)
        offset=math.sqrt(max(.0,arm.length_squared-depth**2))
        pole=Vector((-.66,-1,-1))
        out=(pole-along*along.dot(pole)).normalized()
        elbow=shoulder+depth*along+offset*out
        upper=arm.rotation_difference(elbow-shoulder)
        lower=forearm.rotation_difference(wrist-elbow)
        set_relative('Arm.R',chest.inverted() @ upper)
        set_relative('Forearm.R',upper.inverted() @ lower)
        set_relative('Hand.R',lower.inverted() @ pitch @ rot(-90))
        shoulder.x=-shoulder.x
        arm.x=-arm.x
        forearm.x=-forearm.x
        wrist=Vector(loc((190,64,652)))
        d=wrist-shoulder
        along=d.normalized()
        depth=(arm.length_squared-forearm.length_squared+d.length_squared)/(2*d.length)
        pole=Vector((.9,.6,-1))
        out=(pole-along*along.dot(pole)).normalized()
        elbow=shoulder+depth*along+math.sqrt(max(0,arm.length_squared-depth**2))*out
        upper=arm.rotation_difference(elbow-shoulder)
        lower=forearm.rotation_difference(wrist-elbow)
        set_relative('Arm.L',chest.inverted() @ upper)
        set_relative('Forearm.L',upper.inverted() @ lower)
        set_relative('Hand.L',lower.inverted() @ rot(-64))

    tilt = 5 if age > 62 or name == 'sergey' else 1
    clips = [('Idle',96,6),('Walk',20,1), ('PickUp',36,3), ('Sweep',36,3),
             ('Water',48,4), ('Talk',60,3), ('Sit',48,4)]
    if name in ('aleksei', 'maria', 'sergey', 'elena'):
        clips.append(('Together',60,6))
    if name in ('aleksei', 'maria', 'sveta', 'sergey', 'yuri'):
        clips.append(('Study',60,6))
    if name in ('maria','ivan','olga'):
        clips.append(('Wave',48,3))
    if name=='aleksei':
        clips.extend([('Eat',72,2), ('Drink',84,2), ('Sleep',96,6)])
        clips.extend((clip,48,3) for clip in ('Stir','Scrub','Type','Reach','Rinse','Fold','Read','Stow'))
    for label, count, every in clips:
        action = bpy.data.actions.new(label)
        arm.animation_data.action = action
        frames = set(range(0,count+1,every))
        if label in ('Idle','Talk','Sit','Eat','Drink'):
            middle = round(count*.75)
            frames.update((middle-2, middle, middle+2))
        for frame in sorted(frames):
            t = frame/count
            p = tau*t
            u = (1-cos(p))*.5
            for b in bones:
                b.rotation_quaternion = (1,0,0,0)
                b.location = (0,0,0)
                b.scale = (1,1,1)
            turn('Chest', tilt+1.0*sin(p), 1.3*sin(p), -2*sin(p))
            turn('Neck', -tilt-2*sin(p))
            turn('Head', 1.5*sin(p), .9*cos(p), 5*sin(p))
            for s, side in ((-1,'R'),(1,'L')):
                turn('Arm.'+side, 4*s*sin(p)+3, -s*1)
                turn('Forearm.'+side, -7+2*sin(p))
                if label in ('Idle','Talk','Sit','Eat','Drink') and abs(t-.75)<.08:
                    bones['Eye.'+side].scale.y = .04 if abs(t-.75)<.01 else 1.
                amount=2.2*sin(p) if label in ('Idle','Sit') else (6*cos(2*p)+4*sin(p)*s if label=='Talk' else 0)
                turn('Brow.'+side, 0, amount*s)
            if label=='Walk':
                shift(-18*sin(p),0,-14-48*cos(p)**2)
                turn('Chest', tilt+3, 1.7*sin(p), -6*cos(p))
                turn('Head', -tilt+1.2*cos(p*2), -1.7*sin(p), 4*cos(p))
                for s, side in ((-1,'R'),(1,'L')):
                    stride = (t+(.5 if s<0 else 0))%1
                    forward = (1-4*stride)*280 if stride <= .5 else -280*cos(tau*(stride-.5))
                    lift = max(0,-sin(tau*stride))
                    footfall(side,forward,729-48*cos(p)**2-118*lift,22*lift)
                    turn('Arm.'+side, 23*s*cos(p), -3*s, 0)
                    turn('Forearm.'+side,-10+10*s*cos(p))
            elif label=='PickUp':
                shift(16*u,-168*u,-449*u)
                turn('Chest',62*u,14*u,-7*u)
                turn('Neck',-14*u)
                turn('Head',-5*u)
                for s, side in ((-1,'R'),(1,'L')):
                    footfall(side,168*u,743-449*u)
                    turn('Arm.'+side, (-57 if s>0 else -35)*u, -s*11*u)
                    turn('Forearm.'+side, -10*u, 36*s*u)
            elif label=='Sweep':
                shift(43*sin(p),-55,-58)
                turn('Chest',22,5*sin(p),29*sin(p))
                turn('Head',10,0,-13*sin(p))
                for s, side in ((-1,'R'),(1,'L')):
                    footfall(side,55,685)
                    turn('Arm.'+side,-54-s*11,10*s+16*sin(p))
                    turn('Forearm.'+side,-17-s*5,23*s)
            elif label=='Water':
                shift(-54*u,-30*u,-32*u)
                turn('Chest',15*u,-8*u,-17*u)
                turn('Head',19*u,0,8*u)
                turn('Arm.R',-53*u,-11*u)
                turn('Forearm.R',-24*u,6*u)
                turn('Hand.R',17*u,0,37*u)
                turn('Arm.L',-32*u,-7*u)
                turn('Forearm.L',-54*u,42*u)
                for side in ('L','R'):
                    footfall(side,30*u,743-32*u)
            elif label=='Talk':
                turn('Chest', tilt+3*u,-2*sin(p),4*sin(p))
                turn('Neck', -tilt-2*u)
                turn('Head', -5*sin(2*p), 5*sin(p), -7*sin(p))
                turn('Jaw', (6.7+1.8*cos(2*p))*sin(5*p)**2)
                turn('Arm.R',-24*u,-3+10*u)
                turn('Forearm.R',-59*u, -18*u, -50*u)
                turn('Hand.R',6*sin(2*p),-7*sin(p))
                turn('Arm.L',-12*u,-7*u)
                turn('Forearm.L',-21*u,16*u)
            elif label=='Wave':
                # A small hello in a mitten, with two half circles.
                turn('Chest', 2, 3*u, -4*u)
                turn('Head', 6*u, 7*u, 4*u)
                turn('Arm.R',-14*u,51*u)
                turn('Forearm.R', -14*u, (105+19*sin(3*p))*u, -2*u)
                turn('Hand.R', 16*u, (-7+15*sin(3*p))*u)
            elif label=='Study':
                turn('Chest', 11+1.8*sin(p),2,-3)
                turn('Head',27+1.3*sin(p),0,7*sin(p))
                turn('Arm.R',-30-5*u,-4,0)
                turn('Forearm.R',-39-u*6,-18+6*sin(p))
                turn('Hand.R',9*u,-4)
            elif label=='Together':
                # One matched pair. The shorter companion stands a little
                # further back and carries her forearm higher.
                turn('Chest',1+.5*sin(p))
                turn('Neck',-2)
                turn('Head',1.5*sin(p), -3 if female else 3, (1 if female else -1)*(9+9*u))
                if female:
                    turn('Arm.L', -16, -6)
                    turn('Forearm.L', -14)
                else:
                    turn('Arm.R', -3, 6)
                    turn('Forearm.R', -13)
            elif label in ('Stir','Scrub','Type','Reach','Rinse','Fold','Read','Stow'):
                # Return to neutral at both ends, with three smaller strokes within the reach.
                reach = min(1.,u*2.85)
                stroke, sway = sin(3*p)*reach, cos(3*p)*reach
                lean = {'Stir':13,'Scrub':23,'Reach':6,'Type':21,'Fold':34,
                        'Rinse':8,'Read':3,'Stow':38}[label]
                squat = (226 if label=='Stow' else 56 if label=='Fold' else 8)*reach
                shift(13*stroke,-squat*.43,-squat)
                turn('Chest',lean*reach,2*stroke,stroke*6 if label in ('Stir','Fold') else 0)
                turn('Neck',(-lean*.42+8)*reach)
                turn('Head',7*reach,0,-3*stroke)
                for s,side in ((-1,'R'),(1,'L')):
                    footfall(side,squat*.43,743-squat)
                    swing,elbow,spread,twist={
                       'Stir':(-66 if s<0 else -31,-18,9*s,20*s),
                       'Scrub':(-58+13*s*stroke,-17-10*s*stroke,6*s,33*s),
                       'Type':(-46+4*s*stroke,-27-4*s*stroke,5*s,13*s),
                       'Reach':(-82+7*sway,-19,-3,12),
                       'Rinse':(-45+9*s*stroke,-90+5*sway,16*s,17*s),
                       'Fold':(-57+16*stroke,-12,(5+13*sway)*s,22*s),
                       'Read':(-39,-60+2*stroke,6*s,24*s),
                       'Stow':(-42+11*sway,-14-13*sway,7*s,19*s)
                    }[label]
                    r=reach*(.09 if s>0 and label=='Reach' else 1)
                    turn('Arm.'+side,swing*r,spread*r,(8*stroke if label=='Stir' else 0))
                    turn('Forearm.'+side,elbow*r,twist*r,8*sway if label=='Stir' else 0)
                    turn('Hand.'+side, (12+10*s*stroke)*r,0,5*stroke)
            elif label=='Sleep':
                # The rig origin coincides with the top of the mattress.
                shift(0,0,-724)
                turn('Hips',-90)
                turn('Chest',1.2+1.2*u)
                turn('Neck',5)
                turn('Head',4,-1,16)
                for s, side in ((-1,'R'),(1,'L')):
                    turn('Arm.'+side,-3,-13*s)
                    turn('Forearm.'+side,-24,61*s)
                    turn('Hand.'+side,16)
                    turn('Thigh.'+side,-9 if s==1 else -3,-3*s)
                    turn('Shin.'+side,14 if s==1 else 3)
                    turn('Foot.'+side,19,0,13*s)
                    bones['Eye.'+side].scale.y=.022
            elif label in ('Sit','Eat','Drink'):
                shift(0,-306,-337)
                turn('Chest',8+1.6*sin(p),0,-3*sin(p))
                turn('Neck', -7)
                turn('Head', 4+2*sin(p),2,8*sin(p))
                for s, side in ((-1,'R'),(1,'L')):
                    footfall(side,306,406)
                    turn('Arm.'+side,-21,-4*s)
                    turn('Forearm.'+side,-41,26*s)
                if label!='Sit':
                    reach=(1-cos(PI*min(1,u*1.22)))*.5
                    sip=(1-cos(PI*max(0,(u-.72)/.28)))*.5 if label=='Drink' else 0
                    dining(reach,sip,label=='Drink')
                    turn('Jaw',1.2*reach if label=='Drink' else 6*reach*cos(3*p)**2)
            for b in bones:
                b.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=b.name)
                if b.name=='Hips':
                    b.keyframe_insert(data_path='location',frame=frame,group=b.name)
                if b.name.startswith('Lid.'):
                    bones[b.name].scale.y=1. if bones[b.name.replace('Lid.','Eye.')].scale.y<.5 else .002
                if b.name.startswith(('Eye.','Lid.')):
                    b.keyframe_insert(data_path='scale',frame=frame,group=b.name)
        for curve in action.fcurves:
            for point in curve.keyframe_points:
                point.interpolation = 'LINEAR'
        action.use_fake_user = True
        arm.animation_data.action = None


def build(key):
    global name, scale, breadth, female, age, skin, hair, iris, coat, lining, shirt, scarf, pants, leather, style, outfit
    global positions, faces, colors, weights
    name = key
    scale, breadth, female, age, skin, hair, iris, coat, lining, shirt, scarf, pants, leather, style, outfit = CAST[name]
    random.seed(name)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    bpy.context.scene.frame_start=0
    bpy.context.scene.frame_end=96
    positions, faces, colors, weights = [], [], [], []
    legs()
    sleeves()
    torso()
    if name in STAFF:
        staff_details()
    face()
    hairstyle()
    print('CAST', name, ntri(), 'triangles')
    assert ntri() < 24000, (name, ntri())
    data = bpy.data.meshes.new('Tailored')
    data.from_pydata(positions, [], faces)
    data.update()
    data.validate()
    for poly in data.polygons:
        poly.use_smooth=True
    rgb = data.color_attributes.new(name='Dye',type='BYTE_COLOR',domain='POINT')
    for i,c in enumerate(colors):
        rgb.data[i].color=c
    mat = bpy.data.materials.new('Winter')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    vcolor = nodes.new('ShaderNodeVertexColor')
    vcolor.layer_name='Dye'
    node = nodes.get('Principled BSDF')
    node.inputs['Roughness'].default_value = .94
    mat.node_tree.links.new(vcolor.outputs['Color'], node.inputs['Base Color'])
    data.materials.append(mat)
    avatar = bpy.data.objects.new(name.title(), data)
    bpy.context.collection.objects.link(avatar)
    arm = rig(avatar)
    animate(arm)
    bpy.context.scene.frame_set(0)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',
         export_vertex_color='ACTIVE',export_animation_mode='ACTIONS',export_yup=True,
         export_force_sampling=False,export_optimize_animation_size=True,export_skins=True,
         export_rest_position_armature=True)


if __name__=='__main__':
    OUT.mkdir(exist_ok=True,parents=True)
    batch=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else list(CAST)
    if not batch:
        batch=list(CAST)
    for avatar_id in batch:
        build(avatar_id)
    compressor = Path(__file__).with_name('compress-cast.mjs')
    subprocess.run(['node', str(compressor), *(str(OUT/(key+'.glb')) for key in batch)], check=True)
