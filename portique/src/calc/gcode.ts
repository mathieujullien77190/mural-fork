import { thin, type Point } from '#lib/path'
import { changeY, HOLDER, PEN, type Layout } from './layout.ts'
import { MACHINE } from './motion.ts'

/** Zéro de la machine : chariot du feutre en haut à gauche de sa course. X va vers la droite, Y vers le haut : il est donc négatif. */
export const toMachine = (l: Layout, [x, y]: Point): Point => [x - HOLDER.x - l.travel.x, l.travel.y - y]

const mm = (v: number) => String(Math.round(v * 100) / 100 + 0)

/** Dessin (mm, repère du mur) → fichier pour FluidNC. `pens` : couleur de chaque trait. À chaque nouvelle couleur, la première comprise, la machine lève le feutre, vient à portée de main et attend (M0). */
export const writeGcode = (l: Layout, strokes: Point[][], pens: number[]): string => {
  const out = ['; Portique mural. Lancer la prise d’origine ($H) avant ce fichier.', 'G21', 'G90', 'G94', `G0 ${HOLDER.axis}${PEN.lift}`]
  let current = -1
  strokes.forEach((s, k) => {
    if (s.length < 2) return
    const pts = thin(s).map((p) => toMachine(l, p))
    if (pts.length < 2) return
    if (pens[k] !== current) out.push(`G0 Y${mm(l.travel.y - changeY(l))}`, `(MSG, Mettre la couleur ${pens[k] + 1} puis reprendre)`, 'M0')
    current = pens[k]
    out.push(`G0 X${mm(pts[0][0])} Y${mm(pts[0][1])}`, `G0 ${HOLDER.axis}0`)
    pts.slice(1).forEach(([x, y], i) => out.push(`G1 X${mm(x)} Y${mm(y)}${i ? '' : ` F${MACHINE.drawSpeed * 60}`}`))
    out.push(`G0 ${HOLDER.axis}${PEN.lift}`)
  })
  return [...out, 'G0 X0 Y0', 'M30', ''].join('\n')
}
