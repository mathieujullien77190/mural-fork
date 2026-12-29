import * as THREE from 'three'
import { inkEdges, plywood } from '#lib/three'
import { BOX, PENCIL, PENCILS, platesOf, type Panel, type Point, type Tray } from './calc/boxes.ts'
import { paint, rod } from './shapes.ts'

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
