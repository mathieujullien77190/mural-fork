import * as THREE from 'three'
import type { TakeModule } from '#lib/cad'
import { rounded } from '#lib/hardware'
import { boardPrint, driver, fuse, hexagon, inkEdges, lighten, limitSwitch, material, outward, plugBody, quality, strand, threadedRod, tube, underInk, woodMaterials } from '#lib/three'
import { BOLTS, type Vec } from './calc/bolts.ts'
import { CABLES, centreOf, JACK, I2C, LOCK_JOIN, LOCK_SPLICE, lockDrop, lockLead, lockLoop, lockTail, WAGO, phoneCord, phoneFeed, POWER, routerLoop, routerSpool, SOCKET } from './calc/cables.ts'
import { BEARING, BENCH, BLOCK, BOARD_AT, CASE, COUPLER, FEET, FENCE, LIFT, NICHE, NUT8, PHONE, PLY, ROUTER, SCREEN, SCREW, STICK, SWITCH, TABLE } from './calc/layout.ts'
import { CHARGER, CUBE, JOIN, MAINS, PLUG, SLACK, STOP, EXTENSION, extension, TURN } from './calc/mains.ts'
import { BLOCKS } from './calc/moves.ts'
import { CUTTERS, RACK, SHANK } from './calc/rack.ts'
import { CLIPS, COIL, CORD, DOWEL, DOWELS, FENCE_HOLES, FENCE_SWITCH, GUARD_LOW, HANGERS, LIFT_HOLES, LIFT_SWITCH, LOCK, LOCK_SWITCH, NUT_FACE, PHONE_AT, PHONE_HOLE, PLATES, POWER_TIES, POWER_TILT, SOLE, SPOOL, STOP_AT, type Moving, type Plate } from './calc/plates.ts'
import { createCharger, createCube, createFoot, createJoin, createPlug, createSlack, createStop, createStrip, createTie } from './mains.ts'
import { plankShape } from './plank.ts'
import { createRouter } from './router.ts'
import { createPlate, SHOWN_AT, storedZero, touchZero, usedBlack, usedBlue, usedZero, type ZeroPiece } from './zero.ts'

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
  { id: 'anneau', label: 'Anneau', group: 'Table', info: 'Tient en force dans son logement, sans vis. Se retire pour changer de fraise, d’un doigt par le trou. Refais-en avec un trou plus petit, juste plus grand que ta fraise : le bois est mieux tenu.' },
  { id: 'caisson', label: 'Caisson', group: 'Table', info: 'Côtés, dos et traverses en deux couches de 10 mm, en morceaux aux joints décalés. Ouvert devant et dessous : les copeaux tombent, et l’affleureuse respire.' },
  { id: 'pieds', label: 'Pieds réglables', group: 'Table', info: 'Quatre pieds M8 en acier et caoutchouc, dans les coins. Ils rattrapent un établi qui n’est pas plat : la table ne boite plus. L’air et les copeaux passent dessous. L’écrou du dessous règle, celui du dessus bloque.' },
  { id: 'ratelier', label: 'Râtelier des fraises', group: 'Table', info: 'Devant, posé sur la traverse du bas, six fraises de chaque côté. Le milieu reste libre pour passer l’affleureuse. Trous de 6,5 mm.' },
  { id: 'fraises', label: 'Fraises rangées', group: 'Table', info: 'Les 12 fraises du coffret Tivoly, tranchant en haut : prends-les par la queue, avec des gants. Diamètres relevés au dos du coffret, formes simplifiées.' },
  { id: 'cles', label: 'Clés de la pince', group: 'Table', info: 'Pendues dans le caisson, contre le côté gauche, vers l’avant, sur deux tourillons de 6 mm collés dans le bois. Remets-les là avant de rebrancher : jamais sur la pince ni sur la table.' },
  { id: 'module-hauteur', label: 'Cadre du module', group: 'Hauteur de la fraise', info: 'Porte les deux rails, la vis et son moteur. Deux grandes joues vont des rails jusqu’au dos du caisson, où elles sont aussi les parois de la niche : le module est tenu par le haut et par l’arrière, pas seulement par le plateau. En bas du dos, une languette percée de deux trous tient les câbles du moteur et du contact.' },
  { id: 'rails-hauteur', label: 'Rails et patins', group: 'Hauteur de la fraise', info: 'Deux rails MGN12 de 300 mm, deux patins longs chacun. Ce sont eux qui guident, pas la vis.' },
  { id: 'vis-hauteur', label: 'Vis, écrou et palier', group: 'Hauteur de la fraise', info: 'Vis T8 au pas de 2 mm : elle retient le poids sans courant, avec peu de marge ; le moteur, alimenté pendant la coupe, tient le reste. L’écrou à ressort supprime le jeu.' },
  { id: 'moteur-hauteur', label: 'Moteur', group: 'Hauteur de la fraise', info: 'NEMA 17, le même modèle que pour la V1.' },
  { id: 'chariot', label: 'Chariot', group: 'Hauteur de la fraise', info: 'Monte et descend de 95 mm. Tout en haut, la pince dépasse de la table pour changer de fraise.' },
  { id: 'collier', label: 'Collier', group: 'Hauteur de la fraise', info: 'Quatre couches de 10 mm, enfilées sur les deux équerres qui les traversent : ce sont elles qui les alignent. Serrées par un boulon M6. Trou de 66 mm pour un corps de 65,3, d’après ton tour de 20,5 cm : la fente de 5 mm rattrape l’écart au serrage. Essaie une couche avant de couper les autres.' },
  { id: 'affleureuse', label: 'Affleureuse', group: 'Hauteur de la fraise', info: 'Metabo FM 500-6, sans sa semelle, la pince en haut, son interrupteur rouge devant. Dessinée d’après tes photos : corps et hauteur de serrage mesurés par toi, le reste calculé sur la photo avec la règle, à quelques millimètres près. Sa notice interdit de s’en servir dans un support.' },
  { id: 'fraise', label: 'Fraise', group: 'Hauteur de la fraise', info: 'Queue de 6 mm. Son diamètre suit celui que tu tapes.' },
  { id: 'butee', label: 'Butée', group: 'Butée', info: 'Face et semelle à l’équerre, quatre renforts. Elle glisse à 1 mm au-dessus de la table.' },
  { id: 'aspiration', label: 'Carter d’aspiration', group: 'Butée', info: 'Derrière l’ouverture, avec un trou de 36 mm pour le tuyau. À adapter à ton aspirateur.' },
  { id: 'telephone', label: 'Support du téléphone', group: 'Butée', info: 'Ton Crosscall posé à plat sur le carter, dans un cadre de bois à sa taille exacte, collé contre la butée. Côté boutons, pas de bois, sauf aux deux coins : tu appuies sans gêne. Ouvert à droite pour la prise. Touche-le seulement fraise arrêtée : il est derrière elle.' },
  { id: 'protecteur', label: 'Protecteur', group: 'Butée', info: 'Tablette de bois au-dessus de la fraise, dessinée pour une planche de 18 mm. Dessous, une plaque de métal collée sert au zéro : la fraise ne doit jamais la toucher en tournant. Deux molettes la montent, ou la descendent jusqu’à la table, fraise rentrée : pour travailler, 2 mm au-dessus de la planche, et jamais sur le chemin de la fraise.' },
  { id: 'presseurs', label: 'Cales de côté', group: 'Butée', info: 'Deux petits blocs vers les bouts de la butée. Pose leur tablette juste sur la planche : elle ne se soulève pas, avant comme après la fraise. Sans appuyer : la planche doit glisser.' },
  { id: 'bras', label: 'Bras', group: 'Butée', info: 'Un à chaque bout, hors du plateau : aucune fente dans la table. Chacun a son moteur. Pour bloquer la butée : deux molettes derrière elle, qui poussent une vis sur le plateau. Desserrées, elles ne touchent rien.' },
  { id: 'rails-butee', label: 'Rails et patins', group: 'Butée', info: 'Un rail MGN12 de 300 mm par côté, deux patins longs.' },
  { id: 'vis-butee', label: 'Vis, écrous et paliers', group: 'Butée', info: 'La même vis que pour la hauteur, une de chaque côté.' },
  { id: 'module-butee', label: 'Tablettes', group: 'Butée', info: 'Tiennent les paliers, les moteurs et les contacts, collées dans les côtés.' },
  { id: 'moteurs-butee', label: 'Moteurs', group: 'Butée', info: 'Deux moteurs, qui se remettent d’équerre à chaque prise d’origine : chacun s’arrête sur son propre contact.' },
  { id: 'carte', label: 'Carte', group: 'Électronique', info: 'MKS DLC32, la même que les robots, avec trois pilotes.' },
  { id: 'boite', label: 'Niche de la carte et du 230 V', group: 'Électronique', info: 'Rentrée dans le dos du caisson, fermée par un couvercle aux coins ronds, au ras, qui tient en force : tire-le par son trou. La carte d’un côté, le 230 V de l’autre, la grande joue de droite entre les deux. Les câbles de la carte passent sous celle de gauche et entrent par le côté.' },
  { id: 'arret', label: 'Arrêt d’urgence', group: 'Électronique', info: 'Devant, à droite, dans un logement : rien ne dépasse du plateau. Une tape sur le clapet rouge coupe tout : l’affleureuse et la carte. Après une coupure de courant, rien ne repart seul. La fraise tourne encore quelques secondes. Forme et place des vis estimées sur l’annonce.' },
  { id: 'multiprise', label: 'Multiprise et câbles 230 V', group: 'Électronique', info: 'Dans la niche : l’affleureuse, le chargeur de la carte et celui du téléphone s’y branchent. Un seul câble va au mur, celui de l’arrêt d’urgence. Que des fiches, aucun fil à nu.' },
  { id: 'zero', label: 'Pinces et fils de zéro', group: 'Électronique', info: 'Pour régler la hauteur de la fraise. La plaque de métal est sous le protecteur : baisse-le jusqu’à la table, elle est pile à zéro. Fil noir : broche G de la prise Probe ; il pend sous la table, sa pince couchée au bord d’un petit trou, derrière à gauche. Tire dessus, pince le bout de la vis de la plaque ; après, laisse-le redescendre. Fil bleu : pince crocodile, broche S, rangée sur une languette sous la table, près de la fraise. Le bouton « Zéro en place » montre le réglage, plateau caché.' },
  { id: 'enrouleur', label: 'Enrouleur de la rallonge', group: 'Électronique', info: 'Trois disques de contreplaqué collés sur la face arrière. Le câble du mur s’enroule autour, la joue le retient. Déroule-le entièrement avant de te servir de la table.' },
  { id: 'crochets', label: 'Crochets à câbles', group: 'Électronique', info: 'En bois, collés dans l’armature : aucun câble ne traîne. Ouverts pour le 230 V, dont les fiches sont trop grosses : tu poses le câble dedans. Les petits U de 3 mm, tous pareils, tiennent les autres câbles contre les parois.' },
  { id: 'contacts', label: 'Contacts de fin de course', group: 'Électronique', info: 'Trois donnent le zéro : un pour la hauteur, un par côté pour la butée. Les deux autres, sous les molettes de la butée, disent à l’application qu’elle est bloquée.' },
  { id: 'cables', label: 'Câbles', group: 'Électronique', info: 'Chaque fil va de sa broche à celle de la carte, comme dans la page Câblage. Moteurs et contacts à leur vraie longueur, 1 m : le surplus est enroulé dans le compartiment au-dessus de la carte. Tous fixes, sauf deux qui suivent la butée : le câble court du téléphone, qui part d’une prise USB-C encastrée dans le plateau, et les fils des contacts du blocage, qui passent par un petit trou.' },
  { id: 'fixations', label: 'Vis et boulons', group: 'Électronique', info: 'Quantités dans la page Achats.' },
]
const PAIR = new Map(PARTS.map((p) => [p.id, p]))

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

