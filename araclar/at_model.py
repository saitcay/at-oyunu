# Atı ve biniciyi Blender'da üretir, iskeletiyle birlikte GLB olarak yazar.
# Çalıştırma: blender --background --factory-startup --python at_model.py -- cikti_klasoru [resim]
# Ölçüler (x yan, u yukarı, f ileri) metredir. Biçimler yumuşak birleşen kapsül ve elipsoitlerden kurulur;
# her parçanın bir kemiği vardır, ağırlıklar o parçalara yakınlıktan çıkar.
import bpy, sys, math, numpy as np
import openvdb
from mathutils import Vector
arg = sys.argv[sys.argv.index('--') + 1:]
OUT, RESIM = arg[0], len(arg) > 1
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
B = lambda p: (p[0], p[2], p[1])  # (x,u,f) -> Blender (x, y=ileri, z=yukarı)

# ---------- Kemikler: hepsi dik durur, böylece oyunda eksenleri dünya eksenleridir ----------
KEMIK = {
  'kok': (None, (0, 1.2, 0)), 'arka': ('kok', (0, 1.32, -.35)), 'on': ('kok', (0, 1.3, .2)),
  'boyun1': ('on', (0, 1.36, .5)), 'boyun2': ('boyun1', (0, 1.66, .84)), 'bas': ('boyun2', (0, 1.96, 1.17)),
  'kulakL': ('bas', (-.06, 2.06, 1.2)), 'kulakR': ('bas', (.06, 2.06, 1.2)),
  'kuyruk1': ('arka', (0, 1.42, -1.06)), 'kuyruk2': ('kuyruk1', (0, 1.2, -1.2)), 'kuyruk3': ('kuyruk2', (0, .95, -1.25)), 'kuyruk4': ('kuyruk3', (0, .7, -1.25)),
  'bgovde': ('kok', (0, 1.66, -.1)), 'bbas': ('bgovde', (0, 2.24, -.06)),
}
for s, y in ((-1, 'L'), (1, 'R')):
  KEMIK.update({
    'ust_o' + y: ('on', (s * .16, 1.0, .43)), 'alt_o' + y: ('ust_o' + y, (s * .15, .57, .455)), 'toy_o' + y: ('alt_o' + y, (s * .15, .2, .455)),
    'ust_a' + y: ('arka', (s * .15, 1.2, -.72)), 'alt_a' + y: ('ust_a' + y, (s * .165, .9, -.6)), 'bil_a' + y: ('alt_a' + y, (s * .15, .555, -.955)), 'toy_a' + y: ('bil_a' + y, (s * .15, .2, -.915)),
  })
arm = bpy.data.objects.new('Iskelet', bpy.data.armatures.new('Iskelet')); sc.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for ad, (ana, p) in KEMIK.items():
  k = arm.data.edit_bones.new(ad); k.head = B(p); k.tail = Vector(B(p)) + Vector((0, 0, .1)); k.roll = 0
  if ana: k.parent = arm.data.edit_bones[ana]
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- Uzaklık alanları ----------
class Kap:  # uçları farklı yarıçaplı kapsül; xs yanal basıklık
  def __init__(s, kem, a, b, ra, rb, xs=1, k=.05): s.kem, s.a, s.b, s.ra, s.rb, s.xs, s.k = kem, a, b, ra, rb, xs, k
  def __call__(s, X, U, F):
    ax, bx = s.a[0], s.b[0]; cx = (ax + bx) / 2
    x = (X - cx) / s.xs - (ax - cx); dx, du, df = bx - ax, s.b[1] - s.a[1], s.b[2] - s.a[2]
    u, f = U - s.a[1], F - s.a[2]; l = dx * dx + du * du + df * df or 1e-9
    t = np.clip((x * dx + u * du + f * df) / l, 0, 1)
    return (np.sqrt((x - t * dx) ** 2 + (u - t * du) ** 2 + (f - t * df) ** 2) - (s.ra + (s.rb - s.ra) * t)) * min(1, s.xs)
class Eli:  # elipsoit; egim: öne doğru yatma açısı
  def __init__(s, kem, c, r, egim=0, k=.05): s.kem, s.c, s.r, s.e, s.k = kem, c, r, egim, k
  def __call__(s, X, U, F):
    c, n = math.cos(s.e), math.sin(s.e); x, u, f = X - s.c[0], U - s.c[1], F - s.c[2]; u, f = u * c + f * n, f * c - u * n
    k0 = np.sqrt((x / s.r[0]) ** 2 + (u / s.r[1]) ** 2 + (f / s.r[2]) ** 2); k1 = np.sqrt((x / s.r[0] ** 2) ** 2 + (u / s.r[1] ** 2) ** 2 + (f / s.r[2] ** 2) ** 2)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def smin(a, b, k):
  h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def birlesik(L):
  def f(X, U, F):
    d = None
    for p in L: q = p(X, U, F); d = q if d is None else smin(d, q, p.k)
    return d
  return f
