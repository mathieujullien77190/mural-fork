import * as THREE from 'three'
import type { TakeModule } from '#lib/cad/read'
import { BOARD, PULLEY } from '#lib/hardware'
import { beltStrip, beltVertices, boardPrint, driver, marker, material, outward, pulley, RUBBER, woodMaterials } from '#lib/three'
import { nb } from '#lib/ui'
import { COLORS } from './calc/colors.ts'
import { GEAR, meshPhase, pinionOutline, pinionTurn, rackOutline, RACK } from './calc/gear.ts'
import { beltCuts, BOARD_X, CARRIAGE, CORD_EYE, EYE, PEN_WHEELS, SPRING, cordLength, HEAD_SUNK, HOLDER, LEAD, leadLength, HOLE, holeCount, JOINER, joinerCount, jointsOf, lengths, MOTOR, OUTLET, PEN, PEN_PLATE, SHEAVE, SHELL, SOCKETS, SIDE, SPLINT, WEIGHT, wallHoles, weightTop, WHEEL, Z, type Layout } from './calc/layout.ts'

/** Ce qu'on peut cliquer : un nom et une fiche. */
export interface Part {
  id: string
  label: string
  info: string
  group: 'Profilés' | 'Chariots' | 'Moteurs et courroies' | 'Électronique'
}
/** Ce qu'un clic droit cache d'un coup : une roue, une barre, un moteur… La clé reste la même quand la vue est refaite. */
export interface Unit {
  key: string
  label: string
}
export const partsOf = (l: Layout): Part[] => ([
  { id: 'rail-haut', group: 'Profilés', label: 'Rail du haut', info: `Profilé V 20 × 40, ${nb(l.rail.length)} mm, ${lengths(l).top.length > 1 ? `en ${lengths(l).top.length} morceaux bout à bout` : 'd’une seule pièce'}. Vissé dans le mur, il porte tout le poids.` },
  { id: 'rail-bas', group: 'Profilés', label: 'Rail du bas', info: `Même profilé, même longueur, axe à ${nb(l.wall.height - l.rail.bottom)} mm du sol. Il guide le bas du montant : sans lui, 1 mm de jeu en haut donnerait plusieurs centimètres en bas.` },
  { id: 'cotes', group: 'Profilés', label: 'Côtés du cadre', info: `Deux barres debout de ${nb(l.mast.length)} mm, qui ferment le rectangle. Les deux sont percées ensemble : l’écart entre les rails est alors le même à gauche et à droite. Chaque rail y est vissé par ses bouts, taraudés en M5, et deux équerres bloquent chaque coin. Elles ne sont pas vissées au mur : une bosse ne peut pas les tordre.` },
  { id: 'montant', group: 'Profilés', label: 'Montant', info: `Le même profilé, debout, ${nb(l.mast.length)} mm. Il roule de gauche à droite, tenu par les deux rails.` },
  { id: 'raccords', group: 'Profilés', label: 'Raccords des barres', info: `${joinerCount(l)} raccords d’acier de ${JOINER.length} mm, deux par joint, glissés dans les rainures de face et bloqués par 4 petites vis. Jamais dans les rainures où passent les roues.` },
  { id: 'vis-mur', group: 'Profilés', label: 'Vis du mur', info: `${holeCount(l)} vis de 3 × ${HOLE.screw} mm à tête fraisée de ${HOLE.head} mm, avec leur cheville de ${HOLE.plugWidth} × ${HOLE.plug}. La tête entre dans la rainure sans toucher ses pentes : un seul trou rond de 3,2 mm à percer. Décoche « Montrer le mur » pour voir les chevilles.` },
  { id: 'fixations', group: 'Profilés', label: 'Vis, écrous en T et équerres', info: 'Tout ce qui tient au profilé : l’écrou en T se glisse dans la rainure, une vis M5 le serre contre ses lèvres. Une équerre en métal appuie chaque pièce qui dépasse. Grandes rondelles sur le bois, frein-filet moyen sur les filets.' },
  { id: 'eclisse', group: 'Profilés', label: 'Plaques derrière le montant', info: 'Bois de 9 mm : 3 couches de 3 mm collées, ou du contreplaqué épais. Une par joint. Elle raidit le montant, que le mur ne soutient pas : aussi raide que 3 mm d’acier.' },
  { id: 'chariot-haut', group: 'Chariots', label: 'Chariot du haut', info: 'Plaque de bois de 6 mm (2 couches de 3 mm, ou du contreplaqué épais) et 4 roues, qui roulent dans les rainures du rail. Le montant y est suspendu.' },
  { id: 'chariot-bas', group: 'Chariots', label: 'Chariot du bas', info: 'Le même. Il porte aussi le moteur du feutre et la carte.' },
  { id: 'chariot-feutre', group: 'Chariots', label: 'Chariot du feutre', info: 'Plaque en alu du kit de roues (127 × 88 × 3 mm, comprise dans l’achat) et 4 roues, qui montent et descendent le long du montant. Deux planches de 3 mm guident le feutre. Le servo est encastré dans un berceau de bois, fermé par une bride.' },
  { id: 'moteur-haut', group: 'Moteurs et courroies', label: 'Moteur du montant, haut', info: 'NEMA 17, prise X-Motor. Il avance avec le chariot, le long d’une courroie qui ne bouge pas.' },
  { id: 'moteur-bas', group: 'Moteurs et courroies', label: 'Moteur du montant, bas', info: 'NEMA 17, prise Z-Motor. Il tourne avec celui du haut, pour que le montant reste droit.' },
  { id: 'moteur-feutre', group: 'Moteurs et courroies', label: 'Moteur du feutre', info: 'NEMA 17, prise Y1. En bas, près de la carte : ses fils sont courts et le montant reste léger.' },
  { id: 'courroies', group: 'Moteurs et courroies', label: 'Courroies des rails', info: `GT2 de 6 mm, une par rail, ${nb(beltCuts(l).rail)} mm. Fixées aux deux bouts : c’est le moteur qui grimpe dessus.` },
  { id: 'courroie-feutre', group: 'Moteurs et courroies', label: 'Courroie du feutre', info: `GT2 de 6 mm en boucle le long du montant, ${nb(beltCuts(l).mast)} mm. Le chariot du feutre est pincé sur un seul des deux brins.` },
  { id: 'feutre', group: 'Chariots', label: 'Feutre', info: 'Un seul, changé à la main à chaque couleur : la machine s’arrête et attend. Il sort par l’avant ; ses anneaux de bois restent en place. Deux petits groupes d’anneaux coulissent dans les planches, reliés par la crémaillère debout. Deux ressorts le poussent vers le mur, pour suivre les bosses.' },
  { id: 'ressorts', group: 'Chariots', label: 'Bague et ressorts', info: `Bague en bois serrée sur le feutre par une vis M3 : elle le règle toujours à la même place. Deux ressorts la tirent vers le mur. Feutre posé, les anneaux avancent encore de ${PEN.slack} mm : le feutre suit seul les creux et les bosses. Feutre levé, les anneaux poussent la bague et décollent la pointe de ${PEN.lift - PEN.slack} mm.` },
  { id: 'pignons', group: 'Chariots', label: 'Pignon et crémaillère', info: 'En laiton, vendus ensemble : pignon de 30 dents et crémaillère, module 0,5. Le pignon est serré sur le moyeu du palonnier du servo. La crémaillère, coupée à 14 mm, est collée debout dans deux anneaux à patte, qui servent aussi de butées. Course de 8 mm.' },
  { id: 'servo', group: 'Électronique', label: 'Servo', info: 'Il lève et pose le feutre. Encastré jusqu’aux pattes dans son berceau, et serré par une bride : il ne bouge dans aucun sens. Branché comme sur la V1 : signal sur la broche S de la prise TTL, 5 V sur la prise Probe. Jamais le fil rouge sur la broche V de la prise TTL : elle sort du 12/24 V.' },
  { id: 'contrepoids', group: 'Chariots', label: 'Contrepoids', info: `Acier rond de 25 mm, long de ${WEIGHT.length} mm, environ 300 g : le poids du chariot du feutre. Il monte quand le feutre descend : courant coupé, rien ne tombe. Deux planchettes le font coulisser le long d’un fil tendu : sans lui, il se balancerait de 10 cm à chaque départ.` },
  { id: 'renvoi', group: 'Chariots', label: 'Pièce ronde et cordelette', info: `Pièce ronde en bois, fixe et sans axe : trois disques collés, emboîtés sur le bras. La cordelette glisse dans sa gorge, bien poncée et cirée. Cordelette tressée de 2 mm, ${nb(cordLength(l))} mm : un bout sur le chariot du feutre, l’autre sur le contrepoids.` },
  { id: 'carte', group: 'Électronique', label: 'Carte MKS DLC32', info: 'Avec ses 3 pilotes, à portée de main. Vissée sur quatre appuis de bois, à 6 mm du fond : ses soudures ne touchent rien et l’air passe dessous. Elle voyage avec le montant.' },
  { id: 'coque', group: 'Électronique', label: 'Coque de la carte', info: 'Fond et quatre parois debout crantées, en bois de 3 mm, sans couvercle : les pilotes, qui chauffent, restent à l’air. Deux peignes tiennent les câbles : chacun sort tout droit de sa prise et descend dans sa fente, sans croiser les autres. Ouverte en bas pour POWER, USB et la carte SD.' },
  { id: 'cables', group: 'Électronique', label: 'Câbles', info: 'Alimentation par le sol. Chaque câble va d’une prise de la carte à sa pièce. Tout passe devant : ceux du haut montent, tendus entre deux bras, devant le feutre. Celui du servo pend ensuite à une potence.' },
  { id: 'contacts', group: 'Électronique', label: 'Contacts de fin de course', info: 'Trois, tous portés par la machine : un sur chaque chariot des rails, qui touche une butée au bout gauche du rail, et un en haut du montant. Petits circuits de 27 × 18 mm avec leur prise : rien à souder. La machine y trouve son zéro, et y redresse le montant.' },
] satisfies Part[]).filter(({ id }) => (id !== 'raccords' || joinerCount(l) > 0) && (id !== 'eclisse' || lengths(l).mast.length > 1))

const wood = woodMaterials()
const MAT = {
  alu: material('alu'),
  /** Profilé anodisé noir. */
  bar: new THREE.MeshStandardMaterial({ color: 0x24262b, metalness: 0.55, roughness: 0.42 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 0.8, roughness: 0.35 }),
  red: material('fil-rouge'),
  steel: material('acier'),
  black: material('plastique-noir'),
  white: material('plastique-blanc'),
  cord: new THREE.MeshStandardMaterial({ color: 0xe0701f, roughness: 0.85 }),
  wheel: new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.45 }),
}

const PLUG = new THREE.MeshStandardMaterial({ color: 0xc43a2f, roughness: 0.6 })

/** Section du profilé V 20 × 40 : rainures en V sur les quatre faces (forme simplifiée). */
const section = () => {
  const slot = [[-4.6, 0], [-3.1, 1.6], [-5.5, 1.6], [-5.5, 2.6], [-2.9, 5.9], [2.9, 5.9], [5.5, 2.6], [5.5, 1.6], [3.1, 1.6], [4.6, 0]]
  const pts: THREE.Vector2[] = []
  /** Un côté : coin de départ, direction, vers l'intérieur, places des rainures. */
  const side = (x: number, y: number, [tx, ty]: number[], [nx, ny]: number[], at: number[]) => {
    pts.push(new THREE.Vector2(x, y))
    for (const a of at) for (const [s, d] of slot) pts.push(new THREE.Vector2(x + tx * (a + s) + nx * d, y + ty * (a + s) + ny * d))
  }
  side(-20, -10, [1, 0], [0, 1], [10, 30])
  side(20, -10, [0, 1], [-1, 0], [10])
  side(20, 10, [-1, 0], [0, -1], [10, 30])
  side(-20, 10, [0, -1], [1, 0], [10])
  const shape = new THREE.Shape(pts)
  for (const x of [-10, 10]) shape.holes.push(new THREE.Path().absarc(x, 0, 2.1, 0, 2 * Math.PI, true))
  shape.holes.push(new THREE.Path([[-2.7, -8.2], [-2.7, -6.2], [-6.2, -2.9], [-6.2, 2.9], [-2.7, 6.2], [-2.7, 8.2], [2.7, 8.2], [2.7, 6.2], [6.2, 2.9], [6.2, -2.9], [2.7, -6.2], [2.7, -8.2]].map(([x, y]) => new THREE.Vector2(x, y))))
  return shape
}

