import { nb } from '#lib/ui'
import { PANEL_SCREW, panelScrews } from './panels.ts'
import { BITE, FOOT, LEVEL_ROD, LOCKNUT, NUT, PANEL, PLAY, SAW, SAW_ROD, TALL, THIN, WASHER, type Bolt, type Layout, type Piece } from './layout.ts'

export const lengthOf = (p: Piece): number => Math.max(...p.to.map((v, i) => v - p.from[i]))
/** Longueur d'un chevron du commerce ; par pièce, la lame et ce qu'on coupe en trop avant de dégauchir. */
export const BAR = { length: 3000, extra: 24 }
/** Plaque de contreplaqué : une par panneau. */
export const SHEET = { length: 1600, width: 800 }
/** Pas d'une vis M8 : un tour. */
export const PITCH = 1.25

/** Pièces de bois, par section et par longueur. */
export const cutList = (l: Layout) => {
  const rows: { name: string; length: number; count: number; marks: string[] }[] = []
  for (const p of l.pieces) {
    if (p.stock !== 'chevron') continue
    const length = Math.round(lengthOf(p))
    const same = rows.find((r) => r.name === p.name && r.length === length)
    if (same) {
      same.count++
      same.marks.push(p.mark)
    } else rows.push({ name: p.name, length, count: 1, marks: [p.mark] })
  }
  return rows.sort((a, b) => b.length - a.length)
}
/** Barres à acheter : la plus longue pièce d'abord, dans la première barre où elle tient. */
export const bars = (l: Layout): number[][] => {
  const out: { left: number; cuts: number[] }[] = []
  for (const r of cutList(l))
    for (let i = 0; i < r.count; i++) {
      const need = r.length + BAR.extra
      let bar = out.find((b) => b.left >= need)
      if (!bar) out.push((bar = { left: BAR.length, cuts: [] }))
      bar.left -= need
      bar.cuts.push(r.length)
    }
  return out.map((b) => b.cuts)
}
/** Les deux panneaux, chacun dans sa plaque. */
export const panels = (l: Layout) => {
  const { right, out } = l.settings
  const big = { width: l.right - l.left, depth: out }
  const small = { width: right, depth: SAW.depth }
  return { big, small, fits: [big, small].every((p) => p.width <= SHEET.length && p.depth <= SHEET.width) }
}
export const boltCounts = (l: Layout) => {
  const rows: { use: Bolt['use']; label: string; count: number }[] = []
  for (const b of l.bolts) {
    const label = `Tige filetée ${b.size}, ${b.length} mm`
    const same = rows.find((r) => r.use === b.use && r.label === label)
    if (same) same.count++
    else rows.push({ use: b.use, label, count: 1 })
  }
  return rows
}
/** Barres de tige filetée de 1 m : `cut` perdus à chaque coupe. */
const ROD = { length: 1000, cut: 3 }
/** Le reste de la quincaillerie. */
export const hardware = (l: Layout) => {
  const of = (use: Bolt['use']) => l.bolts.filter((b) => b.use === use).length
  const bar = of('Barre du rail')
  const [frame, saw, level] = [of('Châssis') + of('Poutre sur poutre') + of('Planches de la scie'), of('Scie'), of('Niveau')]
  // chaque longueur se coupe dans ses propres barres : un compte un peu large
  const lengths = new Map<number, number>()
  for (const b of l.bolts) lengths.set(b.length, (lengths.get(b.length) ?? 0) + 1)
  const rods = [...lengths].reduce((n, [length, count]) => n + Math.ceil(count / Math.floor(ROD.length / (length + ROD.cut))), 0)
  return {
    rods,
    // châssis : un à chaque bout ; réglages : deux pour la tête, et un contre-écrou aux rallonges
    nuts: 2 * frame + 2 * saw + 3 * level + bar,
    barrels: bar,
    locknuts: saw + level,
    // réglages : sous la tête, sous l'écrou frein, et sous le contre-écrou ou de part et d'autre de la patte
    washers: 2 * frame + 4 * saw + 3 * level + bar,
    sleeves: saw,
    levelInserts: level,
    feet: l.posts.length,
  }
}
/** Course d'un réglage : vers le haut tant qu'il mord, vers le bas tant qu'il reste du vide. */
const head = WASHER + 2 * NUT.M8 + 0.8
export const travel = {
  up: LEVEL_ROD - head - TALL - PLAY - BITE,
  down: PLAY - LOCKNUT - NUT.M8 - 2 * WASHER,
}
const inSleeve = SAW_ROD.length - head - (THIN + SAW_ROD.play - SAW_ROD.sleeve - WASHER)
const free = SAW_ROD.sleeve - (SAW_ROD.short - SAW_ROD.foot - 2 * WASHER) // dans le manchon, sous le petit boulon
export const sawTravel = {
  up: inSleeve - BITE,
  down: Math.min(SAW_ROD.play - SAW_ROD.sleeve - 2 * WASHER - LOCKNUT, free - inSleeve),
}
const DENSITY = { pine: 480, panel: 600 } // kg/m³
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
    panel: sag(load, Math.max(span(0, 'Traverse de sortie'), span(2, 'Traverse de droite')), 300, PANEL, 4000),
    stiffener: sag(load, Math.max(span(2, 'Traverse de sortie'), span(0, 'Traverse de droite')), THIN, TALL, 9000),
  }
}

