import * as THREE from 'three'
import { SQUARE } from './calc/layout.ts'
import { box, paint } from './shapes.ts'

const M = { steel: paint(0xaeb3b6, 0.35, 0.8), alu: paint(0xd9dcde, 0.45, 0.5), mark: paint(0x2a2c2e, 0.8) }
/** Équerre de menuisier rangée derrière le fond : lame sur le chant le long de x, talon debout à gauche. Origine : son coin du bas, à gauche, au milieu de son épaisseur. */
export const createSquare = (): THREE.Group => {
  const { long, wide, heel, thick, blade } = SQUARE
  const flat = (shape: THREE.Shape, depth: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 }), m)
    mesh.position.z = -depth / 2
    return mesh
  }
  const ruler = new THREE.Shape([[0, 0], [long, 0], [long, wide], [0, wide]].map(([x, y]) => new THREE.Vector2(x, y)))
  ruler.holes.push(new THREE.Path().absarc(long - 20, wide / 2, 7, 0, 2 * Math.PI, true))
  // le talon est coupé à 45° contre la lame
  const stock = new THREE.Shape([[0, 0], [wide, wide], [wide, heel], [0, heel]].map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.Group().add(flat(ruler, blade, M.steel), flat(stock, thick, M.alu))
  for (let mm = 40; mm < long - 2; mm += 5) {
    const tall = mm % 50 ? (mm % 10 ? 3 : 5) : 8
    for (const k of [-1, 1]) g.add(box(M.mark, [mm - 0.25, 0, Math.min((k * blade) / 2, k * (blade / 2 + 0.1))], [mm + 0.25, tall, Math.max((k * blade) / 2, k * (blade / 2 + 0.1))]))
  }
  return g
}
