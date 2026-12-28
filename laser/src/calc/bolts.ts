import { BEAM, COMB, DRIVE, HEAD, HEAD_DRIVE, HGR, IDLER, MGN, MOUNT, PLATE, PLATE_BOTTOM, SIDE, SLAT, type Vec } from './layout.ts'

export type Group = 'fixe' | 'poutre' | 'tete' | 'plaque' | 'capot'
export interface Bolt {
  use: string
  size: 'M3' | 'M4' | 'M5' | 'M6'
  length: number
  /** Sous la tête, puis sens de la vis. */
  at: Vec
  dir: Vec
  head: 'cylindrique' | 'fraisée' | 'bombée'
  /** Ce que la vis traverse. */
  grip: number
  into: 'écrou en T' | 'chariot' | 'moteur' | 'alu taraudé' | 'écrou freiné' | 'molette'
  group: Group
}
const list: Bolt[] = []
const add = (b: Bolt) => list.push(b)
/** Places des trous d'un rail, depuis son milieu. */
export const railHoles = (r: { length: number; pitch: number; end: number }): number[] => Array.from({ length: Math.round((r.length - 2 * r.end) / r.pitch) + 1 }, (_, i) => r.end - r.length / 2 + i * r.pitch)

for (const z of [SIDE.z, -SIDE.z]) for (const x of railHoles(HGR)) add({ use: 'Grands rails', size: 'M4', length: 16, at: [x, SIDE.top + 9.7, z], dir: [0, -1, 0], head: 'cylindrique', grip: 9.7, into: 'écrou en T', group: 'fixe' })
for (const y of HEAD.rails) for (const z of railHoles(MGN)) add({ use: 'Petits rails', size: 'M3', length: 10, at: [BEAM.half + 3.5, y, z], dir: [-1, 0, 0], head: 'cylindrique', grip: 3.5, into: 'écrou en T', group: 'poutre' })
for (const k of [1, -1]) {
  const [top, mid] = [PLATE_BOTTOM + PLATE.thick, HGR.block.holes / 2]
  for (const b of PLATE.blocks) for (const x of [-mid, mid]) for (const z of [-mid, mid]) add({ use: 'Plaques sur les grands chariots', size: 'M4', length: 16, at: [b + x, top, k * SIDE.z + z], dir: [0, -1, 0], head: 'fraisée', grip: PLATE.thick, into: 'chariot', group: 'poutre' })
  for (const z of [486, 564]) add({ use: 'Poutre sur ses plaques', size: 'M6', length: 20, at: [0, PLATE_BOTTOM, k * z], dir: [0, 1, 0], head: 'bombée', grip: PLATE.thick, into: 'écrou en T', group: 'poutre' })
  for (const x of [-15.5, 15.5]) for (const z of [-15.5, 15.5]) add({ use: 'Moteurs de la poutre', size: 'M3', length: 14, at: [DRIVE.x + x, PLATE_BOTTOM, k * DRIVE.z + z], dir: [0, 1, 0], head: 'fraisée', grip: PLATE.thick, into: 'moteur', group: 'poutre' })
  for (const x of [-DRIVE.spread, DRIVE.spread]) add({ use: 'Renvois des courroies des rails', size: 'M5', length: 30, at: [DRIVE.x + x, top, k * (DRIVE.z + DRIVE.off)], dir: [0, -1, 0], head: 'fraisée', grip: PLATE.thick + IDLER.high + 2, into: 'écrou freiné', group: 'poutre' })
  for (const z of [512, 558]) add({ use: 'Cornières de la courroie de tête', size: 'M6', length: 14, at: [-BEAM.half - HEAD_DRIVE.thick, 110, k * z], dir: [1, 0, 0], head: 'bombée', grip: HEAD_DRIVE.thick, into: 'écrou en T', group: 'poutre' })
}
for (const x of [-15.5, 15.5]) for (const z of [-15.5, 15.5]) add({ use: 'Moteur de la tête', size: 'M3', length: 10, at: [x, HEAD_DRIVE.wing[0], -HEAD_DRIVE.z + z], dir: [0, 1, 0], head: 'fraisée', grip: HEAD_DRIVE.thick, into: 'moteur', group: 'poutre' })
add({ use: 'Renvoi de la courroie de tête', size: 'M5', length: 25, at: [0, HEAD_DRIVE.wing[1], HEAD_DRIVE.z], dir: [0, -1, 0], head: 'fraisée', grip: HEAD_DRIVE.thick + IDLER.high, into: 'écrou freiné', group: 'poutre' })
for (const y of HEAD.rails) for (const b of HEAD.blocks) for (const dy of [-10, 10]) for (const dz of [-10, 10]) add({ use: 'Plaque de tête', size: 'M3', length: 10, at: [HEAD.x[1], y + dy, b + dz], dir: [-1, 0, 0], head: 'fraisée', grip: 8, into: 'chariot', group: 'tete' })
for (const [z, y] of MOUNT.knobs) add({ use: 'Réglage du module', size: 'M6', length: 30, at: [HEAD.x[0], y, z], dir: [1, 0, 0], head: 'fraisée', grip: 8 + MOUNT.thick, into: 'molette', group: 'tete' })
for (const k of [1, -1]) for (let i = 0; i < COMB.count; i++) for (const d of [-1, 1]) {
  // entre deux lames
  const c = (i - (COMB.count - 1) / 2) * COMB.piece
  const x = Math.round((c + d * 125 - 25) / SLAT.pitch) * SLAT.pitch + 25
  add({ use: 'Peignes des lames', size: 'M6', length: 18, at: [x, SIDE.top - 20, k * (SIDE.z - 20 - COMB.thick)], dir: [0, 0, k], head: 'bombée', grip: COMB.thick, into: 'écrou en T', group: 'fixe' })
}
export const BOLTS: readonly Bolt[] = list

/** Vis par taille, avec leur usage. */
export const boltCounts = () => {
  const out = new Map<string, { name: string; count: number; uses: Set<string> }>()
  for (const b of BOLTS) {
    const name = `${b.size} × ${b.length}, tête ${b.head}`
    const e = out.get(name) ?? { name, count: 0, uses: new Set<string>() }
    e.count++
    e.uses.add(b.use)
    out.set(name, e)
  }
  return [...out.values()].map((e) => ({ ...e, uses: [...e.uses] }))
}
/** Écrous en T à commander, par filetage. */
export const slotNuts = () => (['M3', 'M4', 'M6'] as const).map((size) => ({ size, count: BOLTS.filter((b) => b.into === 'écrou en T' && b.size === size).length }))
