# Models the four aircraft and renders each from straight above, nose to the right, on a clear background.
# bash ../render-turn.sh tower "C:/Program Files/Blender Foundation/Blender 5.1/blender.exe" -b -t 4 -P tools/planes.py
import bpy, bmesh, math, os, sys
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'art')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def mat(n, c, r=.35, m=0.0, e=0):
    x = bpy.data.materials.new(n); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; return x
WHITE = mat('white', (.86, .87, .88)); GREY = mat('grey', (.42, .45, .49), .4); DARK = mat('dark', (.02, .025, .035), .12); LINE = mat('line', (.16, .18, .21), .5); METAL = mat('metal', (.62, .64, .68), .25, .9)
RED = mat('red', (.50, .02, .03)); BLUE = mat('blue', (.02, .13, .42)); YEL = mat('yellow', (.85, .42, .02)); ORANGE = mat('orange', (.80, .12, .015))
col = None
def obj(name, bm, mats, smooth=True):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); col.objects.link(o); return o
def loft(name, st, mats, pick=None, n=28, y=0, z=0):
    # st: (x, half width, half height, z shift)
    bm = bmesh.new(); rings = []
    for x, w, h, dz in st: rings.append([bm.verts.new((x, y + w * math.cos(t * 2 * math.pi / n), z + dz + h * math.sin(t * 2 * math.pi / n))) for t in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            f = bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
            if pick: c = f.calc_center_median(); f.material_index = pick(c.x, c.y - y, c.z - z)
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return obj(name, bm, mats)
def fine(st, k=6): # smooth stations between the given ones
    out = []
    for i in range(len(st) - 1):
        p0, p1, p2, p3 = st[max(0, i - 1)], st[i], st[i + 1], st[min(len(st) - 1, i + 2)]
        for j in range(k):
            t = j / k; q = tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3))
            out.append((p1[0] + (p2[0] - p1[0]) * t, max(.004, q[1]), max(.004, q[2]), q[3]))
    return out + [st[-1]]
def wing(name, st, mats, pick=None, both=True):
    # st: (y, leading x, trailing x, z, thickness)
    for s in ((1, -1) if both else (1,)):
        bm = bmesh.new(); prof = [(0, 0), (.04, .5), (.14, .85), (.32, 1), (.55, .8), (.8, .38), (1, .03)]; ring = prof + [(a, -b * .5) for a, b in reversed(prof[1:-1])]; rows = []
        full = []
        for a, b in zip(st, st[1:]):
            for j in range(8): t = j / 8; full.append(tuple(p + (q - p) * t for p, q in zip(a, b)))
        full.append(st[-1])
        for y, l, t, z, th in full: rows.append([bm.verts.new((l + (t - l) * u, s * y, z + v * th)) for u, v in ring])
        for a, b in zip(rows, rows[1:]):
            for i in range(len(ring)):
                f = bm.faces.new((a[i], a[(i + 1) % len(ring)], b[(i + 1) % len(ring)], b[i]))
                if pick: c = f.calc_center_median(); f.material_index = pick(c.x, abs(c.y), i)
        bm.faces.new(rows[0]); bm.faces.new(rows[-1]); obj(name, bm, mats)
def fin(name, pts, th, m): # upright tail: outline in x, z
    bm = bmesh.new(); a = [bm.verts.new((x, -th, z)) for x, z in pts]; b = [bm.verts.new((x, th, z)) for x, z in pts]
    bm.faces.new(a); bm.faces.new(b)
    for i in range(len(pts)): j = (i + 1) % len(pts); bm.faces.new((a[i], a[j], b[j], b[i]))
    obj(name, bm, [m], False)
def flaps(x, y, i): return 1 if i in (4, 5) else 0
def engine(x, y, r, l, z, m):
    loft('engine', fine([(x, r * .80, r * .8, 0), (x - .02 * l, r * .98, r * .98, 0), (x - l * .35, r * 1.05, r * 1.05, 0), (x - l * .8, r * .8, r * .8, 0), (x - l, r * .5, r * .5, 0)], 4), [m, METAL], lambda a, b, c: 1 if a > x - l * .10 or a < x - l * .82 else 0, 20, y, z)
def start(n):
    global col; col = bpy.data.collections.new(n); sc.collection.children.link(col)
