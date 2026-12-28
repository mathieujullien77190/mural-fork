import * as THREE from 'three'
import type { TakeModule } from '#lib/cad/read'
import { beltStrip, beltVertices, boardPrint, canvasTexture, driver, fuse, inkEdges, limitSwitch, material, outward, quality, RUBBER, tube, underInk, wireEnd, woodMaterials } from '#lib/three'
import { BOLTS, railHoles, type Bolt, type Group } from './calc/bolts.ts'
import { BLOCKS, BOARD_AT, BUTTONS, CABLES, HEAD_TOP, INLETS, JACK, MOTOR_SOCKET, PUMP, RELAYS, SWITCH_LID, SWITCH_X, SWITCH_Z, TERMINALS } from './calc/cables.ts'
import { headLoop, mountSlots, omega, OMEGA_ENDS } from './calc/geometry.ts'
import { BARS, BEAM, BELT_Z, CASE, CHAIN, CHAIN_X, CHAIN_Z, COMB, DRIVE, DUCT, FLOOR, HEAD, HEAD_DRIVE, HGR, IDLER, LASER_X, LID, MGN, MODULE, moduleBottom, MOTOR, MOUNT, PIVOT, PLATE, PLATE_BOTTOM, PULLEY, SHELF, SIDE, SLAT, STRUT, strutHead, TRAVEL, TRAY, WALL, type Bar, type Box, type Vec } from './calc/layout.ts'
import { comb } from './calc/sheets.ts'

export interface Part {
  id: string
  label: string
  group: 'Structure' | 'Poutre' | 'Tête' | 'Caisson' | 'Électricité' | 'Autour'
  info: string
}
export interface Unit {
  key: string
  label: string
}
export const PARTS: Part[] = [
  { id: 'cadre', label: 'Cadre', group: 'Structure', info: 'Quatre profilés 40 × 80 posés debout, le sens le plus raide. Ce sont eux qui font la précision : l’équerre et le plan se règlent ici, avant tout le reste.' },
  { id: 'pieds', label: 'Pieds et ceintures', group: 'Structure', info: 'Quatre pieds 40 × 40 avec vérin réglable, et deux ceintures 20 × 40 tout autour. Celle du haut porte le bac, celle du bas l’étagère. Les lames arrivent à 86 cm du sol.' },
  { id: 'lames', label: 'Lames', group: 'Structure', info: 'Plats d’acier de 25 × 2 mm posés debout, tous les 50 mm. Le laser passe entre elles et la fumée descend. Elles se salissent et se marquent : elles se changent une par une, sans outil.' },
  { id: 'peignes', label: 'Peignes', group: 'Structure', info: 'Contreplaqué de 10 mm, à découper sur ton petit laser. Ils tiennent les lames, hors de la zone de coupe.' },
  { id: 'bac', label: 'Bac', group: 'Structure', info: 'Tôle d’acier de 1 mm, 12 cm sous les lames. Il arrête le laser, qui n’est plus au point, et reçoit les chutes. Vide-le avant chaque séance : des chutes chaudes sur de la poussière, c’est le départ de feu classique.' },
  { id: 'grands-rails', label: 'Grands rails', group: 'Poutre', info: 'Deux rails à billes HGR15 de 2 m, vissés sur les longerons, deux chariots chacun. Bien plus rigides que des roues en plastique, et leurs joints tiennent la suie dehors.' },
  { id: 'plaques', label: 'Plaques des chariots', group: 'Poutre', info: 'Alu de 10 mm, une par côté. Elles portent la poutre, un moteur et deux renvois de courroie.' },
  { id: 'poutre', label: 'Poutre', group: 'Poutre', info: 'Profilé 40 × 80 debout, 1 140 mm. Au milieu, elle ne descend que de quelques centièmes sous le poids de la tête.' },
  { id: 'moteurs-poutre', label: 'Moteurs de la poutre', group: 'Poutre', info: 'Deux NEMA 17 longs de 59 N·cm, un par côté. Chacun s’arrête sur son propre contact : la poutre se remet d’équerre à chaque mise en route.' },
  { id: 'courroies', label: 'Courroies des rails', group: 'Poutre', info: 'GT2 de 10 mm, renforcées de fibre de verre, une par côté. Elles ne bougent pas : c’est le moteur qui grimpe dessus. Deux renvois la plaquent sur la poulie.' },
  { id: 'petits-rails', label: 'Petits rails', group: 'Tête', info: 'Deux rails MGN12 de 1 m sur la face de la poutre, l’un au-dessus de l’autre : le module, lourd et en avant, ne peut pas basculer.' },
  { id: 'tete', label: 'Plaque de tête', group: 'Tête', info: 'Alu de 8 mm sur quatre petits chariots.' },
  { id: 'reglage', label: 'Plaque du module', group: 'Tête', info: 'Elle monte et descend, serrée par quatre molettes. Le laser est réglé pour une seule distance : on glisse la jauge entre le bois et le module, on serre, c’est au point.' },
  { id: 'moteur-tete', label: 'Moteur de la tête', group: 'Tête', info: 'Le même que ceux de la poutre. Il reste au bout : la tête est plus légère, donc plus vive.' },
  { id: 'courroie-tete', label: 'Courroie de la tête', group: 'Tête', info: 'GT2 de 10 mm en boucle au-dessus de la poutre. La cornière du renvoi glisse dans sa rainure pour la tendre.' },
  { id: 'laser', label: 'Module laser', group: 'Tête', info: 'Laser Tree K60, 60 W de lumière bleue à 450 nm, 20 ou 40 W au choix. Taille estimée sur photo : mesure-le avant de percer sa plaque. Classe 4 : même un reflet abîme l’œil. Ne l’allume jamais hors du caisson fermé.' },
  { id: 'caisson', label: 'Montants du caisson', group: 'Caisson', info: 'Profilés 20 × 20 qui portent les tôles. Aucun jour entre deux tôles : un cordon de mousse noire ou de ruban d’alu dans chaque angle.' },
  { id: 'parois', label: 'Parois', group: 'Caisson', info: 'Tôle d’alu de 1,5 mm : elle ne laisse passer aucune lumière et ne brûle pas. À gauche, sous les lames, des fentes d’air avec un déflecteur derrière.' },
  { id: 'capot', label: 'Capot', group: 'Caisson', info: 'Dessus et retour de devant d’une pièce. Ouvert, une plaque entière se pose par l’avant. Deux vérins le tiennent.' },
  { id: 'fenetre', label: 'Fenêtre', group: 'Caisson', info: 'Acrylique orange prévu pour 450 nm, avec sa densité écrite dessus (OD 6). Un plastique orange ordinaire ne protège pas.' },
  { id: 'verins', label: 'Vérins du capot', group: 'Caisson', info: `Deux vérins à gaz de ${STRUT.open} mm ouverts, ${STRUT.stroke} mm de course, ${STRUT.force} N chacun. À recalculer quand le capot est pesé.` },
  { id: 'fumee', label: 'Extraction de fumée', group: 'Caisson', info: 'Ventilateur de gaine de 150 mm sous le bac, puis un tuyau en alu jusque dehors. Grillage en acier dans le trou : il arrête les braises. Sans lui, la fumée encrasse la lentille, et elle est toxique.' },
  { id: 'carte', label: 'Carte', group: 'Électricité', info: 'MKS DLC32, la même que les robots, avec trois pilotes. Elle fait bouger la machine et dose le laser, mais ne garantit jamais qu’il est éteint.' },
  { id: 'boite', label: 'Boîte de l’électronique', group: 'Électricité', info: 'Sous la machine, à droite, derrière une vitre. Ouverte dessus : les pilotes chauffent.' },
  { id: 'relais', label: 'Relais de sécurité', group: 'Électricité', info: 'Deux relais l’un après l’autre sur le 24 V du laser. Capot ouvert, clé retirée ou arrêt d’urgence : ils coupent le courant, même si la carte est plantée. Deux, parce qu’un contact peut rester collé.' },
  { id: 'blocs', label: 'Alimentations', group: 'Électricité', info: 'Deux blocs fermés avec leur prise : 24 V 15 A pour le laser, 24 V 5 A pour les moteurs. Aucun fil de 230 V à brancher toi-même.' },
  { id: 'boutons', label: 'Arrêt d’urgence et clé', group: 'Électricité', info: 'Devant, à droite, sous le bord. Retire la clé quand tu t’en vas.' },
  { id: 'contacts', label: 'Contacts', group: 'Électricité', info: 'Trois donnent le zéro des axes. Trois surveillent le capot : deux coupent le laser, un met la machine en pause.' },
  { id: 'chaines', label: 'Chaînes porte-câbles', group: 'Électricité', info: '18 × 50 mm dedans. Une contre le fond pour la poutre, une derrière la poutre pour la tête. Les câbles n’y forcent jamais et ne pendent pas.' },
  { id: 'cables', label: 'Câbles et tuyau d’air', group: 'Électricité', info: 'Chaque fil va de sa prise à sa pièce, comme dans la page Câblage. Le tuyau blanc souffle sur la coupe : il chasse la fumée et les flammes.' },
  { id: 'pompe', label: 'Pompe à air', group: 'Autour', info: 'Vendue avec le module. Toujours en marche pendant la coupe.' },
  { id: 'etagere', label: 'Étagère', group: 'Autour', info: 'Contreplaqué de 15 mm. Son poids aide aussi à tenir la machine.' },
  { id: 'extincteur', label: 'Extincteur', group: 'Autour', info: 'CO₂, 2 kg, à portée de main et du côté où tu te tiens. Obligatoire avant la première coupe. On ne laisse jamais la machine couper seule.' },
  { id: 'bois', label: 'Plaque à couper', group: 'Autour', info: 'Contreplaqué de 1 600 × 800 mm, la plus grande plaque prévue. Elle change d’épaisseur dans la page Simulation.' },
  { id: 'fixations', label: 'Vis', group: 'Autour', info: 'Quantités dans la page Achats.' },
]
const PART = new Map(PARTS.map((p) => [p.id, p]))
type Home = Group | 'plaque'

