import * as THREE from 'three'
import type { TakeModule } from '#lib/cad'
import { BEARING, CONTACT, rounded, type Vec } from '#lib/hardware'
import { board as sheet, canvasTexture, createLinear, driver, hexagon, inkEdges, limitSwitch, material, plywood, print, screw as screwM3, strand, text, underInk } from '#lib/three'
import { BACK, CARD, DOUBLE, FENCE, MARK, PANEL, railHoles, STOP, STOP_AXES, STOP_PLACES, stopBoxes, stopLength, stopPlates, TIE, TIES, WOOD, type StopPlace, type StopPlate } from './sizes.ts'

export type Group = 'Bois' | 'Mouvement' | 'Électronique' | 'Fixation' | 'Établi'
export interface Part { id: string; label: string; group: Group; info: string }
export const PARTS: Part[] = [
  { id: 'corps', label: 'Corps', group: 'Bois', info: 'Contreplaqué de 10 mm, celui de l’affleureuse, découpé à la CNC ; doublé pour la plaque et les pattes. Tenons et trous sortent de la machine.' },
  { id: 'bras', label: 'Bras', group: 'Bois', info: 'Il passe au-dessus de la table, jusqu’au guide. Le bois bute sur sa joue de droite.' },
  { id: 'boite', label: 'Boîte de la carte', group: 'Bois', info: 'En 10 mm aussi, emboîtée dans la plaque. Le couvercle tient en force, sans vis.' },
  { id: 'petite', label: 'Petite planche', group: 'Bois', info: 'D’une seule pièce de contreplaqué de 15, coupée à la scie. Derrière le bois, vissée au bout du bras : elle le suit. Sa face est dans la ligne du guide de la scie.' },
  { id: 'rail', label: 'Rail et patins', group: 'Mouvement', info: 'MGN12 de 400 mm, deux patins longs : ils gardent le bras d’équerre.' },
  { id: 'vis', label: 'Vis sans fin', group: 'Mouvement', info: 'T8 au pas de 2 mm, entre deux paliers. Moteur arrêté, elle ne recule pas toute seule. L’écrou à ressort mange le jeu.' },
  { id: 'moteur', label: 'Moteur', group: 'Mouvement', info: 'NEMA 17, un des deux qui restent du lot de l’affleureuse. Il ne tourne que lame arrêtée, et quand tu appuies.' },
  { id: 'contact', label: 'Contact de départ', group: 'Électronique', info: 'Au retour au départ, le patin vient le toucher : la carte sait alors où est le bras.' },
  { id: 'carte', label: 'Carte, pilote et lecteur', group: 'Électronique', info: 'ESP32, qui fait son propre Wi-Fi. À côté, le pilote du moteur et l’abaisseur de tension. Derrière la plaque, le lecteur de puce. Aucun 230 V dedans.' },
  { id: 'cables', label: 'Fils et attaches', group: 'Électronique', info: 'Fils séparés, sans gaine autour, à plat contre la plaque. Des serflex dans ses trous les tiennent. Seule l’alimentation garde son câble d’origine.' },
  { id: 'visserie', label: 'Visserie', group: 'Fixation', info: 'Vis M3 du rail, des patins, du moteur et de l’écrou ; M4 des paliers.' },
  { id: 'fixation', label: 'Pions et molettes', group: 'Fixation', info: 'Chaque pion est collé dans une petite pièce à part, serrée par la molette : on la retire, et l’outil sort par devant. Par-dessous, au bord de devant : deux pions dans leurs bagues, deux vis M8 dans des écrous à griffes. Les pions placent, les vis serrent.' },
]
/** `home` : ce qu'il suit. `away` : d'où il vient, vue éclatée. */
export interface StopChunk { part: string; what: string; home: 'tool' | 'arm' | 'lock'; away: Vec; object: THREE.Group }

