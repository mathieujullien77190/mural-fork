/**
 * Toutes les découpes de l'établi en contreplaqué de 3 mm, dans un seul modèle pour le projet CNC, à la demande de l'utilisateur, à la place des plans SVG : caisse à copeaux, boîtes du fond, boîtes du tiroir, râtelier à serre-joints, butée automatique, gabarits de perçage, essais.
 * `npm run export-cnc:etabli` l'écrit. Contours aux cotes nominales : l'appli CNC serre elle-même les crans de 0,4 mm.
 */
import { flatParts, PLY, slotTest, SLOT, type FlatPart } from '#lib/jigs'
import { BOX, platesOf, TRAYS, type Panel, type Point } from './boxes.ts'
import { clampPlates } from './clamp-rack.ts'
import { packSheets } from './cuts.ts'
import { binAt, binPlates, BINS, letters, RACK, slats, TEST, type Bin } from './organizer.ts'
import { swirlPanels } from './separator.ts'
import { JIGS, wordsOf } from './templates.ts'
import type { P3 } from './layout.ts'

/** Un texte gravé : son milieu sur la planche, et la hauteur de ses capitales. `font` : police de l'appli CNC, la plus simple si absente. */
export interface CncWord { text: string; at: Point; high: number; font?: 'arial' }
export interface CncPanel {
  id: string
  category: string
  thickness: number
  /** u à droite, v vers le bas. */
  outer: Point[]
  holes: Point[][]
  /** Milieu de la planche, et ses angles (degrés, ordre XYZ). */
  position: P3
  rotation: P3
  words: CncWord[]
  snugDepths?: number[]
  rotate?: 'none'
}
/** Familles, dans l'ordre de découpe conseillé, avec leur couleur dans l'appli. */
export const FAMILIES = [
  { key: 'essai', name: 'Essais, à couper en premier', color: '#f6d9a8' },
  { key: 'gabarits', name: 'Gabarits de perçage', color: '#f3c6c0' },
  { key: 'copeaux', name: 'Caisse à copeaux', color: '#cfe3c6' },
  { key: 'fond', name: 'Boîtes du fond', color: '#c9dcee' },
  { key: 'tiroir', name: 'Boîtes du tiroir', color: '#dccfe8' },
  { key: 'serre-joints', name: 'Râtelier à serre-joints', color: '#f3e3a6' },
] as const
const family = Object.fromEntries(FAMILIES.map((f) => [f.key, f.name])) as Record<(typeof FAMILIES)[number]['key'], string>
/** Feuille de sa machine laser, et son bord perdu. */
export const CUT_SHEET = { width: 400, height: 320, margin: 5 }

const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0
/** Boîte d'un contour : [mini, maxi] en travers, puis en hauteur. */
export const spanOf = (ring: Point[]) => ([0, 1] as const).map((k) => [Math.min(...ring.map((p) => p[k])), Math.max(...ring.map((p) => p[k]))] as Point)
const middleOf = (ring: Point[]): Point => spanOf(ring).map(([a, b]) => (a + b) / 2) as Point
/** Angles d'une planche dont les bords vont vers `u` et `v` ; l'épaisseur va vers u × v. */
const anglesOf = (u: P3, v: P3): P3 => {
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const flat = Math.abs(n[0]) > 0.9999
  return [flat ? Math.atan2(v[2], v[1]) : Math.atan2(-n[1], n[2]), Math.asin(n[0]), flat ? 0 : Math.atan2(-v[0], u[0])].map((a) => r3((a * 180) / Math.PI)) as P3
}
/** Une planche d'une boîte ; `shift` : le coin de sa boîte dans la vue. */
const boardOf = (p: Panel, shift: P3, id: string, category: string, words: CncWord[] = []): CncPanel => {
  const [cx, cy] = middleOf(p.outline)
  const n: P3 = [p.u[1] * p.v[2] - p.u[2] * p.v[1], p.u[2] * p.v[0] - p.u[0] * p.v[2], p.u[0] * p.v[1] - p.u[1] * p.v[0]]
  const oval = p.hole && Array.from({ length: 48 }, (_, i): Point => {
    const a = (Math.PI * i) / 24
    return [r3(p.hole!.at[0] + p.hole!.half[0] * Math.cos(a)), r3(-p.hole!.at[1] + p.hole!.half[1] * Math.sin(a))]
  })
  return {
    id, category, thickness: BOX.wall,
    outer: p.outline.map(([a, b]) => [r3(a), r3(-b)]), holes: oval ? [oval] : [],
    position: p.at.map((v, i) => r3(v + shift[i] + p.u[i] * cx + p.v[i] * cy + (n[i] * BOX.wall) / 2)) as P3,
    rotation: anglesOf(p.u, p.v), words,
  }
}
/** Préfixes gravés sur les planches, une famille par boîte du fond. */
const TRAY_IDS: Record<string, string> = { mèches: 'ME', visseuse: 'VI', perceuse: 'PE', niveau: 'NI', tuyau: 'TU', crayons: 'CR', 'chargeur-1': 'CH', 'chargeur-2': 'CH' }
const BIN_IDS: Record<string, string> = { Dos: 'DO', Devant: 'DE', Côté: 'CO', Dessous: 'DS' }
/** Du plus clair pour l'appli : elle n'a ni « × » ni « Ø ». */
const plain = (text: string) => text.replaceAll('×', 'x').replaceAll('Ø', '').replaceAll('’', "'")
/** Une boîte du tiroir : son nom en grand dans le dos, côté intérieur. */
const binBoards = (b: Pick<Bin, 'wide' | 'deep' | 'floors'>, name: string, shift: P3, ids: Record<string, string>, category: string) =>
  binPlates(b).map((p) => boardOf(p, shift, ids[p.label], category, p.label === 'Dos' ? [{ text: plain(name), at: [p.wide / 2, -p.high / 2], high: letters(name, p.wide) * 0.72, font: 'arial' }] : []))
