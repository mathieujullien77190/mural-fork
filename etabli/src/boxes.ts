import * as THREE from 'three'
import { fuse, inkEdges, plywood, quality } from '#lib/three'
import { BOX, CASE, PENCIL, PENCILS, platesOf, type Panel, type Point, type Tray } from './calc/boxes.ts'
import { box, paint, rod } from './shapes.ts'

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
/** Les crayons, mine en haut. Même origine que leur boîte. */
export const createPencils = (high: number): THREE.Group => {
  const g = new THREE.Group()
  for (const { foot, rim, color } of PENCILS) {
    const start = new THREE.Vector3(foot[0], BOX.wall + 1, foot[1])
    const way = new THREE.Vector3(rim[0], high, rim[1]).sub(start).normalize()
    const at = (d: number) => start.clone().addScaledVector(way, d).toArray()
    const [body, tip, end] = [PENCIL.long - 20, PENCIL.long - 5, PENCIL.long]
    g.add(rod(paint(color, 0.45), PENCIL.radius, at(0), at(body)), rod(bare, PENCIL.radius, at(body), at(tip), 1), rod(paint(0x2b2b2d, 0.6), 1, at(tip), at(end), 0.3))
  }
  return g
}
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
