import { PLY } from '#lib/jigs'
import { packSheets } from './cuts.ts'
import { HOLD, outrigger, OUTRIGGER } from './outrigger.ts'
import { TALL, THIN, type Layout, type P3 } from './layout.ts'
import { PINGPONG, ladderBox, LADDER, toWorld } from './wood-rack.ts'
import type { Screw } from './screws.ts'

/**
 * Râtelier à serre-joints, à la demande de l'utilisateur : contre le mur du fond, sous l'échelle, à côté de la table de ping-pong. Deux épaisseurs de contreplaqué de 3 mm, à sa demande, collées l'une sur l'autre, leurs joints décalés, chaque morceau pris dans une planche de 300 × 300 ; collées et vissées sur un chevron fixé au mur. La barre du serre-joint entre dans une fente, sa mâchoire fixe se couche sur la planche, vers le mur : son poids l'y garde.
 * `high` : son dessus, du sol, assez haut pour les serre-joints de 100 ; `count` : les fentes ; `pitch` : de l'une à l'autre ; `slot` : leur largeur et jusqu'où elles vont, du mur ; `deep` : sa profondeur ; `gap` : de la table au râtelier ; `screws` : de la planche dans le chevron ; `anchors` : ses fixations au mur.
 */
export const CLAMPS = { high: 1230, count: 12, pitch: 70, slot: { wide: 12, back: 74 }, deep: 143, gap: 80, screws: 8, anchors: 3, mark: 'S1' }
/** Ce qu'il y range, à sa demande, de la table de ping-pong vers l'établi : six petits, puis deux de 50, deux de 80, deux de 100. Leur ouverture (cm), 0 pour un petit. */
export const HUNG = [0, 0, 0, 0, 0, 0, 50, 50, 80, 80, 100, 100]
/** Longueur de barre d'un grand : son ouverture et ses mâchoires, estimée. */
export const barOf = (open: number) => 10 * open + 130
/**
 * Tablette des petites presses en C, à sa demande, sous les petits serre-joints, loin des grands qui pendent : elles se pincent sur son bord.
 * `drop` : du dessus du râtelier au sien ; `open`, `throat` : ouverture et gorge d'une presse, estimées.
 */
