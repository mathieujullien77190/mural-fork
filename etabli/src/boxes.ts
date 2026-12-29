import * as THREE from 'three'
import { fuse, inkEdges, plywood, quality } from '#lib/three'
import { BOX, CASE, CHARGER, GUN, LEVEL, platesOf, type Panel, type Point, type Tray } from './calc/boxes.ts'
import { box, paint, rod, slab, type Side } from './shapes.ts'

const ring = (points: Point[]) => points.map(([x, y]) => new THREE.Vector2(x, y))
const place = (o: THREE.Object3D, p: Panel) => {
  const [u, v] = [new THREE.Vector3(...p.u), new THREE.Vector3(...p.v)]
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, u.clone().cross(v)))
  o.position.set(...p.at)
}
const plate = (p: Panel): THREE.Mesh => {
  const shape = new THREE.Shape(ring(p.outline))
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: BOX.wall, bevelEnabled: false }), plywood(BOX.wall))
  place(mesh, p)
  inkEdges(mesh, shape, BOX.wall, 1)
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
    box(D.yellow, [-36, top - 104, foot], [36, top - 6, foot + 14]),
    box(D.yellow, [-37.5, top - 108, foot + 14], [37.5, top - 2, reach - 16]),
    box(D.black, [-37.5, top - 108, reach - 16], [37.5, top - 2, reach]),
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
