import type { Drawing } from '#lib/drawing'

/** Les quatre couleurs au départ : une seule en place à la fois, changée à la main. */
export const COLORS = ['#141416', '#1c56b8', '#c8282d', '#1f8a4c']
/** `dessin` : couleurs du SVG ; `bandes` : les quatre couleurs, de haut en bas ; `0` à `3` : une seule. */
export type Mode = 'dessin' | 'bandes' | '0' | '1' | '2' | '3'

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** Le feutre dont la couleur est la plus proche. */
export const nearest = (color: string, pens: string[]): number => {
  const c = rgb(color)
  const far = pens.map((p) => rgb(p).reduce((n, v, i) => n + (v - c[i]) ** 2, 0))
  return far.indexOf(Math.min(...far))
}

/** Le feutre d'une couleur du dessin. Couleur de départ d'un feutre : elle désigne ce feutre, même s'il a changé de couleur depuis. */
const penOf = (color: string, pens: string[]): number => {
  const own = COLORS.indexOf(color.toLowerCase())
  return own >= 0 ? own : nearest(color, pens)
}

/** Le feutre de chaque trait. */
export const choosePens = (d: Drawing, mode: Mode, pens: string[]): number[] =>
  d.strokes.map((s, i) => {
    if (mode === 'dessin') return d.colors ? penOf(d.colors[i], pens) : 0
    if (mode !== 'bandes') return Number(mode)
    const middle = s.reduce((n, p) => n + p[1], 0) / s.length
    return Math.min(pens.length - 1, Math.max(0, Math.floor((middle / d.ratio) * pens.length)))
  })
