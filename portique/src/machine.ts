import * as THREE from 'three'
import type { TakeModule } from '#lib/cad/read'
import { BOARD, PULLEY } from '#lib/hardware'
import { beltStrip, beltVertices, boardPrint, driver, marker, material, outward, pulley, RUBBER, woodMaterials } from '#lib/three'
import { nb } from '#lib/ui'
import { COLORS } from './calc/colors.ts'
import { beltCuts, BOARD_X, CARRIAGE, CROSS, HOLE, holeCount, JOINER, joinerCount, jointsOf, lengths, MOTOR, OUTLET, PEN, PENS, PEN_PLATE, SHEAVE, SPLINT, WEIGHT, wallHoles, weightTop, WHEEL, Z, type Layout } from './calc/layout.ts'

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
export const partsOf = (l: Layout): Part[] => [
  { id: 'rail-haut', group: 'Profilés', label: 'Rail du haut', info: `Profilé V 20 × 40, ${nb(l.rail.length)} mm, en ${lengths(l).top.length} morceaux bout à bout. Vissé dans le mur, il porte tout le poids.` },
  { id: 'rail-bas', group: 'Profilés', label: 'Rail du bas', info: `Même profilé, même longueur, axe à ${nb(l.wall.height - l.rail.bottom)} mm du sol. Il guide le bas du montant : sans lui, 1 mm de jeu en haut donnerait plusieurs centimètres en bas.` },
  { id: 'montant', group: 'Profilés', label: 'Montant', info: `Le même profilé, debout, ${nb(l.mast.length)} mm. Il roule de gauche à droite, tenu par les deux rails.` },
  { id: 'raccords', group: 'Profilés', label: 'Raccords des barres', info: `${joinerCount(l)} raccords d’acier de ${JOINER.length} mm, deux par joint, glissés dans les rainures de face et bloqués par 4 petites vis. Jamais dans les rainures où passent les roues.` },
  { id: 'vis-mur', group: 'Profilés', label: 'Vis du mur', info: `${holeCount(l)} vis de ${HOLE.through - 0.5} × ${HOLE.screw} mm avec leurs chevilles. La tête se cache au fond de la rainure : la courroie et la poulie passent juste devant.` },
  { id: 'eclisse', group: 'Profilés', label: 'Plaques derrière le montant', info: 'Bois de 9 mm : 3 couches de 3 mm collées, ou du contreplaqué épais. Une par joint. Elle raidit le montant, que le mur ne soutient pas : aussi raide que 3 mm d’acier.' },
  { id: 'chariot-haut', group: 'Chariots', label: 'Chariot du haut', info: 'Plaque de bois de 6 mm (2 couches de 3 mm, ou du contreplaqué épais) et 4 roues, qui roulent dans les rainures du rail. Le montant y est suspendu.' },
  { id: 'chariot-bas', group: 'Chariots', label: 'Chariot du bas', info: 'Le même. Il porte aussi le moteur du feutre et la carte.' },
  { id: 'chariot-feutre', group: 'Chariots', label: 'Chariot des feutres', info: 'Plaque en alu du kit de roues (127 × 88 × 3 mm, comprise dans l’achat) et 4 roues, qui montent et descendent le long du montant. Deux planches de 3 mm guident les quatre tubes.' },
  { id: 'moteur-haut', group: 'Moteurs et courroies', label: 'Moteur du montant, haut', info: 'NEMA 17, prise X-Motor. Il avance avec le chariot, le long d’une courroie qui ne bouge pas.' },
  { id: 'moteur-bas', group: 'Moteurs et courroies', label: 'Moteur du montant, bas', info: 'NEMA 17, prise Z-Motor. Il tourne avec celui du haut, pour que le montant reste droit.' },
  { id: 'moteur-feutre', group: 'Moteurs et courroies', label: 'Moteur du feutre', info: 'NEMA 17, prise Y1. En bas, près de la carte : ses fils sont courts et le montant reste léger.' },
  { id: 'courroies', group: 'Moteurs et courroies', label: 'Courroies des rails', info: `GT2 de 6 mm, une par rail, ${nb(beltCuts(l).rail)} mm. Fixées aux deux bouts : c’est le moteur qui grimpe dessus.` },
  { id: 'courroie-feutre', group: 'Moteurs et courroies', label: 'Courroie du feutre', info: `GT2 de 6 mm en boucle le long du montant, ${nb(beltCuts(l).mast)} mm. Le chariot du feutre est pincé sur un seul des deux brins.` },
  { id: 'feutre', group: 'Chariots', label: 'Feutres', info: 'Quatre, en croix, chacun dans son tube comme sur la V1. Un élastique pousse le feutre vers le mur dans son tube, pour suivre les bosses. Un seul est posé à la fois.' },
  { id: 'pignons', group: 'Chariots', label: 'Pignons et crémaillères', info: 'Le système de la V1 : le servo fait tourner un pignon, qui fait glisser la crémaillère collée au tube. Course de 5 mm.' },
  { id: 'servo', group: 'Électronique', label: 'Servos', info: 'Quatre, un par feutre, disposés en moulin autour de la croix. Signaux sur la prise EXP1, 5 V par un module à part.' },
  { id: 'contrepoids', group: 'Chariots', label: 'Contrepoids', info: `Acier rond de 25 mm, long de ${WEIGHT.length} mm, environ 500 g : le poids du chariot des feutres. Il monte quand le feutre descend. Courant coupé, rien ne tombe.` },
  { id: 'carte', group: 'Électronique', label: 'Carte MKS DLC32', info: 'Avec ses 3 pilotes, à portée de main. Dessous, le module qui fabrique le 5 V des servos. Le tout voyage avec le montant.' },
  { id: 'cables', group: 'Électronique', label: 'Câbles', info: 'Alimentation par le sol. Le câble des servos monte derrière le montant, passe au-dessus, puis pend devant, accroché à une potence : il ne frotte ni le mur, ni les rails.' },
  { id: 'contacts', group: 'Électronique', label: 'Contacts de fin de course', info: 'Trois : un par rail, à gauche, et un en haut du montant. La machine y trouve son zéro, et y redresse le montant.' },
]