def cift(f):  # sol ve sağ
  L = []
  for s, y in ((-1, 'L'), (1, 'R')): L += f(s, y)
  return L

def agirlikla(o, L, sig=.028, sabit=None):
  n = len(o.data.vertices); co = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3); X, F, U = co[:, 0], co[:, 1], co[:, 2]
  W = {}
  if sabit: W = sabit(X, U, F)
  else:
    D = [(p.kem, p(X, U, F)) for p in L]; m = np.min([d for _, d in D], axis=0)
    for k, d in D: W[k] = np.maximum(W.get(k, 0), np.exp(-(d - m) / sig))
  ad = list(W); A = np.stack([np.broadcast_to(W[k], (n,)) for k in ad], 1).copy(); sir = np.argsort(-A, axis=1)[:, 4:]
  if sir.size: np.put_along_axis(A, sir, 0, 1)
  A[A < .02 * A.max(1, keepdims=True)] = 0; A /= A.sum(1, keepdims=True)
  for j, k in enumerate(ad):
    g = o.vertex_groups.new(name=k)
    for i in np.nonzero(A[:, j] > 0)[0]: g.add([int(i)], float(A[i, j]), 'REPLACE')
  o.modifiers.new('Iskelet', 'ARMATURE').object = arm; o.parent = arm

MAL = {}
def malzeme(ad):
  if ad not in MAL:
    m = bpy.data.materials.new(ad); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .8
    v = n.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Renk'; n.links.new(v.outputs['Color'], b.inputs['Base Color']); MAL[ad] = m
  return MAL[ad]
def hx(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
def boya(o, renk):  # renk: '#...' ya da (X,U,F,N) -> n x 3
  me = o.data; n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.empty(n * 3, np.float32); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3)
  C = np.tile(hx(renk), (n, 1)) if isinstance(renk, str) else renk(co[:, 0], co[:, 2], co[:, 1], no)
  a = me.color_attributes.new('Renk', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([C, np.ones((n, 1), np.float32)], 1).astype(np.float32).ravel()); me.color_attributes.active_color = a
def nesne(ad, V, Fc, renk, mal='duz'):
  me = bpy.data.meshes.new(ad); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in Fc]); me.update(); me.shade_smooth(); o = bpy.data.objects.new(ad, me); sc.collection.objects.link(o); me.materials.append(malzeme(mal))
  return o
def orgu(ad, alan, kutu, vox, ucgen, renk, L=None, sabit=None, mal='duz', sig=.028):
  (x0, x1), (u0, u1), (f0, f1) = kutu; nx, nu, nf = [int((b - a) / vox) + 1 for a, b in kutu]
  X = (x0 + np.arange(nx, dtype=np.float32) * vox)[:, None, None]; F = (f0 + np.arange(nf, dtype=np.float32) * vox)[None, :, None]; U = (u0 + np.arange(nu, dtype=np.float32) * vox)[None, None, :]
  d = np.broadcast_to(alan(X, U, F), (nx, nf, nu)).astype(np.float32); g = openvdb.FloatGrid(1.0); g.copyFromArray(np.ascontiguousarray(d)); P, T3, Q = g.convertToPolygons(isovalue=0.0, adaptivity=0.0)
  P = P * vox + np.array([x0, f0, u0]); o = nesne(ad, P, [tuple(q) for q in T3] + [tuple(q) for q in Q], renk, mal)
  # yüzlerin dışa baktığından emin ol
  import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
  say = sum(len(p.vertices) - 2 for p in o.data.polygons)
  if say > ucgen: m = o.modifiers.new('Azalt', 'DECIMATE'); m.ratio = ucgen / say; bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.modifier_apply(modifier='Azalt')
  o.data.shade_smooth(); boya(o, renk); agirlikla(o, L, sig, sabit); print('PARCA', ad, say, '->', len(o.data.polygons)); return o

def tutam(yol, gen, kal, n=7, m=6, yan=(1, 0, 0), siv=2.6):  # saç tutamı: eğri boyunca basık, ucu sivri gövde; uv.x sallanma payı
  P = [np.array(p, float) for p in yol]; V, Fc, UV = [], [], []
  def egri(t):
    q = [p.copy() for p in P]
    while len(q) > 1: q = [a * (1 - t) + b * t for a, b in zip(q, q[1:])]
    return q[0]
  for i in range(n):
    t = i / n; c = egri(t); d = egri(min(1, t + .02)) - egri(max(0, t - .02)); d /= np.linalg.norm(d) or 1; y = np.array(yan, float); y -= d * y.dot(d); y /= np.linalg.norm(y) or 1; z = np.cross(d, y); w = (.62 + .75 * t) * (1 - t ** siv)
    for k in range(m): a = k / m * math.tau; V.append(c + y * math.cos(a) * gen * w + z * math.sin(a) * kal * w); UV.append(t)
    if i:
      for k in range(m): a, b = (i - 1) * m + k, (i - 1) * m + (k + 1) % m; Fc.append((a, b, b + m, a + m))
  V.append(P[-1]); UV.append(1); s = len(V) - 1
  for k in range(m): Fc.append((s - m + k, s - m + (k + 1) % m, s))
  Fc.append(tuple(range(m - 1, -1, -1)))
  return V, Fc, UV
