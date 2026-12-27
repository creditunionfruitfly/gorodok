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
from math import sin, cos, tau, radians
from pathlib import Path
import random
import subprocess
import sys

OUT = Path(__file__).resolve().parents[1] / 'public' / 'models' / 'characters'

# Height scale, body breadth, female, age, skin, hair, iris, coat,
# lining, base layer, scarf, trousers, boots, hair style, clothing.
CAST = {
    'aleksei': (1.00, 1, False, 25, 'ffcca9', '683928', '465f78', '55713d', '31442c', 'b8b5ab', 'ce5826', '324458', '693e29', 'swept', 'traveller'),
    'maria': (.914, .90, True, 27, 'ffd2be', '191c36', '3978a3', 'b7412c', '642635', '3e68b0', 'eaebea', '292e48', '6b3f34', 'bob', 'alpine'),
    'ivan': (1.01, 1.16, False, 31, 'efb18b', 'b96127', '4d664a', 'f1dfc2', 'b13532', '823830', 'ba3635', '344e74', '5d3828', 'curly', 'shirt'),
    'olga': (.89, .93, True, 68, 'f6c4a3', 'b9b5b4', '82614d', '76354a', '39273d', '813048', '38666d', '3e2c3e', '392337', 'bun', 'shawl'),
    'sergey': (1.025, 1.02, False, 45, 'e3ad92', '252335', '425b72', '35344b', '1c1d30', '9e642c', '48435a', '383845', '48342d', 'shaggy', 'greatcoat'),
    'elena': (.939, .89, True, 38, 'ffd0b2', 'a44229', '38816d', '2e4939', '1c2b2c', 'fbefd5', '9d3928', '35333f', '613622', 'braid', 'field'),
    'father': (.99, .96, False, 67, 'eac3a9', 'ccc0b5', '446283', 'eee2cb', '656473', '546486', '803431', '30384b', '3c3333', 'brushed', 'lab'),
    'nina': (.86, .99, True, 73, 'edb89b', 'ddd4bb', '506a56', '784943', '634036', '4f585d', 'd19143', '5a3937', '4e3432', 'bob', 'garden'),
    'pavel': (1.035, 1.10, False, 50, 'dba180', '644231', '583c34', '335671', '162735', '29334b', '7891aa', '273648', '362f2b', 'brushed', 'driver'),
    'anya': (.90, .87, True, 23, 'ffccb2', 'c79047', '45808b', 'b56738', '804632', 'ffecce', '537473', '354b58', '853c22', 'braid', 'market'),
    'boris': (.967, 1.01, False, 65, 'e8b89a', 'aea29b', '5c645e', '594535', '36283a', '886b3c', '33584a', '485450', '472e2a', 'curly', 'clock'),
    'sveta': (.972, .92, True, 36, 'ecbb9a', '573632', '75523c', '267780', '285356', '203548', 'ebc663', '254458', '42352c', 'bun', 'engineer'),
    'yuri': (.99, 1.04, False, 32, 'ecb694', '402430', '375e71', '485049', '293639', '4b5b67', 'e69732', '3c4951', '433833', 'swept', 'work'),
}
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
            (272, 68*girth, 69, x, -7), (372, 76*girth, 84, x, -9, .91),
            (463, 68*girth, 72, x, 8, .78), (512, 74*girth, 78, x, 18, 1.10, knee),
            (559, 79*girth, 77, x, 9, .94, thigh), (714, 92*girth, 104, hip, 0, 1, thigh),
            (866, 108*breadth, 122, hip, -5, .71, thigh), (974, 94*breadth, 116, hip, 0, .72, mix(thigh, 'Hips'))
        ], n=8, warp=8)
        shape(foot, '29262c', [(0, 70, 142, x, 51, .61), (23, 75, 149, x, 53, .81), (30, 75, 149, x, 53, .92), (38, 73, 147, x, 53, 'ae774b')], n=8, square=.54, caps=1)
        shape(foot, leather, [
            (38, 74, 148, x, 54, .72), (73, 72, 144, x, 50, 1.05), (98, 70, 123, x, 33, 1.12),
            (133, 66, 88, x, 6, .84, mix(foot, shin)), (185, 71, 77, x, -5, 1, shin),
            (197, 75, 81, x, -5, .67, shin), (219, 74, 78, x, -5, 1.24, shin)
        ], n=8, square=.71, caps=2)
        for i in range(3):
            z = 103 + i*16
            y = [145, 115, 91][i]
            ribbon(foot, 'c49664', [(x-35, y-15, z, 4), (x, y+4, z+2, 4), (x+35, y-15, z, 4)])
        # Topstitching, boot pull and folded trouser cuffs.
        shape(shin, tone(pants,1.2), [(210,75*girth,78,x,-7,.64),
              (232,79*girth,80,x,-5,.98), (259,76*girth,77,x,-6,.9)],8,caps=0,tilt=6)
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
            (959, 66*r, 68, wrist+s*6, 32, .83, lower), (1065, 75*r, 79, elbow+s*4, 4, 1, lower),
            (1094, 69*r, 72, elbow, -6, .72, lower), (1122, 71*r, 85, elbow, -10, .98, mix(upper, lower)),
            (1154, 73*r, 77, elbow, -12, .87), (1270, 79*r, 89, ox+s*51, -4),
            (1362, 81*r, 92, ox+s*24, -5, 1.03), (1412, 63*r, 76, ox+s*10, -4, 1.09),
            (1437, 30, 45, ox, -4, 1.16, mix(upper, 'Chest'))
        ], n=8, warp=10)
        shape(lower, lining, [(855, 57*r, 56, wrist, 59), (889, 63*r, 64, wrist, 54)], n=8, caps=1)
        if outfit in ('shirt', 'engineer', 'work', 'driver', 'alpine'):
            band = 'fbdfb2' if outfit=='shirt' else scarf
            shape(upper, band, [(1210, 81*r, 88, ox+s*55, -8), (1241, 82*r, 93, ox+s*51, -6)], 8, caps=0)
            shape(lower, band, [(870, 63*r, 63, wrist, 56), (878, 64*r, 65, wrist, 55)], 8, caps=0)
        if outfit not in ('shirt', 'lab', 'shawl', 'garden'):
            # Contrast elbow patches and sleeve edging.
            seam=tone(coat, .68)
            ribbon(upper,seam,[(elbow,-92,1124,37),(elbow,-98,1156,43),(ox+s*55,-94,1204,32)],True)
            ribbon(lower,seam,[(elbow,-86,1051,24),(elbow,-94,1095,39),(elbow,-92,1125,37)],True)
            shape(lower,tone(coat,1.21),[(892,69*r,68,wrist,54),(901,72*r,73,wrist,50)],8,caps=0)
            ribbon(upper,tone(coat,.76),[(ox+s*45,-96,1261,1),(ox+s*26,-100,1355,3),(ox+s*4,-80,1411,1)],True)
            if outfit=='traveller':
                shape(upper,lining,[(1260,81*r,93,ox+s*51,-4),(1272,81*r,93,ox+s*50,-4)],8,caps=0)
        glove = skin if outfit in ('lab', 'shirt', 'shawl', 'clock') else tone(leather, .80)
        shape(hand, glove, [(724, 23, 24, wrist-s*13, 95, .67),
                            (766, 37, 49, wrist-s*6, 84, .87), (805, 41, 55, wrist, 69),
                            (868, 38, 42, wrist, 56, .86)], 7, square=.75)
        shape(hand, glove, [(769, 14, 15, wrist-s*32, 125, .73),
                            (808, 23, 26, wrist-s*25, 110), (845, 19, 27, wrist-s*9, 86, 1.1)], 5)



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
    facing = lining if travel else tone(coat, 1.28)
    for side in (-1, 1):
        last = []
        for z,w,y,edge,bone in pattern:
            # Three strips form each half of the shirt, lapel and turn-under.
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
        ribbon(chest, scarf, [(0, 146, 1100, 1), (0, 153, 1150, 19), (0, 162, 1250, 22), (0, 156, 1350, 15),
                               (0, 127, 1418, 19), (0, 104, 1453, 29)])
        for side in (-1,1):
            patch(chest, tone(shirt,1.29), [(side*9,108,1455), (side*75,93,1464), (side*51,137,1379)])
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
        ribbon(chest, steel, [(0, y+7, z, 3.5) for z,_,y,_,_ in pattern[2:]])
        shape(chest, shirt, [(1411,76,68,0,54,.78),(1466,74,66,0,45),(1488,77,66,0,43,1.14)], 10, caps=2)
        ribbon(chest,steel,[(0,134,1411,4),(0,117,1487,4)])
        badge(chest,steel,2,123,1460,7,18,6)
    if outfit == 'traveller':
        for i in (2,4,6,8):
            z,w,y,_,bone = pattern[i]
            badge(bone, ink, w+9,y+8-w*.16,z,9,9)
            badge(bone, brass, w+9,y+10-w*.16,z,5,5)
            ribbon(bone,ink,[(-w-12,y+8-w*.16,z-6,2),(-w-12,y+8-w*.16,z+6,2)])

