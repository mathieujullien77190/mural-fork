import { thin, type Point } from '#lib/path'
import { PEN, PENS, type Layout } from './layout.ts'
import { MACHINE } from './motion.ts'

/** Zéro de la machine : chariot des feutres en haut à gauche de sa course. X va vers la droite, Y vers le haut : il est donc négatif. `pen` : le feutre qui doit être en (x, y). */
export const toMachine = (l: Layout, [x, y]: Point, pen: number): Point => [x - PENS[pen].x - l.travel.x, l.travel.y - (y - PENS[pen].y)]

const mm = (v: number) => String(Math.round(v * 100) / 100 + 0)

/** Dessin (mm, repère du mur) → fichier pour FluidNC. `pens` : feutre de chaque trait. */
export const writeGcode = (l: Layout, strokes: Point[][], pens: number[]): string => {
  const out = ['; Portique mural. Lancer la prise d’origine ($H) avant ce fichier.', 'G21', 'G90', 'G94', ...PENS.map((p) => `G0 ${p.axis}${PEN.lift}`)]
  let current = -1
  strokes.forEach((s, k) => {
    if (s.length < 2) return
    const pen = pens[k]
    const pts = thin(s).map((p) => toMachine(l, p, pen))
    if (pts.length < 2) return
    if (pen !== current) out.push(`; feutre ${pen + 1}`)
    current = pen
    out.push(`G0 X${mm(pts[0][0])} Y${mm(pts[0][1])}`, `G0 ${PENS[pen].axis}0`)
    pts.slice(1).forEach(([x, y], i) => out.push(`G1 X${mm(x)} Y${mm(y)}${i ? '' : ` F${MACHINE.drawSpeed * 60}`}`))
    out.push(`G0 ${PENS[pen].axis}${PEN.lift}`)
  })
  return [...out, 'G0 X0 Y0', 'M30', ''].join('\n')
}
