import type { Panel } from './wood.ts'

/** Vis M3 du robot, dans son repère (x droite, y hauteur depuis le mur, z bas). Places relevées sur les trous des pièces. */
export interface ScrewSet {
  id: string
  length: number
  /** Sens de la pointe. */
  dir: [number, number, number]
  /** Dessous de la tête. */
  at: [number, number, number][]
  /** Élément de la vue 3D que ces vis tiennent. */
  part: string
  /** Groupe de bois ou module qui, caché dans une étape, cache aussi ces vis. */
  host: string
}

const DOWN: ScrewSet['dir'] = [0, -1, 0]
const UP: ScrewSet['dir'] = [0, 1, 0]
/** Les mêmes à gauche et à droite. */
const both = (y: number, ...xz: [number, number][]): ScrewSet['at'] => xz.flatMap(([x, z]): ScrewSet['at'] => [[-x, y, z], [x, y, z]])

export const SCREWS: ScrewSet[] = [
  { id: 'butees', length: 12, dir: DOWN, at: [[-81, 42, -47.6], [80.8, 42, -47.6]], part: 'w-motor', host: 'plaque' },
  { id: 'moteurs', length: 25, dir: UP, at: both(33, [29.27, -27.22], [29.27, -58.22], [60.25, -27.22]), part: 'w-motor', host: 'moteur-gauche' },
  { id: 'roulements', length: 10, dir: DOWN, at: both(43, [44.75, -31.9]), part: 'bearings', host: 'bearings' },
  { id: 'carte', length: 6, dir: DOWN, at: both(7.6, [41, -0.2], [41, 61.8]), part: 'board', host: 'board' },
  { id: 'porte-moteurs', length: 8, dir: DOWN, at: both(36, [16.9, -64.6], [69.6, -20.9], [16.6, -31.6]), part: 'w-motor', host: 'moteur-gauche' },
  { id: 'ecran', length: 12, dir: DOWN, at: [[1.15, 42, 0.16], [1.15, 42, 18.62]], part: 'w-screen', host: 'ecran-bride' },
  { id: 'capot-coins', length: 14, dir: DOWN, at: both(15, [49.4, -3], [49.4, 65.4]), part: 'w-cover', host: 'capot' },
  { id: 'capot-milieu', length: 8, dir: DOWN, at: [[0, 36, -25.57]], part: 'w-cover', host: 'capot' },
]

/** Écrous M3 (5,5 mm sur plats, 2,4 mm d'épaisseur) des vis `screws` : face serrée contre le bois, sur l'axe de la vis. L'écrou du feutre est dessiné avec sa vis à main. */
export interface NutSet {
  screws: string
  /** Cote de cette face, le long de la vis. */
  level: number
}
export const NUTS: NutSet[] = [
  { screws: 'butees', level: 33 },
  { screws: 'roulements', level: 36 },
  { screws: 'carte', level: 3 },
  { screws: 'porte-moteurs', level: 30 },
  { screws: 'ecran', level: 33 },
  { screws: 'capot-coins', level: 3 },
  { screws: 'capot-milieu', level: 30 },
]
export const NUT = { width: 5.5, height: 2.4 }

/** Pièce à plat dont le logement à six pans reçoit l'écrou centré en (x, z), et l'angle d'un de ses sommets. */
export const nutPocket = <P extends Panel>(panels: P[], x: number, level: number, z: number): { panel: P; angle: number } | null => {
  for (const panel of panels) {
    if (panel.rotation?.[0] !== -90 || Math.abs(panel.position[1] - (level - 1.5)) > 0.1) continue
    const mid = [0, 1].map((k) => (Math.min(...panel.outer.map((q) => q[k])) + Math.max(...panel.outer.map((q) => q[k]))) / 2)
    for (const h of panel.holes) {
      if (h.length !== 6) continue
      const c = [0, 1].map((k) => h.reduce((s, q) => s + q[k], 0) / 6)
      if (Math.hypot(panel.position[0] + c[0] - mid[0] - x, panel.position[2] + c[1] - mid[1] - z) < 0.2) return { panel, angle: Math.atan2(h[0][1] - c[1], h[0][0] - c[0]) }
    }
  }
  return null
}
