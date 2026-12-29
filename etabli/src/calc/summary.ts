import { nb } from '#lib/ui'
import { BACK, BIN, BITE, DRAWER, FOOT, SHELF, layout, LEVEL_ROD, LOCKNUT, NUT, PANEL, PLAY, ROOM, START, TALL, THIN, TRAY, WASHER, type Layout, type Piece } from './layout.ts'
import { BATTEN, machines, tray, type Block } from './machines.ts'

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
/** Tasseaux du commerce, et ce qu'un trait de scie mange. */
export const STRIP = { length: 2400, cut: 4 }
/** Les machines, chacune autant de fois qu'elle est à construire. */
const built = () => machines().flatMap((m) => Array.from({ length: m.count ?? 1 }, () => m))
const battens = () => [...built().flatMap((m) => m.blocks.filter((k) => k.batten)), ...layout(START).rails.map((r): Block => ({ ...r, look: 'bois', batten: true }))]
const sizeOf = (k: Block) => Math.round(Math.max(...k.to.map((v, i) => v - k.from[i])))
export const battenList = () => {
  const rows: { name: string; length: number; count: number }[] = []
  for (const k of battens()) {
    const same = rows.find((r) => r.name === k.what && r.length === sizeOf(k))
    if (same) same.count++
    else rows.push({ name: k.what, length: sizeOf(k), count: 1 })
  }
  return rows
}
export const strips = (): number[][] => {
  const out: { left: number; cuts: number[] }[] = []
  for (const length of battens().map(sizeOf).sort((a, b) => b - a)) {
    let strip = out.find((q) => q.left >= length)
    if (!strip) out.push((strip = { left: STRIP.length, cuts: [] }))
    strip.left -= length + STRIP.cut
    strip.cuts.push(length)
  }
  return out.map((q) => q.cuts)
}
/** Vis des caissons, là où deux tasseaux d'une même machine se touchent. À plat, 27 contre 27 : deux courtes. L'un sur l'autre ou en bout : des longues, une seule si le contact est petit. */
export const battenScrews = () => {
  const out = { short: 0, long: 0 }
  for (const m of built()) {
    const list = m.blocks.filter((k) => k.batten)
    list.forEach((a, i) => {
      for (const c of list.slice(i + 1)) {
        const share = [0, 1, 2].map((k) => Math.min(a.to[k], c.to[k]) - Math.max(a.from[k], c.from[k]))
        const axis = share.findIndex((v) => Math.abs(v) < 0.01)
        const faces = share.filter((v) => v > 20)
        if (axis < 0 || faces.length !== 2) continue
        if ([a, c].every((q) => q.to[axis] - q.from[axis] === BATTEN.thin)) out.short += 2
        else out.long += Math.max(...faces) > 30 ? 2 : 1
      }
    })
  }
  return out
}
/** Bois d'un caisson, avec sa plaque, sans son socle (kg). */
export const crateWeight = (name: string) => machines().flatMap((m) => m.blocks).filter((k) => k.what.startsWith(name)).reduce((n, k) => n + (k.to.reduce((v, t, i) => v * (t - k.from[i]), 1) / 1e9) * (k.batten ? DENSITY.pine : DENSITY.panel), 0)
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
  // un socle par machine et par planche : la scie et la raboteuse au centre, les autres à la largeur des côtés
  for (const m of built()) for (const [from, to] of tray(l, l.bays[m.centre ? 0 : 1]).sheets) add(m.centre ? 'Socle du centre' : 'Socle de côté', to[0] - from[0], to[2] - from[2])
  for (const k of l.chests.flatMap((c) => [...c.cheeks, ...c.box])) {
    const [, wide, long] = k.to.map((v, i) => v - k.from[i]).sort((a, b) => a - b)
    add(k.what, Math.floor(long), Math.floor(wide + 1e-6))
  }
  // plaques des caissons, tablettes et languettes
  for (const k of built().flatMap((m) => m.blocks)) if (k.look === 'bois' && !k.batten) add(k.what, k.to[0] - k.from[0], k.to[2] - k.from[2])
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
  const clamps = 2 * TRAY.screws.length * l.bays.length
  return { frame, level, clamps, rods: rods[0] + rods[1], nuts: 2 * frame + 3 * level, locknuts: level, washers: 2 * frame + 3 * level, inserts: level, feet: l.posts.length, screws: 3 * l.pieces.filter((p) => p.part === 'traverses').length, back: 8 * l.spans.length, sockets: l.sockets.length }
}
const head = WASHER + 2 * NUT + 0.8
export const travel = { up: LEVEL_ROD - head - TALL - PLAY - BITE, down: PLAY - LOCKNUT - NUT - 2 * WASHER }
const DENSITY = { pine: 480, panel: 600 } // kg/m³
export const weight = (l: Layout) => l.pieces.reduce((s, p) => s + (p.to.reduce((v, t, i) => v * (t - p.from[i]), 1) / 1e9) * (p.mark ? DENSITY.pine : DENSITY.panel), 0)
/** Bois d'un tiroir (kg). */
export const chestWeight = (list: { from: number[]; to: number[] }[]) => list.reduce((n, k) => n + (k.to.reduce((v, t, i) => v * (t - k.from[i]), 1) / 1e9) * DENSITY.panel, 0)
/**
 * Charge des pieds (kg) : bois, socles, caissons, machines à demeure, 100 kg de bois et d'outils sur les tables, les bacs, les tiroirs et l'étagère pleins. Affleureuse : poids supposé.
 * Le plus chargé : sa part de tout ça, un quart de la scie, et une personne de 100 kg montée juste au-dessus de lui.
 */
