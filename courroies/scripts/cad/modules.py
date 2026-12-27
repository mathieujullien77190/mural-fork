"""Modules électroniques du robot Mural, pour la vue 3D (vue réaliste, rien n'est découpé).

Lit l'assemblage STEP d'origine (nikivanov/mural, CC BY-NC 4.0, variante MKS-DLC32), garde moteurs, poulies, roulements, servo, carte et écran,
et écrit `lib/cad/modules.glb` : un objet par couple « module|matière », en mm, dans le repère de `wood/parts.json`. Les matières sont réglées dans `lib/three/materials.ts`.
python scripts/cad/modules.py "<dossier mural>/STLs/mks-dlc32/Mural v2 DLC32.step"
Demande : pip install numpy trimesh cadquery-ocp
"""
import sys
import tempfile
from pathlib import Path

import numpy as np
import trimesh
from OCP.BRep import BRep_Tool
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.Message import Message_ProgressRange
from OCP.RWGltf import RWGltf_CafWriter
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TCollection import TCollection_AsciiString, TCollection_ExtendedString
from OCP.TDataStd import TDataStd_Name
from OCP.TDocStd import TDocStd_Document
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED, TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS
from OCP.XCAFDoc import XCAFDoc_DocumentTool, XCAFDoc_ShapeTool
from OCP.collections import IndexedDataMap_TCollection_AsciiString_TCollection_AsciiString as Info
from OCP.collections import Sequence_TDF_Label

OUT = Path(__file__).parents[3] / "lib" / "cad" / "modules.glb"
doc = TDocStd_Document(TCollection_ExtendedString('mural'))
reader = STEPCAFControl_Reader()
reader.SetNameMode(True)
reader.SetColorMode(True)
reader.ReadFile(sys.argv[1])
reader.Transfer(doc)
shapes = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())


def name(label):
    n = TDataStd_Name()
    return n.Get().ToExtString() if label.FindAttribute(TDataStd_Name.GetID_s(), n) else ''


def explore(shape, kind):
    e = TopExp_Explorer(shape, kind)
    while e.More():
        yield e.Current()
        e.Next()


def mesh(face):
    loc = TopLoc_Location()
    t = BRep_Tool.Triangulation_s(TopoDS.Face(face), loc)
    if t is None or not t.NbTriangles():
        return None
    tr = loc.Transformation()
    v = np.array([[p.X(), p.Y(), p.Z()] for p in (t.Node(i).Transformed(tr) for i in range(1, t.NbNodes() + 1))])
    f = np.array([[t.Triangle(i).Value(k) - 1 for k in (1, 2, 3)] for i in range(1, t.NbTriangles() + 1)])
    if face.Orientation() == TopAbs_REVERSED:
        f = f[:, ::-1]
    return trimesh.Trimesh(v, f, process=False)


parts = {}  # « module|matière » → maillages


def put(module, matter, m, shift=0.0):
    m = m.copy()
    m.apply_translation([-45, 6 + shift, 61.28])  # repère de la CAO → repère du modèle
    parts.setdefault(f'{module}|{matter}', []).append(m)
    return m


# ---- carte MKS-DLC32 : la CAO n'a pas de couleurs, chaque composant est reconnu à sa boîte (coin bas, à 0,3 mm près) ; couleurs d'après la photo du dépôt ----
def board_matter(b):
    (x0, y0, z0), (x1, y1, z1) = b
    w, h, d = x1 - x0, y1 - y0, z1 - z0
    near = lambda *c: all(abs(a - v) < 0.3 for a, v in zip((x0, y0, z0), c))
    if w > 80:
        return 'pcb-noir'
    if near(71.8, 1.6, -42.1) or near(54.3, 1.6, -8.5) or near(28.5, -2.2, -9.0):  # ESP32, lecteur SD, USB
        return 'acier'
    if abs(z0 + 56.9) < 0.3 and abs(d - 20.4) < 0.3:  # supports des pilotes : vert à gauche, noir à droite
        return 'plastique-vert' if any(abs(x0 - v) < 0.3 for v in (8.8, 25.1, 41.4)) else 'plastique-noir'
    if abs(w - 9) < 0.1 and abs(d - 9.5) < 0.1:
        return 'plastique-rouge'  # réglettes d'interrupteurs
    if abs(w - 1.5) < 0.1 and abs(d - 4) < 0.1:
        return 'plastique-blanc'
    if y0 > 2.5 and abs(w - 6.3) < 0.2 and abs(h - 6.6) < 0.3:
        return 'alu'  # condensateurs
    if near(9.7, 10.6, -8.5):
        return 'rouge-translucide'  # fusible
    if max(w, d) < 1.2 or (w < 2 and h > 4 and d < 5):
        return 'or' if max(w, d) < 1.2 else 'acier'
    if near(17.2, -2.1, -6.0) or near(17.6, -2.1, -7.5):
        return 'acier'
    return 'plastique-noir'


