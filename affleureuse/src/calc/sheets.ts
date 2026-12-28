import { PLATES, type Plate, type Point } from './plates.ts'

/** Zone de la machine de l'utilisateur, un laser Sculpfun E1 Pro (projet cnc) : une planche par passage. `margin` : au bord ; `gap` : entre deux pièces (mm). */
export const SHEET = { width: 400, height: 320, margin: 5, gap: 4 } as const
export interface Placed {
  plate: Plate
  /** Numéro de la planche, depuis 0. */
  sheet: number
  /** Contours déjà posés sur le panneau, y vers le bas. */
  outline: Point[]
  slots: Point[][]
  round: [number, number, number][]
  x: number
  y: number
  width: number
  height: number
}
const bounds = (line: Point[]) => {
  const [us, vs] = [line.map((p) => p[0]), line.map((p) => p[1])]
  return { u: Math.min(...us), v: Math.min(...vs), width: Math.max(...us) - Math.min(...us), height: Math.max(...vs) - Math.min(...vs) }
}
/** Range les pièces sur des planches, par rangées, couchées, les plus hautes d'abord. Simple, pas optimal. */
export const layOut = (): { pieces: Placed[]; count: number } => {
  const { width: W, height: H, margin, gap } = SHEET
  const todo = PLATES.map((plate) => {
    const b = bounds(plate.outline)
    return { plate, b, turn: b.height > b.width }
  })
  const size = (e: (typeof todo)[number]) => (e.turn ? [e.b.height, e.b.width] : [e.b.width, e.b.height])
  todo.sort((a, b) => size(b)[1] - size(a)[1] || size(b)[0] - size(a)[0])
  const rows: { sheet: number; y: number; height: number; x: number }[] = []
  // hauteur prise sur chaque planche
  const used: number[] = []
  const pieces = todo.map((e): Placed => {
    const [w, h] = size(e)
    if (w > W - 2 * margin || h > H - 2 * margin) throw new Error(`${e.plate.label} : trop grande pour la machine`)
    let row = rows.find((r) => r.height >= h && r.x + w <= W - margin)
    if (!row) {
      let sheet = used.findIndex((y) => y + h <= H - margin)
      if (sheet < 0) sheet = used.push(margin) - 1
      row = { sheet, y: used[sheet], height: h, x: margin }
      rows.push(row)
      used[sheet] += h + gap
    }
    const [x, y] = [row.x, row.y]
    row.x += w + gap
    // quart de tour, jamais de miroir : une pièce de droite reste une pièce de droite
    const move = ([u, v]: Point): Point => (e.turn ? [x + (v - e.b.v), y + (u - e.b.u)] : [x + (u - e.b.u), y + (e.b.v + e.b.height - v)])
    return { plate: e.plate, sheet: row.sheet, outline: e.plate.outline.map(move), slots: e.plate.slots.map((s) => s.map(move)), round: e.plate.round.map(([u, v, r]) => [...move([u, v]), r]), x, y, width: w, height: h }
  })
  return { pieces, count: used.length }
}
const nb = (v: number) => String(Math.round(v * 100) / 100)
const path = (line: Point[]) => `M${line.map(([x, y]) => `${nb(x)} ${nb(y)}`).join('L')}Z`
/** Plan d'une planche, à l'échelle 1 (mm) : découpe en noir, noms en bleu. */
export const sheetSvg = (sheet: number): string => {
  const pieces = layOut().pieces.filter((p) => p.sheet === sheet)
  const body = pieces.map((p) => `<path d="${path(p.outline)}${p.slots.map(path).join('')}"/>${p.round.map(([x, y, r]) => `<circle cx="${nb(x)}" cy="${nb(y)}" r="${nb(r)}"/>`).join('')}`).join('\n')
  const names = pieces.map((p) => {
    const size = Math.min(14, Math.max(4, (p.width - 6) / (p.plate.label.length * 0.55)))
    return `<text x="${nb(p.x + 4)}" y="${nb(p.y + p.height - 5)}" font-size="${nb(size)}">${p.plate.label}</text>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET.width}mm" height="${SHEET.height}mm" viewBox="0 0 ${SHEET.width} ${SHEET.height}">
<g id="decoupe" fill="none" stroke="#000" stroke-width="0.4">
${body}
</g>
<g id="noms" fill="#1f5f99" font-family="sans-serif">
${names.join('\n')}
</g>
</svg>
`
}
/** Tableau des planches, pour la page. */
export const plateTable = (): string => {
  const rows = PLATES.map((p) => {
    const b = bounds(p.outline)
    return `| ${p.label} | ${nb(b.width)} × ${nb(b.height)} |`
  })
  return ['| Planche | Taille (mm) |', '|---|---|', ...rows].join('\n')
}
