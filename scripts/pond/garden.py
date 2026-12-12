"""用 Blender 生成方塘的场景网格和两套骨架。脚本中的坐标与 Three.js 相同，Y 轴向上。"""
import bpy
import bmesh
import random
import sys
from math import cos, sin, pi, tau, sqrt
from mathutils import Vector, Matrix

bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(317)
pick, rand = random.choice, random.uniform
scene = bpy.context.scene
verts, faces, colors, groups, smooth = [], [], [], {}, []
joint = None


def coord(p):
    return (p[0], -p[2], p[1])


def add(points, sides, color, rounded=True):
    start = len(verts)
    verts.extend(coord(p) for p in points)
    rgb = tuple(int(color[i:i+2], 16) / 255 for i in (0, 2, 4))
    colors.extend([(*rgb, 1)] * len(points))
    faces.extend(tuple(start + i for i in f) for f in sides)
    smooth.extend([rounded] * len(sides))
    if joint:
        groups.setdefault(joint, []).extend(range(start, len(verts)))


def finish(name, bones=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    attr = mesh.color_attributes.new(name='Col', type='BYTE_COLOR', domain='POINT')
    for i, col in enumerate(colors):
        attr.data[i].color_srgb = col
    mesh.color_attributes.active_color = attr
    for f, value in zip(mesh.polygons, smooth):
        f.use_smooth = value
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    if bones:
        arm = bpy.data.armatures.new(name + 'Skeleton')
        rig = bpy.data.objects.new(name + 'Rig', arm)
        scene.collection.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode='EDIT')
        for key, (pos, parent) in bones.items():
            bone = arm.edit_bones.new(name + key)
            bone.head = coord(pos)
            bone.tail = Vector(bone.head) + Vector((0, 0, .18))
            if parent:
                bone.parent = arm.edit_bones[name + parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        for key, indices in groups.items():
            obj.vertex_groups.new(name=name + key).add(indices, 1.0, 'REPLACE')
        obj.parent = rig
        obj.modifiers.new('Skin', 'ARMATURE').object = rig
    for data in (verts, faces, colors, groups, smooth):
        data.clear()


def ball(center, size, color, n=8, rot=0, tilt=0):
    m = max(3, n // 2)
    tr = Matrix.Rotation(rot, 3, 'Y') @ Matrix.Rotation(tilt, 3, 'Z')
    p = [(0, -size[1], 0)]
    f = []
    for j in range(1, m):
        a = pi * (j/m - .5)
        for i in range(n):
            t = tau * i/n
            p.append((cos(a)*cos(t)*size[0], sin(a)*size[1], cos(a)*sin(t)*size[2]))
    p.append((0, size[1], 0))
    for i in range(n):
        k = (i + 1) % n
        f.append((0, 1+i, 1+k))
        for j in range(m-2):
            o = 1 + j*n
            f.append((o+i, o+n+i, o+n+k, o+k))
        end = 1 + (m-2)*n
        f.append((end+i, len(p)-1, end+k))
    add([Vector(center) + tr @ Vector(v) for v in p], f, color)


def stem(a, b, r, color, tip=None, n=8):
    d = (Vector(b) - Vector(a)).normalized()
    u = d.orthogonal().normalized()
    v = d.cross(u)
    p = []
    for anchor, radius in [(a, r), (b, r if tip is None else tip)]:
        for i in range(n):
            t = i*tau/n
            p.append(Vector(anchor) + radius*(cos(t)*u + sin(t)*v))
    f = [(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)]
    add(p, f + [tuple(reversed(range(n))), tuple(range(n, 2*n))], color, False)


def box(c, size, color, yaw=0, roll=0):
    tr = Matrix.Rotation(yaw, 3, 'Y') @ Matrix.Rotation(roll, 3, 'Z')
    p = [Vector(c) + tr @ Vector(tuple(size[k]*(.5 if i & (1 << k) else -.5)
                                    for k in range(3))) for i in range(8)]
    add(p, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6),
            (0, 2, 6, 4), (1, 5, 7, 3)], color, False)


