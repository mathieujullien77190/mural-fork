import * as THREE from 'three'
import type { TakeModule } from '#lib/cad/read'
import { BOARD, PULLEY } from '#lib/hardware'
import { beltStrip, beltVertices, boardPrint, driver, marker, material, outward, pulley, RUBBER, woodMaterials } from '#lib/three'
import { nb } from '#lib/ui'
import { beltCuts, BOARD_X, CARRIAGE, MOTOR, PEN, PEN_PLATE, pieces, SHEAVE, WEIGHT, weightTop, WHEEL, Z, type Layout } from './calc/layout.ts'

/** Ce qu'on peut cliquer : un nom et une fiche. */
export interface Part {
  id: string
  label: string
  info: string
}
export const partsOf = (l: Layout): Part[] => [
  { id: 'rail-haut', label: 'Rail du haut', info: `Profilé V 20 × 40, ${nb(l.rail.length)} mm, en ${pieces(l.rail.length).length} morceaux bout à bout. Vissé dans le mur, il porte tout le poids.` },
  { id: 'rail-bas', label: 'Rail du bas', info: `Même profilé, même longueur, axe à ${nb(l.wall.height - l.rail.bottom)} mm du sol. Il guide le bas du montant : sans lui, 1 mm de jeu en haut donnerait plusieurs centimètres en bas.` },
  { id: 'montant', label: 'Montant', info: `Le même profilé, debout, ${nb(l.mast.length)} mm. Il roule de gauche à droite, tenu par les deux rails.` },
  { id: 'eclisse', label: 'Plaque de raccord', info: 'Acier plat de 3 mm, vissé derrière le montant : elle raidit le raccord, que le mur ne soutient pas ici.' },
  { id: 'chariot-haut', label: 'Chariot du haut', info: 'Plaque de bois de 6 mm et 4 roues, qui roulent dans les rainures du rail. Le montant y est suspendu.' },
  { id: 'chariot-bas', label: 'Chariot du bas', info: 'Le même. Il porte aussi le moteur du feutre et la carte.' },
  { id: 'chariot-feutre', label: 'Chariot du feutre', info: 'Plaque du kit et 4 roues, qui montent et descendent le long du montant.' },
  { id: 'moteur-haut', label: 'Moteur du montant, haut', info: 'NEMA 17, prise X-Motor. Il avance avec le chariot, le long d’une courroie qui ne bouge pas.' },
  { id: 'moteur-bas', label: 'Moteur du montant, bas', info: 'NEMA 17, prise Z-Motor. Il tourne avec celui du haut, pour que le montant reste droit.' },
  { id: 'moteur-feutre', label: 'Moteur du feutre', info: 'NEMA 17, prise Y1. En bas, près de la carte : ses fils sont courts et le montant reste léger.' },
  { id: 'courroies', label: 'Courroies des rails', info: `GT2 de 6 mm, une par rail, ${nb(beltCuts(l).rail)} mm. Fixées aux deux bouts : c’est le moteur qui grimpe dessus.` },
  { id: 'courroie-feutre', label: 'Courroie du feutre', info: `GT2 de 6 mm en boucle le long du montant, ${nb(beltCuts(l).mast)} mm. Le chariot du feutre est pincé sur un seul des deux brins.` },
  { id: 'feutre', label: 'Feutre', info: 'Poussé vers le mur par un ressort, pour suivre les bosses. Le servo le tire en arrière de 5 mm.' },
  { id: 'servo', label: 'Servo', info: 'Lève et pose le feutre. Signal sur la prise TTL, 5 V et masse sur la prise Probe.' },
  { id: 'contrepoids', label: 'Contrepoids', info: `Acier rond de 25 mm, long de ${WEIGHT.length} mm, environ 350 g : le poids du chariot du feutre. Il monte quand le feutre descend. Courant coupé, rien ne tombe.` },
  { id: 'carte', label: 'Carte MKS DLC32', info: 'Avec ses 3 pilotes, à portée de main. Elle voyage avec le montant.' },
  { id: 'cables', label: 'Câbles', info: 'Alimentation par le sol, puis câble du moteur du haut le long du montant, et câble souple du servo.' },
  { id: 'contacts', label: 'Contacts de fin de course', info: 'Trois : un par rail, à gauche, et un en haut du montant. La machine y trouve son zéro, et y redresse le montant.' },
]

