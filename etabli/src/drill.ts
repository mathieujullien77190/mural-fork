import * as THREE from 'three'
import { DRILL } from './calc/machines.ts'
import { box, collect, link, paint, pair, rod, slab, type Chunk } from './shapes.ts'

const M = { cast: paint(0xc3c8cb, 0.45, 0.45), chrome: paint(0xd4d9dd, 0.2, 0.9), green: paint(0x23704a, 0.5), black: paint(0x232528), red: paint(0xc8281c, 0.5), screen: paint(0xb9c4b4, 0.4) }

/** Bosch PBD 40, tête remontée, d'après les photos de sa fiche. Repère de la place : x depuis son milieu, y et z comme l'établi. */
export const createDrill = (): Chunk[] => {
  const { out, add } = collect('Perceuse')
  const [half, back, front, c, top] = [DRILL.width / 2, DRILL.back, DRILL.back + DRILL.depth, DRILL.column, DRILL.height - DRILL.base]
  const drill = c + DRILL.reach // axe de la mèche
  const low = DRILL.chuck + 78 // dessous de la tête
  // la semelle, avec ses deux rainures
  add('semelle', box(M.cast, [-half, -DRILL.base, back], [half, -12, front]), box(M.cast, [-half, -12, back], [half, 0, back + 96]), box(M.cast, [-half + 8, -12, back + 96], [-62, 0, front - 8]), box(M.cast, [-46, -12, back + 96], [46, 0, front - 8]), box(M.cast, [62, -12, back + 96], [half - 8, 0, front - 8]))
  add('colonne', rod(M.chrome, 22, [0, 0, c], [0, top - 8, c]), rod(M.black, 23, [0, top - 8, c], [0, top, c]), rod(M.cast, 34, [0, 0, c], [0, 62, c], 27), box(M.black, [-5, 80, c + 20], [5, top - 40, c + 23.5]))
  const side = new THREE.Shape(([[c - 34, low], [drill + 22, low], [drill + 42, low + 24], [drill + 52, low + 245], [drill + 34, low + 262], [c - 34, low + 262]] as const).map(([z, y]) => new THREE.Vector2(z, y)))
  add('tête', slab(M.green, side, -62, 62), ...pair(M.black, [62, low + 60, drill - 70], [63, low + 150, drill - 20]))
  const face = (y: number) => drill + 42 + ((y - low - 24) * 10) / 221
  const dial = (m: THREE.Material, r: number, x: number, y: number, h: number) => rod(m, r, [x, y, face(y) - 4], [x, y, face(y) + h], r * 0.85)
  add('commandes', box(M.black, [-36, low + 108, face(low + 140) - 5], [36, low + 170, face(low + 140) + 1.5]), box(M.screen, [-27, low + 128, face(low + 140)], [27, low + 162, face(low + 140) + 2.5]), dial(M.red, 21, -14, low + 208, 20), dial(M.black, 20, -14, low + 66, 18), rod(M.red, 15, [62, low + 62, drill - 10], [84, low + 62, drill - 10], 11))
  add('mandrin rapide', rod(M.chrome, 13, [0, low, drill], [0, low - 14, drill]), rod(M.black, 21, [0, low - 14, drill], [0, low - 34, drill]), rod(M.red, 21.5, [0, low - 34, drill], [0, low - 42, drill]), rod(M.black, 21, [0, low - 42, drill], [0, DRILL.chuck, drill], 11))
  const [y, z] = [low + 185, c + 55]
  const rim = new THREE.Mesh(new THREE.TorusGeometry(100, 10, 12, 48), M.black)
  rim.rotation.y = Math.PI / 2
  rim.position.set(96, y, z)
  add('volant', rim, rod(M.cast, 15, [62, y, z], [106, y, z]), ...[0, 1, 2].map((i) => {
    const a = Math.PI / 2 + (i * 2 * Math.PI) / 3
    return rod(M.cast, 9, [96, y, z], [96, y + 98 * Math.sin(a), z + 98 * Math.cos(a)], 7)
  }))
  // l'étau, rangé dans le caisson : sur la semelle, il barrerait les longues planches
  const v = -DRILL.base - 15 - 250
  const w = front - 130
  add('étau, rangé dans le caisson', box(M.cast, [-46, v, w - 90], [46, v + 16, w + 60]), box(M.black, [-40, v + 16, w - 82], [40, v + 62, w - 68]), box(M.black, [-40, v + 16, w - 40], [40, v + 62, w - 26]), box(M.cast, [-40, v + 16, w + 36], [40, v + 56, w + 56]), rod(M.chrome, 7, [0, v + 36, w - 26], [0, v + 36, w + 70]), rod(M.black, 11, [0, v + 36, w + 70], [0, v + 36, w + 122], 14))
  add('support de l’étau', slab(M.cast, link([w - 60, v - 8], 7, [w + 40, v - 8], 6.9), -160, 160))
  return out
}
