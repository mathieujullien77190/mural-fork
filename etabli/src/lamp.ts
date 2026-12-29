import * as THREE from 'three'
import { LAMP, PANEL } from './calc/layout.ts'
import { box, paint, pipe, rod } from './shapes.ts'

const M = { black: paint(0x26282b, 0.55), steel: paint(0xb4babf, 0.3, 0.8), light: new THREE.MeshStandardMaterial({ color: 0xfff7e2, emissive: 0xffeec2, emissiveIntensity: 0.9 }) }

/** Lampe à col de cygne, pincée sur le haut du fond. Origine : le haut du panneau, sur sa face ; `to` : vers où part le col, x puis z. */
export const createLamp = (to: number[]): THREE.Group => {
  const o = new THREE.Group()
  const long = Math.hypot(to[0], to[1])
  const [dx, dz] = [to[0] / long, to[1] / long]
  const [z, rise] = [-PANEL / 2, LAMP.rise]
  const neck = LAMP.reach - LAMP.bar
  /** Un point du col : sa distance au pied, sa hauteur. */
  const at = (d: number, y: number): [number, number, number] => [dx * d, y, z + dz * d]
  // la vis de serrage est devant, à la demande de l'utilisateur : elle se dévisse sans passer la main derrière
  o.add(box(M.black, [-18, 0, -PANEL - 8], [18, 9, 34]), box(M.black, [-18, -LAMP.clamp, -PANEL - 8], [18, 0, -PANEL]), box(M.black, [-18, -LAMP.clamp, 26], [18, 0, 34]))
  o.add(rod(M.steel, 5, [0, -22, LAMP.front - 8], [0, -22, 0]), rod(M.black, 11, [0, -22, LAMP.front], [0, -22, LAMP.front - 10]))
  o.add(rod(M.black, 7, [0, 9, z], [0, rise * 0.5, z]), pipe(M.black, 6, [at(0, rise * 0.48), at(6, rise * 0.75), at(neck * 0.35, rise * 0.98), at(neck * 0.75, rise + 8), at(neck, rise)]))
  const head = new THREE.Group()
  head.add(box(M.black, [-20, -8, 0], [20, 8, LAMP.bar]), box(M.light, [-15, -9.5, 10], [15, -8, LAMP.bar - 10]))
  head.position.set(...at(neck, rise))
  head.rotation.y = Math.atan2(dx, dz)
  o.add(head)
  return o
}