const wood = woodMaterials()
const MAT = {
  alu: material('alu'),
  steel: material('acier'),
  black: material('plastique-noir'),
  white: material('plastique-blanc'),
  wheel: new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.45 }),
}

/** Section du profilé V 20 × 40 : rainures en V sur les quatre faces (forme simplifiée). `cut` : rainure de face (-1 ou 1) dont les lèvres sont percées pour une vis. */
const section = (cut = 0) => {
  const slot = [[-4.6, 0], [-3.1, 1.6], [-5.5, 1.6], [-5.5, 2.6], [-2.9, 5.9], [2.9, 5.9], [5.5, 2.6], [5.5, 1.6], [3.1, 1.6], [4.6, 0]]
  const r = HOLE.head / 2
  const open = [[-r, 0], [-r, 2.6], [-2.9, 5.9], [2.9, 5.9], [r, 2.6], [r, 0]]
  const pts: THREE.Vector2[] = []
  /** Un côté : coin de départ, direction, vers l'intérieur, places des rainures. */
  const side = (x: number, y: number, [tx, ty]: number[], [nx, ny]: number[], at: number[]) => {
    pts.push(new THREE.Vector2(x, y))
    for (const a of at) for (const [s, d] of cut && y === 10 && x === 20 && a === 20 - cut * 10 ? open : slot) pts.push(new THREE.Vector2(x + tx * (a + s) + nx * d, y + ty * (a + s) + ny * d))
  }
  side(-20, -10, [1, 0], [0, 1], [10, 30])
  side(20, -10, [0, 1], [-1, 0], [10])
  side(20, 10, [-1, 0], [0, -1], [10, 30])
  side(-20, 10, [0, -1], [1, 0], [10])
  const shape = new THREE.Shape(pts)
  for (const x of [-10, 10]) shape.holes.push(new THREE.Path().absarc(x, 0, 2.1, 0, 2 * Math.PI, true))
  shape.holes.push(new THREE.Path([[-3, -6], [-3, 6], [3, 6], [3, -6]].map(([x, y]) => new THREE.Vector2(x, y))))
  return shape
}

