import * as THREE from 'three'
import { RANGE, RULER, SQUARE, TAPE } from './calc/layout.ts'
import { box, paint, rod } from './shapes.ts'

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
const C = { blue: paint(0x1f55a5, 0.5), black: paint(0x202226, 0.7), orange: paint(0xf07a1c, 0.5), screen: paint(0x3a4146, 0.3), yellow: paint(0xf0cc1e, 0.5) }
/** Règle sur le chant. Origine : son coin du bas, à gauche. */
export const createRuler = (): THREE.Group => {
  const { long, wide, thick } = RULER
  const g = new THREE.Group().add(box(M.steel, [0, 0, 0], [long, wide, thick]))
  for (let mm = 10; mm < long; mm += 10) g.add(box(M.mark, [mm - 0.3, wide - (mm % 100 ? (mm % 50 ? 6 : 9) : 14), thick], [mm + 0.3, wide, thick + 0.1]))
  return g
}
/** Mètre ruban debout, d'après la photo de sa fiche. Origine : dessous, au milieu. */
export const createTape = (): THREE.Group => {
  const { long, high, thick } = TAPE
  const [w, t] = [long / 2, thick / 2]
  const body = new THREE.Shape()
  body.moveTo(-w, 0).lineTo(w - 3, 0).lineTo(w - 3, high - 22).quadraticCurveTo(w - 4, high, w - 26, high).lineTo(-w + 22, high).quadraticCurveTo(-w, high, -w, high - 24).closePath()
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(body, { depth: thick - 4, bevelEnabled: false, curveSegments: 12 }), C.blue)
  shell.position.z = -t + 2
  return new THREE.Group().add(shell, box(C.black, [-w, 0, -t], [w - 2, 13, t]), box(C.orange, [w - 24, high - 24, -9], [w - 1, high - 4, 9]), box(C.yellow, [w - 3, 4, -9.5], [w - 1, 5, 9.5]), box(M.steel, [w - 1, 0, -9.5], [w, 12, 9.5]))
}
/** Télémètre laser debout, écran vers soi, d'après la photo de sa fiche. Même origine. */
export const createRange = (): THREE.Group => {
  const { long, high, thick } = RANGE
  const [w, t] = [long / 2, thick / 2]
  const g = new THREE.Group().add(box(C.black, [-w + 2, 0, -t], [w - 2, high, t - 1]), box(C.screen, [-13, high - 52, t - 1], [13, high - 14, t - 0.4]), box(C.orange, [-7, 32, t - 1], [7, 46, t]), rod(C.black, 6, [0, 20, t - 1], [0, 20, t]))
  for (const k of [-1, 1]) g.add(box(C.blue, [Math.min(k * w, k * (w - 2)), 8, -t + 4], [Math.max(k * w, k * (w - 2)), high - 4, t - 5]))
  return g.add(box(C.blue, [-w + 4, high - 5, t - 1], [w - 4, high - 1, t - 0.3]))
}
