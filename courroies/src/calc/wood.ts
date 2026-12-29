import { bounds, nameParts as name, type Point } from '#lib/cut'

/** Une planche de `wood/parts.json` (contours en mm, repère décrit dans scripts/wood.mjs). */
export interface Panel {
  id: string
  group: string
  category: string
  thickness: number
  outer: Point[]
  holes: Point[][]
  position: [number, number, number]
  rotation?: [number, number, number]
}
export interface NamedPanel extends Panel {
  /** Nom gravé à la découpe : F-01, C-07… */
  name: string
}

export type { Point }
export const nameParts = (panels: Panel[]): NamedPanel[] => name(panels)

/** Aire signée et centre d'un contour. */
const areaOf = (ring: Point[]) => {
  let [a, x, y] = [0, 0, 0]
  ring.forEach(([x0, y0], i) => {
    const [x1, y1] = ring[(i + 1) % ring.length]
    const c = x0 * y1 - x1 * y0
    a += c / 2
    x += ((x0 + x1) * c) / 6
    y += ((y0 + y1) * c) / 6
  })
  return { area: Math.abs(a), x: x / a, y: y / a }
}

/** Volume (cm³) et centre z des planches qui font partie du robot (cale et boucles exclues). */
export const woodMass = (panels: Panel[]): { volume: number; z: number } => {
  let [volume, moment] = [0, 0]
  for (const p of panels) {
    if (p.category === 'Accessoires') continue
    const [, y0, , y1] = bounds(p.outer)
    const flat = p.rotation?.[0] === -90
    for (const [i, ring] of [p.outer, ...p.holes].entries()) {
      const c = areaOf(ring)
      const v = ((i ? -1 : 1) * c.area * p.thickness) / 1000
      volume += v
      moment += v * (p.position[2] + (flat ? c.y - (y0 + y1) / 2 : 0))
    }
  }
  return { volume, z: moment / volume }
}

export const WOODS = { peuplier: { label: 'Peuplier', density: 0.45 }, okoume: { label: 'Okoumé', density: 0.5 }, bouleau: { label: 'Bouleau', density: 0.68 } } as const
export type Wood = keyof typeof WOODS

/** Masses des modules (g) et position z de leur centre : ordres de grandeur, à remplacer par une pesée. */
const LOADS: [grams: number, z: number][] = [
  [70, 30.8], // carte
  [12, 14.6], // deux pilotes et dissipateurs
  [4, 9.4], // écran
  [14, -18], // servo
  [8, -42.7], // poulies
  [12, -42.7], // feutre
  [35, 0], // vis et écrous
  [25, 40], // fils
]
export const PULLEY_Z = -42.72

/** Masse (kg) et distance axes des poulies → centre de gravité (mm) du robot en bois. */
export const balance = (panels: Panel[], wood: Wood, motorGrams: number): { mass: number; axisToMass: number; woodGrams: number } => {
  const w = woodMass(panels)
  const woodGrams = w.volume * WOODS[wood].density
  const all: [number, number][] = [...LOADS, [2 * motorGrams, PULLEY_Z], [woodGrams, w.z]]
  const grams = all.reduce((s, [m]) => s + m, 0)
  return { mass: grams / 1000, axisToMass: all.reduce((s, [m, z]) => s + m * z, 0) / grams - PULLEY_Z, woodGrams }
}
