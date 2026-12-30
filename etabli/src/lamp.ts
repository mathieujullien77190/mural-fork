import * as THREE from 'three'
import { LAMP, PANEL } from './calc/layout.ts'
import { box, paint, pipe, rod } from './shapes.ts'

const M = { black: paint(0x26282b, 0.55), steel: paint(0xb4babf, 0.3, 0.8), pad: paint(0x4a4d50, 0.95), light: new THREE.MeshStandardMaterial({ color: 0xfff7e2, emissive: 0xffeec2, emissiveIntensity: 0.9 }) }

/** Lampe à col de cygne et pince à ressort, pincée sur le haut du fond, d'après les photos de sa fiche. Origine : le haut du panneau, sur sa face ; `to` : vers où part le col, x puis z. */
export const createLamp = (to: number[]): THREE.Group => {
  const o = new THREE.Group()
  const long = Math.hypot(to[0], to[1])
  const [dx, dz] = [to[0] / long, to[1] / long]
  const { rise, reach, ring, clamp, front } = LAMP
  const middle = -PANEL / 2
  // deux mors, leurs patins de caoutchouc contre le panneau, et les poignées qui s'écartent au-dessus : on les serre pour ouvrir
  for (const k of [-1, 1]) {
    const face = middle + (k * PANEL) / 2
    const [near, far] = [face + k * 4, middle + k * (PANEL / 2 + front)]
    o.add(box(M.pad, [-14, -clamp, Math.min(face, near)], [14, -clamp + 16, Math.max(face, near)]))
    const jaw = new THREE.Shape([[near, -clamp], [near + k * 3, -clamp], [near + k * 6, 14], [far, 48], [far - k * 3, 48], [near + k * 3, 16]].map(([a, b]) => new THREE.Vector2(-a, b)))
    const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(jaw, { depth: 28, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-14, 0, 0), M.black)
    o.add(plate)
  }
  o.add(rod(M.steel, 4, [-16, 10, middle], [16, 10, middle]))
  /** Un point du col : sa distance au panneau, sa hauteur. Il part à plat du mors de devant, puis monte. */
  const at = (d: number, y: number): [number, number, number] => [dx * d, y, dz * d]
  const head = at(reach, rise - 36)
  o.add(pipe(M.black, 5, [[0, 12, 8], [0, 14, 40], at(82, 70), at(100, 190), at(125, 320), at(210, rise), at(300, rise - 8), head]))
  const crown = new THREE.Group()
  const flat = new THREE.Shape().absarc(0, 0, ring, 0, 2 * Math.PI, false) as THREE.Shape
  flat.holes.push(new THREE.Path().absarc(0, 0, ring * 0.5, 0, 2 * Math.PI, true) as THREE.Path)
  const slab = (m: THREE.Material, from: number, deep: number) => {
    const q = new THREE.Mesh(new THREE.ExtrudeGeometry(flat, { depth: deep, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2), m)
    q.position.y = from
    crown.add(q)
  }
  slab(M.black, 0, 14)
  slab(M.light, -2, 2)
  crown.position.set(...at(reach + ring, rise - 46))
  o.add(crown)
  return o
}
