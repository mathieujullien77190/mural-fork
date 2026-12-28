import * as THREE from 'three'
import type { TakeModule } from '#lib/cad'
import { PULLEY } from '#lib/hardware'
import { nb } from '#lib/ui'
import { beltStrip, boardPrint, canvasTexture, driver, fuse, inkEdges, limitSwitch, material, outward, pulley, pulleyTurn, quality, RUBBER, tube, underInk, wireEnd, woodMaterials } from '#lib/three'
import { PANEL_SCREW, panelScrews, WELL_DEPTH } from './calc/panels.ts'
import { BAR_ROD, FOOT, LOCKNUT, NUT, PANEL, POCKET, RAIL, SAW, SAW_BOXES, SAW_ROD, TALL, THIN, WASHER, type Layout, type P3, type Piece } from './calc/layout.ts'
import { cables, jackAt } from './calc/cables.ts'
import { BELT, fenceParts, IDLER_X, MOTOR_Y, motorX, outOf, railOf, SIDES, START_CUT, type FenceMaterial, type FencePart, type Side } from './calc/fence.ts'
import { HOLES, SECTION } from './calc/rail.ts'
import { PRESS, SLED, sledParts } from './calc/sled.ts'
import type { Heights } from './calc/levels.ts'
import { PITCH } from './calc/summary.ts'
import { EASE, JIGS, lettersOf, partsOf, PLY, TAIL, TEXT, textOf, traits, type Point, type Shape } from './calc/templates.ts'

export interface Part {
  id: string
  label: string
  group: 'Rallonges' | 'Châssis' | 'Guide' | 'Traîneau' | 'Kit moteur, plus tard' | 'Scie' | 'Gabarits'
  info: string
}
export const PARTS: Part[] = [
  { id: 'panneau-sortie', label: 'Table de sortie', group: 'Rallonges', info: `Contreplaqué de ${PANEL} mm, une plaque de 1600 × 800 entière, derrière la lame. Pile au niveau de la scie, jamais plus haut : la planche buterait dessus. Elle vient contre la scie. Le guide d’angle de la scie ne peut pas dépasser dessus : elle n’a pas de rainures. Posée sur ses traverses : elle sera vissée, les vis ne sont pas encore dessinées.` },
  { id: 'panneau-droite', label: 'Rallonge de droite', group: 'Rallonges', info: `Contreplaqué de ${PANEL} mm, pile au ras de la scie. Posé sur ses traverses, et vissé par-dessous.` },
  { id: 'vis-plateaux', label: 'Vis des plateaux', group: 'Rallonges', info: `Vis à bois de ${PANEL_SCREW.size} × ${PANEL_SCREW.length}, par-dessous, à travers les traverses : rien ne se voit dessus. La tête est au fond d’un trou de ${2 * PANEL_SCREW.well} mm, et la vis entre de ${PANEL_SCREW.bite} mm dans le contreplaqué de ${PANEL}. Jamais plus longue : elle sortirait dessus.` },
  { id: 'traverses', label: 'Traverses', group: 'Rallonges', info: 'Chevrons sur chant, sous les panneaux. Elles les gardent plats, et reposent sur les points de niveau. Celle de devant à droite et la « barre du rail », derrière, portent chacune un rail du guide : quand tu règles un panneau, son rail suit.' },
  { id: 'niveau', label: 'Réglages des rallonges', group: 'Rallonges', info: 'Une tige filetée M8 qui se tourne par-dessous, à la visseuse avec une douille de 13, ou à la clé. Deux écrous bloqués l’un contre l’autre font la tête ; un écrou frein, au-dessus de la poutre, l’empêche de redescendre. Elle se visse dans un insert de la traverse : elle pousse et retient, 1,25 mm par tour. Le contre-écrou bloque.' },
  { id: 'poteaux', label: 'Poteaux', group: 'Châssis', info: `Chevrons de pin de 63 × 70, dégauchis à ${THIN} × ${TALL} mm. Celui de devant à gauche s’arrête sous la scie, pour laisser libre l’accès à l’interrupteur.` },
  { id: 'poutres', label: 'Poutres', group: 'Châssis', info: `Les mêmes chevrons, sur chant (${TALL} mm de haut) : c’est dans ce sens qu’ils plient le moins. Elles arrivent à fleur des poteaux, sauf H3 et H4, qui s’arrêtent 3 mm avant H1.` },
  { id: 'boulons', label: 'Tiges du châssis', group: 'Châssis', info: 'Tige filetée M8 coupée à 115 mm, avec une rondelle et un écrou à chaque bout, noyés dans un trou de 20 mm, profond de 13 : rien ne dépasse. Deux par croisement ; une seule pour H1 sur V5. H1 se fixe sur H7 et pas sur V6 : jamais quatre trous au même endroit. Aucune vis à bois : tout se démonte et se resserre.' },
  { id: 'pieds', label: 'Pieds réglables', group: 'Châssis', info: 'Un par poteau : le châssis pose partout, même si le sol n’est pas plat.' },
  { id: 'guide', label: 'Guide parallèle', group: 'Guide', info: `Un chevron de ${THIN} × ${TALL}, le plus droit, à 1 mm au-dessus de la table. Il traverse toute la table, et glisse sur deux rails fixés sous les panneaux. Il s’enlève : desserre les deux molettes et lève-le tout droit. Le curseur « Largeur de coupe » le déplace. Lame arrêtée avant d’y toucher.` },
  { id: 'molettes', label: 'Molettes de blocage', group: 'Guide', info: 'Une à chaque bout du guide, sur le dessus. Pour celle du fond, fais le tour de la table. La tige M5 traverse le guide et se visse dans un écrou marteau, dans la fente du rail : serrer plaque le guide sur le rail. À desserrer avant de lancer les moteurs.' },
  { id: 'chariots', label: 'Chariots', group: 'Guide', info: 'Contreplaqué de 5 mm, au laser : semelle en deux couches collées, joues à tenons. Celui de devant serre le rail entre sa joue et une languette, sur 15 cm : il garde le guide d’équerre. Celui de derrière suit, avec du jeu. Les trous de la pince de courroie y sont déjà.' },
  { id: 'rails-guide', label: 'Rails du guide', group: 'Guide', info: 'Profilé VEVOR 2040 en T, dessiné à la coupe du vendeur, debout : un devant la scie, un au bout de la table de sortie. Chacun prend la ligne du bord du plateau, à travers des cales de 3 mm, et se visse au chevron qui le porte, pas aux poteaux : il suit le plateau quand tu règles son inclinaison. Ils remplacent les rails d’origine. Ils s’arrêtent juste à gauche de la lame : l’interrupteur reste libre.' },
  { id: 'traineau', label: 'Traîneau', group: 'Traîneau', info: `Pour couper en travers, d’équerre. Tout en contreplaqué de 10 mm. Derrière la butée, une boîte cache la lame quand elle ressort. Contre la butée, deux petites cales descendent sur la pièce et se bloquent à la molette ; elles sortent par le haut. Il pose sur le plateau et ne suit qu’un rail, à gauche : sa languette de 60 cm l’empêche de pivoter. Pièces jusqu’à ${SLED.deep} mm de large. Il s’enlève en le levant. Enlève le guide avant : il ne se montre pas quand le guide est trop près de la lame.` },
  { id: 'rail-traineau', label: 'Rail du traîneau', group: 'Traîneau', info: 'Le même profilé que le guide, à gauche du plateau, 12 mm plus bas. Il se visse à la table de sortie, et tient au rail de devant par une équerre au coin : son bout avant ne bouge plus de côté. **À vérifier sur ta scie :** le bout de devant passe au-dessus de l’interrupteur, à une place estimée.'.replaceAll('**', '') },
  { id: 'moteurs-guide', label: 'Moteurs du guide', group: 'Kit moteur, plus tard', info: 'Deux NEMA 17, un par rail, au bout droit. Le support se visse dans la fente du dessous : rien à percer. Ils avancent ensemble, et chacun s’arrête sur son contact à la prise d’origine : le guide se remet parallèle. Ils placent ; ce sont les molettes qui tiennent.' },
  { id: 'courroies-guide', label: 'Courroies du guide', group: 'Kit moteur, plus tard', info: 'GT2 de 6 mm, une boucle par rail, entre la poulie du moteur et un renvoi au bout gauche. Le support du renvoi coulisse sous le rail : c’est lui qui tend la courroie. Le chariot est pincé sur un seul brin.' },
  { id: 'contacts-guide', label: 'Contacts de fin de course', group: 'Kit moteur, plus tard', info: 'Un par rail, au bout droit, loin de la lame. En décaler un change le parallélisme du guide.' },
  { id: 'carte', label: 'Carte de commande', group: 'Kit moteur, plus tard', info: 'MKS DLC32 dans une boîte fermée, sur la poutre basse de devant : cache le couvercle pour voir dedans. Elle ne commande que les deux moteurs du guide, jamais la scie.' },
  { id: 'cables-guide', label: 'Câbles', group: 'Kit moteur, plus tard', info: 'Chaque fil va de sa broche à celle de la carte, comme dans la page Guide. Ils longent les poutres : à attacher avec des colliers. Aucun ne bouge quand le guide avance.' },
  { id: 'gabarits', label: 'Gabarits de perçage', group: 'Gabarits', info: `Contreplaqué de ${PLY} mm, au laser. Un U qui s’emboîte au bout du chevron ; le critérium passe dans les croix et marque les deux trous du croisement, des deux côtés. Ceux marqués « milieu » sont des étuis fermés : ils coulissent sur le chevron jusqu’à un trait rouge. Posés ici sur la table, à leur taille ; plan et mode d’emploi dans la page Gabarits.` },
  { id: 'traits', label: 'Traits de pose', group: 'Gabarits', info: 'Trait à tracer sur le chevron, à l’équerre, là où se pose un gabarit « milieu ». Le bouton « Mesures » donne sa distance au bout du chevron. Le gabarit se pose après le trait, du côté du croisement.' },
  { id: 'planches', label: 'Planches de la scie', group: 'Scie', info: 'Deux chevrons à plat. Les réglages de la scie tournent dedans ; entre les deux, la sciure tombe.' },
  { id: 'pieds-scie', label: 'Réglages de la scie', group: 'Scie', info: 'Un par coin : une tige filetée M8 qui se tourne par-dessous, à la visseuse avec une douille de 13, ou à la clé, 1,25 mm par tour. Elle tourne sur place dans la planche et se visse dans un manchon tenu sous la patte de la scie : elle la monte, la descend et la retient. Le trou de la patte est estimé : mesure le tien.' },
  { id: 'scie', label: 'Scie Bosch GTS 10 J', group: 'Scie', info: `Plateau de ${SAW.width} × ${SAW.depth} mm et ${SAW.height} mm de haut, d’après la fiche de la version récente. Le reste de la forme est estimé : mesure la tienne.` },
  { id: 'lame', label: 'Lame et couteau diviseur', group: 'Scie', info: 'Lame de 254 mm. Le couteau diviseur, derrière elle, empêche la planche de se refermer dessus : il reste toujours en place. Le protecteur de lame n’est pas dessiné, pour mieux voir, mais il reste monté sur la vraie scie.' },
]
export interface Unit {
  key: string
  label: string
}

