import * as THREE from 'three'
import { beltCuts, BOARD, CARRIAGE, MOTOR, PEN, PEN_PLATE, pieces, SHEAVE, WEIGHT, weightTop, WHEEL, Z, type Layout } from './calc/layout.ts'

/** Ce qu'on peut cliquer : un nom et une fiche. */
export interface Part {
  id: string
  label: string
  info: string
}
const nb = (v: number) => Math.round(v).toLocaleString('fr-FR')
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

const std = (color: number, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const MAT = {
  alu: std(0xc4c8cc, 0.35, 0.85),
  steel: std(0xb4b8bd, 0.3, 1),
  black: std(0x1b1c1f, 0.55),
  motor: std(0x232427, 0.4, 0.4),
  wood: std(0xd6b483, 0.8),
  rubber: std(0x26272a, 0.8),
  wheel: std(0xf1efe8, 0.45),
  board: std(0x14407f, 0.5),
  green: std(0x1c9a4b, 0.5),
  red: std(0xb3261e, 0.5),
  white: std(0xf4f3ef, 0.6),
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

/** Courroie de 6 mm posée sur une ligne (x vers la droite, y vers le bas), de z à z + 6. */
const ribbon = (line: [number, number][], z: number) => {
  const pts = line.map(([x, y]) => new THREE.Vector2(x, -y))
  const side = (k: number) =>
    pts.map((p, i) => {
      const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize()
      return new THREE.Vector2(p.x - d.y * k, p.y + d.x * k)
    })
  return new THREE.ExtrudeGeometry(new THREE.Shape([...side(0.65), ...side(-0.65).reverse()]), { depth: 6, bevelEnabled: false }).translate(0, 0, z)
}
const arc = (cx: number, cy: number, r: number, from: number, to: number): [number, number][] =>
  Array.from({ length: 13 }, (_, i) => {
    const a = THREE.MathUtils.degToRad(from + ((to - from) * i) / 12)
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  })

/** Hauteur de la courroie fixe sous l'axe du rail, et place des galets qui la plaquent sur la poulie. */
const BELT_Y = 15.7
const IDLER = { x: 9.5, y: 10, r: 5 }

export const createMachine = (l: Layout) => {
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
      c.castShadow = c.receiveShadow = true
    })
    objects.set(id, [...(objects.get(id) ?? []), o])
    parent.add(o)
    return o
  }
  const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  /** Cylindre d'axe z. */
  const rod = (r: number, length: number, m: THREE.Material) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, length, 28).rotateX(Math.PI / 2), m)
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

  // ---- moteurs ----
  const motor = () => {
    const g = new THREE.Group()
    const s = MOTOR.size / 2
    const c = 4
    const body = new THREE.Shape([[-s + c, -s], [s - c, -s], [s, -s + c], [s, s - c], [s - c, s], [-s + c, s], [-s, s - c], [-s, -s + c]].map(([x, y]) => new THREE.Vector2(x, y)))
    const slab = (depth: number, z: number, m: THREE.Material) => new THREE.Mesh(new THREE.ExtrudeGeometry(body, { depth, bevelEnabled: false }).translate(0, 0, z), m)
    // face avant en z = 0, corps vers soi, axe vers le mur
    g.add(slab(6, 0, MAT.alu), slab(MOTOR.body - 12, 6, MAT.motor), slab(6, MOTOR.body - 6, MAT.alu))
    const shaft = rod(2.5, MOTOR.shaft, MAT.steel)
    shaft.position.z = -MOTOR.shaft / 2
    const plug = box(16, 6, 8, MAT.white)
    plug.position.set(0, -s - 3, 12)
    g.add(shaft, plug)
    return g
  }
  const pulley = () => {
    const g = new THREE.Group()
    const flange = [-3.8, 3.8].map((z) => {
      const f = rod(6.6, 1, MAT.alu)
      f.position.z = z
      return f
    })
    g.add(rod(5, 7, MAT.alu), ...flange)
    return g
  }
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
  const strips: { mesh: THREE.Mesh; side: number }[] = []
  for (const [id, motorId, y] of [['chariot-haut', 'moteur-haut', l.rail.top], ['chariot-bas', 'moteur-bas', l.rail.bottom]] as const) {
    put(carriage, id, box(CARRIAGE.width, CARRIAGE.height, 6, MAT.wood), 0, y, between(Z.plateX))
    wheels(carriage, id, [[-55, -30], [55, -30], [-55, 30], [55, 30]], y, between(Z.rail), Z.plateX[1])
    put(carriage, id, box(MOTOR.size, MOTOR.size, MOTOR.front - Z.plateX[1], MAT.wood), MOTOR.x, y, (MOTOR.front + Z.plateX[1]) / 2)
    put(carriage, motorId, motor(), MOTOR.x, y, MOTOR.front)
    put(carriage, motorId, pulley(), MOTOR.x, y, between(Z.beltX))
    for (const s of [-1, 1]) put(carriage, id, rod(IDLER.r, 8, MAT.steel), MOTOR.x + s * IDLER.x, y + IDLER.y, between(Z.beltX))
    const right = arc(IDLER.x, IDLER.y, IDLER.r + 0.7, 190, 90)
    const omega: [number, number][] = [...arc(-IDLER.x, IDLER.y, IDLER.r + 0.7, 90, -10), ...arc(0, 0, 5.7, 170, 370), ...right]
    put(carriage, 'courroies', new THREE.Mesh(ribbon(omega, Z.beltX[0]), MAT.rubber), MOTOR.x, y, 0)
    for (const side of [-1, 1]) {
      strips.push({ side, mesh: put(group, 'courroies', box(1, 1.3, 6, MAT.rubber), 0, y + BELT_Y, between(Z.beltX)) })
      const end = side < 0 ? l.rail.x + 10 : l.rail.x + l.rail.length - 10
      put(group, 'courroies', box(16, 20, 12, MAT.wood), end, y + BELT_Y - 4, 26)
    }
    put(group, 'contacts', box(10, 20, 8, MAT.black), l.rail.x + 28, y - 12, 26)
    put(group, 'contacts', box(1, 16, 5, MAT.steel), l.rail.x + 35, y - 12, 26)
  }

  // ---- courroie du feutre, en boucle ----
  put(carriage, 'courroie-feutre', new THREE.Mesh(ribbon([...arc(0, l.belt.top, 5.7, 180, 360), ...arc(0, l.belt.bottom, 5.7, 0, 180), [-5.7, l.belt.top]], Z.beltY[0]), MAT.rubber))
  put(carriage, 'courroie-feutre', rod(5, 8, MAT.steel), 0, l.belt.top, between(Z.beltY))
  put(carriage, 'courroie-feutre', rod(1.5, 22, MAT.steel), 0, l.belt.top, 58)
  put(carriage, 'moteur-feutre', pulley(), 0, l.belt.bottom, between(Z.beltY))
  put(carriage, 'moteur-feutre', box(52, 104, 3, MAT.wood), 0, l.belt.bottom - 22, MOTOR.frontPen - 1.5)
  for (const [x, y] of [[-14, -66], [14, -66], [-14, -40], [14, -40]]) put(carriage, 'moteur-feutre', rod(3, 11, MAT.steel), x, l.belt.bottom + y, 62.5)
  put(carriage, 'moteur-feutre', motor(), 0, l.belt.bottom, MOTOR.frontPen)

  // ---- carte ----
  const boardY = l.wall.height - 95
  put(carriage, 'carte', box(BOARD.width + 6, BOARD.height + 6, 3, MAT.wood), BOARD.x, boardY, 61)
  put(carriage, 'carte', box(44, 12, 4, MAT.wood), 30, boardY - 30, 57.5)
  put(carriage, 'carte', box(BOARD.width, BOARD.height, 1.6, MAT.board), BOARD.x, boardY, 67)
  for (const i of [0, 1, 2]) {
    put(carriage, 'carte', box(15, 20, 6, MAT.black), BOARD.x - 24 + i * 24, boardY - 22, 72)
    put(carriage, 'carte', box(9, 9, 5, MAT.alu), BOARD.x - 24 + i * 24, boardY - 22, 77)
    put(carriage, 'carte', box(12, 7, 8, MAT.white), BOARD.x - 24 + i * 24, boardY - 47, 71)
  }
  put(carriage, 'carte', box(18, 25, 4, MAT.steel), BOARD.x + 18, boardY + 14, 70)
  put(carriage, 'carte', box(14, 12, 11, MAT.black), BOARD.x - 26, boardY + 48, 73)

  // ---- chariot du feutre ----
  put(pen, 'chariot-feutre', box(PEN_PLATE.width, PEN_PLATE.height, 3, MAT.black), 0, 0, between(Z.platePen))
  wheels(pen, 'chariot-feutre', [[-30, -30], [30, -30], [-30, 30], [30, 30]], 0, between(Z.mast), Z.platePen[1])
  put(pen, 'chariot-feutre', box(10, 26, 6, MAT.wood), 6, 0, 65.5)
  for (const z of [73, 100]) put(pen, 'chariot-feutre', box(52, 34, 4, MAT.wood), 62, 0, z)
  put(pen, 'chariot-feutre', box(6, 34, 23, MAT.wood), 39, 0, 86.5)
  put(pen, 'servo', box(12, 23, 22, MAT.motor), 50, 26, 86)
  put(pen, 'servo', box(16, 4, 3, MAT.white), 60, 20, 98)
  /** Le feutre seul : il recule de quelques millimètres. */
  const marker = new THREE.Group()
  const ink = rod(PEN.radius, PEN.length - 14, MAT.red)
  ink.position.z = 14 + (PEN.length - 14) / 2
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(PEN.radius - 1, 1.5, 14, 24).rotateX(Math.PI / 2), MAT.black)
  tip.position.z = 7
  const collar = rod(PEN.radius + 3, 14, MAT.wood)
  collar.position.z = 86
  marker.add(ink, tip, collar)
  put(pen, 'feutre', marker, PEN.x, 0, 0)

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
  put(carriage, 'cables', new THREE.Mesh(tube([[BOARD.x - 24, boardY - 50, 71], [78, l.rail.bottom - 20, 62], [78, l.rail.bottom - 56, 34], [14, l.rail.bottom - 90, 31], [12, l.wall.height / 2, 31], [12, l.rail.top + 140, 31], [-10, l.rail.top + 66, 30], [-58, l.rail.top + 55, 34], [-60, l.rail.top + 38, 46], [-50, l.rail.top + 24, 55]], 2.5, 120), MAT.black))
  const power = put(group, 'cables', new THREE.Mesh(new THREE.BufferGeometry(), MAT.black))
  const servo = put(carriage, 'cables', new THREE.Mesh(new THREE.BufferGeometry(), MAT.black))
  const middle = l.area.y + l.area.height / 2
  const loop = l.area.height / 2 + 180

  /** Met la machine en place : feutre en (x, y) sur le mur, levé de `lift` mm. */
  const move = (x: number, y: number, lift: number) => {
    const cx = x - PEN.x
    carriage.position.x = cx
    pen.position.y = -y
    marker.position.z = lift
    const top = weightTop(l, y)
    weight.position.set(WEIGHT.x, -top, WEIGHT.z)
    for (const [mesh, end] of [[cord[0], y - PEN_PLATE.height / 2 + 6], [cord[1], top]] as const) {
      mesh.scale.y = end - SHEAVE.y
      mesh.position.y = -(end + SHEAVE.y) / 2
    }
    for (const { mesh, side } of strips) {
      const inner = cx + MOTOR.x + side * IDLER.x
      const end = side < 0 ? l.rail.x + 10 : l.rail.x + l.rail.length - 10
      mesh.scale.x = Math.abs(end - inner)
      mesh.position.x = (end + inner) / 2
    }
    const [from, to, floor] = [l.wall.width / 2, cx + BOARD.x - 26, l.wall.height - 22]
    power.geometry.dispose()
    power.geometry = tube([[from, l.wall.height - 243, 34], [from, l.wall.height - 90, 60], [from + (to - from) * 0.08, floor, 110], [from + (to - from) * 0.5, floor, 130], [to, floor, 110], [to, boardY + 54, 74]], 2.2, 80)
    const low = (middle + y + 30 + loop) / 2
    servo.geometry.dispose()
    servo.geometry = tube([[12, middle, 31], [48, middle + 12, 34], [50, (middle + low) / 2, 44], [51, low - 20, 54], [51, low, 66], [51, low - 20, 78], [50, (y + 38 + low) / 2, 82], [50, y + 38, 84]], 1.5, 80)
  }

  /** Où regarder pour voir une pièce de près : son centre, et sa taille. */
  const locate = (id: string) => {
    group.updateMatrixWorld(true)
    const b = new THREE.Box3()
    for (const o of objects.get(id) ?? []) b.expandByObject(o)
    return b
  }
  const dispose = () => group.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose())
  return { group, carriage, pen, weight, move, locate, dispose }
}
export type Machine = ReturnType<typeof createMachine>
