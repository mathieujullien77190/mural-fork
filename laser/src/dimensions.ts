import type { Dimension } from '#lib/three'
import { AREA, FLOOR, LID, SIDE, WALL, WOOD } from './calc/layout.ts'
import { SHEET_AT } from './calc/motion.ts'

type P = [x: number, y: number, z: number]
const cm = (mm: number) => `${(mm / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} cm`
/** Cotes d'encombrement, poignée comprise, sans le tuyau ni l’extincteur. */
export const dimensionsOf = (): Dimension[] => {
  const [x, z, top] = [WALL.x, WALL.z + 67, LID.top + 35]
  const w = SHEET_AT
  const list: [string, P, P, P][] = [
    ['Longueur', [-x, FLOOR, z], [x, FLOOR, z], [0, 0, 130]],
    ['Largeur', [-x, FLOOR, -WALL.z - 22], [-x, FLOOR, z], [-130, 0, 0]],
    ['Hauteur', [-x, FLOOR, z], [-x, top, z], [-90, 0, 90]],
    ['Lames', [x, FLOOR, z], [x, 0, z], [90, 0, 90]],
    ['Plaque, longueur', [w.x, WOOD.thick, w.z + WOOD.width], [w.x + WOOD.length, WOOD.thick, w.z + WOOD.width], [0, 60, 0]],
    ['Plaque, largeur', [w.x + WOOD.length, WOOD.thick, w.z], [w.x + WOOD.length, WOOD.thick, w.z + WOOD.width], [0, 60, 0]],
    ['Zone du laser', [AREA.x[0], WOOD.thick, AREA.z[0]], [AREA.x[1], WOOD.thick, AREA.z[0]], [0, 60, 0]],
    ['Entre les rails', [-x, SIDE.top, -SIDE.z], [-x, SIDE.top, SIDE.z], [-60, 120, 0]],
  ]
  return list.map(([name, from, to, off]) => ({ label: `${name} : ${cm(Math.hypot(...to.map((v, i) => v - from[i])))}`, from, to, off }))
}