rock = ['acaa87', 'c5b99d', 'c9b79c', '948d75', 'dbcbab']
wood = ['9a5327', 'b26b32', 'c78140', 'd39350', 'b57237']
green = ['619333', '72972a', '94b92c', 'a2c743', '497b2c']
gold = ['ffca21', 'ffdf38', 'ffb512', 'ffcf1c', 'fce547', 'fff280']
petals = ['fff6db', 'ff89a1', 'ffb2bc', 'ffefe3', 'ef8ead', 'ffd240']


def flower(x, y, z, r, color):
    for i in range(5):
        t = tau*i/5
        ball((x+r*.53*cos(t), y, z+r*.53*sin(t)), (r*.52, .26*r, .38*r), color, 5, -t, .34)
    ball((x, y+r*.22, z), (r*.38, r*.25, r*.38), 'ffbe24', 6)


def pot(x, y, z, r):
    stem((x, y, z), (x, y+r*1.4, z), r*.7, pick(['b6623e', '508a85', 'f3d6ac']), r, 12)
    stem((x, y+r*1.32, z), (x, y+r*1.52, z), r*1.1, 'e9c595', n=12)
    ball((x, y+r*1.57, z), (r*1.24, r*.87, r*1.24), '528337')
    for i in range(6):
        flower(x+r*.85*cos(i*1.2), y+r*rand(1.94, 2.45), z+r*.85*sin(i*1.2), r*.55, pick(petals))


# 双层石基、临水的两条草坡。水体和池底的动态焦散在浏览器中生成。
box((0, -3.155, 0), (8, .25, 8), 'b58759')
box((0, -3.06, 0), (8.014, .085, 8.014), 'efcf8d')
for i in range(22):
    x = -4+(i+.5)*8/22
    for sign in [-1, 1]:
        brown = pick(['aa7951', 'ba8b5c', 'c39462', 'dbaa74'])
        box((x, -3.16, sign*3.984), (.355, .195, .046), brown)
        box((sign*3.984, -3.16, x), (.046, .195, .355), brown)
finish('Base')

for center, size in [((-3.03, .033, 0), (1.94, .30, 8)), ((.97, .031, -3.105), (6.06, .30, 1.79))]:
    box(center, size, '99bc42')
for side in [0, 1]:
    for i in range(19):
        w = -2.06 + .321*i
        x, z = (-2.08 + rand(-.1, .06), w) if side == 0 else (w, -2.21 + rand(-.06, .085))
        ball((x, .057, z), (rand(.21, .32), rand(.16, .32), rand(.20, .32)), pick(rock))
        if i % 3 == 0:
            ball((x, .23, z), (.18, .079, .19), pick(green))
for _ in range(124):
    x, z = rand(-3.8, 3.8), rand(-3.8, 3.8)
    if x > -2.26 and z > -2.37:
        continue
    if -.65 < x < 1.85 and -3.3 < z:
        continue
    r = rand(.14, .34)
    ball((x, .19, z), (r, r*.9, r), pick(green))
    if random.random() < .75:
        flower(x+.03, .19+r*.86, z, rand(.07, .139), pick(petals))
for i in range(9):
    ball((-1.8+i*.44, .189, -2.84+.12*sin(i)), (.24, .038, .171), pick(rock), 9, rand(-.3, .3))
finish('Shore')

# 瓦屋的正门朝 +X；坡瓦在檐角稍微翘起。
cx, cz = -2.99, -.70
box((cx, 1.154, cz), (1.75, 1.74, 2.72), 'ffe7bf')
for s in [-1, 1]:
    z = cz + s*1.363
    add([(cx-.875, 2, z), (cx+.875, 2, z), (cx, 2.85, z)], [(0, 1, 2)], 'f8dcad')
    for x in [-3.86, -2.125]:
        box((x, 1.16, z), (.108, 1.79, .108), '754120')
    for h in [.425, 1.97]:
        box((cx, h, z), (1.85, .123, .115), '97532d')