/** Une pièce de gabarit : à plat, puis à sa place, le dos en haut. */
const jigBoard = ({ side, shape, words }: FlatPart, place: { at: P3; turn: P3 }, id: string, category: string): CncPanel => ({
  id, category, thickness: PLY,
  outer: shape.outline.map(([a, b]) => [r3(a), r3(b)]), holes: shape.holes.map((h) => h.map(([a, b]): Point => [r3(a), r3(b)])),
  position: place.at.map(r3) as P3, rotation: place.turn,
  // la ligne de pied, puis le milieu des capitales
  words: words.map(({ text, at, size }) => ({ text: plain(text).normalize('NFD').replace(/[\u0300-\u036f]/g, ''), at: [at[0], at[1] - size * 0.36] as Point, high: size * 0.72 })),
  ...(side === 'test' ? { snugDepths: [] } : {}),
})
/** Toutes les planches. `slot` : largeur des fentes des gabarits, pour la mine du critérium. Dans la vue, chaque famille a son coin : rien n'y est à sa place sur l'établi. */
export const cncPanels = (slot = SLOT): CncPanel[] => {
  const out: CncPanel[] = []
  // essais, à droite : deux petites boîtes l'une sur l'autre, et les quatre largeurs de fente
  for (const floor of [0, 1]) out.push(...binBoards(TEST, 'Essai', [500, BOX.wall + floor * RACK.low, 0], { Dos: 'ES', Devant: 'ES', Côté: 'ES', Dessous: 'ES' }, family.essai))
  out.push(jigBoard(slotTest(), { at: [540, PLY / 2, 150], turn: [-90, 0, 0] }, 'EF', family.essai))
  // gabarits, devant, sur trois rangées
  JIGS.forEach((j, i) => {
    const parts = flatParts(j, wordsOf(j), slot)
    const [flank, back] = ['front', 'back'].map((k) => spanOf(parts.find((p) => p.side === k)!.shape.outline))
    const [along, wide] = [(flank[0][0] + flank[0][1]) / 2, (back[1][0] + back[1][1]) / 2]
    const [x, z, top] = [-560 + (i % 6) * 200, 400 + Math.floor(i / 6) * 130, 90]
    const down = (flank[1][0] + flank[1][1]) / 2
    const places: Record<FlatPart['side'], { at: P3; turn: P3 }> = {
      front: { at: [x + along, top - down, z + PLY / 2], turn: [0, 0, 0] },
      rear: { at: [x + along, top - down, z - 2 * wide - PLY / 2], turn: [0, 180, 0] },
      back: { at: [x + along, top + PLY / 2, z - wide], turn: [-90, 0, 0] },
      base: { at: [x + along, top - flank[1][1] + PLY / 2, z - wide], turn: [90, 0, 0] },
      stop: { at: [x - PLY / 2, top - j.cover / 2, z - wide], turn: [0, -90, 0] },
      test: { at: [0, 0, 0], turn: [0, 0, 0] },
    }
    out.push(...parts.map((p) => jigBoard(p, places[p.side], 'GA', family.gabarits)))
  })
  // caisse à copeaux, à gauche
  out.push(...swirlPanels().map((p): CncPanel => ({ holes: [], ...p, category: family.copeaux, rotation: ('rotation' in p ? p.rotation : [0, 0, 0]) as P3, position: [p.position[0] - 720, p.position[1], p.position[2]], words: [] })))
  // boîtes du fond, en rang derrière
  let x = -560
  for (const t of TRAYS) {
    out.push(...platesOf(t).map((p) => boardOf(p, [x, 0, -620], TRAY_IDS[t.id], family.fond)))
    x += t.wide + 25
  }
  // tiroir, au milieu, comme rangé dedans
  const corner: P3 = [(-RACK.cells[0] * RACK.pitch) / 2, 0, (RACK.cells[1] * RACK.pitch) / 2]
  for (const p of slats()) out.push(boardOf(p, corner, p.label.startsWith('Latte A') ? 'LA' : 'LB', family.tiroir))
  for (const b of BINS) out.push(...binBoards(b, b.name, binAt(b).map((v, i) => v + corner[i]) as P3, BIN_IDS, family.tiroir))
  // râtelier à serre-joints et tablette des presses, à droite des essais : deux épaisseurs, pris dans des planches de 300 × 300
  for (const { what, layer, outer } of clampPlates()) {
    const [cu, cv] = middleOf(outer)
    const [x, y, z] = what === 'râtelier' ? [1250, 300, -200] : [1020, 0, -200]
    out.push({ id: what === 'râtelier' ? 'RS' : 'TP', category: family['serre-joints'], thickness: PLY, outer, holes: [], position: [x + cu, y + (layer + 0.5) * PLY, z + cv], rotation: [-90, 0, 0], words: [], snugDepths: [] })
  }
  return out
}
/** Feuilles à prévoir, sans le râtelier, pris dans ses planches de 300 × 300 (`smallSheets`) ; comptées en rectangles : l'appli CNC, qui emboîte mieux, en demande un peu moins. */
export const sheetCount = (): number => {
  const { width, height, margin } = CUT_SHEET
  const list = cncPanels().filter((p) => p.category !== family['serre-joints']).map((p, i) => {
    const [[a, b], [c, d]] = spanOf(p.outer)
    return { name: String(i), long: b - a, wide: d - c }
  })
  return packSheets(list, { length: width - 2 * margin, width: height - 2 * margin }, 2, 20).length
}
