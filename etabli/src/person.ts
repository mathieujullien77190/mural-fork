import * as THREE from 'three'
import { fuse } from '#lib/three'
import { box, paint, rod, round, sides, type XYZ } from './shapes.ts'

/** Homme debout devant l'établi, pour l'échelle, à la demande de l'utilisateur. `high` : sa taille ; `front` : du bord des tables au milieu de son corps. */
export const PERSON = { high: 1820, front: 380 }
const M = { skin: paint(0xd9a680, 0.8), hair: paint(0x3b2a20, 0.9), shirt: paint(0x35506b, 0.9), trousers: paint(0x3d4046, 0.9), shoes: paint(0x1f1d1b, 0.7), sole: paint(0xb9b2a6, 0.8) }

/** Mannequin simple, tourné vers l'établi. Hauteurs des articulations en parts de sa taille, proportions courantes. Origine : au sol, entre ses pieds. */
export const createPerson = (): THREE.Group => {
  const H = PERSON.high
  const g = new THREE.Group()
  const ball = (m: THREE.Material, r: number, at: XYZ, scale: XYZ = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, round, round / 2), m)
    mesh.scale.set(...scale)
    mesh.position.set(...at)
    g.add(mesh)
  }
  const limb = (m: THREE.Material, from: XYZ, to: XYZ, r: number, tip: number) => {
    g.add(rod(m, r, from, to, tip))
    ball(m, r, from)
    ball(m, tip, to)
  }
  /** Tronc : un cylindre aplati, plus large que profond. */
  const trunk = (m: THREE.Material, y0: number, y1: number, r0: number, r1: number) => {
    const mesh = rod(m, r0, [0, y0, 0], [0, y1, 0], r1)
    mesh.scale.z = 0.62
    g.add(mesh)
  }
  const [ankle, knee, hip, shoulder, elbow] = [0.045, 0.285, 0.52, 0.81, 0.63].map((k) => k * H)
  for (const k of sides) {
    g.add(box(M.sole, [k * 105 - 46, 0, -185], [k * 105 + 46, 18, 85]), box(M.shoes, [k * 105 - 44, 18, -180], [k * 105 + 44, 62, 82]))
    limb(M.trousers, [k * 105, ankle + 14, 20], [k * 100, knee, 0], 46, 58)
    limb(M.trousers, [k * 100, knee, 0], [k * 88, hip, 0], 58, 82)
    // bras pliés, les mains vers l'établi, au-dessus des tables
    limb(M.shirt, [k * 205, shoulder - 30, 0], [k * 245, elbow, 10], 56, 44)
    limb(M.shirt, [k * 245, elbow, 10], [k * 215, elbow + 6, -190], 44, 34)
    limb(M.skin, [k * 215, elbow + 6, -190], [k * 208, elbow + 8, -235], 28, 26)
    ball(M.skin, 42, [k * 204, elbow + 8, -285], [0.9, 0.5, 1.35])
  }
  trunk(M.trousers, hip - 40, hip + 70, 165, 160)
  trunk(M.shirt, hip + 40, shoulder - 40, 163, 205)
  ball(M.shirt, 205, [0, shoulder - 40, 0], [1, 0.3, 0.62])
  // cou, tête, oreilles, nez ; le haut des cheveux est pile à sa taille
  limb(M.skin, [0, shoulder, 0], [0, 0.88 * H, -8], 58, 52)
  ball(M.skin, 100, [0, H - 122, -14], [0.78, 1.16, 0.96])
  ball(M.hair, 100, [0, H - 88, 2], [0.83, 0.88, 0.99])
  ball(M.skin, 13, [0, H - 136, -110], [0.9, 1.4, 1])
  for (const k of sides) ball(M.skin, 20, [k * 79, H - 132, -6], [0.4, 1.4, 0.9])
  fuse(g)
  return g
}
