import * as THREE from 'three'
import { BIN } from './calc/layout.ts'
import { box, paint, sides } from './shapes.ts'

const M = { grey: paint(0x8d9297, 0.6), tape: paint(0xe9dfae, 0.6) }

/** Scotch sur les deux poignées du bac à copeaux, dehors, à la demande de l'utilisateur. Même origine que le bac. */
export const createBinTape = (h: number, size: { long: number } = BIN): THREE.Group =>
  new THREE.Group().add(...sides.map((k) => { const z = [k * (size.long / 2 - 10), k * (size.long / 2 - 9.4)]; return box(M.tape, [-68, h - 77, Math.min(...z)], [68, h - 31, Math.max(...z)]) }))

/** Bac Euronorm à parois pleines, poignées percées, à la demande de l'utilisateur, d'après sa photo. Origine : dessous, au milieu ; petit côté devant. */
export const createBin = (h: number, size: { wide: number; foot: number; long: number } = BIN): THREE.Group => {
  const o = new THREE.Group()
  const [w, f, d, t] = [size.wide / 2, size.foot / 2, size.long / 2, 4]
  const rib = Math.round(h * 0.44)
  o.add(box(M.grey, [-f, 0, -d + 12], [f, 10, d - 12]))
  // parois, un peu en retrait du rebord
  for (const k of sides) {
    o.add(box(M.grey, [Math.min(k * f, k * (f - t)), 10, -d + 10], [Math.max(k * f, k * (f - t)), h - 25, d - 10]))
    // petit côté, percé pour la main
    const end = new THREE.Shape([[-f, 10], [f, 10], [f, h - 25], [-f, h - 25]].map(([x, y]) => new THREE.Vector2(x, y)))
    const [low, high, half] = [h - 68, h - 40, 55]
    const r = (high - low) / 2
    end.holes.push(new THREE.Path().absarc(half - r, low + r, r, -Math.PI / 2, Math.PI / 2, false).absarc(r - half, low + r, r, Math.PI / 2, 1.5 * Math.PI, false))
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(end, { depth: t, bevelEnabled: false, curveSegments: 12 }), M.grey)
    wall.position.z = Math.min(k * (d - 10), k * (d - 10 - t))
    o.add(wall)
    // rebord et nervures
    o.add(box(M.grey, [Math.min(k * w, k * (w - 16)), h - 25, -d], [Math.max(k * w, k * (w - 16)), h, d]), box(M.grey, [-w + 16, h - 25, Math.min(k * d, k * (d - 16))], [w - 16, h, Math.max(k * d, k * (d - 16))]))
    o.add(box(M.grey, [-w + 4, rib, Math.min(k * (d - 4), k * (d - 10))], [w - 4, rib + 10, Math.max(k * (d - 4), k * (d - 10))]), box(M.grey, [Math.min(k * (w - 4), k * (w - 10)), rib, -d + 4], [Math.max(k * (w - 4), k * (w - 10)), rib + 10, d - 4]))
    for (const x of [-w + 60, w - 60]) o.add(box(M.grey, [x - 4, 10, Math.min(k * (d - 4), k * (d - 10))], [x + 4, h - 25, Math.max(k * (d - 4), k * (d - 10))]))
  }
  return o
}
