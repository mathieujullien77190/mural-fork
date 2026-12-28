import * as THREE from 'three'
import { fuse, inkEdges, material, quality, underInk, woodMaterials } from '#lib/three'
import { DROP, FOOT, NUT, PANEL, PLAY, SAW, SAW_BOXES, WASHER, type Layout, type P3, type Piece } from './calc/layout.ts'

export interface Part {
  id: string
  label: string
  group: 'Rallonges' | 'Châssis' | 'Scie'
  info: string
}
export const PARTS: Part[] = [
  { id: 'panneau-sortie', label: 'Table de sortie', group: 'Rallonges', info: `Panneau mélaminé de ${PANEL} mm, derrière la lame. Posé ${String(DROP).replace('.', ',')} mm plus bas que la scie, exprès : la planche ne bute pas dessus. Ses deux rainures prolongent celles du guide d’angle.` },
  { id: 'panneau-droite', label: 'Rallonge de droite', group: 'Rallonges', info: `Panneau mélaminé de ${PANEL} mm, pile au ras de la scie.` },
  { id: 'traverses', label: 'Traverses', group: 'Rallonges', info: 'Tasseaux de 45 × 70 sur chant, sous les panneaux. Elles les gardent plats, et reposent sur les points de niveau.' },
  { id: 'niveau', label: 'Points de niveau', group: 'Rallonges', info: `Boulon M8 × 200 et trois écrous. Celui du haut serre le boulon dans la traverse. Celui du milieu, posé sur la poutre, monte ou descend la rallonge : 1,25 mm par tour. Celui du bas bloque. Il y a ${PLAY} mm de vide pour passer la clé.` },
  { id: 'vis-panneaux', label: 'Vis des panneaux', group: 'Rallonges', info: 'M6 × 80, par-dessous, dans un insert vissé dans le panneau. Rien ne dépasse dessus.' },
  { id: 'poteaux', label: 'Poteaux', group: 'Châssis', info: 'Bois raboté de 70 × 70. Celui de devant à gauche s’arrête sous la scie, pour laisser libre l’accès à l’interrupteur.' },
  { id: 'poutres', label: 'Poutres', group: 'Châssis', info: 'Bois raboté de 45 × 95, sur chant : c’est dans ce sens qu’il plie le moins.' },
  { id: 'boulons', label: 'Boulons du châssis', group: 'Châssis', info: 'M8 traversants, deux par croisement, décalés. Aucune vis à bois : tout se démonte et se resserre.' },
  { id: 'pieds', label: 'Pieds réglables', group: 'Châssis', info: 'Un par poteau : le châssis pose partout, même si le sol n’est pas plat.' },
  { id: 'planches', label: 'Planches de la scie', group: 'Scie', info: 'Deux planches de 45 × 95 à plat. La scie est boulonnée dessus ; entre les deux, la sciure tombe.' },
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
  red: new THREE.MeshStandardMaterial({ color: 0xc02a1d, roughness: 0.5 }),
  clear: new THREE.MeshStandardMaterial({ color: 0xffb27a, roughness: 0.2, transparent: true, opacity: 0.35, depthWrite: false }),
  panel: underInk(new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.35 })),
  board: underInk(new THREE.MeshStandardMaterial({ color: 0xc99a5b, roughness: 0.8 })),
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
    const label = panel ? `${p.name} : ${size[0]} × ${size[2]} mm` : `${p.name} : ${p.stock}, ${Math.round(Math.max(...size))} mm`
    put(p.part, `bois-${i}`, label, block(p.from, p.to, panel ? M.panel : pine!, p.part === 'panneau-sortie' ? SAW.grooves : null))
  })

  // ---- boulons : tête en y = 0, tige vers y ----
  const ids = { Châssis: 'boulons', 'Planches de la scie': 'boulons', Scie: 'boulons', Niveau: 'niveau', Panneaux: 'vis-panneaux' } as const
  l.bolts.forEach((b, i) => {
    const o = new THREE.Group()
    const r = b.size === 'M8' ? 4 : 3
    const washer = (y: number) => o.add(rod(r * 2.1, WASHER, y, M.steel))
    const nut = (y: number) => o.add(rod(HEX[b.size], NUT[b.size], y, M.steel, 6))
    o.add(rod(r, b.length, 0, M.steel, 12))
    if (b.head === 'hexagonale') o.add(rod(HEX[b.size], r * 1.33, -r * 1.33, M.steel, 6))
    else {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 6, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.45, 1).rotateX(Math.PI), M.steel)
      o.add(dome)
    }
    if (b.use === 'Niveau') {
      const under = b.at[1] - b.through[0].from[1] // sous la traverse
      const beam = b.at[1] - b.through[1].to[1] // sur la poutre
      washer(under)
      nut(under + WASHER)
      washer(beam - WASHER)
      nut(beam - WASHER - NUT.M8)
    }
    if (b.use === 'Panneaux') washer(0)
    else {
      washer(b.grip)
      nut(b.grip + WASHER)
    }
    fuse(o)
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...b.dir))
    o.position.set(...b.at)
    put(ids[b.use], `boulon-${i}`, `${b.use === 'Niveau' ? 'Point de niveau' : b.use} : ${b.size} × ${b.length}`, o)
  })
  l.posts.forEach((p, i) => {
    const o = new THREE.Group()
    o.add(rod(5, FOOT - 8, 8, M.steel, 12), rod(24, 8, 0, M.dark), rod(9.5, 7, 22, M.steel, 6))
    fuse(o)
    o.position.set((p.from[0] + p.to[0]) / 2, l.floor, (p.from[2] + p.to[2]) / 2)
    put('pieds', `pied-${i}`, 'Pied réglable M10', o)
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

  // ---- planche d'essai : 60 × 120 cm, en cours de coupe ----
  const board = new THREE.Group()
  const thick = 18
  board.add(
    block([kerf / 2, 0.1, -700], [400 + kerf / 2, thick, 500], M.board),
    block([-200 + kerf / 2, 0.1, -700], [-kerf / 2, thick, 500], M.board),
  )
  board.traverse((o) => {
    o.castShadow = o.receiveShadow = o instanceof THREE.Mesh
  })
  board.visible = false
  group.add(board)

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
    board,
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