export const feetLoad = (l: Layout) => {
  const trays = l.bays.flatMap((bay) => tray(l, bay).sheets).reduce((n, [a, c]) => n + (c.reduce((v, t, i) => v * (t - a[i]), 1) / 1e9) * DENSITY.panel, 0)
  const crates = ['de la scie', 'de la perceuse'].reduce((n, of) => n + crateWeight(`Caisson ${of}`), 0)
  const chests = l.chests.reduce((n, c) => n + chestWeight(c.cheeks) + chestWeight(c.box) + DRAWER.load, 0)
  const shelf = l.spans.reduce((n, [a, b]) => n + ((b - a) / 1000) * SHELF.load, 0)
  const [saw, drill, router, things] = [32, 11, 20, 100]
  const still = weight(l) + trays + crates + drill + router + things + chests + shelf + l.bins.length * (BIN.load + 3)
  return { total: Math.round(still + saw), mean: Math.round((still + saw) / l.posts.length), worst: Math.round(still / l.posts.length + saw / 4 + 100) }
}
/** Fléchissement au milieu d'une barre posée à ses deux bouts, charge au milieu (mm). */
const sag = (force: number, span: number, width: number, height: number, stiffness: number) => (force * span ** 3) / (48 * stiffness * ((width * height ** 3) / 12))
export const bending = (l: Layout) => {
  const beam = Math.max(...l.pieces.filter((p) => p.name === 'Poutre de niveau').map((p) => p.to[0] - p.from[0] - THIN))
  const ribs = l.pieces.filter((p) => p.part === 'traverses').map((p) => p.from[0]).sort((a, b) => a - b)
  const back = Math.max(...l.spans.map(([a, b]) => b - a))
  const wide = Math.max(...l.bays.map((b) => b.wide))
  return {
    /** 10 kg poussés au milieu du plus long panneau du fond. */
    back: sag(100, back, 300, PANEL, 4000),
    /** 20 kg entre deux traverses ; 50 kg au milieu d'une poutre ; 50 kg au milieu d'un socle. */
    panel: sag(200, ribs[1] - ribs[0], 300, PANEL, 4000),
    beam: sag(500, beam, THIN, TALL, 9000),
    tray: sag(500, wide - 2 * THIN, 400, 2 * PANEL, 4000),
  }
}
const table = (heads: string[], rows: (string | number)[][]) => [`| ${heads.join(' | ')} |`, `|${heads.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')
export const barTable = (l: Layout) => `**${bars(l).length} chevrons de ${BAR.length / 1000} m** :\n\n${table(['Chevron', 'Pièces à y prendre (mm)'], bars(l).map((b, i) => [i + 1, b.join(' + ')]))}`
export const cutTable = (l: Layout) => table(['Pièce', 'Repères', 'Longueur finie (mm)', 'Nombre'], cutList(l).map((r) => [r.name, `**${r.marks.join(' ')}**`, `**${r.length}**`, r.marks.length]))
export const stripTable = () => `**${strips().length} tasseaux de ${BATTEN.thin} × ${BATTEN.tall}, en ${STRIP.length / 1000} m** :\n\n${table(['Tasseau', 'Pièces à y prendre (mm)'], strips().map((q, i) => [i + 1, q.join(' + ')]))}`
export const battenTable = () => `${table(['Pièce', 'Longueur (mm)', 'Nombre'], battenList().map((r) => [r.name, `**${r.length}**`, r.count]))}\n\nPoids, plaque comprise : ${['de la scie', 'de la raboteuse', 'de la perceuse'].map((of) => `caisson ${of} ${nb(crateWeight(`Caisson ${of}`), 1)} kg`).join(', ')}.`
export const plateTable = (l: Layout) => `**${plates(l).length} plaques de ${SHEET.length} × ${SHEET.width}, en ${PANEL} mm** :\n\n${table(['Plaque', 'Pièces à y prendre (mm)'], plates(l).map((p, i) => [i + 1, p.join(' + ')]))}\n\n${table(['Pièce', 'Taille (mm)', 'Nombre'], boards(l).map((r) => [r.name, `**${r.long} × ${r.wide}**`, r.count]))}`
export const hardwareTable = (l: Layout) => {
  const h = hardware(l)
  return table(['Quincaillerie', 'Nombre', 'Où'], [
    ['Tige filetée M8, 115 mm', `**${h.frame}**`, 'Châssis : deux par croisement'],
    [`Tige filetée M8, ${LEVEL_ROD} mm`, `**${h.level}**`, 'Réglages de niveau : deux par traverse des tables, et quatre par place'],
    ['**Barre de tige filetée M8 de 1 m**', `**${h.rods}**`, 'Pour couper toutes ces tiges'],
    ['Écrou M8', `**${h.nuts}**`, 'Deux par tige du châssis, trois par réglage'],
    ['Écrou frein M8', `**${h.locknuts}**`, 'Un par réglage'],
    ['Rondelle M8', `**${h.washers}**`, 'Sous chaque écrou'],
    ['Insert à visser M8 × 18, pour bois', `**${h.inserts}**`, 'Dessous des traverses, et des glissières'],
    ['Vis à bois 5 × 50, tête fraisée', `**${h.clamps}**`, 'Retiennent les socles : quatre par place, tête à fleur. Pas dessinées'],
    ['Vis à bois 5 × 50', `**${h.screws}**`, 'Plateaux, par-dessous : tête au fond d’un logement de 25 mm. Pas encore dessinées'],
    [`Vis à bois 4 × ${BATTEN.screw}, tête fraisée`, `**${battenScrews().short}**`, 'Caissons : tasseaux à plat l’un contre l’autre, avec de la colle'],
    [`Vis à bois 4 × ${BATTEN.long}, tête fraisée`, `**${battenScrews().long}**`, 'Caissons : tasseau posé sur un autre, ou contre son bout'],
    ['Vis à bois 4 × 40, tête fraisée', `**${h.back}**`, 'Fond, par-devant, dans les poteaux. Têtes sous la surface : la planche glisse dessus'],
    ['Vis à bois 4 × 40, tête fraisée', `**${5 * l.pieces.filter((p) => p.name === 'Plaque arrière').length}**`, 'Plaque arrière : par-dessous, à travers l’étagère, dans son chant, avec de la colle'],
    ['Vis à bois 4 × 60, tête fraisée', '**4**', 'Une de chaque côté des deux caisses vides, devant : du longeron du bas dans le socle'],
    ['Vis à bois 4 × 40, tête fraisée', `**${5 * l.spans.length}**`, 'Étagère : par-devant, à travers le fond, dans son chant, avec de la colle. Avant-trou de 2,5 mm'],
    ['Vis à bois 4 × 60, tête fraisée', `**${2 * l.posts.length / 2}**`, 'Étagère : deux dans le haut de chaque poteau du fond'],
    ['Lampe LED à pince et col de cygne', `**${l.lamps.length}**`, 'Pincées en haut du fond : voir plus bas'],
    ['Bac Euronorm de 60 × 40 × 32 cm', `**${l.bins.filter((b) => b.high === BIN.high).length}**`, 'En bas, deux sous chaque table de gauche : voir plus bas'],
    ['Bac Euronorm de 60 × 40 × 20 cm', `**${l.bins.filter((b) => b.high === BIN.low).length}**`, 'En bas, un sous chaque machine : perceuse, scie, affleureuse'],
    ['Coulisses à billes de 550 mm, sortie totale, épaisseur 12,7 mm', `**${l.chests.length} paires**`, 'Tiroirs : deux à gauche, au-dessus des bacs, et trois à droite. Voir plus bas. Vis fournies'],
    ['Vis à bois 4 × 40, tête fraisée', `**${28 * l.chests.length}**`, 'Tiroirs : quatre par joue dans les poteaux, vingt par caisse, dont sept par-devant dans la façade, avec de la colle'],
    ['Bloc de 3 prises à encastrer, avec terre, câble et fiche moulée', `**${h.sockets}**`, 'Dans le fond, juste sous l’étagère, corps derrière : 6 cm de profondeur au plus'],
    ['Pied réglable M10 à rotule, avec écrou à griffes et contre-écrou', `**${h.feet}**`, `Sous les poteaux, réglé à ${FOOT} mm, à mi-course : 9 mm de chaque côté. **200 kg chacun au moins** : voir plus bas`],
    ['Rondelle large M10 de 30 mm', `**${h.feet}**`, 'Entre l’écrou à griffes et le contre-écrou, à plat contre le bois : elle répartit la charge du pied'],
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
    ['Profondeur, fond et poteaux compris', `${nb((l.settings.depth + PANEL + TALL) / 10, 1)} cm, plus 13 cm devant pour la poignée de la scie`],
    ['Fond, au-dessus des tables', `${nb((BACK.height - BACK.below) / 10, 1)} cm`],
    ['Hauteur des tables', `${nb(l.settings.height / 10)} cm`],
    ['Poids du bois, sans les machines ni les socles', `${nb(weight(l))} kg`],
    [`Charge des pieds, avec les machines, 100 kg de bois, ${BIN.load} kg par bac, ${DRAWER.load} par tiroir et ${SHELF.load} par mètre d’étagère`, `${feetLoad(l).total} kg en tout, ${feetLoad(l).mean} kg par pied ; ${feetLoad(l).worst} kg si quelqu’un monte sur un coin`],
    ['Course de chaque réglage', `${nb(Math.floor(travel.up + 1e-6))} mm vers le haut, ${nb(Math.floor(travel.down + 1e-6))} mm vers le bas`],
    ['Plateau, 20 kg entre deux traverses', `plie de ${mm(b.panel)}`],
    ['Fond, 10 kg poussés au milieu d’un panneau', `plie de ${mm(b.back)}`],
    ['Une poutre de niveau seule, 50 kg au milieu', `plie de ${mm(b.beam)}`],
    ['Socle du centre, 50 kg au milieu', `plie de ${mm(b.tray)}`],
  ])
}
