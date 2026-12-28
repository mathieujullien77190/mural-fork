import type { Drawing } from '#lib/drawing'

/** Les quatre couleurs au départ : une seule en place à la fois, changée à la main. */
export const COLORS = ['#141416', '#1c56b8', '#c8282d', '#1f8a4c']

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** Le feutre dont la couleur est la plus proche. */
export const nearest = (color: string, pens: readonly string[] = COLORS): number => {
  const c = rgb(color)
  const far = pens.map((p) => rgb(p).reduce((n, v, i) => n + (v - c[i]) ** 2, 0))
  return far.indexOf(Math.min(...far))
}

/** Le feutre de chaque trait : le plus proche de sa couleur, ou le premier si le dessin n'en a pas. */
export const choosePens = (d: Drawing): number[] => d.strokes.map((_, i) => (d.colors ? nearest(d.colors[i]) : 0))