const of = (...o: THREE.Object3D[]) => new THREE.Group().add(...o)
const paint = (color: number, roughness = 0.6, metalness = 0) => underInk(new THREE.MeshStandardMaterial({ color, roughness, metalness }))
const box = (m: THREE.Material, from: readonly number[], to: readonly number[]) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2]), m)
  mesh.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2)
  return mesh
}
/** Cylindre d'un point à un autre. */
const rod = (m: THREE.Material, r: number, from: Vec, to: Vec, tip = r) => {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)]
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(tip, r, a.distanceTo(b), 32), m)
  mesh.position.copy(a).lerp(b, 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize())
  return mesh
}
/** Une planche, ou deux collées, d'un bloc, sans montrer ses couches, à la demande de l'utilisateur. */
const solid = ({ axis, at, outer, holes }: StopPlate, thick: number) => {
  const [u, v] = STOP_AXES[axis]
  const shape = new THREE.Shape(outer.map(([a, b]) => new THREE.Vector2(a, b)))
  shape.holes = holes.map((h) => new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b))))
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), plywood())
  const [x, y] = [u, v].map((k) => new THREE.Vector3().setComponent(k, 1))
  const n = x.clone().cross(y)
  const top = at + WOOD
  // l'épaisseur part du côté où u × v s'éloigne
  const turn = new THREE.Matrix4().makeBasis(x, y, n).setPosition(new THREE.Vector3().setComponent(axis, n.getComponent(axis) > 0 ? top - thick : top))
  mesh.applyMatrix4(turn)
  inkEdges(mesh, shape, thick, 1)
  return mesh
}
/** Ce qui se voit d'une pièce : d'un bloc si ses deux planches sont pareilles, sinon chacune. */
const wood = (plates: StopPlate[], part: string) => {
  const mine = plates.filter((p) => p.part === part)
  const same = mine.length === 2 && JSON.stringify(mine[0].outer) === JSON.stringify(mine[1].outer)
  return of(...(same ? [solid(mine[1], DOUBLE)] : mine.map((p) => solid(p, WOOD))))
}
/** Pose une pièce : où vont ses axes y et x. */
const turned = (o: THREE.Object3D, at: Vec, y: Vec, x: Vec) => {
  const [X, Y] = [new THREE.Vector3(...x), new THREE.Vector3(...y)]
  const g = of(o)
  g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, X.clone().cross(Y)).setPosition(...at))
  return g
}
/** Vis : sous sa tête en `at`, la pointe vers `to`. */
const bolt = (at: Vec, to: Vec, long: number) => {
  const o = of(screwM3(long))
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...to))
  o.position.set(...at)
  return o
}
const board = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, color: string) => {
  // à plat, face en y = 0, puis debout contre la plaque
  const g = of(box(material(color), [-w / 2, -1.6, -h / 2], [w / 2, 0, h / 2]), print(w, h, 0, 0.03, 0, draw))
  g.rotation.x = Math.PI / 2
  return g
}