for i in range(15):
    box((-1.99, .34, cz-1.47+.21*i), (1.02, .12, .203), pick(wood[2:]))
for h, x in [(.25, -1.43), (.104, -1.27)]:
    box((x, h, cz-.29), (.32, .146, .84), 'd3b28c')
for z in [cz-1.39, cz+1.39]:
    box((-1.602, 1.17, z), (.109, 1.58, .105), '884620')
    box((-1.60, .52, z), (.15, .22, .15), 'bcb09c')
for z in [-1.85, -.52, .44]:
    box((-2.1, 1.14, z), (.134, 1.67, .102), '854320')
box((-2.09, 1.079, -1.092), (.122, 1.41, .868), '733c1d')
for i in range(7):
    box((-2.02, 1.094, -1.45+i*.12), (.048, 1.277, .113), pick(wood[:3]))
ball((-1.95, 1, -.836), (.056, .054, .054), 'ffda61')
for z in [-.375, -.04, .295]:
    box((-1.988, 1.235, z), (.075, .904, .049), '975326')
for h in [.79, 1.22, 1.68]:
    box((-1.988, h, -.04), (.077, .071, .73), '975326')
for x in [-3.51, -3.27, -3.03, -2.79, -2.55]:
    box((x, 1.22, .722), (.051, .87, .066), '9a592a')
for h in [.8, 1.17, 1.64]:
    box((-3.03, h, .727), (1.05, .055, .082), '945124')
box((-3.03, .749, .765), (1.17, .091, .245), 'bf7340')
for sign, span in [(-1, 1.11), (1, 1.57)]:
    for j in range(16):
        z = cz - 1.55 + j*.206
        def eave(k):
            u = k/5
            return (cx + sign*span*u, 2.95-1.39*u+.405*u*u+.15*u*(abs(j-7.5)/7.5)**3, z)
        for k in range(5):
            a, b = eave(k), eave(k+1)
            stem(a, b, .115, pick(['cb5326', 'e56d32', 'df6025', 'ef8447']), .13, 9)
        if j in [0, 15]:
            stem((cx, 2.87, z), (cx+sign*span, 1.976, z), .081, '8c4925')
for i in range(13):
    stem((cx, 2.995, cz-1.68+i*.26), (cx, 2.995, cz-1.412+i*.26), .151, 'da5a25', n=10)
box((-3.48, 2.904, -1.55), (.35, .83, .388), 'd6b393')
box((-3.48, 3.32, -1.55), (.447, .16, .486), 'b85831')
box((-3.48, 3.402, -1.55), (.276, .024, .308), '603823')
for x, y, z in [(-1.64, .41, .429), (-1.716, .41, -1.858), (-2.36, .19, 1), (-3.4, .19, 1.13)]:
    pot(x, y, z, .158)
for i in range(23):
    z = -2.24+i*.043
    h = 1.985-.56*rand(0, 1)*(1-i/24)
    ball((-1.39, (h+2.04)/2, z), (.126, (2.16-h)/2, .104), pick(green), 6)
    if i%2 == 0:
        flower(-1.3, h, z, .095, pick(petals))
for z in [-.643, -1.646]:
    stem((-1.66, 1.97, z), (-1.66, 1.72, z), .021, '51341e')
    for h in [1.712, 1.428]:
        stem((-1.66, h, z), (-1.66, h+.052, z), .086, '8b461d')
finish('Cottage')
box((-2.054, 1.234, -.04), (.064, .891, .67), 'ffbd50')
box((-3.03, 1.222, .687), (.959, .849, .022), 'ffca66')
box((-1.984, 1.415, -1.088), (.026, .36, .601), 'ffb840')
for z in [-.643, -1.646]:
    ball((-1.66, 1.59, z), (.148, .167, .148), 'ffac39', 14)