def cockpit(x0, x1, zmin): return lambda x, y, z: 1 if x0 < x < x1 and z > zmin else 0
def jet(name, L, w, span, sweep, eng, acc, chord):
    start(name)
    def paint(x, y, z):
        if L * .400 < x < L * .440 and z > w * .28: return 1
        if x < -L * .335: return 2
        return 0
    loft('body', fine([(L * .5, .01, .01, -w * .15), (L * .485, w * .38, w * .36, -w * .1), (L * .45, w * .74, w * .74, -.04 * w), (L * .39, w * .97, w * .97, 0), (L * .3, w, w, 0), (-L * .15, w, w, 0), (-L * .3, w * .82, w * .8, w * .12), (-L * .42, w * .42, w * .42, w * .3), (-L * .5, w * .1, w * .12, w * .42)], 8), [WHITE, DARK, acc], paint, 32)
    r = L * .11; x0 = L * .13
    wing('wing', [(w * .6, x0, x0 - chord, -.3 * w, .09 * chord), (span * .36, x0 - sweep * .36, x0 - chord * .98, -.15 * w, .07 * chord), (span * .95, x0 - sweep * .95, x0 - sweep * .95 - chord * .30, .15 * w, .03 * chord), (span, x0 - sweep * 1.04, x0 - sweep * 1.04 - chord * .2, .5 * w, .02 * chord)], [WHITE, GREY, acc], lambda x, y, i: 2 if y > span * .955 else (1 if i in (4, 5) else 0))
    t = -L * .37; wing('tail', [(w * .2, t, t - L * .115, w * .45, .02 * L), (span * .37, t - L * .10, t - L * .155, w * .6, .008 * L)], [WHITE, GREY], flaps)
    fin('fin', [(-L * .33, w * .8), (-L * .455, w * 3.0), (-L * .505, w * 3.0), (-L * .475, w * .5)], w * .085, acc)
    for y in eng: engine(x0 - sweep * y / span + L * .055, y, w * .56, L * .125, -w * .75, acc); engine(x0 - sweep * y / span + L * .055, -y, w * .56, L * .125, -w * .75, acc)
jet('jet', 2.0, .112, .95, .56, [.33], BLUE, .40)
jet('heavy', 2.0, .125, .98, .66, [.36, .64], RED, .46)
start('prop') # high-wing single
loft('body', fine([(.70, .06, .06, 0), (.66, .13, .13, 0), (.45, .165, .17, .0), (.2, .185, .2, .04), (-.08, .17, .19, .04), (-.5, .085, .09, .05), (-.86, .025, .04, .07)], 8), [WHITE, DARK, YEL], lambda x, y, z: 1 if (.20 < x < .36 and z > .06) or (-.24 < x < -.13 and z > .10) else (2 if x > .50 or abs(abs(y) - .13) < .025 or x < -.72 else 0), 32)
loft('spinner', fine([(.80, .008, .008, 0), (.75, .045, .045, 0), (.70, .06, .06, 0)], 5), [METAL])
wing('wing', [(.0, .25, -.15, .24, .05), (.55, .25, -.14, .25, .045), (.95, .17, -.12, .28, .03), (1.0, .1, -.09, .285, .015)], [WHITE, GREY, YEL], lambda x, y, i: 2 if y > .84 else (1 if i in (4, 5) and y > .16 else 0))
wing('tail', [(.0, -.66, -.88, .08, .02), (.32, -.71, -.87, .08, .012), (.35, -.76, -.85, .08, .006)], [WHITE, YEL], lambda x, y, i: 1 if y > .25 else 0)
fin('fin', [(-.60, .1), (-.78, .42), (-.9, .42), (-.88, .05)], .013, YEL)
start('heli')
loft('body', fine([(.62, .02, .02, -.05), (.56, .13, .12, -.03), (.40, .22, .22, 0), (.15, .255, .26, .02), (-.12, .22, .23, .05), (-.34, .10, .12, .1), (-.6, .055, .06, .12), (-.98, .035, .04, .14)], 8), [ORANGE, DARK, WHITE], lambda x, y, z: 1 if x > .27 and z > -.03 and abs(y) > .012 else (2 if -.62 < x < -.44 else 0), 32)
loft('engine', fine([(.12, .08, .06, .24), (.05, .12, .09, .26), (-.12, .11, .09, .26), (-.27, .06, .05, .24)], 5), [GREY])
wing('tail', [(.0, -.76, -.88, .14, .014), (.2, -.79, -.88, .14, .008)], [ORANGE])
fin('fin', [(-.86, .1), (-1.02, .4), (-1.1, .4), (-1.0, .05)], .015, WHITE)
for y in (.27, -.27): loft('skid', [(.42, .014, .014, -.2), (-.38, .014, .014, -.2)], [LINE], None, 10, y)
loft('mast', [(.04, .04, .04, .36), (-.04, .04, .04, .36)], [METAL], None, 12)
# light, camera
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .70, .82, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
s = bpy.data.lights.new('sun', 'SUN'); s.energy = 3.1; s.angle = .08; so = bpy.data.objects.new('sun', s); so.rotation_euler = (math.radians(24), math.radians(-28), 0); sc.collection.objects.link(so)
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 2.3; co = bpy.data.objects.new('c', c); co.location = (0, 0, 8); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = False; sc.render.resolution_x = sc.render.resolution_y = 384; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
cols = {x.name: x for x in sc.collection.children}
for n in cols:
    for m in cols: cols[m].hide_render = m != n
    sc.render.filepath = os.path.join(OUT, n + '.png'); bpy.ops.render.render(write_still=True)
