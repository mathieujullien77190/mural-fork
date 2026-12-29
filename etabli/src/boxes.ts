import * as THREE from 'three'
import { inkEdges, plywood } from '#lib/three'
import { BOX, platesOf, type Plate, type Point, type Tray } from './calc/boxes.ts'

const ring = (points: Point[]) => points.map(([x, y]) => new THREE.Vector2(x, y))
const plate = (p: Plate): THREE.Mesh => {
  const shape = new THREE.Shape(ring(p.outline))
  shape.holes = p.holes.map((h) => new THREE.Path(ring(h)))
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: BOX.wall, bevelEnabled: false }), plywood(BOX.wall))
  const [u, v] = [new THREE.Vector3(...p.u), new THREE.Vector3(...p.v)]
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, u.clone().cross(v)))
  mesh.position.set(...p.at)
  inkEdges(mesh, shape, BOX.wall, 1)
  return mesh
}
/** Boîte à crans et son crochet. Origine : à gauche, en bas, contre le fond. */
export const createTray = (t: Tray): THREE.Group => new THREE.Group().add(...platesOf(t).map(plate))