const M = {
  green: new THREE.MeshStandardMaterial({ color: 0x1f5f43, roughness: 0.55 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x232527, roughness: 0.6 }),
  slot: new THREE.MeshStandardMaterial({ color: 0x4a4e52, roughness: 0.7 }),
  plate: new THREE.MeshStandardMaterial({ color: 0xb9bec3, roughness: 0.45, metalness: 0.6 }),
  alu: material('alu'),
  anodised: new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.75, roughness: 0.42 }),
  steel: material('acier'),
  brass: material('laiton'),
  nylon: new THREE.MeshStandardMaterial({ color: 0x2b5fa8, roughness: 0.6 }),
  thread: new THREE.MeshStandardMaterial({ color: 0x9a9ea3, metalness: 0.9, roughness: 0.38 }),
  clear: new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  red: new THREE.MeshStandardMaterial({ color: 0xc02a1d, roughness: 0.5 }),
  belt: new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.8 }),
  ply: underInk(new THREE.MeshStandardMaterial({ color: 0xc78a45, roughness: 0.8, side: THREE.DoubleSide })),
  foam: new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 1 }),
}
let pine: THREE.Material | undefined
let plyFace: THREE.Material | undefined
const plyEdges = new Map<number, THREE.Material>()
/** Contreplaqué : dessus au fil du bois, tranche plus sombre où se voient ses plis, comme sur les autres modèles. */
const plywood = (thick: number): THREE.Material[] => {
  if (!plyFace) {
    const { face } = woodMaterials()
    face.color.set(0xffdcae)
    plyFace = underInk(face)
  }
  let edge = plyEdges.get(thick)
  if (!edge) {
    const count = thick < 4 ? 3 : thick < 8 ? 5 : 7
    const map = canvasTexture(8, 140, (c) => {
      for (let i = 0; i < count; i++) {
        c.fillStyle = i % 2 ? '#6f4522' : '#b98249'
        c.fillRect(0, (i * 140) / count, 8, 140 / count + 1)
      }
    })
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    // ExtrudeGeometry donne v = 1 - profondeur
    map.repeat.set(1 / 24, 1 / thick)
    map.offset.y = -1 / thick
    plyEdges.set(thick, (edge = underInk(new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide }))))
  }
  return [plyFace, edge]
}
const RED_LINE = new THREE.LineBasicMaterial({ color: 0xc02a1d })
/** Trait de crayon tout autour d'un chevron, à plat sur ses faces ; dessiné autour du milieu de la boîte. */
const redLine = (a: P3, b: P3, axis: 0 | 1 | 2) => {
  const [u, v] = [0, 1, 2].filter((k) => k !== axis)
  const half = b.map((e, k) => Math.abs(e - a[k]) / 2)
  const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => {
    const c = new THREE.Vector3()
    c.setComponent(u, p * half[u])
    c.setComponent(v, q * half[v])
    return c
  })
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), RED_LINE)
}