def tutamlar(ad, L, renk, sabit=None, prim=None, mal='sac'):
  V, Fc, UV = [], [], []
  for i, (v, f, u) in enumerate(L): s = len(V); V += [B(p) for p in v]; Fc += [tuple(q + s for q in g) for g in f]; UV += [(t, (i * .37) % 1) for t in u]
  o = nesne(ad, V, Fc, renk, mal); import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()
  k = o.data.uv_layers.new(name='UV'); k.data.foreach_set('uv', np.array([UV[l.vertex_index] for l in o.data.loops], np.float32).ravel()); boya(o, renk); agirlikla(o, prim, .05, sabit); return o

# ================= AT =================
govde = [
  Eli('on', (0, 1.205, .16), (.285, .385, .56), .04, .1), Eli('kok', (0, 1.2, -.16), (.3, .355, .52), -.05, .14), Eli('arka', (0, 1.3, -.7), (.27, .275, .42), .02, .14),
  Eli('on', (0, 1.5, .32), (.085, .13, .32), .12, .16), Eli('on', (0, 1.12, .6), (.2, .25, .2), 0, .1), Kap('kok', (0, 1.47, .1), (0, 1.5, -.62), .1, .1, 1.2, .12),
]
govde += cift(lambda s, y: [
  Eli('on', (s * .165, 1.24, .46), (.115, .36, .17), -.32, .08), Eli('on', (s * .085, 1.05, .72), (.095, .14, .09), 0, .06),
  Eli('ust_a' + y, (s * .145, 1.2, -.78), (.15, .33, .27), .15, .1), Eli('arka', (s * .09, 1.35, -.93), (.12, .17, .14), 0, .09), Eli('ust_a' + y, (s * .165, .99, -.65), (.105, .19, .16), -.35, .08),
])
bacak = cift(lambda s, y: [
  Kap('ust_o' + y, (s * .16, 1.0, .43), (s * .152, .74, .45), .105, .066, .85, .07), Kap('ust_o' + y, (s * .152, .74, .45), (s * .15, .59, .455), .064, .05, 1, .03),
  Eli('alt_o' + y, (s * .15, .565, .462), (.05, .062, .054), 0, .02), Kap('alt_o' + y, (s * .15, .53, .455), (s * .15, .24, .455), .038, .032, .9, .03), Eli('toy_o' + y, (s * .15, .205, .45), (.041, .046, .049), 0, .025), Kap('toy_o' + y, (s * .15, .19, .46), (s * .15, .1, .5), .035, .04, 1, .02),
  Kap('alt_a' + y, (s * .165, .92, -.64), (s * .152, .66, -.88), .105, .052, .8, .07), Kap('alt_a' + y, (s * .152, .66, -.88), (s * .15, .56, -.96), .05, .044, .9, .03), Eli('bil_a' + y, (s * .15, .565, -.965), (.042, .06, .055), 0, .025), Kap('bil_a' + y, (s * .15, .63, -1.0), (s * .15, .55, -.985), .018, .025, 1, .03),
  Kap('bil_a' + y, (s * .15, .53, -.95), (s * .15, .24, -.915), .041, .034, .9, .03), Eli('toy_a' + y, (s * .15, .205, -.918), (.042, .047, .05), 0, .025), Kap('toy_a' + y, (s * .15, .19, -.905), (s * .15, .1, -.86), .036, .041, 1, .02),
])
boyun = [
  Kap('boyun1', (0, 1.33, .5), (0, 1.6, .8), .265, .195, .6, .12), Kap('boyun2', (0, 1.6, .8), (0, 1.85, 1.05), .195, .14, .56, .06), Kap('boyun2', (0, 1.85, 1.05), (0, 1.96, 1.2), .14, .115, .62, .05),
  Kap('boyun1', (0, 1.55, .42), (0, 1.86, .8), .07, .06, .6, .08),
]
bas = [Eli('bas', (0, 1.965, 1.27), (.092, .108, .125), 0, .06), Kap('bas', (0, 1.925, 1.33), (0, 1.7, 1.565), .096, .063, .84, .05), Kap('bas', (0, 1.7, 1.565), (0, 1.555, 1.705), .062, .058, .92, .03), Eli('bas', (0, 1.54, 1.73), (.06, .062, .062), .3, .035), Eli('bas', (0, 1.488, 1.69), (.038, .03, .042), .2, .025)]
bas += cift(lambda s, y: [Eli('bas', (s * .046, 1.835, 1.315), (.04, .115, .115), .2, .035), Eli('bas', (s * .078, 1.945, 1.37), (.024, .026, .05), -.7, .03), Eli('bas', (s * .042, 1.565, 1.745), (.022, .032, .028), 0, .02)])
atP = govde + boyun + bacak + bas; atA0 = birlesik(atP)
def atA(X, U, F):
  d = atA0(X, U, F)
  for s in (-1, 1):
    d = -smin(-d, Eli('', (s * .052, 1.572, 1.768), (.013, .021, .013), .5)(X, U, F), .012)  # burun delikleri
  return d
