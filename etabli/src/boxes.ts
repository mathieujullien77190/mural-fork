import * as THREE from 'three'
import { canvasTexture, fuse, inkEdges, plywood, quality } from '#lib/three'
import { BOX, CASE, CHARGER, CUTTERS, GUN, LEVEL, PENCIL, PENCILS, platesOf, type Panel, type Point, type Tray } from './calc/boxes.ts'
import { binPlates, letters, RACK, roomOf, WRENCHES, type Bin } from './calc/organizer.ts'
import { box, paint, rod, slab, type Side } from './shapes.ts'

const ring = (points: Point[]) => points.map(([x, y]) => new THREE.Vector2(x, y))
const place = (o: THREE.Object3D, p: Panel) => {
  const [u, v] = [new THREE.Vector3(...p.u), new THREE.Vector3(...p.v)]
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, u.clone().cross(v)))
  o.position.set(...p.at)
}
const plate = (p: Panel): THREE.Mesh => {
  const shape = new THREE.Shape(ring(p.outline))
  if (p.hole) shape.holes.push(new THREE.Path().absellipse(...p.hole.at, ...p.hole.half, 0, 2 * Math.PI, true) as THREE.Path)
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: BOX.wall, bevelEnabled: false, curveSegments: p.hole ? 16 : 1 }), plywood(BOX.wall))
  place(mesh, p)
  inkEdges(mesh, shape, BOX.wall, p.hole ? 16 : 1)
  return mesh
}
/** Boîte à crans et son crochet. Origine : à gauche, en bas, contre le fond. */
export const createTray = (t: Tray): THREE.Group => new THREE.Group().add(...platesOf(t).map(plate))
const bare = paint(0xe2bd86, 0.8)
const steel = paint(0x8d9398, 0.35, 0.8)
/** L'étui à mèches et une mèche par diamètre et par lot. Origine : son coin, à gauche, en bas, derrière. */
export const createCase = (): THREE.Group => {
  const { wide: w, deep: d, high: h, cols, rows } = CASE
  const T = BOX.wall
  const wood = plywood(T)
  const g = new THREE.Group()
  const top = new THREE.Shape(ring([[T, T], [w - T, T], [w - T, d - T], [T, d - T]]))
  top.holes = rows.flatMap(([size, z]) => cols.map((x) => new THREE.Path().absarc(x, z, size / 2 + 0.2, 0, 2 * Math.PI, true)))
  const lid = new THREE.Mesh(new THREE.ExtrudeGeometry(top, { depth: T, bevelEnabled: false, curveSegments: quality.small ? 3 : 6 }), wood)
  // y de la planche vers soi, son épaisseur vers le bas
  lid.rotation.x = Math.PI / 2
  lid.position.y = h
  g.add(lid)
  const board = (wide: number, x: number, z: number, turn: number) => {
    const shape = new THREE.Shape(ring([[0, 0], [wide, 0], [wide, h], [0, h]]))
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false }), wood)
    mesh.rotation.y = turn
    mesh.position.set(x, 0, z)
    inkEdges(mesh, shape, T, 1)
    g.add(mesh)
  }
  board(w, 0, 0, 0)
  board(w, 0, d - T, 0)
  board(d - 2 * T, 0, d - T, Math.PI / 2)
  board(d - 2 * T, w - T, d - T, Math.PI / 2)
  g.add(box(bare, [T, 0, T], [w - T, T, d - T]))
  // le contreplaqué a deux matières : seules les mèches se fondent en un objet
  const bits = new THREE.Group()
  for (const [size, z, long] of rows) for (const x of [cols[1], cols[4], cols[7]]) bits.add(rod(steel, size / 2, [x, T, z], [x, T + long - size / 2, z]), rod(steel, size / 2, [x, T + long - size / 2, z], [x, T + long, z], 0.2))
  fuse(bits)
  return g.add(bits)
}

