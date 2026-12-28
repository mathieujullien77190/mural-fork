import type { Layout } from './layout.ts'

/** Plus grande bosse et plus grand creux du mur d'essai (mm). */
export const BUMP = 3
/** Écart visé entre deux points de la grille (mm). */
const STEP = 25
/** Bande plate au droit des rails, calés bien droits : demi-hauteur, puis retour progressif au relief (mm). */
const FLAT = { half: 25, ramp: 90 } as const

export interface Relief {
  /** Partie bosselée du mur, entre les bandes des rails. */
  x: number
  y: number
  width: number
  height: number
  columns: number
  rows: number
  /** Hauteurs aux points de la grille, ligne par ligne : positif vers soi. */
  values: Float32Array
  /** Hauteur du mur en ce point (mm) ; 0 hors de la partie bosselée. */
  at: (x: number, y: number) => number
}

/** Suite de nombres entre 0 et 1, toujours la même pour un même départ. */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const smooth = (v: number) => {
  const t = Math.min(1, Math.max(0, v))
  return t * t * (3 - 2 * t)
}

/** Mur bosselé au hasard : bosses et creux arrondis de 10 à 50 cm de large, le plus fort atteint juste `BUMP`. */
export const createRelief = (l: Layout, seed: number): Relief => {
  const next = random(seed)
  const [x, y] = [5, l.rail.top + FLAT.half]
  const [width, height] = [l.wall.width - 10, l.rail.bottom - FLAT.half - y]
  const [columns, rows] = [Math.ceil(width / STEP), Math.ceil(height / STEP)]
  const bumps = Array.from({ length: Math.ceil((width * height) / 60000) }, () => ({ x: x + next() * width, y: y + next() * height, r: 40 + 90 * next() ** 2, h: next() * 2 - 1 }))
  const values = new Float32Array((columns + 1) * (rows + 1))
  let most = 0
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const [px, py] = [(i / columns) * width, (j / rows) * height]
      // à plat sur les bords, pour rejoindre le reste du mur sans marche
      const edge = smooth(Math.min(py, height - py) / FLAT.ramp) * smooth(Math.min(px, width - px) / FLAT.ramp)
      let v = 0
      for (const b of bumps) {
        const d = ((x + px - b.x) ** 2 + (y + py - b.y) ** 2) / (2 * b.r ** 2)
        if (d < 12) v += b.h * Math.exp(-d)
      }
      values[j * (columns + 1) + i] = v * edge
      most = Math.max(most, Math.abs(v * edge))
    }
  for (let k = 0; k < values.length; k++) values[k] *= BUMP / most
  const at = (px: number, py: number) => {
    const [u, v] = [((px - x) / width) * columns, ((py - y) / height) * rows]
    if (u < 0 || v < 0 || u > columns || v > rows) return 0
    const [i, j] = [Math.min(columns - 1, Math.floor(u)), Math.min(rows - 1, Math.floor(v))]
    const [a, b, k] = [u - i, v - j, j * (columns + 1) + i]
    return (values[k] * (1 - a) + values[k + 1] * a) * (1 - b) + (values[k + columns + 1] * (1 - a) + values[k + columns + 2] * a) * b
  }
  return { x, y, width, height, columns, rows, values, at }
}
