# Builds each airport's landscape in 3D and renders it from straight above: art/<id>.jpg (tall) and art/<id>-w.jpg (for wide screens, light turned to match).
# bash ../render-turn.sh tower "C:/Program Files/Blender Foundation/Blender 5.1/blender.exe" -b -t 4 -P tools/ground.py -- meadow,harbour [test]
import bpy, numpy as np, json, math, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); args = sys.argv[sys.argv.index('--') + 1:]; WANT = args[0].split(','); TEST = 'test' in args
PORTS = json.load(open(os.path.join(ROOT, 'art', 'airports.json'))); W, H, MX, MY = 900, 1500, 260, 420; NX, NY = W + 2 * MX, H + 2 * MY
Y, X = np.mgrid[-MY:H + MY:2, -MX:W + MX:2].astype(np.float32); SH = X.shape
def smooth(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(x, y, seed):
    r = np.random.RandomState(seed); g = r.rand(256, 256).astype(np.float32); xi = np.floor(x).astype(int); yi = np.floor(y).astype(int); u = x - xi; v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); a = lambda i, j: g[(yi + j) & 255, (xi + i) & 255]
    return (a(0, 0) * (1 - u) + a(1, 0) * u) * (1 - v) + (a(0, 1) * (1 - u) + a(1, 1) * u) * v
def fbm(x, y, seed, o=5, size=300.):
    s = 0; a = .5; t = 0
    for i in range(o): s = s + a * noise(x / size + 31.7 * i + 40, y / size + 17.3 * i + 40, seed + i); t += a; a *= .5; size /= 2.03
    return s / t
def ridge(x, y, seed, o=5, size=420.):
    s = 0; a = .5; t = 0
    for i in range(o): n = 1 - np.abs(2 * noise(x / size + 11.7 * i + 40, y / size + 7.3 * i + 40, seed + i) - 1); s = s + a * n * n; t += a; a *= .5; size /= 2.05
    return s / t
def mix(a, b, t): t = t[..., None] if np.ndim(t) else t; return a * (1 - t) + b * t
C = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)
def flat(c): return np.broadcast_to(C(c), SH + (3,)).copy()
def around(r, x=X, y=Y): # distance to a runway's rectangle
    c, s = math.cos(r['ang']), math.sin(r['ang']); u = (x - r['x']) * c + (y - r['y']) * s; v = -(x - r['x']) * s + (y - r['y']) * c; return np.hypot(np.maximum(np.abs(u) - r['len'] / 2, 0), np.maximum(np.abs(v) - 25, 0))
def material(name, col, rough=.9, emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = tuple(x ** 2.2 for x in C(col)) + (1,); b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = emit
    return m
def mesh(name, v, f, mat, smoothit=False): # v in field units, y down, z up
    v = np.asarray(v, np.float32) * np.array([.01, -.01, .01], np.float32); f = np.asarray(f, np.int32)[:, ::-1]; me = bpy.data.meshes.new(name); n = f.shape[1]; me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, n)); me.update(calc_edges=True)
    if smoothit: me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    me.materials.append(mat); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def scatter(name, base, faces, pos, scale, rot, mats, rs, smoothit=True):
    if not len(pos): return
    pick = rs.randint(0, len(mats), len(pos))
    for k, m in enumerate(mats):
        i = np.where(pick == k)[0]
        if not len(i): continue
        c, s = np.cos(rot[i])[:, None], np.sin(rot[i])[:, None]; b = base[None] * scale[i][:, None, :]; v = np.stack([b[..., 0] * c - b[..., 1] * s, b[..., 0] * s + b[..., 1] * c, b[..., 2]], -1) + pos[i][:, None]; f = faces[None] + (np.arange(len(i)) * len(base))[:, None, None]; mesh(name, v.reshape(-1, 3), f.reshape(-1, faces.shape[1]), m, smoothit)