/** Section d'un profilé, centrée ; `slot` de 8 pour les 40, de 6 pour les 20. Forme simplifiée d'un profilé léger. */
const section = (w: number, h: number): THREE.Shape => {
  const big = Math.min(w, h) === 40
  const m = big ? 40 : 20
  // une rainure : [de côté, en profondeur]
  const slot = big ? [[-4.1, 0], [-4.1, 4.5], [-10, 4.5], [-10, 7.5], [-5.5, 12.2], [5.5, 12.2], [10, 7.5], [10, 4.5], [4.1, 4.5], [4.1, 0]] : [[-3.1, 0], [-3.1, 1.6], [-5.6, 1.6], [-5.6, 3], [-2.9, 6], [2.9, 6], [5.6, 3], [5.6, 1.6], [3.1, 1.6], [3.1, 0]]
  const pts: THREE.Vector2[] = []
  const c = big ? 2 : 1.2
  const side = (x: number, y: number, tx: number, ty: number, length: number) => {
    const [nx, ny] = [-ty, tx]
    pts.push(new THREE.Vector2(x + tx * c, y + ty * c))
    for (let a = m / 2; a < length; a += m) for (const [s, d] of slot) pts.push(new THREE.Vector2(x + tx * (a + s) + nx * d, y + ty * (a + s) + ny * d))
    pts.push(new THREE.Vector2(x + tx * (length - c), y + ty * (length - c)))
  }
  side(-w / 2, -h / 2, 1, 0, w)
  side(w / 2, -h / 2, 0, 1, h)
  side(w / 2, h / 2, -1, 0, w)
  side(-w / 2, h / 2, 0, -1, h)
  const shape = new THREE.Shape(pts)
  for (let x = m / 2; x < w; x += m) for (let y = m / 2; y < h; y += m) shape.holes.push(new THREE.Path().absarc(x - w / 2, y - h / 2, big ? 3.4 : 2.1, 0, 2 * Math.PI, true))
  // chambre creuse entre deux modules
  if (w !== h) {
    const [a, b] = big ? [13, 5] : [6, 2.4]
    const flat = w > h
    shape.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([p, q]) => new THREE.Vector2(p * (flat ? b : a), q * (flat ? a : b)))))
  }
  return shape
}

/** Texte et dessins clairs sur une face. */
const decal = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, glow = false) => {
  const map = canvasTexture(w * 8, h * 8, (c) => {
    c.scale(8, 8)
    draw(c)
  })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.8 } : {}) }))
  m.userData.print = true
  return m
}

