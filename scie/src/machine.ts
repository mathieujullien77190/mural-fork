import * as THREE from 'three'
import { fuse, inkEdges, material, quality, underInk, woodMaterials } from '#lib/three'
import { DROP, FOOT, LOCKNUT, NUT, PANEL, SAW, SAW_BOXES, SAW_ROD, TALL, THIN, WASHER, type Layout, type P3, type Piece } from './calc/layout.ts'

import { EASE, JIGS, partsOf, PLY, type Point, type Shape } from './calc/templates.ts'

export interface Part {
  id: string
  label: string
  group: 'Rallonges' | 'Châssis' | 'Scie' | 'Gabarits'
  info: string
}
export const PARTS: Part[] = [
  { id: 'panneau-sortie', label: 'Table de sortie', group: 'Rallonges', info: `Panneau mélaminé de ${PANEL} mm, derrière la lame. Posé ${String(DROP).replace('.', ',')} mm plus bas que la scie, exprès : la planche ne bute pas dessus. Les 4 cm de vide laissent passer le rail du guide. Ses deux rainures prolongent celles du guide d’angle.` },
  { id: 'panneau-droite', label: 'Rallonge de droite', group: 'Rallonges', info: `Panneau mélaminé de ${PANEL} mm, pile au ras de la scie.` },
  { id: 'traverses', label: 'Traverses', group: 'Rallonges', info: 'Chevrons sur chant, sous les panneaux. Elles les gardent plats, et reposent sur les points de niveau.' },
  { id: 'niveau', label: 'Réglages des rallonges', group: 'Rallonges', info: 'Une tige filetée M8 qui se tourne par-dessous, à la visseuse avec une douille de 13, ou à la clé. Deux écrous bloqués l’un contre l’autre font la tête ; un écrou frein, au-dessus de la poutre, l’empêche de redescendre. Elle se visse dans un insert de la traverse : elle pousse et retient, 1,25 mm par tour. Le contre-écrou bloque.' },
  { id: 'vis-panneaux', label: 'Vis des panneaux', group: 'Rallonges', info: `M6 × 75, par-dessous, dans un insert du panneau. Rien ne dépasse dessus.` },
  { id: 'poteaux', label: 'Poteaux', group: 'Châssis', info: `Chevrons de pin de 63 × 70, dégauchis à ${THIN} × ${TALL} mm. Celui de devant à gauche s’arrête sous la scie, pour laisser libre l’accès à l’interrupteur.` },
  { id: 'poutres', label: 'Poutres', group: 'Châssis', info: `Les mêmes chevrons, sur chant (${TALL} mm de haut) : c’est dans ce sens qu’ils plient le moins.` },
  { id: 'boulons', label: 'Tiges du châssis', group: 'Châssis', info: 'Tige filetée M8 coupée à 150 mm, avec une rondelle et un écrou à chaque bout. Deux par croisement, décalées. Aucune vis à bois : tout se démonte et se resserre.' },
  { id: 'pieds', label: 'Pieds réglables', group: 'Châssis', info: 'Un par poteau : le châssis pose partout, même si le sol n’est pas plat.' },
  { id: 'gabarits', label: 'Gabarits de perçage', group: 'Gabarits', info: `Contreplaqué de ${PLY} mm, au laser. Un U qui s’emboîte au bout du chevron ; le critérium passe dans les croix et marque les deux trous en diagonale, des deux côtés. Le fond se retire pour les croisements au milieu d’une pièce. Posés ici sur la table, à leur taille ; plan et mode d’emploi dans la page Gabarits.` },
  { id: 'planches', label: 'Planches de la scie', group: 'Scie', info: 'Deux chevrons à plat. Les réglages de la scie tournent dedans ; entre les deux, la sciure tombe.' },
  { id: 'pieds-scie', label: 'Réglages de la scie', group: 'Scie', info: 'Un par coin : une tige filetée M8 qui se tourne par-dessous, à la visseuse avec une douille de 13, ou à la clé, 1,25 mm par tour. Elle tourne sur place dans la planche et se visse dans un manchon tenu sous la patte de la scie : elle la monte, la descend et la retient. Le trou de la patte est estimé : mesure le tien.' },
  { id: 'scie', label: 'Scie Bosch GTS 10 J', group: 'Scie', info: `Plateau de ${SAW.width} × ${SAW.depth} mm et ${SAW.height} mm de haut, d’après la fiche de la version récente. Le reste de la forme est estimé : mesure la tienne.` },
  { id: 'guide', label: 'Guide et rails d’origine', group: 'Scie', info: `Le guide de la scie ne change pas. Il va jusqu’à ${SAW.capacity} mm de la lame sur l’ancienne version : la rallonge soutient plus loin, mais ne guide pas. Ses rails, devant et derrière, sont estimés.` },
  { id: 'lame', label: 'Lame, couteau et protecteur', group: 'Scie', info: 'Lame de 254 mm. Le couteau diviseur, derrière elle, empêche la planche de se refermer dessus : il reste toujours en place, comme le protecteur.' },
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
  steel: material('acier'),
  brass: material('laiton'),
  nylon: new THREE.MeshStandardMaterial({ color: 0x2b5fa8, roughness: 0.6 }),
  thread: new THREE.MeshStandardMaterial({ color: 0x9a9ea3, metalness: 0.9, roughness: 0.38 }),
  red: new THREE.MeshStandardMaterial({ color: 0xc02a1d, roughness: 0.5 }),
  clear: new THREE.MeshStandardMaterial({ color: 0xffb27a, roughness: 0.2, transparent: true, opacity: 0.35, depthWrite: false }),
  ply: underInk(new THREE.MeshStandardMaterial({ color: 0xc78a45, roughness: 0.8, side: THREE.DoubleSide })),
  panel: underInk(new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.35 })),
}
let pine: THREE.Material | undefined