const wood = woodMaterials()
const MAT = {
  alu: material('alu'),
  steel: material('acier'),
  black: material('plastique-noir'),
  white: material('plastique-blanc'),
  wheel: new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.45 }),
}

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
const BELT_Y = 15.7
const IDLER = { x: 9.5, y: 10, r: 5, gap: 0.7 }
/** Rayon de la ligne moyenne de la courroie sur la poulie. */
const R = PULLEY.radius
/** Repères de la CAO : axe et face du moteur, milieu du roulement, milieu de la carte et du servo. */
const CAD = { motor: [-44.75, 54, -42.72], bearing: [-44.8, 41, -31.9], board: [0, 6, 30.8], servo: [22, 9.4, -23.7] } as const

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
  /** Pose un objet : coordonnées du mur (y vers le bas), relatives au parent. */
  const put = <T extends THREE.Object3D>(parent: THREE.Object3D, id: string, o: T, x = 0, y = 0, z = 0): T => {
    o.position.set(x, -y, z)
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return
      c.userData.part = parts.get(id)
      c.castShadow = !c.userData.print
      c.receiveShadow = true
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
  const flat = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))
  const upright = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0))
  for (const [id, y] of [['rail-haut', l.rail.top], ['rail-bas', l.rail.bottom]] as const) {
    let x = l.rail.x
    for (const length of pieces(l.rail.length)) {
      put(group, id, new THREE.Mesh(bar(length).applyMatrix4(flat), MAT.alu), x, y, between(Z.rail))
      x += length
    }
    const n = Math.max(2, Math.ceil(l.rail.length / 500))
    for (let i = 0; i <= n; i++) put(group, id, rod(4, 2, MAT.steel), l.rail.x + 60 + ((l.rail.length - 120) * i) / n, y - 10, Z.rail[1] - 4)
  }
  let down = l.mast.y
  const parts2 = pieces(l.mast.length)
  parts2.forEach((length, i) => {
    put(carriage, 'montant', new THREE.Mesh(bar(length).applyMatrix4(upright), MAT.alu), 0, down, between(Z.mast))
    down += length
    if (i < parts2.length - 1) put(carriage, 'eclisse', box(36, 200, 3, MAT.steel), 0, down, Z.mast[0] - 1.5)
  })

  const wheels = (parent: THREE.Object3D, id: string, places: [number, number][], y: number, z: number, front: number) => {
    const geo = wheelGeometry()
    for (const [wx, wy] of places) {
      put(parent, id, new THREE.Mesh(geo, MAT.wheel), wx, y + wy, z)
      put(parent, id, rod(5, 10.4, MAT.steel), wx, y + wy, z)
      put(parent, id, rod(2.5, front - z + 8, MAT.steel), wx, y + wy, (front + z) / 2)
      put(parent, id, rod(4.4, 4, MAT.steel), wx, y + wy, front + 2)
    }
  }

  // ---- chariots des rails, avec leur moteur qui grimpe le long de la courroie ----
  const strips: { geometry: THREE.BufferGeometry; side: number }[] = []
  const strand = belt([[0, 0], [l.rail.length, 0]], -3)
  const [first, last] = [l.rail.x + 10, l.rail.x + l.rail.length - 10]
  for (const [id, motorId, y] of [['chariot-haut', 'moteur-haut', l.rail.top], ['chariot-bas', 'moteur-bas', l.rail.bottom]] as const) {
    put(carriage, id, plank(CARRIAGE.width, CARRIAGE.height, 6, [[MOTOR.x, 0, PULLEY.hubRadius + 1.5]]), 0, y, between(Z.plateX))
    wheels(carriage, id, [[-55, -30], [55, -30], [-55, 30], [55, 30]], y, between(Z.rail), Z.plateX[1])
    put(carriage, id, plank(MOTOR.size, MOTOR.size, MOTOR.front - Z.plateX[1], [[0, 0, 11.2]]), MOTOR.x, y, (MOTOR.front + Z.plateX[1]) / 2)
    put(carriage, motorId, motor(), MOTOR.x, y, MOTOR.front)
    put(carriage, motorId, gear(), MOTOR.x, y, between(Z.beltX))
    const r = IDLER.r + IDLER.gap
    for (const s of [-1, 1]) put(carriage, id, idler(), MOTOR.x + s * IDLER.x, y + IDLER.y, between(Z.beltX))
    const omega: [number, number][] = [...arc(-IDLER.x, IDLER.y, r, 90, -10), ...arc(0, 0, R, 170, 370), ...arc(IDLER.x, IDLER.y, r, 190, 90)]
    put(carriage, 'courroies', new THREE.Mesh(belt(omega, Z.beltX[0]), RUBBER), MOTOR.x, y, 0)
    // brins fixes : entiers, montrés jusqu'au chariot ; celui de droite est le même en miroir
    for (const side of [-1, 1]) {
      const geometry = new THREE.BufferGeometry().setAttribute('position', strand.attributes.position).setAttribute('normal', strand.attributes.normal)
      const mesh = put(group, 'courroies', new THREE.Mesh(geometry, RUBBER), side < 0 ? first : last, y + BELT_Y, between(Z.beltX))
      mesh.scale.x = -side
      strips.push({ side, geometry })
      put(group, 'courroies', plank(16, 20, 12), side < 0 ? first : last, y + BELT_Y - 4, 26)
    }
    put(group, 'contacts', box(10, 20, 8, MAT.black), l.rail.x + 28, y - 12, 26)
    put(group, 'contacts', box(1, 16, 5, MAT.steel), l.rail.x + 35, y - 12, 26)
  }

  // ---- courroie du feutre, en boucle ----
  put(carriage, 'courroie-feutre', new THREE.Mesh(belt([...arc(0, l.belt.top, R, 180, 360), ...arc(0, l.belt.bottom, R, 0, 180), [-R, l.belt.top]], Z.beltY[0]), RUBBER))
  put(carriage, 'courroie-feutre', idler(), 0, l.belt.top, between(Z.beltY))
  put(carriage, 'courroie-feutre', rod(1.5, 22, MAT.steel), 0, l.belt.top, 58)
  put(carriage, 'moteur-feutre', gear(), 0, l.belt.bottom, between(Z.beltY))
  put(carriage, 'moteur-feutre', plank(52, 104, 3, [[0, 22, 11.2]]), 0, l.belt.bottom - 22, MOTOR.frontPen - 1.5)
  for (const [x, y] of [[-14, -66], [14, -66], [-14, -40], [14, -40]]) put(carriage, 'moteur-feutre', rod(3, 15, MAT.steel), x, l.belt.bottom + y, 64.5)
  put(carriage, 'moteur-feutre', motor(), 0, l.belt.bottom, MOTOR.frontPen)

  // ---- carte et ses trois pilotes ----
  const boardY = l.wall.height - 95
  const boardZ = 66
  put(carriage, 'carte', plank(BOARD.width + 4, BOARD.height + 4, 3), BOARD_X, boardY, 62)
  put(carriage, 'carte', plank(30, 12, 3.5), 34, boardY - 25, 58.75)
  put(carriage, 'carte', module('carte', CAD.board), BOARD_X, boardY, boardZ)
  const extras = new THREE.Group()
  extras.add(boardPrint(), driver(-36.2), driver(-19.9), driver(-3.6))
  for (const c of extras.children) c.position.sub(new THREE.Vector3(...CAD.board))
  put(carriage, 'carte', outward(extras), BOARD_X, boardY, boardZ)

  // ---- chariot du feutre ----
  const front = Z.platePen[1]
  put(pen, 'chariot-feutre', box(PEN_PLATE.width, PEN_PLATE.height, 3, MAT.black), 0, 0, between(Z.platePen))
  wheels(pen, 'chariot-feutre', [[-30, -30], [30, -30], [-30, 30], [30, 30]], 0, between(Z.mast), front)
  put(pen, 'chariot-feutre', plank(10, 26, 9), 6, 0, 67.5)
  for (const z of [front + 1.5, front + 24.5]) put(pen, 'chariot-feutre', plank(52, 34, 3, [[14, 0, PEN.radius + 0.3]]), 62, 0, z)
  put(pen, 'chariot-feutre', plank(6, 34, 20), 39, 0, front + 13)
  put(pen, 'servo', module('servo', CAD.servo), 60, 40, front)
  put(pen, 'feutre', outward(marker()), PEN.x, 0, 0)
  /** Le feutre seul : sa pointe est à 42,72 mm de l'origine de son modèle, et il recule de quelques millimètres. */
  const felt = objects.get('feutre')![0]
  felt.position.y = -42.72

  // ---- contrepoids ----
  put(weight, 'contrepoids', new THREE.Mesh(new THREE.CylinderGeometry(WEIGHT.radius, WEIGHT.radius, WEIGHT.length, 32), MAT.steel), 0, WEIGHT.length / 2, 0)
  put(carriage, 'contrepoids', rod(SHEAVE.radius - 1, 5, MAT.wheel), SHEAVE.x, SHEAVE.y, WEIGHT.z)
  put(carriage, 'contrepoids', rod(2.5, WEIGHT.z - Z.plateX[1] + 4, MAT.steel), SHEAVE.x, SHEAVE.y, (WEIGHT.z + Z.plateX[1]) / 2)
  const cord = ([SHEAVE.x + SHEAVE.radius, SHEAVE.x - SHEAVE.radius] as const).map((x) => put(carriage, 'contrepoids', new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1, 8), MAT.black), x, 0, WEIGHT.z))

  // ---- contact du haut, prise et câbles ----
  put(carriage, 'contacts', box(20, 10, 29, MAT.black), 34, l.area.y - PEN_PLATE.height / 2 - 14, 51.5)
  put(group, 'cables', box(80, 80, 8, MAT.white), l.wall.width / 2, l.wall.height - 260, 4)
  put(group, 'cables', box(34, 34, 40, MAT.black), l.wall.width / 2, l.wall.height - 260, 28)
  const tube = (pts: number[][], r: number, steps: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, -y, z))), steps, r, 8)
  put(carriage, 'cables', new THREE.Mesh(tube([[BOARD_X - 34, boardY - 38, 80], [BOARD_X - 20, boardY - 50, 74], [80, l.rail.bottom - 20, 56], [80, l.rail.bottom - 56, 34], [14, l.rail.bottom - 90, 31], [12, l.wall.height / 2, 31], [12, l.rail.top + 140, 31], [-10, l.rail.top + 66, 30], [-58, l.rail.top + 55, 34], [-60, l.rail.top + 46, 50], [-46, l.rail.top + 36, 64], [MOTOR.x, l.rail.top + 25, 65]], 2.5, 120), MAT.black))
  const power = put(group, 'cables', new THREE.Mesh(new THREE.BufferGeometry(), MAT.black))
  const servo = put(carriage, 'cables', new THREE.Mesh(new THREE.BufferGeometry(), MAT.black))
  const middle = l.area.y + l.area.height / 2
  const loop = l.area.height / 2 + 180

  /** Met la machine en place : feutre en (x, y) sur le mur, levé de `lift` mm. */
  const move = (x: number, y: number, lift: number) => {
    const cx = x - PEN.x
    carriage.position.x = cx
    pen.position.y = -y
    felt.position.z = lift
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
    const [from, to, floor] = [l.wall.width / 2, cx + BOARD_X - 20, l.wall.height - 22]
    power.geometry.dispose()
    power.geometry = tube([[from, l.wall.height - 243, 34], [from, l.wall.height - 90, 60], [from + (to - from) * 0.08, floor, 110], [from + (to - from) * 0.5, floor, 130], [to, floor, 100], [to, boardY + 36, 73]], 2.2, 80)
    const low = (middle + y + 30 + loop) / 2
    servo.geometry.dispose()
    servo.geometry = tube([[12, middle, 31], [48, middle + 12, 34], [50, (middle + low) / 2, 44], [51, low - 20, 54], [51, low, 66], [51, low - 20, 78], [62, (y + 60 + low) / 2, 84], [70, y + 62, 84], [70, y + 46, 84]], 1.5, 80)
  }

  /** Où regarder pour voir une pièce de près : son centre, et sa taille. */
  const locate = (id: string) => {
    group.updateMatrixWorld(true)
    const b = new THREE.Box3()
    for (const o of objects.get(id) ?? []) b.expandByObject(o)
    return b
  }
  /** Montre ou cache une pièce entière. */
  const show = (id: string, on: boolean) => objects.get(id)?.forEach((o) => (o.visible = on))
  const dispose = () => group.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose())
  return { group, carriage, pen, weight, move, locate, show, dispose }
}
export type Machine = ReturnType<typeof createMachine>