finish('Lanterns')

# 桥板和绳圈
for i in range(12):
    box((-2.62+.188*i, .24, 2.54), (.181, .105, 1.19), pick(wood[2:]))
for z in [2, 3.08]:
    box((-1.56, .158, z), (2.22, .135, .12), '733c1f')
    for x in [-2.16, -1.45, -.61]:
        stem((x, -.715, z), (x, .596, z), .088, pick(wood))
        for j in range(3):
            stem((x, .38+.049*j, z), (x, .421+.049*j, z), .103, 'efc67a', n=10)
        stem((x, .592, z), (x, .607, z), .082, 'e6b479')
finish('Jetty')

def ginkgo_leaf(base, angle, pitch, size, edge, color):
    # 长叶柄连着两个圆润的扇瓣，沿叶脉起伏，近看也能看清中央的缺口。
    radial = Vector((cos(angle), 0, sin(angle)))
    across = Vector((-sin(angle), 0, cos(angle)))
    axis = radial*cos(pitch) + Vector((0, sin(pitch), 0))
    normal = across.cross(axis)
    pivot = base + axis*(.36*size)
    points = [pivot]
    for k, radius in enumerate(edge):
        a = (k-4)*.268
        fold = .15*sin(a)**2 + .038*(k % 2)
        points.append(pivot + size*(radius*(axis*cos(a) + across*sin(a)) + fold*normal))
    half = across*(.027*size)
    points.extend([base-half, base+half, pivot+half, pivot-half])
    add(points, [(0, k, k+1) for k in range(1, 9)] + [(10, 11, 12, 13)], color)
    colors[-14] = (.93, .54, .045, 1)
    colors[-4:] = [(.86, .53, .075, 1)] * 4


# 主干逐级收细，低枝向外伸展，高枝向上收拢，枝间保留能透过日光的空隙。
trunk = [Vector(p) for p in [(2.18, .15, -2.99), (2.23, .76, -2.97),
         (2.04, 1.36, -2.94), (1.91, 1.93, -2.83), (2.01, 2.57, -2.84),
         (1.88, 3.01, -2.78), (1.84, 3.61, -2.81)]]
width = [.29, .215, .17, .137, .099, .063, .028]
for i, (a, b) in enumerate(zip(trunk, trunk[1:])):
    stem(a.lerp(b, -.05), a.lerp(b, 1.04), width[i], '79452a', width[i+1], 11)
for i in range(7):
    a = i*tau/7
    stem((2.19, .56, -2.98), (2.18+.62*cos(a), .135, -2.99+.52*sin(a)), .105, '875134', .024)

clusters = []
for layer, count, spread, height in [(5, 1, 0, 3.61), (4, 3, .68, 3.22),
                                     (3, 5, 1.14, 2.76), (2, 6, 1.52, 2.23)]:
    for i in range(count):
        a = tau*i/count + layer*1.09
        start = trunk[layer].lerp(trunk[layer+1], rand(.04, .39))
        end = Vector((1.86+spread*cos(a), height+rand(-.14, .15), -2.82+spread*.77*sin(a)))
        if spread:
            elbow = start.lerp(end, .58) + Vector((-.12*sin(a), -.117, .12*cos(a)))
            stem(start, elbow, .091, '854e2e', .059)
            stem(elbow, end, .063, '98603b', .024)
        else:
            end = trunk[-1]
        shoots = []
        for j in range(13):
            b = a + 2.4*j
            r = .51*sqrt(j/12)
            tip = end + Vector((r*cos(b), .23 - .77*r*r + .073*sin(3*b), r*sin(b)))
            stem(end, tip, .022, '946031', .008, 5)
            shoots.append((tip, b))
        clusters.append(shoots)
finish('Boughs')