def blob(): # a lumpy round crown
    n, m = 9, 5; v = [(0, 0, 1.)]; rs = np.random.RandomState(4)
    for j in range(1, m):
        for i in range(n): a = math.pi * .62 * j / (m - 1); t = 2 * math.pi * (i + .5 * (j % 2)) / n; r = 1 + rs.rand() * .28 - .14; v.append((math.sin(a) * math.cos(t) * r, math.sin(a) * math.sin(t) * r, math.cos(a) * r))
    f = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for j in range(m - 2):
        for i in range(n): a, b, c, d = 1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j + 1) * n + i, 1 + (j + 1) * n + (i + 1) % n; f += [(a, c, b), (b, c, d)]
    return np.array(v, np.float32), np.array(f)
def pine():
    v, f = [], []
    for z0, z1, r in ((.1, 1.1, 1), (.7, 1.7, .74), (1.3, 2.3, .46)):
        k = len(v); v.append((0, 0, z1)); n = 9
        for i in range(n): q = r * (1 if i % 2 else .78); v.append((q * math.cos(2 * math.pi * i / n), q * math.sin(2 * math.pi * i / n), z0))
        f += [(k, k + 1 + i, k + 1 + (i + 1) % n) for i in range(n)]
    return np.array(v, np.float32), np.array(f)
def palm():
    v, f = [], []
    for i in range(8):
        t = 2 * math.pi * i / 8; c, s = math.cos(t), math.sin(t); k = len(v)
        for r, w, z in ((0, .05, 1.5), (.5, .17, 1.6), (.85, .13, 1.35), (1.1, .01, .95)): v += [(c * r - s * w, s * r + c * w, z), (c * r + s * w, s * r - c * w, z)]
        for j in range(3): a = k + 2 * j; f += [(a, a + 1, a + 2), (a + 1, a + 3, a + 2)]
    return np.array(v, np.float32), np.array(f)
def boxes(name, items, mat, roof=None): # (x, y, long, deep, tall, angle, ground); a roof gives a ridge along the long side
    v, f, rv, rf = [], [], [], []
    for x, y, a, b, h, t, z in items:
        c, s = math.cos(t), math.sin(t); P = lambda u, w, q: (x + u * c - w * s, y + u * s + w * c, z + q); k = len(v); v += [P(u, w, q) for q in (-4, h) for u, w in ((-a / 2, -b / 2), (a / 2, -b / 2), (a / 2, b / 2), (-a / 2, b / 2))]; f += [(k, k + 1, k + 5, k + 4), (k + 1, k + 2, k + 6, k + 5), (k + 2, k + 3, k + 7, k + 6), (k + 3, k, k + 4, k + 7), (k + 4, k + 5, k + 6, k + 7)]
        if roof: k = len(rv); o = 1.5; rv += [P(-a / 2 - o, -b / 2 - o, h), P(a / 2 + o, -b / 2 - o, h), P(a / 2 + o, 0, h + b * .42), P(-a / 2 - o, 0, h + b * .42), P(a / 2 + o, b / 2 + o, h), P(-a / 2 - o, b / 2 + o, h)]; rf += [(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 4, k + 5)]
    if v: mesh(name, v, f, mat)
    if rv: mesh(name + ' roof', rv, rf, roof)
