import { COMB, MODULE, SLAT } from './layout.ts'

export type Point = [number, number]
/** Un modèle de planche à découper sur le petit laser (400 × 320 mm), et combien il en faut. */
export interface Plate {
  label: string
  thick: number
  count: number
  outline: Point[]
  note: string
}
/** Entaille d'une lame : le laser retire déjà un peu de bois. */
export const NOTCH = 2.1
/** Peigne : [x depuis son milieu, y]. `index` : 0 à 4, de gauche à droite. */
export const comb = (index: number): Point[] => {
  const c = (index - (COMB.count - 1) / 2) * COMB.piece
  const [half, low] = [COMB.piece / 2, COMB.top - COMB.height]
  // les deux du bout s'arrêtent avant les équerres du cadre
  const [left, right] = [Math.max(-half, -920 - c), Math.min(half, 920 - c)]
  const out: Point[] = [[left, low], [right, low], [right, COMB.top]]
  for (let i = SLAT.count - 1; i >= 0; i--) {
    const x = SLAT.from + i * SLAT.pitch - c
    if (Math.abs(x) > half - 3) continue
    out.push([x + NOTCH / 2, COMB.top], [x + NOTCH / 2, -SLAT.height], [x - NOTCH / 2, -SLAT.height], [x - NOTCH / 2, COMB.top])
  }
  return [...out, [left, COMB.top]]
}
const box = (w: number, h: number): Point[] => [[0, 0], [w, 0], [w, h], [0, h]]
export const PLATES: Plate[] = [
  ...Array.from({ length: COMB.count }, (_, i): Plate => ({ label: `Peigne ${i + 1}`, thick: COMB.thick, count: 2, outline: comb(i), note: `${i + 1}e de gauche ; un devant, un derrière` })),
  { label: 'Jauge de distance', thick: 10, count: 1, outline: box(60, MODULE.focus), note: 'Entre le bois et le module : elle donne la bonne hauteur' },
]
const nb = (v: number) => String(Math.round(v * 100) / 100)
const size = (p: Plate) => {
  const [us, vs] = [p.outline.map((q) => q[0]), p.outline.map((q) => q[1])]
  return { u: Math.min(...us), v: Math.max(...vs), width: Math.max(...us) - Math.min(...us), height: Math.max(...vs) - Math.min(...vs) }
}
export const plateSize = (p: Plate) => size(p)
/** Plan à l'échelle 1 : toutes les pièces, l'une sous l'autre, sur une planche de 400 × 320. */
export const SHEET = { width: 400, height: 320, margin: 5, gap: 5 } as const
export const layOut = () => {
  let y: number = SHEET.margin
  return PLATES.map((p) => {
    const s = size(p)
    const at = { plate: p, x: SHEET.margin, y, ...s }
    y += s.height + SHEET.gap
    return at
  })
}
export const sheetSvg = (): string => {
  const pieces = layOut()
  const paths = pieces.map(({ plate, x, y, u, v }) => `<path d="M${plate.outline.map(([a, b]) => `${nb(x + a - u)} ${nb(y + v - b)}`).join('L')}Z"/>`)
  const names = pieces.map(({ plate, x, y, height }) => `<text x="${nb(x + 6)}" y="${nb(y + height - 4)}" font-size="7">${plate.label} (× ${plate.count})</text>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET.width}mm" height="${SHEET.height}mm" viewBox="0 0 ${SHEET.width} ${SHEET.height}">
<g id="decoupe" fill="none" stroke="#000" stroke-width="0.4">
${paths.join('\n')}
</g>
<g id="noms" fill="#1f5f99" font-family="sans-serif">
${names.join('\n')}
</g>
</svg>
`
}
export const plateTable = (): string => ['| Planche | Taille (mm) | Épaisseur | Nombre | |', '|---|---|---|---|---|', ...PLATES.map((p) => {
  const s = size(p)
  return `| ${p.label} | ${nb(s.width)} × ${nb(s.height)} | ${p.thick} mm | ${p.count} | ${p.note} |`
})].join('\n')