/** Logement d'un écrou, percé dans une face : son milieu, sur la face, et vers où il s'ouvre. */
interface Pocket {
  at: P3
  axis: 0 | 1 | 2
  out: number
  depth: number
  /** Celui d'un écrou, sauf indication. */
  radius?: number
}
/** Boîte percée de logements, depuis son coin : faces trouées, parois et fonds. */
const drilled = (size: number[], pockets: Pocket[]) => {
  const [pos, normal]: [number[], number[]] = [[], []]
  /** Triangle tourné vers `n`. */
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, n: THREE.Vector3) => {
    const turned = b.clone().sub(a).cross(c.clone().sub(a)).dot(n) < 0
    for (const p of turned ? [a, c, b] : [a, b, c]) {
      pos.push(...p.toArray())
      normal.push(...n.toArray())
    }
  }
  const sides = quality.small ? 12 : 24
  for (const axis of [0, 1, 2] as const) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3]
    const place = (a: number, b: number, c: number) => new THREE.Vector3().setComponent(u, a).setComponent(v, b).setComponent(axis, c)
    for (const out of [-1, 1]) {
      const face = out > 0 ? size[axis] : 0
      const n = place(0, 0, out)
      const shape = new THREE.Shape([[0, 0], [size[u], 0], [size[u], size[v]], [0, size[v]]].map(([a, b]) => new THREE.Vector2(a, b)))
      for (const p of pockets.filter((q) => q.axis === axis && q.out === out)) {
        const ring = Array.from({ length: sides }, (_, i) => new THREE.Vector2(p.at[u] + (p.radius ?? POCKET.radius) * Math.cos((i * 2 * Math.PI) / sides), p.at[v] + (p.radius ?? POCKET.radius) * Math.sin((i * 2 * Math.PI) / sides)))
        shape.holes.push(new THREE.Path([...ring].reverse()))
        const floor = face - out * p.depth
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % sides]
          const inward = place(p.at[u] - (a.x + b.x) / 2, p.at[v] - (a.y + b.y) / 2, 0).normalize()
          tri(place(a.x, a.y, face), place(b.x, b.y, face), place(b.x, b.y, floor), inward)
          tri(place(a.x, a.y, face), place(b.x, b.y, floor), place(a.x, a.y, floor), inward)
          tri(place(p.at[u], p.at[v], floor), place(a.x, a.y, floor), place(b.x, b.y, floor), n)
        })
      }
      const flat = new THREE.ShapeGeometry(shape).toNonIndexed().attributes.position
      const at = (i: number) => place(flat.getX(i), flat.getY(i), face)
      for (let i = 0; i < flat.count; i += 3) tri(at(i), at(i + 1), at(i + 2), n)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2))
  return g
}
/** Les logements creusés dans une pièce : dans la première qu'une tige traverse, puis dans la dernière. */
const pocketsOf = (l: Layout, p: Piece): Pocket[] =>
  [...panelScrews(l).filter((s) => s.through === p).map((s): Pocket => ({ at: [s.at[0], p.from[1], s.at[2]], axis: 1, out: -1, depth: WELL_DEPTH, radius: PANEL_SCREW.well })), ...l.bolts.filter((b) => b.sunk).flatMap((b) => {
    const axis = b.dir.findIndex((v) => v) as 0 | 1 | 2
    const face = (s: number) => b.at.map((v, k) => v + b.dir[k] * s) as P3
    return [{ of: b.through[0], at: face(-b.sunk), out: -b.dir[axis] }, { of: b.through[b.through.length - 1], at: face(b.grip + b.sunk), out: b.dir[axis] }].filter((q) => q.of === p).map(({ at, out }) => ({ at, axis, out, depth: b.sunk }))
  })]