def atRenk(X, U, F, N):
  t = np.clip((U - .7) / .9, 0, 1)[:, None]; C = hx('#a85a2c') * (1 - t) + hx('#cf7d42') * t; ic = np.clip((-N[:, 2] - .35) * 2, 0, 1)[:, None] * .55; C = C * (1 - ic) + hx('#e3a56c') * ic
  def kat(m, r): nonlocal C; m = np.clip(m, 0, 1)[:, None]; C = C * (1 - m) + hx(r) * m
  ay = (F > .3) | (F < -.6); kat(np.where((U < .72) & (np.abs(X) > .05) & ay, (.72 - U) / .16, 0), '#5a2d1c'); kat(np.where((U < .36) & ay, (.345 - U) / .02, 0), '#fff6e8')
  h = 1.96 - (F - 1.25) * .95; on = N[:, 1] + N[:, 2] * .9  # yüzün ön tarafı
  kat(np.where((F > 1.3) & (F + U > 3.2), (F - 1.6) / .1, 0), '#5a3a34'); kat(np.where((F > 1.33) & (on > .75) & (U < 2.03), (.033 + .012 * (F > 1.6) - np.abs(X)) / .008, 0), '#fff6e8')
  kat(np.where(F > 1.7, (.017 - np.sqrt((np.abs(X) - .052) ** 2 + (U - 1.572) ** 2)) / .006, 0), '#2a1614'); kat(np.where((F > 1.66) & (np.abs(X) > .02), (.006 - np.abs(U - 1.522 + (1.75 - F) * .25)) / .003, 0), '#3a201c'); return C
orgu('At', atA, ((-.42, .42), (.07, 2.12), (-1.2, 1.85)), .0125, 10500, atRenk, atP, mal='tuy')
# toynaklar
for s, y in ((-1, 'L'), (1, 'R')):
  for ad, f, b in (('o', .515, 'toy_o'), ('a', -.845, 'toy_a')):
    V, Fc = [], []; n = 14
    for u, r, df in ((0, .066, .012), (.012, .067, .01), (.1, .046, -.012), (.108, .04, -.014)):
      for k in range(n): a = k / n * math.tau; V.append(B((s * .15 + math.sin(a) * r * .92, u, f + df + math.cos(a) * r * (1.08 if math.cos(a) > 0 else .85))))
    for i in range(3):
      for k in range(n): Fc.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    Fc += [tuple(range(n)), tuple(range(4 * n - 1, 3 * n - 1, -1))]; o = nesne('Toynak' + ad + y, V, Fc, None); boya(o, '#4a3a3e'); agirlikla(o, None, sabit=lambda X, U, F, b=b + y: {b: np.ones_like(X)})
# kulaklar: içi koyu yaprak
for s, y in ((-1, 'L'), (1, 'R')):
  V, Fc, R = [], [], []; n, m = 8, 9
  for i in range(n):
    t = i / (n - 1); g = .043 * math.sin(math.pi * (.2 + .8 * t)) ** .8 + .001
    for k in range(m):
      a = (k / (m - 1) - .5) * 3.6; V.append(B((s * (.062 + t * .02 + math.sin(a) * g * .75), 2.03 + t * .2, 1.215 + t * .035 + (.028 - math.cos(a) * g) * (1 - t * .3))))
      if i and k: q = i * m + k; Fc.append((q - m - 1, q - m, q, q - 1))
  o = nesne('Kulak' + y, V, Fc, None, 'tuy'); boya(o, '#c4713a'); mo = o.modifiers.new('k', 'SOLIDIFY'); mo.thickness = .012; mo.offset = 0; bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.modifier_apply(modifier='k'); o.data.color_attributes.remove(o.data.color_attributes['Renk'])
  boya(o, lambda X, U, F, N: np.where((N[:, 1] > .15)[:, None] & (U < 2.2)[:, None], hx('#6b3626'), hx('#c4713a')).astype(np.float32)); agirlikla(o, None, sabit=lambda X, U, F, y=y: {'kulak' + y: np.ones_like(X)})
