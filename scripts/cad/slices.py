"""Coupes à plat du robot Mural (https://github.com/nikivanov/mural, licence CC BY-NC 4.0, variante MKS-DLC32).

Lit les deux .3mf d'origine, coupe chaque pièce au milieu de chaque couche de 3 mm et écrit `slices.json`, lu par `wood.mjs`.
Repère des coupes : x droite, z vers l'avant (côté connecteurs), h = hauteur depuis le mur ; origine = celle de la pièce « bottom ».
À relancer seulement pour changer les coupes elles-mêmes : python scripts/cad/slices.py <dossier mural>/STLs/mks-dlc32
Demande : pip install numpy trimesh shapely lxml scipy networkx rtree
"""
import json, math, sys, zipfile
from pathlib import Path

import numpy as np
import trimesh
from lxml import etree
from shapely import affinity
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

SRC = Path(sys.argv[1])
T = 3
PATH = '{http://schemas.microsoft.com/3dmanufacturing/production/2015/06}path'


def meshes():
    out = {}
    for f in ('black parts.3mf', 'white parts.3mf'):
        z = zipfile.ZipFile(SRC / f)
        cfg = etree.fromstring(z.read('Metadata/model_settings.config'))
        names = {o.get('id'): next(m.get('value') for m in o.iter('metadata') if m.get('key') == 'name') for o in cfg.iter('object')}
        for o in etree.fromstring(z.read('3D/3dmodel.model')).iter('{*}object'):
            for c in o.iter('{*}component'):
                for m in etree.fromstring(z.read(c.get(PATH).lstrip('/'))).iter('{*}object'):
                    if m.get('id') == c.get('objectid'):
                        v = [[float(a.get(q)) for q in 'xyz'] for a in m.iter('{*}vertex')]
                        t = [[int(a.get(q)) for q in ('v1', 'v2', 'v3')] for a in m.iter('{*}triangle')]
                        out[names[o.get('id')].removesuffix('.stl')] = trimesh.Trimesh(np.array(v), np.array(t))
    return out


M = meshes()


def cut(name, at, axis=1):
    """Coupe d'une pièce (axis=1 : à plat, `at` = hauteur depuis son dessous ; sinon coordonnée de l'axe)."""
    me = M[name]
    o, n = [0, 0, 0], [0, 0, 0]
    o[axis] = at + (me.bounds[0, 1] if axis == 1 else 0)
    n[axis] = 1
    keep = [i for i in range(3) if i != axis]
    s = me.section(plane_origin=o, plane_normal=n)
    r = Polygon()
    for d in s.discrete if s is not None else []:
        r = r.symmetric_difference(Polygon(np.array(d)[:, keep]).buffer(0))
    return r


def clean(g, thin=0.5):
    """Enlève les éclats de moins de 2 × thin mm, puis les points inutiles."""
    g = g.buffer(-thin, join_style=2).buffer(thin, join_style=2).intersection(g)
    return [p for p in getattr(g.simplify(0.02), 'geoms', [g.simplify(0.02)]) if p.area > 5]


def ring(coords):
    """Points arrondis au centième, sans doublon, segment minuscule ni point aligné."""
    pts = []
    for x, y in list(coords)[:-1]:
        q = (round(x, 2), round(y, 2))
        if not pts or math.dist(q, pts[-1]) > 0.08:
            pts.append(q)
    while math.dist(pts[0], pts[-1]) <= 0.08:
        pts.pop()
    # petits décalages d'arrondi : un trait presque droit devient droit
    pts = [list(p) for p in pts]
    for i in range(len(pts)):
        a, b = pts[i - 1], pts[i]
        for k in (0, 1):
            if 0 < abs(a[k] - b[k]) < 0.045 and abs(a[1 - k] - b[1 - k]) > 1:
                b[k] = a[k]
    # micro-chanfrein entre un bord horizontal et un bord vertical : coin vif
    i = 0
    while i < len(pts):
        n = len(pts)
        p, a, b, q = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        if 0 < abs(a[0] - b[0]) < 0.4 and 0 < abs(a[1] - b[1]) < 0.4:
            corner = [b[0], a[1]] if p[1] == a[1] and b[0] == q[0] else [a[0], b[1]] if p[0] == a[0] and b[1] == q[1] else None
            if corner:
                pts[i] = corner
                pts.pop((i + 1) % n)
                continue
        i += 1
    while True:
        n = len(pts)
        drop = next((i for i in range(n) if abs((pts[i][0] - pts[i - 1][0]) * (pts[(i + 1) % n][1] - pts[i][1]) - (pts[i][1] - pts[i - 1][1]) * (pts[(i + 1) % n][0] - pts[i][0])) < 1e-6), None)
        if drop is None:
            return pts
        pts.pop(drop)


def contour(h):
    """Un rond est noté [cx, cy, r], tout autre contour par ses points."""
    q = Polygon(h)
    r = math.sqrt(q.area / math.pi)
    if q.hausdorff_distance(q.centroid.buffer(r)) < 0.1:
        return [round(q.centroid.x, 2), round(q.centroid.y, 2), round(r, 2)]
    return ring(h.coords)


def piece(p):
    return {'outer': contour(p.exterior), 'holes': sorted((contour(h) for h in p.interiors), key=str)}


known = []