/** Boîte extrudée le long de z, avec ses arêtes noires ; `grooves` : rainures de dessus. */
const block = (from: P3, to: P3, m: THREE.Material, grooves: { at: number[]; width: number; depth: number } | null = null, pockets: Pocket[] = []) => {
  const [w, h, d] = to.map((v, i) => v - from[i])
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, h)]
  for (const g of [...(grooves?.at ?? [])].sort((a, b) => b - a)) {
    const [a, b, y] = [g + grooves!.width / 2 - from[0], g - grooves!.width / 2 - from[0], h - grooves!.depth]
    pts.push(new THREE.Vector2(a, h), new THREE.Vector2(a, y), new THREE.Vector2(b, y), new THREE.Vector2(b, h))
  }
  pts.push(new THREE.Vector2(0, h))
  const shape = new THREE.Shape(pts)
  const geometry = pockets.length ? drilled([w, h, d], pockets.map((p) => ({ ...p, at: p.at.map((v, k) => v - from[k]) as P3 }))) : new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false })
  // fil du bois dans la longueur, décalé d'une pièce à l'autre
  const [pos, normal, uv] = [geometry.attributes.position, geometry.attributes.normal, geometry.attributes.uv]
  const size = [w, h, d]
  const long = size.indexOf(Math.max(...size))
  for (let i = 0; i < pos.count; i++) {
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs)
    const facing = n.indexOf(Math.max(...n))
    const u = facing === long ? (long + 1) % 3 : long
    const v = [0, 1, 2].find((a) => a !== facing && a !== u)!
    uv.setXY(i, pos.getComponent(i, u) / 4 + from[0], pos.getComponent(i, v) + from[2])
  }
  const mesh = new THREE.Mesh(geometry, m)
  mesh.position.set(...from)
  inkEdges(mesh, shape, d, 1)
  return mesh
}
/** Panneau à plat : dessus au fil du bois, plis visibles sur la tranche. */
const board = (from: P3, to: P3) => {
  const [w, t, d] = to.map((v, i) => v - from[i])
  const shape = new THREE.Shape([[0, 0], [w, 0], [w, d], [0, d]].map(([x, y]) => new THREE.Vector2(x, y)))
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false }), plywood(t))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(from[0], from[1], to[2])
  inkEdges(mesh, shape, t, 1)
  return mesh
}
const box = ([from, to]: [P3, P3], m: THREE.Material) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...(to.map((v, i) => v - from[i]) as P3)), m)
  mesh.position.set(...(to.map((v, i) => (v + from[i]) / 2) as P3))
  return mesh
}
/** Rail debout, le long de x, à la vraie coupe du vendeur : dehors anodisé noir, bouts sciés brillants. */
const profile = (from: P3, to: P3) => {
  const shape = new THREE.Shape(SECTION.map(([u, v]) => new THREE.Vector2(u, v)))
  shape.holes = HOLES.map((h) => new THREE.Path(h.map(([u, v]) => new THREE.Vector2(u, v))))
  const long = to[0] - from[0]
  const g = new THREE.Group()
  // un poil plus court que ses bouts : deux faces au même endroit scintilleraient
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: long - 0.1, bevelEnabled: false }).rotateY(Math.PI / 2), M.anodised)
  body.position.x = 0.05
  const end = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateY(Math.PI / 2), M.alu)
  end.position.x = long
  const start = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateY(-Math.PI / 2), M.alu)
  g.add(body, end, start)
  g.position.set(from[0], (from[1] + to[1]) / 2, (from[2] + to[2]) / 2)
  return g
}
/** Cylindre le long de y, de `y` à `y + h`. */
const rod = (r: number, h: number, y: number, m: THREE.Material, sides = quality.small ? 12 : 24) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, sides), m)
  mesh.position.y = y + h / 2
  return mesh
}
/** Tige filetée : filets à facettes nettes, sinon ils se fondent en un cylindre lisse. Une seule forme par longueur. */
const threads = new Map<string, THREE.BufferGeometry>()
const thread = (r: number, length: number) => {
  const key = `${r} ${length}`
  let geometry = threads.get(key)
  if (!geometry) {
    // sur téléphone, un filet sur deux et moins de facettes : on voit encore que c'est fileté
    const pitch = (r === 4 ? 1.25 : 1) * (quality.small ? 2 : 1)
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r * 0.84, 0)]
    for (let y = pitch / 2; y < length; y += pitch) pts.push(new THREE.Vector2(r, y), new THREE.Vector2(r * 0.84, Math.min(length, y + pitch / 2)))
    pts.push(new THREE.Vector2(0, length))
    geometry = new THREE.LatheGeometry(pts, quality.small ? 6 : 12).toNonIndexed()
    geometry.computeVertexNormals()
    threads.set(key, geometry)
  }
  return new THREE.Mesh(geometry, M.thread)
}
const HEX = { M8: 6.5 / Math.cos(Math.PI / 6) }

/** Le repère d'un chevron, écrit au milieu de sa plus grande partie libre, sur ses côtés. */
const inks = new Map<string, THREE.Material>()
const letters = (l: Layout, p: Piece): THREE.Mesh[] => {
  let ink = inks.get(p.mark)
  if (!ink) {
    const map = canvasTexture(128, 128, (c) => {
      c.fillStyle = '#14202c'
      c.font = `700 ${p.mark.length > 2 ? 58 : 82}px system-ui, sans-serif`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(p.mark, 64, 70)
    })
    inks.set(p.mark, (ink = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })))
  }
  const size = p.to.map((v, i) => v - p.from[i])
  const long = size.indexOf(Math.max(...size))
  const taken = l.crossings.filter((c) => c.beam === p || c.post === p).map((c) => (c.beam === p ? c.post : c.beam)).map((q) => [q.from[long], q.to[long]])
  const stops = [[p.from[long], p.from[long]], ...taken.sort((a, b) => a[0] - b[0]), [p.to[long], p.to[long]]]
  let [best, end] = [[0, 0], -Infinity]
  for (const [a, b] of stops) {
    if (end > -Infinity && a - end > best[1] - best[0]) best = [end, a]
    end = Math.max(end, b)
  }
  const at = p.from.map((v, i) => (v + p.to[i]) / 2)
  at[long] = (best[0] + best[1]) / 2
  return ([0, 2] as const).filter((k) => k !== long).flatMap((k) =>
    [-1, 1].map((dir) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), ink)
      mesh.position.set(at[0], at[1], at[2])
      mesh.position.setComponent(k, (dir > 0 ? p.to[k] : p.from[k]) + dir * 0.2)
      mesh.rotation.y = k === 0 ? (dir * Math.PI) / 2 : dir > 0 ? 0 : Math.PI
      return mesh
    }),
  )
}

