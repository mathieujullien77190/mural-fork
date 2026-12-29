import * as THREE from 'three'
import { BIN } from './calc/layout.ts'
import { box, paint, sides } from './shapes.ts'

const M = { grey: paint(0x8d9297, 0.6), dark: paint(0x5a5f64, 0.7) }

/** Bac Euronorm à parois pleines, d'après sa photo. Origine : dessous, au milieu ; petit côté devant. */
export const createBin = (h: number): THREE.Group => {
  const o = new THREE.Group()
  const [w, f, d, t] = [BIN.wide / 2, BIN.foot / 2, BIN.long / 2, 4]
  const rib = Math.round(h * 0.44)
  o.add(box(M.grey, [-f, 0, -d + 12], [f, 10, d - 12]))
  // parois, un peu en retrait du rebord
  for (const k of sides) {
    o.add(box(M.grey, [Math.min(k * f, k * (f - t)), 10, -d + 10], [Math.max(k * f, k * (f - t)), h - 25, d - 10]))
    o.add(box(M.grey, [-f, 10, Math.min(k * (d - 10), k * (d - 10 - t))], [f, h - 25, Math.max(k * (d - 10), k * (d - 10 - t))]))
    // rebord et nervures
    o.add(box(M.grey, [Math.min(k * w, k * (w - 16)), h - 25, -d], [Math.max(k * w, k * (w - 16)), h, d]), box(M.grey, [-w + 16, h - 25, Math.min(k * d, k * (d - 16))], [w - 16, h, Math.max(k * d, k * (d - 16))]))
    o.add(box(M.grey, [-w + 4, rib, Math.min(k * (d - 4), k * (d - 10))], [w - 4, rib + 10, Math.max(k * (d - 4), k * (d - 10))]), box(M.grey, [Math.min(k * (w - 4), k * (w - 10)), rib, -d + 4], [Math.max(k * (w - 4), k * (w - 10)), rib + 10, d - 4]))
    for (const x of [-w + 60, w - 60]) o.add(box(M.grey, [x - 4, 10, Math.min(k * (d - 4), k * (d - 10))], [x + 4, h - 25, Math.max(k * (d - 4), k * (d - 10))]))
    // poignée
    o.add(box(M.dark, [-55, h - 68, Math.min(k * (d - 9), k * (d - 15))], [55, h - 40, Math.max(k * (d - 9), k * (d - 15))]))
  }
  return o
}
