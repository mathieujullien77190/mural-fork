import * as THREE from 'three'
import type { TakeModule } from '#lib/cad'
import { BEARING, CONTACT, rounded, type Vec } from '#lib/hardware'
import { board as sheet, canvasTexture, createLinear, hexagon, inkEdges, limitSwitch, material, plywood, print, screw as screwM3, strand, text, underInk } from '#lib/three'
import { createElectronics, PLUGS } from './electronics.ts'
import { box, of, paint, rod } from './forms.ts'
import { BACK, CARD, DOUBLE, FENCE, MARK, PANEL, railHoles, REST, STOP, STOP_AXES, STOP_PLACES, stopBoxes, stopHoles, stopKnob, stopLength, stopPlates, TIE, TIES, WOOD, type StopPlace, type StopPlate } from './sizes.ts'

export type Group = 'Bois' | 'Mouvement' | 'Électronique' | 'Fixation' | 'Établi'
export interface Part { id: string; label: string; group: Group; info: string }
export const PARTS: Part[] = [
  { id: 'corps', label: 'Corps', group: 'Bois', info: 'Contreplaqué de 10 mm, celui de l’affleureuse, découpé à la CNC ; doublé pour la plaque. Tenons et trous sortent de la machine.' },
  { id: 'bras', label: 'Bras', group: 'Bois', info: 'Il passe au-dessus de la table, jusqu’au guide. Le bois bute sur sa joue de droite.' },
  { id: 'boite', label: 'Boîte de la carte', group: 'Bois', info: 'En 10 mm aussi, emboîtée dans la plaque. Le couvercle tient en force, sans vis.' },
  { id: 'tel', label: 'Repose-téléphone', group: 'Bois', info: 'Sur la boîte de la carte, qui ne bouge pas : deux joues penchées et un rebord, emboîtés et collés. À la taille de ton Crosscall Core-M6, cotes des revendeurs, sans coque. Il ne tient que par son poids : enlève-le avant de déplacer l’outil.' },
  { id: 'petite', label: 'Petite planche', group: 'Bois', info: 'D’une seule pièce de contreplaqué de 15, coupée à la scie. Derrière le bois, vissée au bout du bras : elle le suit. Sa face est dans la ligne du guide de la scie.' },
  { id: 'rail', label: 'Rail et patins', group: 'Mouvement', info: 'MGN12 de 400 mm, deux patins longs : ils gardent le bras d’équerre.' },
  { id: 'vis', label: 'Vis sans fin', group: 'Mouvement', info: 'T8 au pas de 2 mm, entre deux paliers. Moteur arrêté, elle ne recule pas toute seule. L’écrou à ressort mange le jeu.' },
  { id: 'moteur', label: 'Moteur', group: 'Mouvement', info: 'NEMA 17, un des deux qui restent du lot de l’affleureuse. Il ne tourne que lame arrêtée, et quand tu appuies.' },
  { id: 'contact', label: 'Contact de départ', group: 'Électronique', info: 'Au retour au départ, le patin vient le toucher : la carte sait alors où est le bras.' },
  { id: 'carte', label: 'Carte et pilote', group: 'Électronique', info: 'MKS DLC32 V2.1, la même que la table d’affleureuse : elle fait son propre Wi-Fi, et le pilote s’enfiche dessus. Aucun 230 V dedans. Ne branche jamais rien sur sa prise TTL : sa broche V sort du 24 V.' },
  { id: 'cables', label: 'Fils et attaches', group: 'Électronique', info: 'Fils séparés, sans gaine autour, à plat contre la plaque. Des serflex dans ses trous les tiennent. Seule l’alimentation garde son câble d’origine.' },
  { id: 'visserie', label: 'Visserie', group: 'Fixation', info: 'Vis M3 du rail, des patins, du moteur et de l’écrou ; M4 des paliers.' },
  { id: 'fixation', label: 'Tourillons et molette', group: 'Fixation', info: 'Tout se fait par devant. Deux tourillons en acier, collés dans la plaque, entrent dans les bagues du renfort : ils placent l’outil et le portent. Une seule molette, à gauche, le plaque contre le renfort.' },
]
/** `home` : ce qu'il suit. `away` : d'où il vient, vue éclatée. */
export interface StopChunk { part: string; what: string; home: 'tool' | 'arm' | 'lock'; away: Vec; object: THREE.Group }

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
/** L'outil entier, aux cotes de `sizes.ts` : le même ici et sur l'établi. `take` : pièces tirées de la CAO ; sans elle, le moteur est un bloc. */
export const createStop = (take: TakeModule | null) => {
  const { thread, rail, pin, knob, coupler, motor, near, far, bearing } = STOP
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
    const id = part.startsWith('Repose') ? 'tel' : part.startsWith('Boîte') ? 'boite' : arm ? 'bras' : 'corps'
    const away: Vec = part.startsWith('Repose') ? [0, 60, 50] : part.startsWith('Boîte') ? [0, part.endsWith('dessous') ? -40 : 0, part.endsWith('couvercle') ? 130 : 30] : part.startsWith('Support') ? [0, 0, 45] : arm ? [0, 70, 0] : [0, 0, 0]
    from[part] = [id, away, arm ? 'arm' : 'tool']
  }
  for (const [part, [id, away, home]] of Object.entries(from)) add(id, `${part} : ${size(part)}`, wood(plates, part), away, home)

  // trait fin sur le chant du dessus, à la demande de l'utilisateur : en face de celui de la table, l'outil est à sa place
  add('corps', 'Trait au marqueur, en face de celui de la table', line(DOUBLE, [MARK.x, STOP.top + 0.3, DOUBLE / 2]))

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

  // ---- tourillons, collés dans la plaque, et molette
  const tip = DOUBLE - pin.long
  add('fixation', `Tourillons en acier de ${pin.size} × ${pin.long} mm : ${pin.at.length}`, of(...pin.at.map((u) => of(rod(M.steel, pin.size / 2, [u, pin.y, DOUBLE - 0.1], [u, pin.y, tip + 1]), rod(M.steel, pin.size / 2, [u, pin.y, tip + 1], [u, pin.y, tip], pin.size / 2 - 1)))), [0, 0, -50])
  const star = new THREE.Shape(Array.from({ length: 72 }, (_, i) => new THREE.Vector2((knob.head - 3 + 2 * Math.cos((i * 6 * Math.PI) / 36)) * Math.cos((i * Math.PI) / 36), (knob.head - 3 + 2 * Math.cos((i * 6 * Math.PI) / 36)) * Math.sin((i * Math.PI) / 36))))
  // la tige vers la table, la tête devant
  const grip = new THREE.Group()
  grip.add(rod(M.steel, 4, [0, 0, -knob.long], [0, 0, 0]), rod(M.zinc, 8, [0, 0, -1.6], [0, 0, 0]), rod(M.black, 8, [0, 0, 0], [0, 0, 4]), new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 12, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, curveSegments: 4 }).translate(0, 0, 5), M.black))
  grip.position.set(knob.at, knob.y, DOUBLE + 1.6)
  add('fixation', `Vis M8 × ${knob.long} à molette`, of(grip), [0, 0, 80], 'lock')

  // ---- carte et pilote, dans la boîte
  for (const { what, object } of createElectronics(take)) add('carte', what, object, [0, 0, 60])

  // ---- fils : chacun à part, à plat contre la plaque, serrés par les attaches
  const wire = (what: string, color: number, way: Vec[], r = 0.7, bend = 4) => add('cables', what, new THREE.Mesh(strand(rounded(way, bend), r, 6), paint(color)), [0, 0, 20])
  const lane = (i: number): [number, number] => [-135 + (i - 2.5) * 1.6, DOUBLE + 1.2]
  const { top, motor: coils, limit, jack } = PLUGS
  /** Dans la boîte : monte à gauche de la carte, longe son bord du haut, puis redescend dans sa prise. `way` : au-dessus de la prise. */
  const inside = (i: number, x: number, way: Vec[]): Vec[] => {
    const [[v, w], z] = [lane(i), DOUBLE + 2.5 + i * 1.6]
    const up = -36 - i * 1.6
    return [[up, v, w], [up, -112, z], [x, -112, z], [x, -114.9, z], ...way]
  }
  // noir 2B, vert 2A, rouge 1A, bleu 1B : l'ordre de la carte
  ;[0x232528, 0x2f7d46, 0xb3261e, 0x2660a8].forEach((c, i) => {
    const x = motor[0] - 15 - i * 2
    const [[v, w], u] = [lane(i), coils.x[i]]
    wire('Fil du moteur', c, [[x, y - 23, z], [x, v, z], [x, v, w], ...inside(i, u, [[u, -114.9, top + 3], [u, coils.y, top + 3], [u, coils.y, top - 1]])], 0.7, 1.2)
  })
  // blanc sur S, noir sur G ; jamais rien sur 5V
  ;[0x232528, 0xe9e7e0].forEach((c, i) => {
    const [x, v] = [-161.2 - i * 1.6, rail.y + 1.3 - i * 2.6]
    const [l, w] = lane(4 + i)
    const [u, h, high] = [limit.x + i * 2.2, limit.y[1 - i], top + 3 + i * 1.8]
    wire('Fil du contact', c, [[face + 4.5, v, 43], [face + 4.5, v, 54], [x, v, 54], [x, v, w], [x, l, w], ...inside(4 + i, u, [[u, -114.9, high], [u, h, high], [limit.x, h, high], [limit.x, h, top - 1]])], 0.7, 1)
  })
  // le câble de l'alimentation garde sa gaine : c'est celui du bloc acheté
  const low = CARD.y[0] - 3
  wire('Câble de l’alimentation : basse tension seulement', 0xe9e7e0, [[jack.x + jack.long, jack.y - 6.5, jack.z], [CARD.slot[0][1] - 4, low, jack.z], [128, low, jack.z], [128, -165, DOUBLE + 2.3], [190, -165, DOUBLE + 2.3], [230, -165, DOUBLE + 2.3], [230, -330, 32]], 2.2, 10)
  // attaches : une boucle de serflex par les deux trous
  for (const { at: [u, v], long } of TIES) {
    const [low, high, h] = [-1.2, DOUBLE + (u > 100 ? 5.6 : 3.4), TIE.half]
    const strap = (a: number, b: number, c: number, d: number) => long ? box(M.white, [u + a, v - 1.2, c], [u + b, v + 1.2, d]) : box(M.white, [u - 1.2, v + a, c], [u + 1.2, v + b, d])
    add('cables', 'Serflex, par deux trous de la plaque', of(strap(-h - 0.5, h + 0.5, high - 1, high), strap(-h - 0.5, h + 0.5, low, low + 1), strap(-h - 0.5, -h + 0.5, low, high), strap(h - 0.5, h + 0.5, low, high), strap(h - 2, h + 2, high - 1, high + 3)), [0, 0, 30])
  }

  // ---- son téléphone, posé sur les joues ; son écran montre l'application en simulation (`scene.ts`), noir ailleurs
  const [w, h, t] = REST.phone
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(...REST.screen), paint(0x050607, 0.25))
  screen.position.set(0, h / 2, t + 0.3)
  const phone = of(box(M.black, [-w / 2, 0, 0], [w / 2, h, t]), screen)
  phone.rotation.x = -Math.atan(REST.lean / REST.tall)
  phone.position.set((REST.cheeks[0] + REST.cheeks[1] + WOOD) / 2, CARD.y[1] + 0.4, REST.foot + 0.6)
  add('tel', 'Crosscall Core-M6', phone, [0, 60, 110])

  // ---- petite planche, d'une seule pièce, vissée au bout des joues
  const small = stopBoxes().find((b) => b.name === 'Petite planche')!
  const back = FENCE - PANEL
  add('petite', `Petite planche : ${small.to[0] - small.from[0]} × ${small.to[1] - small.from[1]} × ${PANEL} mm, d’une seule pièce, à la scie`, sheet(small.from, small.to), [0, 70, -60], 'arm')
  add('petite', `Vis à bois 3 × ${BACK.long} : ${BACK.screws.length}`, of(...BACK.screws.flatMap(([u, h]) => [rod(M.zinc, 1.5, [u, h, back], [u, h, back + BACK.long]), rod(M.zinc, 3, [u, h, back - 0.3], [u, h, back + 2], 1.5)])), [0, 70, -95], 'arm')
  return {
    chunks,
    /** Écran du téléphone. */
    screen,
    /** Molette dévissée de tant de tours. */
    unscrew: (turns: number) => { grip.rotation.z = turns * 2 * Math.PI },
    /** La vis et l'accouplement tournent avec le bras. */
    turn: (u: number) => spin.forEach((o) => { o.rotation.y = -(u / 2) * 2 * Math.PI }),
  }
}