export const PRESSES = { count: 6, pitch: 66, drop: 480, long: 430, deep: 120, screws: 3, anchors: 2, mark: 'S2', open: 50, throat: 35 }
const LONG = CLAMPS.count * CLAMPS.pitch + 50
/** Son niveau de 1,80 m, à sa demande, couché entre les serre-joints et l'échelle, sur deux crochets ; `mid` : son milieu, du sol ; `hooks` : de ses bouts aux crochets ; section courante, supposée. */
export const LONG_LEVEL = { long: 1800, high: 60, thick: 25, mid: 1350, hooks: 380, out: 6 }
/** Ses deux épaisseurs. */
export const SHELF_THICK = 2 * PLY
type Part = { mark: string; name: string; from: P3; to: P3 }
/** Dans le repère du range-bois, comme l'échelle : x vers le mur du fond, z vers l'établi. */
export const clampRack = (l: Layout) => {
  const ladder = ladderBox(l)
  const wall = ladder.to[0] + LADDER.ease
  const floor = (ladder.from[1] + ladder.to[1]) / 2 - LADDER.mid
  const top = floor + CLAMPS.high
  const start = 2 * PINGPONG.ease + PINGPONG.long + CLAMPS.gap
  const middle = start + LONG / 2
  const batten: Part = { mark: CLAMPS.mark, name: 'Râtelier à serre-joints : chevron au mur', from: [wall - THIN, top - SHELF_THICK - TALL, start], to: [wall, top - SHELF_THICK, start + LONG] }
  const shelf: Part = { mark: '', name: 'Râtelier à serre-joints : planche à fentes', from: [wall - CLAMPS.deep, top - SHELF_THICK, start], to: [wall, top, start + LONG] }
  const slots = Array.from({ length: CLAMPS.count }, (_, i) => middle + (i - (CLAMPS.count - 1) / 2) * CLAMPS.pitch)
  const anchors = [-1, 0, 1].map((k): P3 => [batten.from[0], (batten.from[1] + batten.to[1]) / 2, middle + k * (LONG / 2 - 60)])
  // derrière les fentes, loin des joints, tête noyée
  const screws = [-400, -315, -175, -35, 35, 175, 315, 400].map((u): Screw => ({ at: [wall - THIN / 2, top, middle + u], axis: 1, dir: -1, long: 40 }))
  const under = top - PRESSES.drop
  const end = start + PRESSES.long
  const ledge = {
    batten: { mark: PRESSES.mark, name: 'Tablette des presses : chevron au mur', from: [wall - THIN, under - SHELF_THICK - TALL, start], to: [wall, under - SHELF_THICK, end] } as Part,
    shelf: { mark: '', name: 'Tablette des presses : planche', from: [wall - PRESSES.deep, under - SHELF_THICK, start], to: [wall, under, end] } as Part,
    anchors: [start + 60, end - 60].map((z): P3 => [wall - THIN, under - SHELF_THICK - TALL / 2, z]),
    screws: [-1, 0, 1].map((k): Screw => ({ at: [wall - THIN / 2, under, (start + end) / 2 + k * 160], axis: 1, dir: -1, long: 40 })),
    spots: Array.from({ length: PRESSES.count }, (_, i): P3 => [wall - PRESSES.deep, under, (start + end) / 2 + (i - (PRESSES.count - 1) / 2) * PRESSES.pitch]),
  }
  return { ledge, wall, floor, top, batten, shelf, slots, anchors, screws, long: LONG }
}
/** Un serre-joint dans sa fente, dans le repère de l'établi : où mettre son repère, et son quart de tour. */
export const clampHung = (l: Layout, i: number) => {
  const { wall, top, slots } = clampRack(l)
  const [x, , z] = toWorld(l, [wall - CLAMPS.slot.back, 0, slots[i]])
  // ses hauteurs sont déjà dans `top` et `low`
  return { at: [x, 0, z] as P3, turn: Math.PI / 2, top: toWorld(l, [0, top, 0])[1], low: toWorld(l, [0, top - SHELF_THICK - TALL - 6, 0])[1] }
}
export const longLevel = (l: Layout) => {
  const { wall, floor } = clampRack(l)
  const { long, high, thick, mid, hooks, out } = LONG_LEVEL
  const end = ladderBox(l).to[2]
  const from: P3 = [wall - out - thick, floor + mid - high / 2, end - long]
  const to: P3 = [wall - out, floor + mid + high / 2, end]
  return { from, to, wall, hooks: [from[2] + hooks, to[2] - hooks].map((z): P3 => [wall, from[1], z]) }
}
/** La rallonge à butée rangée, dans le repère de l'établi : où va son milieu, et sa boîte ; sa longueur suit le mur. */
export const outriggerHung = (l: Layout) => {
  const { wall, floor } = clampRack(l)
  const parts = outrigger()
  const low = [0, 1, 2].map((k) => Math.min(...parts.map((p) => p.from[k])))
  const high = [0, 1, 2].map((k) => Math.max(...parts.map((p) => p.to[k])))
  const [wide, thick, long] = high.map((v, k) => v - low[k])
  const start = 2 * PINGPONG.ease + PINGPONG.long + 20
  const [x, y, z] = toWorld(l, [wall - 2, floor + HOLD.low, start])
  return { from: [x, y, z - long] as P3, to: [x + thick, y + wide, z] as P3, middle: low.map((v, k) => (v + high[k]) / 2) as P3, hooks: HOLD.hooks.map((v): P3 => [x - 2, y + wide / 2 + OUTRIGGER.gap / 2, z - long / 2 - (v - (low[2] + high[2]) / 2)]) }
}
/** Planche de contreplaqué de 3 mm d'où sortent ces morceaux, à sa demande, et son bord perdu. */
export const SMALL_SHEET = { side: 300, margin: 5 }
/** Un morceau d'une épaisseur, `layer` 0 dessous : u le long du mur depuis le milieu, v depuis le mur. */
export interface ClampPlate { what: 'râtelier' | 'tablette'; layer: 0 | 1; outer: [number, number][] }
/** Les morceaux : les joints d'une épaisseur ne tombent jamais sur ceux de l'autre, ni dans une fente. */
export const clampPlates = (): ClampPlate[] => {
  const { wide, back } = CLAMPS.slot
  const half = LONG / 2
  const slots = Array.from({ length: CLAMPS.count }, (_, i) => (i - (CLAMPS.count - 1) / 2) * CLAMPS.pitch)
  const cut = (what: ClampPlate['what'], seams: number[], deep: number, notches: number[]) => ([0, 1] as const).flatMap((layer) => {
    const at = layer ? seams.map((u) => -u).reverse() : seams
    return at.slice(1).map((b, i): ClampPlate => {
      const a = at[i]
      const teeth = notches.filter((u) => u > a && u < b).flatMap((u): [number, number][] => [[u - wide / 2, deep], [u - wide / 2, back], [u + wide / 2, back], [u + wide / 2, deep]])
      return { what, layer, outer: [[a, 0], [a, deep], ...teeth, [b, deep], [b, 0]] }
    })
  })
  return [...cut('râtelier', [-half, -3 * CLAMPS.pitch, CLAMPS.pitch, 5 * CLAMPS.pitch, half], CLAMPS.deep, slots), ...cut('tablette', [-PRESSES.long / 2, 65, PRESSES.long / 2], PRESSES.deep, [])]
}
/** Planches de 300 × 300 à prévoir pour eux, comptées en rectangles. */
export const smallSheets = (): number => {
  const side = SMALL_SHEET.side - 2 * SMALL_SHEET.margin
  return packSheets(clampPlates().map(({ outer }, i) => {
    const size = [0, 1].map((k) => Math.max(...outer.map((p) => p[k])) - Math.min(...outer.map((p) => p[k])))
    return { name: String(i), long: Math.max(...size), wide: Math.min(...size) }
  }), { length: side, width: side }, 2, 200).length
}