# gözler
def kure(ad, c, r, renk, kem, mal='parlak', n=14, m=9, don=0):
  V, Fc = [], []
  for i in range(m + 1):
    for k in range(n):
      a, b = i / m * math.pi, k / n * math.tau; x, u, f = r[0] * math.sin(a) * math.cos(b), r[1] * math.cos(a), r[2] * math.sin(a) * math.sin(b); x, f = x * math.cos(don) + f * math.sin(don), f * math.cos(don) - x * math.sin(don); V.append(B((c[0] + x, c[1] + u, c[2] + f)))
      if i: q = i * n + k; p = i * n + (k + 1) % n; Fc.append((q - n, p - n, p, q))
  o = nesne(ad, V, Fc, None, mal); import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.shade_smooth(); boya(o, renk); agirlikla(o, None, sabit=lambda X, U, F: {kem: np.ones_like(X)}); return o
for s in (-1, 1): kure('Goz%d' % s, (s * .076, 1.915, 1.385), (.018, .026, .031), '#22131a', 'bas'); kure('Isilti%d' % s, (s * .092, 1.926, 1.396), (.004, .007, .007), '#ffffff', 'bas')
# yele, perçem, kuyruk
rs = np.random.RandomState(7); L = []
tepe = lambda t: (1.6 + .485 * math.sin(t * math.pi / 2) ** .9, .4 + .82 * t)
for i in range(26):
  t = i / 25; u, f = tepe(t); b = .3 - .09 * t + rs.rand() * .06; y = 1 if i % 7 else -1; g = .15 + .02 * rs.rand()
  L.append(tutam([(0, u - .02, f), (y * .06, u + .045, f - .01), (y * (g - .015), u - b * .45, f - .03), (y * (g - .02), u - b, f - .07 - rs.rand() * .05)], .052, .021, yan=(0, .5, 1)))
for i in range(5): L.append(tutam([((i - 2) * .012, 2.05, 1.2), ((i - 2) * .022, 2.15, 1.32), ((i - 2) * .026, 2.03, 1.42), ((i - 2) * .034, 1.9 - (i % 2) * .03, 1.44)], .026, .012))
tutamlar('Yele', L, '#35211f', prim=boyun + bas[:1]); L = []
for i in range(13):
  a = i / 13 * math.tau; c, d = math.cos(a), math.sin(a); r = .085 if i else 0; b = rs.rand() * .14
  L.append(tutam([(c * .02, 1.45 + d * .015, -1.03), (c * r * .8, 1.46, -1.2), (c * r * 1.5, 1.05, -1.3 + d * r), (c * r * 1.2, .72, -1.24 + d * r * 1.3), (c * .05, .42 + b, -1.24 + d * .06)], .058, .04, n=9))
def kuyrukW(X, U, F): m = [1.42, 1.2, .95, .7]; return {'kuyruk%d' % (i + 1): np.exp(-((U - m[i] + .1) / .13) ** 2) + (.001 if i else 0) + (i == 3) * (U < .6) * 1. + (i == 0) * (U > 1.32) * 1. for i in range(4)}
tutamlar('Kuyruk', L, '#35211f', sabit=kuyrukW)

# ---------- Koşum: gövdenin üstüne tam oturan kabuklar ----------
gv = birlesik(govde + boyun[:1]); bs = birlesik(bas + boyun[1:]); mx = np.maximum
KS = (-.4, .4), (.75, 1.72)
def kabuk(alan, kal, *sin):
  def f(X, U, F):
    d = alan(X, U, F) - kal; d = mx(d, -(d + kal + .03))
    for s in sin: d = mx(d, s(X, U, F))
    return d
  return f
