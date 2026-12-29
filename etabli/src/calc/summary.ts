import { nb } from '#lib/ui'
import { BACK, BITE, FOOT, LEVEL_ROD, LOCKNUT, NUT, PANEL, PLAY, ROOM, TALL, THIN, WASHER, type Layout, type Piece } from './layout.ts'
import { tray } from './machines.ts'

export const lengthOf = (p: Piece): number => Math.max(...p.to.map((v, i) => v - p.from[i]))
/** Chevron du commerce, comme pour la table de la scie ; `extra` : par pièce, la lame et ce qu'on coupe en trop avant de dégauchir. */
export const BAR = { length: 3000, extra: 24 }
export const SHEET = { length: 1600, width: 800, cut: 4 }
const ROD = { length: 1000, cut: 3 }

export const cutList = (l: Layout) => {
  const rows: { name: string; length: number; marks: string[] }[] = []
  for (const p of l.pieces.filter((q) => q.mark)) {
    const length = Math.round(lengthOf(p))
    const same = rows.find((r) => r.name === p.name && r.length === length)
    if (same) same.marks.push(p.mark)
    else rows.push({ name: p.name, length, marks: [p.mark] })
  }
  return rows.sort((a, b) => b.length - a.length)
}
/** Barres à acheter : la plus longue pièce d'abord, dans la première barre où elle tient. */
export const bars = (l: Layout): number[][] => {
  const out: { left: number; cuts: number[] }[] = []
  for (const r of cutList(l))
    for (const _ of r.marks) {
      const need = r.length + BAR.extra
      let bar = out.find((b) => b.left >= need)
      if (!bar) out.push((bar = { left: BAR.length, cuts: [] }))
      bar.left -= need
      bar.cuts.push(r.length)
    }
  return out.map((b) => b.cuts)
}
/** Contreplaqué de 15 : plateaux, puis les deux couches de chaque socle. */
export const boards = (l: Layout) => {
  const rows: { name: string; long: number; wide: number; count: number }[] = []
  const add = (name: string, a: number, b: number) => {
    const [long, wide] = [Math.round(Math.max(a, b)), Math.round(Math.min(a, b))]
    const same = rows.find((r) => r.name === name && r.long === long && r.wide === wide)
    if (same) same.count++
    else rows.push({ name, long, wide, count: 1 })
  }
  for (const p of l.pieces.filter((q) => !q.mark)) {
    const [, wide, long] = p.to.map((v, i) => v - p.from[i]).sort((a, b) => a - b)
    add(p.name, long, wide)
  }
  l.bays.forEach((bay, i) => {
    for (const [from, to] of tray(l, bay).sheets) add(`Socle, place ${['du centre', 'de droite', 'de gauche'][i]}`, to[0] - from[0], to[2] - from[2])
  })
  return rows.sort((a, b) => b.wide - a.wide || b.long - a.long)
}
/** Plaques de 1600 × 800 : par bandes, chaque pièce dans la première où elle tient. Un compte un peu large. */
export const plates = (l: Layout) => {
  const out: { free: number; strips: { wide: number; free: number }[]; cuts: string[] }[] = []
  for (const r of boards(l))
    for (let i = 0; i < r.count; i++) {
      const text = `${r.long} × ${r.wide}`
      const need = Math.min(r.long + SHEET.cut, SHEET.length)
      const place = out.flatMap((p) => p.strips.map((s) => ({ p, s }))).find(({ s }) => s.wide >= r.wide && s.free >= need)
      if (place) {
        place.s.free -= need
        place.p.cuts.push(text)
        continue
      }
      let plate = out.find((p) => p.free >= r.wide)
      if (!plate) out.push((plate = { free: SHEET.width, strips: [], cuts: [] }))
      plate.free -= r.wide + SHEET.cut
      plate.strips.push({ wide: r.wide, free: SHEET.length - need })
      plate.cuts.push(text)
    }
  return out.map((p) => p.cuts)
}
export const hardware = (l: Layout) => {
  const [frame, level] = [l.bolts.filter((b) => b.use === 'Châssis').length, l.bolts.filter((b) => b.use === 'Niveau').length]
  const rods = [115, LEVEL_ROD].map((length, i) => Math.ceil([frame, level][i] / Math.floor(ROD.length / (length + ROD.cut))))
  const knobs = 2 * l.bays.length
  return { frame, level, knobs, rods: rods[0] + rods[1], nuts: 2 * frame + 3 * level, locknuts: level, washers: 2 * frame + 3 * level, inserts: level + knobs, feet: l.posts.length, screws: 3 * l.pieces.filter((p) => p.part === 'traverses').length, back: 18 * l.spans.length, sockets: l.sockets.length }
}
const head = WASHER + 2 * NUT + 0.8
export const travel = { up: LEVEL_ROD - head - TALL - PLAY - BITE, down: PLAY - LOCKNUT - NUT - 2 * WASHER }
const DENSITY = { pine: 480, panel: 600 } // kg/m³
export const weight = (l: Layout) => l.pieces.reduce((s, p) => s + (p.to.reduce((v, t, i) => v * (t - p.from[i]), 1) / 1e9) * (p.mark ? DENSITY.pine : DENSITY.panel), 0)
/** Fléchissement au milieu d'une barre posée à ses deux bouts, charge au milieu (mm). */
const sag = (force: number, span: number, width: number, height: number, stiffness: number) => (force * span ** 3) / (48 * stiffness * ((width * height ** 3) / 12))
export const bending = (l: Layout) => {
  const beam = Math.max(...l.pieces.filter((p) => p.name === 'Poutre de niveau').map((p) => p.to[0] - p.from[0] - THIN))
  const ribs = l.pieces.filter((p) => p.part === 'traverses').map((p) => p.from[0]).sort((a, b) => a - b)
  const back = Math.max(...l.spans.map(([a, b]) => b - a))
  const wide = Math.max(...l.bays.map((b) => b.wide))
  return {
    /** 10 kg poussés au milieu du plus long panneau du fond, au bas : le panneau et son raidisseur, comptés l'un à côté de l'autre. */
    back: 1 / (1 / sag(100, back, 300, PANEL, 4000) + 1 / sag(100, back, PANEL, BACK.rib, 4000)),
    /** 20 kg entre deux traverses ; 50 kg au milieu d'une poutre ; 50 kg au milieu d'un socle. */
    panel: sag(200, ribs[1] - ribs[0], 300, PANEL, 4000),
    beam: sag(500, beam, THIN, TALL, 9000),
    tray: sag(500, wide - 2 * THIN, 400, 2 * PANEL, 4000),
  }
}
const table = (heads: string[], rows: (string | number)[][]) => [`| ${heads.join(' | ')} |`, `|${heads.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')
export const barTable = (l: Layout) => `**${bars(l).length} chevrons de ${BAR.length / 1000} m** :\n\n${table(['Chevron', 'Pièces à y prendre (mm)'], bars(l).map((b, i) => [i + 1, b.join(' + ')]))}`
export const cutTable = (l: Layout) => table(['Pièce', 'Repères', 'Longueur finie (mm)', 'Nombre'], cutList(l).map((r) => [r.name, `**${r.marks.join(' ')}**`, `**${r.length}**`, r.marks.length]))
export const plateTable = (l: Layout) => `**${plates(l).length} plaques de ${SHEET.length} × ${SHEET.width}, en ${PANEL} mm** :\n\n${table(['Plaque', 'Pièces à y prendre (mm)'], plates(l).map((p, i) => [i + 1, p.join(' + ')]))}\n\n${table(['Pièce', 'Taille (mm)', 'Nombre'], boards(l).map((r) => [r.name, `**${r.long} × ${r.wide}**`, r.count]))}`
export const hardwareTable = (l: Layout) => {
  const h = hardware(l)
  return table(['Quincaillerie', 'Nombre', 'Où'], [
    ['Tige filetée M8, 115 mm', `**${h.frame}**`, 'Châssis : deux par croisement'],
    [`Tige filetée M8, ${LEVEL_ROD} mm`, `**${h.level}**`, 'Réglages de niveau : deux par traverse'],
    ['**Barre de tige filetée M8 de 1 m**', `**${h.rods}**`, 'Pour couper toutes ces tiges'],
    ['Écrou M8', `**${h.nuts}**`, 'Deux par tige du châssis, trois par réglage'],
    ['Écrou frein M8', `**${h.locknuts}**`, 'Un par réglage'],
    ['Rondelle M8', `**${h.washers}**`, 'Sous chaque écrou'],
    ['Insert à visser M8 × 18, pour bois', `**${h.inserts}**`, 'Dessous des traverses, et dessus des coulisses'],
    ['Molette M8, tige de 50 mm', `**${h.knobs}**`, 'Bloquent les socles'],
    ['Vis à bois 5 × 50', `**${h.screws}**`, 'Plateaux, par-dessous : tête au fond d’un logement de 25 mm. Pas encore dessinées'],
    ['Vis à bois 4 × 40, tête fraisée', `**${h.back}**`, 'Fond, par-devant, dans les montants et les raidisseurs. Têtes sous la surface : la planche glisse dessus'],
    ['Réglette de prises toute faite, avec terre et interrupteur', `**${h.sockets}**`, 'Sur le fond, à 24 cm au-dessus des tables'],
    ['Pied réglable M10, avec son insert', `**${h.feet}**`, `Sous les poteaux, réglé à ${FOOT} mm`],
  ])
}
const mm = (v: number) => `${nb(v, 1)} mm`
export const summary = (l: Layout) => {
  const b = bending(l)
  return table(['Mesure', 'Valeur'], [
    ['Longueur, vide contre le mur compris', `${nb((ROOM.wall + ROOM.right) / 10)} cm`],
    ['Chacune des deux tables de gauche', `${nb((l.bays[2].x - l.bays[2].wide / 2 - l.left) / 10)} cm`],
    ['Du milieu de la place de gauche au milieu du centre', `${nb(-l.bays[2].x / 10)} cm`],
    ['Du bout de la place du centre au mur', `${nb((ROOM.wall - l.bays[0].wide / 2) / 10)} cm`],
    ['Du milieu du centre au milieu de la place de droite', `${nb(l.bays[1].x / 10)} cm`],
    ['Profondeur au sol, fond et montants compris', `${nb((l.settings.depth + PANEL + THIN) / 10, 1)} cm, plus le bras de la scie`],
    ['Fond, au-dessus des tables', `${nb((BACK.height - BACK.below) / 10, 1)} cm`],
    ['Hauteur des tables', `${nb(l.settings.height / 10)} cm`],
    ['Poids du bois, sans les machines ni les socles', `${nb(weight(l))} kg`],
    ['Course de chaque réglage', `${nb(Math.floor(travel.up + 1e-6))} mm vers le haut, ${nb(Math.floor(travel.down + 1e-6))} mm vers le bas`],
    ['Plateau, 20 kg entre deux traverses', `plie de ${mm(b.panel)}`],
    ['Fond, 10 kg poussés au milieu d’un panneau', `plie de ${mm(b.back)}`],
    ['Une poutre de niveau seule, 50 kg au milieu', `plie de ${mm(b.beam)}`],
    ['Socle du centre, 50 kg au milieu', `plie de ${mm(b.tray)}`],
  ])
}
