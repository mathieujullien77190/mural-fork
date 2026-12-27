import type { Point } from '../path/index.ts'

/** Noirceur (0 : blanc, 1 : noir) au point (x, y) ; l'image fait 1 de large, y vers le bas. */
export type Tone = (x: number, y: number) => number

/** Couches de traits croisés : angle (degrés), noirceur où la couche commence, puis où elle est complète. */
const LAYERS = [[-45, 0.03, 0.55], [45, 0.42, 0.85], [-12, 0.8, 1]] as const
/** Ordre d'apparition des lignes d'une couche : une sur huit, puis une sur quatre… Le gris monte sans marche. */
const ORDER = [0, 4, 2, 6, 1, 5, 3, 7]

/**
 * Rend une image par des hachures : plus c'est sombre, plus les lignes sont serrées puis croisées.
 * `pitch` : écart entre deux lignes, en part de la largeur. Les lignes vont et viennent, pour limiter les trajets à vide.
 * `turn` : angle ajouté à toutes les couches (degrés).
 */
export const hatch = (tone: Tone, ratio: number, pitch: number, turn = 0): Point[][] => {
  const out: Point[][] = []
  const step = pitch / 3
  const shortest = pitch * 1.5
  const reach = Math.hypot(1, ratio) / 2
  LAYERS.forEach(([angle, from, to]) => {
    const degrees = angle + turn
    const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)]
    const n = Math.floor(reach / pitch)
    for (let i = -n; i <= n; i++) {
      const level = from + ((to - from) * (ORDER[((i % 8) + 8) % 8] + 0.5)) / 8
      const at = (t: number): Point => [0.5 + t * c - i * pitch * s, ratio / 2 + t * s + i * pitch * c]
      const line: Point[][] = []
      let start: number | null = null
      let end = 0
      const close = () => {
        if (start !== null && end - start >= shortest) line.push([at(start), at(end)])
        start = null
      }
      for (let t = -reach; t <= reach; t += step) {
        const [x, y] = at(t)
        if (x >= 0 && x <= 1 && y >= 0 && y <= ratio && tone(x, y) > level) {
          start ??= t
          end = t
        } else if (start !== null && t - end > step * 1.5) close() // un trou d'un seul pas ne lève pas le stylo
      }
      close()
      out.push(...(i % 2 ? line.reverse().map((q) => q.reverse()) : line))
    }
  })
  return out
}

/** Lit une grille de noirceurs (w × h) entre ses points. */
export const gridTone = (grid: ArrayLike<number>, w: number, h: number): Tone => (x, y) => {
  const u = Math.min(w - 1.001, Math.max(0, x * w - 0.5))
  const v = Math.min(h - 1.001, Math.max(0, y * w - 0.5))
  const [i, j] = [Math.floor(u), Math.floor(v)]
  const [a, b] = [u - i, v - j]
  const k = j * w + i
  return (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + w] * (1 - a) + grid[k + w + 1] * a) * b
}
