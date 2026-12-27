import type { Drawing } from '#lib/drawing'

/** Couleurs des quatre feutres au départ. */
export const COLORS = ['#141416', '#1c56b8', '#c8282d', '#1f8a4c']
/** `dessin` : couleurs du SVG ; `bandes` : les quatre feutres, de haut en bas ; `0` à `3` : un seul feutre. */
export type Mode = 'dessin' | 'bandes' | '0' | '1' | '2' | '3'

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** Le feutre dont la couleur est la plus proche. */
export const nearest = (color: string, pens: string[]): number => {
  const c = rgb(color)
  const far = pens.map((p) => rgb(p).reduce((n, v, i) => n + (v - c[i]) ** 2, 0))
  return far.indexOf(Math.min(...far))
}

/** Le feutre de chaque trait. */
export const choosePens = (d: Drawing, mode: Mode, pens: string[]): number[] =>
  d.strokes.map((s, i) => {
    if (mode === 'dessin') return d.colors ? nearest(d.colors[i], pens) : 0
    if (mode !== 'bandes') return Number(mode)
    const middle = s.reduce((n, p) => n + p[1], 0) / s.length
    return Math.min(pens.length - 1, Math.max(0, Math.floor((middle / d.ratio) * pens.length)))
  })