/** Une étape de la mise à zéro. */
export type Stage = { black: boolean; blue: 'rangee' | 'essai' | 'fraise'; rod: boolean }
/** La table et ses deux réglages. */
export const createMachine = (take: TakeModule) => {
  // tranche unie : les planches sont bordées d'un trait noir, pas leurs couches
  const wood = { face: underInk(woodMaterials().face), edge: underInk(new THREE.MeshStandardMaterial({ color: 0xa9743f, roughness: 0.9, side: THREE.DoubleSide })) }
  const M = {
    steel: material('acier'),
    bolt: material('visserie'),
    brushed: material('acier-brosse'),
    alu: material('alu'),
    brass: material('laiton'),
    black: material('plastique-noir'),
    /** Creux dessinés en noir, posés sur une face : passent devant elle, sinon ils scintillent de loin. */
    mark: new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    white: material('plastique-blanc'),
    red: material('plastique-rouge'),
    birch: new THREE.MeshStandardMaterial({ color: 0xe6cfa3, roughness: 0.8 }),
    /** Acier clair des patins ; leur creux, sablé, est plus sombre. */
    ground: new THREE.MeshStandardMaterial({ color: 0xc9c4ba, roughness: 0.42, metalness: 0.35 }),
    /** Leviers orange des connecteurs. */
    lever: new THREE.MeshStandardMaterial({ color: 0xe8720c, roughness: 0.6 }),
    blasted: new THREE.MeshStandardMaterial({ color: 0x9b958a, roughness: 0.85, metalness: 0.2 }),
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
    const { shape, turn, off } = plankShape(p)
    const g = new THREE.ExtrudeGeometry(shape, { depth: p.t, bevelEnabled: false, curveSegments: ROUND / 2 }).applyMatrix4(turn)
    const m = new THREE.Mesh(g, [wood.face, wood.edge])
    m.userData.plate = p
    inkEdges(m, shape, p.t, ROUND / 2, turn)
    put(home[p.group], p.part, p.label, m, ...off)
  }
  PLATES.forEach(plank)
  CLIPS.forEach(plank)
  /** Sur téléphone, les goujons d'une même pièce ne font qu'un objet. */
  const pins: Record<string, { home: Moving; part: string; all: THREE.Group }> = {}
  for (const { part, group: g, plane, from, u, v, length } of DOWELS) {
    const mid = from + length / 2
    const [axis, spot]: [0 | 1 | 2, Vec] = plane === 'xy' ? [2, [u, v, mid]] : plane === 'zy' ? [0, [mid, v, u]] : [1, [u, mid, v]]
    const pin = cyl(axis, DOWEL.radius, length, M.birch, ROUND)
    if (quality.small) at((pins[`${g} ${part}`] ??= { home: g, part, all: new THREE.Group() }).all, pin, ...spot)
    else put(home[g], part, 'Goujon de 8 mm', pin, ...spot)
  }
  for (const { home: g, part, all } of Object.values(pins)) put(home[g], part, 'Goujons de 8 mm', lighten(all))

  // ---- clés pendues : trou en haut, mâchoire de travers en bas ----
  const wrench = () => {
    const { down, up, half, thick } = HANGERS.wrench
    const [mid, tilt] = [half - down, (12 * Math.PI) / 180]
    const turned = (x: number, y: number): [number, number] => [x * Math.cos(tilt) - y * Math.sin(tilt), mid + x * Math.sin(tilt) + y * Math.cos(tilt)]
    const s = new THREE.Shape()
    s.absarc(0, 0, up, 0, Math.PI, false)
    s.lineTo(-10.5, mid + 9.3)
    s.absarc(0, mid, half, Math.PI - 0.72, 1.5 * Math.PI + tilt - 0.52, false)
    for (const [x, y] of [[-6.5, 2], [-3, 0.6], [3, 0.6], [6.5, 2]]) s.lineTo(...turned(x, y))
    s.absarc(0, mid, half, 1.5 * Math.PI + tilt + 0.52, 2 * Math.PI + 0.72, false)
    s.lineTo(up, 0)
    s.holes.push(new THREE.Path().absarc(0, 0, HANGERS.radius + 0.1, 0, 2 * Math.PI, true))
    return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: ROUND / 2 }), M.black)
  }
  for (const z of HANGERS.z) {
    const long = 2 * PLY + HANGERS.out
    put(group, 'cles', 'Tourillon de 6 mm', cyl(0, HANGERS.radius, long, M.birch, ROUND), long / 2 - CASE.side, HANGERS.y, z)
    const key = wrench()
    key.rotation.y = Math.PI / 2
    put(group, 'cles', 'Clé plate', key, 2 * PLY - CASE.side + 1, HANGERS.y, z)
  }


  // ---- téléphone, dans son cadre ; son écran montre l'application en simulation (`scene.ts`), noir ailleurs ----
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.width, SCREEN.height), new THREE.MeshBasicMaterial({ color: 0x000000 }))
  {
    const phone = new THREE.Group()
    at(phone, box(PHONE.length - 0.2, PHONE.thick, PHONE.width - 0.2, M.black), 0, PHONE.thick / 2, 0)
    screen.rotation.x = -Math.PI / 2
    at(phone, screen, 0, PHONE.thick + 0.3, 0)
    put(fence, 'telephone', 'Crosscall Core-M6', phone, 0, PHONE_AT.y, PHONE_AT.z)
  }

  // ---- rails : trous lamés ; patin d'après la photo de l'annonce : deux bandes hautes, un creux entre elles, quatre trous, deux bouts noirs et leurs vis ----
  const rail = (length: number, holes: number[]) => {
    const g = new THREE.Group() // le long de y, du bois (z = 0) vers z
    const shape = new THREE.Shape([[-6, 0], [6, 0], [6, 2.6], [5, 3.6], [5, 5], [6, 6], [6, 7.6], [5.6, 8], [-5.6, 8], [-6, 7.6], [-6, 6], [-5, 5], [-5, 3.6], [-6, 2.6]].map(([x, z]) => new THREE.Vector2(x, -z)))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2).rotateX(-Math.PI / 2), M.steel))
    for (const h of holes) at(g, cyl(2, 3, 0.3, M.mark, 24), 0, h, 8)
    return lighten(g)
  }
  const block = () => {
    const g = new THREE.Group()
    const profile = (pts: number[][]) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))
    const slice = (s: THREE.Shape, length: number, y: number, m: THREE.Material) => at(g, new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false }).rotateX(-Math.PI / 2), m), 0, y, 0)
    const [w, h, steel] = [BLOCK.width / 2, BLOCK.height, 33.4]
    slice(profile([[-w, 3.4], [-6.6, 3.4], [-6.6, 8.6], [6.6, 8.6], [6.6, 3.4], [w, 3.4], [w, h - 0.4], [w - 0.4, h], [6.8, h], [6.2, h - 1], [-6.2, h - 1], [-6.8, h], [0.4 - w, h], [-w, h - 0.4]]), steel, -steel / 2, M.ground)
    at(g, box(12.4, steel - 0.1, 0.1, M.blasted), 0, 0, h - 0.98)
    for (const x of [-1, 1]) for (const y of [-1, 1]) at(g, cyl(2, 1.6, 0.1, M.mark, 24), x * BLOCK.holes, y * BLOCK.holes, h)
    const cap = profile([[0.5 - w, 3], [-6.4, 3], [-6.4, 8.4], [6.4, 8.4], [6.4, 3], [w - 0.5, 3], [w - 0.3, 4.5], [w - 0.3, h - 2], [w - 1.8, h - 0.5], [1.8 - w, h - 0.5], [0.3 - w, h - 2], [0.3 - w, 4.5]])
    const end = (BLOCK.length - steel) / 2
    for (const k of [-1, 1]) {
      slice(cap, end - 0.5, k > 0 ? steel / 2 : 0.5 - BLOCK.length / 2, M.black)
      for (const x of [-1, 1]) at(g, cyl(1, 1.5, 0.5, M.brushed, 20), x * 9.8, k * (BLOCK.length / 2 - 0.25), 8)
    }
    return lighten(g)
  }
  const mid = LIFT.rail.top - LIFT.rail.length / 2
  for (const k of [-1, 1]) {
    put(group, 'rails-hauteur', 'Rail MGN12 de 300 mm', rail(LIFT.rail.length, LIFT_HOLES.map((y) => y - mid)), k * LIFT.rail.x, mid, -73)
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
  const thread = new THREE.TubeGeometry(new Helix(3.6, SCREW.length - 2, (SCREW.length - 2) / SCREW.lead), quality.small ? 1000 : 3000, 0.62, quality.small ? 4 : 5)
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
    s.holes = [-1, 1].map((k) => new THREE.Path().absarc(k * BEARING.holes, 0, 2.5, 0, 2 * Math.PI, true))
    s.holes.push(new THREE.Path().absarc(0, 0, 8, 0, 2 * Math.PI, true))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: BEARING.base, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2), M.brushed))
    // rond du palier, joint noir, bague de 12 mm qui dépasse, avec sa petite vis
    const lathe = (pts: number[][], m: THREE.Material) => g.add(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 40), m))
    const boss = 2 * BEARING.base
    lathe([[11, 0.4], [w - 0.6, 0.4], [w - 0.6, boss - 0.6], [w - 1.2, boss], [11, boss], [11, 0.4]], M.brushed)
    lathe([[6, 0.6], [11, 0.6], [11, boss - 0.6], [6, boss - 0.6]], M.black)
    lathe([[4, 0.4], [6, 0.4], [6, BEARING.depth], [4, BEARING.depth], [4, 0.4]], M.steel)
    at(g, cyl(0, 1.4, 0.4, M.black), 6, BEARING.depth - 2.2, 0)
    return lighten(g)
  }
  /** Écrou anti-jeu : bride en y = 0, ressort au-dessus ; ses trous le long de x. */
  const nut = () => {
    const g = new THREE.Group()
    // bride : un rond coupé par deux bords droits
    const turn = Math.asin(NUT8.width / NUT8.length)
    const s = new THREE.Shape().absarc(0, 0, NUT8.length / 2, -turn, turn, false).absarc(0, 0, NUT8.length / 2, Math.PI - turn, Math.PI + turn, false)
    s.holes = [[0, 3.7], [-NUT8.holes, 1.4], [NUT8.holes, 1.4]].map(([x, r]) => new THREE.Path().absarc(x, 0, r, 0, 2 * Math.PI, true))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: NUT8.flange, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2), M.brass))
    g.add(new THREE.Mesh(new THREE.LatheGeometry([[4.1, NUT8.flange], [5, NUT8.flange], [5, 18.3], [6.8, 18.3], [6.8, NUT8.total], [4.1, NUT8.total], [4.1, NUT8.flange]].map(([r, y]) => new THREE.Vector2(r, y)), 32), M.brass))
    at(g, new THREE.Mesh(new THREE.TubeGeometry(new Helix(5.8, 14, 7), 160, 0.45, 6), M.steel), 0, 3.9, 0)
    return lighten(g)
  }
  const coupler = () => {
    const g = new THREE.Group()
    const [R, L] = [COUPLER.radius, COUPLER.length]
    const line: number[][] = [[4, 0], [R, 0], [R, 7]]
    for (let y = 8; y <= 17; y += 2.4) line.push([R, y], [R - 2.4, y + 0.2], [R - 2.4, y + 0.9], [R, y + 1.1])
    line.push([R, L], [4, L], [4, 0])
    g.add(new THREE.Mesh(new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), 36), M.black))
    for (const y of [3.5, L - 3.5]) {
      at(g, cyl(0, 1.5, 0.4, M.steel), R, y, 0)
      at(g, cyl(2, 1.5, 0.4, M.steel), 0, y, R)
    }
    return lighten(g)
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
  const router = createRouter(M)
  put(lift, 'affleureuse', 'Affleureuse', router, 0, -STICK, 0)
  // le rouleau ne bouge pas : seule la boucle est refaite quand la hauteur change
  const cordAt = (h: number) => tube(routerLoop(h), CORD.radius, 22)
  const cord = put(group, 'affleureuse', 'Câble de l’affleureuse, 230 V', new THREE.Mesh(cordAt(0), M.black))
  cord.userData.cable = 'affleureuse'
  put(group, 'multiprise', 'Câble de l’affleureuse, roulé devant la niche', new THREE.Mesh(strand(rounded(routerSpool(), 22), CORD.radius, 12), M.black)).userData.cable = 'affleureuse'
  // serflex, chacun à travers ses deux trous : le rouleau de l'affleureuse, celui du câble 20 V derrière, les câbles de la carte contre le mur
  const tied = (part: string, label: string, at: Vec, turn: Vec, gap: number, deep: number) => put(group, part, label, lighten(createTie(M, gap, deep)), ...at).rotation.set(...turn)
  for (const k of [0, 2]) {
    const [[x, y], [u, v]] = [SPOOL.ties[k], SPOOL.ties[k + 1]]
    tied('multiprise', 'Serflex du câble de l’affleureuse', [(x + u) / 2, (y + v) / 2, NICHE.back + PLY], [0, Math.PI, Math.PI - (k ? -SPOOL.tilt : SPOOL.tilt)], Math.hypot(u - x, v - y), SPOOL.z[1] + CORD.radius - NICHE.back - PLY)
  }
  for (const k of [0, 2]) {
    const [[x, y], [u, v]] = [POWER_TIES[k], POWER_TIES[k + 1]]
    tied('cables', 'Serflex du câble 20 V', [(x + u) / 2, (y + v) / 2, NICHE.back], [0, 0, POWER_TILT], Math.hypot(u - x, v - y), NICHE.back - POWER.z[1] + 2)
  }
  for (const k of [0, 2]) {
    const [[a, y], [b]] = [COIL.ties[k], COIL.ties[k + 1]]
    tied('cables', 'Serflex des câbles de la carte', [NICHE.left, y, (a + b) / 2], [0, -Math.PI / 2, 0], a - b, 15)
  }
  let cordHeight = 0
  const bit = new THREE.Group()
  const cutter = new THREE.Group()
  bit.add(cutter)
  const spindle = put(lift, 'fraise', 'Fraise', bit, 0, -STICK, 0)
  let shown = [0, 0]
  /** Fraise en route : le volume que balaient les dents, comme l'œil le voit à cette vitesse. */
  const haze = new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.4, transparent: true, opacity: 0.45, depthWrite: false })
  let whirling = false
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
    const blur = cyl(1, r, cut, haze)
    add(blur, 0, stick - cut / 2, 0)
    blur.castShadow = false
    blur.visible = whirling
    blur.userData.blur = true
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
  const base = LIFT.home + LIFT.foot - SWITCH.high
  const low = limitSwitch()
  low.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)))
  put(group, 'contacts', 'Contact de la hauteur', low, LIFT_SWITCH[0], base, LIFT_SWITCH[1])
  for (const k of [-1, 1]) {
    const c = limitSwitch()
    c.rotation.z = k > 0 ? -Math.PI / 2 : Math.PI / 2
    put(group, 'contacts', `Contact de la butée, ${k > 0 ? 'droite' : 'gauche'}`, c, k * FENCE_SWITCH[0], FENCE_SWITCH[1], FENCE.bearing)
  }

  // ---- blocage de la butée : un contact à plat sous chaque molette, et ses fils ----
  const pairOf = ({ wires, r }: { wires: Vec[][]; r: number }, matters: readonly string[]) => {
    const g = new THREE.Group()
    for (const [i, w] of wires.entries()) g.add(new THREE.Mesh(strand(w, r), material(matters[i])))
    return g
  }
  for (const k of [1, -1] as const) {
    const c = limitSwitch()
    c.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, k), new THREE.Vector3(k, 0, 0), new THREE.Vector3(0, 1, 0)))
    const name = `Contact du blocage, ${k > 0 ? 'droite' : 'gauche'}`
    put(fence, 'contacts', name, c, k * LOCK_SWITCH.x, SOLE, LOCK_SWITCH.z)
    const { end, wires } = lockLead(k)
    put(fence, 'cables', `${name} → connecteurs`, pairOf(wires, end.matters).add(plugBody(end))).userData.cable = 'blocage'
  }
  const BLOCKING = 'Fils du blocage, des connecteurs → I2C, broches SCL et G'
  // un connecteur par couleur, debout, leviers dehors
  for (const m of [1, -1]) {
    const g = new THREE.Group()
    const [x, y, z] = LOCK_JOIN.at
    at(g, box(WAGO.thick - 0.2, WAGO.wide, WAGO.long, M.white), 0, 0, 0)
    for (const level of [-1, 0, 1]) at(g, box(1.2, WAGO.pitch - 0.7, WAGO.long - 6, M.lever), m * (WAGO.thick / 2 + 0.3), level * WAGO.pitch, 2)
    put(fence, 'cables', `Connecteur à levier du blocage, fils ${m > 0 ? 'blancs' : 'noirs'}`, g, x + (m * WAGO.thick) / 2, y, z).userData.cable = 'blocage'
  }
  const { end: plug, wires: drop } = lockDrop(0)
  put(fence, 'cables', BLOCKING, pairOf(lockTail(), plug.matters)).userData.cable = 'blocage'
  const hanging = put(group, 'cables', BLOCKING, pairOf(drop, plug.matters))
  hanging.userData.cable = 'blocage'
  put(group, 'cables', 'Raccord des deux fils Dupont', box(...LOCK_SPLICE.size, M.black), ...LOCK_SPLICE.at).userData.cable = 'blocage'
  // une fiche d'une broche par fil : celle du milieu, SDA, reste vide
  for (const y of [I2C.scl, I2C.ground]) put(group, 'cables', 'Fiche Dupont', box(2.4, 2.4, 14, M.black), I2C.x, y, plug.plug.at[2]).userData.cable = 'blocage'
  const lockWire = put(group, 'cables', BLOCKING, pairOf(lockLoop(0), plug.matters))
  lockWire.userData.cable = 'blocage'

  // ---- carte : couchée contre le dos, côté composants vers l'arrière ----
  const circuit = new THREE.Group()
  const onBoard = (o: THREE.Object3D) => {
    o.position.sub(new THREE.Vector3(0, 6, 30.8))
    return outward(new THREE.Group().add(o))
  }
  circuit.add(outward(take('carte', [0, 6, 30.8])), onBoard(boardPrint()), ...[-36.2, -19.9, -3.6].map((x) => onBoard(driver(x))))
  lighten(circuit)
  circuit.rotation.y = Math.PI
  put(group, 'carte', 'Carte et ses trois pilotes', circuit, 0, BOARD_AT.y, BOARD_AT.z)
  for (const x of [-41, 41]) for (const y of [-31, 31]) put(group, 'carte', 'Entretoise de 10 mm', cyl(2, 3.5, 10, M.black), x, BOARD_AT.y + y, BOARD_AT.z + 5)

  // ---- câbles : fils de couleur sans gaine, comme vendus, et leurs fiches. Seul le 20 V a une gaine ----
  for (const c of CABLES) {
    const o = new THREE.Group()
    // le fil de zéro se dessine entier dans `zero.ts`, jusqu'à la plaque et à la pince
    if (!c.wires) o.add(new THREE.Mesh(strand(centreOf(c), c.r, 12), M.black))
    else if (c.socket !== 'Probe') for (const [i, w] of c.wires.wires.entries()) o.add(new THREE.Mesh(strand(w, c.wires.r), material(c.ends[0].matters[i])))
    for (const end of c.ends) o.add(plugBody(end))
    if (c.socket === 'POWER') {
      // fiche ronde coudée, son câble vers l'arrière
      at(o, cyl(1, 2.75, 10, M.brushed), JACK.x, JACK.top - 1, JACK.z)
      at(o, box(2 * JACK.radius, JACK.down, 2 * JACK.radius + 2, M.black), JACK.x, JACK.top - JACK.down / 2 - 4, JACK.z - 1)
      at(o, cyl(2, 3, JACK.length, M.black), JACK.x, JACK.y, JACK.z - JACK.length / 2)
    }
    fuse(o)
    put(group, 'cables', `${c.from} → ${c.socket}`, o).userData.cable = c
  }

  // ---- plaque et pince de zéro : rangées ; en place, dessinées à la première demande ----
  const [stored, used, touch] = [new THREE.Group(), new THREE.Group(), new THREE.Group()]
  group.add(stored, used, touch)
  used.visible = touch.visible = false
  const riders: { object: THREE.Object3D; y: number; wire: boolean }[] = []
  const place = (home: THREE.Group, list: ZeroPiece[]) => {
    for (const { label, object, at: spot, wire, rides } of list) {
      if (rides) riders.push({ object, y: spot[1], wire: Boolean(wire) })
      put(home, 'zero', label, object, ...spot)
      if (wire) object.userData.cable = 'zéro'
    }
  }
  place(stored, storedZero(M))
  // la plaque suit le protecteur
  put(fence, 'protecteur', 'Plaque de zéro, collée dessous', createPlate(M), 0, GUARD_LOW).userData.guard = GUARD_LOW
  let zeroing = false
  let ridden = 0

  // ---- 230 V : de l'arrêt d'urgence à la multiprise ; et pieds ----
  put(group, 'arret', 'Interrupteur d’arrêt d’urgence', createStop(M), STOP_AT.x, STOP.y, STOP.z)
  put(group, 'multiprise', 'Multiprise de trois', createStrip(M), 0, 0, NICHE.back)
  put(group, 'multiprise', 'Chargeur USB-C de la carte', createCharger(M), CHARGER.x, CHARGER.y, CHARGER.z)
  put(group, 'multiprise', 'Chargeur du téléphone', createCube(M), CUBE.x, CUBE.y, CUBE.z)
  {
    // prise du plateau : collerette dans son creux, corps fileté, écrou dessous ; la collerette dépasse d'un cheveu, pour ne pas scintiller avec le bois
    const g = new THREE.Group()
    const { sink } = PHONE_HOLE
    at(g, cyl(1, 14.5, 1.95, M.black, 48), 0, 0.1 - 0.975, 0)
    at(g, box(9.2, 0.1, 3.4, M.steel), 0, 0.12, 0)
    at(g, cyl(1, 10.4, 20 - sink.depth, M.black, 40), 0, -10 - sink.depth / 2, 0)
    at(g, cyl(1, 7, -20 - SOCKET.bottom, M.black, 32), 0, (SOCKET.bottom - 20) / 2, 0)
    at(g, new THREE.Mesh(hexagon(26, 6).clone(), M.black), 0, -16.05, 0)
    put(group, 'cables', 'Prise USB-C du téléphone, dans le plateau', g, PHONE_HOLE.x, 0, PHONE_HOLE.z)
    put(group, 'cables', 'Fiche USB dans la prise du plateau', box(11, SOCKET.plug - 0.4, 6.5, M.black), PHONE_HOLE.x, SOCKET.plug / 2 + 0.2, PHONE_HOLE.z)
    put(group, 'cables', 'Rallonge de la prise USB-C', new THREE.Mesh(tube(phoneFeed(), 2, 12), M.black)).userData.cable = 'téléphone'
  }
  const phoneWire = put(group, 'cables', 'Câble USB court du téléphone', new THREE.Mesh(tube(phoneCord(0), 2, 12), M.black))
  phoneWire.userData.cable = 'téléphone'
  put(fence, 'telephone', 'Fiche USB du téléphone', box(20, 7, 11, M.black), PHONE.length / 2 + 10.4, PHONE_AT.y + PHONE.thick / 2, PHONE_AT.z)
  let phoneAt = 0
  put(group, 'multiprise', 'Fiche de l’affleureuse', createPlug(M), PLUG.x, PLUG.y, PLUG.end + PLUG.length)
  put(group, 'multiprise', 'Prise de l’arrêt d’urgence et fiche de la multiprise', createJoin(M), JOIN.x, JOIN.y, JOIN.middle)
  put(group, 'multiprise', 'Surplus du câble, enroulé', createSlack(M), ...SLACK.at)
  for (const c of MAINS) put(group, 'multiprise', c.label, new THREE.Mesh(tube(c.way, c.r, TURN), /multiprise/.test(c.label) ? M.white : M.black)).userData.cable = c
  const joint = createJoin(M)
  joint.rotation.y = Math.PI / 2
  put(group, 'multiprise', 'Fiche du câble du mur et prise de la rallonge', joint, (EXTENSION.start + EXTENSION.end) / 2, EXTENSION.y, EXTENSION.z)
  put(group, 'multiprise', 'Rallonge vers le mur, 230 V', new THREE.Mesh(strand(extension(), EXTENSION.r, 12), M.black)).userData.cable = 'rallonge'
  const pads: THREE.Object3D[] = []
  for (const x of [-1, 1]) for (const z of FEET.z) {
    const foot = createFoot(M)
    pads.push(put(group, 'pieds', 'Pied réglable M8', foot.pad, x * FEET.x, BENCH, z))
    put(group, 'pieds', 'Écrous du pied', foot.nuts, x * FEET.x, BENCH, z)
  }
  /** `rise` : du bas du caisson à l'établi. */
  const stand = (rise: number) => pads.forEach((o) => (o.position.y = TABLE.floor - rise))

  // ---- vis ----
  const Z = new THREE.Vector3(0, 0, 1)
  /** Molette du blocage, comptée de sous la tête : vis serrée, son écrou reste à 3 mm du bois. */
  const KNOB_AT = 24
  const sizes = { M3: 3, M4: 4, M6: 6 } as const
  /** De l'axe y des pièces de la bibliothèque à l'axe z d'ici. */
  const along = (geo: THREE.BufferGeometry) => new THREE.Mesh(geo.clone().rotateX(Math.PI / 2), M.bolt)
  /** Une seule forme par sorte de vis : la carte graphique n'en garde qu'une. */
  const alike = new Map<string, THREE.Mesh[]>()
  for (const v of BOLTS) {
    const o = new THREE.Group() // pointe vers z, sous la tête en z = 0
    const kind = [v.size, v.length, v.head, v.washer, v.into, v.grip].join(' ')
    const known = alike.get(kind)
    if (known) o.add(...known.map((m) => new THREE.Mesh(m.geometry, m.material)))
    else {
      const r = sizes[v.size] / 2
      at(o, along(threadedRod(sizes[v.size], v.length)), 0, 0, 0)
      if (v.head === 'cylindrique') {
        at(o, cyl(2, r * 1.83, 2 * r, M.bolt, 24), 0, 0, -r)
        if (!quality.small) at(o, cyl(2, r * 0.95, 0.3, M.mark, 6), 0, 0, -2 * r)
      } else at(o, along(hexagon(10, 4)), 0, 0, -4)
      if (v.washer) at(o, cyl(2, r * 2.3, 0.5, M.bolt, 24), 0, 0, 0.25)
      const across = { M3: 5.5, M4: 7, M6: 10 }[v.size]
      if (v.into === 'écrou' || v.into === 'écrou freiné') {
        const under = 0.5
        at(o, cyl(2, r * 2.3, under, M.bolt, 24), 0, 0, v.grip + under / 2)
        at(o, along(hexagon(across, v.size === 'M6' ? 6 : 1.6 * r)), 0, 0, v.grip + under)
      }
      if (v.into === 'plaque') {
        // l'écrou serre la tablette par le dessus
        at(o, cyl(2, r * 2.3, 0.5, M.bolt, 24), 0, 0, v.grip - PLY - 0.25)
        at(o, along(hexagon(across, 1.6 * r)), 0, 0, v.grip - PLY - 0.5 - 1.6 * r)
      }
      if (v.into === 'griffes') {
        // rondelle collée sous la tête ; écrou à griffes dans le bois ; en haut, un écrou serré contre la molette
        at(o, cyl(2, 6, 1.6, M.bolt, 28), 0, 0, -4.8)
        at(o, cyl(2, 9.5, 1.5, M.bolt, 28), 0, 0, v.grip + 0.75)
        at(o, cyl(2, 3.9, 8.5, M.bolt, 24), 0, 0, v.grip + 5.75)
        at(o, along(hexagon(across, 5)), 0, 0, KNOB_AT - 5)
      }
      if (v.into === 'molette' || v.into === 'griffes') {
        const knobAt = v.into === 'griffes' ? KNOB_AT - 1 : v.grip
        // cotes de l'annonce : 32 mm, 12 d'épaisseur dont 3,5 de moyeu, percée de part en part
        const lobes = new THREE.Shape(Array.from({ length: 72 }, (_, i) => {
          const a = (i / 36) * Math.PI
          const k = 14.3 + 1.7 * Math.cos(6 * a)
          return new THREE.Vector2(k * Math.cos(a), k * Math.sin(a))
        }))
        if (v.into === 'molette') at(o, cyl(2, r * 2.2, 1, M.bolt), 0, 0, v.grip + 0.5)
        at(o, cyl(2, 8, 3.5, M.black), 0, 0, knobAt + 2.75)
        at(o, new THREE.Mesh(new THREE.ExtrudeGeometry(lobes, { depth: 8.5, bevelEnabled: false }), M.black), 0, 0, knobAt + 4.5)
      }
      fuse(o)
      alike.set(kind, [...o.children] as THREE.Mesh[])
    }
    o.quaternion.setFromUnitVectors(Z, new THREE.Vector3(...v.dir))
    put(home[v.group], 'fixations', `${v.use} : ${v.size} × ${v.length}`, o, ...v.at).userData.bolt = v
  }

  /** Protecteur ou cales de côté, avec leurs boulons, `raise` plus haut que leur place de départ. */
  const lower = (id: 'protecteur' | 'presseurs', raise: number) => {
    for (const o of fence.children) {
      if (o.userData.plate?.part === id) o.position.y = o.userData.plate.plane === 'xz' ? o.userData.plate.from + raise : raise
      const bolt = o.userData.bolt
      if ((id === 'protecteur' ? ['Protecteur', 'Plaque de zéro'] : ['Cales de côté']).includes(bolt?.use)) o.position.y = bolt.at[1] + raise
      if (id === 'protecteur' && o.userData.guard !== undefined) o.position.y = o.userData.guard + raise
    }
  }
  /** Vis qui bloquent la butée : leur pied descend sur le plateau, ou remonte. */
  const lock = (on: boolean) => {
    for (const o of fence.children) if (o.userData.bolt?.into === 'griffes') o.position.y = o.userData.bolt.at[1] - (on ? LOCK.up : 0)
  }
  /** Où l'utilisateur a mis le protecteur. */
  let raised = 0

  /** Anneau : retiré quand la pince sort de la table. */
  const ring = new Set<THREE.Object3D>()
  for (const o of group.children) if (o.userData.plate?.part === 'anneau') o.traverse((c) => ring.add(c))
  let off = { parts: new Set<string>(), units: new Set<string>() }
  let open = false
  /** Bois qui cache la pince quand elle est en place. */
  const covers = (o: THREE.Object3D) => o.userData.plate?.part === 'table' || /^Bandeau/.test(o.userData.plate?.label ?? '')
  const refresh = () => {
    for (const { mesh, part, unit } of meshes) mesh.visible = !off.parts.has(part) && !off.units.has(unit) && !(open && ring.has(mesh)) && !(!stage && used.visible && covers(mesh)) && !tucked.has(mesh)
    spindle.visible = !off.parts.has('fraise') && !off.units.has('fraise')
  }

  // ---- démonstration du guide des zéros, page « Simulation » ----
  let stage: Stage | null = null
  /** Pinces et fils qui ne sont pas là à cette étape. */
  const tucked = new Set<THREE.Object3D>()
  /** Queue lisse du foret de 6 mm, monté à l'envers à la place de la fraise. */
  const rod = cyl(1, ROUTER.shank / 2, STICK + 14, M.steel)
  rod.position.y = (STICK - 14) / 2
  rod.visible = false
  rod.castShadow = true
  Object.assign(rod.userData, { part: PAIR.get('fraise'), unit: { key: 'tige', label: 'Foret de 6 mm à l’envers, le temps du réglage' } })
  bit.add(rod)
  let staged = [0, SHOWN_AT]
  /** Place de la pince noire, butée à `SHOWN_AT`. */
  let groundAt = 0
  /** La pince bleue suit la fraise, la noire suit la plaque. */
  const follow = (height: number, distance: number) => {
    if (staged[0] !== height) ride(height)
    if (staged[1] !== distance) {
      const [ground, black] = used.children
      ground.position.z = groundAt + SHOWN_AT - distance
      if (black instanceof THREE.Mesh) {
        black.geometry.dispose()
        black.geometry = usedBlack(distance)
      }
    }
    staged = [height, distance]
  }
  const show = (next: Stage | null) => {
    if (next && !touch.children.length) place(touch, touchZero(M))
    if (next && !used.children.length) place(used, usedZero(M))
    if (next && !stage) groundAt = used.children[0].position.z
    if (!next && stage) follow(0, SHOWN_AT)
    stage = next
    rod.visible = Boolean(next?.rod)
    cutter.visible = !next?.rod
    tucked.clear()
    const tuck = (o: THREE.Object3D, away: boolean) => away && o.traverse((c) => tucked.add(c))
    if (next) {
      const { black, blue } = next
      ;[!black, !black, blue !== 'fraise', blue !== 'fraise'].forEach((away, i) => tuck(used.children[i], away))
      ;[blue !== 'rangee', blue !== 'rangee', black, black].forEach((away, i) => tuck(stored.children[i], away))
      follow(lift.position.y, -fence.position.z)
    }
    used.visible = Boolean(next)
    stored.visible = true
    touch.visible = next?.blue === 'essai'
    refresh()
  }
  const ride = (height: number) => {
    ridden = height
    for (const { object, y, wire } of riders) {
      if (!wire) object.position.y = y + height
      else if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        object.geometry = usedBlue(height)
      }
    }
  }

  /** En place seulement fraise au ras, sous la plaque : protecteur baissé jusqu'à la table. */
  const showZero = (height: number, distance: number) => {
    if (stage) return follow(height, distance)
    const on = zeroing && height <= 0 && Math.abs(distance - SHOWN_AT) < 0.5
    if (on && height !== ridden) ride(height)
    if (on === used.visible) return
    used.visible = on
    stored.visible = !on
    lower('protecteur', on ? BLOCKS.protecteur.min : raised)
    refresh()
  }
  const slide = (id: 'protecteur' | 'presseurs', raise: number) => {
    if (id === 'protecteur') raised = raise
    lower(id, raise)
  }
  const zero = (on: boolean) => {
    zeroing = on
    if (on && !used.children.length) place(used, usedZero(M))
    refresh()
    showZero(lift.position.y, -fence.position.z)
  }
  /** `height` : montée du chariot ; `distance` : de l'axe de la fraise à la butée. */
  const move = (height: number, distance: number) => {
    lift.position.y = height
    if (height !== cordHeight) {
      cordHeight = height
      cord.geometry.dispose()
      cord.geometry = cordAt(height)
    }
    if (distance !== phoneAt) {
      phoneAt = distance
      phoneWire.geometry.dispose()
      phoneWire.geometry = tube(phoneCord(distance), 2, 12)
      for (const [o, { wires, r }] of [[lockWire, lockLoop(distance)], [hanging, lockDrop(distance).wires]] as const)
        for (const [i, w] of o.children.entries()) {
          if (!(w instanceof THREE.Mesh)) continue
          w.geometry.dispose()
          w.geometry = strand(wires[i], r)
        }
    }
    if (open !== height > LIFT.work) {
      open = !open
      refresh()
    }
    fence.position.z = -distance
    showZero(height, distance)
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
  const whirl = (on: boolean) => {
    whirling = on
    for (const o of cutter.children) if (o.userData.blur) o.visible = on
  }
  /** Boîte de toute la machine, câbles non compris. */
  const bounds = () => {
    group.updateMatrixWorld(true)
    const b = new THREE.Box3()
    for (const { mesh, part } of meshes) if (part !== 'cables' && !mesh.userData.cable) b.union(new THREE.Box3().setFromObject(mesh))
    return b
  }
  return { group, screen, bounds, move, zero, show, used, spin, whirl, slide, lock, stand, setBit, locate, meshesOf, hide }
}
export type Machine = ReturnType<typeof createMachine>
