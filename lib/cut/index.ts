// Noms des pièces à découper. Aucune dépendance : sert aussi aux scripts, hors navigateur.

export type Point = [number, number]
/** Une planche telle que le projet CNC la lit : `id`, sa famille en majuscules. */
export interface CutPanel {
  id: string
  thickness: number
  outer: Point[]
  holes: Point[][]
}

const r3 = (v: number) => Math.round(v * 1000) / 1000
/** Boîte d'un contour : gauche, haut, droite, bas. */
export const bounds = (ring: Point[]) => {
  const xs = ring.map((p) => p[0])
  const ys = ring.map((p) => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/** Signature d'un contour, la même à 180° près. */
const signature = (p: CutPanel): string => {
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
export const nameParts = <P extends CutPanel>(panels: P[]): (P & { name: string })[] => {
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