def torso():
    long = outfit in ('greatcoat', 'lab', 'field', 'shawl', 'garden', 'market', 'clock')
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
    ], 12, square=.83, warp=4)
    shape('Neck', skin, [(1422, 71, 69, 0, -9, .58), (1515, 62, 61, 0, -2, .83),
                         (1575, 74, 74, 0, -3, .91, mix('Neck', 'Head'))], 9, caps=0)
    # Collars, facing, lapels and fastenings.
    if outfit in ('lab', 'greatcoat', 'traveller', 'alpine', 'field', 'clock'):
        inner_layer(hem, mid)
    elif outfit == 'shirt':
        shape(chest, lining, [(1432, 103, 88), (1487, 86, 80)], 10, caps=2)
        ribbon(chest, lining, [(41, 160, 1230, 20), (41, 148, 1360, 20), (41, 84, 1477, 20)])
        for i in range(5):
            badge(chest, shirt, 40, (163, 161, 155, 147, 127)[i], 1250+i*43, 12, 14, 4)
    else:
        ribbon(chest, lining, [(0, 158, 938, 7), (0, 159, 1250, 7), (0, 149, 1350, 7), (0, 105, 1461, 7)])
    if outfit in ('shirt', 'field', 'driver', 'garden', 'lab', 'greatcoat', 'work', 'market'):
        belt = lining if outfit in ('lab', 'shirt') else leather
        shape(mid, belt, [(1011, (waist+23)*b, 148, 0, 0, .8), (1052, (waist+19)*b, 144)], 12, square=.8, caps=0)
        if outfit == 'shirt':
            ribbon(mid, belt, [(95, 165, 809, 13), (58, 160, 931, 18), (70, 143, 1044, 22)])
        else:
            patch(mid, brass, [(-28, 161, 1012), (28, 161, 1012), (28, 161, 1052), (-28, 161, 1052)])
    if outfit not in ('shirt', 'alpine', 'shawl', 'garden'):
        for s in [-1, 1]:
            x = s*125*b
            shape(chest, tone(coat, .83), [(1117, 37, 12, x, 116), (1136, 49, 20, x, 116), (1224, 50, 21, x, 121)], 6, square=.42, caps=0)
            shape(chest, tone(coat, 1.12), [(1210, 50, 23, x, 123), (1237, 52, 22, x, 122)], 6, square=.43, caps=2)
            badge(chest, brass, x, 148, 1222, 6, 6)
        if outfit != 'traveller':
            for i,y in enumerate((151, 157, 164, 165, 152)):
                if outfit in ('lab', 'greatcoat', 'field', 'clock') and i > 0:
                    break
                badge('Hips' if i==0 else mid if i==1 else chest, brass, 14,y,956+98*i,9,9)
    if outfit in ('traveller', 'alpine', 'field', 'greatcoat', 'work', 'market', 'clock'):
        shape(chest, lining, [(1372, 129, 119, 0, -43, .65), (1445, 185, 164, 0, -40),
                              (1513, 153, 143, 0, -43, 1.28), (1490, 86, 76, 0, -15, .69)], 12, caps=0, tilt=-36)
    if outfit in ('traveller', 'field', 'clock', 'work', 'market', 'engineer'):
        shape(chest, scarf, [(1389, 85, 87, 0, 42, .75), (1430, 122, 112, 0, 31),
                             (1452, 120, 112, 5, 26, .83), (1472, 121, 115, -3, 26, 1.09),
                             (1495, 103, 94, -8, 20, .96)], 10, tilt=-24, warp=8)
        ribbon(chest, scarf, [(-33, 178, 1180, 29), (-55, 179, 1300, 34), (-46, 161, 1385, 35), (-74, 123, 1472, 31)])
        for i in range(2):
            ribbon(chest, tone(scarf, .66), [(-66, 182, 1190+12*i, 3), (-8, 182, 1196+12*i, 3)])
    if outfit in ('shawl', 'garden'):
        shape(chest, scarf, [(1193, 309*b, 164, 0, -6, .69), (1228, 311*b, 165), (1418, 267*b, 153, 0, -2, .93),
                             (1499, 123, 108, 0, -6, 1.18)], 12, tilt=-15, warp=11)
        shape(chest, 'd0b891', [(1209, 312*b, 170), (1223, 313*b, 171)], 12, tilt=-15, caps=0)
        badge(chest, brass, 15, 165, 1325, 30, 31)
        badge(chest, lining, 15, 168, 1325, 18, 19)
    if outfit in ('traveller', 'alpine'):
        backpack()
        # Edge binding on the hood facing and a stitched centre seam.
        tube(chest,tone(coat,1.14),[(153*sin(i*.285), -43-143*cos(i*.285),1513+36*cos(i*.285)) for i in range(-6,7)],6,5)
        tube(chest,tone(lining,1.4),[(0,-202,1477),(0,-196,1517),(0,-186,1547)],3)
    if outfit == 'field':
        ribbon(chest, 'a7673d', [(176, 140, 970, 15), (0, 188, 1230, 15), (-139, 115, 1453, 15)])
        shape('Hips', leather, [(808, 111, 37, 150, 134), (980, 118, 49, 150, 134)], 8, square=.39)
        shape('Hips', 'a7643e', [(902, 121, 60, 150, 135), (984, 120, 54, 150, 135)], 8, square=.4)
        badge('Hips', brass, 150, 196, 918, 13, 18, 6)
    if outfit in ('engineer', 'work'):
        shape(mid, 'dcd5b9', [(1072, (waist+15)*b, 145), (1108, (waist+17)*b, 144)], 10, caps=0)


