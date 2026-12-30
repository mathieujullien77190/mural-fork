import * as THREE from 'three'
import { block, board } from '#lib/three'
import { CLAMP, HALF, JAW, OUTRIGGER, outrigger } from './calc/outrigger.ts'
import { PANEL } from './calc/layout.ts'
import { box, paint, rod, slab, type Chunk } from './shapes.ts'

/** Le corps du serre-joint, qui monte ou descend. */
export const SLIDER = 'corps du serre-joint'
/** Ses morceaux, et son serre-joint, forme estimée sur photo : sa barre passe entre les deux butées, une mâchoire sur le pont, l'autre sous la table. Origine : la lame, le dessus et le bord des tables. */
export const createOutrigger = (pine: THREE.Material): Chunk[] => {
  const parts = outrigger().map((p): Chunk => {
    const object = new THREE.Group()
    object.add(p.panel ? board(p.from, p.to) : block(p.from, p.to, pine))
    const size = p.to.map((v, i) => Math.round(v - p.from[i])).sort((a, b) => b - a)
    return { what: `${p.name} : ${size.join(' × ')} mm`, object }
  })
  // la barre passe devant le bord de la table, les mâchoires pincent le pont et ce qu'il y a sous la table
  const [grey, green, yellow, steel] = [paint(0x3a3f45), paint(0x2fa58a), paint(0xf0b01e), paint(0x26282b, 0.4, 0.6)]
  const x = OUTRIGGER.at + HALF
  const [top, low] = [OUTRIGGER.high + PANEL, JAW.right]
  const [thick, wide] = CLAMP.bar
  const [near, far] = [5, 5 - CLAMP.throat]
  const side = (points: [number, number][]) => new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)))
  // le corps coulisse sur la barre : plus haut à gauche, sous la cale
  const [clamp, body] = [new THREE.Group(), new THREE.Group()]
  body.name = SLIDER
  clamp.add(
    box(steel, [x - thick / 2, low - 210, near], [x + thick / 2, top + 30, near + wide]),
    box(green, [x - 12, top, far], [x + 12, top + 12, near]),
    slab(grey, side([[far + 20, top + 12], [near + wide + 6, top + 8], [near + wide + 6, top + 50], [near - 8, top + 50]]), x - 11, x + 11),
    rod(yellow, 13, [x - 12, top + 34, near + 8], [x + 12, top + 34, near + 8]),
  )
  body.add(
    box(green, [x - 12, low - 12, far], [x + 12, low, near]),
    slab(grey, side([[far + 20, low - 12], [near + wide + 8, low - 4], [near + wide + 8, low - 24], [near + 110, low - 6], [near + 112, low - 16], [near + 50, low - 45], [near + wide + 6, low - 105], [near - 4, low - 105]]), x - 12, x + 12),
    slab(green, side([[near + 46, low - 50], [near + 118, low - 82], [near + 116, low - 94], [near + 38, low - 66]]), x - 8, x + 8),
    slab(yellow, side([[near + 32, low - 82], [near + 66, low - 104], [near + 62, low - 114], [near + 26, low - 96]]), x - 7, x + 7),
  )
  const what = 'Serre-joint Wolfcraft EHZ 65-150'
  return [...parts, { what, object: clamp }, { what, object: body }]
}