/** Roue en V, axe vers soi. */
const wheelGeometry = () => {
  const w = WHEEL.width / 2
  return new THREE.LatheGeometry([[8, -w], [10, -w], [WHEEL.radius, -2.9], [WHEEL.radius, 2.9], [10, w], [8, w]].map(([r, y]) => new THREE.Vector2(r, y)), 32).rotateX(Math.PI / 2)
}

/** Courroie crantée de 6 mm qui suit une ligne (x vers la droite, y vers le bas), de z à z + 6 ; dents à droite du sens de la ligne. */
const belt = (line: [number, number][], z: number) => beltStrip(line).translate(0, z, 0).rotateX(Math.PI / 2)
const arc = (cx: number, cy: number, r: number, from: number, to: number): [number, number][] =>
  Array.from({ length: 13 }, (_, i) => {
    const a = THREE.MathUtils.degToRad(from + ((to - from) * i) / 12)
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  })

/** Hauteur de la courroie fixe sous l'axe du rail, et place des galets qui la plaquent sur la poulie. */
export const IDLER = { x: 9.5, y: 13.5, r: 5, gap: 0.7 } as const
const BELT_Y = IDLER.y + IDLER.r + IDLER.gap
/** Rayon de la ligne moyenne de la courroie sur la poulie. */
const R = PULLEY.radius
/** Repères de la CAO : axe et face du moteur, milieu du roulement, milieu de la carte et du servo. */
const CAD = { motor: [-44.75, 54, -42.72], bearing: [-44.8, 41, -31.9], board: [0, 6, 30.8], servo: [22, 15.5, -23.7], pen: -42.72 } as const

/** Contacts des rails : hauteur sous l'axe du rail, en haut ; au-dessus en bas, l'autre côté est pris par le bras du fil tendu. */
const CONTACT_Y = 33.5
/** Contact du commerce, sur son circuit de 27 × 18 mm : hauteur de la lame, axe des deux trous, place de la prise. */
const SWITCH = { high: 14, holes: 10.25, plug: 11.5 } as const
/** Dos des contacts des rails, depuis le milieu du chariot, et profondeur (z) de leur lame. */
const CONTACT = { x: -75, z: 41 } as const

/** Planche avant du porte-feutre (z). */
export const GUIDE = 100

/** Porte-feutre coulissant, feutre posé : début (z) et longueur de la crémaillère, entre deux groupes d'anneaux. */
export const SLIDE = { from: 78, gap: 14, rings: 12 } as const

/** Bague serrée sur le feutre, posé : début (z), épaisseur, et place des deux ressorts, au-dessus et au-dessous du feutre. */
export const COLLAR = { from: SLIDE.from + SLIDE.gap + SLIDE.rings + PEN.slack, depth: 9, spring: 16.5 } as const
/**
 * Berceau du servo : quatre couches de 3 mm sur la planche arrière. Les deux du haut sont découpées à sa forme, pattes comprises ;
 * contours [x, y] depuis le milieu du chariot, y vers le bas. `from` : début (z). Une bride le ferme devant.
 */
const EARS = { right: [[72.5, -11], [65.1, -11], [65.1, -13.9], [70, -13.9], [70, -16.65], [65.1, -16.65], [65.1, -34.7], [42.4, -34.7]], left: [[42.4, -16.65], [37.5, -16.65], [37.5, -13.9], [42.4, -13.9], [42.4, -11], [35, -11]] }
export const CRADLE = {
  from: 78,
  screws: [[39, -22], [69, -22]],
  base: [[35, -44], [72.5, -44], [72.5, -11], [35, -11]],
  /** Couche du bas : creusée pour la sortie du câble. Couche du haut : ouverte à gauche, le câble y passe. */
  pocket: [
    [[[35, -44], [72.5, -44], ...EARS.right, [42.4, -32.5], [38.6, -32.5], [38.6, -28.5], [42.4, -28.5], ...EARS.left]],
    [[[35, -44], [72.5, -44], ...EARS.right, [42.4, -32.5], [35, -32.5]], [[42.4, -28], ...EARS.left, [35, -28]]],
  ],
  /** Goujons : ils alignent la planche et les quatre couches. */
  dowels: [[39, -39.4], [69, -39.4]],
  strap: [[35, -28], [72.5, -28], [72.5, -17], [35, -17]],
} as const
/** Pignon : son axe depuis celui du feutre, et le bout de ses dents. */
export const PINION = { x: 27.65, tip: GEAR.tip } as const
/** Dos de la crémaillère, depuis l'axe du feutre. */
export const RACK_BACK = PINION.x - GEAR.radius - RACK.height

/** Spires d'un ressort, d'axe z, sur 1 mm de long. */
const TURNS = 16
class Helix extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super()
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const a = 2 * Math.PI * TURNS * t
    return target.set(1.6 * Math.cos(a), 1.6 * Math.sin(a), t)
  }
}

/** Ligne par points donnés, ses angles arrondis au rayon `radius` au plus ; droite partout ailleurs. */
class RoundedLine extends THREE.Curve<THREE.Vector3> {
  readonly pts: THREE.Vector3[]
  constructor(way: number[][], radius: number) {
    super()
    const p = way.map(([x, y, z]) => new THREE.Vector3(x, -y, z))
    this.pts = [p[0]]
    for (let i = 1; i < p.length - 1; i++) {
      const [a, b] = [p[i - 1].clone().sub(p[i]), p[i + 1].clone().sub(p[i])]
      const [la, lb] = [a.length(), b.length()]
      a.divideScalar(la)
      b.divideScalar(lb)
      const half = a.angleTo(b) / 2
      // recul depuis l'angle : jamais plus de la moitié d'un côté
      const back = Math.min(radius / Math.tan(half), la * 0.49, lb * 0.49)
      const [from, to] = [p[i].clone().addScaledVector(a, back), p[i].clone().addScaledVector(b, back)]
      const curve = new THREE.QuadraticBezierCurve3(from, p[i], to)
      this.pts.push(...curve.getPoints(10))
    }
    this.pts.push(p[p.length - 1])
  }
  override getPoint(t: number, target = new THREE.Vector3()) {
    const at = t * (this.pts.length - 1)
    const i = Math.min(Math.floor(at), this.pts.length - 2)
    return target.lerpVectors(this.pts[i], this.pts[i + 1], at - i)
  }
  // un anneau du tube par point : les virages en ont beaucoup, les droites deux
  override getPointAt(t: number, target?: THREE.Vector3) {
    return this.getPoint(t, target)
  }
  override getTangentAt(t: number, target = new THREE.Vector3()) {
    const i = Math.round(t * (this.pts.length - 1))
    return target.subVectors(this.pts[Math.min(i + 1, this.pts.length - 1)], this.pts[Math.max(i - 1, 0)]).normalize()
  }
}

