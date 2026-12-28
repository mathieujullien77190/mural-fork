import { nb } from '#lib/ui'
import { DROP, FOOT, NUT, PANEL, PLAY, SAW, SINK, WASHER, type Bolt, type Layout, type Piece, type Stock } from './layout.ts'

export const lengthOf = (p: Piece): number => Math.max(...p.to.map((v, i) => v - p.from[i]))
export const LUMBER: Stock[] = ['70 × 70', '45 × 95', '45 × 70']
/** Longueur d'une barre du commerce, et bois mangé par la lame. */
export const BAR = { length: 2400, kerf: 4 }
export const SHEET = { length: 2500, width: 1250 }
/** Pas d'une vis M8 : un tour. */
export const PITCH = 1.25

/** Pièces de bois, par section et par longueur. */
export const cutList = (l: Layout) => {
  const rows: { stock: Stock; name: string; length: number; count: number }[] = []
  for (const p of l.pieces) {
    if (p.stock === 'panneau') continue
    const length = Math.round(lengthOf(p))
    const same = rows.find((r) => r.name === p.name && r.stock === p.stock && r.length === length)
    if (same) same.count++
    else rows.push({ stock: p.stock, name: p.name, length, count: 1 })
  }
  return rows.sort((a, b) => LUMBER.indexOf(a.stock) - LUMBER.indexOf(b.stock) || b.length - a.length)
}
/** Barres à acheter : la plus longue pièce d'abord, dans la première barre où elle tient. */
export const bars = (l: Layout, stock: Stock): number[][] => {
  const out: { left: number; cuts: number[] }[] = []
  for (const r of cutList(l).filter((c) => c.stock === stock))
    for (let i = 0; i < r.count; i++) {
      const need = r.length + BAR.kerf
      let bar = out.find((b) => b.left >= need)
      if (!bar) out.push((bar = { left: BAR.length, cuts: [] }))
      bar.left -= need
      bar.cuts.push(r.length)
    }
  return out.map((b) => b.cuts)
}
/** Les deux panneaux, côte à côte dans une plaque du commerce. */
export const panels = (l: Layout) => {
  const { right, out } = l.settings
  const big = { width: l.right - l.left, depth: out }
  const small = { width: right, depth: SAW.depth }
  return { big, small, fits: big.width + BAR.kerf + small.depth <= SHEET.length && Math.max(big.depth, small.width) <= SHEET.width }
}
export const boltCounts = (l: Layout) => {
  const rows: { use: Bolt['use']; label: string; count: number }[] = []
  for (const b of l.bolts) {
    const label = `${b.size} × ${b.length}, tête ${b.head}`
    const same = rows.find((r) => r.use === b.use && r.label === label)
    if (same) same.count++
    else rows.push({ use: b.use, label, count: 1 })
  }
  return rows
}
/** Écrous et rondelles : le boulon de niveau a trois écrous, celui d'un panneau entre dans un insert. */
export const hardware = (l: Layout) => {
  const of = (use: Bolt['use']) => l.bolts.filter((b) => b.use === use).length
  const [frame, planks, saw, level, hold] = [of('Châssis'), of('Planches de la scie'), of('Scie'), of('Niveau'), of('Panneaux')]
  return { nuts: frame + planks + saw + 3 * level, washers: frame + planks + 2 * saw + 4 * level, inserts: hold, smallWashers: hold, feet: l.posts.length }
}
/** Course du niveau autour de la position dessinée. */
export const travel = {
  up: 200 - (70 - SINK) - PLAY - 95 - WASHER - NUT.M8,
  down: PLAY - 2 * (NUT.M8 + WASHER),
}
const DENSITY = { pine: 480, panel: 680 } // kg/m³
export const weight = (l: Layout) => l.pieces.reduce((s, p) => s + (p.to.reduce((v, t, i) => v * (t - p.from[i]), 1) / 1e9) * (p.stock === 'panneau' ? DENSITY.panel : DENSITY.pine), 0)
/** Fléchissement au milieu d'une barre posée à ses deux bouts, charge au milieu (mm). */
const sag = (force: number, span: number, width: number, height: number, stiffness: number) => (force * span ** 3) / (48 * stiffness * ((width * height ** 3) / 12))
export const bending = (l: Layout) => {
  const load = 200 // N : environ 20 kg posés au même endroit, déjà une grande planche
  const level = l.bolts.filter((b) => b.use === 'Niveau')
  const span = (axis: 0 | 2, name: string) => {
    const at = [...new Set(level.filter((b) => b.through[0].name === name).map((b) => Math.round(b.at[axis])))].sort((a, b) => a - b)
    return Math.max(...at.slice(1).map((v, i) => v - at[i]))
  }
  return {
    load,
    // le panneau répartit la charge sur environ 300 mm
    panel: sag(load, Math.max(span(0, 'Traverse de sortie'), span(2, 'Traverse de droite')), 300, PANEL, 2500),
    stiffener: sag(load, Math.max(span(2, 'Traverse de sortie'), span(0, 'Traverse de droite')), 45, 70, 9000),
  }
}