orgu('Ortu', kabuk(gv, .02, lambda X, U, F: np.abs(F + .1) - .36 + .02 * np.cos(U * 9), lambda X, U, F: 1.17 - U), (*KS, (-.55, .35)), .012, 2600, lambda X, U, F, N: np.where(((np.abs(F + .1) > .315) | (U < 1.215))[:, None], hx('#ffd889'), hx('#e2364c')).astype(np.float32), govde)
eyerP = [Kap('kok', (0, 1.56, .12), (0, 1.55, -.34), .13, .14, 1.35, .08), Kap('kok', (0, 1.665, .2), (0, 1.6, .1), .05, .06, 1.3, .06), Kap('kok', (-.1, 1.69, -.38), (.1, 1.69, -.38), .05, .05, 1, .07)]; ey = birlesik(eyerP)
orgu('Eyer', lambda X, U, F: smin(mx(ey(X, U, F), .0 - gv(X, U, F)), kabuk(gv, .04, lambda X, U, F: np.sqrt((F - .02) ** 2 + ((U - 1.45) * .75) ** 2) - .24, lambda X, U, F: 1.2 - U)(X, U, F), .03), (*KS, (-.5, .4)), .012, 2400, lambda X, U, F, N: np.where((U > 1.6)[:, None], hx('#9a5a34'), hx('#7c4428')).astype(np.float32), govde[1:2], sabit=lambda X, U, F: {'kok': np.ones_like(X)})
orgu('Kolan', lambda X, U, F: np.minimum(kabuk(gv, .012, lambda X, U, F: np.abs(F - .16) - .035, lambda X, U, F: U - 1.3)(X, U, F), kabuk(gv, .012, lambda X, U, F: np.abs(U - 1.16 - (.75 - F) * .1) - .022, lambda X, U, F: .16 - F)(X, U, F)), (*KS, (.05, .9)), .009, 2600, '#5b2f20', govde)
nb = (lambda X, U, F: (F - 1.27) * .69 - (U - 1.96) * .72)  # başın ekseni boyunca uzaklık
orgu('Baslik', lambda X, U, F: np.minimum.reduce([kabuk(bs, .009, lambda X, U, F: np.abs(nb(X, U, F) - .33) - .013, lambda X, U, F: 1.35 - F)(X, U, F), kabuk(bs, .009, lambda X, U, F: np.abs((F - 1.225) - (U - 1.96) * .12) - .012, lambda X, U, F: 1.74 - U)(X, U, F), kabuk(bs, .009, lambda X, U, F: np.abs(U - 2.0 + (F - 1.3) * .3) - .011, lambda X, U, F: 1.23 - F)(X, U, F), kabuk(bs, .01, lambda X, U, F: np.abs((np.abs(X) * 0 + (U - 1.93) + (F - 1.25) * .98)) - .012, lambda X, U, F: 1.25 - F, lambda X, U, F: F - 1.62, lambda X, U, F: .03 - np.abs(X))(X, U, F)]), ((-.16, .16), (1.45, 2.15), (1.1, 1.85)), .0065, 3000, '#5b2f20', bas, sabit=lambda X, U, F: {'bas': np.ones_like(X)})
for s in (-1, 1): kure('Gem%d' % s, (s * .068, 1.575, 1.655), (.008, .026, .026), '#ffd060', 'bas')
def boru(ad, P, r, renk, sabit, n=22, m=7, mal='duz'):
  V, Fc = [], []; P = [np.array(p, float) for p in P]
  def e(t):
    x = t * (len(P) - 1); i = min(int(x), len(P) - 2); x -= i; a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]; return .5 * (2 * b + (c - a) * x + (2 * a - 5 * b + 4 * c - d) * x * x + (3 * b - a - 3 * c + d) * x ** 3)
  for i in range(n):
    t = i / (n - 1); c = e(t); d = e(min(1, t + .01)) - e(max(0, t - .01)); d /= np.linalg.norm(d); y = np.cross(d, (0, 1, .01)); y /= np.linalg.norm(y); z = np.cross(d, y)
    for k in range(m): a = k / m * math.tau; V.append(B(c + (y * math.cos(a) + z * math.sin(a)) * r))
    if i:
      for k in range(m): a, b = (i - 1) * m + k, (i - 1) * m + (k + 1) % m; Fc.append((a, b, b + m, a + m))
  o = nesne(ad, V, Fc, None, mal); import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.shade_smooth(); boya(o, renk); agirlikla(o, None, sabit=sabit); return o
for s in (-1, 1):
  boru('Dizgin%d' % s, [(s * .075, 1.57, 1.65), (s * .15, 1.6, 1.35), (s * .19, 1.72, 1.0), (s * .13, 1.92, .64), (s * .11, 1.9, .56)], .0085, '#5b2f20', lambda X, U, F: {'bas': np.clip((F - .66) / .9, 0, 1), 'kok': 1 - np.clip((F - .66) / .9, 0, 1)})
  boru('Uzengi%d' % s, [(s * .3, 1.42, .06), (s * .385, 1.2, .08), (s * .4, .98, .1)], .012, '#5b2f20', lambda X, U, F: {'kok': np.ones_like(X)}, n=8)
  boru('Demir%d' % s, [(s * .405, 1.0, .1), (s * .345, .94, .1), (s * .345, .872, .1), (s * .405, .866, .1), (s * .465, .872, .1), (s * .465, .94, .1), (s * .405, 1.0, .1)], .009, '#ffd060', lambda X, U, F: {'kok': np.ones_like(X)}, n=26)