def build(P):
    look = P['look']; rs = np.random.RandomState(sum(map(ord, P['id']))); D = np.minimum.reduce([around(r) for r in P['runways']] + [np.maximum(np.hypot(X - q['x'], Y - q['y']) - 45, 0) for q in P['pads']]); free = smooth(95, 260, D); field = 1 - smooth(70, 100, D + 26 * (fbm(X, Y, 900, 3, 90) - .5))
    fine = fbm(X, Y, 77, 4, 26) - .5; big = fbm(X, Y, 50, 4, 420); water = np.zeros(SH, bool); tree = np.zeros(SH, np.float32); houses = []; kind = blob; tcol = ['3f5a2a', '4c6a30', '35502a']; tsize = (7, 13); roofcol = 'a3533c'; wall = 'd9d0c0'; sun = (3.4, (1, .93, .82)); sky = (.55, .68, .9, .55)
    if look == 'farm':
        a = .22; wx = X + 26 * (fbm(X, Y, 8, 2, 330) - .5) * 2; wy = Y + 26 * (fbm(X, Y, 9, 2, 330) - .5) * 2; u = wx * math.cos(a) + wy * math.sin(a); v = -wx * math.sin(a) + wy * math.cos(a); row = np.floor(v / 118); r1 = np.random.RandomState(5).rand(400); off = r1[(row.astype(int) + 60) % 400] * 170; col = np.floor((u + off) / 176); key = ((row.astype(int) * 57 + col.astype(int) * 131) % 397 + 397) % 397; pick = np.random.RandomState(8).rand(400)[key]
        crops = np.array([C(c) for c in ('6f7f39', '8d8a45', '54702f', 'b29a55', '7a5f40', '61803a', '9aa04e', '486530')]); col3 = crops[(pick * 8).astype(int) % 8]; along = np.where(pick * 8 % 1 > .5, u, v); col3 = col3 * (1 + .075 * np.sin(along * .85))[..., None]; eu = np.minimum((u + off) % 176, 176 - (u + off) % 176); ev = np.minimum(v % 118, 118 - v % 118); edge = np.minimum(eu, ev)
        color = mix(C('5a6b34'), col3, smooth(3, 7, edge)); lane = (np.abs(v - 118 * 3) < 4.5) | (np.abs(u + off - 176 * 4) < 0) | (np.abs(v - 118 * 9) < 4.5); color[lane] = C('a99a7c'); h = (big - .5) * 60 * free; tree = np.where((edge < 5) & ~lane, .16, 0) + np.where(fbm(X, Y, 21, 3, 210) > .64, .13, 0)
        cx = 760 + 90 * np.sin(Y / 230) + 40 * np.sin(Y / 97); d = np.abs(X - cx - 210) - 15; water = d < 0; color = mix(color, C('5d6b38'), 1 - smooth(4, 20, d)); color = np.where(water[..., None], mix(np.broadcast_to(C('4f8790'), SH + (3,)), C('255463'), smooth(2, 13, -d)), color); h = h - 10 * (1 - smooth(-4, 26, d)); tree = np.where((d > 3) & (d < 22), .05, np.where(d <= 3, 0, tree)); houses = [(x, y, 26 + rs.rand() * 9, 18 + rs.rand() * 4, 12, a + rs.randint(2) * 1.57) for x, y in [(130 + rs.rand() * 230, 330 + rs.rand() * 120) for _ in range(13)] + [(560 + rs.rand() * 170, 1290 + rs.rand() * 90) for _ in range(9)] + [(-140, 950), (-100, 990), (1010, 420), (330, 1700), (480, -190), (520, -160)]]
    elif look in ('coast', 'island'):
        if look == 'coast': shore = 700 + 130 * (fbm(Y * 0 + 5, Y, 31, 4, 420) - .5) * 2 + 60 * (fbm(X, Y, 33, 4, 120) - .5); land = shore - X
        else:
            r = P['runways'][0]; q = P['pads'][0]; d1 = 215 - around(r) ; d2 = 165 - np.hypot(X - q['x'], Y - q['y']); d3 = 120 - np.hypot((X - 520) * .8, Y - 1020); land = np.maximum.reduce([d1, d2, d3]) + 150 * (fbm(X, Y, 34, 5, 190) - .5)
            for ix, iy, ir in ((90, 180, 70), (820, 1290, 85), (770, 330, 48), (-120, 1240, 110), (1040, 760, 80), (420, -160, 90), (330, 1660, 100), (210, 1330, 34)): land = np.maximum(land, ir - np.hypot(X - ix, Y - iy) + 90 * (fbm(X, Y, 35, 5, 100) - .5))
            keep = np.minimum(D, 400); land = np.maximum(land, 100 - keep)
        water = land < 0; deep = np.clip(-land, 0, 500); depth = smooth(0, 1, deep / (330 if look == 'coast' else 190)); s1, s2, s3 = (C('4f9a93'), C('1f6470'), C('123f55')) if look == 'coast' else (C('58c7bd'), C('1c8fa6'), C('0f5a7e')); sea = mix(mix(np.broadcast_to(s1, SH + (3,)), s2, smooth(0, .4, depth)), s3, smooth(.35, 1, depth)); reef = fbm(X, Y, 36, 5, 95); sea = mix(sea, s1 * .8 + C('8a8a55') * .2, smooth(.56, .7, reef) * (1 - smooth(20, 170, deep)) * .75); sea = sea * (1 + .06 * np.sin(Y * .16 + 7 * fbm(X, Y, 37, 3, 80)) * fbm(X, Y, 38, 2, 60))[..., None]
        foam = np.exp(-((deep - 5) / 4) ** 2) * .85 + np.exp(-((deep - 19 - 9 * fine * 4) / 3.5) ** 2) * .45 * (fbm(X, Y, 39, 3, 50) > .45); sea = mix(sea, C('eef6f3'), np.clip(foam, 0, .9)); g = mix(flat('5f7a3c' if look == 'coast' else '4f7a35'), C('7f8b4c' if look == 'coast' else '6c8c40'), smooth(.35, .7, fbm(X, Y, 40, 4, 130))); g = mix(np.broadcast_to(C('d9c592' if look == 'coast' else 'ecdcae'), SH + (3,)), g, smooth(16, 34, land + 30 * fine)); color = np.where(water[..., None], sea, g); h = np.where(water, -2, np.clip(land, 0, 20) * .3 + smooth(30, 260, land) * (big * 70) * free)
        if look == 'coast':
            tree = np.where((land > 45) & (fbm(X, Y, 41, 3, 150) > .54), .15, .0) + np.where(land > 45, .008, 0)
            for y0 in (-250, 40, 1090, 1370):
                for gx in range(7):
                    for gy in range(5):
                        if rs.rand() < .8: houses.append((-160 + gx * 92 + rs.rand() * 14, y0 + gy * 48 + rs.rand() * 10, 30 + rs.rand() * 12, 21, 12 + rs.rand() * 10, .06 + (rs.rand() < .2) * 1.57))
            street = np.zeros(SH, bool)
            for y0 in (-250, 40, 1090, 1370):
                for gy in range(6): street |= (np.abs(Y - (y0 + gy * 48 - 21) - .06 * (X - 100)) < 3.6) & (X > -200) & (X < 440)
                for gx in range(0, 8): street |= (np.abs(X - (-160 + gx * 92 - 42)) < 3.6) & (Y > y0 - 20) & (Y < y0 + 222)
            color[street & (land > 40)] = C('8e8a80'); tree[street] = 0
        else: kind = palm; tcol = ['4c7d2d', '5f9136', '3d6b2a']; tsize = (10, 15); tree = np.where(land > 30, .035, 0) + np.where((land > 38) & (fbm(X, Y, 41, 3, 110) > .5), .07, 0); houses = [(630 + rs.rand() * 120, 900 + rs.rand() * 130, 24, 17, 10, rs.rand() * 3) for _ in range(9)]; roofcol = 'c9b07a'
    elif look == 'river':
        color = mix(flat('41602f'), C('6d7f41'), smooth(.42, .66, fbm(X, Y, 61, 4, 230))); h = (big - .4) * 95 * free; d = np.full(SH, 1e4)
        for y0, a1, ph, w in ((270, 62, .4, 27), (1240, 72, 2.2, 32)): c = y0 + a1 * np.sin(X / 190 + ph) + 30 * np.sin(X / 71 + ph * 3); d = np.minimum(d, np.abs(Y - c) * .82 - w - 9 * np.sin(X / 47))
        water = d < 0; color = mix(color, C('b6a57c'), (1 - smooth(1, 13, d + 20 * fine)) * .8); color = np.where(water[..., None], mix(np.broadcast_to(C('4d8a86'), SH + (3,)), C('1f5561'), smooth(2, 22, -d)), color); h = h * smooth(0, 90, d) - 8 * (1 - smooth(-6, 26, d)); kind = pine; tcol = ['2f4f2a', '3b5d30', '284526']; tsize = (7, 12); tree = np.where(d > 14, np.where(fbm(X, Y, 62, 4, 190) > .46, .17, .012), 0); houses = [(700 + rs.rand() * 230, 330 + rs.rand() * 120 + 60, 28, 19, 12, rs.rand() * 3) for _ in range(8)] + [(40 + rs.rand() * 190, 1060 + rs.rand() * 80, 28, 19, 12, rs.rand() * 3) for _ in range(8)]
    elif look == 'desert':
        n = fbm(X, Y, 71, 4, 600) + .10 * (ridge(X, Y, 75, 4, 200) - .5); n = n * (.35 + .65 * free) + .30 * (1 - free); st = 6; t = np.clip((n - .3) * 2.2, 0, 1) * st; ter = (np.floor(t) + smooth(.72, 1, t % 1)) / st; h = ter * 150 * smooth(90, 330, D); strata = np.array([C(c) for c in ('b98a5e', 'c4865a', 'b56f46', 'a85a3a', 'bd7349', 'c98b5f', 'a35b3e', 'd0a078', 'c58c62')]); s = np.clip(t + fine * .8, 0, 7.99); s = np.clip(s, 0, 7.99); k = s.astype(int); color = mix(strata[k], strata[k + 1], (s % 1)); cl = smooth(.70, .78, t % 1) * (1 - smooth(.94, 1, t % 1)); color = mix(color, C('7f3f2a'), cl * .6); wash = ridge(X, Y, 79, 4, 330); color = mix(color, C('d8b58a'), smooth(.80, .93, wash) * .6 * (1 - cl)); d = np.abs(X - 130 - 120 * np.sin(Y / 310)) ; color[(d < 5) & (D > 60)] = C('6e6258'); tcol = ['6d6b3c', '7c7745', '5b5f36']; tsize = (3, 6.5); tree = np.where(d > 12, .004 + .022 * (fbm(X, Y, 78, 3, 120) > .58), 0); roofcol = 'c9b9a2'; sun = (3.9, (1, .87, .70))
    else: # snow at night
        side = np.abs(X - 450 + (Y - 750) * .12) ; shore = 855 + 90 * (fbm(Y * 0 + 3, Y, 81, 4, 420) - .5) * 2 + 50 * (fbm(X, Y, 82, 4, 120) - .5); land = shore - X; water = (land < 0) & (land > -230 + 90 * (fbm(X, Y, 87, 4, 260) - .5)); mt = ridge(X, Y, 83, 4, 620); amp = smooth(140, 460, D) * (.35 + .65 * smooth(150, 480, side)); h = np.where(water, -3, mt * 300 * amp * smooth(0, 90, np.where(land > 0, land, -land - 150))); gy, gx = np.gradient(h); slope = np.hypot(gx, gy) / 2; color = mix(flat('dfe7f0'), C('c3cfdf'), smooth(.4, .65, fbm(X, Y, 84, 4, 160))); color = mix(color, C('4c525d'), smooth(.85, 1.6, slope + fine)); color = np.where(water[..., None], mix(np.broadcast_to(C('2c4d63'), SH + (3,)), C('15293a'), smooth(0, 60, np.abs(land))), color); kind = pine; tcol = ['5b7068', '6c8279', '4c625b', 'c3d0d9']; tsize = (7, 12); tree = np.where((slope < .9) & (land > 24), np.where(fbm(X, Y, 85, 4, 200) > .5, .13, .006), 0); houses = [(700 + rs.rand() * 110, 60 + rs.rand() * 230, 28, 19, 12, rs.rand() * 3) for _ in range(12)] + [(110 + rs.rand() * 170, 1220 + rs.rand() * 150, 28, 19, 12, rs.rand() * 3) for _ in range(14)]; roofcol = 'd4dde8'; wall = '7d5a48'; sun = (1.15, (.70, .80, 1)); sky = (.30, .42, .75, .42)
    grass = {'farm': '6d8140', 'coast': '71874a', 'river': '64793c', 'desert': 'b58a60', 'island': '6b8d43', 'snow': 'd3dde9'}[look]; mow = 1 + .035 * np.sign(np.sin(((X - P['runways'][0]['x']) * math.cos(P['runways'][0]['ang']) + (Y - P['runways'][0]['y']) * math.sin(P['runways'][0]['ang'])) * .13)); color = mix(color, C(grass) * mow[..., None], field * (~water)); color = np.clip(color * (1 + fine * .26)[..., None], 0, 1); tree = tree * (D > 105) * (~water)
    at = lambda x, y: h[np.clip(((np.asarray(y) + MY) / 2).astype(int), 0, SH[0] - 1), np.clip(((np.asarray(x) + MX) / 2).astype(int), 0, SH[1] - 1)]
    # airport buildings on the side away from the waiting planes
    built = []; aprons = []; others = lambda x, y, i: min([float(around(r, np.float32(x), np.float32(y))) for j, r in enumerate(P['runways']) if j != i] + [math.hypot(x - q['x'], y - q['y']) - 40 for q in P['pads']] + [999])
    for i, r in enumerate(P['runways']):
        c, s = math.cos(r['ang']), math.sin(r['ang']); sd = -(r.get('side') or 1); L = r['len']; Q = lambda u, v: (r['x'] + u * c - sd * v * s, r['y'] + u * s + sd * v * c)
        for u in np.arange(-L * .30, L * .30, 7):
            for v in range(58, 128, 7):
                x, y = Q(u, v)
                if others(x, y, i) > 46: aprons.append((x, y))
        for u, v, a, b, hh, kindb in ((-L * .10, 146, L * .28, 26, 17, 'term'), (L * .19, 146, 44, 32, 20, 'hang'), (L * .31, 146, 40, 32, 20, 'hang'), (-L * .29, 140, 15, 15, 54, 'tower')):
            x, y = Q(u, v)
            if others(x, y, i) > 62 and all(math.hypot(x - q[0], y - q[1]) > 58 for q in built) and not (i and kindb == 'tower'): built.append((x, y, a, b, hh, r['ang'], kindb))
    ap = np.zeros(SH, bool)
    for x, y in aprons: j, k = int((y + MY) / 2), int((x + MX) / 2); ap[j - 2:j + 3, k - 2:k + 3] = True
    color[ap] = C('6a6f70') * (1 + fine[ap] * .1)[:, None]
    for b in built: tree[np.hypot(X - b[0], Y - b[1]) < 48] = 0
    houses = [q for q in houses if float(np.min([around(r, np.float32(q[0]), np.float32(q[1])) for r in P['runways']])) > 130 and not water[int((q[1] + MY) / 2), int((q[0] + MX) / 2)]]
    for q in houses: tree[np.hypot(X - q[0], Y - q[1]) < 21] = 0
    # scene
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; ny, nx = SH; v = np.stack([X.ravel(), Y.ravel(), h.ravel()], -1); idx = np.arange(nx * ny).reshape(ny, nx); f = np.stack([idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()], -1)[:, ::-1]
    m = bpy.data.materials.new('ground'); m.use_nodes = True; nt = m.node_tree; im = bpy.data.images.new('c', nx, ny); im.pixels.foreach_set(np.concatenate([color, np.ones(SH + (1,))], -1).astype(np.float32)[::-1].ravel()); im.update(); tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = im; tx.extension = 'EXTEND'; ge = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (MX / NX, (H + MY) / NY, 0); mp.inputs['Scale'].default_value = (100 / NX, 100 / NY, 1); nt.links.new(ge.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], tx.inputs[0]); nt.links.new(tx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .95; nt.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .1; mesh('ground', v, f, m, True)
    hit = np.argwhere(rs.rand(*SH) < tree * .30); n = len(hit); print(P['id'], 'trees', n, 'houses', len(houses), flush=True)
    if n: x = X[hit[:, 0], hit[:, 1]] + rs.rand(n) * 2; y = Y[hit[:, 0], hit[:, 1]] + rs.rand(n) * 2; s = tsize[0] + rs.rand(n) * (tsize[1] - tsize[0]); b, fc = kind(); scatter('trees', b, fc, np.stack([x, y, at(x, y) + (s * .35 if kind is blob else 0)], -1).astype(np.float32), np.stack([s, s, s * (1.05 if kind is not palm else .9)], -1), rs.rand(n) * 6.28, [material('t' + c, c) for c in tcol], rs, kind is blob)
    boxes('houses', [q + (float(at(q[0], q[1])),) for q in houses], material('wall', wall), material('roof', roofcol)); g = lambda k: [q[:6] + (0.,) for q in built if q[6] == k]; boxes('terminal', g('term'), material('term', 'cfd3d2')); boxes('hangar', g('hang'), material('hang', 'b9bdbb'), material('hangroof', '8f2a30')); boxes('tower', g('tower'), material('tw', 'e4e2da'))
    boxes('glass', [(x, y, a * .96, b * .30, hh + 1.5, t, 0.) for x, y, a, b, hh, t, k in built if k == 'term'], material('glass', '27404a', .15)); boxes('cab', [(x, y, 23, 23, 12, t, 54.) for x, y, a, b, hh, t, k in built if k == 'tower'], material('cab', '1d3038', .15)); boxes('cap', [(x, y, 18, 18, 3, t, 66.) for x, y, a, b, hh, t, k in built if k == 'tower'], material('cap', 'a92b33'))
    if look == 'snow': # lit windows and street lamps, drawn as small warm patches on the ground
        lamp = material('lamp', 'ffb765', .5, 2.2); boxes('lamps', [(q[0] + math.cos(q[5] + o) * 16, q[1] + math.sin(q[5] + o) * 16, 3.4, 3.4, 3, 0, float(at(q[0], q[1]))) for q in houses for o in (0, 1.57, 3.14)] + [(q[0] + u, q[1] + 24, 3.4, 3.4, 3, 0, 0.) for q in built for u in (-24, 0, 24)], lamp)
        for q in houses[::2]: l = bpy.data.lights.new('l', 'POINT'); l.energy = .30; l.color = (1, .62, .28); l.shadow_soft_size = .05; o = bpy.data.objects.new('l', l); o.location = (q[0] * .01, -q[1] * .01 - .16, float(at(q[0], q[1])) * .01 + .17); sc.collection.objects.link(o)
        for q in built: l = bpy.data.lights.new('l', 'POINT'); l.energy = .8; l.color = (1, .78, .5); l.shadow_soft_size = .05; o = bpy.data.objects.new('l', l); o.location = (q[0] * .01, -q[1] * .01 + .28, .45); sc.collection.objects.link(o)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = sky[:3] + (1,); w.node_tree.nodes['Background'].inputs[1].default_value = sky[3]; l = bpy.data.lights.new('sun', 'SUN'); l.energy = sun[0]; l.color = sun[1]; l.angle = .02; so = bpy.data.objects.new('sun', l); sc.collection.objects.link(so)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = NY * .01; c.clip_end = 100; co = bpy.data.objects.new('c', c); co.location = (W * .005, -H * .005, 40); sc.collection.objects.link(co); sc.camera = co; sc.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'; sc.cycles.samples = 24 if TEST else 64; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 3; sc.render.resolution_x, sc.render.resolution_y = NX, NY; sc.render.resolution_percentage = 45 if TEST else 100; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 86; sc.render.use_persistent_data = True
    from mathutils import Vector
    for wide in ((False,) if TEST else (False, True)): # the way the light travels, in field directions
        d = Vector((-.9, -.7, -1.05) if wide else (.7, -.9, -1.05)); so.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = os.path.join(ROOT, 'shots' if TEST else 'art', P['id'] + ('-w' if wide else '') + '.jpg'); bpy.ops.render.render(write_still=True)
for P in PORTS:
    if P['id'] in WANT: build(P)