const table = (head: string[], rows: (string | number)[][]) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')
export const woodTable = (l: Layout) =>
  table(['Section (mm)', 'Barres de 2,40 m', 'Découpe de chaque barre (mm)'], LUMBER.map((s) => [`**${s}**`, bars(l, s).length, bars(l, s).map((b) => b.join(' + ')).join('<br>')]))
export const cutTable = (l: Layout) => table(['Pièce', 'Section (mm)', 'Longueur (mm)', 'Nombre'], cutList(l).map((r) => [r.name, r.stock, `**${r.length}**`, r.count]))
export const panelTable = (l: Layout) => {
  const { big, small } = panels(l)
  return table(['Panneau', 'Taille (mm)'], [['Table de sortie', `**${big.width} × ${big.depth}**`], ['Rallonge de droite', `**${small.width} × ${small.depth}**`]])
}
export const boltTable = (l: Layout) => {
  const h = hardware(l)
  return table(['Quincaillerie', 'Nombre', 'Où'], [
    ...boltCounts(l).map((r) => [`Boulon ${r.label}`, `**${r.count}**`, r.use]),
    ['Écrou M8', `**${h.nuts}**`, 'Partout ; trois par point de niveau'],
    ['Rondelle M8', `**${h.washers}**`, 'Sous les écrous, et sous les têtes hexagonales'],
    ['Insert à visser M6 × 12, pour bois', `**${h.inserts}**`, 'Dessous des panneaux'],
    ['Rondelle M6', `**${h.smallWashers}**`, 'Sous les têtes M6'],
    ['Pied réglable M10, avec son insert', `**${h.feet}**`, `Sous les poteaux, réglé à ${FOOT} mm`],
  ])
}
export const summary = (l: Layout) => {
  const b = bending(l)
  const mm = (v: number) => `${nb(v, 1)} mm`
  return table(['Mesure', 'Valeur'], [
    ['Surface totale au sol', `${nb((l.right - l.left) / 10)} × ${nb((SAW.depth / 2 + SAW.rail - l.end) / 10)} cm`],
    ['Hauteur du plateau', `${nb(l.settings.height / 10)} cm`],
    ['Poids du bois', `${nb(weight(l))} kg, plus ${SAW.weight} kg de scie`],
    ['Un tour d’écrou de niveau', `${nb(PITCH, 2)} mm ; un huitième de tour : ${nb(PITCH / 8, 2)} mm`],
    ['Course de chaque point de niveau', `${nb(Math.floor(travel.up))} mm vers le haut, ${nb(Math.floor(travel.down))} mm vers le bas`],
    ['Table de sortie sous le plateau', mm(DROP)],
    [`Panneau, ${b.load / 10} kg entre deux traverses`, `plie de ${mm(b.panel)}`],
    [`Traverse, ${b.load / 10} kg au milieu`, `plie de ${mm(b.stiffener)}`],
  ])
}
