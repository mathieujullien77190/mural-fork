import { BLOCK, BOARD_AT, FENCE, LIFT, NUT8, RAIL, SWITCH, TABLE } from './layout.ts'
import { CLAMP, FENCE_HOLES, FENCE_SWITCH, GUARD, INSERT_SCREWS, LIFT_HOLES, LIFT_SWITCH, LOCK, type Moving } from './plates.ts'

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
  washer?: true
  into: 'écrou' | 'écrou freiné' | 'patin' | 'moteur' | 'écrou anti-jeu' | 'molette'
  /** De sous la tête à l'entrée du filet qui la reçoit. */
  grip: number
}
const R = [-1, 1]
const four = (d: number) => R.flatMap((a) => R.map((b) => [a * d, b * d]))

export const BOLTS: Bolt[] = [
  // rails : vis dans leur lamage, écrou derrière la planche
  ...R.flatMap((k) => LIFT_HOLES.map((y): Bolt => ({ use: 'Rails de la hauteur', size: 'M3', length: 20, head: 'cylindrique', group: 'fixe', at: [k * LIFT.rail.x, y, -73 + RAIL.height - 4.5], dir: [0, 0, -1], into: 'écrou', grip: 15.5 }))),
  ...R.flatMap((k) => FENCE_HOLES.map((z): Bolt => ({ use: 'Rails de la butée', size: 'M3', length: 20, head: 'cylindrique', group: 'fixe', at: [k * (288 + RAIL.height - 4.5), FENCE.rail.y, z], dir: [-k, 0, 0], into: 'écrou', grip: 15.5 }))),
  // patins : trous de 3,5 mm de profondeur, la rondelle évite de toucher le fond
  ...R.flatMap((k) => LIFT.blocks.flatMap((y) => four(BLOCK.holes).map(([a, b]): Bolt => ({ use: 'Patins de la hauteur', size: 'M3', length: 16, head: 'cylindrique', group: 'chariot', at: [k * LIFT.rail.x + a, y + b, -47.5], dir: [0, 0, -1], washer: true, into: 'patin', grip: 12.5 })))),
  ...R.flatMap((k) => FENCE.blocks.flatMap((z) => four(BLOCK.holes).map(([a, b]): Bolt => ({ use: 'Patins de la butée', size: 'M3', length: 16, head: 'cylindrique', group: 'butee', at: [k * 313.5, FENCE.rail.y + b, z + a], dir: [-k, 0, 0], washer: true, into: 'patin', grip: 12.5 })))),
  // moteurs
  ...four(15.5).map(([a, b]): Bolt => ({ use: 'Moteurs', size: 'M3', length: 16, head: 'cylindrique', group: 'fixe', at: [a, LIFT.motor + 12.5, LIFT.z + b], dir: [0, -1, 0], washer: true, into: 'moteur', grip: 12.5 })),
  ...R.flatMap((k) => four(15.5).map(([a, b]): Bolt => ({ use: 'Moteurs', size: 'M3', length: 16, head: 'cylindrique', group: 'fixe', at: [k * FENCE.x + a, FENCE.y + b, FENCE.motor + 12.5], dir: [0, 0, -1], washer: true, into: 'moteur', grip: 12.5 }))),
  // écrous anti-jeu : leur bride est taraudée
  ...R.map((k): Bolt => ({ use: 'Écrous anti-jeu', size: 'M3', length: 16, head: 'cylindrique', group: 'chariot', at: [k * NUT8.holes, -172, LIFT.z], dir: [0, 1, 0], into: 'écrou anti-jeu', grip: 12 })),
  ...R.flatMap((k) => R.map((s): Bolt => ({ use: 'Écrous anti-jeu', size: 'M3', length: 16, head: 'cylindrique', group: 'butee', at: [k * FENCE.x, FENCE.y + s * NUT8.holes, -68], dir: [0, 0, 1], into: 'écrou anti-jeu', grip: 12 }))),
  // paliers
  ...R.map((k): Bolt => ({ use: 'Paliers', size: 'M4', length: 25, head: 'cylindrique', group: 'fixe', at: [k * 18, LIFT.bearing + 5, LIFT.z], dir: [0, -1, 0], into: 'écrou', grip: 17 })),
  ...R.flatMap((k) => R.map((s): Bolt => ({ use: 'Paliers', size: 'M4', length: 25, head: 'cylindrique', group: 'fixe', at: [k * FENCE.x, FENCE.y + s * 18, FENCE.bearing + 5], dir: [0, 0, -1], into: 'écrou', grip: 17 }))),
  // contacts
  ...R.map((k): Bolt => ({ use: 'Contacts', size: 'M3', length: 20, head: 'cylindrique', group: 'fixe', at: [LIFT_SWITCH[0], LIFT.home - 224 - SWITCH.high + 1.6, LIFT_SWITCH[1] + k * SWITCH.holes], dir: [0, -1, 0], into: 'écrou', grip: 13.6 })),
  ...R.flatMap((k) => R.map((s): Bolt => ({ use: 'Contacts', size: 'M3', length: 20, head: 'cylindrique', group: 'fixe', at: [k * FENCE_SWITCH[0], FENCE_SWITCH[1] + s * SWITCH.holes, FENCE.bearing + 1.6], dir: [0, 0, -1], into: 'écrou', grip: 13.6 }))),
  ...INSERT_SCREWS.map(([x, z]): Bolt => ({ use: 'Anneau', size: 'M3', length: 25, head: 'fraisée', group: 'fixe', at: [x, 0, z], dir: [0, -1, 0], into: 'écrou', grip: TABLE.thick })),
  ...R.flatMap((a) => R.map((b): Bolt => ({ use: 'Carte, sur entretoises de 10 mm', size: 'M3', length: 30, head: 'cylindrique', group: 'fixe', at: [a * 41, BOARD_AT.y + b * 31, BOARD_AT.z - 1.6], dir: [0, 0, 1], into: 'écrou', grip: 23.6 }))),
  // à la main
  { use: 'Serrage du collier', size: 'M6', length: 60, head: 'japy', group: 'chariot', at: [-CLAMP.half, CLAMP.y, CLAMP.z], dir: [1, 0, 0], into: 'écrou freiné', grip: 2 * CLAMP.half },
  ...R.map((k): Bolt => ({ use: 'Blocage de la butée', size: 'M6', length: 60, head: 'japy', group: 'butee', at: [k * 276, LOCK[1], LOCK[0]], dir: [k, 0, 0], into: 'molette', grip: 37 })),
  ...R.map((k): Bolt => ({ use: 'Protecteur', size: 'M5', length: 40, head: 'japy', group: 'butee', at: [k * GUARD[0], GUARD[1], 12], dir: [0, 0, -1], into: 'molette', grip: 24 })),
  ...R.map((k): Bolt => ({ use: 'Vitre du protecteur', size: 'M3', length: 20, head: 'cylindrique', group: 'butee', at: [k * 58, 47, 20], dir: [0, 1, 0], into: 'écrou', grip: 15 })),
]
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