def board(shape):
    BRepMesh_IncrementalMesh(shape, 0.12, False, 0.45, True)
    caps = []
    for s in explore(shape, TopAbs_SOLID):
        ms = [m for m in map(mesh, explore(s, TopAbs_FACE)) if m is not None]
        if not ms:
            continue
        m = trimesh.util.concatenate(ms)
        (x0, y0, z0), (x1, y1, z1) = b = m.bounds
        if abs(x0 - 11.8) < 0.3 and abs(z0 + 56.2) < 0.3 or (11.5 < x0 and x1 < 20 and z0 > -56.6 and z1 < -47.8 and y1 < 9.6):
            continue  # condensateur du premier pilote : mal dessiné dans la CAO, remplacé par une copie du deuxième
        if len(m.faces) > 20000:  # microcontrôleur : boîtier simplifié
            m = trimesh.creation.box(bounds=[[x0 + 0.8, 1.65, z0 + 0.8], [x1 - 0.8, y1, z1 - 0.8]])
        kind = board_matter(b)
        put('carte', kind, m)
        if 28.5 < x0 and x1 < 35.6 and z0 > -56 and z1 < -48.5:
            caps.append((kind, m))
    for kind, m in caps:
        m = m.copy()
        m.apply_translation([-16.3, 0, 0])
        put('carte', kind, m)


# ---- modules en couleurs : couleur de la CAO → matière ----
MOTOR = {(6, 6, 6): 'noir-moteur', (2, 2, 2): 'noir-moteur', (246, 244, 233): 'acier-brosse', (216, 216, 216): 'plastique-blanc', (235, 235, 229): 'etiquette'}
SCREEN = {(1, 17, 104): 'pcb-bleu', (15, 20, 29): 'plastique-noir', (1, 1, 1): 'verre', (0, 0, 0): 'verre', (231, 231, 231): 'acier', (226, 226, 255): 'plastique-blanc', (13, 13, 13): 'plastique-noir', (226, 226, 226): 'or', (80, 103, 109): 'acier', (111, 107, 107): 'plastique-noir', (154, 154, 154): 'acier'}
SERVO = {(231, 231, 231): 'servo-coque', (0, 0, 0): 'plastique-noir', (13, 13, 13): 'plastique-noir', (190, 0, 149): 'violet', (253, 131, 0): 'fil-orange', (255, 115, 7): 'cuivre', (253, 0, 0): 'fil-rouge', (128, 20, 7): 'cuivre', (47, 12, 2): 'fil-brun', (131, 128, 125): 'acier', (161, 161, 161): 'acier', (152, 82, 11): 'laiton', (220, 222, 202): 'plastique-blanc', (253, 253, 255): 'plastique-blanc', (2, 27, 13): 'pcb-vert', (152, 208, 179): 'pcb-vert', (27, 170, 3): 'plastique-vert'}
unknown = {}


def coloured(module, table, c, m, shift=0.0):
    near = min((k for k in table if k), key=lambda k: sum(abs(a - b) for a, b in zip(k, c)), default=None)
    if near and sum(abs(a - b) for a, b in zip(near, c)) > 12:
        near = None
        unknown[(module, c)] = unknown.get((module, c), 0) + 1
    matter = table.get(near, 'acier')
    if matter == 'servo-coque' and m.bounds[1, 2] < -96.5:
        matter = 'laiton'  # axe cannelé
    put(module, matter, m, shift)