/** L'outil entier, aux cotes de `sizes.ts` : le même ici et sur l'établi. `take` : pièces tirées de la CAO ; sans elle, le moteur est un bloc. */
export const createStop = (take: TakeModule | null) => {
  const { thread, rail, pin, screw, lugs, coupler, motor, near, far, bearing } = STOP
  const M = { steel: material('acier'), black: material('plastique-noir'), white: material('plastique-blanc'), zinc: material('acier-brosse'), gold: material('or'), blue: paint(0x1f4f86) }
  const plates = stopPlates()
  const linear = createLinear()
  const chunks: StopChunk[] = []
  const add = (part: string, what: string, object: THREE.Object3D, away: Vec = [0, 0, 0], home: StopChunk['home'] = 'tool') => chunks.push({ part, what, home, away, object: object instanceof THREE.Group ? object : of(object) })
  const { y, z } = thread

  // ---- bois
  const size = (part: string) => {
    const mine = plates.filter((p) => p.part === part)
    const axes = STOP_AXES[mine[0].axis]
    const sides = axes.map((_, k) => Math.max(...mine.flatMap((p) => p.outer.map((q) => q[k]))) - Math.min(...mine.flatMap((p) => p.outer.map((q) => q[k])))).sort((a, b) => b - a)
    return `${sides.map(Math.round).join(' × ')} mm, ${mine.some((p) => p.layer) ? 'deux planches de 10 collées' : '10 d’épaisseur'}`
  }
  const from: Record<string, [string, Vec, StopChunk['home']]> = {}
  for (const { part, arm } of plates) {
    const id = part.startsWith('Boîte') ? 'boite' : arm ? 'bras' : 'corps'
    const away: Vec = part.startsWith('Porte') ? [0, -40, -50] : part.startsWith('Patte ') && !arm ? [0, 0, -50] : part.startsWith('Boîte') ? [0, part.endsWith('dessous') ? -40 : 0, part.endsWith('couvercle') ? 130 : 30] : part.startsWith('Support') ? [0, 0, 45] : arm ? [0, 70, 0] : [0, 0, 0]
    from[part] = [id, away, arm ? 'arm' : part.startsWith('Porte') ? 'lock' : 'tool']
  }
  for (const [part, [id, away, home]] of Object.entries(from)) add(id, `${part} : ${size(part)}`, wood(plates, part), away, home)

  // flèche sur le chant du dessus, à la demande de l'utilisateur : en face de celle de la table, l'outil est à sa place
  add('corps', 'Flèche au marqueur, en face de celle de la table', marker(30, 18, [MARK.x, STOP.top + 0.3, DOUBLE / 2], (c) => {
    c.lineWidth = 26
    c.beginPath()
    c.moveTo(128, 138)
    c.lineTo(128, 18)
    c.moveTo(62, 80)
    c.lineTo(128, 16)
    c.lineTo(194, 80)
    c.stroke()
  }))

  // ---- rail, patins
  const middle = rail.from + rail.long / 2
  const spots = Array.from({ length: rail.long / 25 }, (_, i) => 12.5 + 25 * i - rail.long / 2)
  add('rail', `Rail MGN12 de ${rail.long} mm`, turned(linear.rail(rail.long, spots), [middle, rail.y, DOUBLE], [1, 0, 0], [0, -1, 0]), [0, 0, 70])
  for (const k of [-1, 1]) add('rail', 'Patin MGN12H', turned(linear.block(), [(k * rail.apart) / 2, rail.y, DOUBLE], [1, 0, 0], [0, -1, 0]), [0, 30, 70], 'arm')

  // ---- vis, paliers, accouplement, écrou, moteur
  const spin: THREE.Object3D[] = []
  const shaft = linear.screw(thread.long, 2)
  const joint = linear.coupler()
  spin.push(shaft, joint)
  add('vis', `Vis T8 de ${thread.long} mm, pas de 2`, turned(shaft, [thread.from, y, z], [1, 0, 0], [0, 1, 0]), [0, -25, 100])
  add('vis', 'Accouplement 5 → 8 mm', turned(joint, [coupler[0], y, z], [1, 0, 0], [0, 1, 0]), [-20, -25, 100])
  add('vis', 'Palier KFL08, côté moteur', turned(linear.bearing(), [bearing[0][0], y, z], [1, 0, 0], [0, 1, 0]), [20, 0, 75])
  add('vis', 'Palier KFL08, au bout', turned(linear.bearing(), [bearing[1][1], y, z], [-1, 0, 0], [0, 1, 0]), [-20, 0, 75])
  add('vis', 'Écrou anti-jeu', turned(linear.nut(), [-WOOD / 2, y, z], [-1, 0, 0], [0, 1, 0]), [-50, 0, 75], 'arm')
  // prise vers le bas
  const engine = take ? take('moteur-gauche', [-44.75, 54, -42.72]) : box(M.black, [-21.15, 0, -21.15], [21.15, 23.3, 21.15])
  if (take) engine.rotation.x = Math.PI
  else engine.position.y -= 23.3
  add('moteur', 'Moteur NEMA 17', turned(engine, [motor[0], y, z], [1, 0, 0], [0, 0, -1]), [-70, 0, 45])

  // ---- visserie
  add('visserie', `Vis M3 du rail : ${railHoles().length}, écrous noyés derrière la plaque`, of(...railHoles().flatMap((u) => [bolt([u, rail.y, DOUBLE + 3.5], [0, 0, -1], 16), turned(new THREE.Mesh(hexagon(5.5, 2.4), M.zinc), [u, rail.y, 7.6], [0, 0, 1], [1, 0, 0])])), [0, 0, 100])
  add('visserie', 'Vis M3 du moteur : 4', of(...[-15.5, 15.5].flatMap((a) => [-15.5, 15.5].map((b) => bolt([motor[1], y + a, z + b], [-1, 0, 0], 14)))), [25, 0, 45])
  add('visserie', 'Vis M3 des patins : 8', of(...[-1, 1].flatMap((k) => [-10, 10].flatMap((a) => [-10, 10].map((b) => bolt([(k * rail.apart) / 2 + a, rail.y + b, DOUBLE + 13 + WOOD], [0, 0, -1], 13))))), [0, 70, 60], 'arm')
  add('visserie', 'Vis M3 de l’écrou : 2', of(...[-1, 1].map((k) => bolt([WOOD / 2, y + k * 8.75, z], [-1, 0, 0], 16))), [25, 70, 0], 'arm')
  const m4 = (x: number, k: number, way: number) => of(rod(M.zinc, 2, [x, y + k * BEARING.holes, z], [x - way * 17, y + k * BEARING.holes, z]), rod(M.zinc, 3.5, [x, y + k * BEARING.holes, z], [x + way * 4, y + k * BEARING.holes, z]))
  add('visserie', 'Vis M4 des paliers : 4', of(...[-1, 1].flatMap((k) => [m4(bearing[0][0] + BEARING.base, k, 1), m4(bearing[1][1] - BEARING.base, k, -1)])), [0, 0, 75])

  // ---- contact : sa lame vers le patin
  const face = near[1]
  add('contact', 'Contact de départ', turned(limitSwitch(), [face, rail.y, 29], [0, 0, -1], [0, -1, 0]), [0, 45, 45])
  add('visserie', 'Vis M3 du contact : 2', of(...[-1, 1].map((k) => bolt([face + 1.6, rail.y + k * CONTACT.holes, 29], [-1, 0, 0], 14))), [25, 45, 45])

  // ---- pions et molettes
  const low = -2 * PANEL - DOUBLE
  add('fixation', `Pions de ${pin.size} mm : 2`, of(...lugs.map((u) => of(rod(M.steel, pin.size / 2, [u, -2 * PANEL + pin.out - pin.long, pin.z], [u, -2 * PANEL + pin.out - 1, pin.z]), rod(M.steel, pin.size / 2, [u, -2 * PANEL + pin.out - 1, pin.z], [u, -2 * PANEL + pin.out, pin.z], pin.size / 2 - 1)))), [0, 20, -50], 'lock')
  const star = new THREE.Shape(Array.from({ length: 72 }, (_, i) => new THREE.Vector2((14 + 2 * Math.cos((i * 6 * Math.PI) / 36)) * Math.cos((i * Math.PI) / 36), (14 + 2 * Math.cos((i * 6 * Math.PI) / 36)) * Math.sin((i * Math.PI) / 36))))
  const knobs = lugs.map((u) => {
    const head = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 12, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, curveSegments: 4 }).rotateX(Math.PI / 2).translate(0, -4, 0), M.black)
    const knob = of(rod(M.steel, 4, [0, 0, 0], [0, 30, 0]), rod(M.black, 8, [0, -4, 0], [0, 0, 0]), head)
    knob.position.set(u, low, screw.z)
    return knob
  })
  add('fixation', 'Vis M8 à molette : 2', of(...knobs), [0, -80, -50], 'lock')

  // ---- carte, pilote, abaisseur, condensateur, lecteur
  const stand = DOUBLE + 6
  const esp = board(50, 28, (c) => {
    c.fillStyle = '#1b1d20'
    c.fillRect(0, 0, 50, 28)
    for (let i = 0; i < 15; i++) for (const v of [1.6, 26.4]) {
      c.fillStyle = '#d8b04a'
      c.beginPath()
      c.arc(7.2 + i * 2.54, v, 0.9, 0, 7)
      c.fill()
    }
    text(c, 'ESP32', 30, 18, 3)
  }, 'pcb-noir')
  esp.add(box(M.zinc, [-24, 0, -9], [1, 3.2, 9]), box(M.zinc, [18.5, 0, -4.5], [26, 3.2, 4.5]), box(M.black, [13, 0, 5], [17, 2, 9]), box(M.black, [13, 0, -9], [17, 2, -5]))
  esp.position.set(-22, -135, stand)
  add('carte', 'Carte ESP32', esp, [0, 0, 60])
  const tmc = driver(0)
  tmc.position.set(-7.65, -12.9, -14.6)
  const pilot = of(tmc)
  pilot.rotation.x = Math.PI / 2
  pilot.position.set(24, -135, stand - 1)
  add('carte', 'Pilote TMC2209', pilot, [0, 0, 60])
  const buck = board(22, 17, (c) => {
    c.fillStyle = '#1f4f86'
    c.fillRect(0, 0, 22, 17)
    text(c, '5 V', 13, 15, 2.6)
  }, 'pcb-noir')
  buck.add(box(M.black, [-8, 0, -6], [0, 4, 2]), box(M.black, [4, 0, -5], [8, 1.6, 0]))
  buck.position.set(66, -128, stand)
  add('carte', 'Abaisseur vers 5 V', buck, [0, 0, 60])
  add('carte', 'Condensateur de 100 µF', of(rod(M.black, 4, [44, -153, stand + 4], [56, -153, stand + 4]), rod(M.zinc, 3.6, [56, -153, stand + 4], [56.3, -153, stand + 4])), [0, 0, 60])
  add('carte', 'Prise de l’alimentation', of(rod(M.black, 7, [CARD.x[1], -135, 38], [CARD.x[1] + 3, -135, 38]), rod(M.black, 5.4, [CARD.x[1] - 14, -135, 38], [CARD.x[1], -135, 38])), [40, 0, 30])
  const reader = board(39, 59, (c) => {
    c.fillStyle = '#1f4f86'
    c.fillRect(0, 0, 39, 59)
    c.strokeStyle = '#dfe6ee'
    c.lineWidth = 0.5
    for (let i = 0; i < 4; i++) c.strokeRect(3 + i, 3 + i, 33 - 2 * i, 33 - 2 * i)
    text(c, 'RC522', 9, 54, 3.4)
  }, 'pcb-noir')
  // dos contre la plaque, antenne vers le chant de la table
  const rc = of(reader)
  rc.rotation.y = Math.PI
  rc.position.set(-199, -39, 3)
  add('carte', 'Lecteur de puce RC522, dans le dos de la plaque', rc, [0, 0, -60])

  // ---- fils : chacun à part, à plat contre la plaque, sur deux couches, serrés par les attaches
  const wire = (what: string, color: number, way: Vec[], r = 0.7, bend = 4) => add('cables', what, new THREE.Mesh(strand(rounded(way, bend), r, 6), paint(color)), [0, 0, 20])
  const lane = (i: number): [number, number] => [-135 + ((i % 7) - 3) * 1.6, DOUBLE + 1.2 + Math.floor(i / 7) * 1.6]
  /** Le long de la plaque, dans la boîte par son encoche, jusqu'à une broche. */
  const along = (i: number, from: number, [x, y]: readonly [number, number]): Vec[] => {
    const [v, w] = lane(i)
    return [[from, v, w], [x, v, w], [x, y, w], [x, y, stand - 2]]
  }
  const leg = (i: number, up: boolean): [number, number] => [-39.8 + i * 2.54, -135 + (up ? 12.4 : -12.4)]
  const COILS = [0x232528, 0x2f7d46, 0x2660a8, 0xb3261e]
  COILS.forEach((c, i) => {
    const x = motor[0] - 15 - i * 2
    wire('Fil du moteur', c, [[x, y - 23, z], [x, lane(i)[0], z], ...along(i, x, [18 + i * 2.5, -143])])
  })
  ;[0xb3261e, 0x232528].forEach((c, i) => {
    const [x, v] = [-161.2 - i * 1.6, rail.y + 1.3 - i * 2.6]
    wire('Fil du contact', c, [[face + 4.5, v, 43], [face + 4.5, v, 54], [x, v, 54], [x, v, DOUBLE + 1.2], [x, lane(4 + i)[0], DOUBLE + 1.2], ...along(4 + i, x, leg(2 + i, true)).slice(1)])
  })
  ;[0xd9861f, 0xd8c12a, 0x2f7d46, 0x2660a8, 0x7a4b9c, 0x232528, 0xb3261e].forEach((c, i) => {
    const x = -199 + (i - 3) * 1.5
    wire('Fil du lecteur de puce', c, [[x, -66, 3.5], [x, -114, 3.5], [x, -114, lane(6 + i)[1]], [x, lane(6 + i)[0], lane(6 + i)[1]], ...along(6 + i, x, leg(5 + i, i % 2 === 0)).slice(1)])
  })
  const feed = 'Fil du 24 V et du 5 V, dans la boîte'
  wire(feed, 0xb3261e, [[CARD.x[1] - 14, -133, 38], [CARD.x[1] - 18, -120, 38], [76, -120, 38], [75, -122, stand + 1]], 0.9)
  wire(feed, 0x232528, [[CARD.x[1] - 14, -137, 38], [80, -137, 38], [75, -134, stand + 1]], 0.9)
  wire(feed, 0xb3261e, [[56, -122, stand + 1], [53, -114, stand - 2], [-5, -114, stand - 2], [-5, -122, stand - 2]], 0.9)
  wire(feed, 0x232528, [[56, -134, stand + 1], [42, -134, DOUBLE + 1.4], [-3, -134, DOUBLE + 1.4], [-3, -122.6, stand - 2]], 0.9)
  // le câble de l'alimentation garde sa gaine : c'est celui du bloc acheté
  wire('Câble de l’alimentation : basse tension seulement', 0x232528, [[CARD.x[1] + 3, -135, 38], [122, -135, 38], [152, -135, DOUBLE + 2.3], [190, -135, DOUBLE + 2.3], [230, -135, DOUBLE + 2.3], [230, -330, 20]], 2.2, 10)
  // attaches : une boucle de serflex par les deux trous
  for (const { at: [u, v], long } of TIES) {
    const [low, high, h] = [-1.2, DOUBLE + (u > 100 ? 5.6 : 4.2), TIE.half]
    const strap = (a: number, b: number, c: number, d: number) => long ? box(M.white, [u + a, v - 1.2, c], [u + b, v + 1.2, d]) : box(M.white, [u - 1.2, v + a, c], [u + 1.2, v + b, d])
    add('cables', 'Serflex, par deux trous de la plaque', of(strap(-h - 0.5, h + 0.5, high - 1, high), strap(-h - 0.5, h + 0.5, low, low + 1), strap(-h - 0.5, -h + 0.5, low, high), strap(h - 0.5, h + 0.5, low, high), strap(h - 2, h + 2, high - 1, high + 3)), [0, 0, 30])
  }

  // ---- petite planche, d'une seule pièce, vissée au bout des joues
  const small = stopBoxes().find((b) => b.name === 'Petite planche')!
  const back = FENCE - PANEL
  add('petite', `Petite planche : ${small.to[0] - small.from[0]} × ${small.to[1] - small.from[1]} × ${PANEL} mm, d’une seule pièce, à la scie`, sheet(small.from, small.to), [0, 70, -60], 'arm')
  add('petite', `Vis à bois 3 × ${BACK.long} : ${BACK.screws.length}`, of(...BACK.screws.flatMap(([u, h]) => [rod(M.zinc, 1.5, [u, h, back], [u, h, back + BACK.long]), rod(M.zinc, 3, [u, h, back - 0.3], [u, h, back + 2], 1.5)])), [0, 70, -95], 'arm')
  return {
    chunks,
    /** Molettes dévissées de tant de tours. */
    unscrew: (turns: number) => knobs.forEach((o) => { o.rotation.y = turns * 2 * Math.PI }),
    /** La vis et l'accouplement tournent avec le bras. */
    turn: (u: number) => spin.forEach((o) => { o.rotation.y = -(u / 2) * 2 * Math.PI }),
  }
}