/** Boîte extrudée le long de z, avec ses arêtes noires ; `grooves` : rainures de dessus. */
const block = (from: P3, to: P3, m: THREE.Material, grooves: { at: number[]; width: number; depth: number } | null = null) => {
  const [w, h, d] = to.map((v, i) => v - from[i])
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, h)]
  for (const g of [...(grooves?.at ?? [])].sort((a, b) => b - a)) {
    const [a, b, y] = [g + grooves!.width / 2 - from[0], g - grooves!.width / 2 - from[0], h - grooves!.depth]
    pts.push(new THREE.Vector2(a, h), new THREE.Vector2(a, y), new THREE.Vector2(b, y), new THREE.Vector2(b, h))
  }
  pts.push(new THREE.Vector2(0, h))
  const shape = new THREE.Shape(pts)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false })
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
const box = ([from, to]: [P3, P3], m: THREE.Material) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...(to.map((v, i) => v - from[i]) as P3)), m)
  mesh.position.set(...(to.map((v, i) => (v + from[i]) / 2) as P3))
  return mesh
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
const HEX = { M6: 5 / Math.cos(Math.PI / 6), M8: 6.5 / Math.cos(Math.PI / 6) }

/** Toute la table, pour une implantation donnée. */
export const createMachine = (l: Layout) => {
  pine ??= underInk(woodMaterials().face)
  const group = new THREE.Group()
  const meshes: THREE.Mesh[] = []
  const put = (part: string, key: string, label: string, o: THREE.Object3D) => {
    const unit: Unit = { key, label }
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return
      const see = (c.material as THREE.Material).transparent
      c.castShadow = !see
      c.receiveShadow = true
      Object.assign(c.userData, { part: PARTS.find((p) => p.id === part), unit })
      meshes.push(c)
    })
    group.add(o)
  }

  // ---- bois ----
  l.pieces.forEach((p: Piece, i) => {
    const panel = p.stock === 'panneau'
    const size = p.to.map((v, a) => v - p.from[a])
    const label = panel ? `${p.name} : ${size[0]} × ${size[2]} mm` : `${p.name} : ${THIN} × ${TALL}, ${Math.round(Math.max(...size))} mm`
    put(p.part, `bois-${i}`, label, block(p.from, p.to, panel ? M.panel : pine!, p.part === 'panneau-sortie' ? SAW.grooves : null))
  })

  // ---- boulons : tête en y = 0, tige vers y ----
  const ids = { Châssis: 'boulons', 'Planches de la scie': 'boulons', Scie: 'pieds-scie', Niveau: 'niveau', Panneaux: 'vis-panneaux' } as const
  l.bolts.forEach((b, i) => {
    const o = new THREE.Group()
    const r = b.size === 'M8' ? 4 : 3
    const washer = (y: number) => o.add(rod(r * 2.1, WASHER, y, M.steel))
    const nut = (y: number) => o.add(rod(HEX[b.size], NUT[b.size], y, M.steel, 6))
    const stud = b.head === 'écrou'
    const at = thread(r, b.length)
    at.position.y = -b.over
    o.add(at)
    if (b.head === 'écrou') {
      washer(-WASHER)
      nut(-WASHER - NUT.M8)
      washer(b.grip)
      nut(b.grip + WASHER)
    } else if (b.head === 'réglage') {
      const wood = b.use === 'Niveau' ? TALL : THIN
      washer(-WASHER)
      nut(-WASHER - NUT.M8 + 0.2)
      nut(-WASHER - 2 * NUT.M8)
      washer(wood)
      o.add(rod(HEX.M8, LOCKNUT - 2, wood + WASHER, M.steel, 6), rod(6, 2, wood + WASHER + LOCKNUT - 2, M.nylon))
      if (b.use === 'Niveau') {
        washer(b.grip - WASHER)
        nut(b.grip - WASHER - NUT.M8)
      } else {
        // le manchon, puis le petit boulon qui le tient à la patte
        const foot = b.grip + SAW_ROD.sleeve + WASHER
        o.add(rod(HEX.M8, SAW_ROD.sleeve, b.grip, M.brass, 6))
        washer(foot - WASHER)
        washer(foot + SAW_ROD.foot)
        o.add(rod(HEX.M8, 5.3, foot + SAW_ROD.foot + WASHER, M.steel, 6))
      }
    } else {
      o.add(rod(HEX[b.size], r * 1.33, -r * 1.33, M.steel, 6), rod(6, WASHER, 0, M.steel))
    }
    fuse(o)
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...b.dir))
    o.position.set(...b.at)
    put(ids[b.use], `boulon-${i}`, `${b.use === 'Niveau' ? 'Réglage de rallonge' : b.use === 'Scie' ? 'Réglage de la scie' : b.use} : ${b.head === 'hexagonale' ? `${b.size} × ${b.length}` : `tige filetée ${b.size}, ${b.length} mm`}`, o)
  })
  l.posts.forEach((p, i) => {
    const o = new THREE.Group()
    o.add(rod(5, FOOT - 8, 8, M.steel, 12), rod(24, 8, 0, M.dark), rod(9.5, 7, 22, M.steel, 6))
    fuse(o)
    o.position.set((p.from[0] + p.to[0]) / 2, l.floor, (p.from[2] + p.to[2]) / 2)
    put('pieds', `pied-${i}`, 'Pied réglable M10', o)
  })

  // ---- gabarits, posés sur la table de sortie ----
  const flat = (line: Point[]) => line.map(([x, y]) => new THREE.Vector2(x, y))
  const sheet = (s: Shape) => {
    const shape = new THREE.Shape(flat(s.outline))
    shape.holes = [...s.holes.map((h) => new THREE.Path(flat(h))), ...s.dots.map(([x, y]) => new THREE.Path().absarc(x, y, 2, 0, 2 * Math.PI, true))]
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: PLY, bevelEnabled: false, curveSegments: 8 }), M.ply)
    inkEdges(mesh, shape, PLY, 8)
    return mesh
  }
  JIGS.forEach((j, i) => {
    const s = partsOf(j)
    const o = new THREE.Group()
    // x le long du chevron, y vers le bas depuis le dos, z en travers
    const [front, rear, back, stop] = [s.front, s.rear, s.back, s.stop].map(sheet)
    front.position.z = -PLY
    rear.position.z = j.between + EASE
    back.rotation.x = Math.PI / 2 // le travers du dos passe sur z
    stop.rotation.y = -Math.PI / 2 // le travers du fond aussi
    o.add(front, rear, back, stop)
    // debout sur ses flancs, le dos dessus, les ronds vers l'avant
    o.rotation.x = Math.PI
    o.position.set(l.right - 420 + i * 100, -DROP + j.cover + 0.1, l.back - 60)
    put('gabarits', `gabarit-${i}`, `Gabarit ${j.model}, ${j.on} : ${j.model === 1 ? 'poutres en largeur' : 'poutres en profondeur'}`, o)
  })

  // ---- la scie ----
  const B = SAW_BOXES
  const saw = new THREE.Group()
  const table = block(B.table[0], B.table[1], M.plate, SAW.grooves)
  put('scie', 'plateau', 'Plateau de la scie', table)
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
  put('scie', 'scie', 'Scie Bosch GTS 10 J', saw)

  const blade = new THREE.Group()
  const { radius, kerf, up } = SAW.blade
  // seule la partie qui dépasse : le reste est caché dans la scie
  const half = Math.acos((radius - up) / radius)
  const cap = new THREE.Shape()
  cap.absarc(0, 0, radius, Math.PI / 2 - half, Math.PI / 2 + half, false)
  cap.closePath()
  const disc = new THREE.Mesh(new THREE.ExtrudeGeometry(cap, { depth: kerf, bevelEnabled: false, curveSegments: 60 }).rotateY(Math.PI / 2), M.steel)
  disc.position.set(-kerf / 2, up - radius + 0.05, 0)
  const knife = new THREE.Shape([[0, 0], [38, 0], [46, 34], [30, 78], [16, 70]].map(([u, v]) => new THREE.Vector2(u, v)))
  const riving = new THREE.Mesh(new THREE.ExtrudeGeometry(knife, { depth: 2.2, bevelEnabled: false }).rotateY(Math.PI / 2), M.steel)
  riving.position.set(-1.1, 0.05, -118)
  blade.add(disc, riving, box([[-14, 26, -150], [-11, 88, 110]], M.clear), box([[11, 26, -150], [14, 88, 110]], M.clear), box([[-14, 88, -150], [14, 91, 110]], M.clear))
  put('lame', 'lame', 'Lame, couteau et protecteur', blade)

  const rails = new THREE.Group()
  rails.add(box([[B.frontRail[0][0], B.frontRail[0][1], B.frontRail[0][2] + 1], B.frontRail[1]], M.alu), box([B.backRail[0], [B.backRail[1][0], B.backRail[1][1], B.backRail[1][2] - 1]], M.alu))
  put('guide', 'rails', 'Rails du guide', rails)
  const fence = new THREE.Group()
  const f = 401.4
  fence.add(box([[f, 1, -345], [f + 42, 62, 345]], M.alu), box([[f - 40, -18, 352], [f + 82, 62, 372]], M.dark), box([[f, -18, 345], [f + 42, 62, 352]], M.dark), box([[f + 8, -70, 372], [f + 34, 20, 382]], M.red))
  put('guide', 'guide', 'Guide', fence)

  const locate = (id: string): THREE.Box3[] => {
    group.updateMatrixWorld(true)
    const units = new Map<string, THREE.Box3>()
    for (const m of meshes) if (m.userData.part?.id === id) units.set(m.userData.unit.key, (units.get(m.userData.unit.key) ?? new THREE.Box3()).union(new THREE.Box3().setFromObject(m)))
    // les boulons d'un même croisement se voient ensemble
    const spots: THREE.Box3[] = []
    for (const b of units.values()) {
      const near = id === 'boulons' && spots.find((s) => s.clone().expandByScalar(60).intersectsBox(b))
      if (near) near.union(b)
      else spots.push(b)
    }
    return spots
  }
  return {
    group,
    meshes,
    meshesOf: (id: string) => meshes.filter((m) => m.userData.part?.id === id),
    locate,
    hide: (parts: Set<string>, units: Set<string>) => {
      for (const m of meshes) m.visible = !parts.has(m.userData.part.id) && !units.has(m.userData.unit.key)
    },
    dispose: () => {
      group.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose()
      })
    },
  }
}
