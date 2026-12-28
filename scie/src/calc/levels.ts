import { nb } from '#lib/ui'
import { SAW, type Layout } from './layout.ts'
import { PITCH, sawTravel, travel } from './summary.ts'

/** Hauteurs réglées, comptées depuis la position normale (mm). Toutes les tiges d'une même pièce tournent ensemble : rien ne penche. */
export interface Heights {
  pieds: number
  scie: number
  droite: number
  sortie: number
}
export const LEVEL: Heights = { pieds: 0, scie: 0, droite: 0, sortie: 0 }
const whole = (v: number) => Math.floor(v + 1e-6)
/** Ce que permettent les tiges, vers le bas et vers le haut. Les pieds : estimé. */
export const RANGE: Record<keyof Heights, [down: number, up: number]> = {
  pieds: [-15, 15],
  scie: [-whole(sawTravel.down), whole(sawTravel.up)],
  droite: [-whole(travel.down), whole(travel.up)],
  sortie: [-whole(travel.down), whole(travel.up)],
}
export const turns = (mm: number): number => Math.abs(mm) / PITCH
/** Vide sous le guide dans sa hauteur normale. */
const UNDER = 1
/** Le plus petit vide entre le guide et le plateau de la scie : il pose sur le rail de devant et sur celui de derrière. */
export const guideGap = (l: Layout, h: Heights): number => {
  const at = (z: number) => h.sortie + ((h.droite - h.sortie) * (z - l.rails.rear)) / (l.rails.front - l.rails.rear)
  return UNDER + Math.min(at(SAW.depth / 2), at(-SAW.depth / 2)) - h.scie
}
export interface Verdict {
  ok: boolean
  text: string
}
/** Ce que donnent ces hauteurs. */
export const verdicts = (l: Layout, h: Heights): Verdict[] => {
  const mm = (v: number) => `${nb(Math.abs(v), 1)} mm`
  const flush = (v: number) => Math.abs(v) < 0.05
  const [out, side, gap] = [h.sortie - h.scie, h.droite - h.scie, guideGap(l, h)]
  const lines: Verdict[] = [
    flush(out)
      ? { ok: true, text: 'Table de sortie : pile au niveau de la scie.' }
      : { ok: false, text: out > 0 ? `Table de sortie ${mm(out)} trop haute : la planche bute dessus en pleine coupe. Dangereux.` : `Table de sortie ${mm(out)} trop basse : la planche pique du nez en sortant.` },
    flush(side)
      ? { ok: true, text: 'Rallonge de droite : pile au niveau de la scie.' }
      : { ok: false, text: `Rallonge de droite ${mm(side)} trop ${side > 0 ? 'haute' : 'basse'} : la planche penche, la coupe n’est pas d’équerre.` },
  ]
  if (gap < 0) lines.push({ ok: false, text: 'Le guide frotte sur la scie : ses rails suivent les panneaux, trop bas.' })
  else if (Math.abs(h.droite - h.sortie) >= 0.05) lines.push({ ok: false, text: 'Le guide penche d’un bout à l’autre : ses deux rails ne sont pas à la même hauteur.' })
  if (Math.abs(h.droite - h.sortie) >= 0.05) lines.push({ ok: false, text: 'Le coin des deux rails force : desserre son équerre avant ce réglage, resserre après.' })
  return lines
}
