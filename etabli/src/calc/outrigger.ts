/** Rallonge à butée, à la demande de l'utilisateur : elle porte la planche qui dépasse devant les tables, et son bout droit bute dessus, au même endroit une fois retournée. Serrée au bord d'une table au serre-joint. Proposée, pas essayée. */
import { PANEL, TALL, type P3 } from './layout.ts'

/** `at` : de la lame à la butée ; `out` : ce qui dépasse devant les tables ; `back` : ce qui pose dessus ; `under` : la languette sous la planche ; `gap` : passage du serre-joint, ouvert devant ; `block` : profondeur du pont ; `high` : hauteur des butées, rabotées pour que le serre-joint s'ouvre assez. */
export const OUTRIGGER = { at: 1950, out: 298, back: 332, under: 166, gap: 30, block: 150, high: 40 }
/** Serre-joint choisi par l'utilisateur : Wolfcraft EHZ 65-150 (3456000). `open` : ouverture ; `throat` : profondeur de ses mâchoires ; `kg` : serrage annoncé, 90 chez deux vendeurs, 120 chez un autre. `bar` : épaisseur et largeur de sa barre, estimées sur photo. */
export const CLAMP = { open: 150, throat: 65, kg: 90, bar: [6, 18] }
/** Du milieu de l'outil à la face d'une butée. */
export const HALF = OUTRIGGER.gap / 2 + TALL
/** Dessous de ce que pince le serre-joint : à droite, entre les deux traverses du chevron d'appui, le plateau ; à gauche, le renfort à fleur. */
export const JAW = { right: -PANEL, left: -PANEL - TALL }
export interface OutriggerPart { name: string; from: P3; to: P3; panel?: boolean }
/**
 * Symétrique : la même sert des deux côtés de la scie, à la demande de l'utilisateur. Origine : l'axe de la lame, le dessus des tables, leur bord de devant.
 * `side` : à droite de la scie, 1, ou à gauche, −1 : seulement déplacée, jamais retournée.
 */
export const outrigger = (side: 1 | -1 = 1): OutriggerPart[] => {
  const { at, out, back, under, gap, block, high: up } = OUTRIGGER
  const x = side * (at + HALF)
  const both = (name: string, a: number, b: number, low: P3, high: P3, panel = false): OutriggerPart[] =>
    [-1, 1].map((k) => ({ name, panel, from: [x + Math.min(k * a, k * b), low[1], low[2]], to: [x + Math.max(k * a, k * b), high[1], high[2]] }))
  return [
    ...both('Butée', gap / 2, HALF, [0, 0, -back], [0, up, out]),
    // leur dessus est au ras des tables, leur bord contre elles : les butées sont d'équerre toutes seules
    ...both('Languette', gap / 2, HALF + under, [0, -PANEL, 0], [0, 0, out], true),
    { name: 'Pont', from: [x - HALF, up, -block], to: [x + HALF, up + PANEL, 0], panel: true },
  ]
}
/** Poids d'une main, en kg, qui fait basculer une planche de 18 mm au pire coin, devant à gauche, sans et avec la rallonge. Planche supposée raide, appuis au bord des tables et au bout de la languette. */
export const tipping = (long: number, deep: number, fence: number, kg: number) => {
  const front = fence + deep
  const middle = fence + deep / 2
  const { at, out, under } = OUTRIGGER
  const slope = Math.min(out, front) / (at - under)
  return { alone: (kg * -middle) / front, held: (kg * ((slope * long) / 2 - middle)) / front }
}
/** La deuxième languette et le pont, en MDF de 15, même épaisseur : plus assez de contreplaqué dans les chutes. L'autre languette sort de la fenêtre de la perceuse. */
export const outriggerBoards = () => {
  const size = (p: OutriggerPart) => p.to.map((v, i) => Math.round(v - p.from[i])).sort((a, b) => b - a)
  return outrigger().filter((p) => p.panel).slice(1).map((p) => ({ name: `Rallonge à butée, ${p.name.toLowerCase()}`, long: size(p)[0], wide: size(p)[1] }))
}
/** Où elle se range, à la demande de l'utilisateur : au mur du fond, sous les petits serre-joints, pendue par sa fente à deux crochets. `low` : son bas, du sol ; `hooks` : les crochets, le long de la fente, loin du pont. */
export const HOLD = { low: 90, hooks: [-250, 200], out: 65 }