def backpack():
    bone = 'Chest'
    bag = '885032' if name=='aleksei' else '364f89'
    trim = '4f3027' if name=='aleksei' else '202844'
    edge = 'bb8050' if name=='aleksei' else '547abd'
    for s in (-1, 1):
        shape(bone, trim, [(1048, 16, 16, s*177, 18, .72), (1150, 24, 28, s*162, 84),
                           (1331, 27, 27, s*151, 104), (1438, 26, 33, s*145, 68),
                           (1471, 25, 35, s*135, 0, edge), (1451, 26, 27, s*130, -81)], 6, square=.6)
        ribbon(bone, bag, [(s*162, 121, 1175, 19), (s*151, 136, 1330, 21), (s*147, 108, 1424, 22)])
        ribbon(bone, brass, [(s*182, 135, 1230, 7), (s*134, 135, 1230, 7)])
    tube(bone,trim,[(-50,-201,1380),(-44,-208,1421),(-28,-210,1432),(28,-210,1432),(44,-208,1421),(50,-201,1380)],10)
    shape(bone, bag, [(937, 142, 71, 0, -192, trim), (964, 164, 86, 0, -195, .70),
                       (1071, 175, 89, 0, -196), (1300, 159, 90, 0, -190), (1399, 131, 60, 0, -174, 1.14)],
          10, square=.53)
    shape(bone, trim, [(1206, 161, 90, 0, -200, .83), (1223, 168, 97, 0, -197),
                       (1255, 169, 100, 0, -195, bag), (1328, 165, 96, 0, -191, bag),
                       (1396, 137, 77, 0, -183, edge)], 10, square=.47, tilt=23)
    shape(bone, bag, [(985, 119, 31, 0, -275, trim), (1025, 139, 34, 0, -274),
                      (1124, 135, 29, 0, -275), (1145, 130, 28, 0, -274, edge)], 8, square=.52)
    ribbon(bone, trim, [(-125, -306, 1114, 5), (0, -310, 1114, 5), (125, -306, 1114, 5)], True)
    ribbon(bone, brass, [(78, -314, 1076, 7), (88, -314, 1118, 7)], True)
    for s in (-1, 1):
        x = 90*s
        shape(bone,trim, [(1154,5,3,x,-283), (1168,14,8,x,-283),
             (1220,16,9,x,-289),(1270,16,10,x,-288),(1332,16,10,x,-281),
             (1367,16,10,x,-260),(1382,14,9,x,-222)], 6, square=.53)
        ribbon(bone, brass, [(x-21, -305, 1215, 11), (x+21, -305, 1215, 11)], True)
        ribbon(bone, trim, [(x-13, -307, 1217, 6), (x+13, -307, 1217, 6)], True)
        badge(bone, brass, x, -294, 1178, 5, 5, 5, True)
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