const D = { yellow: paint(0xf2b705, 0.5), black: paint(0x26282b, 0.7), silver: paint(0xb4b9bd, 0.35, 0.7) }
const side = (points: Side[]) => new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)))
/** Perceuse ou visseuse DeWalt debout sur sa batterie, le nez vers soi, forme d'après les photos de la fiche. Origine : dessous, au milieu, l'arrière du corps. */
export const createGun = (kind: 'drill' | 'driver'): THREE.Group => {
  const { long, reach } = GUN[kind]
  const [c, w] = [GUN.axis, GUN.body / 2]
  // dessinée le nez en bas, puis relevée
  const g = new THREE.Group()
  const ring = (m: THREE.Material, from: number, to: number, r: number, tip = r) => rod(m, r, [0, from, c], [0, to, c], tip)
  const neck = kind === 'drill' ? 118 : 56 // là où le corps commence
  if (kind === 'drill') g.add(ring(D.silver, 0, 18, 11, 21), ring(D.black, 18, 62, 21.5), ring(D.black, 62, 112, 28), ring(D.yellow, 112, neck, 30))
  else g.add(ring(D.black, 0, 22, 11), ring(D.silver, 22, neck, 20, 30))
  const [foot, top] = [reach - 52, long - 20]
  g.add(
    slab(D.yellow, side([[4, neck], [2 * c, neck], [2 * c, top - 6], [2 * c - 12, long - 4], [12, long - 4], [4, top]]), -w, w),
    box(D.black, [-w + 8, long - 4, 14], [w - 8, long, 2 * c - 14]),
    // la poignée part du corps et penche un peu vers le nez
    slab(D.black, side([[2 * c, top - 52], [2 * c, top - 8], [foot, top - 22], [foot, top - 62]]), -18, 18),
    box(D.black, [-9, top - 66, 2 * c + 2], [9, top - 50, 2 * c + 32]),
    box(D.yellow, [-38, top - 108, foot], [38, top - 6, foot + 14]),
    box(D.yellow, [-40, top - 112, foot + 14], [40, top - 2, reach - 16]),
    box(D.black, [-40, top - 112, reach - 16], [40, top - 2, reach]),
  )
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0)))
  g.position.set(0, reach, long)
  return new THREE.Group().add(g)
}
/** Chargeur, une batterie clipsée dessus. Origine : dessous, au milieu, derrière. */
export const createCharger = (): THREE.Group => {
  const { wide, deep, high, hump, battery: b } = CHARGER
  const [w, z] = [wide / 2, deep - b.long - 2]
  return new THREE.Group().add(
    slab(D.black, side([[0, 0], [deep, 0], [deep, high - 12], [deep - 14, high], [z - 4, high], [z - 10, hump], [6, hump], [0, hump - 8]]), -w, w),
    box(D.yellow, [-w + 14, hump, 10], [w - 14, hump + 0.8, z - 14]),
    box(D.black, [-b.wide / 2, high, z], [b.wide / 2, high + 16, z + b.long]),
    box(D.yellow, [-b.wide / 2, high + 16, z], [b.wide / 2, high + b.high, z + b.long]),
  )
}
const L = { blue: paint(0x1f55a5, 0.5), glass: paint(0x2f8f5a, 0.2) }
/** Niveau laser à croix, forme supposée. Même origine. */
export const createLevel = (): THREE.Group => {
  const [w, h, d] = [LEVEL.wide / 2, LEVEL.high, LEVEL.deep]
  return new THREE.Group().add(
    slab(D.black, side([[0, 0], [d, 0], [d, h - 34], [d - 30, h], [0, h]]), -w, w),
    ...[-1, 1].map((k) => box(L.blue, [Math.min(k * w, k * (w + 1)), 14, 12], [Math.max(k * w, k * (w + 1)), h - 40, d - 14])),
    box(L.glass, [-12, h - 62, d], [12, h - 38, d + 0.8]),
  )
}
/** Chant brûlé par le laser, comme sur ses photos. */
const burnt = paint(0x35271c, 0.9)
/** Planches réunies : un objet pour les faces, un pour les chants. Il y en a trop pour les garder une par une. */
export const createCut = (list: Panel[]): THREE.Group => {
  const g = new THREE.Group()
  const face = plywood(BOX.wall)[0]
  for (const p of list) {
    const whole = new THREE.ExtrudeGeometry(new THREE.Shape(ring(p.outline)), { depth: BOX.wall, bevelEnabled: false })
    for (const { start, count, materialIndex } of whole.groups) {
      const part = new THREE.BufferGeometry()
      for (const [name, a] of Object.entries(whole.attributes)) part.setAttribute(name, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize))
      const mesh = new THREE.Mesh(part, materialIndex ? burnt : face)
      place(mesh, p)
      g.add(mesh)
    }
    whole.dispose()
  }
  fuse(g)
  return g
}
/** Une boîte du tiroir, son nom gravé dans le dos, côté intérieur. Origine : à gauche, sous les murs, derrière. */
export const createBox = (b: Bin): THREE.Group => {
  const g = createCut(binPlates(b))
  const [wide] = roomOf(b)
  const size = letters(b.name, wide + 2 * BOX.wall)
  const [w, h] = [wide - 8, size * 1.4]
  const [W, H] = [1024, Math.round((1024 * h) / w)]
  const map = canvasTexture(W, H, (c) => {
    c.fillStyle = '#3a2a1c'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `600 ${(size / h) * H}px system-ui, sans-serif`
    c.fillText(b.name, W / 2, H / 2)
  })
  const text = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9 }))
  text.position.set(wide / 2 + BOX.wall, (b.floors * RACK.low) / 2, BOX.wall + 0.3)
  return g.add(text)
}
/** Forme à plat, vue de dessus : [x, vers soi] ; de `y0` à `y1`. */
const flat = (m: THREE.Material, points: Point[], y0: number, y1: number, holes: [number, number, number][] = []) => {
  const shape = new THREE.Shape(ring(points))
  shape.holes = holes.map(([x, z, r]) => new THREE.Path().absarc(x, z, r, 0, 2 * Math.PI, true))
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false }), m)
  mesh.rotation.x = Math.PI / 2
  mesh.position.y = y1
  return mesh
}
const C = { orange: paint(0xe8622a, 0.6), red: paint(0xc3222b, 0.5), grey: paint(0x8f9296, 0.6) }
/** Ses trois cutters, d'après sa photo, debout, lame rentrée, le nez en bas. Origine : le coin intérieur de la boîte, à gauche, en bas, derrière. */
export const createCutters = (): THREE.Group => {
  const g = new THREE.Group()
  const at = ({ at: x }: { at: number }, ...list: THREE.Object3D[]) => {
    const one = new THREE.Group().add(...list)
    one.position.set(-x, 0, 3)
    g.add(one)
  }
  const { fatmax: f, stanley: s, orange: o } = CUTTERS
  const [a, b, c] = [f, s, o].map((k) => k.wide / 2)
  at(f,
    flat(D.black, [[-a + 8, 0], [a - 8, 0], [a - 2, 30], [a - 3, 150], [a, f.long - 14], [a - 10, f.long], [-a + 10, f.long], [-a, f.long - 14], [-a + 3, 150], [-a + 2, 30]], 0, f.high - 6),
    flat(D.yellow, [[-a + 9, 4], [a - 9, 4], [a - 5, 30], [a - 6, 92], [-a + 6, 92], [-a + 5, 30]], f.high - 6, f.high),
    flat(steel, [[-11, -3], [11, -3], [11, 0], [-11, 0]], 8, 20),
    flat(D.black, [[-8, 100], [8, 100], [8, 140], [-8, 140]], f.high - 6, f.high),
  )
  at(s,
    flat(D.black, [[-b + 10, 0], [b - 8, 0], [b, 26], [b - 5, 100], [b, s.long - 10], [b - 10, s.long], [-b + 4, s.long], [-b, 120], [-b + 6, 60], [-b, 26]], 0, s.high - 5),
    flat(D.yellow, [[-b + 11, 6], [b - 9, 6], [b - 4, 28], [b - 9, 100], [b - 5, s.long - 12], [-b + 7, s.long - 8], [-b + 4, 120], [-b + 10, 60], [-b + 4, 28]], s.high - 5, s.high),
    rod(C.red, 6, [2, s.high, 24], [2, s.high + 2, 24]),
  )
  at(o,
    flat(D.black, [[-c, 34], [c, 34], [c, o.long - 8], [c - 8, o.long], [-c + 8, o.long], [-c, o.long - 8]], 0, o.high - 5),
    flat(steel, [[-13, 0], [13, 0], [13, 34], [-13, 34]], 5, 15),
    ...[-1, 1].map((k) => flat(C.orange, [[k * c, 36], [k * (c - 6), 36], [k * (c - 6), o.long - 14], [k * c, o.long - 14]], o.high - 5, o.high)),
    flat(D.black, [[-7, 62], [7, 62], [7, 92], [-7, 92]], o.high - 5, o.high),
  )
  // dessinés à plat, puis relevés, le dessus vers soi
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)))
  return new THREE.Group().add(g)
}
const LEAD = paint(0x2b2b2d, 0.6)
/** Les crayons, mine en haut. Origine : le coin de leur boîte. */
export const createPencils = (high: number): THREE.Group => {
  const g = new THREE.Group()
  for (const { foot, rim, color } of PENCILS) {
    const start = new THREE.Vector3(foot[0], BOX.wall + PENCIL.radius, foot[1])
    const way = new THREE.Vector3(rim[0], high, rim[1]).sub(start).normalize()
    const at = (d: number) => start.clone().addScaledVector(way, d).toArray()
    const [body, tip, end] = [PENCIL.long - 20, PENCIL.long - 5, PENCIL.long]
    g.add(rod(paint(color, 0.45), PENCIL.radius, at(0), at(body)), rod(bare, PENCIL.radius, at(body), at(tip), 1), rod(LEAD, 1, at(tip), at(end), 0.3))
  }
  return g
}
/** Son jeu de clés plates dans son support, couché, la plus longue derrière. Origine : dessous, au milieu. */
export const createWrenches = (): THREE.Group => {
  const { pitch, sizes, holder: h } = WRENCHES
  const g = new THREE.Group()
  const [mid, z0] = [0, 12 - h.wide / 2]
  const spread = (sizes.length - 1) * pitch
  // le support, plus long du côté de la grande clé
  const body = (grow: number): Point[] => [[mid - h.long[0] / 2 - grow, z0 - 10], [mid + h.long[0] / 2 + grow, z0 - 10], [mid + h.long[1] / 2 + grow, z0 - 10 + h.wide - 6], [mid - h.long[1] / 2 - grow, z0 - 10 + h.wide - 6]]
  g.add(flat(D.black, body(0), 0, h.high - 6), flat(C.grey, body(-3), h.high - 6, h.high - 4))
  sizes.forEach(([small, big, long], i) => {
    const z = z0 + 2 + (spread * i) / (sizes.length - 1)
    // sur la tranche, comme sur la photo : une tige, et un bout plat de chaque côté
    const [w, y] = [small * 0.13 + 1.6, 14]
    g.add(box(steel, [mid - long / 2 + big, y - small * 0.3, z - w], [mid + long / 2 - small, y + small * 0.3, z + w]))
    for (const [end, size] of [[-1, big], [1, small]] as const) {
      const [p, q] = [mid + (end * long) / 2, mid + end * (long / 2 - size * 1.7)]
      g.add(box(steel, [Math.min(p, q), Math.max(1, y - size * 0.95), z - w - 0.8], [Math.max(p, q), Math.max(1, y - size * 0.95) + size * 1.9, z + w + 0.8]))
    }
  })
  return g
}