/** Encre d'un nom : marqueur noir ; verte ou rouge en simulation, à la demande de l'utilisateur, selon que l'outil est à la bonne place. */
export const INK = { plain: 0x1c1f26, good: 0x1f8a3b, bad: 0xc8281c } as const
/** Trait de marqueur, à plat, vu de dessus : dessiné en blanc, l'encre vient de la matière, pour la changer. La souris et la mesure passent à travers. */
const marker = (w: number, d: number, at: Vec, draw: (c: CanvasRenderingContext2D) => void) => {
  const map = canvasTexture(256, Math.round((256 * d) / w), (c) => {
    c.strokeStyle = c.fillStyle = '#ffffff'
    c.lineCap = c.lineJoin = 'round'
    draw(c)
  })
  const ink = new THREE.MeshStandardMaterial({ map, color: INK.plain, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), ink)
  mesh.position.set(...at)
  mesh.raycast = () => {}
  return mesh
}
/** Noms des places, écrits au marqueur sur la table, avec une flèche jusqu'au bord : elle tombe en face de celle de l'outil. */
export const createMarks = () => of(...STOP_PLACES.map((s) => marker(MARK.high * 2.5, -2 * MARK.z - 4, [s.x + MARK.x, 0.3, MARK.z], (c) => {
  c.font = 'bold 104px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'
  c.textAlign = 'center'
  c.fillText(s.id, 128, 92)
  c.lineWidth = 15
  c.beginPath()
  c.moveTo(128, 122)
  c.lineTo(128, 200)
  c.moveTo(92, 166)
  c.lineTo(128, 202)
  c.lineTo(164, 166)
  c.stroke()
})))
/** Planche d'exemple, de la lame à la butée ; */
export const createPlank = () => {
  const mesh = box(paint(0xe0bf8c, 0.8), [0, 0, FENCE], [1, 27, FENCE + 140])
  return {
    mesh,
    fit: (s: StopPlace, u: number): void => {
      const long = stopLength(s, u)
      mesh.scale.x = long
      mesh.position.x = -(long + STOP.kerf) / 2
    },
  }
}