const table = (head: string[], rows: (string | number)[][]) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')
export const woodTable = (l: Layout) => `**${bars(l).length} chevrons de ${BAR.length / 1000} m** :\n\n${table(['Chevron', 'Pièces à y prendre (mm)'], bars(l).map((b, i) => [i + 1, b.join(' + ')]))}`
export const cutTable = (l: Layout) => table(['Pièce', 'Repères', 'Longueur finie (mm)', 'Nombre'], cutList(l).map((r) => [r.name, `**${r.marks.join(' ')}**`, `**${r.length}**`, r.count]))
export const panelTable = (l: Layout) => {
  const { big, small } = panels(l)
  const whole = big.width === SHEET.length && big.depth === SHEET.width
  return table(['Panneau', 'Taille (mm)', 'Pris dans'], [['Table de sortie', `**${big.width} × ${big.depth}**`, whole ? 'Une plaque entière : rien à couper' : 'Une plaque'], ['Rallonge de droite', `**${small.width} × ${small.depth}**`, 'Une deuxième plaque']])
}
export const boltTable = (l: Layout) => {
  const h = hardware(l)
  return table(['Quincaillerie', 'Nombre', 'Où'], [
    ...boltCounts(l).map((r) => [r.label, `**${r.count}**`, r.use]),
    ['**Barre de tige filetée M8 de 1 m**', `**${h.rods}**`, 'Pour couper toutes les tiges ci-dessus'],
    ['Écrou M8', `**${h.nuts}**`, 'Deux par tige du châssis ; têtes et contre-écrous des réglages'],
    ['Écrou frein M8', `**${h.locknuts}**`, 'Un par tige de réglage'],
    ['Rondelle M8', `**${h.washers}**`, 'Sous chaque écrou qui touche du bois ou du métal'],
    [`Vis à bois ${PANEL_SCREW.size} × ${PANEL_SCREW.length}, tête ronde plate dessous`, `**${panelScrews(l).length}**`, 'Plateaux, par-dessous, à travers les traverses. **Pas plus longues** : elles sortiraient dessus'],
    ['Insert à visser M8 × 18, pour bois', `**${h.levelInserts}**`, 'Dessous des traverses'],
    ['Écrou à tourillon M8, 16 mm de diamètre', `**${h.barrels}**`, 'Bout des traverses de sortie, pour la barre du rail'],
    ['Manchon taraudé M8, long de 40 mm', `**${h.sleeves}**`, 'Sous les pattes de la scie'],
    ['Boulon M8 × 25, tête hexagonale', `**${h.sleeves}**`, 'Tient le manchon à la patte'],
    ['Pied réglable M10, avec son insert', `**${h.feet}**`, `Sous les poteaux, réglé à ${FOOT} mm`],
  ])
}
export const summary = (l: Layout) => {
  const b = bending(l)
  const mm = (v: number) => `${nb(v, 1)} mm`
  return table(['Mesure', 'Valeur'], [
    ['Surface totale au sol', `${nb((l.right - l.left) / 10)} × ${nb((l.rails.front - l.rails.rear + 120) / 10)} cm`],
    ['Hauteur du plateau', `${nb(l.settings.height / 10)} cm`],
    ['Poids du bois', `${nb(weight(l))} kg, plus ${SAW.weight} kg de scie`],
    ['Un tour de réglage', `${nb(PITCH, 2)} mm ; un huitième de tour : ${nb(PITCH / 8, 2)} mm`],
    ['Course de chaque réglage de la scie', `${nb(Math.floor(sawTravel.up + 1e-6))} mm vers le haut, ${nb(Math.floor(sawTravel.down + 1e-6))} mm vers le bas`],
    ['Course de chaque réglage de rallonge', `${nb(Math.floor(travel.up + 1e-6))} mm vers le haut, ${nb(Math.floor(travel.down + 1e-6))} mm vers le bas`],
    ['Table de sortie et rallonge', 'pile au niveau de la scie'],
    [`Panneau, ${b.load / 10} kg entre deux traverses`, `plie de ${mm(b.panel)}`],
    [`Traverse, ${b.load / 10} kg au milieu`, `plie de ${mm(b.stiffener)}`],
  ])
}