/** La découpeuse entière. */
export const createMachine = (take: TakeModule) => {
  const wood = { face: underInk(woodMaterials().face), edge: underInk(new THREE.MeshStandardMaterial({ color: 0xa9743f, roughness: 0.9, side: THREE.DoubleSide })) }
  const M = {
    alu: material('alu'), steel: material('acier'), brushed: material('acier-brosse'), black: material('plastique-noir'), white: material('plastique-blanc'), red: material('plastique-rouge'), brass: material('laiton'),
    bar: new THREE.MeshStandardMaterial({ color: 0xb9bdc2, metalness: 0.75, roughness: 0.38 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x24262b, metalness: 0.55, roughness: 0.42 }),
    motor: material('noir-moteur'),
    mark: new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    sheet: new THREE.MeshStandardMaterial({ color: 0x3f4a55, metalness: 0.35, roughness: 0.5, side: THREE.DoubleSide }),
    zinc: new THREE.MeshStandardMaterial({ color: 0x9aa1a6, metalness: 0.8, roughness: 0.5, side: THREE.DoubleSide }),
    slat: new THREE.MeshStandardMaterial({ color: 0x6d7378, metalness: 0.85, roughness: 0.45 }),
    body: new THREE.MeshStandardMaterial({ color: 0x85888c, metalness: 0.55, roughness: 0.45 }),
    orange: new THREE.MeshPhysicalMaterial({ color: 0xff5a0a, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xdfe9ee, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }),
    foil: new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 0.9, roughness: 0.32 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xf0b400, roughness: 0.5 }),
    fire: new THREE.MeshStandardMaterial({ color: 0xb3121a, metalness: 0.2, roughness: 0.35 }),
    foam: new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 1 }),
    beam: new THREE.MeshBasicMaterial({ color: 0x4a7dff, transparent: true, opacity: 0.85, toneMapped: false }),
    glow: new THREE.MeshBasicMaterial({ color: 0x9fc0ff, transparent: true, opacity: 0.9, toneMapped: false }),
  }
  const group = new THREE.Group()
  const [beam, head, mount, lid] = [new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()]
  group.add(beam, lid)
  beam.add(head)
  head.add(mount)
  lid.position.set(0, PIVOT[0], PIVOT[1])
  const home: Record<Home, THREE.Group> = { fixe: group, poutre: beam, tete: head, plaque: mount, capot: lid }
  const meshes: { mesh: THREE.Mesh; part: string; unit: string }[] = []
  let count = 0
  /** Pose un objet et le rattache à sa pièce ; un appel, un élément qui se cache. */
  const put = <T extends THREE.Object3D>(where: Home, id: string, label: string, o: T, x = 0, y = 0, z = 0): T => {
    const part = PART.get(id)
    if (!part) throw new Error(`pièce inconnue : ${id}`)
    const unit: Unit = { key: `${id}-${count++}`, label: label || part.label }
    // le capot se dessine fermé, en coordonnées de la machine
    if (where === 'capot') o.position.set(x, y - PIVOT[0], z - PIVOT[1])
    else o.position.set(x, y, z)
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return
      c.userData.part = part
      c.userData.unit = unit
      const ghost = c.material === M.glass || c.material === M.orange || c.material === M.beam || c.material === M.glow
      c.castShadow = !ghost && !c.userData.print && !id.startsWith('courroie')
      c.receiveShadow = !ghost
      meshes.push({ mesh: c, part: id, unit: unit.key })
    })
    home[where].add(o)
    return o
  }
  const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  /** Boîte par ses deux coins. */
  const span = ([a, b]: Box, m: THREE.Material) => {
    const o = box(b[0] - a[0], b[1] - a[1], b[2] - a[2], m)
    o.geometry.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    return o
  }
  /** Cylindre le long de l'axe 0 (x), 1 (y) ou 2 (z), centré. */
  const cyl = (axis: 0 | 1 | 2, r: number, length: number, m: THREE.Material, sides = 32, tip = r) => {
    const g = new THREE.CylinderGeometry(tip, r, length, sides)
    if (axis === 0) g.rotateZ(-Math.PI / 2)
    if (axis === 2) g.rotateX(Math.PI / 2)
    return new THREE.Mesh(g, m)
  }
  const at = <T extends THREE.Object3D>(g: THREE.Object3D, o: T, x: number, y: number, z: number): T => {
    o.position.set(x, y, z)
    g.add(o)
    return o
  }
  const V2 = (p: readonly (readonly number[])[]) => p.map(([x, y]) => new THREE.Vector2(x, y))
  /** Pièce extrudée le long de z, de 0 à `depth`. */
  const slab = (shape: THREE.Shape, depth: number, m: THREE.Material | THREE.Material[], curveSegments = 24) => new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments }), m)
  const rounded = (w: number, h: number, r: number) => {
    const s = new THREE.Shape()
    for (const [x, y, a] of [[w / 2 - r, h / 2 - r, 0], [r - w / 2, h / 2 - r, 1], [r - w / 2, r - h / 2, 2], [w / 2 - r, r - h / 2, 3]]) s.absarc(x, y, r, (a * Math.PI) / 2, ((a + 1) * Math.PI) / 2, false)
    return s
  }
  const round = (s: THREE.Shape, x: number, y: number, r: number) => s.holes.push(new THREE.Path().absarc(x, y, r, 0, 2 * Math.PI, true))
  const single = <T extends THREE.Group>(g: T): T => {
    fuse(g)
    return g
  }

  // ---- profilés ----
  const shapes = { '40x80': section(40, 80), '40x40': section(40, 40), '20x40': section(20, 40), '20x20': section(20, 20) }
  const drawBar = (b: Bar) => {
    const g = new THREE.ExtrudeGeometry(shapes[b.size], { depth: b.length, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -b.length / 2)
    if (b.axis === 0) g.rotateY(Math.PI / 2)
    if (b.axis === 1) g.rotateX(-Math.PI / 2)
    const m = new THREE.Mesh(g, [M.alu, M.bar])
    m.userData.bar = b
    put(b.group, b.part, b.label, m, ...b.at)
  }
  BARS.forEach(drawBar)
  /** Équerre du commerce, coin à l'origine : une branche vers `a`, l'autre vers `b`. */
  const angle = (where: Home, id: string, size: number, wide: number, a: Vec, b: Vec, p: Vec) => {
    const s = new THREE.Shape(V2([[0, 0], [size, 0], [size, 4], [6, 4], [4, 6], [4, size], [0, size]]))
    const g = new THREE.Group()
    g.add(slab(s, wide, M.brushed).translateZ(-wide / 2))
    for (const k of [-1, 1]) g.add(slab(new THREE.Shape(V2([[3, 3], [size - 2, 3], [3, size - 2]])), 2.5, M.brushed).translateZ(k * (wide / 2 - 1.25) - 1.25))
    at(g, cyl(1, size * 0.12, 3, M.steel, 20), size * 0.6, 5.5, 0)
    at(g, cyl(0, size * 0.12, 3, M.steel, 20), 5.5, size * 0.6, 0)
    single(g)
    const [u, v] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    g.setRotationFromMatrix(new THREE.Matrix4().makeBasis(u, v, u.clone().cross(v)))
    put(where, id, 'Équerre', g, ...p)
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    // cadre, et pied sous le longeron
    for (const y of [-8, -48]) angle('fixe', 'cadre', 36, 30, [-x, 0, 0], [0, 0, -z], [x * 960, y, z * 520])
    angle('fixe', 'pieds', 38, 34, [-x, 0, 0], [0, -1, 0], [x * 960, -68, z * 540])
    for (const y of [-170, SHELF.top - 35]) angle('fixe', 'pieds', 20, 17, [-x, 0, 0], [0, 0, -z], [x * 980, y, z * 520])
    angle('poutre', 'plaques', 24, 26, [x, 0, 0], [0, 1, 0], [x * BEAM.half, BEAM.bottom, z * 550])
    // pied réglable
    const foot = new THREE.Group()
    at(foot, cyl(1, 5, 34, M.steel), 0, 27, 0)
    at(foot, cyl(1, 11, 8, M.steel, 6), 0, 22, 0)
    at(foot, cyl(1, 26, 12, M.black, 40, 17), 0, 6, 0)
    put('fixe', 'pieds', 'Pied réglable', single(foot), x * 980, FLOOR, z * SIDE.z)
  }

  // ---- lames, peignes, bac ----
  const slats = new THREE.Group()
  for (let i = 0; i < SLAT.count; i++) at(slats, box(SLAT.thick, SLAT.height, SLAT.length, M.slat), SLAT.from + i * SLAT.pitch, -SLAT.height / 2, 0)
  put('fixe', 'lames', `${SLAT.count} lames`, single(slats))
  for (const k of [1, -1]) for (let i = 0; i < COMB.count; i++) {
    const shape = new THREE.Shape(V2(comb(i)))
    const x = (i - (COMB.count - 1) / 2) * COMB.piece
    const m = slab(shape, COMB.thick, [wood.face, wood.edge])
    inkEdges(m, shape, COMB.thick, 12)
    put('fixe', 'peignes', `Peigne ${i + 1}, ${k > 0 ? 'avant' : 'arrière'}`, m, x, 0, k > 0 ? SIDE.z - 20 - COMB.thick : 20 - SIDE.z)
  }
  {
    const [x, z] = [999, WALL.z - 1]
    const [a, b] = [959, 519]
    const s = new THREE.Shape(V2([[-a, -z], [a, -z], [a, -b], [x, -b], [x, b], [a, b], [a, z], [-a, z], [-a, b], [-x, b], [-x, -b], [-a, -b]]))
    round(s, DUCT.x, -DUCT.z, DUCT.radius)
    // passages des câbles, à garnir de mousse
    s.holes.push(new THREE.Path(V2([[868, 500], [954, 500], [954, 516], [868, 516]])))
    for (const [px, pz, r] of [[955, 300, 4], [955, 250, 4], [-955, 300, 4], [-952, 440, 4], [-952, -440, 4], [BUTTONS.stop, 540, 5], [BUTTONS.key, 540, 5]]) round(s, px, -pz, r)
    const m = slab(s, TRAY.thick, M.zinc, 40)
    m.geometry.rotateX(-Math.PI / 2)
    put('fixe', 'bac', 'Bac', m, 0, TRAY.top - TRAY.thick, 0)
    const lip = new THREE.Group()
    at(lip, box(100, 6, 3, M.foam), 911, 3, -500)
    at(lip, box(100, 6, 3, M.foam), 911, 3, -517.5)
    put('fixe', 'bac', 'Mousse des câbles', single(lip), 0, TRAY.top, 0)
  }

  // ---- rails ----
  const RAIL = { hgr: [[-7.5, 0], [7.5, 0], [7.5, 5], [5.6, 7.5], [5.6, 9.5], [7.5, 12], [7.5, 14.2], [6.7, 15], [-6.7, 15], [-7.5, 14.2], [-7.5, 12], [-5.6, 9.5], [-5.6, 7.5], [-7.5, 5]], mgn: [[-6, 0], [6, 0], [6, 2.6], [5, 3.6], [5, 5], [6, 6], [6, 7.6], [5.6, 8], [-5.6, 8], [-6, 7.6], [-6, 6], [-5, 5], [-5, 3.6], [-6, 2.6]] }
  /** Rail le long de z, posé en y = 0. */
  const rail = (kind: 'hgr' | 'mgn', length: number, holes: number[]) => {
    const g = new THREE.Group()
    const top = kind === 'hgr' ? HGR.height : MGN.height
    g.add(slab(new THREE.Shape(V2(RAIL[kind])), length, M.steel).translateZ(-length / 2))
    for (const h of holes) at(g, cyl(1, kind === 'hgr' ? 3.75 : 3, 0.3, M.mark, 24), 0, top, h)
    return single(g)
  }
  const carriage = (kind: 'hgr' | 'mgn') => {
    const g = new THREE.Group()
    const { width, length, top, gap } = kind === 'hgr' ? HGR.block : MGN.block
    const [w, slot, roof] = kind === 'hgr' ? [width / 2, 8.2, 15.8] : [width / 2, 6.6, 8.6]
    const shape = new THREE.Shape(V2([[-w, gap], [-slot, gap], [-slot, roof], [slot, roof], [slot, gap], [w, gap], [w, top - 1.5], [w - 1.5, top], [1.5 - w, top], [-w, top - 1.5]]))
    const cap = kind === 'hgr' ? 9 : 6
    g.add(slab(shape, length - 2 * cap, M.brushed).translateZ(cap - length / 2))
    // embouts noirs, joints rouges
    for (const k of [-1, 1]) {
      g.add(slab(shape, cap - 1.5, M.black).translateZ(k > 0 ? length / 2 - cap : 1.5 - length / 2))
      const seal = slab(shape, 1.5, M.red)
      seal.scale.set(0.96, 0.985, 1)
      g.add(seal.translateZ(k > 0 ? length / 2 - 1.5 : -length / 2))
    }
    return single(g)
  }
  const turned = (o: THREE.Group, x: Vec, y: Vec, z: Vec) => {
    o.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)))
    return o
  }
  for (const k of [1, -1]) {
    put('fixe', 'grands-rails', 'Rail HGR15 de 2 m', turned(rail('hgr', HGR.length, railHoles(HGR)), [0, 0, -1], [0, 1, 0], [1, 0, 0]), 0, SIDE.top, k * SIDE.z)
    for (const x of PLATE.blocks) put('poutre', 'grands-rails', 'Chariot HGH15CA', turned(carriage('hgr'), [0, 0, -1], [0, 1, 0], [1, 0, 0]), x, SIDE.top, k * SIDE.z)
  }
  for (const y of HEAD.rails) {
    put('poutre', 'petits-rails', 'Rail MGN12 de 1 m', turned(rail('mgn', MGN.length, railHoles(MGN)), [0, -1, 0], [1, 0, 0], [0, 0, 1]), BEAM.half, y, 0)
    for (const z of HEAD.blocks) put('tete', 'petits-rails', 'Chariot MGN12H', turned(carriage('mgn'), [0, -1, 0], [1, 0, 0], [0, 0, 1]), BEAM.half, y, z)
  }

  // ---- plaques des chariots, cornières ----
  for (const k of [1, -1]) {
    const [near, far] = PLATE.z
    const s = new THREE.Shape(V2([[-PLATE.half, near], [PLATE.half, near], [PLATE.half, far], [-PLATE.half, far]]))
    round(s, DRIVE.x, DRIVE.z, 12)
    const m = slab(s, PLATE.thick, M.alu, 32)
    m.geometry.rotateX(Math.PI / 2)
    m.geometry.translate(0, PLATE.thick, 0)
    if (k < 0) {
      // un miroir retourne les triangles : les remettre dans le bon sens
      m.geometry.scale(1, 1, -1)
      const p = m.geometry.attributes.position
      for (let i = 0; i < p.count; i += 3) for (const a of [m.geometry.attributes.position, m.geometry.attributes.normal, m.geometry.attributes.uv]) {
        const t = [...Array(a.itemSize)].map((_, c) => a.array[(i + 1) * a.itemSize + c])
        for (let c = 0; c < a.itemSize; c++) {
          a.array[(i + 1) * a.itemSize + c] = a.array[(i + 2) * a.itemSize + c]
          a.array[(i + 2) * a.itemSize + c] = t[c]
        }
      }
      m.geometry.computeVertexNormals()
    }
    put('poutre', 'plaques', `Plaque ${k > 0 ? 'avant' : 'arrière'}`, m, 0, PLATE_BOTTOM, 0)
    // cornière 60 × 60 × 6 au bout de la poutre
    const { wing, from, thick } = HEAD_DRIVE
    const c = new THREE.Group()
    const [a, b] = [k > 0 ? from : -from - 70, k > 0 ? from + 70 : -from]
    c.add(span([[-BEAM.half - thick, wing[1] - 60, a], [-BEAM.half, wing[1], b]], M.alu))
    const top = new THREE.Shape(V2([[-BEAM.half, -b], [34, -b], [34, -a], [-BEAM.half, -a]]))
    round(top, 0, -k * HEAD_DRIVE.z, k > 0 ? 2.6 : 11.2)
    const flat = slab(top, thick, M.alu, 32)
    flat.geometry.rotateX(-Math.PI / 2)
    c.add(flat.translateY(wing[0]))
    put('poutre', k > 0 ? 'courroie-tete' : 'moteur-tete', k > 0 ? 'Cornière du renvoi' : 'Cornière du moteur', single(c))
  }

  // ---- moteurs, poulies, renvois ----
  /** Moteur long, face en y = 0, axe vers le bas ; prise du côté `x` négatif. */
  const motor = () => {
    const g = new THREE.Group()
    const shape = new THREE.Shape(V2([[-1, -0.78], [-0.78, -1], [0.78, -1], [1, -0.78], [1, 0.78], [0.78, 1], [-0.78, 1], [-1, 0.78]].map(([x, y]) => [(x * MOTOR.size) / 2, (y * MOTOR.size) / 2])))
    const slice = (from: number, length: number, m: THREE.Material, k = 1) => {
      const o = slab(shape, length, m)
      o.geometry.rotateX(-Math.PI / 2)
      o.scale.set(k, 1, k)
      at(g, o, 0, from, 0)
    }
    slice(0, 9, M.brushed)
    slice(9, MOTOR.body - 19, M.motor, 0.985)
    slice(MOTOR.body - 10, 10, M.brushed)
    at(g, cyl(1, MOTOR.boss / 2, MOTOR.bossHeight, M.brushed, 40), 0, -MOTOR.bossHeight / 2, 0)
    at(g, cyl(1, 2.5, MOTOR.shaft, M.steel, 24), 0, -MOTOR.shaft / 2, 0)
    for (const x of [-15.5, 15.5]) for (const z of [-15.5, 15.5]) at(g, cyl(1, 2.6, 0.4, M.mark, 20), x, MOTOR.body, z)
    at(g, box(6, 6.4, 17, M.white), -MOTOR.size / 2 - 1.5, MOTOR_SOCKET.up, 0)
    return g
  }
  const label = () => {
    const d = decal(30, 16, (c) => {
      c.fillStyle = '#e9e9e4'
      c.fillRect(0, 0, 30, 16)
      c.fillStyle = '#1c1d1f'
      c.font = '700 4px system-ui, sans-serif'
      c.fillText('NEMA 17', 2, 6)
      c.font = '500 2.6px system-ui, sans-serif'
      c.fillText('17HS19-2004S1', 2, 10)
      c.fillText('2 A   59 Ncm', 2, 13.6)
    })
    d.rotation.y = Math.PI / 2
    d.position.set(MOTOR.size / 2 - 0.2, 24, 0)
    return d
  }
  /** Poulie de 20 dents pour courroie de 10 mm : milieu des dents en y = 0, moyeu vers le haut. */
  const pulley = () => {
    const g = new THREE.Group()
    const teeth = new THREE.Shape(V2(Array.from({ length: PULLEY.teeth }, (_, k) => [[-6, 6.1], [-5, 5.7], [-2.5, 5.45], [2.5, 5.45], [5, 5.7], [6, 6.1]].map(([a, r]) => {
      const t = ((a + (360 * k) / PULLEY.teeth) * Math.PI) / 180
      return [r * Math.cos(t), r * Math.sin(t)]
    })).flat()))
    const o = slab(teeth, 11, M.alu)
    o.geometry.rotateX(-Math.PI / 2)
    at(g, o, 0, -5.5, 0)
    at(g, cyl(1, PULLEY.flange, 1, M.alu, 40), 0, -6, 0)
    at(g, cyl(1, PULLEY.flange, 1, M.alu, 40), 0, 6, 0)
    at(g, cyl(1, PULLEY.flange, 7, M.alu, 40), 0, 10, 0)
    for (const a of [0, Math.PI / 2]) {
      const s = cyl(0, 1.9, 0.5, M.mark, 6)
      s.rotation.y = a
      at(g, s, (PULLEY.flange + 0.05) * Math.cos(a), 10, -(PULLEY.flange + 0.05) * Math.sin(a))
    }
    return g
  }
  const idler = () => {
    const g = new THREE.Group()
    at(g, cyl(1, IDLER.radius, 10, M.alu, 40), 0, 0, 0)
    for (const y of [-5.5, 5.5]) at(g, cyl(1, IDLER.flange, 1, M.alu, 40), 0, y, 0)
    at(g, cyl(1, 4.2, IDLER.high + 0.1, M.steel, 24), 0, 0, 0)
    return g
  }
  const spinning: { o: THREE.Object3D; axis: 'x' | 'z'; k: number; r: number }[] = []
  for (const k of [1, -1] as const) {
    const m = motor()
    m.rotation.y = k > 0 ? -Math.PI / 2 : Math.PI / 2
    single(m)
    m.add(label())
    put('poutre', 'moteurs-poutre', `Moteur ${k > 0 ? 'avant' : 'arrière'}`, m, DRIVE.x, PLATE_BOTTOM + PLATE.thick, k * DRIVE.z)
    spinning.push({ o: put('poutre', 'moteurs-poutre', 'Poulie de 20 dents', single(pulley()), DRIVE.x, DRIVE.belt, k * DRIVE.z), axis: 'x', k, r: PULLEY.radius })
    for (const x of [-DRIVE.spread, DRIVE.spread]) spinning.push({ o: put('poutre', 'courroies', 'Renvoi lisse', single(idler()), DRIVE.x + x, DRIVE.belt, k * (DRIVE.z + DRIVE.off)), axis: 'x', k: -k, r: IDLER.radius })
  }
  {
    const m = single(motor())
    m.add(label())
    put('poutre', 'moteur-tete', 'Moteur de la tête', m, 0, HEAD_DRIVE.wing[1], -HEAD_DRIVE.z)
    spinning.push({ o: put('poutre', 'moteur-tete', 'Poulie de 20 dents', single(pulley()), 0, HEAD_DRIVE.belt, -HEAD_DRIVE.z), axis: 'z', k: 1, r: PULLEY.radius })
    spinning.push({ o: put('poutre', 'courroie-tete', 'Renvoi lisse', single(idler()), 0, HEAD_DRIVE.belt, HEAD_DRIVE.z), axis: 'z', k: 1, r: PULLEY.radius })
  }

  // ---- courroies : la bibliothèque les fait de 6 mm de large, ici 10 ----
  const strip = (line: [number, number][], y: number) => {
    const g = beltStrip(line)
    g.scale(1, PULLEY.belt / 6, 1)
    return new THREE.Mesh(g.translate(0, y - PULLEY.belt / 2, 0), RUBBER)
  }
  const mirror = (line: [number, number][], k: number) => (k > 0 ? line : line.map(([x, z]): [number, number] => [x, -z]).reverse())
  /** Attache de courroie, au bout du longeron : [x bas, x haut]. */
  const CLAMP = 966
  const strands: { mesh: THREE.Mesh; from: 1 | -1 }[] = []
  for (const k of [1, -1]) {
    put('poutre', 'courroies', 'Courroie GT2 de 10 mm', strip(mirror(omega(), k), DRIVE.belt))
    // les brins droits sont entiers, montrés jusqu'à la poutre ; du bout fixe vers la poutre, dents vers le dehors
    for (const from of [-1, 1] as const) {
      const most = (from < 0 ? TRAVEL.x[1] + OMEGA_ENDS[0] : -TRAVEL.x[0] - OMEGA_ENDS[1]) + CLAMP
      const line: [number, number][] = [[from * CLAMP, k * BELT_Z], [from * (CLAMP - most), k * BELT_Z]]
      // dents à gauche du sens de la ligne : le brin qui part à l'envers se dessine retourné
      const m = strip(line, 0)
      if (from * k > 0) m.geometry.translate(0, 0, -k * BELT_Z).scale(1, 1, -1).translate(0, 0, k * BELT_Z)
      m.material = RUBBER
      strands.push({ mesh: put('fixe', 'courroies', 'Courroie GT2 de 10 mm', m, 0, DRIVE.belt, 0), from })
    }
    for (const x of [-1, 1]) {
      const c = new THREE.Group()
      const z = k * BELT_Z
      c.add(span([[x > 0 ? 964 : -996, SIDE.top, z - 12], [x > 0 ? 996 : -964, SIDE.top + 10, z + 4]], M.alu))
      c.add(span([[x > 0 ? 964 : -996, SIDE.top + 10, z - 12], [x > 0 ? 996 : -964, 38, z - 1.2]], M.alu))
      c.add(span([[x > 0 ? 966 : -994, 23, z + 0.9], [x > 0 ? 994 : -966, 37, z + 4]], M.brushed))
      for (const dx of [6, 24]) at(c, cyl(2, 2.75, 3, M.steel, 20), x * (964 + dx), 34.5 - (dx > 10 ? 9 : 0), z + 5.4)
      put('fixe', 'courroies', 'Attache de courroie', single(c))
    }
  }
  put('poutre', 'courroie-tete', 'Courroie GT2 de 10 mm, en boucle', strip(headLoop(), HEAD_DRIVE.belt))

  // ---- tête ----
  {
    const [x0, x1] = HEAD.x
    const s = new THREE.Shape(V2([[-HEAD.half, HEAD.y[0]], [HEAD.half, HEAD.y[0]], [HEAD.half, HEAD.y[1]], [-HEAD.half, HEAD.y[1]]]))
    const m = slab(s, x1 - x0, M.alu)
    m.geometry.rotateY(Math.PI / 2)
    put('tete', 'tete', 'Plaque de tête', m, x0, 0, 0)
    // pince : la courroie passe entre un bloc et une mâchoire
    const c = new THREE.Group()
    c.add(span([[PULLEY.radius + 1, 133, 6], [x0, 148, 44]], M.alu), span([[2, 134, 8], [PULLEY.radius - 1, 146, 42]], M.brushed))
    for (const z of [14, 36]) at(c, cyl(0, 1.5, 12, M.steel, 16), 9, 147.2, z)
    put('tete', 'courroie-tete', 'Pince de la courroie', single(c))
  }
  /** Plaque du module, module et ses prises : tout ce qui monte et descend. Hauteurs depuis le dessous du module. */
  {
    const s = new THREE.Shape(V2([[-MOUNT.half, MOUNT.below], [MOUNT.half, MOUNT.below], [MOUNT.half, MOUNT.below + MOUNT.height], [-MOUNT.half, MOUNT.below + MOUNT.height]]))
    for (const { z, y, length, width } of mountSlots()) {
      const [r, h] = [width / 2, (length - width) / 2]
      s.holes.push(new THREE.Path().absarc(-z, y + h, r, 0, Math.PI, false).absarc(-z, y - h, r, Math.PI, 2 * Math.PI, false) as THREE.Path)
    }
    const m = slab(s, MOUNT.thick, M.dark, 20)
    m.geometry.rotateY(Math.PI / 2)
    put('plaque', 'reglage', 'Plaque du module', m, HEAD.x[1], 0, 0)

    const k = new THREE.Group() // axe du laser en x = z = 0
    const { width, depth, height } = MODULE
    const lens = 36
    const body = slab(rounded(depth, width, 5), height - lens - 0.6, M.body, 12)
    body.geometry.rotateX(-Math.PI / 2)
    at(k, body, 0, lens + 0.6, 0)
    // carter de la lentille : quatre parois, fenêtre orange devant
    const skirt = rounded(depth, width, 5)
    skirt.holes.push(new THREE.Path(V2([[-depth / 2 + 4, -width / 2 + 4], [-depth / 2 + 4, width / 2 - 4], [depth / 2 - 4, width / 2 - 4], [depth / 2 - 4, -width / 2 + 4]])))
    const wall = (from: number, h: number) => {
      const o = slab(skirt, h, M.body, 12)
      o.geometry.rotateX(-Math.PI / 2)
      at(k, o, 0, from, 0)
    }
    wall(0, 5)
    wall(29, 7)
    for (const z of [-1, 1]) at(k, box(depth - 10, 24, 4, M.body), 0, 17, z * (width / 2 - 2))
    at(k, box(4, 24, width - 10, M.body), 2 - depth / 2, 17, 0)
    for (const z of [-1, 1]) at(k, box(4, 24, 9, M.body), depth / 2 - 2, 17, z * (width / 2 - 9.5))
    at(k, cyl(1, 9, 10, M.steel, 40), 0, 31, 0)
    at(k, cyl(1, 1.6, 13, M.steel, 40, 9), 0, 19.5, 0)
    // fentes d'air des deux côtés
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
      const h = 50 * Math.sqrt(Math.max(0.15, 1 - ((i - 4) / 4.6) ** 2)) * 0.36
      const o = box(3, h, 0.6, M.mark)
      o.rotation.z = -0.6
      at(k, o, -24 + i * 6, 92, side * (width / 2))
    }
    for (const [i, z] of [[0, -20], [1, -13], [2, 13], [3, 20]]) at(k, box(34, 0.5, 2, M.mark), i % 2 ? -6 : -2, height, z)
    for (const x of [-38, 38]) for (const z of [-31, 31]) at(k, cyl(1, 2.6, 1, M.black, 20), x, height, z)
    // levier de serrage, prises, embout d'air
    at(k, cyl(2, 7, 16, M.brushed, 32), 20, 27, width / 2 + 8)
    at(k, box(9, 22, 6, M.brushed), 20, 18, width / 2 + 13)
    single(k)
    const glass = at(k, box(1.2, 24, width - 28, M.orange), depth / 2 - 1.4, 17, 0)
    glass.renderOrder = 2
    const face = at(k, decal(width - 8, 116, (c) => {
      const W = width - 8
      c.textAlign = 'center'
      c.fillStyle = '#0a0b0e'
      c.fillRect(W / 2 - 12, 6, 24, 14)
      c.fillStyle = '#5b8dff'
      c.font = '700 11px monospace'
      c.fillText('23', W / 2, 17)
      c.fillStyle = '#d8332c'
      c.beginPath()
      c.arc(W / 2 - 20, 10, 1.6, 0, 7)
      c.fill()
      c.fillStyle = '#2fbf53'
      c.beginPath()
      c.arc(W / 2 + 20, 10, 1.6, 0, 7)
      c.fill()
      c.fillStyle = '#ededea'
      c.font = '500 3px system-ui, sans-serif'
      c.fillText('Power', W / 2 - 20, 15.4)
      c.fillText('Signal', W / 2 + 20, 15.4)
      c.font = '700 8px system-ui, sans-serif'
      c.fillText('LASER TREE', W / 2, 38)
      c.font = '700 10px system-ui, sans-serif'
      c.fillText('K60', W / 2, 51)
      c.strokeStyle = '#ededea'
      c.lineWidth = 1.2
      c.beginPath()
      c.moveTo(W / 2 - 13, 82)
      c.lineTo(W / 2 + 13, 82)
      c.lineTo(W / 2, 105)
      c.closePath()
      c.stroke()
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        c.beginPath()
        c.moveTo(W / 2, 89.5)
        c.lineTo(W / 2 + 5.4 * Math.cos(a), 89.5 + 5.4 * Math.sin(a))
        c.stroke()
      }
    }), depth / 2 + 0.1, 102, 0)
    face.rotation.y = Math.PI / 2
    put('plaque', 'laser', 'Laser Tree K60', k, LASER_X, 0, 0)
    const plugs = new THREE.Group()
    const top = height
    at(plugs, box(12, 9, 9, M.yellow), INLETS.power[0], top + 4.5, INLETS.power[1])
    at(plugs, box(8, 8, 8, M.white), INLETS.signal[0], top + 4, INLETS.signal[1])
    at(plugs, cyl(1, 5.4, 10, M.black, 24), INLETS.air[0], top + 5, INLETS.air[1])
    for (const [[x, z], r, m] of [[INLETS.power, 3.5, 'fil-rouge'], [INLETS.signal, 1.8, 'fil-jaune'], [INLETS.air, 4, 'plastique-blanc']] as const) at(plugs, cyl(1, r, 40, material(m), 16), x, top + 26, z)
    put('plaque', 'cables', 'Prises du module', single(plugs))
  }
  // rayon et point chaud, montrés seulement quand le laser tire
  const ray = put('tete', 'laser', 'Rayon laser', cyl(1, 0.7, 1, M.beam, 12))
  const spark = put('tete', 'laser', 'Point de coupe', new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 14), M.glow))
  ray.userData.light = spark.userData.light = true

  // ---- chaînes : des maillons, remis en place à chaque mouvement ----
  const link = () => {
    const g = new THREE.Group() // le long de x, un axe à chaque bout ; plats sur les côtés, barrettes dessus et dessous
    const [r, l] = [CHAIN.height / 2, CHAIN.pitch / 2]
    // chaque plat est dehors d'un côté, dedans de l'autre : il passe derrière celui du maillon suivant
    const [out, back] = [new THREE.Shape(), new THREE.Shape()]
    out.moveTo(-6, -r).lineTo(l, -r).absarc(l, 0, r, -Math.PI / 2, Math.PI / 2, false).lineTo(-6, r)
    back.moveTo(6, r).lineTo(-l, r).absarc(-l, 0, r, Math.PI / 2, 1.5 * Math.PI, false).lineTo(6, -r)
    for (const k of [-1, 1]) {
      const w = CHAIN.width / 2
      g.add(slab(out, 2.4, M.black, 10).translateZ(k > 0 ? w - 2.4 : -w), slab(back, 2.4, M.black, 10).translateZ(k > 0 ? w - 5 : 2.6 - w))
      at(g, cyl(2, 3, 5, M.dark, 16), l, 0, k * (w - 2.5))
    }
    for (const y of [-1, 1]) at(g, box(12, 2.5, CHAIN.width, M.black), 0, y * (r - 1.25), 0)
    return single(g)
  }
  type Loop = { shelf: number; fixed: number; run: number }
  /** Point de la chaîne à `d` mm du bout fixe ; bout mobile à `end`. La boucle est du côté positif. */
  const onChain = (c: Loop, end: number, d: number): [along: number, y: number] => {
    const [low, R] = [c.shelf + CHAIN.height / 2, CHAIN.radius]
    const apex = (c.fixed + end + c.run) / 2
    const first = apex - c.fixed
    if (d < first) return [c.fixed + d, low]
    const a = (d - first) / R
    if (a < Math.PI) return [apex + R * Math.sin(a), low + R - R * Math.cos(a)]
    return [apex - (d - first - Math.PI * R), low + 2 * R]
  }
  const chain = (c: Loop, where: Home, name: string) => {
    const n = Math.floor((c.run + Math.PI * CHAIN.radius) / CHAIN.pitch)
    return Array.from({ length: n }, () => {
      const g = new THREE.Group()
      g.add(link())
      return put(where, 'chaines', `Maillon, ${name}`, g)
    })
  }
  const chainX = chain(CHAIN_X, 'fixe', 'chaîne de la poutre')
  const chainZ = chain(CHAIN_Z, 'poutre', 'chaîne de la tête')
  {
    // tablettes et bras
    const s = CHAIN_X.shelf
    const g = new THREE.Group()
    g.add(span([[-130, s - 2, -560], [800, s, -496]], M.zinc), span([[-130, s, -560], [800, s + 24, -559]], M.zinc))
    put('fixe', 'chaines', 'Tablette de la grande chaîne', single(g))
    const top = s + CHAIN.height / 2 + 2 * CHAIN.radius
    const arm = new THREE.Group()
    arm.add(span([[-60, 102, -494], [-20, top + 14, -490]], M.alu), span([[-24, 102, -490], [-20, 118, -462]], M.alu), span([[-60, top + 12, -558], [-24, top + 15, -490]], M.alu))
    put('poutre', 'chaines', 'Bras de la grande chaîne', single(arm))
    const t = CHAIN_Z.shelf
    const h = new THREE.Group()
    h.add(span([[-84, t - 3, -30], [-20, t, 480]], M.alu), span([[-23, t - 34, -30], [-20, t - 3, 480]], M.alu))
    for (const z of [20, 160, 300, 440]) at(h, cyl(0, 5, 3.3, M.steel, 20), -24.6, 110, z)
    put('poutre', 'chaines', 'Tablette de la petite chaîne', single(h))
    const high = t + CHAIN.height + 2 * CHAIN.radius
    const b = new THREE.Group()
    b.add(span([[-82, high + 0.5, -20], [33, high + 3.5, 0]], M.alu), span([[30, 128, -20], [33, high + 0.5, 0]], M.alu))
    put('tete', 'chaines', 'Bras de la petite chaîne', single(b))
  }

  // ---- caisson ----
  const T = WALL.thick
  {
    const wall = (label: string, b: Box) => put('fixe', 'parois', label, span(b, M.sheet))
    wall('Paroi avant', [[-1000, -190, WALL.z], [1000, WALL.front, WALL.z + T]])
    wall('Paroi arrière', [[-1000, -190, -WALL.z - T], [1000, LID.top, -WALL.z]])
    wall('Paroi droite', [[1000, -190, -WALL.z - T], [1000 + T, LID.top, WALL.z + T]])
    const s = new THREE.Shape(V2([[-WALL.z - T, -190], [WALL.z + T, -190], [WALL.z + T, LID.top], [-WALL.z - T, LID.top]]))
    for (let i = 0; i < 6; i++) for (const y of [-140, -124, -108, -92]) s.holes.push(new THREE.Path(V2([[-440 + i * 150, y], [-440 + i * 150, y + 7], [-320 + i * 150, y + 7], [-320 + i * 150, y]])))
    const left = slab(s, T, M.sheet)
    left.geometry.rotateY(-Math.PI / 2)
    put('fixe', 'parois', 'Paroi gauche', left, -1000, 0, 0)
    const guard = new THREE.Group()
    guard.add(span([[-976, -148, -470], [-974.5, -76, 470]], M.sheet))
    put('fixe', 'parois', 'Déflecteur des fentes', guard)
    const seal = new THREE.Group()
    for (const x of [-990, 990]) seal.add(span([[x - 8, LID.top, -555], [x + 8, LID.top + 4, 555]], M.foam))
    seal.add(span([[-980, LID.top, -578], [980, LID.top + 4, -562]], M.foam))
    put('fixe', 'caisson', 'Joint du capot', single(seal))
  }
  {
    const [z0, z1] = [LID.hinge, WALL.z + 26]
    const top = new THREE.Shape(V2([[-1003, -z1], [1003, -z1], [1003, -z0], [-1003, -z0]]))
    const W = { x: 0, z: 150, w: 520, d: 260 }
    top.holes.push(new THREE.Path(V2([[-W.w / 2, -W.z - W.d / 2], [-W.w / 2, -W.z + W.d / 2], [W.w / 2, -W.z + W.d / 2], [W.w / 2, -W.z - W.d / 2]])))
    const sheet = slab(top, LID.sheet, M.sheet)
    sheet.geometry.rotateX(-Math.PI / 2)
    const y = LID.top + 24
    put('capot', 'capot', 'Dessus du capot', sheet, 0, y, 0)
    put('capot', 'capot', 'Retour du capot', box(2006, y - WALL.front - 6, LID.sheet, M.sheet), 0, (y + WALL.front + 6) / 2, z1 - 2 + LID.sheet / 2)
    for (const x of [-1, 1]) put('capot', 'capot', 'Joue du retour', box(T, y - WALL.front - 6, 24, M.sheet), x * 1002.8, (y + WALL.front + 6) / 2, z1 - 14)
    put('capot', 'fenetre', 'Fenêtre orange, 450 nm', box(W.w + 40, 4, W.d + 40, M.orange), 0, y + 3.6, W.z).renderOrder = 3
    const frame = new THREE.Group()
    for (const k of [-1, 1]) {
      at(frame, box(W.w + 44, 3, 18, M.black), 0, 0, k * (W.d / 2 + 14))
      at(frame, box(18, 3, W.d + 10, M.black), k * (W.w / 2 + 14), 0, 0)
      for (const x of [-250, -85, 85, 250]) at(frame, cyl(1, 4, 2, M.steel, 20), x, 2.4, k * (W.d / 2 + 14))
    }
    put('capot', 'fenetre', 'Cadre de la fenêtre', single(frame), 0, y + 7.1, W.z)
    const grip = new THREE.Group()
    at(grip, cyl(0, 9, 320, M.black, 24), 0, 0, 32)
    for (const x of [-140, 140]) at(grip, cyl(2, 7, 32, M.black, 20), x, 0, 16)
    put('capot', 'capot', 'Poignée', single(grip), 0, 110, z1)
    const sign = decal(90, 78, (c) => {
      c.fillStyle = '#f5c400'
      c.strokeStyle = '#141414'
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(45, 6)
      c.lineTo(85, 72)
      c.lineTo(5, 72)
      c.closePath()
      c.fill()
      c.stroke()
      c.lineWidth = 1.6
      c.beginPath()
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8
        c.moveTo(45 + 4 * Math.cos(a), 50 + 4 * Math.sin(a))
        c.lineTo(45 + (i % 2 ? 9 : 14) * Math.cos(a), 50 + (i % 2 ? 9 : 14) * Math.sin(a))
      }
      c.moveTo(45, 50)
      c.lineTo(74, 50)
      c.stroke()
      c.fillStyle = '#141414'
      c.beginPath()
      c.arc(45, 50, 3.4, 0, 7)
      c.fill()
    })
    put('capot', 'capot', 'Panneau laser', sign, 420, 210, z1 - 0.3)
    const words = decal(230, 78, (c) => {
      c.fillStyle = '#f3f1ea'
      c.font = '700 17px system-ui, sans-serif'
      c.fillText('LASER CLASSE 4', 0, 30)
      c.font = '500 11px system-ui, sans-serif'
      c.fillText('450 nm, 60 W. Capot toujours fermé.', 0, 48)
      c.fillText('Ne jamais laisser couper seul.', 0, 63)
    })
    put('capot', 'capot', 'Panneau laser', words, 590, 210, z1 - 0.3)
    // doigts qui appuient sur les contacts
    for (const [x, z] of [[1, SWITCH_LID.relay], [1, SWITCH_LID.pause], [-1, SWITCH_LID.relay]]) put('capot', 'capot', 'Doigt du contact', box(28, 5, 16, M.alu), x * 968, 344.5, z)
    for (const x of [-700, 0, 700]) {
      const h = new THREE.Group()
      at(h, cyl(0, 5, 70, M.steel, 20), 0, 0, 0)
      h.add(span([[-35, -44, 0.6], [35, 0, 3]], M.steel))
      put('fixe', 'capot', 'Charnière', single(h), x, PIVOT[0], PIVOT[1] - 5)
    }
  }
  // vérins : le corps en bas, la tige en haut
  const struts = [-1, 1].map((k) => {
    const x = k * STRUT.x
    const g = new THREE.Group()
    const body = at(g, cyl(1, STRUT.radius, 300, M.black, 28), 0, 0, 0)
    const rod = at(g, cyl(1, STRUT.rod, 300, M.steel, 20), 0, 0, 0)
    put('fixe', 'verins', `Vérin ${k > 0 ? 'droit' : 'gauche'}`, g, x, 0, 0)
    const foot = at(new THREE.Group(), cyl(0, 5, 14, M.steel, 20), k * 6, 0, 0).parent as THREE.Group
    put('fixe', 'verins', 'Rotule', foot, x, STRUT.foot[0], STRUT.foot[1])
    const tip = at(new THREE.Group(), cyl(0, 5, 16, M.steel, 20), k * 6, 0, 0).parent as THREE.Group
    put('capot', 'verins', 'Rotule', tip, x, PIVOT[0] + 10, PIVOT[1] + STRUT.along)
    return { body, rod }
  })

  // ---- étagère, extraction ----
  {
    const [[x0, x1], [z0, z1]] = [SHELF.x, SHELF.z]
    const s = new THREE.Shape(V2([[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]]))
    const m = slab(s, SHELF.thick, [wood.face, wood.edge])
    m.geometry.rotateX(-Math.PI / 2)
    inkEdges(m, s, SHELF.thick, 4, new THREE.Matrix4().makeRotationX(-Math.PI / 2))
    put('fixe', 'etagere', 'Étagère', m, 0, SHELF.top - SHELF.thick, 0)

    const { x, z, radius } = DUCT
    const mesh = new THREE.Group()
    for (let i = -7; i <= 7; i++) {
      const l = 2 * Math.sqrt(Math.max(0, (radius - 3) ** 2 - (i * 10) ** 2))
      if (l < 20) continue
      at(mesh, cyl(2, 0.7, l, M.steel, 6), i * 10, 0, 0)
      at(mesh, cyl(0, 0.7, l, M.steel, 6), 0, 1.2, i * 10)
    }
    put('fixe', 'fumee', 'Grillage contre les braises', single(mesh), x, TRAY.top - 3, z)
    const fan = new THREE.Group()
    const lathe = (pts: number[][], mat: THREE.Material) => fan.add(new THREE.Mesh(new THREE.LatheGeometry(V2(pts), quality.small ? 32 : 64), mat))
    lathe([[radius + 14, 0], [radius + 14, -3], [radius, -3], [radius, -45], [96, -62], [96, -170], [radius, -188], [radius, -225], [radius - 2, -225], [radius - 2, 0], [radius + 14, 0]].reverse(), M.black)
    for (const y of [-64, -168]) at(fan, cyl(1, 98, 5, M.dark, 64), 0, y, 0)
    at(fan, box(70, 60, 26, M.black), 0, -116, 104)
    single(fan)
    put('fixe', 'fumee', 'Ventilateur de 150 mm', fan, x, TRAY.top - TRAY.thick, z)
    const y = TRAY.top - 215
    const way: Vec[] = [[x, y, z], [x, y - 190, z], [x, y - 190, -820]]
    const pipe = tube(way, radius + 2, 130)
    const out = new THREE.Group()
    out.add(new THREE.Mesh(pipe, M.foil))
    // plis du tuyau
    const line = pipe.parameters.path as THREE.Curve<THREE.Vector3>
    const pts = (line as unknown as { pts: THREE.Vector3[] }).pts
    const Z = new THREE.Vector3(0, 0, 1)
    pts.forEach((p, i) => {
      if (!i) return
      const q = pts[i - 1]
      const dir = p.clone().sub(q)
      const n = Math.max(1, Math.round(dir.length() / 11))
      for (let j = 0; j < n; j++) {
        const o = at(out, new THREE.Mesh(new THREE.TorusGeometry(radius + 2, 2.2, 6, quality.small ? 24 : 40), M.foil), ...q.clone().addScaledVector(dir, (j + 0.5) / n).toArray())
        o.quaternion.setFromUnitVectors(Z, dir.clone().normalize())
      }
    })
    put('fixe', 'fumee', 'Tuyau en alu, vers dehors', single(out))
  }

  // ---- boîte de l'électronique ----
  {
    const { x: [x0, x1], y: [y0, y1], z: [z0, z1], wall: w } = CASE
    const panel = (label: string, b: Box) => {
      put('fixe', 'boite', label, span(b, wood.face))
    }
    panel('Dos de la boîte', [[x0, y0, z0], [x1, y1, z0 + w]])
    panel('Fond de la boîte', [[x0 + w, y0, z0 + w], [x1 - w, y0 + w, z1]])
    panel('Côté de la boîte, gauche', [[x0, y0 + 30, z0 + w], [x0 + w, y1, z1]])
    panel('Côté de la boîte, droite', [[x1 - w, y0, z0 + w], [x1, y1, z1]])
    put('fixe', 'boite', 'Vitre', span([[x0, y0, z1], [x1, y1, z1 + 3]], M.glass)).renderOrder = 3
    const circuit = new THREE.Group()
    const onBoard = (o: THREE.Object3D) => {
      o.position.sub(new THREE.Vector3(0, 6, 30.8))
      return outward(new THREE.Group().add(o))
    }
    circuit.add(outward(take('carte', [0, 6, 30.8])), onBoard(boardPrint()), ...[-36.2, -19.9, -3.6].map((x) => onBoard(driver(x))))
    put('fixe', 'carte', 'Carte et ses trois pilotes', circuit, ...BOARD_AT)
    for (const x of [-41, 41]) for (const y of [-31, 31]) {
      const back = z0 + w
      put('fixe', 'carte', 'Entretoise', cyl(2, 3, BOARD_AT[2] - back - 0.4, M.white, 16), BOARD_AT[0] + x, BOARD_AT[1] + y, (BOARD_AT[2] + back) / 2)
    }
    put('fixe', 'cables', 'Fiche de l’alimentation des moteurs', cyl(1, JACK.radius, JACK.length, M.black, 20), JACK.x, JACK.top - JACK.length / 2, JACK.z)
    for (const x of RELAYS.x) {
      const r = new THREE.Group()
      at(r, box(28, 26, 26, M.black), 0, 0, 19)
      at(r, box(30, 30, 6, M.dark), 0, 0, 3)
      for (const [dx, dy] of [[-8, 11], [8, 11], [0, -11]]) at(r, box(6, 1, 8, M.brass), dx, dy + (dy > 0 ? 3 : -3), 5)
      single(r)
      at(r, decal(24, 22, (c) => {
        c.fillStyle = '#f1efe8'
        c.textAlign = 'center'
        c.font = '700 5px system-ui, sans-serif'
        c.fillText('24 V', 12, 9)
        c.font = '500 4px system-ui, sans-serif'
        c.fillText('40 A', 12, 15)
      }), 0, 0, 32.1)
      put('fixe', 'relais', 'Relais de 24 V, 40 A', r, x, RELAYS.y, RELAYS.z)
    }
    const t = new THREE.Group()
    at(t, box(56, 20, 16, M.white), 0, 0, 8)
    for (let i = 0; i < 6; i++) {
      at(t, box(7, 5, 3, M.yellow), -22.5 + i * 9, 5, 17)
      at(t, box(5, 5, 0.6, M.mark), -22.5 + i * 9, -5, 16)
    }
    put('fixe', 'relais', 'Bornes à levier', single(t), TERMINALS.x, TERMINALS.y, TERMINALS.z)
  }
  // blocs d'alimentation et pompe, sur l'étagère
  for (const [key, volts] of [['laser', '24 V   15 A'], ['motors', '24 V   5 A']] as const) {
    const { x, z, size: [w, h, d] } = BLOCKS[key]
    const g = new THREE.Group()
    const o = slab(rounded(w, d, 7), h, M.black)
    o.geometry.rotateX(-Math.PI / 2)
    g.add(o)
    const sticker = at(g, decal(90, 34, (c) => {
      c.fillStyle = '#e8e6df'
      c.fillRect(0, 0, 90, 34)
      c.fillStyle = '#17181a'
      c.font = '700 11px system-ui, sans-serif'
      c.fillText(volts, 6, 15)
      c.font = '500 7px system-ui, sans-serif'
      c.fillText(key === 'laser' ? 'Laser seulement' : 'Moteurs et carte', 6, 27)
    }), 0, h + 0.2, 0)
    sticker.rotation.x = -Math.PI / 2
    put('fixe', 'blocs', key === 'laser' ? 'Bloc 24 V 15 A, laser' : 'Bloc 24 V 5 A, moteurs', g, x, SHELF.top, z)
  }
  {
    const [w, h, d] = PUMP.size
    const g = new THREE.Group()
    const s = new THREE.Shape(V2([[-w / 2, 8], [w / 2, 8], [w / 2, h - 18], [w / 2 - 18, h], [18 - w / 2, h], [-w / 2, h - 18]]))
    g.add(slab(s, d - 34, M.brushed).translateZ(-d / 2 + 4))
    at(g, box(w + 6, 44, 24, M.black), 0, 30, d / 2 - 18)
    at(g, box(56, 1.5, 44, M.black), 0, h, -14)
    for (const k of [-1, 1]) at(g, cyl(0, 19, 14, M.black, 32), k * (w / 2 + 6), 34, -14)
    at(g, cyl(1, 5.5, 22, M.black, 20), 0, 63, d / 2 - 20)
    for (const x of [-44, 44]) for (const z of [-40, 40]) at(g, cyl(1, 8, 8, M.black, 20), x, 4, z)
    put('fixe', 'pompe', 'Pompe à air', single(g), PUMP.x, SHELF.top, PUMP.z)
  }

  // ---- boutons ----
  {
    const e = new THREE.Group() // axe vers soi
    at(e, box(66, 66, 1.6, M.yellow), 0, 0, 0.8)
    at(e, cyl(2, 15, 14, M.black, 40), 0, 0, 8)
    at(e, cyl(2, 20, 9, M.fire, 48, 18), 0, 0, 19)
    at(e, cyl(2, 11, 26, M.black, 24), 0, 0, -14)
    put('fixe', 'boutons', 'Arrêt d’urgence', single(e), BUTTONS.stop, BUTTONS.y, BUTTONS.z)
    const k = new THREE.Group()
    at(k, cyl(2, 14, 5, M.brushed, 40), 0, 0, 2.5)
    at(k, cyl(2, 9, 3, M.steel, 32), 0, 0, 6)
    at(k, box(2.4, 20, 26, M.brass), 0, 0, 20)
    at(k, cyl(0, 11, 2.4, M.brass, 32), 0, 0, 36)
    at(k, cyl(2, 11, 26, M.black, 24), 0, 0, -14)
    put('fixe', 'boutons', 'Clé', single(k), BUTTONS.key, BUTTONS.y, BUTTONS.z)
  }

  // ---- contacts ----
  /** Contact, prise vers `plug`, lame vers `blade`. */
  const contact = (where: Home, label: string, blade: Vec, plug: Vec, p: Vec) => {
    const [z, y] = [new THREE.Vector3(...blade), new THREE.Vector3(...plug).negate()]
    const g = single(limitSwitch())
    g.setRotationFromMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z))
    put(where, 'contacts', label, g, ...p)
  }
  for (const k of [1, -1]) {
    const { x, y, z } = SWITCH_X
    contact('fixe', `Contact de la poutre, ${k > 0 ? 'avant' : 'arrière'}`, [1, 0, 0], [0, 0, -k], [x, y, k * z])
    const g = new THREE.Group()
    g.add(span([[x - 5, SIDE.top, k * z - 14], [x, y + 15, k * z + 6]], M.alu), span([[x - 25, SIDE.top, k * z - 14], [x - 5, SIDE.top + 5, k * z + 6]], M.alu))
    put('fixe', 'contacts', 'Support du contact', single(g))
  }
  {
    const { x, y, z } = SWITCH_Z
    contact('poutre', 'Contact de la tête', [0, 0, -1], [0, -1, 0], [x, y, z])
    const g = new THREE.Group()
    g.add(span([[22, y - 5, z], [51, HEAD_DRIVE.wing[0], z + 5]], M.alu), span([[22, HEAD_DRIVE.wing[0] - 5, z + 5], [34, HEAD_DRIVE.wing[0], z + 32]], M.alu))
    put('poutre', 'contacts', 'Support du contact', single(g))
  }
  for (const [k, z, name] of [[1, SWITCH_LID.relay, 'Contact du capot, droite'], [1, SWITCH_LID.pause, 'Contact de pause du capot'], [-1, SWITCH_LID.relay, 'Contact du capot, gauche']] as const) {
    contact('fixe', name, [0, 1, 0], [-k, 0, 0], [k * SWITCH_LID.x, SWITCH_LID.y, z])
    const g = new THREE.Group()
    const [a, b] = [k * 960, k * 980]
    g.add(span([[Math.min(a, b), SWITCH_LID.y - 4, z - 14], [Math.max(a, b), SWITCH_LID.y, z + 14]], M.alu))
    put('fixe', 'contacts', 'Support du contact', g)
  }

  // ---- câbles ----
  for (const c of CABLES) {
    for (const g of ['fixe', 'poutre', 'tete', 'plaque'] as const) {
      const o = new THREE.Group()
      for (const r of c.runs.filter((e) => e.group === g)) o.add(new THREE.Mesh(tube(r.way, c.r, 3 * c.r + 4), material(c.matter)))
      for (const e of c.ends) if (e.group === g) o.add(wireEnd(e.end))
      if (!o.children.length) continue
      put(g, 'cables', `${c.from} → ${c.to}`, single(o)).userData.cable = c
    }
  }

  // ---- extincteur, posé devant à droite ----
  {
    const g = new THREE.Group()
    g.add(new THREE.Mesh(new THREE.LatheGeometry(V2([[0, 0], [52, 0], [55, 4], [55, 330], [50, 362], [34, 384], [17, 394], [17, 412], [0, 412]]), 48), M.fire))
    at(g, cyl(1, 14, 26, M.brass, 24), 0, 424, 0)
    at(g, box(100, 9, 18, M.black), 26, 452, 0)
    at(g, box(92, 7, 16, M.black), 30, 434, 0)
    at(g, new THREE.Mesh(tube([[0, 424, 0], [-60, 424, 0], [-78, 380, 0], [-78, 250, 0]], 8, 24), M.black), 0, 0, 0)
    at(g, cyl(1, 30, 130, M.black, 32, 13), -78, 185, 0)
    single(g)
    const paper = at(g, decal(70, 90, (c) => {
      c.fillStyle = '#f4f2ec'
      c.fillRect(0, 0, 70, 90)
      c.fillStyle = '#b3121a'
      c.textAlign = 'center'
      c.font = '800 22px system-ui, sans-serif'
      c.fillText('CO₂', 35, 34)
      c.font = '700 13px system-ui, sans-serif'
      c.fillText('2 kg', 35, 56)
    }), 0, 200, 55.4)
    paper.userData.print = true
    put('fixe', 'extincteur', 'Extincteur CO₂', g, 1130, FLOOR, 430)
  }

  // ---- vis : un objet par usage ----
  const Zdir = new THREE.Vector3(0, 0, 1)
  const radius = { M3: 1.5, M4: 2, M5: 2.5, M6: 3 } as const
  const bolt = (v: Bolt) => {
    const o = new THREE.Group() // pointe vers z, sous la tête en z = 0
    const r = radius[v.size]
    const sunk = v.head === 'fraisée'
    at(o, cyl(2, r, v.length, M.steel, 14), 0, 0, v.length / 2)
    if (sunk) at(o, cyl(2, r * 1.95, r, M.steel, 20, r), 0, 0, r / 2)
    else if (v.head === 'cylindrique') at(o, cyl(2, r * 1.83, 2 * r, M.steel, 20), 0, 0, -r)
    else at(o, new THREE.Mesh(new THREE.SphereGeometry(r * 1.85, 18, 8, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.62, 1).rotateX(-Math.PI / 2), M.steel), 0, 0, 0)
    at(o, cyl(2, r * 0.9, 0.3, M.mark, 6), 0, 0, sunk ? -0.1 : v.head === 'cylindrique' ? -2 * r : -r * 1.12)
    if (v.into === 'écrou en T') at(o, box(v.size === 'M6' ? 12 : 9, v.size === 'M6' ? 12 : 9, 4, M.steel), 0, 0, v.grip + 6.8)
    if (v.into === 'écrou freiné') at(o, cyl(2, 4.6, 5, M.steel, 6), 0, 0, v.grip + 2.5)
    if (v.into === 'molette') {
      const lobes = new THREE.Shape(V2(Array.from({ length: 60 }, (_, i) => {
        const a = (i / 30) * Math.PI
        const k = 7 + 1 * Math.cos(6 * a)
        return [k * Math.cos(a), k * Math.sin(a)]
      })))
      at(o, slab(lobes, 11, M.black), 0, 0, v.grip + 1.2)
      at(o, cyl(2, 6.4, 1.2, M.steel, 24), 0, 0, v.grip + 0.6)
    }
    o.quaternion.setFromUnitVectors(Zdir, new THREE.Vector3(...v.dir))
    o.position.set(...v.at)
    return o
  }
  const uses = new Map<string, Bolt[]>()
  for (const b of BOLTS) uses.set(`${b.group}|${b.use}`, [...(uses.get(`${b.group}|${b.use}`) ?? []), b])
  for (const list of uses.values()) {
    const g = new THREE.Group()
    for (const b of list) g.add(bolt(b))
    put(list[0].group, 'fixations', `${list[0].use} : ${list.length} vis ${list[0].size} × ${list[0].length}`, single(g)).userData.bolts = list
  }

  // ---- plaque à couper ----
  const sheet = put('fixe', 'bois', 'Contreplaqué', box(1, 1, 1, wood.face))

  // ---- mouvements ----
  let off = { parts: new Set<string>(), units: new Set<string>() }
  let firing = false
  const refresh = () => {
    for (const { mesh, part, unit } of meshes) mesh.visible = !off.parts.has(part) && !off.units.has(unit) && (!mesh.userData.light || firing)
  }
  const now = { beam: 0, head: 0, thick: 15, lid: 0 }
  const set = (list: THREE.Group[], c: Loop, end: number, place: (g: THREE.Group, a: number, y: number, turn: number) => void) => {
    let d = 0
    for (const g of list) {
      // ses deux axes sont sur la boucle, à un pas l'un de l'autre en ligne droite
    const [a, y] = onChain(c, end, d)
    let [b, v] = [a, y]
    for (let i = 0; i < 4; i++) {
      d += CHAIN.pitch - Math.hypot(b - a, v - y)
      ;[b, v] = onChain(c, end, d)
    }
    place(g, (a + b) / 2, (y + v) / 2, Math.atan2(v - y, b - a))
    }
  }
  /** `x`, `z` : milieu de la poutre et de la tête ; `thick` : épaisseur du bois ; `fire` : laser allumé. */
  const move = (x: number, z: number, thick: number = now.thick, fire = false) => {
    Object.assign(now, { beam: x, head: z, thick })
    beam.position.x = x
    head.position.z = z
    const low = moduleBottom(thick)
    mount.position.y = low
    set(chainX, CHAIN_X, x + CHAIN_X.end, (g, a, y, turn) => {
      g.position.set(a, y, -527.5)
      g.rotation.z = turn
    })
    set(chainZ, CHAIN_Z, z + CHAIN_Z.end, (g, a, y, turn) => {
      g.position.set(CHAIN_Z.x, y, a)
      g.rotation.set(0, -Math.PI / 2, 0)
      g.children[0].rotation.z = turn
    })
    for (const { mesh, from } of strands) {
      const end = x + (from < 0 ? OMEGA_ENDS[0] : OMEGA_ENDS[1])
      mesh.geometry.setDrawRange(0, beltVertices(Math.max(2, CLAMP + (from < 0 ? end : -end))))
    }
    for (const s of spinning) s.o.rotation.y = (s.k * (s.axis === 'x' ? x : z)) / s.r
    ray.scale.y = low + 14 - thick
    ray.position.set(LASER_X, thick + ray.scale.y / 2, 0)
    spark.position.set(LASER_X, thick, 0)
    if (fire !== firing) {
      firing = fire
      refresh()
    }
  }
  /** Capot ouvert de `angle` degrés. */
  const openLid = (angle: number) => {
    now.lid = angle
    lid.rotation.x = -(angle * Math.PI) / 180
    const [hy, hz] = strutHead(angle)
    const [fy, fz] = STRUT.foot
    const dir = new THREE.Vector3(0, hy - fy, hz - fz)
    const length = dir.length()
    dir.normalize()
    const body = STRUT.open - STRUT.stroke - 20
    for (const { body: b, rod } of struts) {
      for (const [o, from, size] of [[b, 0, body], [rod, body, length - body]] as const) {
        o.scale.y = size / 300
        o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
        o.position.set(0, fy, fz).addScaledVector(dir, from + size / 2)
      }
    }
  }
  /** Plaque posée sur les lames : coin arrière gauche, taille. */
  const setWood = (x: number, z: number, w: number, d: number, thick: number) => {
    sheet.scale.set(w, thick, d)
    sheet.position.set(x + w / 2, thick / 2 + 0.05, z + d / 2)
  }
  const meshesOf = (id: string): THREE.Mesh[] => meshes.filter((m) => m.part === id && !m.mesh.userData.light).map((m) => m.mesh)
  /** Une boîte par endroit où se trouve la pièce. */
  const locate = (id: string): THREE.Box3[] => {
    group.updateMatrixWorld(true)
    const spots: THREE.Box3[] = []
    for (const mesh of meshesOf(id)) {
      const b = new THREE.Box3().setFromObject(mesh)
      for (let i = spots.length - 1; i >= 0; i--) if (spots[i].clone().expandByScalar(60).intersectsBox(b)) b.union(spots.splice(i, 1)[0])
      spots.push(b)
    }
    return spots.sort((a, b) => b.min.x - a.min.x)
  }
  const hide = (parts: Set<string>, units: Set<string>) => {
    off = { parts, units }
    refresh()
  }
  move(0, 0, 15)
  openLid(0)
  setWood(-743, -400, 1600, 800, 15)
  refresh()
  return { group, homes: [beam, head, mount, lid], move, openLid, setWood, locate, meshesOf, hide, now }
}
export type Machine = ReturnType<typeof createMachine>
