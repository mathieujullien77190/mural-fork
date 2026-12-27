/** Une planche de `wood/parts.json` (contours en mm, repère décrit dans scripts/wood.mjs). */
export type Point = [number, number]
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

const r3 = (v: number) => Math.round(v * 1000) / 1000
const bounds = (ring: Point[]) => {
  const xs = ring.map((p) => p[0])
  const ys = ring.map((p) => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/** Signature d'un contour, la même à 180° près. */
const signature = (p: Panel): string => {
  const rings = [p.outer, ...p.holes].map((r) => r.map(([x, y]): Point => [r3(x), r3(y)]))
  const [x0, y0, x1, y1] = bounds(rings[0])
  const text = (f: (x: number, y: number) => Point) =>
    rings
      .map((r) => r.map(([x, y]) => f(x - x0, y - y0)).map((q) => `${r3(q[0])},${r3(q[1])}`).sort().join(';'))
      .sort()
      .join('|')
  const a = text((x, y) => [x, y])
  const b = text((x, y) => [x1 - x0 - x, y1 - y0 - y])
  return a < b ? a : b
}

/** Noms des pièces, comme les numérote le projet CNC (`numberPanels` de src/models/toCutParts.ts) : un numéro par contour distinct et par famille, dans l'ordre du fichier. */
export const nameParts = (panels: Panel[]): NamedPanel[] => {
  const seen = new Map<string, string>()
  const next = new Map<string, number>()
  return panels.map((p) => {
    const key = `${p.id}|${p.thickness}|${signature(p)}`
    let name = seen.get(key)
    if (!name) {
      const n = (next.get(p.id) ?? 0) + 1
      next.set(p.id, n)
      name = `${p.id}-${String(n).padStart(2, '0')}`
      seen.set(key, name)
    }
    return { ...p, name }
  })
}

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