/** Encre d'un nom : marqueur noir ; verte ou rouge en simulation, à la demande de l'utilisateur, selon que l'outil est à la bonne place. */
export const INK = { plain: 0x1c1f26, good: 0x1f8a3b, bad: 0xc8281c } as const
/** Trait de marqueur, à plat, vu de dessus : dessiné en blanc, l'encre vient de la matière, pour la changer. La souris et la mesure passent à travers. */
const marker = (w: number, d: number, at: Vec, draw?: (c: CanvasRenderingContext2D) => void) => {
  const map = draw && canvasTexture(256, Math.round((256 * d) / w), (c) => {
    c.strokeStyle = c.fillStyle = '#ffffff'
    c.lineCap = c.lineJoin = 'round'
    draw(c)
  })
  const ink = new THREE.MeshStandardMaterial({ ...(map && { map }), color: INK.plain, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), ink)
  mesh.position.set(...at)
  mesh.raycast = () => {}
  return mesh
}
/** Tube au ras du bois, ouvert : une bague ou un insert. */
const tube = (m: THREE.Material, outer: number, inner: number, long: number, x: number, y: number) => {
  const ring = new THREE.Shape().absarc(0, 0, outer, 0, 2 * Math.PI, false) as THREE.Shape
  ring.holes.push(new THREE.Path().absarc(0, 0, inner, 0, 2 * Math.PI, true) as THREE.Path)
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: long, bevelEnabled: false, curveSegments: 16 }), m)
  mesh.position.set(x, y, -long)
  return mesh
}
/** Bagues des tourillons et inserts des molettes, creux, dans les trous du bord (`stopPockets`), à la demande de l'utilisateur : les mêmes ici et sur l'établi. */
export const createSockets = (steel: THREE.Material) => {
  const { pin, knob } = STOP
  const holes = STOP_PLACES.flatMap(stopHoles)
  return [
    { what: `Bagues en acier des tourillons, percées à ${pin.size} : ${holes.length}`, object: of(...holes.map((x) => tube(steel, pin.bush / 2, pin.size / 2, pin.sleeve, x, pin.y))) },
    { what: `Inserts M8 des molettes : ${STOP_PLACES.length}`, object: of(...STOP_PLACES.map((s) => tube(steel, knob.wide / 2, 4, knob.insert, stopKnob(s), knob.y))) },
  ]
}
/** Trait fin, d'un bord à l'autre, à la demande de l'utilisateur : le même sur l'outil et sur la table. */
const line = (long: number, at: Vec) => marker(1.3, long, at)
/** Noms des places, écrits au marqueur sur la table, avec un trait jusqu'au bord : il tombe en face de celui de l'outil. */
export const createMarks = () => of(...STOP_PLACES.flatMap((s) => [
  marker(MARK.high * 2.5, MARK.high * 1.2, [s.x + MARK.x, 0.3, MARK.z - MARK.high * 0.6], (c) => {
    c.font = 'bold 104px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'
    c.textAlign = 'center'
    c.fillText(s.id, 128, 92)
  }),
  line(-MARK.z - 4, [s.x + MARK.x, 0.3, (MARK.z + 4) / 2]),
]))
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
