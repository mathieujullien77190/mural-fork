import { BEARING, BLOCK, BOARD_AT, FENCE, LIFT, NUT8, PLY, RAIL, SWITCH, TABLE } from './layout.ts'
import { CLAMP, FENCE_HOLES, FENCE_SWITCH, GUARD, LIFT_HOLES, INNER, LIFT_SWITCH, LOCK, NUT_FACE, PRESSER, STOP_AT, ZERO, type Moving } from './plates.ts'

export type Vec = [number, number, number]
export interface Bolt {
  use: string
  size: 'M3' | 'M4' | 'M5' | 'M6'
  length: number
  head: 'cylindrique' | 'fraisée' | 'japy'
  group: Moving
  /** Sous la tête (au ras, si elle est fraisée), et vers où va la pointe. */
  at: Vec
  dir: Vec
  /** Rondelle sous la tête. Sous chaque écrou, il y en a toujours une, en plus de `grip`. */
  washer?: true
  into: 'écrou' | 'écrou freiné' | 'patin' | 'moteur' | 'écrou anti-jeu' | 'molette'
  /** De sous la tête à l'entrée du filet qui la reçoit. */
  grip: number
}
export const ZERO_BOLT = 'Plaque de zéro'
const R = [-1, 1]
const four = (d: number) => R.flatMap((a) => R.map((b) => [a * d, b * d]))