def face():
    head = 'Head'
    wid = .96 if female else (1.06 if name == 'ivan' else 1)
    rows = [(1498, 24, 29, 0, 51, .79), (1507, 43, 51, 0, 34, .94),
            (1535, 78 if female else 88, 79, 0, 16), (1579, 105, 107, 0, 0),
            (1618, 113, 118, 0, -6, .99), (1651, 111, 124, 0, -7),
            (1684, 110, 123, 0, -9), (1724, 94, 109, 0, -10, .98), (1753, 59, 74, 0, -11, .91),
            (1763, 13, 27, 0, -14, .91)]
    rows = [(z, w*wid, d, x, y, q[0] if q else 1) for z, w, d, x, y, *q in rows]
    shape(head, skin, rows, 16)
    # Follow the faceted face. This also keeps the eyes fitted in profile.
    def surface(x, z):
        depth = []
        for row in rows:
            h, w, d, _, y, _ = row
            seek = min(1, abs(x)/w)
            a = math.asin(seek)*8/math.pi
            i = min(3, int(a))
            u, v = i*math.pi/8, (i+1)*math.pi/8
            f = (seek-sin(u))/(sin(v)-sin(u))
            depth.append((h, y+d*(cos(u)*(1-f)+cos(v)*f)))
        for i in range(1, len(depth)):
            h1, d1 = depth[i-1]
            h2, d2 = depth[i]
            if z <= h2:
                return d1+(d2-d1)*(z-h1)/(h2-h1)
        return 0

    def draw(joint, col, shape, offset):
        patch(joint, col, [(x, surface(x,z)+offset,z) for x,z in shape])

    def line(joint, col, shape, offset):
        ribbon(joint, col, [(x, surface(x,z)+offset,z,w) for x,z,w in shape])

    for s, side in ((1, 'L'), (-1, 'R')):
        eye = 'Eye.'+side
        oval(head, tone(skin, .94), 112*s*wid, 1, 1597, 19, 19, 34, 6)
        badge(head, 'bd775f', 115*s*wid, 20, 1599, 9, 16, 6)
        if name in ('anya', 'elena', 'olga'):
            oval(head, brass, 117*s, 14, 1566, 7, 7, 10, 5)
        # Upper lash, cool sclera, iris half-tone, pupils, reflected sky.
        h = 1.14 if female else .94
        if age > 55:
            h *= .78
        def eyelocal(points):
            return [(x*s, 1613+z*h) for x,z in points]
        def lens(c, rx, ry, offset, dx=0, dz=0, n=10):
            draw(eye, c, eyelocal([(46+dx+rx*cos(tau*i/n), dz+ry*sin(tau*i/n)) for i in range(n)]), offset)
        draw(eye, 'f8f3ed', eyelocal([(18,-1), (28,11), (45,16), (62,15), (76,8), (73,-6), (59,-14),
                                      (41,-14), (28,-10)]), 4)
        lens('202033', 15, 15, 6, 0, 1)
        lens(iris, 12, 13, 8)
        lens(tone(iris, 1.45), 9, 6, 10, 0, -5, 7)
        lens('1b1930', 7.8, 10, 12, 0, 3)
        lens('ffffff', 4.2, 4.3, 14, -s*5, 6, 6)
        lens('ffe1bb', 1.9, 1.9, 14, 5, -5, 4)
        line(eye, ink, [(s*x,1613+z*h,w) for x,z,w in [(16,-1,.6), (27,12,2), (45,17,3.2), (63,16,4), (76,10,4), (84,14,.7)]], 14)
        line(eye, '6d3d35', [(s*76,1616,1.5), (s*71,1605,1), (s*57,1613-14*h,.6)], 7)
        if age > 55:
            line(head, 'c28570', [(s*32,1593,.5), (s*51,1591,1.3), (s*69,1596,.7)], 3)
            line(head, 'af7161', [(s*74,1613,1.3), (s*89,1610,.4)], 4)
        # Brows express the character's resting mood.
        frown = 7 if name in ('sergey', 'father', 'sveta') else -2
        line(head, tone(hair, .59), [(s*13,1648-frown,2), (s*28,1650-frown*.8,5.2 if female else 6.4),
                                    (s*61,1653+frown*.45,3.8), (s*85,1644+frown,.6)], 6)
        if name in ('aleksei', 'olga', 'father', 'sveta', 'boris'):
            color = '2d2531' if name in ('aleksei', 'father', 'sveta') else '805238'
            if name in ('olga', 'boris'):
                rim = [(s*(50+39*cos(tau*i/12)), 1611+29*sin(tau*i/12), 2.5) for i in range(13)]
            else:
                rim = [(s*x,z,w) for x,z,w in [(10,1628,4), (23,1638,5), (71,1638,5), (91,1633,5),
                    (89,1611,4), (82,1593,3), (67,1587,2.6), (31,1587,2.6), (15,1597,3), (10,1628,4)]]
            ribbon(head, color, [(x, 135-abs(x)*.26,z,w) for x,z,w in rim])
            tube(head, color, [(s*89,111,1626), (s*107,88,1627), (s*117,36,1625), (s*116,8,1618)], 4.3)
            ribbon(head, color, [(0, 136, 1627, 3.2), (s*12, 132, 1624, 3.2)])
    # Nose with a small shadow plane.
    shape(head, skin, [(1570, 7, 7, 0, 107, .75), (1578, 16, 15, 0, 111, .97),
                       (1586, 11, 16 if female else 21, 0, 111, 1.08), (1633, 8, 7, 0, 106, 1)], 6)
    line(head, '96503e', [(-11,1578,.2), (-3,1573,1.6), (3,1573,1.0)], 12)
    smile = 12 if name in ('ivan', 'anya') else (5 if name in ('elena', 'maria', 'nina', 'olga') else -1)
    lip = 'a84d44' if female else '6f3936'
    # The inner lip spans both head and jaw, allowing an actual mouth
    # opening during speech. The outer corners stay attached to the cheek.
    last=None
    for x,z,t in [(-30,1550+smile,0),(-18,1551,.75),(0,1548,1),(16,1550,.75),(30,1551+smile,0)]:
        y=surface(x,z)+6
        pair = [vertex((x,y,z-t*1.5),lip,mix(head,'Jaw',t)),
                vertex((x,y,z+1.8*t),'612e33',head)]
        if last:
            poly((last[0],pair[0],pair[1],last[1]))
        last=pair
    line('Jaw', tone(skin, .85), [(-13,1541,.5), (0,1540,1.8), (12,1542,.4)], 6)
    if name in ('sergey', 'boris', 'yuri'):
        shape('Jaw', tone(hair,.82), [(1480, 29, 36, 0, 49), (1510, 75, 65, 0, 34),
                                    (1550, 100, 99, 0, 9), (1600, 110, 85, 0, -14)], 12, caps=1, tilt=-15)
        for s in (-1,1):
            for i in range(4):
                x = s*(i*24+10)
                y = [91,85,70,47][i]
                shape('Jaw', hair, [(1478+i*11, 3, 3, x, y), (1512+i*9, 19, 15, x, y),
                                    (1541+i*9, 16, 13, x, y+2)], 5, caps=0)
    if name in ('sergey', 'father', 'pavel', 'boris', 'yuri'):
        for s in (-1,1):
            ribbon('Jaw', tone(hair,.84), [(0,116,1562,5), (s*20,111,1560,9),
                                          (s*36,102,1553,7), (s*49,90,1540,1)])