/** La machine entière pour un mur. `take` : modules tirés de la CAO (`#lib/cad`). */
export const createMachine = (l: Layout, take: TakeModule) => {
  const group = new THREE.Group()
  const carriage = new THREE.Group()
  const pen = new THREE.Group()
  const weight = new THREE.Group()
  carriage.add(pen, weight)
  group.add(carriage)
  const parts = new Map(partsOf(l).map((p) => [p.id, p]))
  const objects = new Map<string, THREE.Object3D[]>()
  const meshes: { mesh: THREE.Mesh; part: string; unit: string }[] = []
  const names = new Map<string, number>()
  let current: Unit | null = null
  const newUnit = (id: string, label: string): Unit => {
    const n = (names.get(`${id}:${label}`) ?? 0) + 1
    names.set(`${id}:${label}`, n)
    return { key: `${id}:${label}:${n}`, label: `${label} · ${parts.get(id)!.label}` }
  }
  /** Tout ce qui est posé dans `f` forme un seul élément, caché d'un clic. */
  const unit = (id: string, label: string, f: () => void) => {
    current = newUnit(id, label)
    f()
    current = null
  }
  /** Pose un objet : coordonnées du mur (y vers le bas), relatives au parent. `label` : son nom, s'il forme un élément à lui seul. */
  const put = <T extends THREE.Object3D>(parent: THREE.Object3D, id: string, label: string, o: T, x = 0, y = 0, z = 0): T => {
    const own = current ?? newUnit(id, label)
    o.position.set(x, -y, z)
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return
      c.userData.part = parts.get(id)
      c.userData.unit = own
      // dents des courroies et filets des vis : beaucoup de triangles pour une ombre qui ne se voit pas
      c.castShadow = !c.userData.print && !['courroies', 'courroie-feutre', 'vis-mur'].includes(id)
      c.receiveShadow = true
      meshes.push({ mesh: c, part: id, unit: own.key })
    })
    objects.set(id, [...(objects.get(id) ?? []), o])
    parent.add(o)
    return o
  }
  const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  /** Cylindre d'axe z. */
  const rod = (r: number, length: number, m: THREE.Material) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, length, 28).rotateX(Math.PI / 2), m)
  /** Planche de bois, avec son fil et ses couches, percée si besoin : [x, y, rayon]. */
  const plank = (w: number, h: number, d: number, holes: [number, number, number][] = [], slots: number[][] = []) => {
    const shape = new THREE.Shape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => new THREE.Vector2(x, y)))
    // `slots` : [x0, y0, x1, y1], là où entrent des crans : deux faces au même endroit scintilleraient
    shape.holes = [
      ...holes.map(([x, y, r]) => new THREE.Path().absarc(x, -y, r, 0, 2 * Math.PI, true)),
      ...slots.map(([a, b, c, e]) => new THREE.Path([[a, -b], [a, -e], [c, -e], [c, -b]].map(([x, y]) => new THREE.Vector2(x, y)))),
    ]
    return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -d / 2), [wood.face, wood.edge])
  }
  /** Plaque debout, perpendiculaire au mur, de `d` mm d'épaisseur : contour en [z, y], y vers le bas. Ses crans entrent dans les plaques à plat , percées de la même forme : leurs bouts affleurent. */
  const upright3 = (outline: number[][], d: number) => new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, -y))), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2).rotateY(-Math.PI / 2), [wood.face, wood.edge])
  /** Plaque de contour [x, y] quelconque, y vers le bas, percée de contours ; centrée sur son épaisseur. */
  const cutOut = (outline: number[][], d: number, holes: number[][][] = [], m: THREE.Material[] = [wood.face, wood.edge]) => {
    const line = (pts: number[][]) => pts.map(([x, y]) => new THREE.Vector2(x, -y))
    const points = line(outline)
    const shape = new THREE.Shape(THREE.ShapeUtils.isClockWise(points) ? points.reverse() : points)
    shape.holes = holes.map((h) => new THREE.Path(line(h)))
    return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), m)
  }
  const square = (x: number, y: number) => [[x - 1.5, y - 1.5], [x + 1.5, y - 1.5], [x + 1.5, y + 1.5], [x - 1.5, y + 1.5]]
  /** Goujon : lamelle de contreplaqué de 3 mm dans des trous de 3 × 3, au ras des plaques qu'elle aligne. */
  const dowel = (parent: THREE.Object3D, id: string, x: number, y: number, from: number, to: number) => put(parent, id, '', new THREE.Mesh(new THREE.BoxGeometry(3, 3, to - from), wood.edge), x, y, (from + to) / 2)
  /** Équerre du commerce, coin à l'origine : une patte vers `a`, l'autre vers `b` (repère three.js), 17 mm de large. */
  const angle = (parent: THREE.Object3D, id: string, a: number[], b: number[], x: number, y: number, z: number) => {
    const [u, v] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const g = new THREE.Group()
    const add = (o: THREE.Mesh, px: number, py: number, pz: number) => {
      o.position.set(px, py, pz)
      g.add(o)
    }
    add(box(20, 3, 17, MAT.black), 10, 1.5, 0)
    add(box(3, 17, 17, MAT.black), 1.5, 11.5, 0)
    for (const at of [-7.4, 7.4]) add(new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([[3, 3], [20, 3], [3, 20]].map(([p, q]) => new THREE.Vector2(p, q))), { depth: 2.2, bevelEnabled: false }).translate(0, 0, -1.1), MAT.black), 0, 0, at)
    g.setRotationFromMatrix(new THREE.Matrix4().makeBasis(u, v, u.clone().cross(v)))
    put(parent, id, '', g, x, y, z)
  }
  /** Anneau à visser, face à soi, tige vers le bas ; `y` : son centre ; `thread` : filetage visible. */
  const eyeBolt = (parent: THREE.Object3D, id: string, x: number, y: number, z: number, thread: number) => {
    put(parent, id, '', new THREE.Mesh(new THREE.TorusGeometry(EYE.inner + EYE.wire, EYE.wire, 14, 36), MAT.steel), x, y, z)
    const from = EYE.inner + 2 * EYE.wire - 0.6
    const length = EYE.neck + thread - from
    put(parent, id, '', new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, length, 20), MAT.steel), x, y + from + length / 2, z)
  }
  /** Contact du commerce : circuit noir à deux oreilles, interrupteur à lame, prise à trois broches. `out` : où regarde la lame ; sa prise sort vers soi. (x, y, z) : dos du circuit, au droit de la lame. */
  const contactBoard = (parent: THREE.Object3D, label: string, out: number[], x: number, y: number, z: number) => {
    const g = new THREE.Group()
    const add = (o: THREE.Mesh, px: number, py: number, pz: number) => {
      o.position.set(px, py, pz)
      g.add(o)
      return o
    }
    const pcb = new THREE.Shape()
    pcb.absarc(-10, 0, 3.5, Math.PI / 2, 1.5 * Math.PI, false)
    pcb.lineTo(-6.5, -3.5).lineTo(-6.5, -10).lineTo(6.5, -10).lineTo(6.5, -3.5)
    pcb.absarc(10, 0, 3.5, -Math.PI / 2, Math.PI / 2, false)
    pcb.holes = [-1, 1].map((k) => new THREE.Path().absarc(k * SWITCH.holes, 0, 1.5, 0, 2 * Math.PI, true))
    add(new THREE.Mesh(new THREE.ExtrudeGeometry(pcb, { depth: 1.6, bevelEnabled: false, curveSegments: 20 }), MAT.black), 0, 0, 0)
    add(box(12.8, 5.8, 3, MAT.white), 0, 0, 3.1)
    add(box(12.8, 5.8, 3.5, MAT.black), 0, 0, 6.35)
    add(box(1.4, 2.6, 1.2, MAT.red), -2, 0, 8.7)
    add(box(8, 4, 0.3, MAT.steel), -2.4, 0, 9.9).rotation.y = -0.12
    const roll = add(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 4, 20, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide })), 3.6, 0, 10.6)
    roll.rotation.y = -Math.PI / 2
    add(box(9.8, 7, 5.8, MAT.black), 0, -11, 4.5)
    for (const k of [-1, 1]) {
      add(rod(2.75, 3, MAT.steel), k * SWITCH.holes, 0, 3.1)
      add(rod(1.5, 12, MAT.steel), k * SWITCH.holes, 0, -4.4)
      add(new THREE.Mesh(new THREE.CylinderGeometry(3.17, 3.17, 2.4, 6).rotateX(Math.PI / 2), MAT.steel), k * SWITCH.holes, 0, -7.2)
    }
    const [up, face] = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(...out)]
    g.setRotationFromMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(face), up, face))
    put(parent, 'contacts', label, g, x, y, z)
  }
  /** Plaque du kit de roues, percée comme sur son plan : 127 × 88 × 3 mm, coins arrondis, 12 trous de 7,1, 51 trous de 5,1, 8 fentes. */
  const kitPlate = () => {
    const [w, h, r] = [PEN_PLATE.width / 2, PEN_PLATE.height / 2, 3]
    const shape = new THREE.Shape()
    for (const [x, y, a] of [[w - r, h - r, 0], [r - w, h - r, 1], [r - w, r - h, 2], [w - r, r - h, 3]]) shape.absarc(x, y, r, (a * Math.PI) / 2, ((a + 1) * Math.PI) / 2, false)
    const round = (x: number, y: number, d: number) => shape.holes.push(new THREE.Path().absarc(x, y, d / 2, 0, 2 * Math.PI, true))
    const slot = (x: number, y: number, length: number, d: number) => {
      const k = (length - d) / 2
      shape.holes.push(new THREE.Path().absarc(x + k, y, d / 2, Math.PI / 2, -Math.PI / 2, true).absarc(x - k, y, d / 2, -Math.PI / 2, Math.PI / 2, true) as THREE.Path)
    }
    const far = [19.85, 29.85, 39.85, 49.85]
    for (const y of [-30.32, 0, 30.32]) for (const x of far) {
      round(-x, y, 7.1)
      round(x, y, 5.1)
    }
    for (const x of [-9.69, 0, 9.69]) round(x, 0, 5.1)
    for (const s of [-1, 1]) {
      for (const x of [...far.map((v) => -v), -9.69, 0, 9.69, ...far]) round(x, s * 20.32, 5.1)
      for (const x of [-29.85, -19.85, 0, 19.85, 29.85]) round(x, s * 10, 5.1)
      for (const x of [-14.82, 14.82]) round(x, s * 14.82, 5.1)
      slot(0, s * 30.32, 25.4, 5)
      for (const x of [-20, 0, 20]) slot(x, s * 38, 9.6, 3)
    }
    return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -1.5), MAT.black)
  }
  /** Module de la CAO, tourné vers soi. */
  const module = (name: string, [x, y, z]: readonly [number, number, number]) => outward(take(name, [x, y, z]))
  const motor = () => module('moteur-gauche', CAD.motor)
  /** Roulement 623, axe vers soi, centré ; deux côte à côte pour les 6 mm de la courroie. */
  const idler = () => {
    const g = new THREE.Group()
    for (const z of [-2.05, 2.05]) {
      const b = module('roulement-gauche', CAD.bearing)
      b.position.z = z
      g.add(b)
    }
    return g
  }
  /** Poulie, milieu des dents en z = 0, moyeu vers soi. */
  const gear = () => {
    const g = pulley()
    for (const c of g.children) c.position.y -= 39.5
    return outward(g)
  }
  const between = ([a, b]: readonly [number, number]) => (a + b) / 2

  /**
   * Vis M5 : `at`, sous la tête ; `out`, d'où sort la tête (repère three.js) ; `through`, ce qu'elle traverse, rondelle comprise.
   * `nut` : écrou en T dans la rainure (`flat` : rainure couchée), écrou freiné derrière la pièce, ou filet taillé dans le bout du rail.
   */
  const bolt = (parent: THREE.Object3D, [x, y, z]: number[], out: [number, number, number], length: number, through: number, nut: 'T' | 'freiné' | 'taraudé', { washer = false, sunk = false, flat = false, id = 'fixations' } = {}) => {
    const g = new THREE.Group()
    const add = (o: THREE.Mesh, at: number) => {
      o.position.z = at
      g.add(o)
    }
    const under = washer ? 1.2 : 0
    if (washer) add(rod(7.5, 1.2, MAT.steel), 0.6)
    if (sunk) add(rod(4.6, 0.2, MAT.black), 0)
    else {
      add(new THREE.Mesh(new THREE.CylinderGeometry(2.9, 4.75, 2.75, 24).rotateX(Math.PI / 2), length === 8 ? MAT.black : MAT.steel), under + 1.375)
      add(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.2, 6).rotateX(Math.PI / 2), MAT.black), under + 2.75)
    }
    add(rod(2.5, length, MAT.steel), under - length / 2)
    if (nut === 'T') add(flat ? box(14, 8, 3, MAT.steel) : box(8, 14, 3, MAT.steel), under - through - 3.3)
    else if (nut === 'freiné') add(new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 5, 6).rotateX(Math.PI / 2), MAT.steel), under - through - 2.5)
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...out))
    put(parent, id, '', g, x, y, z)
  }
  /** Équerre 20 × 20 × 17 mm contre un côté du montant : `side`, sa droite ou sa gauche ; angle à la hauteur `z`, elle s'étend vers `depth` ; vissée au montant par son écrou en T. */
  const bracket = (side: 1 | -1, y: number, z: number, depth: 1 | -1) => {
    const leg = (w: number, d: number) => box(w, 17, d, MAT.black)
    put(carriage, 'fixations', '', leg(3, 20), side * 21.5, y, z + depth * 10)
    put(carriage, 'fixations', '', leg(17, 3), side * 31.5, y, z + depth * 1.5)
    for (const at of [-7.4, 7.4]) {
      const cheek = new THREE.Shape([[3, 3], [20, 3], [3, 20]].map(([u, v]) => new THREE.Vector2(side * (20 + u), z + depth * v)))
      put(carriage, 'fixations', '', new THREE.Mesh(new THREE.ExtrudeGeometry(cheek, { depth: 2.2, bevelEnabled: false }).translate(0, 0, -1.1).rotateX(Math.PI / 2), MAT.black), 0, y + at, 0)
    }
    bolt(carriage, [side * 23, y, between(Z.mast)], [side, 0, 0], 8, 3, 'T')
  }

  /** La même équerre dans un coin du cadre : coin en (x, y) ; `sx`, `sy` : vers où partent ses deux branches, le long du rail et du côté. */
  const corner = (x: number, y: number, sx: 1 | -1, sy: 1 | -1) => {
    const z = between(Z.rail)
    put(group, 'fixations', '', box(20, 3, 17, MAT.black), x + sx * 10, y + sy * 1.5, z)
    put(group, 'fixations', '', box(3, 17, 17, MAT.black), x + sx * 1.5, y + sy * 11.5, z)
    for (const at of [-7.4, 7.4]) {
      const cheek = new THREE.Shape([[3, 3], [20, 3], [3, 20]].map(([u, v]) => new THREE.Vector2(sx * u, -sy * v)))
      put(group, 'fixations', '', new THREE.Mesh(new THREE.ExtrudeGeometry(cheek, { depth: 2.2, bevelEnabled: false }).translate(0, 0, -1.1), MAT.black), x, y, z + at)
    }
    bolt(group, [x + sx * 11.5, y + sy * 3, z], [0, -sy, 0], 8, 3, 'T', { flat: true })
    bolt(group, [x + sx * 3, y + sy * 11.5, z], [sx, 0, 0], 8, 3, 'T')
  }

  // ---- profilés ----
  const shape = section()
  const bar = (length: number) => new THREE.ExtrudeGeometry(shape, { depth: length - 0.8, bevelEnabled: false })
  // vraie vis de 3 × 50 à tête fraisée et empreinte cruciforme : cône, tige, filet, pointe ; et sa cheville. Dessus de la tête en z = 0
  const lathe = (pts: number[][]) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 32).rotateX(Math.PI / 2)
  const TIP = HOLE.screw - 4
  const HEAD = HOLE.head / 2
  const screwParts: [THREE.BufferGeometry, THREE.Material][] = [
    [lathe([[0, -HOLE.screw], [1, -TIP], [1, -16], [1.45, -15], [1.45, 1.45 - HEAD], [HEAD, 0], [0, 0]]), MAT.steel],
    [new THREE.BoxGeometry(3, 0.7, 0.3), MAT.black],
    [new THREE.BoxGeometry(0.7, 3, 0.3), MAT.black],
    [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 220 }, (_, i) => {
      const [z, a] = [-17 - (i / 219) * (TIP - 17), i * 0.65]
      return new THREE.Vector3(1.2 * Math.cos(a), 1.2 * Math.sin(a), z)
    })), 440, 0.32, 4), MAT.steel],
  ]
  const P = HOLE.plugWidth / 2
  const plug = lathe([[1.5, 0], [P + 0.6, 0], [P + 0.6, -0.7], [P, -0.9], ...Array.from({ length: 5 }, (_, i) => [[P, -5 - i * 4], [P - 0.3, -6.5 - i * 4], [P, -6.7 - i * 4]]).flat(), [P - 0.5, -HOLE.plug], [1.2, -HOLE.plug], [1.5, 0]].reverse())
  const flat = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))
  const upright = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0))
  const cut = lengths(l)
  /** Raccord droit dans une rainure : posé à plat, 4 vis sans tête affleurantes. */
  const joiner = (vertical: boolean) => {
    const g = new THREE.Group()
    const [a, b] = vertical ? [8, JOINER.length] : [JOINER.length, 8]
    g.add(box(a, b, 2.3, material('noir-moteur')))
    for (const d of [-38, -14, 14, 38]) {
      const s = rod(2, 1.6, MAT.steel)
      s.position.set(vertical ? 0 : d, vertical ? d : 0, 1.6)
      g.add(s)
    }
    return g
  }
  for (const [id, y, list] of [['rail-haut', l.rail.top, cut.top], ['rail-bas', l.rail.bottom, cut.bottom]] as const) {
    let x = l.rail.x
    for (const length of list) {
      const holes = wallHoles(length)
      unit(id, `Barre de ${nb(length)} mm`, () => {
        put(group, id, '', new THREE.Mesh(bar(length).applyMatrix4(flat), [MAT.alu, MAT.bar]), x, y, between(Z.rail))
        for (const { at, row } of holes) put(group, id, '', rod(HOLE.through / 2, 0.2, MAT.black), x + at, y - row * 10, Z.rail[1] - HOLE.floor)
      })
      for (const { at, row } of holes)
        unit('vis-mur', 'Vis', () => {
          for (const [geometry, m] of screwParts) put(group, 'vis-mur', '', new THREE.Mesh(geometry, m), x + at, y - row * 10, Z.rail[1] - HEAD_SUNK)
          put(group, 'vis-mur', '', new THREE.Mesh(plug, PLUG), x + at, y - row * 10, 0)
        })
      x += length
    }
    for (const at of jointsOf(list)) for (const s of [-1, 1]) put(group, 'raccords', 'Raccord', joiner(false), l.rail.x + at, y + s * 10, Z.rail[1] - 2.85)
  }
  // côtés du cadre : contre les bouts des rails, hors de la course des chariots
  for (const side of [-1, 1] as const) {
    const inner = side < 0 ? l.rail.x : l.rail.x + l.rail.length
    const middle = inner + (side * SIDE.width) / 2
    let from = l.mast.y
    for (const length of cut.left) {
      put(group, 'cotes', side < 0 ? 'Côté gauche' : 'Côté droit', new THREE.Mesh(bar(length).applyMatrix4(upright), [MAT.alu, MAT.bar]), middle, from, between(Z.rail))
      from += length
    }
    for (const at of jointsOf(cut.left)) for (const s of [-1, 1]) put(group, 'raccords', 'Raccord', joiner(true), middle + s * 10, l.mast.y + at, Z.rail[1] - 2.85)
    for (const y of [l.rail.top, l.rail.bottom])
      unit('fixations', 'Coin du cadre', () => {
        for (const d of [-10, 10]) bolt(group, [inner + side * SIDE.width, y + d, between(Z.rail)], [side, 0, 0], 60, 41.2, 'taraudé', { washer: true })
        for (const s of [-1, 1] as const) corner(inner, y + s * 20, -side as 1 | -1, s)
      })
  }
  let down = l.mast.y
  for (const length of cut.mast) {
    put(carriage, 'montant', `Barre de ${nb(length)} mm`, new THREE.Mesh(bar(length).applyMatrix4(upright), [MAT.alu, MAT.bar]), 0, down, between(Z.mast))
    down += length
  }
  for (const at of jointsOf(cut.mast)) {
    put(carriage, 'eclisse', 'Plaque', plank(SPLINT.width, SPLINT.length, SPLINT.depth), 0, l.mast.y + at, Z.mast[0] - SPLINT.depth / 2)
    unit('fixations', 'Vis de la plaque du montant', () => {
      for (const [x, d] of [[-10, -80], [10, -80], [-10, 80], [10, 80]]) bolt(carriage, [x, l.mast.y + at + d, Z.mast[0] - SPLINT.depth], [0, 0, -1], 12, 9, 'T')
    })
    for (const s of [-1, 1]) put(carriage, 'raccords', 'Raccord', joiner(true), s * 10, l.mast.y + at, Z.mast[1] - 2.85)
  }

  /** `back` : dos de la plaque ; `cam` : roues sur excentrique, qui se règlent en tournant l'écrou de 6 pans. */
  const wheels = (parent: THREE.Object3D, id: string, places: readonly (readonly [number, number])[], y: number, z: number, [back, front]: readonly [number, number], cam: (x: number, y: number) => boolean) => {
    const geo = wheelGeometry()
    const race = new THREE.LatheGeometry([[2.5, -5], [4.2, -5], [4.2, -4.6], [6.6, -4.6], [6.6, -5], [8, -5], [8, 5], [6.6, 5], [6.6, 4.6], [4.2, 4.6], [4.2, 5], [2.5, 5]].map(([r, h]) => new THREE.Vector2(r, h)), 28).rotateX(Math.PI / 2)
    const from = z + WHEEL.width / 2
    for (const [wx, wy] of places)
      unit(id, cam(wx, wy) ? 'Roue sur excentrique' : 'Roue', () => {
        put(parent, id, '', new THREE.Mesh(geo, MAT.wheel), wx, y + wy, z)
        put(parent, id, '', new THREE.Mesh(race, MAT.steel), wx, y + wy, z)
        // tête côté mur
        put(parent, id, '', rod(4.7, 2.7, MAT.steel), wx, y + wy, z - 6.45)
        put(parent, id, '', rod(2.5, 40, MAT.steel), wx, y + wy, z - 5.1 + 20)
        put(parent, id, '', new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 5, 6).rotateX(Math.PI / 2), MAT.steel), wx, y + wy, front + 2.5)
        // entretoise en alu, puis l'excentrique ou la rondelle épaisse du kit, contre la plaque
        const kit = back - 6.35
        put(parent, id, '', rod(3.6, 1, MAT.steel), wx, y + wy, from + 0.5)
        put(parent, id, '', rod(5, kit - from - 1, MAT.alu), wx, y + wy, (kit + from + 1) / 2)
        if (cam(wx, wy)) {
          put(parent, id, '', new THREE.Mesh(new THREE.CylinderGeometry(5.77, 5.77, 6.35, 6).rotateX(Math.PI / 2), MAT.steel), wx, y + wy, back - 3.175)
          put(parent, id, '', rod(3.5, 2.5, MAT.steel), wx, y + wy, back + 1.25)
        } else put(parent, id, '', rod(5, 6.35, MAT.steel), wx, y + wy, back - 3.175)
      })
  }

  // ---- chariots des rails, avec leur moteur qui grimpe le long de la courroie ----
  const strips: { geometry: THREE.BufferGeometry; side: number }[] = []
  const strand = belt([[0, 0], [l.rail.length, 0]], -3)
  const [first, last] = [l.rail.x + 10, l.rail.x + l.rail.length - 10]
  for (const [id, motorId, y] of [['chariot-haut', 'moteur-haut', l.rail.top], ['chariot-bas', 'moteur-bas', l.rail.bottom]] as const) {
    // crans du bras du fil tendu, et en haut ceux du bras de la pièce ronde
    const wire = id === 'chariot-haut' ? LEAD.top : LEAD.bottom
    /** Contact : sous l'axe du rail en haut, au-dessus en bas. */
    const side = id === 'chariot-haut' ? 1 : -1
    const mortises = [[-75, wire - 4.5, -67, wire + 4.5], [CONTACT.x, side * CONTACT_Y - 6, CONTACT.x + 6, side * CONTACT_Y + 6], ...(id === 'chariot-haut' ? [[-15, -7], [7, 15]].map(([a, b]) => [SHEAVE.x - 3, SHEAVE.y - y + a, SHEAVE.x + 3, SHEAVE.y - y + b]) : [])]
    const places = [[-55, -30], [55, -30], [-55, 30], [55, 30]] as const
    // goujons : quatre pour les deux couches de la plaque, deux qui traversent aussi la cale, pour centrer le moteur
    const pins = [[-46, -37], [-46, 37], [70, -37], [70, 37]]
    const deep = [-16.5, 16.5]
    const box3 = ([x, py]: number[]) => [x - 1.5, py - 1.5, x + 1.5, py + 1.5]
    put(carriage, id, 'Plaque', plank(CARRIAGE.width, CARRIAGE.height, 6, [[MOTOR.x, 0, PULLEY.hubRadius + 1.5], ...places.map(([x, py]): [number, number, number] => [x, py, py > 0 ? 3.55 : 2.55])], [...mortises, ...pins.map(box3), ...deep.map((d) => box3([MOTOR.x + d, 0]))]), 0, y, between(Z.plateX))
    wheels(carriage, id, places, y, between(Z.rail), Z.plateX, (_, py) => py > 0)
    put(carriage, id, 'Cale du moteur', plank(MOTOR.size, MOTOR.size, MOTOR.front - Z.plateX[1], [[0, 0, 11.2]], deep.map((d) => box3([d, 0]))), MOTOR.x, y, (MOTOR.front + Z.plateX[1]) / 2)
    unit(id, 'Goujons', () => {
      for (const [x, py] of pins) dowel(carriage, id, x, y + py, Z.plateX[0], Z.plateX[1])
      for (const d of deep) dowel(carriage, id, MOTOR.x + d, y, Z.plateX[0], MOTOR.front)
    })
    // celui du haut a sa prise vers le plafond : son câble arrive de là
    put(carriage, motorId, 'Moteur', new THREE.Group().add(motor()), MOTOR.x, y, MOTOR.front).rotation.z = motorId === 'moteur-haut' ? Math.PI : 0
    put(carriage, motorId, 'Poulie', gear(), MOTOR.x, y, between(Z.beltX))
    const r = IDLER.r + IDLER.gap
    for (const s of [-1, 1]) put(carriage, id, 'Galet', idler(), MOTOR.x + s * IDLER.x, y + IDLER.y, between(Z.beltX))
    // là où la courroie quitte le galet pour la poulie
    const leave = THREE.MathUtils.radToDeg(Math.atan2(-IDLER.y, IDLER.x) + Math.acos((r + R) / Math.hypot(IDLER.x, IDLER.y)))
    const omega: [number, number][] = [...arc(-IDLER.x, IDLER.y, r, 90, leave), ...arc(0, 0, R, 180 + leave, 360 - leave), ...arc(IDLER.x, IDLER.y, r, 180 - leave, 90)]
    put(carriage, 'courroies', 'Tour de poulie', new THREE.Mesh(belt(omega, Z.beltX[0]), RUBBER), MOTOR.x, y, 0)
    // brins fixes : entiers, montrés jusqu'au chariot ; celui de droite est le même en miroir
    for (const side of [-1, 1]) {
      const geometry = new THREE.BufferGeometry().setAttribute('position', strand.attributes.position).setAttribute('normal', strand.attributes.normal)
      const mesh = put(group, 'courroies', 'Brin', new THREE.Mesh(geometry, RUBBER), side < 0 ? first : last, y + BELT_Y, between(Z.beltX))
      mesh.scale.x = -side
      strips.push({ side, geometry })
      // sur les deux rainures du rail : deux vis, elle ne peut pas pivoter
      const x0 = side < 0 ? first : last
      if (side > 0) put(group, 'courroies', 'Attache', plank(16, BELT_Y + 23, 12), x0, y + (BELT_Y - 11) / 2, 26)
      else {
        // à gauche elle s'élargit pour porter la butée, une plaque debout crantée dedans, loin des vis et de la courroie
        const k = id === 'chariot-haut' ? 1 : -1
        const outline = k > 0 ? [[-8, -17], [8, -17], [8, 22.5], [18.1, 22.5], [18.1, 44], [-8, 44]] : [[-8, -44], [18.1, -44], [18.1, -22.5], [8, -22.5], [8, BELT_Y + 6], [-8, BELT_Y + 6]]
        const [a, b] = [CONTACT_Y - 6, CONTACT_Y + 6].map((v) => k * v)
        put(group, 'courroies', 'Attache de la butée', cutOut(outline, 12, [[[9, a], [15, a], [15, b], [9, b]]]), x0, y, 26)
        const c = k * CONTACT_Y
        put(group, 'courroies', 'Butée', upright3([[20, c - 6], [32, c - 6], [32, c - 9.5], [48, c - 9.5], [48, c + 9.5], [32, c + 9.5], [32, c + 6], [20, c + 6]], 6), x0 + 12, y)
      }
      unit('fixations', 'Vis d’une attache de courroie', () => {
        for (const row of [-10, 10]) bolt(group, [side < 0 ? first : last, y + row, 32], [0, 0, 1], 16, 12, 'T', { flat: true })
      })
    }
    // le montant : quatre vis par l'arrière dans ses deux rainures, et une équerre de chaque côté
    unit('fixations', id === 'chariot-haut' ? 'Montant sur le chariot du haut' : 'Montant sur le chariot du bas', () => {
      for (const x of [-10, 10]) for (const d of [-30, 34]) bolt(carriage, [x, y + d, Z.plateX[0]], [0, 0, -1], 12, 7.2, 'T', { washer: true })
      for (const [side, d] of [[-1, id === 'chariot-haut' ? -35 : 35], [1, id === 'chariot-haut' ? -30 : -10]] as const) {
        bracket(side, y + d, Z.plateX[1], 1)
        bolt(carriage, [side * 30, y + d, Z.plateX[1] + 3], [0, 0, 1], 16, 9, 'freiné')
      }
    })
    // contact vissé sur une planche debout, crantée dans la plaque ; sa lame touche la butée en bout de course
    const at = side * CONTACT_Y
    put(carriage, 'contacts', id === 'chariot-haut' ? 'Support du contact du haut' : 'Support du contact du bas', upright3([[Z.plateX[0], at - 6], [Z.plateX[1], at - 6], [Z.plateX[1], at - 14], [46, at - 14], [46, at + 14], [Z.plateX[1], at + 14], [Z.plateX[1], at + 6], [Z.plateX[0], at + 6]], 6), CONTACT.x + 3, y)
    contactBoard(carriage, id === 'chariot-haut' ? 'Contact du haut' : 'Contact du bas', [-1, 0, 0], CONTACT.x, y + at, CONTACT.z)
  }

  // ---- courroie du feutre, en boucle ----
  put(carriage, 'courroie-feutre', 'Boucle', new THREE.Mesh(belt([...arc(0, l.belt.top, R, 180, 360), ...arc(0, l.belt.bottom, R, 0, 180), [-R, l.belt.top]], Z.beltY[0]), RUBBER))
  put(carriage, 'courroie-feutre', 'Renvoi', idler(), 0, l.belt.top, between(Z.beltY))
  put(carriage, 'courroie-feutre', 'Axe du renvoi', rod(1.5, 35, MAT.steel), 0, l.belt.top, 54.5)
  put(carriage, 'moteur-feutre', 'Poulie', gear(), 0, l.belt.bottom, between(Z.beltY))
  put(carriage, 'moteur-feutre', 'Support', plank(46, 104, 3, [[0, 22, 11.2]]), 0, l.belt.bottom - 22, MOTOR.frontPen - 1.5)
  // au droit des deux rainures du montant ; tubes de 7 mm, la courroie passe entre eux
  for (const [x, y] of [[-10, -66], [10, -66], [-10, -40], [10, -40]]) {
    put(carriage, 'moteur-feutre', 'Entretoise', rod(3.5, 14, MAT.steel), x, l.belt.bottom + y, 64)
    unit('fixations', 'Vis du support du moteur du feutre', () => bolt(carriage, [x, l.belt.bottom + y, 74], [0, 0, 1], 20, 17, 'T'))
  }
  put(carriage, 'moteur-feutre', 'Moteur', motor(), 0, l.belt.bottom, MOTOR.frontPen)

  // ---- carte et ses trois pilotes ----
  const boardY = l.wall.height - 95
  /** Potence du câble du servo, et bras entre lesquels les câbles montent. */
  const HANG = { x: HOLDER.x + 30, y: 44, z: 142 }
  const RISE = { x: 30, low: boardY + 52 }
  const floor = SHELL.back + 3
  const boardZ = floor + SHELL.lift
  const rim = boardZ + SHELL.high
  /** Hauteur (z) des câbles au-dessus de la carte, et leurs colonnes : place depuis le milieu de la carte, rayon. */
  const RUN = boardZ + 33
  const center = 1.5 * SOCKETS.motors.step
  const COLUMNS = [[SOCKETS.motors.X + center, 2.5], [SOCKETS.motors.Y1 + center, 2.5], [SOCKETS.motors.Z + center, 2.5], [24, 2], [SOCKETS.contacts.Z, 1.2], [SOCKETS.contacts.Y, 1.2], [SOCKETS.contacts.X, 1.2]] as const
  /** Plaque de contour donné, percée de rectangles [u0, v0, u1, v1] et de trous ronds [u, v, rayon]. */
  const panel = (outline: number[][], windows: number[][] = [], rounds: number[][] = []) => {
    const points = outline.map(([u, v]) => new THREE.Vector2(u, v))
    // contour dans le sens direct : sinon three.js laisse les parois des trous à l'envers
    const shape = new THREE.Shape(THREE.ShapeUtils.isClockWise(points) ? points.reverse() : points)
    shape.holes = [
      ...windows.map(([a, b, c, d]) => new THREE.Path([[a, b], [a, d], [c, d], [c, b]].map(([u, v]) => new THREE.Vector2(u, v)))),
      ...rounds.map(([u, v, r]) => new THREE.Path().absarc(u, v, r, 0, 2 * Math.PI, true)),
    ]
    return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: false, curveSegments: 20 }), [wood.face, wood.edge])
  }
  const shell = SHELL
  const [tenon, through] = [shell.back, floor]
  /** Paroi debout vers le haut ou le bas de la carte, en [x, z] ; ses bouts entrent dans les parois des côtés. */
  const across = (y: number, windows: number[][]) => {
    const [a, b] = [shell.left + 3, shell.right - 3]
    const out = [[a, through], [-34, through], [-34, tenon], [-14, tenon], [-14, through], [14, through], [14, tenon], [34, tenon], [34, through], [b, through], [b, 74], [b + 3, 74], [b + 3, 86], [b, 86], [b, rim], [a, rim], [a, 86], [a - 3, 86], [a - 3, 74], [a, 74]]
    // extrudée vers le haut du mur, puis ramenée à sa place : elle occupe y à y + 3
    const m = panel(out, windows)
    m.geometry.rotateX(Math.PI / 2)
    return put(carriage, 'coque', '', m, BOARD_X, boardY + y, 0)
  }
  /** Profondeur des peignes dans les parois. */
  const COMB = 10
  /** Paroi d'un côté, en [y, z] : crans dans le fond, encoches des deux autres parois, et deux encoches où s'enfoncent les peignes. */
  const side = (x: number) => {
    const [a, b] = [shell.top, shell.bottom]
    const slots = [...shell.combs].reverse().flatMap((y) => [[y + 3, rim], [y + 3, rim - COMB], [y, rim - COMB], [y, rim]])
    const out = [[a, through], [0, through], [0, tenon], [26, tenon], [26, through], [b, through], [b, 74], [b - 3, 74], [b - 3, 86], [b, 86], [b, rim], ...slots, [a, rim], [a, 86], [a + 3, 86], [a + 3, 74], [a, 74]]
    const m = panel(out)
    // [y, z] vers le repère three.js : u devient -y, l'épaisseur va vers la droite
    m.geometry.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0))).translate(3, 0, 0)
    return put(carriage, 'coque', '', m, BOARD_X + x, boardY, 0)
  }
  // fond : il descend sous la coque pour porter le bras des câbles
  const [w0, w1, h0, h1] = [shell.left, shell.right, shell.top, shell.bottom]
  const arm0 = RISE.x - 3 - BOARD_X
  const base = panel(
    // crans des parois du haut, de droite et de gauche : au bord, donc en encoches
    [[w0, -h0], [-34, -h0], [-34, -h0 - 3], [-14, -h0 - 3], [-14, -h0], [14, -h0], [14, -h0 - 3], [34, -h0 - 3], [34, -h0], [w1, -h0], [w1, 0], [w1 - 3, 0], [w1 - 3, -26], [w1, -26], [w1, -67], [w0, -67], [w0, -26], [w0 + 3, -26], [w0 + 3, 0], [w0, 0]],
    // ceux de la paroi du bas, et ceux du bras des câbles
    [[-34, -h1, -14, 3 - h1], [14, -h1, 34, 3 - h1], ...[[-7, -2], [2, 7]].map(([a, b]) => [arm0, boardY - RISE.low - b, arm0 + 6, boardY - RISE.low - a])],
  )
  put(carriage, 'coque', 'Fond', base, BOARD_X, boardY, shell.back)
  put(carriage, 'coque', 'Cale', plank(32, 34, 3.5), 36, boardY - 20, 58.75)
  unit('coque', 'Paroi du haut', () => across(shell.top, []))
  unit('coque', 'Paroi du bas', () => across(shell.bottom - 3, [[-31, boardZ + 0.5, -2, boardZ + 14.5], [8.5, boardZ + 0.5, 25, boardZ + 8]]))
  unit('coque', 'Paroi gauche', () => side(shell.left))
  unit('coque', 'Paroi droite', () => side(shell.right - 3))
  unit('coque', 'Appuis de la carte', () => {
    for (const [x, y] of shell.feet) put(carriage, 'coque', '', plank(10, 10, shell.lift, [[0, 0, 1.6]]), BOARD_X + x, boardY + y, floor + shell.lift / 2)
  })
  // peignes : deux planches debout, percées d'une fente par câble, qui se retirent pour sortir la carte
  for (const [y, name] of [[shell.combs[0], 'Peigne du haut'], [shell.combs[1], 'Peigne du bas']] as const) {
    const [a, b] = [shell.left, shell.right]
    const slots = COLUMNS.toReversed().flatMap(([x, r]) => [[x + r, RUN + 5], [x + r, RUN - r], [x - r, RUN - r], [x - r, RUN + 5]])
    const outline = [[a, rim - COMB], [a + 3, rim - COMB], [a + 3, rim], [b - 3, rim], [b - 3, rim - COMB], [b, rim - COMB], [b, RUN + 5], ...slots, [a, RUN + 5]]
    const m = panel(outline)
    m.userData.comb = outline
    m.geometry.rotateX(Math.PI / 2)
    put(carriage, 'coque', name, m, BOARD_X, boardY + y, 0)
  }
  /** Petite vis M3 à tête cylindrique et son écrou, tête vers soi ; `z` : sous la tête. */
  const small = (x: number, y: number, z: number, length: number, nutZ: number) => {
    put(carriage, 'fixations', '', rod(2.75, 3, MAT.black), x, y, z + 1.5)
    put(carriage, 'fixations', '', rod(1.5, length, MAT.steel), x, y, z - length / 2)
    put(carriage, 'fixations', '', new THREE.Mesh(new THREE.CylinderGeometry(3.17, 3.17, 2.4, 6).rotateX(Math.PI / 2), MAT.steel), x, y, nutZ)
  }
  unit('fixations', 'Vis de la carte', () => {
    for (const [x, y] of shell.feet) small(BOARD_X + x, boardY + y, boardZ + 1.6, 6, floor + 4.2)
  })
  // elle dépasse à droite du montant : deux équerres côte à côte, sous l'arrivée des roues du feutre
  unit('fixations', 'Équerres de la carte', () => {
    for (const y of [boardY - 29.5, boardY - 12.5]) {
      bracket(1, y, Z.mast[1], -1)
      bolt(carriage, [30, y, floor], [0, 0, 1], 16, 9.5, 'freiné', { sunk: true })
    }
  })
  const onBoard = (o: THREE.Object3D) => {
    o.position.sub(new THREE.Vector3(...CAD.board))
    return outward(new THREE.Group().add(o))
  }
  unit('carte', 'Circuit', () => {
    put(carriage, 'carte', '', module('carte', CAD.board), BOARD_X, boardY, boardZ)
    put(carriage, 'carte', '', onBoard(boardPrint()), BOARD_X, boardY, boardZ)
  })
  for (const [x, axis] of [[-36.2, 'X'], [-19.9, 'Y'], [-3.6, 'Z']] as const) put(carriage, 'carte', `Pilote ${axis}`, onBoard(driver(x)), BOARD_X, boardY, boardZ)

  // ---- chariot du feutre ----
  const front = Z.platePen[1]
  put(pen, 'chariot-feutre', 'Plaque', kitPlate(), 0, 0, between(Z.platePen))
  wheels(pen, 'chariot-feutre', PEN_WHEELS, 0, between(Z.mast), Z.platePen, (x) => x < 0)
  put(pen, 'chariot-feutre', 'Pince de courroie', plank(14, 26, 9), 8, 0, 67.5)
  // deux planches guident le feutre ; celle de derrière est vissée sur la plaque, celle de devant s'arrête avant le pignon
  const hole = (from: number): [number, number, number][] => [[HOLDER.x - from, 0, PEN.tube + 0.2]]
  const springHoles = (from: number, r: number) => [-1, 1].map((s): [number, number, number] => [HOLDER.x - from, s * COLLAR.spring, r])
  put(pen, 'chariot-feutre', 'Planche arrière', plank(57, 88, 3, [...hole(63.5), ...springHoles(63.5, 2)], CRADLE.dowels.map(([x, y]) => [x - 65, y - 1.5, x - 62, y + 1.5])), 63.5, 0, front + 1.5)
  put(pen, 'chariot-feutre', 'Planche avant', plank(31, 60, 3, [...hole(HOLDER.x), ...springHoles(HOLDER.x, 3)].map(([x, y, r]): [number, number, number] => [x, y + 5, r])), HOLDER.x, -5, GUIDE + 1.5)
  // trois entretoises en triangle autour du feutre ; celle du haut passe à droite du servo
  for (const [x, y] of [[0, -29], [-9, 18], [9, 18]]) put(pen, 'chariot-feutre', 'Entretoise', rod(3, GUIDE - front - 3, MAT.steel), HOLDER.x + x, y, (GUIDE + front + 3) / 2)
  /** Contour en [x, z], de largeur donnée : l'axe z est celui du feutre. */
  const flank = (outline: [number, number][], width: number, bore = 0) => {
    const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)))
    if (bore) shape.holes = [new THREE.Path().absarc(0, 0, bore, 0, 2 * Math.PI, true)]
    return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -width / 2).rotateX(Math.PI / 2), MAT.brass)
  }
  /** Pignon en laiton : une dent tombe pile dans un creux de la crémaillère quand le feutre est posé. Son moyeu, avec sa vis de serrage, est du côté opposé au servo. */
  const pinion = () => {
    const g = new THREE.Group()
    g.add(flank(pinionOutline(meshPhase(SLIDE.gap, HOLDER.z - SLIDE.from)), GEAR.width, GEAR.bore))
    const hub = new THREE.Mesh(new THREE.LatheGeometry([[GEAR.bore, 0], [GEAR.hub, 0], [GEAR.hub, GEAR.hubLength], [GEAR.bore, GEAR.hubLength], [GEAR.bore, 0]].map(([r, h]) => new THREE.Vector2(r, h)), 32), MAT.brass)
    hub.position.y = GEAR.width / 2
    const grub = rod(1.4, 1.5, MAT.black)
    grub.position.set(0, GEAR.width / 2 + GEAR.hubLength / 2, GEAR.hub - 0.6)
    // le moyeu du palonnier du servo, limé à 6 mm, remplit l'alésage
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(GEAR.bore, GEAR.bore, GEAR.width + GEAR.hubLength - 1, 24), MAT.white)
    horn.position.y = GEAR.hubLength / 2 - 0.5
    g.add(hub, grub, horn)
    return g
  }
  /** Crémaillère en laiton, debout, collée dans la patte de deux anneaux ; dents vers l'extérieur, le long de l'axe du feutre. */
  const rack = () => flank(rackOutline(SLIDE.gap, RACK_BACK, PINION.x - GEAR.radius), RACK.width)
  /** Anneaux collés autour du feutre, sur `d` mm. `tab` : patte percée où entre la crémaillère. */
  const rings = (d: number, tab = false) => {
    // la patte tient la crémaillère par son dos et ses flancs, sans atteindre les dents
    const [half, slot, end] = [5.5, RACK.width / 2, RACK_BACK + 7.5]
    const a = Math.asin(half / PEN.tube)
    const ring = tab ? new THREE.Shape().absarc(0, 0, PEN.tube, a, 2 * Math.PI - a, false).lineTo(end, -half).lineTo(end, -slot).lineTo(RACK_BACK, -slot).lineTo(RACK_BACK, slot).lineTo(end, slot).lineTo(end, half) : new THREE.Shape().absarc(0, 0, PEN.tube, 0, 2 * Math.PI, false)
    ring.holes.push(new THREE.Path().absarc(0, 0, PEN.radius + 0.12, 0, 2 * Math.PI, true))
    return new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: d, bevelEnabled: false, curveSegments: 40 }), [wood.face, wood.edge])
  }
  // mécanisme dessiné vers la droite, puis tourné
  const mount = new THREE.Group()
  mount.position.set(HOLDER.x, 0, 0)
  mount.rotation.z = (HOLDER.turn * Math.PI) / 2
  const slide = new THREE.Group()
  mount.add(slide)
  pen.add(mount)
  // le feutre et sa bague glissent dans les anneaux : ils ne montent qu'une fois la bague rattrapée
  const float = new THREE.Group()
  float.position.x = HOLDER.x
  pen.add(float)
  const felt = put(float, 'feutre', 'Feutre', outward(marker(COLORS[0], false)))
  felt.position.y = CAD.pen
  // feutre posé : chaque groupe d'anneaux dépasse sa planche de la course, pour y rester engagé une fois levé
  unit('feutre', 'Anneaux', () => {
    put(slide, 'feutre', '', rings(SLIDE.rings), 0, 0, SLIDE.from - SLIDE.rings)
    put(slide, 'feutre', '', rings(SLIDE.rings), 0, 0, SLIDE.from + SLIDE.gap)
  })
  unit('pignons', 'Crémaillère', () => {
    put(slide, 'pignons', '', rack(), 0, 0, SLIDE.from)
    put(slide, 'pignons', '', rings(3, true), 0, 0, SLIDE.from)
    put(slide, 'pignons', '', rings(3, true), 0, 0, SLIDE.from + SLIDE.gap - 3)
  })
  const wheel = put(mount, 'pignons', 'Pignon', pinion(), PINION.x, 0, HOLDER.z)
  put(mount, 'servo', 'Servo', module('servo', CAD.servo), CAD.servo[0], CAD.servo[2] - CAD.pen, HOLDER.z)
  /** Couche de bois à plat, de contour donné, percée aux vis de la bride. */
  const layer = (outline: readonly (readonly number[])[], z: number) => {
    const points = outline.map(([x, y]) => new THREE.Vector2(x, -y))
    const shape = new THREE.Shape(THREE.ShapeUtils.isClockWise(points) ? points.reverse() : points)
    shape.holes = CRADLE.screws.filter(([x, y]) => outline.some((p) => p[1] < y) && outline.some((p) => p[1] > y) && outline.some((p) => p[0] < x) && outline.some((p) => p[0] > x)).map(([x, y]) => new THREE.Path().absarc(x, -y, 1.6, 0, 2 * Math.PI, true))
    if (outline.some((p) => p[1] < -43)) shape.holes.push(...CRADLE.dowels.map(([x, y]) => new THREE.Path(square(x, y).map(([u, v]) => new THREE.Vector2(u, -v)))))
    const m = put(pen, 'chariot-feutre', '', new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: false, curveSegments: 20 }), [wood.face, wood.edge]), 0, 0, z)
    m.userData.outline = outline
  }
  unit('chariot-feutre', 'Berceau du servo', () => {
    for (const i of [0, 1]) layer(CRADLE.base, CRADLE.from + 3 * i)
    CRADLE.pocket.forEach((pieces, i) => pieces.forEach((o) => layer(o, CRADLE.from + 6 + 3 * i)))
  })
  unit('chariot-feutre', 'Goujons du berceau', () => {
    for (const [x, y] of CRADLE.dowels) dowel(pen, 'chariot-feutre', x, y, front, CRADLE.from + 12)
  })
  // la bride appuie sur le servo ; ses têtes de vis sont noyées, la planche avant passe juste devant
  const strapZ = HOLDER.z + 6.2
  unit('chariot-feutre', 'Bride du servo', () => {
    layer(CRADLE.strap, strapZ)
    for (const [x, y] of CRADLE.screws) {
      put(pen, 'chariot-feutre', '', rod(2.5, strapZ - CRADLE.from - 12, MAT.steel), x, y, (strapZ + CRADLE.from + 12) / 2)
      put(pen, 'chariot-feutre', '', rod(1.5, 19.9, MAT.steel), x, y, strapZ + 3 - 10)
      put(pen, 'chariot-feutre', '', rod(2.8, 0.4, MAT.steel), x, y, strapZ + 2.9)
    }
  })
  unit('ressorts', 'Bague', () => {
    const outline = new THREE.Shape([[-14, -7], [-6, -13], [-5, -21], [5, -21], [6, -13], [12, -7], [12, 7], [6, 13], [5, 21], [-5, 21], [-6, 13], [-14, 7]].map(([x, y]) => new THREE.Vector2(x, y)))
    outline.holes = [new THREE.Path().absarc(0, 0, PEN.radius + 0.12, 0, 2 * Math.PI, true), ...[-1, 1].map((s) => new THREE.Path().absarc(0, s * COLLAR.spring, 2.6, 0, 2 * Math.PI, true)), ...[-6.5, 6.5].map((y) => new THREE.Path(square(-10.5, y).map(([u, v]) => new THREE.Vector2(u, v))))]
    // trois couches de 3 mm : l'écrou est pris dans celle du milieu
    for (let i = 0; i < 3; i++) put(float, 'ressorts', '', new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 3, bevelEnabled: false, curveSegments: 40 }), [wood.face, wood.edge]), 0, 0, COLLAR.from + 3 * i)
    const z = COLLAR.from + COLLAR.depth / 2
    put(float, 'ressorts', '', rod(1.5, 12, MAT.steel), -14.4, 0, z).rotation.y = Math.PI / 2
    // vis à main : tête cannelée de 13 mm
    const knob = new THREE.Shape(Array.from({ length: 72 }, (_, i) => {
      const [r, t] = [i % 4 < 2 ? 6.5 : 6, (i / 36) * Math.PI]
      return new THREE.Vector2(r * Math.cos(t), r * Math.sin(t))
    }))
    put(float, 'ressorts', '', new THREE.Mesh(new THREE.ExtrudeGeometry(knob, { depth: 7, bevelEnabled: false }).rotateY(-Math.PI / 2), MAT.black), -17, 0, z)
    for (const y of [-6.5, 6.5]) dowel(float, 'ressorts', -10.5, y, COLLAR.from, COLLAR.from + COLLAR.depth)
  })
  /** Ressort de traction, de la planche arrière à la bague : 1 mm de long, étiré ensuite. */
  const coil = new THREE.TubeGeometry(new Helix(), TURNS * 14, 0.28, 6)
  /** Diamètre d'une boucle du ressort, et de quoi va la goupille arrière au ressort : une boucle de cordelette, qui règle la force. */
  const LOOP = 3.2
  const WOUND = SPRING.posed - 2 * LOOP
  const [rearPin, frontPin] = [front - 0.7, COLLAR.from + COLLAR.depth + 0.7]
  const hook = frontPin - SPRING.posed
  const springs = [-1, 1].map((s) => {
    const y = s * COLLAR.spring
    const loop = () => new THREE.Mesh(new THREE.TorusGeometry(LOOP / 2, 0.25, 8, 20).rotateY(Math.PI / 2), MAT.black)
    let body!: THREE.Mesh
    unit('ressorts', s < 0 ? 'Ressort du haut' : 'Ressort du bas', () => {
      // retenus par une goupille derrière la plaque et une devant la bague
      put(pen, 'ressorts', '', rod(0.7, 9, MAT.steel), HOLDER.x, y, rearPin).rotation.y = Math.PI / 2
      put(float, 'ressorts', '', rod(0.7, 9, MAT.steel), 0, y, frontPin).rotation.y = Math.PI / 2
      put(pen, 'ressorts', '', rod(0.8, hook + 1 - rearPin, MAT.cord), HOLDER.x, y, (hook + 1 + rearPin) / 2)
      put(pen, 'ressorts', '', loop(), HOLDER.x, y, hook + LOOP / 2)
      body = put(pen, 'ressorts', '', new THREE.Mesh(coil, MAT.black), HOLDER.x, y, hook + LOOP)
      put(float, 'ressorts', '', loop(), 0, y, frontPin - LOOP / 2)
    })
    return { body }
  })
  // retenues une fois pour toutes : la mise en orange change la matière des pièces
  const inks: THREE.MeshStandardMaterial[] = []
  felt.traverse((o) => {
    // le corps est blanc : seuls la pointe et les bagues prennent la couleur
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial && o.material.name === 'encre') inks.push(o.material)
  })
  /** Couleur du feutre en place. */
  const paint = (color: string) => inks.forEach((m) => m.color.set(color))

  // ---- contrepoids ----
  unit('contrepoids', 'Poids', () => {
    put(weight, 'contrepoids', '', new THREE.Mesh(new THREE.CylinderGeometry(WEIGHT.radius, WEIGHT.radius, WEIGHT.length, 40), MAT.steel), 0, WEIGHT.length / 2, 0)
    eyeBolt(weight, 'contrepoids', 0, -EYE.neck, 0, 0)
  })
  /** Planche à plat : contour et trous en [x, z], autour du milieu du contrepoids ; `d` : épaisseur, en hauteur. */
  const shelf = (outline: number[][], holes: [number, number, number][], d: number) => {
    const s = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x - WEIGHT.x, z - WEIGHT.z)))
    s.holes = holes.map(([x, z, r]) => new THREE.Path().absarc(x - WEIGHT.x, z - WEIGHT.z, r, 0, 2 * Math.PI, true))
    return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, -d / 2).rotateX(Math.PI / 2), [wood.face, wood.edge])
  }
  const [left, right] = [WEIGHT.x - 15, WEIGHT.x + 15]
  for (const y of [14, 40]) put(weight, 'contrepoids', 'Planchette de guidage', shelf([[left, 57], [right, 57], [right, 102], [left, 102]], [[WEIGHT.x, WEIGHT.z, WEIGHT.radius + 0.1], [WEIGHT.x, LEAD.z, 1.4]], 6), 0, y, 0)
  const [high, low] = [l.rail.top + LEAD.top, l.rail.bottom + LEAD.bottom]
  for (const y of [high, low]) put(carriage, 'contrepoids', 'Bras du fil tendu', shelf([[-78, 37], [-75, 37], [-75, 31], [-67, 31], [-67, 37], [-64, 37], [-64, 48], [-82, 68], [-94, 68], [-94, 56]], [[WEIGHT.x, LEAD.z, 1.1]], 9), WEIGHT.x, y, WEIGHT.z)
  unit('contrepoids', 'Fil tendu et ses nœuds', () => {
    put(carriage, 'contrepoids', '', new THREE.Mesh(new THREE.CylinderGeometry(1, 1, leadLength(l) + 24, 10), MAT.cord), WEIGHT.x, (high + low) / 2, LEAD.z)
    // un nœud au-dessus du bras du haut, un sous celui du bas : trop gros pour leur trou
    for (const y of [high - 7.5, low + 7.5]) put(carriage, 'contrepoids', '', new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), MAT.cord), WEIGHT.x, y, LEAD.z)
  })

  // pièce ronde fixe : disque de fond entre deux joues, emboîtés sur les crans du bras ; la cordelette glisse dans la gorge
  const sheave = new THREE.Group()
  for (const [r, z] of [[SHEAVE.flange, -3], [SHEAVE.radius, 0], [SHEAVE.flange, 3]]) {
    const disc = new THREE.Shape().absarc(0, 0, r, 0, 2 * Math.PI, false)
    disc.holes = [new THREE.Path([[-3, -9], [-3, 9], [3, 9], [3, -9]].map(([x, y]) => new THREE.Vector2(x, y)))]
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(disc, { depth: 3, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, -1.5), [wood.face, wood.edge])
    m.position.z = z
    sheave.add(m)
  }
  put(carriage, 'renvoi', 'Pièce ronde', sheave, SHEAVE.x, SHEAVE.y, WEIGHT.z)
  const behind = WEIGHT.z - SHEAVE.depth / 2
  // bras : deux plaques debout croisées à mi-bois, crantées dans la plaque du chariot ; la grande traverse aussi les disques
  const [root0, back, tip] = [Z.plateX[1], Z.plateX[0], WEIGHT.z + SHEAVE.depth / 2]
  unit('renvoi', 'Bras de la pièce ronde', () => {
    put(carriage, 'renvoi', '', upright3([[root0, -18], [behind, -14], [behind, -9], [tip, -9], [tip, 9], [behind, 9], [behind, 14], [root0, 18], [root0, 15], [back, 15], [back, 7], [root0, 7], [root0, -7], [back, -7], [back, -15], [root0, -15]], 6), SHEAVE.x, SHEAVE.y)
    put(carriage, 'renvoi', '', shelf([[-78, root0], [-64.5, root0], [-64.5, behind], [-78, behind]], [], 6), WEIGHT.x, SHEAVE.y, WEIGHT.z)
  })
  // équerre dans un trou de la plaque du commerce ; l'anneau se règle en hauteur entre deux écrous, pile sous le brin
  unit('renvoi', 'Équerre et anneau du chariot', () => {
    const [x, hole] = [-49.85, -20.32]
    const corner = hole + 11.5
    angle(pen, 'renvoi', [0, 0, 1], [0, 1, 0], x, corner, Z.platePen[1])
    bolt(pen, [x, hole, Z.platePen[1] + 3], [0, 0, 1], 12, 6, 'freiné', { id: 'renvoi' })
    eyeBolt(pen, 'renvoi', x, -CORD_EYE, WEIGHT.z, EYE.thread)
    for (const y of [corner - 5, corner + 2]) put(pen, 'renvoi', '', new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 4, 6), MAT.steel), x, y, WEIGHT.z)
  })
  // cordelette : demi-tour dans la gorge, deux brins droits, un nœud à chaque bout
  const CORD = 1
  current = newUnit('renvoi', 'Cordelette')
  put(carriage, 'renvoi', '', new THREE.Mesh(new THREE.TorusGeometry(SHEAVE.radius + CORD, CORD, 10, 48, Math.PI), MAT.cord), SHEAVE.x, SHEAVE.y, WEIGHT.z)
  const cord = [1, -1].map((s) => put(carriage, 'renvoi', '', new THREE.Mesh(new THREE.CylinderGeometry(CORD, CORD, 1, 10), MAT.cord), SHEAVE.x + s * (SHEAVE.radius + CORD), 0, WEIGHT.z))
  const knots = [1, -1].map((s) => put(carriage, 'renvoi', '', new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 9, 12), MAT.cord), SHEAVE.x + s * (SHEAVE.radius + CORD), 0, WEIGHT.z))
  current = null

  // ---- contact du haut, prise et câbles ----
  // sous une planchette, tenue par une équerre au côté droit du montant ; le haut de la plaque du feutre vient pousser sa lame
  const penContact = l.travel.y - PEN_PLATE.height / 2 - SWITCH.high - 3
  unit('contacts', 'Support du contact du feutre', () => {
    put(carriage, 'contacts', '', shelf([[22, 39], [56, 39], [56, 84], [22, 84]], [], 6), WEIGHT.x, penContact - 3, WEIGHT.z)
    angle(carriage, 'contacts', [1, 0, 0], [0, 1, 0], 20, penContact - 6, between(Z.mast))
    bolt(carriage, [23, penContact - 17.5, between(Z.mast)], [1, 0, 0], 8, 3, 'T')
    bolt(carriage, [31.5, penContact - 9, between(Z.mast)], [0, 1, 0], 20, 11.4, 'freiné', { washer: true })
  })
  contactBoard(carriage, 'Contact du feutre', [0, -1, 0], 41.2, penContact, 73.5)
  const [plugX, plugY] = [l.wall.width + OUTLET.x, l.wall.height - OUTLET.height]
  put(group, 'cables', 'Prise de courant', box(80, 80, 8, MAT.white), plugX, plugY, 4)
  put(group, 'cables', 'Chargeur', box(34, 34, 40, MAT.black), plugX, plugY, 28)
  /** Câble de rayon `r` passant par ces points, plié au rayon `bend`. */
  const tube = (way: number[][], r: number, bend = 14) => {
    const curve = new RoundedLine(way, bend)
    return new THREE.TubeGeometry(curve, curve.pts.length - 1, r, 12)
  }
  /** Gaine d'un câble ; `cable` : son nom, le même pour ses morceaux. Le contrôle des contacts s'en sert. */
  const sheath = (parent: THREE.Object3D, cable: string, r: number, way: number[][], bend = 14) => {
    const m = put(parent, 'cables', '', new THREE.Mesh(way.length ? tube(way, r, bend) : new THREE.BufferGeometry(), MAT.black))
    m.userData.cable = { name: cable, radius: r }
    return m
  }
  /** Fils qui sortent de la gaine en `end` et vont chacun à sa broche ; `out` : de quel côté ils quittent la prise. */
  const strands = (parent: THREE.Object3D, matters: readonly string[], pins: number[][], end: number[], out: number[]) =>
    pins.forEach((pin, i) => put(parent, 'cables', '', new THREE.Mesh(tube([pin, pin.map((v, k) => v + out[k]), end], 0.6, 5), material(matters[i]))))
  /** Fiche. */
  const fitPlug = (parent: THREE.Object3D, w: number, h: number, d: number, matter: string, x: number, y: number, z: number) => put(parent, 'cables', '', box(w, h, d, material(matter)), x, y, z)
  const COILS = ['plastique-noir', 'fil-vert', 'fil-rouge', 'fil-bleu']
  const PAIR = ['fil-bleu', 'plastique-noir']
  const SERVO = ['fil-orange', 'fil-rouge', 'fil-brun']
  /** Du circuit au dessus d'une fiche, et au départ de la gaine (z). */
  const [PLUG_Z, GRIP_Z] = [boardZ + 11.5, boardZ + 26]
  /** Fiche d'un moteur sur la carte ; rend le départ de la gaine. */
  const motorPlug = (socket: 'X' | 'Y1' | 'Z') => {
    const { y, step, [socket]: x0 } = SOCKETS.motors
    const [x, py] = [BOARD_X + x0 + 1.5 * step, boardY + y]
    fitPlug(carriage, 10.2, 4.4, 8.5, 'plastique-blanc', x, py, PLUG_Z - 4.25)
    strands(carriage, COILS, [0, 1, 2, 3].map((i) => [BOARD_X + x0 + i * step, py, PLUG_Z - 0.3]), [x, py, GRIP_Z], [0, 0, 5])
    return [x, py, GRIP_Z]
  }
  /** Prise d'un moteur, `side` : 1 vers le sol, -1 vers le plafond ; rend le départ de la gaine. */
  const motorEnd = (x: number, y: number, face: number, side: 1 | -1) => {
    const z = face + 18.2
    fitPlug(carriage, 13.6, 5, 3.6, 'plastique-blanc', x, y + side * 26.6, z)
    const end = [x, y + side * 40, z]
    strands(carriage, COILS, [-2, -0.7, 0.7, 2].map((k) => [x + k * 2.4, y + side * 28.5, z]), end, [0, side * 3, 0])
    return end
  }
  /** Fiche d'un contact sur la carte ; rend le départ de la gaine. */
  const contactPlug = (socket: 'X' | 'Y' | 'Z') => {
    const x = BOARD_X + SOCKETS.contacts[socket]
    const [signal, ground] = [boardY + SOCKETS.contacts.signal, boardY + SOCKETS.contacts.ground]
    fitPlug(carriage, 4.4, 7.6, 8.5, 'plastique-blanc', x, ground, PLUG_Z - 4.25)
    strands(carriage, PAIR, [[x, signal, PLUG_Z - 0.3], [x, ground, PLUG_Z - 0.3]], [x, ground, GRIP_Z], [0, 0, 5])
    return [x, ground, GRIP_Z]
  }
  current = newUnit('cables', 'Câble d’alimentation → POWER')
  const power = sheath(group, 'alimentation', 2.2, [])
  const [jackX, jackY, jackZ] = [BOARD_X + SOCKETS.power[0], boardY + SOCKETS.power[1], boardZ + 6.7]
  put(carriage, 'cables', '', new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 14, 28), MAT.black), jackX, jackY + 6.5, jackZ)
  current = null
  // les deux câbles qui montent sont tendus devant tout le reste, entre un bras en bas et un en haut ; celui du servo pend ensuite à la potence
  put(carriage, 'montant', 'Potence du câble', plank(129, 20, 6, [], [HANG.x - 3, RISE.x].flatMap((x) => [[-7, -2], [2, 7]].map(([a, b]) => [x - 47.5, a, x - 41.5, b]))), 44.5, 40, 60)
  unit('fixations', 'Vis de la potence', () => {
    for (const x of [-10, 10]) bolt(carriage, [x, 40, 63], [0, 0, 1], 12, 7.2, 'T', { washer: true })
  })
  const arm = () => upright3([[63, -10], [HANG.z - 4, -5], [HANG.z + 4, 0], [HANG.z, 6], [63, 10], [63, 7], [57, 7], [57, 2], [63, 2], [63, -2], [57, -2], [57, -7], [63, -7]], 6)
  put(carriage, 'montant', 'Bras de la potence', arm(), HANG.x - 3, 40)
  put(carriage, 'montant', 'Bras du haut des câbles', arm(), RISE.x, 40)
  put(carriage, 'coque', 'Bras du bas des câbles', upright3([[63.5, -10], [HANG.z, -6], [HANG.z + 4, 0], [HANG.z - 4, 5], [63.5, 10], [63.5, 7], [60.5, 7], [60.5, 2], [63.5, 2], [63.5, -2], [60.5, -2], [60.5, -7], [63.5, -7]], 6), RISE.x, RISE.low)
  const foot = RISE.low
  const Z1 = HANG.z
  /** De la prise à travers les deux peignes, tout droit, jusqu'à `y` sous la carte ; `z` : hauteur à laquelle le câble tourne ensuite. */
  const straight = ([x, y]: number[], to: number, z = RUN) => [[x, y, RUN], [x, boardY + to, RUN], ...(z === RUN ? [] : [[x, boardY + to, z]])]
  unit('cables', 'Câble du moteur du haut → X-Motor', () => {
    const x = RISE.x - 6
    const from = motorPlug('X')
    const end = motorEnd(MOTOR.x, l.rail.top, MOTOR.front, -1)
    sheath(carriage, 'moteur du haut', 2.5, [from, ...straight(from, 66), [x, boardY + 66, RUN], [x, boardY + 66, Z1], [x, 32, Z1], [x, 22, 80], [end[0], 22, 80], [end[0], 22, end[2]], end])
  })
  unit('cables', 'Câble du moteur du bas → Z-Motor', () => {
    const from = motorPlug('Z')
    const end = motorEnd(MOTOR.x, l.rail.bottom, MOTOR.front, 1)
    sheath(carriage, 'moteur du bas', 2.5, [from, ...straight(from, 80), [end[0], boardY + 80, RUN], [end[0], boardY + 80, end[2]], end])
  })
  unit('cables', 'Câble du moteur du feutre → Y1', () => {
    const from = motorPlug('Y1')
    const end = motorEnd(0, l.belt.bottom, MOTOR.frontPen, 1)
    sheath(carriage, 'moteur du feutre', 2.5, [from, ...straight(from, 73), [end[0], boardY + 73, RUN], [end[0], boardY + 73, end[2]], end])
  })
  unit('cables', 'Câble du contact du haut → prise X', () => {
    const [from, y] = [contactPlug('X'), l.rail.top + CONTACT_Y]
    const x = CONTACT.x - 4.5
    strands(carriage, PAIR, [[x, y - 2.5, 55], [x, y + 2.5, 55]], [x, y, 63], [0, 0, 3])
    sheath(carriage, 'contact du haut', 1.2, [from, ...straight(from, 73, RUN + 10), [19, boardY + 73, RUN + 10], [19, boardY + 73, Z1], [19, 31, Z1], [19, 31, 73], [-58, 31, 73], [-58, 85, 73], [-66.5, 85, 73], [-66.5, 95, 69], [-66.5, y, 69], [x, y, 69], [x, y, 63]])
  })
  unit('cables', 'Câble du contact du bas → prise Z', () => {
    const [from, y] = [contactPlug('Z'), l.rail.bottom - CONTACT_Y]
    const x = CONTACT.x - 4.5
    strands(carriage, PAIR, [[x, y - 2.5, 55], [x, y + 2.5, 55]], [x, y, 63], [0, 0, 3])
    sheath(carriage, 'contact du bas', 1.2, [from, ...straight(from, 80, RUN + 10), [-66.5, boardY + 80, RUN + 10], [-66.5, boardY + 80, 69], [-66.5, y, 69], [x, y, 69], [x, y, 63]])
  })
  unit('cables', 'Câble du contact du feutre → prise Y', () => {
    const [from, y] = [contactPlug('Y'), penContact + 4.5]
    strands(carriage, PAIR, [[38.7, y, 87], [43.7, y, 87]], [41.2, y, 95], [0, 0, 3])
    sheath(carriage, 'contact du feutre', 1.2, [from, ...straight(from, 45, RUN + 18), [41.2, boardY + 45, RUN + 18], [41.2, boardY + 45, 134], [41.2, 31, 134], [41.2, 31, 103], [41.2, y, 103], [41.2, y, 95]])
  })
  // le servo : montée tendue, boucle qui pend, puis le tour du feutre jusqu'au servo
  current = newUnit('cables', 'Câble du servo → TTL S et Probe')
  {
    const x = RISE.x + 6
    const pins = SOCKETS.servo.map(([px, py]) => [BOARD_X + px, boardY + py, boardZ + 16.5])
    for (const [px, py] of pins) fitPlug(carriage, 2.4, 2.4, 14, 'plastique-noir', px, py, boardZ + 9.5)
    const from = [BOARD_X + 24, boardY - 26, GRIP_Z]
    strands(carriage, SERVO, pins, from, [0, 0, 5])
    sheath(carriage, 'servo', 2, [from, ...straight(from, 52, RUN + 10), [x, foot, RUN + 10], [x, foot, Z1], [x, 32, Z1], [HANG.x + 4, 32, Z1], [HANG.x + 4, HANG.y + 20, Z1]])
    const exit = [HOLDER.x - 37.7, -30.2]
    sheath(pen, 'servo', 2, [[HOLDER.x + 10, 60, 116], [HOLDER.x + 16.5, 34, 113], [HOLDER.x + 16.5, exit[1], 113], [30, exit[1], 113], [30, exit[1], 100]])
    strands(pen, SERVO, [1.15, 0, -1.15].map((d) => [exit[0], exit[1], HOLDER.z + d]), [30, exit[1], 100], [-3, 0, 0])
  }
  const servo = sheath(carriage, 'servo', 2, [])
  current = null
  const loop = l.travel.y + l.travel.height + 140 - HANG.y

  /** Met la machine en place : milieu du chariot du feutre en (cx, y), et de combien le feutre est levé. `surface` : hauteur du mur sous la pointe, bosse (+) ou creux (-). */
  const move = (cx: number, y: number, lift: number, surface = 0) => {
    carriage.position.x = cx
    pen.position.y = -y
    slide.position.z = lift
    // la pointe s'appuie sur le mur ; levée, la bague est rattrapée et la tient au-dessus
    const up = Math.max(surface, lift - PEN.slack)
    float.position.z = up
    for (const { body } of springs) body.scale.z = WOUND + up
    wheel.rotation.y = pinionTurn(lift)
    const top = weightTop(l, y)
    weight.position.set(WEIGHT.x, -top, WEIGHT.z)
    ;[y - CORD_EYE - 6, top - EYE.neck - 6].forEach((end, i) => {
      cord[i].scale.y = end - SHEAVE.y
      cord[i].position.y = -(end + SHEAVE.y) / 2
      knots[i].position.y = -(end - 5)
    })
    for (const { geometry, side } of strips) {
      const inner = cx + MOTOR.x + side * IDLER.x
      geometry.setDrawRange(0, beltVertices(Math.max(0, side < 0 ? inner - first : last - inner)))
    }
    const [from, to, floor] = [plugX, cx + jackX, l.wall.height - 22]
    power.geometry.dispose()
    power.geometry = tube([[from, plugY + 17, 34], [from, plugY + 60, 34], [from, floor, jackZ], [to, floor, jackZ], [to, jackY + 12, jackZ]], 2.2, 30)
    // boucle pendue : deux brins droits et un demi-tour en bas ; elle finit à droite du feutre
    const [outer, inner, end] = [HANG.x + 4, HOLDER.x + 10, y + 85]
    const bottom = (HANG.y + end + loop) / 2
    servo.geometry.dispose()
    servo.geometry = tube([[outer, HANG.y + 20, HANG.z], [outer, bottom, HANG.z], [inner, bottom, HANG.z], [inner, end, HANG.z], [inner, y + 72, 119], [inner, y + 60, 116]], 2, (outer - inner) / 2)
  }

  const meshesOf = (id: string) => meshes.filter((m) => m.part === id).map((m) => m.mesh)
  /** Où regarder pour voir une pièce de près : une boîte par endroit, de haut en bas puis de gauche à droite. */
  const locate = (id: string): THREE.Box3[] => {
    group.updateMatrixWorld(true)
    const spots: THREE.Box3[] = []
    for (const mesh of meshesOf(id)) {
      const b = new THREE.Box3().setFromObject(mesh)
      if (b.isEmpty()) continue
      // ce qui se touche presque se regarde ensemble
      for (let i = spots.length - 1; i >= 0; i--) if (spots[i].clone().expandByScalar(30).intersectsBox(b)) b.union(spots.splice(i, 1)[0])
      spots.push(b)
    }
    return spots.sort((a, b) => (Math.abs(a.max.y - b.max.y) > 30 ? b.max.y - a.max.y : a.min.x - b.min.x))
  }
  /** Ne montre que ce qui n'est caché ni avec sa pièce, ni pour lui-même. */
  const hide = (hiddenParts: Set<string>, hiddenUnits: Set<string>) => {
    for (const { mesh, part, unit: key } of meshes) mesh.visible = !hiddenParts.has(part) && !hiddenUnits.has(key)
  }
  const dispose = () => group.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose())
  return { group, carriage, pen, weight, paint, move, locate, meshesOf, hide, dispose }
}
export type Machine = ReturnType<typeof createMachine>