export const BOLTS: Bolt[] = [
  // rails : vis dans leur lamage, écrou derrière la planche
  ...R.flatMap((k) => LIFT_HOLES.map((y): Bolt => ({ use: 'Rails de la hauteur', size: 'M3', length: 20, head: 'cylindrique', group: 'fixe', at: [k * LIFT.rail.x, y, -73 + RAIL.height - 4.5], dir: [0, 0, -1], into: 'écrou', grip: PLY + 3.5 }))),
  ...R.flatMap((k) => FENCE_HOLES.map((z): Bolt => ({ use: 'Rails de la butée', size: 'M3', length: 30, head: 'cylindrique', group: 'fixe', at: [k * (288 + RAIL.height - 4.5), FENCE.rail.y, z], dir: [-k, 0, 0], into: 'écrou', grip: 2 * PLY + 3.5 }))),
  // patins : trous de 3,5 mm de profondeur, la rondelle évite de toucher le fond
  ...R.flatMap((k) => LIFT.blocks.flatMap((y) => four(BLOCK.holes).map(([a, b]): Bolt => ({ use: 'Patins de la hauteur', size: 'M3', length: 14, head: 'cylindrique', group: 'chariot', at: [k * LIFT.rail.x + a, y + b, -60 + PLY + 0.5], dir: [0, 0, -1], washer: true, into: 'patin', grip: PLY + 0.5 })))),
  ...R.flatMap((k) => FENCE.blocks.flatMap((z) => four(BLOCK.holes).map(([a, b]): Bolt => ({ use: 'Patins de la butée', size: 'M3', length: 14, head: 'cylindrique', group: 'butee', at: [k * (301.5 + PLY), FENCE.rail.y + b, z + a], dir: [-k, 0, 0], washer: true, into: 'patin', grip: PLY + 0.5 })))),
  // moteurs
  ...four(15.5).map(([a, b]): Bolt => ({ use: 'Moteurs', size: 'M3', length: 14, head: 'cylindrique', group: 'fixe', at: [a, LIFT.motor + PLY + 0.5, LIFT.z + b], dir: [0, -1, 0], washer: true, into: 'moteur', grip: PLY + 0.5 })),
  ...R.flatMap((k) => four(15.5).map(([a, b]): Bolt => ({ use: 'Moteurs', size: 'M3', length: 14, head: 'cylindrique', group: 'fixe', at: [k * FENCE.x + a, FENCE.y + b, FENCE.motor + PLY + 0.5], dir: [0, 0, -1], washer: true, into: 'moteur', grip: PLY + 0.5 }))),
  // écrous anti-jeu : leur bride est taraudée
  ...R.map((k): Bolt => ({ use: 'Écrous anti-jeu', size: 'M3', length: 14, head: 'cylindrique', group: 'chariot', at: [k * NUT8.holes, NUT_FACE.lift - PLY - 0.5, LIFT.z], dir: [0, 1, 0], washer: true, into: 'écrou anti-jeu', grip: PLY + 0.5 })),
  ...R.flatMap((k) => R.map((s): Bolt => ({ use: 'Écrous anti-jeu', size: 'M3', length: 14, head: 'cylindrique', group: 'butee', at: [k * FENCE.x, FENCE.y + s * NUT8.holes, NUT_FACE.fence - PLY - 0.5], dir: [0, 0, 1], washer: true, into: 'écrou anti-jeu', grip: PLY + 0.5 }))),
  // paliers
  ...R.map((k): Bolt => ({ use: 'Paliers', size: 'M4', length: 20, head: 'cylindrique', group: 'fixe', at: [k * 18, LIFT.bearing + BEARING.base, LIFT.z], dir: [0, -1, 0], into: 'écrou', grip: PLY + BEARING.base })),
  ...R.flatMap((k) => R.map((s): Bolt => ({ use: 'Paliers', size: 'M4', length: 20, head: 'cylindrique', group: 'fixe', at: [k * FENCE.x, FENCE.y + s * 18, FENCE.bearing + BEARING.base], dir: [0, 0, -1], into: 'écrou', grip: PLY + BEARING.base }))),
  // contacts
  ...R.map((k): Bolt => ({ use: 'Contacts', size: 'M3', length: 20, head: 'cylindrique', group: 'fixe', at: [LIFT_SWITCH[0], LIFT.home + LIFT.foot - SWITCH.high + 1.6, LIFT_SWITCH[1] + k * SWITCH.holes], dir: [0, -1, 0], into: 'écrou', grip: PLY + 1.6 })),
  ...R.flatMap((k) => R.map((s): Bolt => ({ use: 'Contacts', size: 'M3', length: 20, head: 'cylindrique', group: 'fixe', at: [k * FENCE_SWITCH[0], FENCE_SWITCH[1] + s * SWITCH.holes, FENCE.bearing + 1.6], dir: [0, 0, -1], into: 'écrou', grip: PLY + 1.6 }))),
  ...R.flatMap((a) => R.map((b): Bolt => ({ use: 'Carte, sur entretoises de 10 mm', size: 'M3', length: 30, head: 'cylindrique', group: 'fixe', at: [a * 41, BOARD_AT.y + b * 31, BOARD_AT.z - 1.6], dir: [0, 0, 1], into: 'écrou', grip: PLY + 11.6 }))),
  // interrupteur : ses pattes font environ 4 mm
  ...[STOP_AT.top, STOP_AT.bottom].map((y): Bolt => ({ use: 'Arrêt d’urgence', size: 'M4', length: 20, head: 'cylindrique', group: 'fixe', at: [STOP_AT.x, y, STOP_AT.z + 4], dir: [0, 0, -1], into: 'écrou', grip: PLY + 4 })),
  // la tête est noyée dans la face lisse de la plaque, celle qui se pose sur la table ; la pince du fil noir mord le bout qui dépasse de l'autre côté
  { use: ZERO_BOLT, size: 'M3', length: 16, head: 'fraisée', group: 'fixe', at: [ZERO.screw[0], ZERO.screw[1], ZERO.z], dir: [0, 0, 1], into: 'écrou', grip: ZERO.thick + 1 },
  // à la main
  { use: 'Serrage du collier', size: 'M6', length: 60, head: 'japy', group: 'chariot', at: [-CLAMP.half, CLAMP.y, CLAMP.z], dir: [1, 0, 0], into: 'écrou freiné', grip: 2 * CLAMP.half },
  ...R.map((k): Bolt => ({ use: 'Blocage de la butée', size: 'M6', length: 60, head: 'japy', group: 'butee', at: [k * INNER, LOCK[1], LOCK[0]], dir: [k, 0, 0], into: 'molette', grip: 301 + PLY - INNER })),
  ...R.flatMap((k) => [GUARD, PRESSER].map(([x, y]): Bolt => ({ use: x === GUARD[0] ? 'Protecteur' : 'Cales de côté', size: 'M5', length: 40, head: 'japy', group: 'butee', at: [k * x, y, -2 * PLY], dir: [0, 0, 1], into: 'molette', grip: 3 * PLY }))),
]
/** Rondelles et écrous par taille : une rondelle sous chaque écrou, et sous les têtes qui appuient sur le bois. */
export const smallParts = (size: Bolt['size']): { washers: number; nuts: number } => {
  const list = BOLTS.filter((b) => b.size === size)
  const nuts = list.filter((b) => b.into.startsWith('écrou') && b.into !== 'écrou anti-jeu').length
  return { nuts, washers: nuts + list.filter((b) => b.washer).length }
}
/** Compte par taille et longueur, dans l'ordre. */
export const boltCounts = (): { name: string; count: number; uses: string[] }[] => {
  const all = new Map<string, { count: number; uses: Set<string> }>()
  for (const b of BOLTS) {
    const name = `${b.size} × ${b.length} ${b.head}`
    const e = all.get(name) ?? { count: 0, uses: new Set<string>() }
    e.count++
    e.uses.add(b.use)
    all.set(name, e)
  }
  return [...all].map(([name, e]) => ({ name, count: e.count, uses: [...e.uses] })).sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }))
}