def hairstyle():
    head = 'Head'
    # Asymmetric hairline from forehead to nape.
    short = style not in ('shaggy', 'bob', 'braid')
    low = 1511 if short else (1434 if style=='bob' else 1476)
    last = None
    segments = 14
    for j, (w,d,height,value) in enumerate([(106,110,0,.71), (128,138,0,.89),
                                           (129,143,0,1.01), (107,115,1739,1.09),
                                           (67,79,1768,1.14), (23,30,1783,1.06)]):
        ring = []
        for i in range(segments):
            t = tau*i/segments
            fall = max(0, 3.25*(cos(t)-.339))
            level = min(1, fall)
            base = low+(1668-low)*level
            if abs(cos(t)) < .5 and short:
                base = 1590
            if j<3:
                z = base + (1711-base)*(0,.22,.80)[j]
            else:
                z = height
            if style=='bob' and j<2:
                w,d = (140,128)
            p = (w*sin(t)-3*j, d*cos(t)-14, z+5*sin(4*t))
            ring.append(vertex(p,tone(hair,value+.06*sin(3*t)),head))
        if last:
            join(last,ring)
        else:
            poly(ring[::-1])
        last = ring
    poly(last)
    # Tapered locks with a small highlight on the swept edge.
    def lock(a, b, e, width, k=1, joint=head):
        shape(joint,tone(hair, k),[(a[2],2,3,a[0],a[1],.84),
                                   (b[2],width,width*.59,b[0],b[1],1.03),
                                   (e[2],width*.65,width*.42,e[0],e[1],1.15)],5,caps=0)
    for side in (-1, 1):
        s = side
        if style=='bob':
            for i in range(3):
                lock((s*(106+24*i), 62-46*i, 1500-10*i), (s*121,70-46*i,1565), (s*110,56-38*i,1685), 25, .86+i*.08)
        else:
            lock((s*106,40,1588), (s*113,49,1647), (s*89,52,1721), 20)
            if style in ('braid', 'shaggy'):
                lock((s*144,-63,1502), (s*116,-48,1561), (s*108,-48,1680), 25, .89)
    if style=='curly':
        for i in range(15):
            t = tau*i/15
            oval(head,tone(hair,.91+.16*random.random()),117*sin(t),125*cos(t)-7,
                 1685+random.uniform(-16,16), 36,34,36,5)
        for i in range(8):
            t=tau*i/8
            oval(head,tone(hair,1.15),75*sin(t),81*cos(t)-7,1735+random.uniform(-6,8),45,45,37,6)
    elif outfit in ('driver','engineer','work'):
        lock((-86,78,1644),(-61,102,1671),(0,73,1712),23)
        lock((-42,106,1654),(-8,111,1671),(38,74,1714),26)
    elif style=='shaggy':
        for i in range(8):
            x = -96+i*28
            lock((x-27,124-abs(x)*.33,random.randint(1599,1661)), (x,126-abs(x)*.33,1690), (x+20,59,1742), 28,.86+.16*random.random())
    elif style=='bob':
        for i in range(4):
            x = -69+i*41
            lock((x+29,118-abs(x)*.14,1650+random.randint(-19,9)), (x,124-abs(x)*.21,1691), (x-8,44,1730), 33)
    else:
        drop = 13 if style in ('bun', 'braid') else 0
        for i in range(5):
            x = -89+31*i
            y = 120 - .32*abs(x)
            lock((x-11,y+8,1658+7*i-drop), (x+19,y+10,1693+5*i), (x+44,69-6*i,1741+7*i), 31,.93+.08*(i%2))
        lock((106,66,1626), (93,91,1675), (49,74,1755), 28)
        if style=='swept':
            lock((-43,50,1741),(-8,44,1780),(22,23,1798), 25,1.14)
            for i in range(8):
                t = (i+1.4)*math.pi/11 + math.pi/2
                x,y = 119*sin(t),124*cos(t)-17
                lock((x-8,y*1.04,1510+int(46*abs(sin(t)))+random.randint(-9,9)), (x,y*1.12,1603), (x*.94,y*1.06,1693), 21,.86+.09*(i%3))
            if name=='aleksei':
                for i in range(5):
                    x=-76+32*i
                    d=-155+abs(x)*.39
                    ribbon(head,tone(hair,1.13), [(x+14,d+5,1649,1), (x-5,d+7,1693,5), (x-22,d+29,1734,1)], True)
    if style=='bun' or name=='nina':
        oval(head,hair,39,-138,1639,73,77,74,10)
        for i in range(3):
            ribbon(head,tone(hair,1.25), [(-10,-191,1622+i*14,2), (32,-218,1632+i*13,4), (79,-197,1651+i*11,1)], True)
    if style=='braid':
        for i in range(8):
            joint = mix('Chest','Head',max(.03,.68-i*.23))
            oval(joint,tone(hair,.9+.17*(i%2)), 128+13*(i%2), 68+min(4,i)*23, 1556-i*35, 39-i*2,34-i*1.3,36,6)
        shape('Chest', lining, [(1281,21,22,133,160), (1311,24,27,133,160)],6)
        lock((130,170,1212), (136,167,1254), (133,160,1287),23,.91,'Chest')
    if outfit in ('alpine', 'work', 'garden'):
        shape(head, scarf, [(1659,131,146,0,-9,.73),(1675,146,160,0,-10,1.05),
                            (1738,139,152,0,-11), (1747,130,144,0,-12,.77),
                            (1801,108,120,0,-18,1.04), (1847,57,66,0,-22,1.15)],14,tilt=18)
        if outfit !='work':
            oval(head, scarf, -2,-22,1881,54,55,48,9)
        for i in range(20):
            t=tau*i/20
            a,b=sin(t),cos(t)
            shape(head, tone(scarf,.81), [(1678+18*b,4,4,145*a,159*b-10),
                                         (1732+18*b,3,3,139*a,154*b-10)],4,caps=0)
    if outfit in ('engineer','driver'):
        shape(head, scarf if outfit=='engineer' else lining,[(1664,133,146,0,-8,.7), (1687,140,150,0,-8),
             (1738,146,151,0,-8), (1792,116,127,0,-8,1.13), (1813,27,30,0,-8)],12)
        shape(head, scarf if outfit=='engineer' else ink, [(1665,127,99,0,78,.74), (1678,126,100,0,78)],10)
        badge(head, brass if outfit=='driver' else lining,0,146,1726,21,21,6)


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
    bone('Head', 'Neck', (0,0,1516), (0,0,1752))
    bone('Jaw', 'Head', (0,12,1574), (0,85,1520))
    for s, side in ((-1,'R'),(1,'L')):
        suffix = '.' + side
        eye, thigh, shin, foot, shoulder, lower, hand = (x+suffix for x in ['Eye','Thigh','Shin','Foot','Arm','Forearm','Hand'])
        leg = s*103*breadth
        ox = s*181*breadth
        bone(eye, 'Head', (46*s,102,1613), (46*s,102,1640))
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

    tilt = 5 if age > 62 or name == 'sergey' else 1
    clips = [('Idle',96,6),('Walk',20,1), ('PickUp',36,3), ('Sweep',36,3),
             ('Water',48,4), ('Talk',60,3), ('Sit',48,4)]
    if name in ('aleksei', 'maria', 'sergey', 'elena'):
        clips.append(('Together',60,6))
    if name in ('aleksei', 'maria', 'sveta', 'sergey', 'yuri'):
        clips.append(('Study',60,6))
    if name in ('maria','ivan','olga'):
        clips.append(('Wave',48,3))
    for label, count, every in clips:
        action = bpy.data.actions.new(label)
        arm.animation_data.action = action
        frames = set(range(0,count+1,every))
        if label in ('Idle','Talk','Sit'):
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
                if label in ('Idle','Talk','Sit') and abs(t-.75)<.08:
                    bones['Eye.'+side].scale.y = .04 if abs(t-.75)<.01 else 1.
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
                turn('Jaw', (8.5+2*cos(2*p))*sin(5*p)**2)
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
            elif label=='Sit':
                shift(0,-306,-337)
                turn('Chest',8+1.6*sin(p),0,-3*sin(p))
                turn('Neck', -7)
                turn('Head', 4+2*sin(p),2,8*sin(p))
                for s, side in ((-1,'R'),(1,'L')):
                    footfall(side,306,406)
                    turn('Arm.'+side,-21,-4*s)
                    turn('Forearm.'+side,-41,26*s)
            for b in bones:
                b.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=b.name)
                if b.name=='Hips':
                    b.keyframe_insert(data_path='location',frame=frame,group=b.name)
                if b.name.startswith('Eye.'):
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
    face()
    hairstyle()
    print('CAST', name, ntri(), 'triangles')
    assert ntri() < 4500, (name, ntri())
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
