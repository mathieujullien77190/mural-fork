import { MILL } from './calc/layout.ts'
import { box, collect, paint, rod, sides, type Chunk } from './shapes.ts'

const M = { alu: paint(0xc3c8cc, 0.35, 0.7), black: paint(0x26282b, 0.6), steel: paint(0xb4b9be, 0.3, 0.8), red: paint(0xc02a1d), brass: paint(0xb98a3a, 0.4, 0.6) }

/** Sa CNC à fraise : modèle inconnu. Dessinée au hasard, à sa demande, comme une petite machine de bureau du genre « 3018 ». Origine : ce qui la porte, au milieu ; devant vers soi. */
export const createMill = (): Chunk[] => {
  const { out, add } = collect('CNC à fraise')
  const { width: w, depth: d, height: h } = MILL
  const [x, z] = [w / 2, d / 2]
  add('pieds', ...sides.flatMap((k) => sides.map((n) => rod(M.black, 12, [k * (x - 30), 0, n * (z - 14)], [k * (x - 30), 12, n * (z - 14)]))))
  add('châssis', ...sides.map((n) => box(M.alu, [-x + 6, 12, n * (z - 14) - 14], [x - 6, 52, n * (z - 14) + 14])), ...sides.map((k) => rod(M.steel, 5, [k * 70, 32, -z + 28], [k * 70, 32, z - 28])), rod(M.steel, 4, [0, 32, -z + 28], [0, 32, z - 28]))
  add('table', box(M.alu, [-x + 40, 56, -z + 60], [x - 40, 68, z - 60]), ...[-90, -45, 0, 45, 90].map((k) => box(M.black, [k - 3, 68, -z + 60], [k + 3, 68.6, z - 60])))
  add('portique', ...sides.map((k) => box(M.black, [k > 0 ? x - 12 : -x, 12, -34], [k > 0 ? x : -x + 12, h - 30, 34])), ...[h - 60, h - 110].map((y) => rod(M.steel, 5, [-x + 12, y, 0], [x - 12, y, 0])), rod(M.steel, 4, [-x + 12, h - 85, 0], [x - 12, h - 85, 0]))
  add('broche', box(M.black, [-38, h - 125, -14], [38, h - 45, 22]), rod(M.black, 22, [0, h - 130, 44], [0, h - 32, 44]), rod(M.steel, 8, [0, h - 150, 44], [0, h - 130, 44]), rod(M.brass, 1.6, [0, h - 172, 44], [0, h - 150, 44]), box(M.black, [-21, h - 42, -14], [21, h, 28]))
  add('arrêt d’urgence', rod(M.red, 11, [x - 30, 52, z - 14], [x - 30, 62, z - 14]))
  return out
}