/** Toute la table, pour une implantation donnée. */
export const createMachine = (l: Layout, take: TakeModule) => {
  pine ??= underInk(woodMaterials().face)
  const group = new THREE.Group()
  const meshes: THREE.Mesh[] = []
  /**
   * Ce qui monte ensemble : le châssis sur ses pieds ; dessus, la scie, et chaque panneau avec ses traverses et son rail. Le guide pose sur les deux rails.
   * Dans chaque rail, `slides` avance avec le guide.
   */
  const [frame, saws, sideTable, outTable, beam] = [0, 1, 2, 3, 4].map(() => new THREE.Group())
  group.add(frame)
  frame.add(saws, sideTable, outTable, beam)
  const table: Record<Side, THREE.Group> = { devant: sideTable, derrière: outTable }
  const slides: Record<Side | 'guide', THREE.Group> = { devant: new THREE.Group(), derrière: new THREE.Group(), guide: new THREE.Group() }
  sideTable.add(slides.devant)
  outTable.add(slides.derrière)
  beam.add(slides.guide)
  const put = (part: string, key: string, label: string, o: THREE.Object3D, parent: THREE.Object3D = frame) => {
    const unit: Unit = { key, label }
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return
      const see = (c.material as THREE.Material).transparent
      c.castShadow = !see
      c.receiveShadow = true
      Object.assign(c.userData, { part: PARTS.find((p) => p.id === part), unit })
      meshes.push(c)
    })
    parent.add(o)
  }

  // ---- bois ----
  l.pieces.forEach((p: Piece, i) => {
    const panel = p.stock === 'panneau'
    const size = p.to.map((v, a) => v - p.from[a])
    const label = panel ? `${p.name} : ${size[0]} × ${size[2]} mm` : `${p.mark} · ${p.name} : ${THIN} × ${TALL}, ${Math.round(Math.max(...size))} mm`
    const o = new THREE.Group()
    o.add(panel ? board(p.from, p.to) : block(p.from, p.to, pine!, null, pocketsOf(l, p)))
    if (p.mark) o.add(...letters(l, p))
    const under = p.part === 'guide' ? slides.guide : p.part === 'panneau-droite' || p.name === 'Traverse de droite' ? sideTable : p.part === 'panneau-sortie' || p.part === 'traverses' ? outTable : frame
    put(p.part, `bois-${i}`, label, o, under)
  })

  // ---- boulons : tête en y = 0, tige vers y ----
  const ids = { Châssis: 'boulons', 'Poutre sur poutre': 'boulons', 'Barre du rail': 'boulons', 'Planches de la scie': 'boulons', Scie: 'pieds-scie', Niveau: 'niveau' } as const
  /** Tiges de réglage : ce qu'elles montent, et leur position de départ. */
  const screws: { o: THREE.Group; rest: THREE.Quaternion; moves: 'scie' | Side }[] = []
  l.bolts.forEach((b, i) => {
    const o = new THREE.Group()
    /** Ce qui monte avec la pièce réglée. */
    const top = new THREE.Group()
    const r = 4
    const washer = (y: number, g = o) => g.add(rod(r * 2.1, WASHER, y, M.steel))
    const nut = (y: number, g = o) => g.add(rod(HEX[b.size], NUT[b.size], y, M.steel, 6))
    const stud = b.head === 'écrou'
    const at = thread(r, b.length)
    at.position.y = -b.over
    o.add(at)
    if (b.head === 'écrou') {
      washer(-WASHER)
      nut(-WASHER - NUT.M8)
      if (b.use === 'Barre du rail') {
        const barrel = rod(BAR_ROD.barrel.radius, BAR_ROD.barrel.length, 0, M.brass)
        barrel.rotation.x = Math.PI / 2
        barrel.position.set(0, b.grip, 0)
        o.add(barrel)
      } else {
        washer(b.grip)
        nut(b.grip + WASHER)
      }
    } else {
      const wood = b.use === 'Niveau' ? TALL : THIN
      washer(-WASHER)
      nut(-WASHER - NUT.M8 + 0.2)
      nut(-WASHER - 2 * NUT.M8)
      washer(wood)
      o.add(rod(HEX.M8, LOCKNUT - 2, wood + WASHER, M.steel, 6), rod(6, 2, wood + WASHER + LOCKNUT - 2, M.nylon))
      if (b.use === 'Niveau') {
        washer(b.grip - WASHER, top)
        nut(b.grip - WASHER - NUT.M8, top)
      } else {
        // le manchon, puis le petit boulon qui le tient à la patte
        const foot = b.grip + SAW_ROD.sleeve + WASHER
        top.add(rod(HEX.M8, SAW_ROD.sleeve, b.grip, M.brass, 6))
        washer(foot - WASHER, top)
        washer(foot + SAW_ROD.foot, top)
        top.add(rod(HEX.M8, 5.3, foot + SAW_ROD.foot + WASHER, M.steel, 6))
      }
    }
    const name = `${b.use === 'Niveau' ? 'Réglage de rallonge' : b.use === 'Scie' ? 'Réglage de la scie' : b.use} : tige filetée ${b.size}, ${b.length} mm`
    const moves = b.use === 'Scie' ? 'scie' : b.through[0].name === 'Traverse de droite' ? 'devant' : 'derrière'
    for (const g of [o, top]) {
      if (!g.children.length) continue
      fuse(g)
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...b.dir))
      g.position.set(...b.at)
      put(ids[b.use], `boulon-${i}`, name, g, g === top ? (moves === 'scie' ? saws : table[moves]) : b.use === 'Barre du rail' ? outTable : frame)
    }
    if (b.head === 'réglage') screws.push({ o, rest: o.quaternion.clone(), moves })
  })
  // ---- vis des plateaux : tête au fond de son trou, dans la traverse ----
  panelScrews(l).forEach((s, i) => {
    const o = new THREE.Group()
    o.add(rod(PANEL_SCREW.size / 2, PANEL_SCREW.length, 0, M.steel, 10), rod(PANEL_SCREW.head, 3, -3, M.steel, 12))
    fuse(o)
    o.position.set(...s.at)
    put('vis-plateaux', `vis-plateau-${i}`, `Vis à bois ${PANEL_SCREW.size} × ${PANEL_SCREW.length}, dans ${s.through.mark}`, o, s.through.name === 'Traverse de droite' ? sideTable : outTable)
  })
  l.posts.forEach((p, i) => {
    const o = new THREE.Group()
    o.add(rod(5, FOOT + 12, 8, M.steel, 12), rod(24, 8, 0, M.dark), rod(9.5, 7, 22, M.steel, 6))
    fuse(o)
    o.position.set((p.from[0] + p.to[0]) / 2, l.floor, (p.from[2] + p.to[2]) / 2)
    put('pieds', `pied-${i}`, 'Pied réglable M10', o, group)
  })

  // ---- gabarits, posés sur la table de sortie ----
  const flat = (line: Point[]) => line.map(([x, y]) => new THREE.Vector2(x, y))
  const sheet = (s: Shape) => {
    const shape = new THREE.Shape(flat(s.outline))
    shape.holes = s.holes.map((h) => new THREE.Path(flat(h)))
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: PLY, bevelEnabled: false, curveSegments: 8 }), plywood(PLY))
    inkEdges(mesh, shape, PLY, 8)
    return mesh
  }
  /** Le texte gravé d'un flanc ou du dos. */
  const engraved = (lines: string[], w = 46) => {
    const h = lines.length * (TEXT + 1) + 1
    const map = canvasTexture(w * 8, h * 8, (c) => {
      c.fillStyle = '#4a2408'
      c.font = `600 ${TEXT * 8}px system-ui, sans-serif`
      c.textAlign = 'center'
      lines.forEach((line, i) => c.fillText(line, w * 4, (TEXT + i * (TEXT + 1)) * 8))
    })
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false }))
  }
  // rangés par lignes sur la table
  const spot = { x: 0, z: 0 }
  JIGS.forEach((j, i) => {
    const s = partsOf(j)
    const o = new THREE.Group()
    // x le long du chevron, y vers le bas depuis le dos, z en travers
    const [front, rear, back] = [s.front, s.rear, s.back].map(sheet)
    front.position.z = -PLY
    rear.position.z = j.between + EASE
    back.rotation.x = Math.PI / 2 // le travers du dos passe sur z
    o.add(front, rear, back)
    if (s.base) {
      const base = sheet(s.base)
      base.rotation.x = Math.PI / 2
      base.position.y = j.cover + EASE + PLY
      o.add(base)
    }
    if (s.stop) {
      const stop = sheet(s.stop)
      stop.rotation.y = -Math.PI / 2 // le travers du fond aussi
      o.add(stop)
    }
    for (const k of ['front', 'rear'] as const) {
      const { lines, at } = textOf(j, k)
      const label = engraved(lines)
      label.position.set(at[0], at[1], k === 'front' ? -PLY - 0.15 : j.between + EASE + PLY + 0.15)
      // l'objet est retourné ensuite : le texte se lit de dehors, à l'endroit
      label.rotation.x = Math.PI
      if (k === 'rear') label.rotation.y = Math.PI
      o.add(label)
    }
    // sur le dos : les repères des chevrons, comme sur le plan de découpe
    const tail = j.middle ? 0 : TAIL
    const marks = engraved([j.name.toUpperCase(), ...lettersOf(j)], j.length + tail - 2)
    marks.position.set((j.length - tail) / 2, -PLY - 0.15, (j.between + EASE) / 2)
    marks.rotation.x = Math.PI / 2
    o.add(marks)
    // debout sur ses flancs, le dos dessus, le texte AVANT ou DROITE devant
    o.rotation.x = Math.PI
    if (spot.x + j.length > 660) Object.assign(spot, { x: 0, z: spot.z - 105 })
    o.position.set(l.right - 680 + spot.x, j.cover + (j.middle ? EASE + PLY : 0) + 0.1, l.back - 40 + spot.z)
    spot.x += j.length + 30
    put('gabarits', `gabarit-${i}`, `Gabarit ${j.name} : ${j.model === 1 ? 'poutres en largeur' : 'poutres en profondeur'}`, o, outTable)
  })

  // ---- traits de pose, sur les chevrons : aussi fins que les arêtes. La boîte ne se voit pas : elle sert au clic et à « Voir » ----
  traits(l).forEach(({ piece, edge, axis, to }, i) => {
    const [a, b] = [piece.from.map((v) => v - 0.6) as P3, piece.to.map((v) => v + 0.6) as P3]
    ;[a[axis], b[axis]] = axis === 2 ? [to[2], to[2] + 2] : [to[axis] - 2, to[axis]]
    const o = box([a, b], M.clear)
    o.add(redLine(a, b, axis))
    put('traits', `trait-${i}`, `${piece.mark} · Trait à ${nb(edge)} mm ${axis === 1 ? 'du bas du poteau' : axis === 0 ? 'du bout gauche' : 'du bout de devant'}`, o)
  })

  // ---- la scie ----
  const B = SAW_BOXES
  const saw = new THREE.Group()
  put('scie', 'plateau', 'Plateau de la scie', block(B.table[0], B.table[1], M.plate, SAW.grooves), saws)
  const [[x0, y0, z0], [x1, y1, z1]] = B.body
  saw.add(box([[x0 + 20, y0 + 60, z0 + 15], [x1 - 20, y1, z1 - 15]], M.green))
  // socle : un cadre ouvert, posé sur quatre pieds
  for (const x of [x0, x1 - 45]) saw.add(box([[x, y0 + 14, z0], [x + 45, y0 + 60, z1]], M.dark))
  for (const z of [z0, z1 - 45]) saw.add(box([[x0 + 45, y0 + 14, z], [x1 - 45, y0 + 60, z + 45]], M.dark))
  for (const x of [-SAW.feet.x, SAW.feet.x]) for (const z of [-SAW.feet.z, SAW.feet.z]) saw.add(box([[x - 30, y0, z - 30], [x + 30, y0 + 10, z + 30]], M.dark), box([[x < 0 ? x0 : x + 12, y0 + 10, z - 30], [x < 0 ? x - 12 : x1, y0 + 14, z + 30]], M.dark))
  const outlet = rod(35, 105, 0, M.dark)
  outlet.geometry.rotateX(-Math.PI / 2)
  outlet.position.set(0, -230, (B.outlet[0][2] + B.outlet[1][2]) / 2)
  // manivelle et interrupteur, devant
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(58, 58, 14, 40).rotateX(Math.PI / 2), M.dark)
  wheel.position.set(0, -180, 312)
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 40, 16).rotateX(Math.PI / 2), M.steel)
  axle.position.set(0, -180, 285)
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 26, 16).rotateX(Math.PI / 2), M.dark)
  knob.position.set(38, -160, 332)
  saw.add(outlet, wheel, axle, knob, box([[-215, -190, 265], [-145, -100, 285]], M.dark), box([[-207, -140, 285], [-153, -108, 295]], M.red), box([[-207, -182, 285], [-153, -150, 293]], M.alu))
  fuse(saw)
  put('scie', 'scie', 'Scie Bosch GTS 10 J', saw, saws)

  const blade = new THREE.Group()
  const { radius, kerf, up } = SAW.blade
  // seule la partie qui dépasse : le reste est caché dans la scie
  // un peu plus bas que le plateau : elle monte et descend dans la simulation
  const half = Math.acos((radius - up - 25) / radius)
  const cap = new THREE.Shape()
  cap.absarc(0, 0, radius, Math.PI / 2 - half, Math.PI / 2 + half, false)
  cap.closePath()
  const disc = new THREE.Mesh(new THREE.ExtrudeGeometry(cap, { depth: kerf, bevelEnabled: false, curveSegments: 60 }).rotateY(Math.PI / 2), M.steel)
  disc.position.set(-kerf / 2, up - radius + 0.05, 0)
  const knife = new THREE.Shape([[0, -25], [38, -25], [46, 34], [30, 78], [16, 70]].map(([u, v]) => new THREE.Vector2(u, v)))
  const riving = new THREE.Mesh(new THREE.ExtrudeGeometry(knife, { depth: 2.2, bevelEnabled: false }).rotateY(Math.PI / 2), M.steel)
  riving.position.set(-1.1, 0.05, -118)
  blade.add(disc, riving)
  put('lame', 'lame', 'Lame et couteau diviseur', blade, saws)

  // ---- guide : rails, chariots, kit moteur ----
  const looks: Record<FenceMaterial, THREE.Material> = { alu: M.alu, steel: M.steel, dark: M.dark, ply: M.ply, belt: M.belt, red: M.red, foam: M.foam, white: material('plastique-blanc'), pine: pine! }
  const pulleys: { o: THREE.Object3D; rest: number; turn: 1 | -1 }[] = []
  const middle = (p: FencePart) => p.to.map((v, i) => (v + p.from[i]) / 2) as P3
  /** Planche fine : contour, trous et arêtes. */
  const thin = ({ plate, from, to }: FencePart) => {
    const { axis, outline, holes } = plate!
    const shape = new THREE.Shape(flat(outline))
    shape.holes = holes.map((h) => new THREE.Path(flat(h)))
    const depth = to[axis] - from[axis]
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), plywood(Math.round(depth * 10) / 10))
    inkEdges(mesh, shape, depth, 1)
    const [X, Y, Z] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => new THREE.Vector3(...v))
    if (axis === 0) mesh.setRotationFromMatrix(new THREE.Matrix4().makeBasis(Z, Y, X.clone().negate()))
    if (axis === 1) mesh.setRotationFromMatrix(new THREE.Matrix4().makeBasis(X, Z, Y.clone().negate()))
    mesh.position.setComponent(axis, axis === 2 ? from[2] : to[axis])
    return mesh
  }
  /** Courroie en boucle, dents en dedans ; sur la poulie du moteur, chaque dent tombe dans un creux. */
  const belt = (side: Side) => {
    const [a, b, z, s] = [IDLER_X, motorX(l), railOf(l, side) + outOf(side) * BELT.off, outOf(side)]
    const R = PULLEY.radius
    const arc = (x: number, from: number): [number, number][] => Array.from({ length: 25 }, (_, i) => {
      const t = from + (i * Math.PI) / 24
      return [x + R * Math.cos(t), z + R * Math.sin(t)]
    })
    const start: [number, number] = [START_CUT + 25, z - s * R]
    const line = s > 0 ? [start, ...arc(b, -Math.PI / 2), ...arc(a, Math.PI / 2), start] : [start, ...arc(a, Math.PI / 2), ...arc(b, -Math.PI / 2), start]
    const before = s > 0 ? b - start[0] : start[0] - a + Math.PI * R + b - a
    return { line, turn: pulleyTurn(-Math.PI / 2, before) }
  }
  /** Poulie de renvoi : deux flasques, un galet lisse, un roulement. */
  const idler = () => {
    const at = (pts: [number, number][], m: THREE.Material) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 40), m)
    const g = new THREE.Group()
    g.add(at([[4, -4.5], [6.3, -4.5], [6.5, -4.2], [6.5, -3.5], [4.35, -3.4], [4.35, 3.4], [6.5, 3.5], [6.5, 4.2], [6.3, 4.5], [4, 4.5]], M.alu), at([[2.5, -4.3], [4, -4.3], [4, 4.3], [2.5, 4.3]], M.steel))
    return g
  }
  /** Molette : tête à cinq lobes, axe vers le haut. */
  const star = () => {
    const pts = Array.from({ length: 60 }, (_, i) => {
      const a = (i / 30) * Math.PI
      const k = 17.5 + 2.4 * Math.cos(5 * a)
      return new THREE.Vector2(k * Math.cos(a), k * Math.sin(a))
    })
    const g = new THREE.Group()
    const top = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 9, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, bevelSegments: 2 }).rotateX(-Math.PI / 2), M.red)
    top.position.y = -2
    g.add(top, rod(8, 6, -8, M.red))
    return g
  }
  /** Pièce du commerce dessinée en détail, à sa place. */
  const drawn: Record<NonNullable<FencePart['look']>, (p: FencePart) => THREE.Object3D> = {
    rail: (p) => {
      if (p.on !== 'gauche') return profile(p.from, p.to)
      // le long de z : le même, tourné d'un quart de tour
      const o = profile([0, p.from[1], -RAIL.wide / 2], [p.to[2] - p.from[2], p.to[1], RAIL.wide / 2])
      const g = new THREE.Group().add(o)
      g.rotation.y = Math.PI / 2
      g.position.set((p.from[0] + p.to[0]) / 2, 0, p.to[2])
      return g
    },
    molette: (p) => {
      const g = star()
      // derrière la butée du traîneau : couchée, plus petite
      if (p.round === 2) {
        g.rotation.x = Math.PI / 2
        g.scale.setScalar((p.to[0] - p.from[0]) / 40)
      }
      g.position.set(...middle(p))
      return g
    },
    contact: (p) => {
      // lame vers la gauche, prise vers le dehors
      const g = limitSwitch()
      const s = outOf(p.on as Side)
      g.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, s, 0), new THREE.Vector3(0, 0, -s), new THREE.Vector3(-1, 0, 0)))
      g.position.set(p.to[0], (p.from[1] + p.to[1]) / 2, s > 0 ? p.from[2] + 3.5 : p.to[2] - 3.5)
      return g
    },
    moteur: (p) => {
      // dans la CAO, l'axe descend ; retourné, il monte, et la prise part vers la gauche
      const m = take('moteur-gauche', [-44.75, 54, -42.72])
      m.rotation.x = Math.PI
      const g = new THREE.Group().add(m)
      g.rotation.y = Math.PI / 2
      g.position.set((p.from[0] + p.to[0]) / 2, MOTOR_Y, (p.from[2] + p.to[2]) / 2)
      return g
    },
    poulie: (p) => {
      // moyeu vers le bas, sur la partie longue de l'axe
      const inner = pulley()
      for (const c of inner.children) c.position.y -= 39.5
      inner.rotation.x = Math.PI
      const g = new THREE.Group().add(inner)
      g.position.set((p.from[0] + p.to[0]) / 2, BELT.y, (p.from[2] + p.to[2]) / 2)
      return g
    },
    renvoi: (p) => {
      const g = idler()
      g.position.set(...middle(p))
      return g
    },
    courroie: () => new THREE.Group(),
    carte: (p) => {
      const g = new THREE.Group()
      const centre = new THREE.Vector3(0, 6, 30.8)
      for (const o of [boardPrint(), driver(-36.2), driver(-19.9)]) {
        o.position.sub(centre)
        g.add(outward(new THREE.Group().add(o)))
      }
      g.add(outward(take('carte', [0, 6, 30.8])))
      g.position.set((p.from[0] + p.to[0]) / 2, (p.from[1] + p.to[1]) / 2, p.from[2])
      return g
    },
  }
  const units = new Map<string, { part: string; label: string; to: THREE.Object3D; o: THREE.Group; small: THREE.Group }>()
  const sled = new THREE.Group()
  saws.add(sled)
  /** Les cales de serrage, qui montent et descendent. */
  const press = new THREE.Group()
  sled.add(press)
  for (const p of [...fenceParts(l), ...sledParts(l)]) {
    const key = `${p.key}${p.moving ? '-mobile' : ''}`
    let u = units.get(key)
    if (!u) {
      const to = p.on === 'châssis' ? frame : p.on === 'traineau' ? sled : p.on === 'presseur' ? press : p.on === 'gauche' ? outTable : p.on === 'guide' ? slides.guide : p.moving ? slides[p.on] : table[p.on]
      units.set(key, (u = { part: p.part, label: p.label, to, o: new THREE.Group(), small: new THREE.Group() }))
    }
    if (p.plate) u.o.add(thin(p))
    else if (p.material === 'pine') u.o.add(block(p.from, p.to, pine!))
    else if (p.look === 'poulie') {
      const o = drawn.poulie(p)
      const side = p.on as Side
      pulleys.push({ o, rest: belt(side).turn, turn: side === 'devant' ? -1 : 1 })
      u.o.add(o)
    } else if (p.look) u.small.add(drawn[p.look](p))
    else if (p.round === undefined) u.small.add(box([p.from, p.to], looks[p.material]))
    else {
      const size = p.to.map((v, i) => v - p.from[i])
      const k = p.round
      const r = size[(k + 1) % 3] / 2
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, size[k], p.sides ?? 20), looks[p.material])
      if (k === 0) mesh.rotation.z = Math.PI / 2
      if (k === 2) mesh.rotation.x = Math.PI / 2
      mesh.position.set(...middle(p))
      u.small.add(mesh)
    }
  }
  for (const side of SIDES) {
    const mesh = new THREE.Mesh(beltStrip(belt(side).line), RUBBER)
    mesh.position.y = BELT.y - 3
    units.get(`courroie-${side}`)!.o.add(mesh)
  }
  for (const [key, u] of units) {
    if (u.small.children.length) {
      fuse(u.small)
      u.o.add(u.small)
    }
    put(u.part, key, u.label, u.o, u.to)
  }

  // ---- câbles : le bout du côté rail monte avec lui, la gaine suit ----
  const sheaths: { mesh: THREE.Mesh; c: ReturnType<typeof cables>[number] }[] = []
  for (const c of cables(l)) {
    const label = `${c.from} → ${c.socket}`
    const o = new THREE.Group()
    const sheath = new THREE.Mesh(tube(c.way, c.r), material('plastique-noir'))
    o.add(sheath)
    if (c.ends[1]) o.add(wireEnd(c.ends[1]))
    if (c.socket === 'POWER') {
      const j = jackAt(l)
      const jack = rod(j.radius, j.length, 0, material('plastique-noir'))
      jack.position.set(j.x, j.top - j.length / 2, j.z)
      o.add(jack)
    }
    put('cables-guide', `cable-${c.from}`, label, o)
    if (!c.rides) continue
    sheaths.push({ mesh: sheath, c })
    put('cables-guide', `cable-${c.from}`, label, wireEnd(c.ends[0]), table[c.rides.side])
  }

  const locate = (id: string): THREE.Box3[] => {
    group.updateMatrixWorld(true)
    const found = new Map<string, THREE.Box3>()
    for (const m of meshes) if (m.userData.part?.id === id) found.set(m.userData.unit.key, (found.get(m.userData.unit.key) ?? new THREE.Box3()).union(new THREE.Box3().setFromObject(m)))
    // les boulons d'un même croisement se voient ensemble
    const spots: THREE.Box3[] = []
    for (const b of found.values()) {
      const near = id === 'boulons' && spots.find((s) => s.clone().expandByScalar(60).intersectsBox(b))
      if (near) near.union(b)
      else spots.push(b)
    }
    return spots
  }
  return {
    group,
    meshes,
    /** Place le guide pour une largeur de coupe. */
    slide: (cut: number) => {
      for (const g of Object.values(slides)) g.position.x = cut - START_CUT
      // cran par cran, comme les dents : la courroie est toujours dans les creux
      const notch = (Math.round((cut - START_CUT) / 2) * Math.PI) / 8
      for (const p of pulleys) p.o.rotation.y = p.rest + p.turn * notch
    },
    /** Pousse le traîneau : place de la face de sa butée (z), et ses cales de serrage : hauteur du boulon (y), retournées ou non. */
    push: (at: number, { bolt, flipped } = { bolt: PRESS.rest, flipped: false }) => {
      // un demi-tour de tout le groupe : chaque cale prend la place de l'autre, tête en bas
      press.rotation.z = flipped ? Math.PI : 0
      press.position.y = flipped ? bolt + PRESS.rest : bolt - PRESS.rest
      sled.position.z = at - SLED.rest
    },
    /** Hauteur de la lame au-dessus du plateau. */
    raise: (height: number) => {
      blade.position.y = height - up
    },
    /** Monte ou descend (mm) : les pieds portent tout ; la scie et chaque panneau, sur toutes leurs tiges à la fois. */
    level: ({ pieds, scie, droite, sortie }: Heights) => {
      frame.position.y = pieds
      saws.position.y = scie
      const up: Record<Side, number> = { devant: droite, derrière: sortie }
      for (const side of SIDES) table[side].position.y = up[side]
      // le guide pose sur les deux chariots : il penche s'ils ne sont pas à la même hauteur
      const slope = (droite - sortie) / (l.rails.front - l.rails.rear)
      beam.rotation.x = -Math.atan(slope)
      beam.position.y = droite - slope * l.rails.front
      for (const { o, rest, moves } of screws) o.quaternion.copy(rest).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ((moves === 'scie' ? scie : up[moves]) / PITCH) * 2 * Math.PI))
      for (const { mesh, c } of sheaths) {
        const { side, count } = c.rides!
        if ((mesh.userData.up ?? 0) === up[side]) continue
        mesh.userData.up = up[side]
        mesh.geometry.dispose()
        mesh.geometry = tube(c.way.map(([x, y, z], i) => [x, i < count ? y + up[side] : y, z]), c.r)
      }
    },
    meshesOf: (id: string) => meshes.filter((m) => m.userData.part?.id === id),
    locate,
    hide: (parts: Set<string>, units: Set<string>) => {
      for (const m of meshes) m.visible = !parts.has(m.userData.part.id) && !units.has(m.userData.unit.key)
    },
    dispose: () => {
      group.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Line) o.geometry.dispose()
      })
    },
  }
}
