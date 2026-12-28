import { nb } from '#lib/ui'
import { screwsAt } from './fence.ts'
import { BAR_ROD, PANEL, SAW_BOXES, TALL, type Layout, type P3, type Piece } from './layout.ts'

/**
 * Vis des plateaux : par-dessous, à travers chaque traverse, à la demande de l'utilisateur. Rien ne se voit dessus.
 * `grip` : bois de la traverse sous la tête, qui est au fond d'un trou large ; `bite` : ce qui entre dans le contreplaqué.
 */
export const PANEL_SCREW = { size: 5, length: 50, grip: 36, bite: 14, hole: 6, well: 6, head: 4.8 }
export const WELL_DEPTH = TALL - PANEL_SCREW.grip
/** Au moins ça entre deux vis d'une traverse. */
export const APART = 60
/** Place de l'embout long, puis de la visseuse, sous la traverse : rayon, de, à. */
export const LANES: [r: number, from: number, to: number][] = [[8, 0, 170], [28, 170, 330]]
export interface PanelScrew {
  through: Piece
  /** Dessous de la tête. */
  at: P3
  /** Distance au bout gauche d'une traverse de droite, au bout côté scie d'une traverse de sortie. */
  from: number
  /** Écart au milieu du chevron, vers soi. */
  aside: number
}
type Box = { from: P3 | number[]; to: P3 | number[] }
const hit = (a: Box, b: Box) => [0, 1, 2].every((k) => Math.min(a.to[k], b.to[k]) - Math.max(a.from[k], b.from[k]) > 0.01)
export const panelScrews = (l: Layout): PanelScrew[] => {
  const solid: Box[] = [...l.pieces.filter((p) => ['poteaux', 'poutres', 'planches'].includes(p.part)), ...Object.values(SAW_BOXES).map(([from, to]) => ({ from, to }))]
  return l.pieces.filter((p) => p.part === 'traverses' && p.name !== 'Barre du rail').flatMap((t) => {
    const side = t.name === 'Traverse de droite'
    const [along, across] = side ? [0, 2] : [2, 0]
    const rods = l.bolts.filter((b) => b.use === 'Niveau' && b.through[0] === t).map((b) => b.at[along]).sort((a, b) => a - b)
    const middle = (t.from[across] + t.to[across]) / 2
    // celle qui porte le rail : une poutre passe juste dessous, les vis se décalent comme ses réglages
    const railed = side && t.to[2] === Math.max(...l.pieces.filter((p) => p.name === t.name).map((p) => p.to[2]))
    const aside = railed ? 14 : 0
    const taken = [
      ...rods.map((v) => [v, 20]),
      ...(railed ? screwsAt(l, 'devant').map((v) => [v, 14]) : []),
      ...(side ? [] : [[t.from[2] + BAR_ROD.bite, 24]]),
    ]
    const free = (v: number): boolean => {
      if (v < t.from[along] + 20 || v > t.to[along] - 20 || taken.some(([c, d]) => Math.abs(v - c) < d)) return false
      const [x, z] = side ? [v, middle + aside] : [middle, v]
      return LANES.every(([r, a, b]) => !solid.some((s) => hit({ from: [x - r, t.from[1] - b, z - r], to: [x + r, t.from[1] - a, z + r] }, s)))
    }
    const wanted = side ? [rods[0] + 60, (rods[0] + rods[1]) / 2, rods[1] - 60] : [t.from[2] + 105, (rods[0] + rods[1]) / 2, t.to[2] - 30]
    const placed: number[] = []
    return wanted.flatMap((v): PanelScrew[] => {
      for (let d = 0; d <= 150; d += 1) for (const s of [1, -1]) {
        const p = Math.round(v + s * d)
        if (!free(p) || placed.some((q) => Math.abs(q - p) < APART)) continue
        placed.push(p)
        const y = -PANEL - PANEL_SCREW.grip
        return [{ through: t, at: side ? [p, y, middle + aside] : [middle, y, p], from: side ? p - t.from[0] : t.to[2] - p, aside }]
      }
      return []
    })
  })
}
export const panelScrewTable = (l: Layout): string => {
  const all = panelScrews(l)
  const rows = [...new Set(all.map((s) => s.through))].map((t) => {
    const mine = all.filter((s) => s.through === t).sort((a, b) => a.from - b.from)
    return `| **${t.mark}** | ${t.name === 'Traverse de droite' ? 'gauche' : 'côté scie'} | ${mine.map((s) => `**${nb(s.from)}**`).join(' · ')} | ${mine[0].aside ? `${nb(mine[0].aside)} mm plus vers toi que le milieu` : 'au milieu'} |`
  })
  return ['| Traverse | Mesuré depuis le bout | Trous (mm) | En travers |', '|---|---|---|---|', ...rows].join('\n')
}
