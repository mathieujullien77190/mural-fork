import * as THREE from 'three'
import { BIN } from './calc/layout.ts'
import { box, paint, sides } from './shapes.ts'

const M = { grey: paint(0x8d9297, 0.6), dark: paint(0x5a5f64, 0.7) }

/** Bac Euronorm à parois pleines, d'après sa photo. Origine : dessous, au milieu ; petit côté devant. */
export const createBin = (): THREE.Group => {
  const o = new THREE.Group()
  const [w, d, h, t] = [BIN.wide / 2, BIN.long / 2, BIN.high, 4]
  o.add(box(M.grey, [-w + 12, 0, -d + 12], [w - 12, 10, d - 12]))
  // parois, un peu en retrait du rebord
  for (const k of sides) {
    o.add(box(M.grey, [Math.min(k * (w - 10), k * (w - 10 - t)), 10, -d + 10], [Math.max(k * (w - 10), k * (w - 10 - t)), h - 25, d - 10]))
    o.add(box(M.grey, [-w + 10, 10, Math.min(k * (d - 10), k * (d - 10 - t))], [w - 10, h - 25, Math.max(k * (d - 10), k * (d - 10 - t))]))
    // rebord et nervures
    o.add(box(M.grey, [Math.min(k * w, k * (w - 16)), h - 25, -d], [Math.max(k * w, k * (w - 16)), h, d]), box(M.grey, [-w + 16, h - 25, Math.min(k * d, k * (d - 16))], [w - 16, h, Math.max(k * d, k * (d - 16))]))
    o.add(box(M.grey, [-w + 4, 140, Math.min(k * (d - 4), k * (d - 10))], [w - 4, 150, Math.max(k * (d - 4), k * (d - 10))]), box(M.grey, [Math.min(k * (w - 4), k * (w - 10)), 140, -d + 4], [Math.max(k * (w - 4), k * (w - 10)), 150, d - 4]))
    for (const x of [-w + 60, w - 60]) o.add(box(M.grey, [x - 4, 10, Math.min(k * (d - 4), k * (d - 10))], [x + 4, h - 25, Math.max(k * (d - 4), k * (d - 10))]))
    // poignée
    o.add(box(M.dark, [-55, h - 75, Math.min(k * (d - 9), k * (d - 15))], [55, h - 45, Math.max(k * (d - 9), k * (d - 15))]))
  }
  return o
}
