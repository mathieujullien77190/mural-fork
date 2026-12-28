import * as THREE from 'three'
import type { TakeModule } from '#lib/cad'
import { boardPrint, driver, fuse, inkEdges, material, outward, quality, RoundedLine, underInk, woodMaterials } from '#lib/three'
import { BOLTS, type Vec } from './calc/bolts.ts'
import { CABLES, COIL, JACK, routerCord } from './calc/cables.ts'
import { BEARING, BOARD_AT, COUPLER, FENCE, LIFT, NUT8, PHONE, PLY, ROUTER, SCREW, STICK, SWITCH } from './calc/layout.ts'
import { CUTTERS, RACK, SHANK } from './calc/rack.ts'
import { CLAMP, COLLAR_DOWELS, CORD, DOWEL, DOWELS, FENCE_HOLES, FENCE_SWITCH, LIFT_HOLES, LIFT_SWITCH, NUT_FACE, PHONE_AT, PLATES, type Moving, type Plate } from './calc/plates.ts'

export interface Part {
  id: string
  label: string
  group: 'Table' | 'Hauteur de la fraise' | 'Butée' | 'Électronique'
  info: string
}
export interface Unit {
  key: string
  label: string
}
export const PARTS: Part[] = [
  { id: 'table', label: 'Plateau', group: 'Table', info: 'Deux couches de 10 mm collées, sans goujon. Dessus, une plaque de 39 × 31 cm d’un seul morceau autour de la fraise, et quatre bouts. Celle du dessus laisse un rebord où se pose l’anneau.' },
  { id: 'anneau', label: 'Anneau', group: 'Table', info: 'Se retire pour changer de fraise : trois vis. Refais-en avec un trou plus petit, juste plus grand que ta fraise : le bois est mieux tenu.' },
  { id: 'caisson', label: 'Caisson', group: 'Table', info: 'Côtés, dos et traverses en deux couches de 10 mm, en morceaux aux joints décalés. Ouvert devant et dessous : les copeaux tombent, et l’affleureuse respire.' },
  { id: 'ratelier', label: 'Râtelier des fraises', group: 'Table', info: 'Devant, posé sur la traverse du bas, six fraises de chaque côté. Le milieu reste libre pour passer l’affleureuse. Trous de 6,5 mm.' },
  { id: 'fraises', label: 'Fraises rangées', group: 'Table', info: 'Les 12 fraises du coffret Tivoly, tranchant en haut : prends-les par la queue, avec des gants. Diamètres relevés au dos du coffret, formes simplifiées.' },
  { id: 'module-hauteur', label: 'Cadre du module', group: 'Hauteur de la fraise', info: 'Porte les deux rails, la vis et son moteur. Deux joues et un dos en font une boîte rigide.' },
  { id: 'rails-hauteur', label: 'Rails et patins', group: 'Hauteur de la fraise', info: 'Deux rails MGN12 de 200 mm, deux patins longs chacun. Ce sont eux qui guident, pas la vis.' },
  { id: 'vis-hauteur', label: 'Vis, écrou et palier', group: 'Hauteur de la fraise', info: 'Vis T8 au pas de 2 mm : elle retient le poids même sans courant. L’écrou à ressort supprime le jeu.' },
  { id: 'moteur-hauteur', label: 'Moteur', group: 'Hauteur de la fraise', info: 'NEMA 17 du lot de 5 déjà commandé pour la V1.' },
  { id: 'chariot', label: 'Chariot', group: 'Hauteur de la fraise', info: 'Monte et descend de 60 mm. Tout en haut, la pince dépasse de la table pour changer de fraise.' },
  { id: 'collier', label: 'Collier', group: 'Hauteur de la fraise', info: 'Quatre couches de 10 mm collées sur deux tourillons, serrées par un boulon M6. Diamètre estimé à 65 mm : mesure le tien avant de découper.' },
  { id: 'affleureuse', label: 'Affleureuse', group: 'Hauteur de la fraise', info: 'Metabo FM 500-6, sans sa semelle, la pince en haut. Son câble sort derrière, au ras de l’établi. Forme et cotes estimées sur photo.' },
  { id: 'fraise', label: 'Fraise', group: 'Hauteur de la fraise', info: 'Queue de 6 mm. Son diamètre suit celui que tu tapes.' },
  { id: 'butee', label: 'Butée', group: 'Butée', info: 'Face et semelle à l’équerre, quatre renforts. Elle glisse à 1 mm au-dessus de la table.' },
  { id: 'aspiration', label: 'Carter d’aspiration', group: 'Butée', info: 'Derrière l’ouverture, avec un trou de 36 mm pour le tuyau. À adapter à ton aspirateur.' },
  { id: 'telephone', label: 'Support du téléphone', group: 'Butée', info: 'Ton Crosscall posé à plat sur le carter, dans un cadre de bois collé contre la butée. Creux pour les boutons et les doigts, ouvert à droite pour la prise. Touche-le seulement fraise arrêtée : il est derrière elle.' },
  { id: 'protecteur', label: 'Protecteur', group: 'Butée', info: 'Tablette de bois au-dessus de la fraise, dessinée pour une planche de 18 mm. Deux molettes la montent ou la descendent : 2 mm au-dessus de la planche, et jamais sur le chemin de la fraise.' },
  { id: 'bras', label: 'Bras', group: 'Butée', info: 'Un à chaque bout, hors du plateau : aucune fente dans la table. Chacun a son moteur, et une molette pour le bloquer.' },
  { id: 'rails-butee', label: 'Rails et patins', group: 'Butée', info: 'Un rail MGN12 de 300 mm par côté, deux patins longs.' },
  { id: 'vis-butee', label: 'Vis, écrous et paliers', group: 'Butée', info: 'La même vis que pour la hauteur, une de chaque côté.' },
  { id: 'module-butee', label: 'Tablettes', group: 'Butée', info: 'Tiennent les paliers, les moteurs et les contacts, collées dans les côtés.' },
  { id: 'moteurs-butee', label: 'Moteurs', group: 'Butée', info: 'Deux moteurs, qui se remettent d’équerre à chaque prise d’origine : chacun s’arrête sur son propre contact.' },
  { id: 'carte', label: 'Carte', group: 'Électronique', info: 'MKS DLC32, la même que les robots, avec trois pilotes.' },
  { id: 'boite', label: 'Boîte de la carte', group: 'Électronique', info: 'Derrière la table, loin des copeaux. Les câbles sortent par-dessous.' },
  { id: 'contacts', label: 'Contacts de fin de course', group: 'Électronique', info: 'Donnent le zéro : un pour la hauteur, un par côté pour la butée.' },
  { id: 'cables', label: 'Câbles', group: 'Électronique', info: 'Chaque fil va de sa broche à celle de la carte, comme dans la page Câblage. Tous fixes : rien ne plie quand la machine bouge.' },
  { id: 'fixations', label: 'Vis et boulons', group: 'Électronique', info: 'Quantités dans la page Achats.' },
]
const PAIR = new Map(PARTS.map((p) => [p.id, p]))

