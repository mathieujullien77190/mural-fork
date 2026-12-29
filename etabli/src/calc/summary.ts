import { rackSheets } from './organizer.ts'
import { mainLength, power } from './power.ts'
import { nb } from '#lib/ui'
import { BACK, BATTEN, BIN, BITE, DRAWER, FOOT, KERF, MDF, SHELF, STAY, layout, LEVEL_ROD, LOCKNUT, NUT, PANEL, PLAY, ROOM, START, TALL, THIN, TRAY, WASHER, type Layout, type Piece } from './layout.ts'
import { packSheets, packSticks, type Begun, type Part, type Placed, type Stick } from './cuts.ts'
import { machines, tray, type Block, SAW_FRAME } from './machines.ts'

/** Pièces du châssis en MDF : tout ce qui est derrière, à la demande de l'utilisateur. Le reste est en contreplaqué. */
const isMdf = (p: Piece) => p.part === 'fond' && !p.mark
export const lengthOf = (p: Piece): number => Math.max(...p.to.map((v, i) => v - p.from[i]))
/** Chevron du commerce, comme pour la table de la scie ; `extra` : 5 cm de marge par morceau, à la demande de l'utilisateur, trait de scie compris. */
export const BAR = { length: 3000, extra: 50 }
/** Panneau de peuplier de 15 mm de son magasin, 160 cm au plus, à la demande de l'utilisateur ; `cut` : le trait de scie. */
export const SHEET = { length: 1600, width: 800, price: 63.99, cut: KERF }
/** Prix relevés chez Leroy Merlin, magasin de Melun Cesson, le 29 décembre 2026. */
export const PRICES = { bar: 8.29, strip: 4.79 }
/** Barres achetées en plus des coupes, au cas où, à la demande de l'utilisateur : tant de chevrons, et autant de lambourdes. */
export const SPARE = 1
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
/** Chevrons à couper, un par un, avec leur repère. */
export const barSticks = (l: Layout): Stick[] => cutList(l).flatMap((r) => r.marks.map((name) => ({ name, length: r.length })))
/** Barres à acheter, et ce qu'on prend dans chacune. */
export const bars = (l: Layout): number[][] => packSticks(barSticks(l), BAR.length, BAR.extra).map((b) => b.cuts.map((c) => c.length))
/** Lambourdes du commerce, même marge. */
export const STRIP = { length: 3000, extra: 50 }
/** Les machines, chacune autant de fois qu'elle est à construire. */
const battens = () => [...machines().flatMap((m) => m.blocks.filter((k) => k.batten)), ...[...layout(START).rails, ...layout(START).stays].map((r): Block => ({ ...r, look: 'bois', batten: true }))]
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
export const stripSticks = (): Stick[] => battens().map((k) => ({ name: k.what, length: sizeOf(k) }))
export const strips = (): number[][] => packSticks(stripSticks(), STRIP.length, STRIP.extra).map((b) => b.cuts.map((c) => c.length))
/** Vis des caissons, là où deux lambourdes d'une même machine se touchent. À plat, l'une contre l'autre : deux courtes. L'un sur l'autre ou en bout : des longues, une seule si le contact est petit. */
export const battenScrews = () => {
  const out = { short: 0, long: 0 }
  for (const m of machines()) {
    const list = m.blocks.filter((k) => k.batten)
    list.forEach((a, i) => {
      for (const c of list.slice(i + 1)) {
        const share = [0, 1, 2].map((k) => Math.min(a.to[k], c.to[k]) - Math.max(a.from[k], c.from[k]))
        const axis = share.findIndex((v) => Math.abs(v) < 0.01)
        const faces = share.filter((v) => v > 20)
        if (axis < 0 || faces.length !== 2) continue
        if ([a, c].every((q) => q.to[axis] - q.from[axis] === BATTEN.thin)) out.short += 2
        else out.long += Math.max(...faces) > 40 ? 2 : 1
      }
    })
  }
  return out
}
/** Bois d'un caisson, avec sa plaque, sans son socle (kg). */
export const crateWeight = (name: string) => machines().flatMap((m) => m.blocks).filter((k) => k.what.startsWith(name)).reduce((n, k) => n + (k.to.reduce((v, t, i) => v * (t - k.from[i]), 1) / 1e9) * (k.batten ? DENSITY.pine : DENSITY.panel), 0)
/** Contreplaqué de 15 : plateaux, puis les deux couches du socle de la raboteuse. */
export const boards = (l: Layout) => {
  const rows: { name: string; long: number; wide: number; count: number }[] = []
  const add = (name: string, a: number, b: number) => {
    const [long, wide] = [Math.round(Math.max(a, b)), Math.round(Math.min(a, b))]
    const same = rows.find((r) => r.name === name && r.long === long && r.wide === wide)
    if (same) same.count++
    else rows.push({ name, long, wide, count: 1 })
  }
  for (const p of l.pieces.filter((q) => !q.mark && !isMdf(q))) {
    const [, wide, long] = p.to.map((v, i) => v - p.from[i]).sort((a, b) => a - b)
    add(p.name, long, wide)
  }
  for (const [from, to] of tray(l, l.bays[0]).sheets) add('Socle de la raboteuse', to[0] - from[0], to[2] - from[2])
  for (const k of l.chests.flatMap((c) => [...c.cheeks, ...c.box.filter((q) => !q.mdf)])) {
    const [, wide, long] = k.to.map((v, i) => v - k.from[i]).sort((a, b) => a - b)
    add(k.what, Math.floor(long), Math.floor(wide + 1e-6))
  }
  // plaques des caissons, tablettes, table de la perceuse et ses cales
  for (const k of machines().flatMap((m) => m.blocks)) if (k.look === 'bois' && !k.batten) add(k.what, k.to[0] - k.from[0], k.to[2] - k.from[2])
  return rows.sort((a, b) => b.wide - a.wide || b.long - a.long)
}
/** Caisses des tiroirs, en MDF, sauf les façades. */
export const drawerParts = (l: Layout): Part[] => l.chests.flatMap((c) => c.box.filter((k) => k.mdf && !k.batten)).map((k) => {
  const [, wide, long] = k.to.map((v, i) => v - k.from[i]).sort((a, b) => a - b)
  return { name: k.what, long: Math.floor(long), wide: Math.floor(wide + 1e-6) }
})
/** Le fond, en MDF, un morceau par pièce. */
export const mdfParts = (l: Layout): Part[] => l.pieces.filter((p) => p.name === 'Fond').map((p) => ({ name: p.name, long: Math.round(p.to[0] - p.from[0]), wide: p.to[1] - p.from[1] }))
/** Tasseaux de MDF des renforts de tiroir, tout faits. */
export const RIB = { length: 2440, price: 3.49 }
export const ribSticks = (l: Layout): Stick[] => l.chests.flatMap((c) => c.box.filter((k) => k.batten)).map((k) => ({ name: k.what, length: Math.floor(Math.max(k.to[0] - k.from[0], k.to[2] - k.from[2])) }))
/** L'étagère et sa plaque arrière. */
export const shelfParts = (l: Layout): Part[] => l.pieces.filter((p) => isMdf(p) && p.name !== 'Fond').map((p) => {
  const [, wide, long] = p.to.map((v, i) => Math.round(v - p.from[i])).sort((a, b) => a - b)
  return { name: p.name, long, wide }
})
/** Panneaux de MDF. Ceux du fond d'abord, refendus en deux bandes dans leur longueur, à la demande de l'utilisateur ; les tiroirs et l'étagère prennent leurs chutes, puis d'autres panneaux. */
export const mdfSheets = (l: Layout): Placed[][] => {
  const parts = mdfParts(l)
  const bands = packSticks(parts.map((p, i) => ({ name: String(i), length: p.long })), MDF.length + KERF, KERF)
  const out: Begun[] = []
  bands.forEach((band, i) => {
    if (i % 2 === 0) out.push({ parts: [], free: [] })
    const y = (i % 2) * (parts[0].wide + KERF)
    let x = 0
    for (const c of band.cuts) {
      const p = parts[Number(c.name)]
      out.at(-1)!.parts.push({ ...p, x, y, w: p.long, h: p.wide })
      x += p.long + KERF
    }
    out.at(-1)!.free.push({ x, y, w: MDF.length + KERF - x, h: parts[0].wide + KERF })
  })
  return packSheets([...drawerParts(l), ...shelfParts(l)], MDF, KERF, 3000, out)
}
/** Pièces de contreplaqué, une par une. */
export const sheetParts = (l: Layout): Part[] => boards(l).flatMap(({ name, long, wide, count }) => Array.from({ length: count }, () => ({ name, long, wide })))
/** Plaques à acheter, et ce qu'on prend dans chacune. */
export const plates = (l: Layout): string[][] => packSheets(sheetParts(l), SHEET, SHEET.cut).map((s) => s.map((p) => `${p.long} × ${p.wide}`))
export const hardware = (l: Layout) => {
  const [frame, level] = [l.bolts.filter((b) => b.use === 'Châssis').length, l.bolts.filter((b) => b.use === 'Niveau').length]
  const rods = [115, LEVEL_ROD].map((length, i) => Math.ceil([frame, level][i] / Math.floor(ROD.length / (length + ROD.cut))))
  const clamps = 2 * TRAY.screws.length
  return { frame, level, clamps, rods: rods[0] + rods[1], nuts: 2 * frame + 3 * level, locknuts: level, washers: 2 * frame + 3 * level, inserts: level, feet: l.posts.length, screws: 3 * l.pieces.filter((p) => p.part === 'traverses').length, back: 4 * (l.spans.length + mdfParts(l).length), sockets: l.sockets.length }
}
const head = WASHER + 2 * NUT + 0.8
export const travel = { up: LEVEL_ROD - head - TALL - PLAY - BITE, down: PLAY - LOCKNUT - NUT - 2 * WASHER }
const DENSITY = { pine: 480, panel: 600, mdf: 750 } // kg/m³
export const weight = (l: Layout) => l.pieces.reduce((s, p) => s + (p.to.reduce((v, t, i) => v * (t - p.from[i]), 1) / 1e9) * (p.mark ? DENSITY.pine : isMdf(p) ? DENSITY.mdf : DENSITY.panel), 0) + l.stays.reduce((n, k) => n + (k.to.reduce((v, t, i) => v * (t - k.from[i]), 1) / 1e9) * DENSITY.pine, 0)
/** Bois d'un tiroir (kg). */
export const chestWeight = (list: { from: number[]; to: number[]; mdf?: boolean }[]) => list.reduce((n, k) => n + (k.to.reduce((v, t, i) => v * (t - k.from[i]), 1) / 1e9) * (k.mdf ? DENSITY.mdf : DENSITY.panel), 0)
/**
 * Charge des pieds (kg), scie en place : bois, caissons, machines à demeure, 100 kg de bois et d'outils sur les tables, les bacs, les tiroirs et l'étagère pleins. Affleureuse : poids supposé.
 * Le plus chargé : sa part de tout ça, un quart de la scie, et une personne de 100 kg montée juste au-dessus de lui.
 */