/** Roue en V, axe vers soi. */
const wheelGeometry = () => {
  const w = WHEEL.width / 2
  return new THREE.LatheGeometry([[5, -w], [10, -w], [WHEEL.radius, -2.9], [WHEEL.radius, 2.9], [10, w], [5, w]].map(([r, y]) => new THREE.Vector2(r, y)), 32).rotateX(Math.PI / 2)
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

/** Planche avant du porte-feutres (z). */
const GUIDE = 100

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
      c.castShadow = !c.userData.print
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
  const plank = (w: number, h: number, d: number, holes: [number, number, number][] = []) => {
    const shape = new THREE.Shape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => new THREE.Vector2(x, y)))
    shape.holes = holes.map(([x, y, r]) => new THREE.Path().absarc(x, -y, r, 0, 2 * Math.PI, true))
    return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -d / 2), [wood.face, wood.edge])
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

  // ---- profilés ----
  const shape = section()
  const bar = (length: number) => new THREE.ExtrudeGeometry(shape, { depth: length - 0.8, bevelEnabled: false })
  const drilled = { [-1]: section(-1), 1: section(1) }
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
        // tronçons pleins, et un tronçon ouvert au droit de chaque trou
        const chunk = (from: number, to: number, form: THREE.Shape) =>
          put(group, id, '', new THREE.Mesh(new THREE.ExtrudeGeometry(form, { depth: to - from, bevelEnabled: false }).applyMatrix4(flat), MAT.alu), x + from, y, between(Z.rail))
        let from = 0
        for (const { at, row } of holes) {
          chunk(from, at - HOLE.head / 2, shape)
          chunk(at - HOLE.head / 2, at + HOLE.head / 2, drilled[row])
          from = at + HOLE.head / 2
        }
        chunk(from, length - 0.8, shape)
      })
      for (const { at, row } of holes)
        unit('vis-mur', 'Vis', () => {
          const bottom = Z.rail[1] - HOLE.floor
          put(group, 'vis-mur', '', rod(4.6, 3, MAT.steel), x + at, y - row * 10, bottom + 1.5)
          put(group, 'vis-mur', '', rod(1.6, 0.2, MAT.black), x + at, y - row * 10, bottom + 3.05)
          put(group, 'vis-mur', '', rod(2.5, HOLE.screw, MAT.steel), x + at, y - row * 10, bottom - HOLE.screw / 2)
        })
      x += length
    }
    for (const at of jointsOf(list)) for (const s of [-1, 1]) put(group, 'raccords', 'Raccord', joiner(false), l.rail.x + at, y + s * 10, Z.rail[1] - 2.85)
  }
  let down = l.mast.y
  for (const length of cut.mast) {
    put(carriage, 'montant', `Barre de ${nb(length)} mm`, new THREE.Mesh(bar(length).applyMatrix4(upright), MAT.alu), 0, down, between(Z.mast))
    down += length
  }
  for (const at of jointsOf(cut.mast)) {
    put(carriage, 'eclisse', 'Plaque', plank(SPLINT.width, SPLINT.length, SPLINT.depth), 0, l.mast.y + at, Z.mast[0] - SPLINT.depth / 2)
    for (const s of [-1, 1]) put(carriage, 'raccords', 'Raccord', joiner(true), s * 10, l.mast.y + at, Z.mast[1] - 2.85)
  }

  const wheels = (parent: THREE.Object3D, id: string, places: [number, number][], y: number, z: number, front: number, screw: number) => {
    const geo = wheelGeometry()
    for (const [wx, wy] of places)
      unit(id, 'Roue', () => {
        put(parent, id, '', new THREE.Mesh(geo, MAT.wheel), wx, y + wy, z)
        put(parent, id, '', rod(5, 10.4, MAT.steel), wx, y + wy, z)
        // tête côté mur
        put(parent, id, '', rod(4.7, 2.7, MAT.steel), wx, y + wy, z - 6.45)
        put(parent, id, '', rod(2.5, screw, MAT.steel), wx, y + wy, z - 5.1 + screw / 2)
        put(parent, id, '', rod(4.4, 5, MAT.steel), wx, y + wy, front + 2.5)
      })
  }

  // ---- chariots des rails, avec leur moteur qui grimpe le long de la courroie ----
  const strips: { geometry: THREE.BufferGeometry; side: number }[] = []
  const strand = belt([[0, 0], [l.rail.length, 0]], -3)
  const [first, last] = [l.rail.x + 10, l.rail.x + l.rail.length - 10]
  for (const [id, motorId, y] of [['chariot-haut', 'moteur-haut', l.rail.top], ['chariot-bas', 'moteur-bas', l.rail.bottom]] as const) {
    put(carriage, id, 'Plaque', plank(CARRIAGE.width, CARRIAGE.height, 6, [[MOTOR.x, 0, PULLEY.hubRadius + 1.5]]), 0, y, between(Z.plateX))
    wheels(carriage, id, [[-55, -30], [55, -30], [-55, 30], [55, 30]], y, between(Z.rail), Z.plateX[1], 40)
    put(carriage, id, 'Cale du moteur', plank(MOTOR.size, MOTOR.size, MOTOR.front - Z.plateX[1], [[0, 0, 11.2]]), MOTOR.x, y, (MOTOR.front + Z.plateX[1]) / 2)
    put(carriage, motorId, 'Moteur', motor(), MOTOR.x, y, MOTOR.front)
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
      put(group, 'courroies', 'Attache', plank(16, 20, 12), side < 0 ? first : last, y + BELT_Y - 4, 26)
    }
    unit('contacts', 'Contact', () => {
      put(group, 'contacts', '', box(10, 20, 8, MAT.black), l.rail.x + 28, y - 12, 26)
      put(group, 'contacts', '', box(1, 16, 5, MAT.steel), l.rail.x + 35, y - 12, 26)
    })
  }

  // ---- courroie du feutre, en boucle ----
  put(carriage, 'courroie-feutre', 'Boucle', new THREE.Mesh(belt([...arc(0, l.belt.top, R, 180, 360), ...arc(0, l.belt.bottom, R, 0, 180), [-R, l.belt.top]], Z.beltY[0]), RUBBER))
  put(carriage, 'courroie-feutre', 'Renvoi', idler(), 0, l.belt.top, between(Z.beltY))
  put(carriage, 'courroie-feutre', 'Axe du renvoi', rod(1.5, 35, MAT.steel), 0, l.belt.top, 54.5)
  put(carriage, 'moteur-feutre', 'Poulie', gear(), 0, l.belt.bottom, between(Z.beltY))
  put(carriage, 'moteur-feutre', 'Support', plank(52, 104, 3, [[0, 22, 11.2]]), 0, l.belt.bottom - 22, MOTOR.frontPen - 1.5)
  for (const [x, y] of [[-14, -66], [14, -66], [-14, -40], [14, -40]]) put(carriage, 'moteur-feutre', 'Entretoise', rod(3, 14, MAT.steel), x, l.belt.bottom + y, 64)
  put(carriage, 'moteur-feutre', 'Moteur', motor(), 0, l.belt.bottom, MOTOR.frontPen)

  // ---- carte et ses trois pilotes ----
  const boardY = l.wall.height - 95
  const boardZ = 66
  put(carriage, 'carte', 'Support', plank(BOARD.width + 4, BOARD.height + 34, 3), BOARD_X, boardY + 15, 62)
  put(carriage, 'carte', 'Module 5 V', box(46, 22, 14, material('noir-moteur')), BOARD_X, boardY + 52, 70.5)
  put(carriage, 'carte', 'Cale', plank(30, 12, 3.5), 34, boardY - 25, 58.75)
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
  put(pen, 'chariot-feutre', 'Plaque', box(PEN_PLATE.width, PEN_PLATE.height, 3, MAT.black), 0, 0, between(Z.platePen))
  wheels(pen, 'chariot-feutre', [[-30, -30], [30, -30], [-30, 30], [30, 30]], 0, between(Z.mast), front, 40)
  put(pen, 'chariot-feutre', 'Pince de courroie', plank(14, 26, 9), 8, 0, 67.5)
  // deux planches guident les tubes ; celle de derrière est vissée sur la plaque
  const holes = PENS.map((p): [number, number, number] => [p.x - CROSS.x, p.y, PEN.tube + 0.2])
  put(pen, 'chariot-feutre', 'Planche arrière', plank(109, 88, 3, holes), CROSS.x, 0, front + 1.5)
  put(pen, 'chariot-feutre', 'Planche avant', plank(60, 60, 3, holes), CROSS.x, 0, GUIDE + 1.5)
  for (const [x, y] of [[-17, -17], [17, -17], [-17, 17], [17, 17]]) put(pen, 'chariot-feutre', 'Entretoise', rod(3, GUIDE - front - 3, MAT.steel), CROSS.x + x, y, (GUIDE + front + 3) / 2)
  /** Dents : 24 au module 1, comme sur la V1 : 12 mm de rayon. */
  const pinion = () => {
    const pts = Array.from({ length: 96 }, (_, i) => {
      const [a, r] = [(i * Math.PI) / 48, i % 4 < 2 ? 12.9 : 10.9]
      return new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))
    })
    return new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 6, bevelEnabled: false }).translate(0, 0, -3).rotateX(Math.PI / 2), [wood.face, wood.edge])
  }
  /** Crémaillère : dos contre le tube, dents vers l'extérieur, le long de l'axe du feutre. */
  const rack = () => {
    const pts = [[PEN.tube - 0.4, 0], [14.6, 0]]
    for (let z = 0.8; z < 15; z += Math.PI) pts.push([14.6, z], [16.6, z + 0.6], [16.6, z + 1.4], [14.6, z + 2])
    pts.push([14.6, 16], [PEN.tube - 0.4, 16])
    return new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))), { depth: 6, bevelEnabled: false }).translate(0, 0, -3).rotateX(Math.PI / 2), [wood.face, wood.edge])
  }
  /** Tube en anneaux de bois, axe vers soi. */
  const sleeve = () => {
    const ring = new THREE.Shape().absarc(0, 0, PEN.tube, 0, 2 * Math.PI, false)
    ring.holes.push(new THREE.Path().absarc(0, 0, PEN.radius + 0.12, 0, 2 * Math.PI, true))
    return new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 42, bevelEnabled: false, curveSegments: 40 }), [wood.face, wood.edge])
  }
  const slides: THREE.Group[] = []
  const gears: THREE.Mesh[] = []
  const markers: THREE.Object3D[] = []
  PENS.forEach((p, i) => {
    // mécanisme dessiné vers la droite, puis tourné : les quatre font un moulin
    const mount = new THREE.Group()
    mount.position.set(p.x, -p.y, 0)
    mount.rotation.z = (p.turn * Math.PI) / 2
    const slide = new THREE.Group()
    mount.add(slide)
    pen.add(mount)
    slides.push(slide)
    markers.push(put(slide, 'feutre', `Feutre ${i + 1}`, outward(marker(COLORS[i], false))))
    markers[i].position.y = CAD.pen
    put(slide, 'feutre', `Tube ${i + 1}`, sleeve(), 0, 0, 64)
    put(slide, 'pignons', `Crémaillère ${i + 1}`, rack(), 0, 0, 78.5)
    gears.push(put(mount, 'pignons', `Pignon ${i + 1}`, pinion(), 27.65, 0, CROSS.z))
    put(mount, 'servo', `Servo ${i + 1}`, module('servo', CAD.servo), CAD.servo[0], CAD.servo[2] - CAD.pen, CROSS.z)
    put(mount, 'chariot-feutre', `Cale du servo ${i + 1}`, plank(20, 20, 7.6), CAD.servo[0], 22, front + 6.8)
  })
  /** Couleurs des feutres. */
  const paint = (colors: string[]) =>
    markers.forEach((m, i) =>
      m.traverse((o) => {
        // le corps est blanc : seuls la pointe et les bagues prennent la couleur
        if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial && o.material.name === 'encre') o.material.color.set(colors[i])
      }),
    )

  // ---- contrepoids ----
  put(weight, 'contrepoids', 'Poids', new THREE.Mesh(new THREE.CylinderGeometry(WEIGHT.radius, WEIGHT.radius, WEIGHT.length, 32), MAT.steel), 0, WEIGHT.length / 2, 0)
  put(carriage, 'contrepoids', 'Poulie de renvoi', rod(SHEAVE.radius - 1, 5, MAT.wheel), SHEAVE.x, SHEAVE.y, WEIGHT.z)
  put(carriage, 'contrepoids', 'Axe du renvoi', rod(2.5, 60, MAT.steel), SHEAVE.x, SHEAVE.y, Z.plateX[0] + 30)
  const cord = ([SHEAVE.x + SHEAVE.radius, SHEAVE.x - SHEAVE.radius] as const).map((x) => put(carriage, 'contrepoids', 'Cordelette', new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1, 8), MAT.black), x, 0, WEIGHT.z))

  // ---- contact du haut, prise et câbles ----
  put(carriage, 'contacts', 'Contact des feutres', box(20, 10, 29, MAT.black), 34, l.travel.y - PEN_PLATE.height / 2 - 14, 51.5)
  const [plugX, plugY] = [l.wall.width + OUTLET.x, l.wall.height - OUTLET.height]
  put(group, 'cables', 'Prise de courant', box(80, 80, 8, MAT.white), plugX, plugY, 4)
  put(group, 'cables', 'Chargeur', box(34, 34, 40, MAT.black), plugX, plugY, 28)
  const tube = (pts: number[][], r: number, steps: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, -y, z))), steps, r, 8)
  put(carriage, 'cables', 'Câble du moteur du haut', new THREE.Mesh(tube([[BOARD_X - 34, boardY - 38, 80], [BOARD_X - 20, boardY - 50, 74], [80, l.rail.bottom - 20, 56], [80, l.rail.bottom - 56, 34], [14, l.rail.bottom - 90, 24], [12, l.wall.height / 2, 24], [12, l.rail.top + 140, 24], [-10, l.rail.top + 66, 30], [-58, l.rail.top + 55, 34], [-60, l.rail.top + 46, 50], [-46, l.rail.top + 36, 64], [MOTOR.x, l.rail.top + 25, 65]], 2.5, 120), MAT.black))
  const power = put(group, 'cables', 'Câble d’alimentation', new THREE.Mesh(new THREE.BufferGeometry(), MAT.black))
  // câble des servos : derrière le montant, par-dessus, puis pendu devant à une potence
  const HANG = { x: CROSS.x + 32, y: 44, z: 142 }
  put(carriage, 'montant', 'Potence du câble', plank(130, 20, 6), 60, 40, 60)
  put(carriage, 'montant', 'Bras de la potence', plank(6, 20, HANG.z - 60), HANG.x - 3, 40, (HANG.z + 66) / 2)
  put(carriage, 'cables', 'Câble des servos, montée', new THREE.Mesh(tube([[BOARD_X - 30, boardY + 30, 82], [BOARD_X - 46, boardY - 40, 74], [88, l.rail.bottom - 22, 58], [88, l.rail.bottom - 60, 34], [8, l.rail.bottom - 96, 24], [5, l.wall.height / 2, 24], [5, l.rail.top + 150, 24], [-30, l.rail.top + 72, 30], [-88, l.rail.top + 50, 31], [-88, 34, 40], [-50, 22, 62], [30, 24, 68], [HANG.x + 4, 30, 72], [HANG.x + 4, 34, HANG.z - 10], [HANG.x + 2, HANG.y, HANG.z]], 2, 160), MAT.black))
  const servo = put(carriage, 'cables', 'Câble des servos, boucle', new THREE.Mesh(new THREE.BufferGeometry(), MAT.black))
  const loop = l.travel.y + l.travel.height + 140 - HANG.y

  /** Met la machine en place : milieu du chariot des feutres en (cx, y), et de combien chaque feutre est levé. */
  const move = (cx: number, y: number, lifts: number[]) => {
    carriage.position.x = cx
    pen.position.y = -y
    lifts.forEach((lift, i) => {
      slides[i].position.z = lift
      gears[i].rotation.y = -lift / 12
    })
    const top = weightTop(l, y)
    weight.position.set(WEIGHT.x, -top, WEIGHT.z)
    for (const [mesh, end] of [[cord[0], y - PEN_PLATE.height / 2 + 6], [cord[1], top]] as const) {
      mesh.scale.y = end - SHEAVE.y
      mesh.position.y = -(end + SHEAVE.y) / 2
    }
    for (const { geometry, side } of strips) {
      const inner = cx + MOTOR.x + side * IDLER.x
      geometry.setDrawRange(0, beltVertices(Math.max(0, side < 0 ? inner - first : last - inner)))
    }
    const [from, to, floor] = [plugX, cx + BOARD_X - 20, l.wall.height - 22]
    power.geometry.dispose()
    power.geometry = tube([[from, plugY + 17, 34], [from, plugY + 160, 60], [from + (to - from) * 0.08, floor, 110], [from + (to - from) * 0.5, floor, 130], [to, floor, 100], [to, boardY + 36, 73]], 2.2, 80)
    const end = y + CROSS.reach + 6
    const low = (HANG.y + end + loop) / 2
    servo.geometry.dispose()
    servo.geometry = tube([[HANG.x + 2, HANG.y, HANG.z], [HANG.x + 2, (HANG.y + low) / 2, HANG.z], [HANG.x + 2, low - 24, HANG.z], [HANG.x - 14, low, HANG.z], [CROSS.x + 2, low - 24, HANG.z - 4], [CROSS.x + 2, (end + low) / 2, HANG.z - 8], [CROSS.x + 2, end + 14, 118], [CROSS.x + 2, end - 14, 104]], 2, 100)
  }

  /** Où regarder pour voir une pièce de près : son centre, et sa taille. */
  const locate = (id: string) => {
    group.updateMatrixWorld(true)
    const b = new THREE.Box3()
    // vis et raccords sont partout : on va voir les premiers, pas tout le mur
    for (const o of (objects.get(id) ?? []).slice(0, id === 'raccords' ? 2 : id === 'vis-mur' ? 1 : undefined)) b.expandByObject(o)
    return b
  }
  /** Ne montre que ce qui n'est caché ni avec sa pièce, ni pour lui-même. */
  const hide = (hiddenParts: Set<string>, hiddenUnits: Set<string>) => {
    for (const { mesh, part, unit: key } of meshes) mesh.visible = !hiddenParts.has(part) && !hiddenUnits.has(key)
  }
  const dispose = () => group.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose())
  return { group, carriage, pen, weight, paint, move, locate, hide, dispose }
}
export type Machine = ReturnType<typeof createMachine>