def pieces(g, dx=0, dz=0, thin=0.5):
    """Morceaux d'une coupe ; un morceau presque identique (0,1 mm) à un autre déjà vu est repris tel quel : même pièce à découper."""
    out = []
    for p in clean(affinity.translate(g, dx, dz), thin):
        for q, d in known:
            if len(q.interiors) == len(p.interiors) and q.boundary.hausdorff_distance(p.boundary) < 0.1:
                out.append(d)
                break
        else:
            d = piece(p)
            known.append((p, d))
            out.append(d)
    return out


out = {}

# ---- fond : 12 couches de 3 mm ----
# façade des connecteurs (x -35,8 à 30,3, z > 66) : deux couches debout, retirée des couches à plat
FACADE = box(-36.5, 65.5, 31, 73)
# support du servo : plaques debout (voir wood.mjs), retirées des couches à plat
SERVO_BASE = unary_union([box(6, -31.8, 41, -28.8), box(13.4, -34.8, 41, -31.8)])
SERVO_LEGS = unary_union([box(6, -31.8, 10.8, -28.8), box(33, -35, 41, -28)])
fond = []
for k in range(12):
    g = cut('bottom', T * k + 1.5)
    if k:
        g = g.difference(FACADE)
    if k in (1, 2):
        g = g.difference(SERVO_BASE)
    if 3 <= k <= 6:
        g = g.difference(SERVO_LEGS)
    fond.append(pieces(g))
out['fond'] = fond

# façade debout : plan (x, h), partie au-dessus de la plaque du fond
up = affinity.translate(cut('bottom', 67.6, 2), 0, 18.15)
out['facade'] = pieces(up.intersection(box(-35.8, 3, 30.3, 21)))

# ---- capot : la face, puis 10 couches de parois (0 = la plus basse, posée sur le fond) ----
CZ = 16.75
EDGE = M['cover'].bounds[1, 2]  # bord du capot côté connecteurs
capot = []
for k in range(11):
    g = cut('cover', 0.3 + T * k + 1.5)
    if k == 8:  # vis du serre-câble : passage de 3 mm sur l'épaisseur de la couche
        g = unary_union([g, box(-8.7, 48.2, -1.6, EDGE), box(1.6, 48.2, 8.7, EDGE)]).difference(unary_union([box(-6.5, 47, -3.5, 57), box(3.5, 47, 6.5, 57)]))
    if k == 9:  # appuis de l'écran : un seul cadre, dessiné dans wood.mjs
        g = max(g.geoms, key=lambda p: p.area)
    capot.append(pieces(g, 0, CZ))
out['capot'] = capot

# ---- porte-moteurs ----
# (celui de gauche ; le droit est son miroir, voir wood.mjs)
name, dx, dz = 'left motor carrier - bb', -41.82, -42.72
guides = box(-33, 0, -8, 10)  # guides de courroie : deux plaques debout à tenon et un chapeau, dessinés dans wood.mjs
windows = unary_union([box(-27, z, -17, z + T) for z in (0.8, 6.8)])
idler = [p for p in cut(name, 4.4).geoms if p.bounds[2] - p.bounds[0] < 7]
out['moteur'] = {
    'plaque': pieces(cut(name, 0.5).difference(windows), dx, dz),
    'rondelle': pieces(idler[0], dx, dz),
    'couches': [pieces(g, dx, dz) for g in [cut(name, 7.5).difference(guides)] * 3 + [cut(name, 16.5)] * 3],
}

# ---- petites pièces ----
out['cale'] = pieces(cut('pulley spacer', 2.5))
for side, name in (('gauche', 'left belt loop'), ('droite', 'right belt loop')):
    out['boucle-' + side] = {'base': pieces(cut(name, 0.5)), 'bloc': pieces(cut(name, 4), thin=0.2)}
out['ecran'] = pieces(cut('screen holder', 1.5), 2.65, 9.43)
out['serre-cable'] = [pieces(cut('power cable holder', z, 2)) for z in (-2, 2)]

# crémaillère : dents dans le plan (h, x), au milieu de la pièce ; seule la partie au-dessus du talon est gardée
rack = affinity.translate(cut('pen', -2, 0), 29, 4.12).intersection(box(3, 13.42, 19, 30))
rack = Polygon([(x, h) for h, x in rack.exterior.coords])
# talon de 3 mm (x 13,42 à 16,42) et trois doigts jusqu'au tube, qui s'intercalent entre les pattes des anneaux 1, 3 et 5
comb = unary_union([rack, box(13.42, 3, 16.42, 21)] + [box(10.42, h, 13.42, h + T) for h in (6, 12, 18)])
out['cremaillere'] = pieces(comb, thin=0.2)
# pignon : dents seules, calé en angle sur la crémaillère (axe du servo en x 27,65, h 15,5)
gear = Polygon(cut('Spur Gear (20 teeth)', 4.9).exterior)
turned = min((affinity.translate(affinity.rotate(gear, a / 4, origin=(0, 0)), 27.65, 15.5) for a in range(72)), key=lambda g: g.intersection(rack).area)
print('pignon / cremaillere : recouvrement', round(turned.intersection(rack).area, 2), 'mm2')
out['pignon'] = pieces(turned, thin=0.2)

Path(__file__).with_suffix('.json').write_text(json.dumps(out), encoding='utf8')
for k, v in out.items():
    print(k, len(json.dumps(v)))