# ================= BİNİCİ =================
G = lambda X, U, F: {'bgovde': np.ones_like(X)}; Kk = lambda X, U, F: {'kok': np.ones_like(X)}; BB = lambda X, U, F: {'bbas': np.ones_like(X)}
pan = [Eli('', (0, 1.7, -.1), (.165, .115, .14), 0, .06)] + cift(lambda s, y: [Kap('', (s * .1, 1.68, -.07), (s * .355, 1.42, .23), .1, .073, 1, .06), Kap('', (s * .355, 1.42, .23), (s * .387, 1.2, .115), .07, .056, 1, .03)])
orgu('Pantolon', birlesik(pan), ((-.5, .5), (1.0, 1.85), (-.3, .35)), .012, 2600, '#46588f', sabit=Kk)
cz = birlesik(cift(lambda s, y: [Kap('', (s * .385, 1.2, .115), (s * .4, .95, .02), .066, .052, 1, .03), Kap('', (s * .4, .935, .0), (s * .41, .92, .17), .045, .04, 1, .03), Kap('', (s * .385, 1.215, .12), (s * .387, 1.19, .11), .074, .074, 1, .012)]))
orgu('Cizme', lambda X, U, F: mx(cz(X, U, F), .885 - U), ((-.5, .5), (.86, 1.32), (-.1, .26)), .009, 2600, lambda X, U, F, N: np.where((U < .9)[:, None], hx('#3a2622'), hx('#8a4d2e')).astype(np.float32), sabit=Kk)
gom = [Eli('', (0, 1.84, -.1), (.15, .15, .112), 0, .06), Eli('', (0, 2.02, -.075), (.172, .165, .118), .1, .09), Kap('', (-.145, 2.125, -.07), (.145, 2.125, -.07), .062, .062, 1, .06), Kap('', (-.1, 1.76, -.1), (.1, 1.76, -.1), .088, .088, 1, .04)]
orgu('Govde', birlesik(gom), ((-.26, .26), (1.64, 2.24), (-.28, .12)), .011, 2400, lambda X, U, F, N: np.where((U < 1.765)[:, None], hx('#6b3a26'), hx('#3f8ae8')).astype(np.float32), sabit=G, mal='govde')
kl = cift(lambda s, y: [Kap('', (s * .18, 2.115, -.065), (s * .275, 1.86, .17), .068, .056, 1, .04), Kap('', (s * .275, 1.86, .17), (s * .205, 1.89, .37), .056, .05, 1, .03), Kap('', (s * .208, 1.888, .36), (s * .2, 1.892, .385), .056, .056, 1, .012)])
kolW = lambda X, U, F: {'bgovde': np.clip((.2 - F) / .2, 0, 1), 'kok': 1 - np.clip((.2 - F) / .2, 0, 1)}
orgu('Kol', birlesik(kl), ((-.38, .38), (1.76, 2.22), (-.17, .47)), .0105, 2600, '#3f8ae8', sabit=kolW)
def elP(s, y):
  L = [Kap('', (s * .205, 1.89, .36), (s * .148, 1.925, .545), .04, .029, 1, .02), Eli('', (s * .135, 1.932, .6), (.027, .042, .046), .1, .025)]
  for i in range(4): u, f = 1.968 - i * .022, .637 - i * .004; L += [Kap('', (s * .142, u, f - .02), (s * .118, u, f + .012), .0135, .0125, 1, .008), Kap('', (s * .118, u, f + .012), (s * .098, u - .002, f - .02), .0125, .011, 1, .006)]
  return L + [Kap('', (s * .135, 1.962, .575), (s * .115, 1.988, .625), .0145, .0115, 1, .012)]
orgu('El', birlesik(cift(elP)), ((-.27, .27), (1.8, 2.03), (.3, .7)), .0055, 3600, '#ffcfa6', sabit=Kk)
# baş
kf = [Eli('', (0, 2.435, -.035), (.122, .135, .132), 0, .05), Eli('', (0, 2.36, .01), (.092, .088, .098), 0, .05), Eli('', (0, 2.315, .05), (.045, .035, .045), 0, .04), Eli('', (0, 2.378, .108), (.011, .016, .016), 0, .015)] + cift(lambda s, y: [Eli('', (s * .122, 2.392, -.03), (.014, .034, .022), 0, .012)]); kfa = birlesik(kf)
orgu('Yuz', birlesik(kf + [Kap('', (0, 2.13, -.07), (0, 2.31, -.045), .05, .047, 1, .03)]), ((-.15, .15), (2.12, 2.6), (-.19, .14)), .0085, 3400, lambda X, U, F, N: np.where(((np.abs(np.abs(X) - .062) < .02) & (np.abs(U - 2.358) < .009) & (F > .04))[:, None], hx('#ffb09a'), hx('#ffd3ac')).astype(np.float32), sabit=BB, mal='bas')
def yuzF(x, u):  # yüzün ön yüzeyi
  f = .16
  for _ in range(60): f -= float(kfa(np.float64(x), np.float64(u), np.float64(f))) * .8
  return f
for s in (-1, 1):
  x, u = s * .047, 2.402; f = yuzF(x, u); d = s * .32
  kure('Ak%d' % s, (x, u, f - .002), (.024, .03, .006), '#ffffff', 'bbas', 'bas_parlak', don=d); kure('Iris%d' % s, (x - s * .002, u - .002, f + .0025), (.0155, .024, .005), '#3a5fb0', 'bbas', 'bas_parlak', don=d); kure('Bebek%d' % s, (x - s * .002, u - .001, f + .006), (.0085, .015, .003), '#1c1a30', 'bbas', 'bas_parlak', don=d); kure('Pirilti%d' % s, (x + .005, u + .011, f + .0085), (.005, .0065, .002), '#ffffff', 'bbas', 'bas_parlak', don=d)
  boru('Kirpik%d' % s, [(s * .018, 2.424, yuzF(s * .018, 2.424) + .004), (s * .047, 2.436, yuzF(s * .047, 2.436) + .005), (s * .076, 2.418, yuzF(s * .076, 2.418) + .003)], .0045, '#2a1c28', BB, n=8, mal='bas'); boru('Kas%d' % s, [(s * .02, 2.452, yuzF(s * .02, 2.452) + .002), (s * .05, 2.463, yuzF(s * .05, 2.463) + .003), (s * .08, 2.45, yuzF(s * .08, 2.45) + .002)], .005, '#4a2f33', BB, n=8, mal='bas')