free = Sequence_TDF_Label()
shapes.GetFreeShapes(free)
root = free.Value(1)

# la carte, solide par solide
q = Sequence_TDF_Label()
XCAFDoc_ShapeTool.GetComponents_s(root, q)
for i in range(1, q.Length() + 1):
    if name(q.Value(i)).startswith('MKS'):
        board(XCAFDoc_ShapeTool.GetShape_s(q.Value(i)))

# les autres : l'export glTF de la CAO résout les couleurs, face par face (valeurs linéaires × 255)
BRepMesh_IncrementalMesh(shapes.GetShape_s(root), 0.08, False, 0.4, True)
with tempfile.TemporaryDirectory() as tmp:
    f = str(Path(tmp) / 'cao.glb')
    RWGltf_CafWriter(TCollection_AsciiString(f), True).Perform(doc, Info(), Message_ProgressRange())
    cad = trimesh.load(f)
parents = cad.graph.transforms.parents
for node in cad.graph.nodes_geometry:
    path = [node]
    while path[-1] in parents:
        path.append(parents[path[-1]])
    has = lambda start: any(str(x).startswith(start) for x in path)
    side = 'droit' if any(str(x).startswith('single motor') and 'Mirror' in str(x) for x in path) else 'gauche'
    kind = next((k for k in (
        ('Nema', 'moteur-' + side, MOTOR, -1.3),  # colonnes de 18 mm au lieu de 19
        ('623ZZ', 'roulement-' + side, {}, 0.2),
        ('16T', 'poulie-droit', {}, -1.3),
        ('Assembly SERVO v2', 'servo', SERVO, 0),
        ('OLED_0.91_128x32 v1', 'ecran', SCREEN, -0.73),
    ) if has(k[0])), None)
    if not kind:
        continue
    T, g = cad.graph[node]
    m = cad.geometry[g]
    c = m.visual.material.baseColorFactor
    m = trimesh.Trimesh(m.vertices, m.faces, vertex_normals=m.vertex_normals, process=False)
    m.apply_transform(T)
    m.apply_scale(1000)
    coloured(kind[1], kind[2], tuple(int(x) for x in c[:3]), m, kind[3])

# le moteur droit de la CAO est un miroir (textes à l'envers) : copie décalée du gauche
for key in [k for k in parts if k.startswith('moteur-droit')]:
    del parts[key]
for key in [k for k in parts if k.startswith('moteur-gauche')]:
    parts[key.replace('gauche', 'droit')] = [m.copy().apply_translation([89.5, 0, 0]) for m in parts[key]]
# la CAO n'a qu'une poulie : l'autre est son miroir
for key in [k for k in parts if k.startswith('poulie-droit')]:
    left = []
    for m in parts[key]:
        m = m.copy()
        m.vertices = m.vertices * [-1, 1, 1]
        m.faces = m.faces[:, ::-1]
        left.append(m)
    parts[key.replace('droit', 'gauche')] = left

scene = trimesh.Scene()
for key, ms in sorted(parts.items()):
    # normales lisses à l'intérieur d'une face de la CAO, arêtes vives entre deux faces
    for m in ms:
        m.vertex_normals
    v = np.concatenate([m.vertices for m in ms])
    n = np.concatenate([m.vertex_normals for m in ms])
    off = np.cumsum([0] + [len(m.vertices) for m in ms[:-1]])
    f = np.concatenate([m.faces + o for m, o in zip(ms, off)])
    whole = trimesh.Trimesh(v, f, vertex_normals=n, process=False)
    scene.add_geometry(whole, node_name=key, geom_name=key)
    print(key, len(f), whole.bounds.round(1).tolist())
print('couleurs inconnues', unknown)
OUT.parent.mkdir(exist_ok=True)
OUT.write_bytes(scene.export(file_type='glb', include_normals=True))
print(OUT.name, OUT.stat().st_size)
