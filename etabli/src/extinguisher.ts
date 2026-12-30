import * as THREE from 'three'
import { EXTINGUISHER } from './calc/layout.ts'
import { box, paint, pipe, rod } from './shapes.ts'

const M = { red: paint(0xc3161c, 0.35), black: paint(0x1d1f21, 0.6), steel: paint(0xb4babf, 0.3, 0.8), white: paint(0xf2f2ee, 0.5), green: paint(0x3f9a4a, 0.5) }
/** Extincteur à poudre, d'après la photo de sa fiche, tourné vers z ; son support est supposé. Origine : le milieu de son dessous. */
export const createExtinguisher = (): THREE.Group => {
  const { high, radius: r, gap } = EXTINGUISHER
  const neck = high - 85
  const body = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [r - 6, 0], [r, 6], [r, neck - 45], [r - 8, neck - 22], [r - 26, neck - 5], [14, neck], [0, neck]].map(([a, b]) => new THREE.Vector2(a, b)), 40), M.red)
  const label = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.3, r + 0.3, 90, 24, 1, true, -0.8, 1.6), M.white)
  label.position.y = 110
  return new THREE.Group().add(
    body, label,
    rod(M.black, 13, [0, neck, 0], [0, neck + 32, 0]),
    // les deux poignées, qu'on serre, et le bec
    box(M.black, [-9, neck + 28, -20], [9, neck + 36, 52]),
    pipe(M.black, 6, [[0, neck + 40, -14], [0, neck + 58, 10], [0, high - 6, 50]]),
    rod(M.black, 8, [0, neck + 14, 10], [0, neck + 14, 34]),
    // le manomètre, sur le côté libre
    rod(M.steel, 14, [12, neck + 16, 0], [22, neck + 16, 0]), rod(M.green, 11, [22, neck + 16, 0], [22.6, neck + 16, 0]),
    // le support : une plaque contre le poteau, un crochet sous le col, un appui en bas
    box(M.black, [-r - gap, 40, -15], [-r - gap + 3, neck - 5, 15]),
    box(M.black, [-r - gap + 3, neck - 9, -8], [-13, neck - 5, 8]),
    box(M.black, [-r - gap + 3, 60, -15], [-r, 72, 15]),
  )
}
