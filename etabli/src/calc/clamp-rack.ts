import { PANEL, TALL, THIN, type Layout, type P3 } from './layout.ts'
import { PINGPONG, ladderBox, LADDER, toWorld } from './wood-rack.ts'
import type { Screw } from './screws.ts'

/**
 * Râtelier à serre-joints, à la demande de l'utilisateur : contre le mur du fond, sous l'échelle, à côté de la table de ping-pong. Une planche de MDF à fentes, en deux morceaux pour sortir des chutes, collée et vissée sur un chevron fixé au mur. La barre du serre-joint entre dans une fente, sa mâchoire fixe se couche sur la planche, vers le mur : son poids l'y garde.
 * `high` : son dessus, du sol ; `count` : les fentes ; `pitch` : de l'une à l'autre ; `slot` : leur largeur et jusqu'où elles vont, du mur ; `deep` : sa profondeur ; `gap` : de la table au râtelier ; `screws` : de la planche dans le chevron ; `anchors` : ses fixations au mur.
 */
export const CLAMPS = { high: 1180, count: 10, pitch: 80, slot: { wide: 12, back: 74 }, deep: 150, gap: 80, screws: 6, anchors: 3, mark: 'S1' }
const LONG = CLAMPS.count * CLAMPS.pitch + 50
type Part = { mark: string; name: string; from: P3; to: P3 }
/** Dans le repère du range-bois, comme l'échelle : x vers le mur du fond, z vers l'établi. */
export const clampRack = (l: Layout) => {
  const ladder = ladderBox(l)
  const wall = ladder.to[0] + LADDER.ease
  const floor = (ladder.from[1] + ladder.to[1]) / 2 - LADDER.mid
  const top = floor + CLAMPS.high
  const start = 2 * PINGPONG.ease + PINGPONG.long + CLAMPS.gap
  const middle = start + LONG / 2
  const batten: Part = { mark: CLAMPS.mark, name: 'Râtelier à serre-joints : chevron au mur', from: [wall - THIN, top - PANEL - TALL, start], to: [wall, top - PANEL, start + LONG] }
  const shelf: Part = { mark: '', name: 'Râtelier à serre-joints : planche à fentes', from: [wall - CLAMPS.deep, top - PANEL, start], to: [wall, top, start + LONG] }
  const slots = Array.from({ length: CLAMPS.count }, (_, i) => middle + (i - (CLAMPS.count - 1) / 2) * CLAMPS.pitch)
  const anchors = [-1, 0, 1].map((k): P3 => [batten.from[0], (batten.from[1] + batten.to[1]) / 2, middle + k * (LONG / 2 - 60)])
  // entre les fentes, tête noyée
  const screws = Array.from({ length: CLAMPS.screws }, (_, i): Screw => ({ at: [wall - THIN / 2, top, middle + (i - (CLAMPS.screws - 1) / 2) * 2 * CLAMPS.pitch], axis: 1, dir: -1, long: 40 }))
  const halves = [[start, middle], [middle, start + LONG]].map(([a, b]): Part => ({ ...shelf, from: [shelf.from[0], shelf.from[1], a], to: [wall, top, b] }))
  return { wall, floor, top, batten, shelf, halves, slots, anchors, screws, long: LONG }
}
/** Un serre-joint dans sa fente, dans le repère de l'établi : où mettre son repère, et son quart de tour. */
export const clampHung = (l: Layout, i: number) => {
  const { wall, top, slots } = clampRack(l)
  const [x, , z] = toWorld(l, [wall - CLAMPS.slot.back, 0, slots[i]])
  // ses hauteurs sont déjà dans `top` et `low`
  return { at: [x, 0, z] as P3, turn: Math.PI / 2, top: toWorld(l, [0, top, 0])[1], low: toWorld(l, [0, top - PANEL - TALL - 6, 0])[1] }
}
