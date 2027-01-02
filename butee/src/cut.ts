import { STOP_AXES, stopPlates, WOOD, type P3 } from './sizes.ts'

type Point = [number, number]
/** Parties de l'outil, leur couleur dans l'appli CNC ; `id` : début du nom gravé. */
export const GROUPS = [
  { id: 'K', name: 'Corps', color: '#cfe3f5' },
  { id: 'R', name: 'Bras', color: '#fbdcc0' },
  { id: 'E', name: 'Boîte et repose-téléphone', color: '#d5ebcf' },
] as const
/** Feuille : un quart d'une planche de 800 × 600 du magasin, trait de scie enlevé ; `margin` : son bord perdu. Passe dans sa machine, 400 × 320. */
export const SHEET = { width: 398, height: 298, margin: 5, gap: 4 } as const
/** Une planche du format `cnc-model` du projet CNC : u à droite, v vers le bas. */
export interface CncPanel { id: string; category: string; thickness: number; outer: Point[]; holes: Point[][]; position: P3; rotation: P3; snugDepths: number[] }
const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0
const spanOf = (ring: Point[]) => ([0, 1] as const).map((k) => [Math.min(...ring.map((p) => p[k])), Math.max(...ring.map((p) => p[k]))] as Point)
/** Angles d'une planche dont les bords vont vers `u` et `v` ; l'épaisseur va vers u × v. */
const anglesOf = (u: P3, v: P3): P3 => {
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const flat = Math.abs(n[0]) > 0.9999
  return [flat ? Math.atan2(v[2], v[1]) : Math.atan2(-n[1], n[2]), Math.asin(n[0]), flat ? 0 : Math.atan2(-v[0], u[0])].map((a) => r3((a * 180) / Math.PI)) as P3
}
/** Chaque planche, à sa place dans l'outil monté. */
export const cncPanels = (): CncPanel[] => stopPlates().map((p) => {
  const group = GROUPS[/^(Boîte|Repose)/.test(p.part) ? 2 : p.arm ? 1 : 0]
  const unit = (k: number) => [0, 1, 2].map((i) => Number(i === k)) as P3
  const [u, v] = STOP_AXES[p.axis].map(unit)
  const [cu, cv] = spanOf(p.outer).map(([a, b]) => (a + b) / 2)
  const flip = (ring: Point[]) => ring.map(([a, b]): Point => [r3(a), r3(-b)])
  const at = [0, 1, 2].map((i) => r3((i === p.axis ? p.at + WOOD / 2 : 0) + u[i] * cu + v[i] * cv)) as P3
  return { id: group.id, category: group.name, thickness: WOOD, outer: flip(p.outer), holes: p.holes.map(flip), position: at, rotation: anglesOf(u, v), snugDepths: [1, 2] }
})
/** Feuilles de sa machine, en rangées, comptées en rectangles : l'appli CNC, qui emboîte mieux, en demande un peu moins. */
export const sheetCount = (): number => {
  const [W, H] = [SHEET.width - 2 * SHEET.margin, SHEET.height - 2 * SHEET.margin]
  const sheets: { used: number; rows: { high: number; used: number }[] }[] = []
  const list = cncPanels().map((p) => spanOf(p.outer).map(([a, b]) => b - a + SHEET.gap).sort((a, b) => b - a)).sort((a, b) => b[1] - a[1])
  for (const [long, wide] of list) {
    const row = sheets.flatMap((s) => s.rows).find((r) => r.high >= wide && r.used + long <= W + SHEET.gap)
    if (row) { row.used += long; continue }
    let sheet = sheets.find((s) => s.used + wide <= H + SHEET.gap)
    if (!sheet) sheets.push((sheet = { used: 0, rows: [] }))
    sheet.used += wide
    sheet.rows.push({ high: wide, used: long })
  }
  return sheets.length
}
