import type { Point } from '../../../commun/hatch.ts'
import { PEN, type Layout } from './layout.ts'
import { MACHINE, thin } from './motion.ts'

/** Zéro de la machine : feutre en haut à gauche de la zone. X va vers la droite, Y vers le haut : il est donc négatif. */
export const toMachine = (l: Layout, [x, y]: Point): Point => [x - l.area.x, l.area.y - y]

const mm = (v: number) => String(Math.round(v * 100) / 100 + 0)

/** Dessin (mm, repère du mur) → fichier pour FluidNC. */
export const writeGcode = (l: Layout, strokes: Point[][]): string => {
  const up = `G0 Z${PEN.lift}`
  const out = ['; Portique mural. Lancer la prise d’origine ($H) avant ce fichier.', 'G21', 'G90', 'G94', up]
  for (const s of strokes) {
    if (s.length < 2) continue
    const pts = thin(s).map((p) => toMachine(l, p))
    if (pts.length < 2) continue
    out.push(`G0 X${mm(pts[0][0])} Y${mm(pts[0][1])}`, 'G0 Z0')
    pts.slice(1).forEach(([x, y], i) => out.push(`G1 X${mm(x)} Y${mm(y)}${i ? '' : ` F${MACHINE.drawSpeed * 60}`}`))
    out.push(up)
  }
  return [...out, 'G0 X0 Y0', 'M30', ''].join('\n')
}
