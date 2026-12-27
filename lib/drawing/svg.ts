import { Color } from 'three'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import type { Point } from '../path/index.ts'
import { gridTone, hatch } from './hatch.ts'

export interface Drawing {
  /** Traits, à l'échelle où le dessin fait 1 de large, coin haut-gauche en (0, 0). */
  strokes: Point[][]
  /** Hauteur ÷ largeur. */
  ratio: number
  /** Couleur de chaque trait (#rrggbb), si le fichier en donne. */
  colors?: string[]
  /** Ce que le robot ne tracera pas. */
  notes: string[]
}

/** `colors` : couleur, et combien de traits de suite la prennent. */
export interface Packed {
  ratio: number
  strokes: number[][]
  colors?: (string | number)[][]
}

/** Dessin préparé de `lib/drawing/drawings/` : coordonnées entières, 10 000 = la largeur. */
export const unpack = (d: Packed): Drawing => ({
  ratio: d.ratio,
  notes: [],
  colors: d.colors?.flatMap(([color, n]) => Array<string>(Number(n)).fill(String(color))),
  strokes: d.strokes.map((s) => Array.from({ length: s.length / 2 }, (_, i): Point => [s[2 * i] / 10000, s[2 * i + 1] / 10000])),
})

/** Photo ou dessin en couleurs → hachures. `pitch` : écart entre deux lignes, en part de la largeur. */
export const readPhoto = async (file: Blob, pitch: number): Promise<Drawing> => {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('Cette image n’est pas lisible. Essaie en JPG ou PNG.')
  })
  const ratio = image.height / image.width
  if (ratio > 3) throw new Error('Image trop étroite : sa hauteur dépasse trois fois sa largeur.')
  const w = 800
  const h = Math.max(2, Math.round(w * ratio))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  if (!c) throw new Error('canevas 2D indisponible')
  c.fillStyle = '#fff'
  c.fillRect(0, 0, w, h)
  c.drawImage(image, 0, 0, w, h)
  const { data } = c.getImageData(0, 0, w, h)
  const dark = Float32Array.from({ length: w * h }, (_, i) => 1 - (0.2126 * data[4 * i] + 0.7152 * data[4 * i + 1] + 0.0722 * data[4 * i + 2]) / 255)
  // contraste étiré : 2 % des points tout blancs, 2 % tout noirs
  const sorted = Float32Array.from(dark).sort()
  const [low, high] = [sorted[Math.floor(0.02 * sorted.length)], sorted[Math.floor(0.98 * sorted.length)]]
  const span = Math.max(0.05, high - low)
  const strokes = hatch(gridTone(dark.map((v) => Math.min(1, Math.max(0, (v - low) / span)) ** 1.2), w, h), ratio, pitch)
  if (!strokes.length) throw new Error('Image toute blanche : rien à dessiner.')
  return { strokes, ratio, notes: ['Photo rendue en hachures.'] }
}

/** Le dessin en SVG, à donner au vrai robot. */
export const writeSvg = (d: Drawing): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${(1000 * d.ratio).toFixed(1)}"><g fill="none" stroke="#000" stroke-width="1">${d.strokes.map((s) => `<path d="M${s.map((p) => p.map((v) => (v * 1000).toFixed(1)).join(' ')).join('L')}"/>`).join('')}</g></svg>`

/** Lit un SVG : seulement les contours, comme un feutre peut les suivre. Rien du fichier n'est affiché ni exécuté. */
export const readSvg = (text: string): Drawing => {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const root = doc.documentElement
  if (doc.querySelector('parsererror') || root.nodeName !== 'svg') throw new Error('Ce fichier n’est pas un SVG lisible.')
  // le lecteur de three.js ne connaît que l'ancienne écriture des éléments répétés (xlink:href)
  for (const use of doc.querySelectorAll('use[href]')) use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', use.getAttribute('href')!)
  const strokes: Point[][] = []
  const colors: string[] = []
  for (const path of new SVGLoader().parse(new XMLSerializer().serializeToString(doc)).paths) {
    const style = (path.userData as { style?: { fill?: string; stroke?: string } } | undefined)?.style
    if ((style?.fill ?? 'none') === 'none' && (style?.stroke ?? 'none') === 'none') continue
    const paint = [style?.stroke, style?.fill].find((c) => c && c !== 'none') ?? '#000'
    // un dégradé (url) n'a pas de couleur à lui : noir
    const color = paint.startsWith('url') ? '#000000' : `#${new Color(paint).getHexString()}`
    for (const sub of path.subPaths) {
      const pts = sub.getPoints(24).map((q): Point => [q.x, q.y])
      if (pts.length > 1 && pts.every((q) => q.every(Number.isFinite))) {
        strokes.push(pts)
        colors.push(color)
      }
    }
  }
  const notes: string[] = []
  if (doc.querySelector('text')) notes.push('Textes ignorés : dans ton logiciel de dessin, convertis-les en chemins.')
  if (doc.querySelector('image')) notes.push('Photos ignorées : seuls les traits sont suivis.')
  if (!strokes.length) throw new Error(['Aucun trait à dessiner dans ce fichier.', ...notes].join(' '))
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const s of strokes)
    for (const [x, y] of s) {
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  // la page du dessin si tout y tient, sinon le cadre des traits
  const [vx, vy, vw, vh] = (root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number)
  const slack = 0.01 * vw
  if (vw > 0 && vh > 0 && x0 >= vx - slack && y0 >= vy - slack && x1 <= vx + vw + slack && y1 <= vy + vh + slack) [x0, y0, x1, y1] = [vx, vy, vx + vw, vy + vh]
  const w = x1 - x0
  if (!(w > 0) || (y1 - y0) / w > 3) throw new Error('Dessin trop étroit : sa hauteur dépasse trois fois sa largeur.')
  return { strokes: strokes.map((s) => s.map(([x, y]): Point => [(x - x0) / w, (y - y0) / w])), ratio: (y1 - y0) / w, colors, notes }
}