for shoots in clusters:
    offset = pick([-.19, 0, .19])
    for tip, b in shoots:
        # 短枝顶端丛生五叶，外侧的叶片下垂，尽量从侧面也能看见扇面。
        for j in range(5):
            angle = b + tau*j/5 + rand(-.21, .21)
            pitch = offset + rand(-.31, .27) + [-.93, -.42, .52, .91, -.78][j]
            size = rand(.171, .263)
            edge = [v*rand(.95, 1.05) for v in [.79, .97, 1, .94, .94, 1, .97, .79]]
            edge.insert(4, .56)
            ginkgo_leaf(tip, angle, pitch, size, edge, pick(gold))
finish('Ginkgo')

# 单独导出同形叶片，给摇树和随风飘落的实例共用。
ginkgo_leaf(Vector((0, 0, 0)), 0, 0, 1, [.79, .97, 1, .94, .56, .94, 1, .97, .79], 'ffdf36')
finish('GinkgoLeaf')

for i in range(120):
    x, z = rand(-3.73, 3.73), rand(-3.73, 3.73)
    r = rand(.07, .24) if max(abs(x), abs(z)) > 2.8 else rand(.03, .105)
    ball((x, -2.984, z), (r, r*.67, r*rand(.7, 1.1)), pick(rock), 7)
for x, z in [(-3.29, 3.31), (3.36, 3.51), (3.51, -2.99), (-1.57, -1.68), (-3.5, .29), (1.9, -3.36)]:
    for i in range(7):
        ball((x+rand(-.29, .28), -2.9, z+rand(-.25, .24)),
             (rand(.21, .352), rand(.17, .35), .23), pick(rock))
    for i in range(12):
        a = rand(0, tau)
        base = Vector((x+rand(-.3, .28), -2.93, z+rand(-.3, .3)))
        blade = []
        length = rand(.61, 1.65)
        for j in range(8):
            t = j/7
            w = .055*sin(pi*t)**.6 + .003
            p = base + Vector((t*.22*cos(a)+.048*sin(t*8), t*length, t*.213*sin(a)))
            for side in [-1, 1]:
                blade.append(p + Vector((side*w*sin(a), 0, side*w*cos(a))))
        add(blade, [(i, i+1, i+3, i+2) for i in range(0, 14, 2)], pick(['6cae47', '488958', 'b6cb45']))
finish('Reeds')
for x, z in [(-1.16, .85), (2.967, -1.34), (-.024, -1.419)]:
    for i in range(6):
        a = i*2.4
        ball((x+.415*cos(a), .022+i*.005, z+.32*sin(a)), (.23, .029, .197), pick(green), 10, a)
    for i in range(17):
        a = i*2.4
        r = .133 if i < 10 else .066
        ball((x+r*cos(a), .144, z+r*sin(a)), (.143, .048, .061),
             'ff9aa7' if i < 10 else 'ffe0d3', 8, -a, .5 if i < 10 else 1.025)
    ball((x, .19, z), (.081, .086, .081), 'ffbe19')
finish('Lotus')

# 木船以水线中心为原点，内侧船板和外壳分别上色。
def rail(u, sign, h):
    return (u*(.80+.2*h), .145*u*u + .39*h - .175, sign*(.47-.32*u*u-.076*u)*(.7+.3*h))


for sign in [-1, 1]:
    for i in range(18):
        u, v = i/9-1, (i+1)/9-1
        for k in range(5):
            a, b = k/5, (k+1)/5
            add([rail(u, sign, a), rail(v, sign, a), rail(v, sign, b), rail(u, sign, b)],
                [(0, 1, 2, 3)], ['723a1b', '874823', 'b76227', 'cc883d', 'dd9b48'][k], False)
        stem(rail(u, sign, 1), rail(v, sign, 1), .037, 'ffd27a', n=6)
    add([rail(sign, -1, 0), rail(sign, -1, 1), rail(sign, 1, 1), rail(sign, 1, 0)], [(0, 1, 2, 3)], 'a85d25')
    stem(rail(sign, -1, 1), rail(sign, 1, 1), .036, 'f9c171')
    stem((.11, .3, -sign*.116), (-.55, .185, sign*.749), .024, 'f5bf6a')
    ball((-.586, .168, sign*.795), (.185, .032, .074), 'de9142', 9, sign*.925, .12)
