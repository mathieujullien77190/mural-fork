import * as THREE from 'three'
import { fuse } from '#lib/three'
import { SCREW, type Screw } from './calc/screws.ts'
import { box, paint, rod } from './shapes.ts'

const M = { zinc: paint(0xd8b85a, 0.35, 0.75), hole: paint(0x26282b, 0.7) }

/** Vis à bois, tête fraisée cruciforme, au fond de son creux ; pointe vers -y. */
const one = (long: number): THREE.Object3D[] => {
  const { radius: r, head } = SCREW
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(head, r, 3.5, 16).translate(0, -1.5, 0), M.zinc)
  // la croix, juste au-dessus de la tête
  const cross = [[2.8, 0.55], [0.55, 2.8]].map(([x, z]) => box(M.hole, [-x, 0.25, -z], [x, 0.45, z]))
  return [cone, ...cross, rod(M.zinc, r, [0, -3, 0], [0, -long + 8, 0]), rod(M.zinc, r, [0, -long + 8, 0], [0, -long, 0], 0.3)]
}
/** Toutes les vis d'un cadre, réunies : un objet par matière. */
export const createScrews = (list: Screw[]): THREE.Group => {
  const g = new THREE.Group()
  for (const { at, axis, dir, long } of list) {
    const o = new THREE.Group()
    o.add(...one(long))
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3().setComponent(axis, dir))
    o.position.set(...at).setComponent(axis, at[axis] + dir * SCREW.sunk)
    g.add(o)
  }
  fuse(g)
  return g
}
