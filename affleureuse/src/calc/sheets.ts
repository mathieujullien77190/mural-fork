import { PLATES, type Plate, type Point } from './plates.ts'

/** Panneau du commerce le plus courant (mm), et place laissée entre deux pièces pour l'outil. */
export const SHEET = { width: 1220, gap: 10 } as const
export interface Placed {
  plate: Plate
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
/** Range les planches d'une épaisseur par rangées, couchées, les plus hautes d'abord. Simple, pas optimal. */
export const layOut = (t: 6 | 12): { pieces: Placed[]; length: number } => {
  const { width: W, gap } = SHEET
  const todo = PLATES.filter((p) => p.t === t).map((plate) => {
    const b = bounds(plate.outline)
    return { plate, b, turn: b.height > b.width }
  })
  const size = (e: (typeof todo)[number]) => (e.turn ? [e.b.height, e.b.width] : [e.b.width, e.b.height])
  todo.sort((a, b) => size(b)[1] - size(a)[1] || size(b)[0] - size(a)[0])
  const rows: { y: number; height: number; x: number }[] = []
  let end = gap
  const pieces = todo.map((e): Placed => {
    const [w, h] = size(e)
    let row = rows.find((r) => r.height >= h && r.x + w + gap <= W)
    if (!row) {
      row = { y: end, height: h, x: gap }
      rows.push(row)
      end += h + gap
    }
    const [x, y] = [row.x, row.y]
    row.x += w + gap
    // quart de tour, jamais de miroir : une pièce de droite reste une pièce de droite
    const move = ([u, v]: Point): Point => (e.turn ? [x + (v - e.b.v), y + (u - e.b.u)] : [x + (u - e.b.u), y + (e.b.v + e.b.height - v)])
    return { plate: e.plate, outline: e.plate.outline.map(move), slots: e.plate.slots.map((s) => s.map(move)), round: e.plate.round.map(([u, v, r]) => [...move([u, v]), r]), x, y, width: w, height: h }
  })
  return { pieces, length: Math.ceil(end) }
}
const nb = (v: number) => String(Math.round(v * 100) / 100)
const path = (line: Point[]) => `M${line.map(([x, y]) => `${nb(x)} ${nb(y)}`).join('L')}Z`
/** Plan à l'échelle 1 (mm) : découpe en noir, noms en bleu. */
export const sheetSvg = (t: 6 | 12): string => {
  const { pieces, length } = layOut(t)
  const body = pieces.map((p) => `<path d="${path(p.outline)}${p.slots.map(path).join('')}"/>${p.round.map(([x, y, r]) => `<circle cx="${nb(x)}" cy="${nb(y)}" r="${nb(r)}"/>`).join('')}`).join('\n')
  const names = pieces.map((p) => {
    const size = Math.min(14, Math.max(4, (p.width - 6) / (p.plate.label.length * 0.55)))
    return `<text x="${nb(p.x + 4)}" y="${nb(p.y + p.height - 5)}" font-size="${nb(size)}">${p.plate.label}</text>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET.width}mm" height="${length}mm" viewBox="0 0 ${SHEET.width} ${length}">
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
  const rows = [12, 6].flatMap((t) =>
    PLATES.filter((p) => p.t === t).map((p) => {
      const b = bounds(p.outline)
      return `| ${p.label} | ${t} mm | ${nb(b.width)} × ${nb(b.height)} |`
    }),
  )
  return ['| Planche | Épaisseur | Taille (mm) |', '|---|---|---|', ...rows].join('\n')
}
