import * as THREE from 'three'
import type { Vec } from '#lib/hardware'
import { underInk } from '#lib/three'

export const of = (...o: THREE.Object3D[]) => new THREE.Group().add(...o)
export const paint = (color: number, roughness = 0.6, metalness = 0) => underInk(new THREE.MeshStandardMaterial({ color, roughness, metalness }))
export const box = (m: THREE.Material, from: readonly number[], to: readonly number[]) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2]), m)
  mesh.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2)
  return mesh
}
/** Cylindre d'un point à un autre. */
export const rod = (m: THREE.Material, r: number, from: Vec, to: Vec, tip = r) => {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)]
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(tip, r, a.distanceTo(b), 32), m)
  mesh.position.copy(a).lerp(b, 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize())
  return mesh
}
