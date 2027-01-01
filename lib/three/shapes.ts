import * as THREE from 'three'
import { inkEdges, underInk } from './edges.ts'
import { quality } from './quality.ts'

// Formes simples des machines dessinées : blocs, cylindres, biellettes, tuyaux.

export const paint = (color: number, roughness = 0.6, metalness = 0) => underInk(new THREE.MeshStandardMaterial({ color, roughness, metalness }))
export type XYZ = [x: number, y: number, z: number]
/** Point vu de côté : profondeur, puis hauteur. */
export type Side = [z: number, y: number]
export const round = quality.small ? 20 : 40

export const box = (m: THREE.Material, from: XYZ, to: XYZ) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2]), m)
  mesh.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2)
  return mesh
}
/** Cylindre d'un point à un autre. */
export const rod = (m: THREE.Material, r: number, from: XYZ, to: XYZ, tip = r) => {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)]
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(tip, r, a.distanceTo(b), round), m)
  mesh.position.copy(a).lerp(b, 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize())
  return mesh
}
/** Forme vue de côté, épaisse de `x0` à `x1`. */
export const slab = (m: THREE.Material, shape: THREE.Shape, x0: number, x1: number, ink = true) => {
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false, curveSegments: round / 2 }), m)
  mesh.rotation.y = -Math.PI / 2
  mesh.position.x = x1
  if (ink) inkEdges(mesh, shape, x1 - x0, round / 2)
  return mesh
}
/** Contour d'une biellette : deux ronds et leurs tangentes. */
export const link = (a: Side, ra: number, b: Side, rb: number) => {
  const turn = Math.atan2(b[1] - a[1], b[0] - a[0])
  const lean = Math.acos((ra - rb) / Math.hypot(b[0] - a[0], b[1] - a[1]))
  const s = new THREE.Shape()
  s.absarc(a[0], a[1], ra, turn + lean, turn + 2 * Math.PI - lean, false)
  s.absarc(b[0], b[1], rb, turn - lean, turn + lean, false)
  s.closePath()
  return s
}
export const pipe = (m: THREE.Material, r: number, points: XYZ[]) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 32, r, quality.small ? 8 : 14), m)
export const sides = [-1, 1]
/** Boîte et son double de l'autre côté de la lame, écrite pour la droite. */
export const pair = (m: THREE.Material, from: XYZ, to: XYZ) => sides.map((k) => box(m, [Math.min(k * from[0], k * to[0]), from[1], from[2]], [Math.max(k * from[0], k * to[0]), to[1], to[2]]))
/** Un morceau de machine : son nom, sa forme. */
export interface Chunk { what: string; object: THREE.Group }
export const collect = (name: string) => {
  const out: Chunk[] = []
  const add = (what: string, ...list: THREE.Object3D[]) => {
    const object = new THREE.Group()
    object.add(...list)
    out.push({ what: `${name}, ${what}`, object })
  }
  return { out, add }
}