/** Tube qui suit des points, coins arrondis. */
const tube = (way: Vec[], r: number, bend = 14): THREE.TubeGeometry => {
  const path = new RoundedLine(way.map((v) => new THREE.Vector3(...v)), bend)
  return new THREE.TubeGeometry(path, path.pts.length - 1, r, 12)
}
class Helix extends THREE.Curve<THREE.Vector3> {
  r: number
  length: number
  turns: number
  constructor(r: number, length: number, turns: number) {
    super()
    this.r = r
    this.length = length
    this.turns = turns
  }
  override getPoint(t: number, target = new THREE.Vector3()) {
    const a = t * this.turns * 2 * Math.PI
    return target.set(this.r * Math.cos(a), t * this.length, this.r * Math.sin(a))
  }
}

/** La table et ses deux réglages. */
export const createMachine = (take: TakeModule) => {
  // tranche unie : les planches sont bordées d'un trait noir, pas leurs couches
  const wood = { face: underInk(woodMaterials().face), edge: underInk(new THREE.MeshStandardMaterial({ color: 0xa9743f, roughness: 0.9, side: THREE.DoubleSide })) }
  const M = {
    steel: material('acier'),
    brushed: material('acier-brosse'),
    alu: material('alu'),
    brass: material('laiton'),
    black: material('plastique-noir'),
    /** Creux dessinés en noir, posés sur une face : passent devant elle, sinon ils scintillent de loin. */
    mark: new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    white: material('plastique-blanc'),
    red: material('plastique-rouge'),
    green: new THREE.MeshStandardMaterial({ color: 0x1d4a3c, roughness: 0.55 }),
    birch: new THREE.MeshStandardMaterial({ color: 0xe6cfa3, roughness: 0.8 }),
  }
  const group = new THREE.Group()
  const lift = new THREE.Group()
  const fence = new THREE.Group()
  group.add(lift, fence)
  const home: Record<Moving, THREE.Group> = { fixe: group, chariot: lift, butee: fence }
  const meshes: { mesh: THREE.Mesh; part: string; unit: string }[] = []
  let count = 0
  /** Pose un objet et le rattache à sa pièce ; un appel, un élément qui se cache. */
  const put = <T extends THREE.Object3D>(parent: THREE.Object3D, id: string, label: string, o: T, x = 0, y = 0, z = 0): T => {
    const part = PAIR.get(id)
    if (!part) throw new Error(`pièce inconnue : ${id}`)
    const unit: Unit = { key: `${id}-${count++}`, label: label || part.label }
    o.position.set(x, y, z)
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return
      c.userData.part = part
      c.userData.unit = unit
      c.castShadow = c.receiveShadow = true
      meshes.push({ mesh: c, part: id, unit: unit.key })
    })
    parent.add(o)
    return o
  }
  const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  /** Cylindre le long de l'axe 0 (x), 1 (y) ou 2 (z), centré. */
  const cyl = (axis: 0 | 1 | 2, r: number, length: number, m: THREE.Material, sides = 32) => {
    const g = new THREE.CylinderGeometry(r, r, length, sides)
    if (axis === 0) g.rotateZ(Math.PI / 2)
    if (axis === 2) g.rotateX(Math.PI / 2)
    const mesh = new THREE.Mesh(g, m)
    mesh.userData.round = axis
    return mesh
  }
  const at = <T extends THREE.Object3D>(g: THREE.Group, o: T, x: number, y: number, z: number): T => {
    o.position.set(x, y, z)
    g.add(o)
    return o
  }

  // ---- bois ----
  /** Côtés d'un trou rond (deux fois `curveSegments`) : un goujon qui en a autant le bouche sans fente. */
  const ROUND = quality.round
  const plank = (p: Plate) => {
    // z et v du plan changent de signe pour garder un repère direct
    const s = p.plane === 'xy' ? [1, 1] : p.plane === 'zy' ? [-1, 1] : [1, -1]
    const line = (pts: readonly (readonly number[])[]) => pts.map(([u, v]) => new THREE.Vector2(u * s[0], v * s[1]))
    const points = line(p.outline)
    const shape = new THREE.Shape(THREE.ShapeUtils.isClockWise(points) ? points.reverse() : points)
    shape.holes = [...p.slots.map((h) => new THREE.Path(line(h))), ...p.round.map(([u, v, r]) => new THREE.Path().absarc(u * s[0], v * s[1], r, 0, 2 * Math.PI, true))]
    const g = new THREE.ExtrudeGeometry(shape, { depth: p.t, bevelEnabled: false, curveSegments: ROUND / 2 })
    const turn = new THREE.Matrix4()
    if (p.plane === 'zy') turn.makeRotationY(Math.PI / 2)
    if (p.plane === 'xz') turn.makeRotationX(-Math.PI / 2)
    g.applyMatrix4(turn)
    const m = new THREE.Mesh(g, [wood.face, wood.edge])
    m.userData.plate = p
    inkEdges(m, shape, p.t, ROUND / 2, turn)
    const off: Vec = p.plane === 'xy' ? [0, 0, p.from] : p.plane === 'zy' ? [p.from, 0, 0] : [0, p.from, 0]
    put(home[p.group], p.part, p.label, m, ...off)
  }
  PLATES.forEach(plank)
  for (const { part, group: g, plane, from, u, v } of DOWELS) {
    const mid = from + DOWEL.length / 2
    const [axis, spot]: [0 | 1 | 2, Vec] = plane === 'xy' ? [2, [u, v, mid]] : plane === 'zy' ? [0, [mid, v, u]] : [1, [u, mid, v]]
    put(home[g], part, 'Goujon de 8 mm', cyl(axis, DOWEL.radius, DOWEL.length, M.birch, ROUND), ...spot)
  }
  for (const [x, z] of COLLAR_DOWELS) put(lift, 'collier', 'Tourillon de 8 mm', cyl(1, 4, 4 * PLY, M.birch, ROUND), x, CLAMP.y + PLY / 2, z)

  // ---- téléphone, sur sa feutrine ----
  {
    const phone = new THREE.Group()
    at(phone, box(PHONE.length, PHONE.thick, PHONE.width, M.black), 0, PHONE.felt + PHONE.thick / 2, 0)
    at(phone, box(PHONE.length - 26, 0.4, PHONE.width - 12, new THREE.MeshStandardMaterial({ color: 0x23394d, roughness: 0.15 })), 0, PHONE.felt + PHONE.thick, 0)
    put(fence, 'telephone', 'Crosscall Core-M6', phone, 0, PHONE_AT.y, PHONE_AT.z)
  }

  // ---- rails : trous lamés, patin avec ses deux bouts noirs ----
  const rail = (length: number, holes: number[]) => {
    const g = new THREE.Group() // le long de y, du bois (z = 0) vers z
    const shape = new THREE.Shape([[-6, 0], [6, 0], [6, 2.6], [5, 3.6], [5, 5], [6, 6], [6, 7.6], [5.6, 8], [-5.6, 8], [-6, 7.6], [-6, 6], [-5, 5], [-5, 3.6], [-6, 2.6]].map(([x, z]) => new THREE.Vector2(x, -z)))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2).rotateX(-Math.PI / 2), M.steel))
    for (const h of holes) at(g, cyl(2, 3, 0.3, M.mark, 24), 0, h, 8)
    return g
  }
  const block = () => {
    const g = new THREE.Group()
    const shape = new THREE.Shape([[-13.5, 3], [-6.6, 3], [-6.6, 8.6], [6.6, 8.6], [6.6, 3], [13.5, 3], [13.5, 13], [-13.5, 13]].map(([x, z]) => new THREE.Vector2(x, -z)))
    const slice = (length: number, y: number, m: THREE.Material) => at(g, new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false }).rotateX(-Math.PI / 2), m), 0, y, 0)
    slice(33.4, -16.7, M.brushed)
    slice(6, -22.7, M.black)
    slice(6, 16.7, M.black)
    return g
  }
  const mid = LIFT.rail.top - LIFT.rail.length / 2
  for (const k of [-1, 1]) {
    put(group, 'rails-hauteur', 'Rail MGN12 de 200 mm', rail(LIFT.rail.length, LIFT_HOLES.map((y) => y - mid)), k * LIFT.rail.x, mid, -73)
    for (const y of LIFT.blocks) put(lift, 'rails-hauteur', 'Patin MGN12H', block(), k * LIFT.rail.x, y, -73)
  }
  const fenceMid = FENCE.rail.back + FENCE.rail.length / 2
  // couché : y du rail devient z, et il regarde vers l'extérieur
  const lay = (o: THREE.Group, k: number) => {
    o.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, k, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(k, 0, 0)))
    return o
  }
  for (const k of [-1, 1]) {
    put(group, 'rails-butee', 'Rail MGN12 de 300 mm', lay(rail(FENCE.rail.length, FENCE_HOLES.map((z) => z - fenceMid)), k), k * 288, FENCE.rail.y, fenceMid)
    for (const z of FENCE.blocks) put(fence, 'rails-butee', 'Patin MGN12H', lay(block(), k), k * 288, FENCE.rail.y, z)
  }

  // ---- vis, palier, accouplement, moteur : le même module trois fois. Dessiné vers le haut, moteur en bas ----
  const thread = new THREE.TubeGeometry(new Helix(3.6, SCREW.length - 2, (SCREW.length - 2) / SCREW.lead), 3000, 0.62, 5)
  const screw = () => {
    const g = new THREE.Group()
    at(g, cyl(1, 3.6, SCREW.length, M.steel), 0, SCREW.length / 2, 0)
    at(g, new THREE.Mesh(thread, M.steel), 0, 1, 0)
    return g
  }
  /** Palier posé en y = 0 ; ses oreilles le long de x. */
  const bearing = () => {
    const g = new THREE.Group()
    const s = new THREE.Shape()
    const [w, l] = [BEARING.width / 2, BEARING.length / 2]
    s.absarc(l - 6, 0, 6, -Math.PI / 2 + 0.6, Math.PI / 2 - 0.6, false).absarc(0, 0, w, Math.PI / 2 - 0.65, Math.PI / 2 + 0.65, false).absarc(6 - l, 0, 6, Math.PI / 2 + 0.6, 1.5 * Math.PI - 0.6, false).absarc(0, 0, w, 1.5 * Math.PI - 0.65, 1.5 * Math.PI + 0.65, false)
    s.holes = [-1, 1].map((k) => new THREE.Path().absarc(k * BEARING.holes, 0, 2.4, 0, 2 * Math.PI, true))
    s.holes.push(new THREE.Path().absarc(0, 0, 8, 0, 2 * Math.PI, true))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 5, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2), M.brushed))
    const ring = new THREE.LatheGeometry([[4, 0.4], [11, 0.4], [11, 9], [9, 9], [6.5, 9.2], [6.5, BEARING.depth], [4, BEARING.depth], [4, 0.4]].map(([r, y]) => new THREE.Vector2(r, y)), 36)
    g.add(new THREE.Mesh(ring, M.steel))
    at(g, cyl(0, 1.5, 0.6, M.black), 6.4, 11, 0)
    return g
  }
  /** Écrou anti-jeu : bride en y = 0, ressort au-dessus ; ses trous le long de x. */
  const nut = () => {
    const g = new THREE.Group()
    const s = new THREE.Shape([[-NUT8.length / 2, -NUT8.width / 2], [NUT8.length / 2, -NUT8.width / 2], [NUT8.length / 2, NUT8.width / 2], [-NUT8.length / 2, NUT8.width / 2]].map(([x, y]) => new THREE.Vector2(x, y)))
    s.holes = [[0, 3.7], [-NUT8.holes, 1.4], [NUT8.holes, 1.4]].map(([x, r]) => new THREE.Path().absarc(x, 0, r, 0, 2 * Math.PI, true))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: NUT8.flange, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2), M.brass))
    g.add(new THREE.Mesh(new THREE.LatheGeometry([[4.1, NUT8.flange], [5, NUT8.flange], [5, 18.3], [6.8, 18.3], [6.8, NUT8.total], [4.1, NUT8.total], [4.1, NUT8.flange]].map(([r, y]) => new THREE.Vector2(r, y)), 32), M.brass))
    at(g, new THREE.Mesh(new THREE.TubeGeometry(new Helix(5.8, 14, 7), 160, 0.45, 6), M.steel), 0, 3.9, 0)
    return g
  }
  const coupler = () => {
    const g = new THREE.Group()
    const [R, L] = [COUPLER.radius, COUPLER.length]
    const line: number[][] = [[4, 0], [R, 0], [R, 7]]
    for (let y = 8; y <= 17; y += 2.4) line.push([R, y], [R - 2.4, y + 0.2], [R - 2.4, y + 0.9], [R, y + 1.1])
    line.push([R, L], [4, L], [4, 0])
    g.add(new THREE.Mesh(new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), 36), M.alu))
    for (const y of [3.5, L - 3.5]) at(g, cyl(0, 1.5, 0.4, M.mark), R, y, 0)
    return g
  }
  /** Moteur, face en y = 0, axe vers le haut ; prise vers +z. */
  const motor = () => {
    const g = new THREE.Group()
    const m = take('moteur-gauche', [-44.75, 54, -42.72])
    m.rotation.x = Math.PI
    // la CAO a son axe vers -y : retournée, la prise passe derrière
    g.add(m)
    return g
  }
  const spinning: { o: THREE.Object3D; axis: 'lift' | 'fence' }[] = []
  /** `turn` : du repère du module (y vers la vis) à la table. */
  const drive = (parts: { screw: string; motor: string }, axis: 'lift' | 'fence', basis: THREE.Matrix4, place: (y: number) => Vec, moving: THREE.Group, marks: { screw: number; bearing: number; motor: number; nut: number }) => {
    const set = (parent: THREE.Object3D, id: string, label: string, make: THREE.Object3D, y: number, spin = false) => {
      const g = new THREE.Group()
      g.add(make)
      g.setRotationFromMatrix(basis)
      if (spin) spinning.push({ o: make, axis })
      put(parent, id, label, g, ...place(y))
    }
    set(group, parts.screw, 'Vis T8 de 250 mm', screw(), marks.screw, true)
    set(group, parts.screw, 'Palier KFL08', bearing(), marks.bearing)
    set(group, parts.screw, 'Accouplement 5 → 8 mm', coupler(), marks.screw - COUPLER.length / 2 + 1, true)
    set(moving, parts.screw, 'Écrou anti-jeu', nut(), marks.nut)
    set(group, parts.motor, 'Moteur NEMA 17', motor(), marks.motor)
  }
  // hauteur : prise du moteur vers l'arrière
  drive({ screw: 'vis-hauteur', motor: 'moteur-hauteur' }, 'lift', new THREE.Matrix4(), (y) => [0, y, LIFT.z], lift, { screw: LIFT.screwBottom, bearing: LIFT.bearing, motor: LIFT.motor, nut: NUT_FACE.lift })
  // butée : y du module devient z ; ses oreilles sont debout, la prise du moteur vers l'intérieur
  for (const k of [-1, 1]) {
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, k, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(k, 0, 0))
    drive({ screw: 'vis-butee', motor: 'moteurs-butee' }, 'fence', basis, (y) => [k * FENCE.x, FENCE.y, y], fence, { screw: FENCE.screwBack, bearing: FENCE.bearing, motor: FENCE.motor, nut: NUT_FACE.fence })
  }

  // ---- affleureuse, la tête en bas ; y = 0 : le bout de l'écrou de sa pince ----
  const router = new THREE.Group()
  const face = -ROUTER.collet
  const [g, b] = [ROUTER.grip / 2, ROUTER.body / 2]
  const lathe = (pts: number[][], m: THREE.Material) => router.add(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 56), m))
  const top = face - ROUTER.gripLength
  lathe([[0, face], [g - 5, face], [g - 1, face - 1.5], [g, face - 4], [g, top]].reverse(), M.black)
  lathe([[g, top], [b - 1, top - 8], [b, top - 12], [b, top - 48], [b - 2, top - 50]].reverse(), M.green)
  const end = face - ROUTER.length
  lathe([[b - 2, top - 50], [b - 1, top - 52], [b - 2, end + 8], [b - 8, end], [0, end]].reverse(), M.black)
  for (let i = 0; i < 12; i++) {
    const vent = at(router, box(3, 14, 1.2, M.black), (b - 0.4) * Math.sin((i * Math.PI) / 6), top - 62, (b - 0.4) * Math.cos((i * Math.PI) / 6))
    vent.rotation.y = (i * Math.PI) / 6
  }
  at(router, box(8, 12, 3, M.red), 0, end + 18, b - 1.5)
  at(router, cyl(1, 8, 9, M.steel), 0, face + 4.5, 0)
  at(router, cyl(1, ROUTER.colletNut / 2 / Math.cos(Math.PI / 6), 12, M.steel, 6), 0, -6, 0)
  put(lift, 'affleureuse', 'Affleureuse', router, 0, -STICK, 0)
  const cordAt = (h: number) => tube(routerCord(h), CORD.radius, 22)
  const cord = put(group, 'affleureuse', 'Câble de l’affleureuse, 230 V', new THREE.Mesh(cordAt(0), M.black))
  cord.userData.cable = 'affleureuse'
  let cordHeight = 0
  const bit = new THREE.Group()
  const cutter = new THREE.Group()
  bit.add(cutter)
  const spindle = put(lift, 'fraise', 'Fraise', bit, 0, -STICK, 0)
  let shown = [0, 0]
  /** Fraise droite à deux dents : queue, corps, deux plaquettes. */
  const setBit = (diameter: number, stick: number) => {
    if (shown[0] === diameter && shown[1] === stick) return
    shown = [diameter, stick]
    cutter.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose())
    cutter.clear()
    const cut = Math.min(20, stick - 6)
    const r = diameter / 2
    const add = (o: THREE.Mesh, x: number, y: number, z: number) => {
      o.position.set(x, y, z)
      Object.assign(o.userData, { part: PAIR.get('fraise'), unit: { key: 'fraise', label: 'Fraise' } })
      o.castShadow = true
      cutter.add(o)
    }
    add(cyl(1, ROUTER.shank / 2, stick - cut + 14, M.steel), 0, (stick - cut - 14) / 2, 0)
    add(cyl(1, r * 0.72, cut - 0.3, M.red), 0, stick - cut / 2 - 0.15, 0)
    for (const k of [-1, 1]) add(box(r * 0.62, cut, Math.max(0.8, r * 0.22), M.steel), k * r * 0.68, stick - cut / 2, k * r * 0.12)
  }
  setBit(12, STICK)

  // ---- fraises du coffret, dans leur râtelier ----
  const paint = new THREE.MeshStandardMaterial({ color: 0x1f3fa8, roughness: 0.45 })
  for (const c of CUTTERS) {
    const o = new THREE.Group() // y = 0 : bas de la tête
    const tip = Math.max(...c.profile.map(([, y]) => y))
    const line = [[0, 0], ...c.profile, [0, tip]].map(([r, y]) => new THREE.Vector2(r, y))
    at(o, new THREE.Mesh(new THREE.LatheGeometry(line, 40), paint), 0, 0, 0)
    at(o, cyl(1, 3, SHANK, M.steel), 0, -SHANK / 2, 0)
    if (c.bearing) {
      at(o, cyl(1, 6.2, 5, M.brushed), 0, tip + 2.5, 0)
      at(o, cyl(1, 2.5, 2, M.black, 6), 0, tip + 6, 0)
    }
    put(group, 'fraises', `Fraise : ${c.label}`, o, c.x, RACK.bottom + SHANK, c.z)
  }

  // ---- contacts ----
  /** Contact : circuit à deux oreilles le long de x, prise vers -y, lame vers z. */
  const contact = () => {
    const c = new THREE.Group()
    const s = new THREE.Shape()
    s.absarc(-10, 0, 3.5, Math.PI / 2, 1.5 * Math.PI, false).lineTo(-6.5, -3.5).lineTo(-6.5, -14.5).lineTo(6.5, -14.5).lineTo(6.5, -3.5).absarc(10, 0, 3.5, -Math.PI / 2, Math.PI / 2, false)
    s.holes = [-1, 1].map((k) => new THREE.Path().absarc(k * SWITCH.holes, 0, 1.5, 0, 2 * Math.PI, true))
    c.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false, curveSegments: 16 }), M.black))
    at(c, box(12.8, 5.8, 6.5, M.black), 0, 0, 4.85)
    at(c, box(1.4, 2.6, 1.2, M.red), -2, 0, 8.7)
    at(c, box(13, 4, 0.4, M.steel), 0, 0, SWITCH.high - 2.4).rotation.y = -0.2
    at(c, box(9.8, 6, 5.8, M.white), 0, -11.5, 4.5)
    return c
  }
  const base = LIFT.home - 224 - SWITCH.high
  const low = contact()
  low.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)))
  put(group, 'contacts', 'Contact de la hauteur', low, LIFT_SWITCH[0], base, LIFT_SWITCH[1])
  for (const k of [-1, 1]) {
    const c = contact()
    c.rotation.z = k > 0 ? -Math.PI / 2 : Math.PI / 2
    put(group, 'contacts', `Contact de la butée, ${k > 0 ? 'droite' : 'gauche'}`, c, k * FENCE_SWITCH[0], FENCE_SWITCH[1], FENCE.bearing)
  }

  // ---- carte : couchée contre le dos, côté composants vers l'arrière ----
  const circuit = new THREE.Group()
  const onBoard = (o: THREE.Object3D) => {
    o.position.sub(new THREE.Vector3(0, 6, 30.8))
    return outward(new THREE.Group().add(o))
  }
  circuit.add(outward(take('carte', [0, 6, 30.8])), onBoard(boardPrint()), ...[-36.2, -19.9, -3.6].map((x) => onBoard(driver(x))))
  circuit.rotation.y = Math.PI
  put(group, 'carte', 'Carte et ses trois pilotes', circuit, 0, BOARD_AT.y, BOARD_AT.z)
  for (const x of [-41, 41]) for (const y of [-31, 31]) put(group, 'carte', 'Entretoise de 10 mm', cyl(2, 3, 10, M.white), x, BOARD_AT.y + y, -350)

  // ---- câbles : gaine, puis à chaque bout les fils nus et leur fiche ----
  for (const c of CABLES) {
    const o = new THREE.Group()
    o.add(new THREE.Mesh(tube(c.way, c.r), M.black))
    for (const { pins, matters, out, grip, plug } of c.ends) {
      at(o, box(...plug.size, M.white), ...plug.at)
      pins.forEach((pin, i) => o.add(new THREE.Mesh(tube([pin, [pin[0] + out[0] * 5, pin[1] + out[1] * 5, pin[2] + out[2] * 5], grip], 0.6, 5), material(matters[i]))))
    }
    if (c.socket === 'POWER') at(o, cyl(1, JACK.radius, JACK.length, M.black), JACK.x, JACK.top - JACK.length / 2, JACK.z)
    if (c.socket === 'Probe') {
      // enroulé derrière la table ; se déroule pour faire le zéro
      for (const k of [0, 1, 2]) at(o, new THREE.Mesh(new THREE.TorusGeometry(COIL.radius - k * 3, 1.4, 10, 64), M.black), ...COIL.at)
      const [x, y, z] = COIL.at
      o.add(new THREE.Mesh(tube([[x, y + 20, z], [x, y + 60, z]], 0.8), material('plastique-noir')))
      o.add(new THREE.Mesh(tube([[x, y - 20, z], [x, y - 38, z]], 0.8), material('fil-bleu')))
      at(o, box(7, 24, 7, M.red), x, y - 48, z)
      at(o, box(80, 80, 3, M.brushed), x, y + 90, z + 2.5)
    }
    fuse(o)
    put(group, 'cables', `${c.from} → ${c.socket}`, o).userData.cable = c
  }

  // ---- vis ----
  const Z = new THREE.Vector3(0, 0, 1)
  const radius = { M3: 1.5, M4: 2, M5: 2.5, M6: 3 } as const
  for (const v of BOLTS) {
    const o = new THREE.Group() // pointe vers z, sous la tête en z = 0
    const r = radius[v.size]
    const dir = new THREE.Vector3(...v.dir)
    at(o, cyl(2, r, v.length, M.steel, 16), 0, 0, v.length / 2)
    if (v.head === 'cylindrique') {
      at(o, cyl(2, r * 1.83, 2 * r, M.steel, 24), 0, 0, -r)
      at(o, cyl(2, r * 0.95, 0.3, M.mark, 6), 0, 0, -2 * r)
    } else if (v.head === 'fraisée') {
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(r, 2 * r, r, 24).rotateX(Math.PI / 2), M.steel)
      at(o, cone, 0, 0, r / 2 - 0.15) // à peine au-dessus du bois, qui n'est pas fraisé dans le modèle
    } else at(o, new THREE.Mesh(new THREE.SphereGeometry(r * 2.3, 24, 8, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.55, 1).rotateX(-Math.PI / 2), M.steel), 0, 0, 0)
    if (v.washer) at(o, cyl(2, r * 2.3, 0.5, M.steel, 24), 0, 0, 0.25)
    const flats = { M3: 2.75, M4: 3.5, M5: 4, M6: 5 }[v.size] / Math.cos(Math.PI / 6)
    if (v.into === 'écrou' || v.into === 'écrou freiné') at(o, cyl(2, flats, v.size === 'M6' ? 6 : 1.6 * r, M.steel, 6), 0, 0, v.grip + (v.size === 'M6' ? 3 : 0.8 * r))
    if (v.into === 'molette') {
      const lobes = new THREE.Shape(Array.from({ length: 60 }, (_, i) => {
        const a = (i / 30) * Math.PI
        const k = r * (4.2 + 0.7 * Math.cos(5 * a))
        return new THREE.Vector2(k * Math.cos(a), k * Math.sin(a))
      }))
      at(o, new THREE.Mesh(new THREE.ExtrudeGeometry(lobes, { depth: 12, bevelEnabled: false }), M.black), 0, 0, v.grip + 1)
      at(o, cyl(2, r * 2.2, 1, M.steel), 0, 0, v.grip + 0.5)
    }
    fuse(o)
    o.quaternion.setFromUnitVectors(Z, dir)
    put(home[v.group], 'fixations', `${v.use} : ${v.size} × ${v.length}`, o, ...v.at).userData.bolt = v
  }

  /** Anneau et ses vis : retirés quand la pince sort de la table. */
  const ring = new Set<THREE.Object3D>()
  for (const o of group.children) if (o.userData.plate?.part === 'anneau' || o.userData.bolt?.use === 'Anneau') o.traverse((c) => ring.add(c))
  let off = { parts: new Set<string>(), units: new Set<string>() }
  let open = false
  const refresh = () => {
    for (const { mesh, part, unit } of meshes) mesh.visible = !off.parts.has(part) && !off.units.has(unit) && !(open && ring.has(mesh))
    spindle.visible = !off.parts.has('fraise') && !off.units.has('fraise')
  }

  /** `height` : montée du chariot ; `distance` : de l'axe de la fraise à la butée. */
  const move = (height: number, distance: number) => {
    lift.position.y = height
    if (height !== cordHeight) {
      cordHeight = height
      cord.geometry.dispose()
      cord.geometry = cordAt(height)
    }
    if (open !== height > LIFT.work) {
      open = !open
      refresh()
    }
    fence.position.z = -distance
    const turn = (mm: number) => (mm / SCREW.lead) * 2 * Math.PI
    for (const { o, axis } of spinning) o.rotation.y = turn(axis === 'lift' ? height : -distance)
  }
  const meshesOf = (id: string): THREE.Mesh[] => (id === 'fraise' ? (cutter.children as THREE.Mesh[]) : meshes.filter((m) => m.part === id).map((m) => m.mesh))
  /** Une boîte par endroit où se trouve la pièce. */
  const locate = (id: string): THREE.Box3[] => {
    group.updateMatrixWorld(true)
    const spots: THREE.Box3[] = []
    for (const mesh of meshesOf(id)) {
      const b = new THREE.Box3().setFromObject(mesh)
      for (let i = spots.length - 1; i >= 0; i--) if (spots[i].clone().expandByScalar(30).intersectsBox(b)) b.union(spots.splice(i, 1)[0])
      spots.push(b)
    }
    return spots.sort((a, b) => b.min.x - a.min.x)
  }
  const hide = (parts: Set<string>, units: Set<string>) => {
    off = { parts, units }
    refresh()
  }
  /** Tourne la fraise ; vue de dessus, dans le sens inverse des aiguilles d'une montre. */
  const spin = (angle: number) => {
    cutter.rotation.y = (cutter.rotation.y + angle) % (2 * Math.PI)
  }
  /** Boîte de toute la machine, câbles non compris. */
  const bounds = () => {
    group.updateMatrixWorld(true)
    const b = new THREE.Box3()
    for (const { mesh, part } of meshes) if (part !== 'cables' && !mesh.userData.cable) b.union(new THREE.Box3().setFromObject(mesh))
    return b
  }
  return { group, bounds, move, spin, setBit, locate, meshesOf, hide }
}
export type Machine = ReturnType<typeof createMachine>