boru('Agiz', [(x, 2.325 + x * x * 7, yuzF(x, 2.325 + x * x * 7) + .001) for x in (-.027, -.013, 0, .013, .027)], .0028, '#a04a48', BB, n=10, mal='bas')
# saç: kafaya oturan kabuk ve sivri tutamlar
orgu('Sac', lambda X, U, F: mx(birlesik(kf[:1])(X, U, F) - .02, np.minimum(2.475 - U + 0 * F, F + .045 - (U - 2.33) * .35)), ((-.17, .17), (2.28, 2.62), (-.21, .13)), .009, 1600, '#4a2f33', sabit=BB, mal='bas'); L = []
for i in range(9):
  x = (i - 4) * .027; L.append(tutam([(x * .5, 2.575, -.01), (x * 1.1, 2.585, .09), (x * 1.3 + .008, 2.5, .13 - abs(x) * .35), (x * 1.25 + .012 * (1 if i % 2 else -1), 2.445 + (i % 3) * .008, .122 - abs(x) * .5)], .024, .012))
for i in range(40):
  h, a = [(2.565, .45), (2.52, .8), (2.46, 1), (2.4, .98)][i % 4]; b = (i / 40 * 1.36 - .18) * math.pi + i % 4 * .05; c, d = math.cos(b), -math.sin(b) if i % 4 else -math.sin(b); R = .125 * a
  L.append(tutam([(c * R * .8, h + .02, -.04 + d * R * .8), (c * R * 1.2, h + .03, -.04 + d * R * 1.25), (c * R * 1.34, h - .02, -.045 + d * R * 1.4), (c * R * 1.38, h - .062 - rs.rand() * .022, -.05 + d * R * 1.5)], .05, .02, siv=1.35))
tutamlar('Saclar', L, '#4a2f33', sabit=BB, mal='sac_bas')
# atkı
orgu('Atki', lambda X, U, F: np.sqrt((np.sqrt((X / 1.08) ** 2 + (F + .06) ** 2) - .072) ** 2 + ((U - 2.205 + (F + .06) * .25) * .72) ** 2) - .036, ((-.15, .15), (2.1, 2.3), (-.2, .09)), .009, 1100, '#f0463c', sabit=G, mal='govde')
tutamlar('AtkiUc', [tutam([(.02, 2.2, -.15), (.05, 2.22, -.28), (.09, 2.1, -.42), (.1, 2.06, -.62)], .055, .012, n=9), tutam([(-.01, 2.19, -.15), (-.01, 2.17, -.27), (-.02, 2.0, -.36), (-.03, 1.94, -.5)], .05, .012, n=9)], '#f0463c', sabit=G, mal='sac_govde')

# ---------- Aynı malzemeli parçaları birleştir ve yaz ----------
son = []
for m in MAL.values():
  L = [o for o in sc.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] == m]
  bpy.ops.object.select_all(action='DESELECT')
  for o in L: o.select_set(True)
  if any(o.data.uv_layers for o in L):
    for o in L:
      if not o.data.uv_layers: o.data.uv_layers.new(name='UV')
  bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = m.name; son.append(o)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT + '/at.glb', export_format='GLB', export_apply=False, export_animations=False, export_yup=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
print('TOPLAM', sum(len(p.vertices) - 2 for o in son for p in o.data.polygons), [o.name for o in son])
if RESIM:
  sc.render.engine = 'CYCLES'; sc.cycles.samples = 10; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = 640, 520; sc.view_settings.view_transform = 'Standard'
  w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .7, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
  s = bpy.data.objects.new('g', bpy.data.lights.new('g', 'SUN')); s.data.energy = 2.6; s.rotation_euler = (.7, .4, .3); sc.collection.objects.link(s)
  k = bpy.data.objects.new('k', bpy.data.cameras.new('k')); sc.collection.objects.link(k); sc.camera = k
  for ad, p, h, od in (('arka', (-1.6, -4.6, 2.6), (0, 0, 1.4), 60), ('bas', (1.1, 2.9, 2.2), (0, .9, 2.0), 60)):
    k.location = p; k.data.lens = od; k.rotation_euler = (Vector(h) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = OUT + '/' + ad + '.png'; bpy.ops.render.render(write_still=True)