for i in range(12):
    u = i/6-1
    add([rail(u, -1, 0), rail(u, 1, 0), rail(u+1/6, 1, 0), rail(u+1/6, -1, 0)], [(0, 1, 2, 3)], pick(wood))
for x in [-.605, -.026, .491]:
    box((x, .14+x*x*.111, 0), (.155, .056, .867-.6*x*x-.14*x), 'ffc372')
finish('Boat')


def pet(cat):
    global joint
    name = 'Cat' if cat else 'Dog'
    coat = 'f59132' if cat else 'e2a34d'
    white, dark = 'fff1d0', '3e2119'
    h = .481 if cat else .615
    bones = {'Body': ((0, .25, 0), None), 'Head': ((.27, h-.08, 0), 'Body'),
             'Tail': ((-.308, .348, 0), 'Body'), 'Tip': ((-.563, .588, 0), 'Tail')}
    joint = 'Body'
    ball((0, .338, 0), (.487, .292, .281), coat, 16)
    ball((.118, .279, 0), (.329, .215, .268), white, 12)
    if cat:
        for x in [-.255, -.117, .025]:
            ball((x, .52, 0), (.039, .116, .203), 'd66723', 9)
    else:
        ball((.229, .457, 0), (.197, .098, .304), '1e9989', 14)
        ball((.373, .375, 0), (.084, .116, .096), 'ffcb52', 9)
    for side in [-1, 1]:
        for front in [-1, 1]:
            joint = ('Front' if front == 1 else 'Hind') + ('L' if side == 1 else 'R')
            x, z = front*.245, side*.154
            bones[joint] = ((x, .34, z), 'Body')
            ball((x, .211, z), (.118, .166, .108), coat, 10)
            ball((x+.046, .093, z), (.148, .096, .117), white, 11)
    joint = 'Tail'
    stem((-.281, .347, 0), (-.558, .596, 0), .076, coat, .091)
    ball((-.555, .582, 0), (.088, .097, .093), coat)
    joint = 'Tip'
    stem((-.557, .583, 0), (-.564, .833, .052), .09, coat, .074)
    ball((-.564, .834, .054), (.084, .119, .082), white, 10)
    joint = 'Head'
    ball((.353, h, 0), (.306, .304, .331), coat, 20)
    ball((.577, h-.053, 0), (.117, .185, .128), white, 14)
    for side in [-1, 1]:
        z = side*.146
        ball((.591, h-.095, z*.5), (.129, .114, .117), white, 12)
        ball((.619, h+.029, z), (.041, .066, .049), dark, 14)
        ball((.652, h+.052, z-.011), (.015, .019, .017), 'fffcef', 8)
        if cat:
            stem((.327, h+.151, side*.203), (.343, h+.429, side*.256), .137, coat, .017, 12)
            stem((.412, h+.193, side*.206), (.374, h+.384, side*.249), .073, 'f1a0a1', .01, 8)
            for k in range(3):
                stem((.684, h-.101, side*.137), (.701, h-.125+.037*k, side*.307), .006, 'fff4d3', .002, 4)
        else:
            ball((.302, h-.045, side*.314), (.182, .283, .107), 'ae6128', 14, 0, -.23)
            ball((.609, h+.116, z), (.026, .024, .049), white, 8)
    ball((.718, h-.046, 0), (.042, .039, .054), '9e4d36' if cat else dark, 12)
    if not cat:
        ball((.678, h-.176, 0), (.044, .098, .068), 'ed7a74', 12, 0, .2)
    finish(name, bones)
    joint = None


pet(True)
pet(False)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_vertex_color='ACTIVE',
                          export_animations=False, export_skins=True, export_yup=True, export_materials='NONE')