export const feetLoad = (l: Layout) => {
  const crates = ['de la scie', 'de la perceuse'].reduce((n, of) => n + crateWeight(`Caisson ${of}`), 0)
  const chests = l.chests.reduce((n, c) => n + chestWeight(c.cheeks) + chestWeight(c.box) + DRAWER.load, 0)
  const shelf = l.spans.reduce((n, [a, b]) => n + ((b - a) / 1000) * SHELF.load, 0)
  const [saw, drill, router, things] = [32, 11, 20, 100]
  const still = weight(l) + crates + drill + router + things + chests + shelf + l.bins.length * (BIN.load + 3)
  return { total: Math.round(still + saw), mean: Math.round((still + saw) / l.posts.length), worst: Math.round(still / l.posts.length + saw / 4 + 100) }
}
/** Fléchissement au milieu d'une barre posée à ses deux bouts, charge au milieu (mm). */
const sag = (force: number, span: number, width: number, height: number, stiffness: number) => (force * span ** 3) / (48 * stiffness * ((width * height ** 3) / 12))
export const bending = (l: Layout) => {
  const beam = Math.max(...l.pieces.filter((p) => p.name === 'Poutre de niveau').map((p) => p.to[0] - p.from[0] - THIN))
  const back = Math.max(...l.spans.map(([a, b]) => b - a))
  const wide = Math.max(...l.bays.map((b) => b.wide))
  return {
    /** 10 kg poussés au milieu de la plus longue travée du fond, MDF compté seul : l'étagère collée derrière le raidit. */
    back: sag(100, back, 300, PANEL, 2500),
    /** 20 kg entre deux renforts ; 50 kg au milieu d'une poutre ; 50 kg au milieu d'un socle. */
    panel: sag(200, STAY.rows[1] - STAY.rows[0], 300, PANEL, 4000),
    beam: sag(500, beam, THIN, TALL, 9000),
    tray: sag(500, wide - 2 * THIN, 400, 2 * PANEL, 4000),
    /** 50 kg au milieu des deux traverses sous l'affleureuse. */
    sleeper: sag(250, l.bays[1].wide - 2 * THIN, BATTEN.tall, TRAY.thick, 9000),
  }
}
const table = (heads: string[], rows: (string | number)[][]) => [`| ${heads.join(' | ')} |`, `|${heads.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')
export const barTable = (l: Layout) => `**${bars(l).length + SPARE} chevrons de ${BAR.length / 1000} m**, dont ${SPARE} en plus au cas où :\n\n${table(['Chevron', 'Pièces à y prendre (mm)'], bars(l).map((b, i) => [i + 1, b.join(' + ')]))}`
export const cutTable = (l: Layout) => table(['Pièce', 'Repères', 'Longueur finie (mm)', 'Nombre'], cutList(l).map((r) => [r.name, `**${r.marks.join(' ')}**`, `**${r.length}**`, r.marks.length]))
export const stripTable = () => `**${strips().length + SPARE} lambourdes de ${BATTEN.raw.join(' × ')}, en ${STRIP.length / 1000} m, dégauchies à ${BATTEN.thin} × ${BATTEN.tall}**, dont ${SPARE} en plus au cas où :\n\n${table(['Lambourde', 'Pièces à y prendre (mm)'], strips().map((q, i) => [i + 1, q.join(' + ')]))}`
export const battenTable = () => `${table(['Pièce', 'Longueur (mm)', 'Nombre'], battenList().map((r) => [r.name, `**${r.length}**`, r.count]))}\n\nPoids, plaque comprise : ${['de la scie', 'de la raboteuse', 'de la perceuse'].map((of) => `caisson ${of} ${nb(crateWeight(`Caisson ${of}`), 1)} kg`).join(', ')}.`
export const mdfTable = (l: Layout) => { const list = mdfSheets(l); return `**${list.length} panneaux de MDF de ${MDF.length} × ${MDF.width}, en ${PANEL} mm** :\n\n${table(['Panneau', 'Pièces à y prendre (mm)'], list.map((s, i) => [i + 1, s.map((p) => `${p.long} × ${p.wide}`).join(' + ')]))}` }
export const plateTable = (l: Layout) => `**${plates(l).length} plaques de ${SHEET.length} × ${SHEET.width}, en ${PANEL} mm** :\n\n${table(['Plaque', 'Pièces à y prendre (mm)'], plates(l).map((p, i) => [i + 1, p.join(' + ')]))}\n\n${table(['Pièce', 'Taille (mm)', 'Nombre'], boards(l).map((r) => [r.name, `**${r.long} × ${r.wide}**`, r.count]))}`
export const hardwareTable = (l: Layout) => {
  const h = hardware(l)
  return table(['Quincaillerie', 'Nombre', 'Où'], [
    ['Tige filetée M8, 115 mm', `**${h.frame}**`, 'Châssis : deux par croisement, et deux par cale de la planche de devant'],
    [`Tige filetée M8, ${LEVEL_ROD} mm`, `**${h.level}**`, 'Réglages de niveau : deux par traverse des tables, et quatre par place'],
    ['**Barre de tige filetée M8 de 1 m**', `**${h.rods}**`, 'Pour couper toutes ces tiges'],
    ['Écrou M8', `**${h.nuts}**`, 'Deux par tige du châssis, trois par réglage'],
    ['Écrou frein M8', `**${h.locknuts}**`, 'Un par réglage'],
    ['Rondelle M8', `**${h.washers}**`, 'Sous chaque écrou'],
    ['Insert à visser M8 × 18, pour bois', `**${h.inserts}**`, 'Dessous des traverses, et des glissières'],
    ['Vis à bois 5 × 50, tête fraisée', `**${h.clamps}**`, 'Retiennent le socle de la raboteuse, tête à fleur. Pas dessinées'],
    [`Vis à bois 5 × ${BATTEN.screw}, tête fraisée`, '**4**', 'Traverses sous l’affleureuse : une à chaque bout, dans la glissière. Pas dessinées'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, '**4**', 'Cadre de la perceuse : deux par longeron du bas, dans la glissière. Pas dessinées'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${2 * SAW_FRAME.at.length}**`, 'Cadre de la scie : deux par patin, dans la glissière, à enlever pour l’échange. Pas dessinées'],
    ['Vis à bois 5 × 50', `**${h.screws}**`, 'Plateaux, par-dessous : tête au fond d’un logement de 25 mm. Pas encore dessinées'],
    [`Vis à bois 5 × ${BATTEN.screw}, tête fraisée`, `**${battenScrews().short}**`, 'Caissons : lambourdes à plat l’une contre l’autre, avec de la colle'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${battenScrews().long}**`, 'Caissons : lambourde posée sur une autre, ou contre son bout'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${2 * l.stays.length}**`, 'Renforts des plateaux : une à chaque bout, à travers la traverse, avec de la colle'],
    ['Vis à bois 4 × 40, tête fraisée', `**${h.back}**`, 'Fond, par-devant, dans les poteaux. Têtes sous la surface : la planche glisse dessus'],
    ['Vis à bois 4 × 40, tête fraisée', `**${5 * l.pieces.filter((p) => p.name === 'Plaque arrière').length}**`, 'Plaque arrière : par-dessous, à travers l’étagère, dans son chant, avec de la colle'],
    ['Vis à bois 4 × 40, tête fraisée', `**${5 * l.spans.length}**`, 'Étagère : par-devant, à travers le fond, dans son chant, avec de la colle. Avant-trou de 3 mm'],
    ['Vis à bois 4 × 60, tête fraisée', `**${2 * l.posts.length / 2}**`, 'Étagère : deux dans le haut de chaque poteau du fond'],
    ['Lampe LED à pince et col de cygne', `**${l.lamps.length}**`, 'Pincées en haut du fond : voir plus bas'],
    ['Bac Euronorm de 60 × 40 × 32 cm', `**${l.bins.filter((b) => b.high === BIN.high).length}**`, 'En bas, deux sous chaque table de gauche : voir plus bas'],
    ['Bac Euronorm de 60 × 40 × 20 cm', `**${l.bins.filter((b) => b.high === BIN.low).length}**`, 'En bas, un sous chaque machine : perceuse, scie, affleureuse'],
    ['Coulisses à billes de 550 mm, sortie totale, épaisseur 12,7 mm', `**${l.chests.length} paires**`, 'Tiroirs : deux à gauche, au-dessus des bacs, et trois à droite. Voir plus bas. Vis fournies'],
    ['Vis à bois 4 × 40, tête fraisée', `**${28 * l.chests.length}**`, 'Tiroirs : quatre par joue dans les poteaux, vingt par caisse, dont sept par-devant dans la façade, avec de la colle. Dans le chant du MDF : avant-trou de 3 mm'],
    ['Prise simple 16 A à encastrer, avec terre', `**${h.sockets}**`, 'Dans le fond, juste sous l’étagère, corps derrière : 6 cm de profondeur au plus. Raccordées par un électricien'],
    ['Contreplaqué de 3 mm, feuilles de 400 × 320 mm', `**${rackSheets().length}**`, 'Rangement du tiroir, feuille d’essai comprise, et la boîte à crayons dans les chutes ou sur une feuille de plus'],
    ['[Équerre Dexter de 40 cm](https://www.leroymerlin.fr/produits/equerre-dexter-40-cm-89124084.html)', '**1**', '12,99 € le 29 décembre 2026. Rangée derrière le fond'],
    ['Multiprise de 4 à interrupteur, 16 A, avec terre, cordon de 1,5 m au moins en 3G1,5', '**2**', 'Collées sur V8 et V10, de chaque côté de la scie : scie, perceuse, affleureuse, aspirateur et lampes. 25 cm de haut au plus'],
    ['Groupe de 4 prises en saillie, 16 A, avec terre', '**1**', 'En bas de V8 : l’arrivée, les départs, et les deux multiprises'],
    ['Câble 3G2,5 souple, gaine noire en caoutchouc (H07RN-F)', `**${mainLength(l)} m**`, 'Du trou au plafond aux quatre prises du fond et au groupe, plafond supposé à 2,50 m. Du trou au tableau : pas compté'],
    ['Boîte de dérivation étanche', '**1**', 'Contre la poutre basse, à droite de V10 : le câble de droite s’y partage'],
    ['Crochet ouvert à visser', `**${power(l).hooks.length}**`, 'Sous la poutre haute de derrière : câbles de la perceuse et de l’affleureuse, à enlever à la main'],
    ['Serflex noirs ou blancs de 300 × 4,8 mm', `**${power(l).ties.length}**`, 'Autour des poutres basses ; dans deux trous de la plaque arrière pour les lampes ; au dos des poteaux, sur une embase vissée'],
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
    ['Profondeur, fond et poteaux compris', `${nb((l.settings.depth + PANEL + TALL) / 10, 1)} cm, plus 12 cm devant pour la poignée de la scie et 1 cm derrière, jusqu’au mur`],
    ['Fond, au-dessus des tables', `${nb((BACK.height - BACK.below) / 10, 1)} cm`],
    ['Hauteur des tables', `${nb(l.settings.height / 10)} cm`],
    ['Poids du bois, sans les machines ni les socles', `${nb(weight(l))} kg`],
    [`Charge des pieds, avec les machines, 100 kg de bois, ${BIN.load} kg par bac, ${DRAWER.load} par tiroir et ${SHELF.load} par mètre d’étagère`, `${feetLoad(l).total} kg en tout, ${feetLoad(l).mean} kg par pied ; ${feetLoad(l).worst} kg si quelqu’un monte sur un coin`],
    ['Course de chaque réglage', `${nb(Math.floor(travel.up + 1e-6))} mm vers le haut, ${nb(Math.floor(travel.down + 1e-6))} mm vers le bas`],
    ['Plateau, 20 kg entre deux renforts', `plie de ${mm(b.panel)}`],
    ['Fond, 10 kg poussés entre deux poteaux, sans compter l’étagère collée derrière', `plie de ${mm(b.back)}`],
    ['Une poutre de niveau seule, 50 kg au milieu', `plie de ${mm(b.beam)}`],
    ['Socle de la raboteuse, 50 kg au milieu', `plie de ${mm(b.tray)}`],
    ['Traverses sous l’affleureuse, 50 kg au milieu', `plient de ${mm(b.sleeper)}`],
  ])
}
