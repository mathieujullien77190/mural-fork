import { STOP_PLACES } from '#butee/sizes'
import { CABLE, mainLength, power } from './power.ts'
import { crateTies, separatorParts, STUB, SWIRL } from './separator.ts'
import { nb } from '#lib/ui'
import { BACK, BOLT, KEY, BATTEN, BIN, SEPARATOR, BITE, DRAWER, FOOT, KERF, LASER, MDF, MILL, SHELF, STAY, layout, LEVEL_ROD, LOCKNUT, NUT, PANEL, PLAY, RACK, ROOM, START, TALL, THIN, THIN_DRAWER, TRAY, WALL_GAP, WASHER, type Layout, type Piece } from './layout.ts'
import { sheetCount } from './cnc.ts'
import { outriggerBoards } from './outrigger.ts'
import { HANG, LID, PERCH, perch, propBattens, propBeam, propLid, propRisers, RISER_STOCK } from './props.ts'
import { CLAMPS, PRESSES, clampRack } from './clamp-rack.ts'
import { clampBattens, clampBoards, DRILL_CLAMP } from './drill-clamps.ts'
import { VISE, viseBattens, viseBoards, viseSticks } from './rod-vise.ts'
import { guideBoards, guideSticks } from './guide.ts'
import { packSheets, packSticks, type Bar, type Begun, type Part, type Placed, type Stick } from './cuts.ts'
import { rackScrews, screwCount, stopScrews, storeScrews } from './screws.ts'
import { DOCK, SLEEVE, BACKER, backers, holder, HOLDER, rearHolder, twins, slings, beamTies, postTies } from './hoses.ts'
import { machines, skids, type Block, SKID } from './machines.ts'
import { AISLE, GUESS, MEASURED, AWNING, LADDER, PINGPONG, PLASTER, RACK_BASE, RACK_BOTTOM, RACK_FREE, RACK_HEIGHT, RACK_LEVELS, RACK_LIMIT, RACK_REACH, RACK_WIDTH, rackLength, rackLoads, rackShortest, rackWoodScrews, woodRack } from './wood-rack.ts'

/** Pièces du châssis en MDF : tout ce qui est derrière, à la demande de l'utilisateur. Le reste est en contreplaqué. */
const isMdf = (p: Piece) => p.part === 'fond' && !p.mark
export const lengthOf = (p: Piece): number => Math.max(...p.to.map((v, i) => v - p.from[i]))
/** Chevron du commerce, comme pour la table de la scie ; `extra` : 5 cm de marge par morceau, à la demande de l'utilisateur, trait de scie compris. */
export const BAR = { length: 3000, extra: 50 }
/** Panneau de peuplier de 15 mm de son magasin, 160 cm au plus, à la demande de l'utilisateur ; `cut` : le trait de scie. */
export const SHEET = { length: 1600, width: 800, price: 63.99, cut: KERF }
/** Prix relevés chez Leroy Merlin, magasin de Melun Cesson, le 29 décembre 2026. */
export const PRICES = { bar: 5.9, strip: 4.79 }
/** Barres achetées en plus des coupes, au cas où, à la demande de l'utilisateur : tant de chevrons, et autant de lambourdes. */
export const SPARE = 1

export const cutList = (l: Layout) => {
  const rows: { name: string; length: number; marks: string[] }[] = []
  for (const p of l.pieces.filter((q) => q.mark)) {
    const length = Math.round(lengthOf(p))
    const same = rows.find((r) => r.name === p.name && r.length === length)
    if (same) same.marks.push(p.mark)
    else rows.push({ name: p.name, length, marks: [p.mark] })
  }
  const beam = propBeam(l)
  rows.push({ name: beam.name, length: beam.to[2] - beam.from[2], marks: [beam.mark] })
  rows.push({ name: RISER_STOCK.name, length: RISER_STOCK.length, marks: [RISER_STOCK.mark] })
  const support = perch(l)
  rows.push({ name: support.name, length: Math.round(support.to[0] - support.from[0]), marks: [support.mark] })
  const held = clampRack(l).batten
  rows.push({ name: held.name, length: clampRack(l).long, marks: [held.mark] })
  const { batten: small } = clampRack(l).ledge
  rows.push({ name: small.name, length: PRESSES.long, marks: [small.mark] })
  for (const k of viseSticks) rows.push({ name: k.name, length: k.length, marks: [k.mark] })
  // le range-bois, coupé dans les mêmes barres, à la demande de l'utilisateur
  for (const p of woodRack(l).pieces.filter((q) => q.stock === 'chevron')) {
    const length = rackLength(p)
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
const battens = () => [...skids(), ...machines().flatMap((m) => m.blocks.filter((k) => k.batten)), ...[...layout(START).rails, ...layout(START).laser.cleats, layout(START).laser.rear, ...layout(START).store.guides, ...layout(START).store.stops, rearHolder(layout(START)).beam, ...layout(START).stays, ...propBattens(layout(START)).map((p) => ({ ...p, what: p.name })), ...viseBattens(), ...clampBattens()].map((r): Block => ({ ...r, look: 'bois', batten: true })), ...woodRack(layout(START)).pieces.filter((p) => p.stock === 'lambourde').map(({ name, from, to }): Block => ({ what: name, from, to, look: 'bois', batten: true }))]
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
/** Bois d'un caisson, cales comprises (kg). */
export const crateWeight = (name: string) => machines().flatMap((m) => m.blocks).filter((k) => k.what.startsWith(name)).reduce((n, k) => n + (k.to.reduce((v, t, i) => v * (t - k.from[i]), 1) / 1e9) * (k.batten ? DENSITY.pine : DENSITY.panel), 0)
/** Contreplaqué de 15 : plateaux, tiroirs, planches des tuyaux, cales, et devant de la caisse à copeaux. */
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
  for (const k of l.chests.flatMap((c) => [...c.cheeks, ...c.box.filter((q) => !q.mdf)])) {
    const [, wide, long] = k.to.map((v, i) => v - k.from[i]).sort((a, b) => a - b)
    add(k.what, Math.floor(long), Math.floor(wide + 1e-6))
  }
  for (const h of [holder(l), rearHolder(l)]) add(h.what, HOLDER.long, HOLDER.high)
  for (const k of twins(l)) add(k.what, k.to[0] - k.from[0], k.to[1] - k.from[1])
  const lid = propLid(l)
  add(lid.name, lid.to[2] - lid.from[2], lid.to[0] - lid.from[0])
  for (const k of backers(l)) add(k.what, BACKER.high, BACKER.wide)
  for (const k of machines().flatMap((m) => m.blocks)) if (k.look === 'bois' && !k.batten) add(k.what, k.to[0] - k.from[0], k.to[2] - k.from[2])
  for (const k of separatorParts(l, true)) add(k.name, k.long, k.wide)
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
export const ribSticks = (l: Layout): Stick[] => [...l.chests.flatMap((c) => c.box.filter((k) => k.batten)), ...woodRack(l).pieces.filter((p) => p.stock === 'tasseau').map((p) => ({ ...p, what: p.name }))].map((k) => ({ name: k.what, length: Math.floor(Math.max(k.to[0] - k.from[0], k.to[2] - k.from[2])) }))
/** Tasseaux à acheter. Les morceaux du patin de la scie circulaire en dernier, dans les chutes. */
export const ribBars = (l: Layout): Bar[] => {
  const out = packSticks(ribSticks(l), RIB.length + KERF, KERF)
  for (const s of guideSticks()) {
    const room = out.filter((b) => b.left >= s.length + KERF).sort((a, b) => a.left - b.left)[0] ?? out[out.push({ cuts: [], left: RIB.length + KERF }) - 1]
    room.cuts.push(s)
    room.left -= s.length + KERF
  }
  return out
}
/** Planches du laser et de la CNC, étage sous la perceuse et sa baguette, en MDF, moins cher, à la demande de l'utilisateur. */
export const boardParts = (l: Layout): Part[] => [l.laser.shelf, l.mill.shelf, l.rack.shelf, l.rack.lip].map(({ what, from, to }) => {
  const [, wide, long] = to.map((v, i) => Math.round(v - from[i])).sort((a, b) => a - b)
  return { name: what, long, wide }
})
/** L'étagère et sa plaque arrière. */
export const shelfParts = (l: Layout): Part[] => l.pieces.filter((p) => isMdf(p) && p.name !== 'Fond').map((p) => {
  const [, wide, long] = p.to.map((v, i) => Math.round(v - p.from[i])).sort((a, b) => a - b)
  return { name: p.name, long, wide }
})
/** Fond, planchers et casier du range-bois. */
export const rackParts = (l: Layout): Part[] => woodRack(l).pieces.filter((p) => p.stock === 'mdf').map((p) => {
  const [, wide, long] = p.to.map((v, i) => Math.round(v - p.from[i])).sort((a, b) => a - b)
  return { name: p.name, long, wide }
})
/** Vis des renforts à fleur : une tous les 20 cm environ, deux au moins. */
export const frontScrews = (l: Layout): number => l.pieces.filter((k) => k.part === 'fleur').reduce((n, k) => n + Math.max(2, Math.ceil((k.to[0] - k.from[0]) / 200)), 0)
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
  return packSheets([...drawerParts(l), ...shelfParts(l), ...boardParts(l), ...separatorParts(l), ...rackParts(l), ...guideBoards(), ...outriggerBoards(), ...viseBoards(), ...clampBoards()], MDF, KERF, 9000, out)
}
/** Pièces de contreplaqué, une par une. */
export const sheetParts = (l: Layout): Part[] => boards(l).flatMap(({ name, long, wide, count }) => Array.from({ length: count }, () => ({ name, long, wide })))
/** Plaques de contreplaqué. Beaucoup plus d'ordres essayés que d'habitude : avec moins, il en faut une quatrième. */
export const PLY_TRIES = 12000
export const plySheets = (l: Layout): Placed[][] => packSheets(sheetParts(l), SHEET, SHEET.cut, PLY_TRIES)
/** Plaques à acheter, et ce qu'on prend dans chacune. */
export const plates = (l: Layout): string[][] => plySheets(l).map((s) => s.map((p) => `${p.long} × ${p.wide}`))
export const hardware = (l: Layout) => {
  const [frame, level] = [l.bolts.filter((b) => b.use === 'Châssis').length + woodRack(l).bolts.length, l.bolts.filter((b) => b.use === 'Niveau').length]
  return { frame, level, nuts: frame + level, locknuts: level, washers: 2 * frame + 3 * level, inserts: level + STOP_PLACES.length + 2 * DRILL_CLAMP.holes.length, feet: l.posts.length + woodRack(l).feet.length, screws: 3 * l.pieces.filter((p) => p.part === 'traverses').length, back: 4 * (l.spans.length + mdfParts(l).length), sockets: l.outlets.length - 1 }
}
export const travel = { up: LEVEL_ROD - WASHER - TALL - PLAY - KEY - BITE, down: PLAY - LOCKNUT - NUT - 2 * WASHER }
const DENSITY = { pine: 480, panel: 600, mdf: 750 } // kg/m³
export const weight = (l: Layout) => l.pieces.reduce((s, p) => s + (p.to.reduce((v, t, i) => v * (t - p.from[i]), 1) / 1e9) * (p.mark ? DENSITY.pine : isMdf(p) ? DENSITY.mdf : DENSITY.panel), 0) + l.stays.reduce((n, k) => n + (k.to.reduce((v, t, i) => v * (t - k.from[i]), 1) / 1e9) * DENSITY.pine, 0)
/** Bois d'un tiroir (kg). */
export const chestWeight = (list: { from: number[]; to: number[]; mdf?: boolean }[]) => list.reduce((n, k) => n + (k.to.reduce((v, t, i) => v * (t - k.from[i]), 1) / 1e9) * (k.mdf ? DENSITY.mdf : DENSITY.panel), 0)
/**
 * Charge des pieds (kg), scie en place, raboteuse rangée : bois, caissons, machines à demeure, 100 kg de bois et d'outils sur les tables, les bacs, les tiroirs et l'étagère pleins. Affleureuse : poids supposé.
 * Le plus chargé : sa part de tout ça, un quart de la scie, et une personne de 100 kg montée juste au-dessus de lui.
 */
export const feetLoad = (l: Layout) => {
  const crates = ['de la scie', 'de la raboteuse'].reduce((n, of) => n + crateWeight(`Caisson ${of}`), 0)
  const chests = l.chests.reduce((n, c) => n + chestWeight(c.cheeks) + chestWeight(c.box) + c.load, 0)
  const shelf = l.spans.reduce((n, [a, b]) => n + ((b - a) / 1000) * SHELF.load, 0)
  const [saw, drill, router, planer, things] = [32, 11, 20, 35, 100]
  const still = weight(l) + crates + drill + router + planer + things + chests + shelf + l.bins.length * (BIN.load + 3) + SEPARATOR.load + RACK.load + LASER.kg + MILL.kg
  return { total: Math.round(still + saw), mean: Math.round((still + saw) / l.posts.length), worst: Math.round(still / l.posts.length + saw / 4 + 100) }
}
/** Fléchissement au milieu d'une barre posée à ses deux bouts, charge au milieu (mm). */
const sag = (force: number, span: number, width: number, height: number, stiffness: number) => (force * span ** 3) / (48 * stiffness * ((width * height ** 3) / 12))
export const bending = (l: Layout) => {
  const beam = Math.max(...l.pieces.filter((p) => p.name === 'Poutre de niveau').flatMap((p) => {
    const at = l.posts.filter((q) => q.name === 'Poteau de devant' && q.from[0] > p.from[0] - 1 && q.to[0] < p.to[0] + 1).map((q) => q.from[0])
    return at.slice(1).map((x, i) => x - at[i])
  }))
  const back = Math.max(...l.spans.map(([a, b]) => b - a))
  return {
    /** 10 kg poussés au milieu de la plus longue travée du fond, MDF compté seul : l'étagère collée derrière le raidit. */
    back: sag(100, back, 300, PANEL, 2500),
    /** 20 kg entre deux renforts ; 50 kg au milieu d'une poutre. */
    panel: sag(200, STAY.rows[0] - THIN / 2, 300, PANEL, 4000),
    beam: sag(500, beam, THIN, TALL, 9000),
    /** 50 kg au milieu des deux traverses sous l'affleureuse. */
    /** Deux bacs pleins, à la charge marquée sur leur fiche, au milieu d'une paire de poutres basses, bac compris : pire qu'en vrai, où elle est répartie. */
    low: sag((10 * 2 * (BIN.load + 3)) / 2, beam, THIN, TALL, 9000),
    sleeper: sag(250, l.bays[1].wide - 2 * THIN, BATTEN.tall, TRAY.thick, 9000),
  }
}
const table = (heads: string[], rows: (string | number)[][]) => [`| ${heads.join(' | ')} |`, `|${heads.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')
export const cutTable = (l: Layout) => table(['Pièce', 'Repères', 'Longueur finie (mm)', 'Nombre'], cutList(l).map((r) => [r.name, `**${r.marks.join(' ')}**`, `**${r.length}**`, r.marks.length]))
export const battenTable = () => `${table(['Pièce', 'Longueur (mm)', 'Nombre'], battenList().map((r) => [r.name, `**${r.length}**`, r.count]))}\n\nPoids, sans la machine : ${['de la scie', 'de la raboteuse'].map((of) => `caisson ${of} ${nb(crateWeight(`Caisson ${of}`), 1)} kg`).join(', ')}.`
const hardwareRows = (l: Layout): string[][] => {
  const h = hardware(l)
  const [rack, rackScrewed] = [woodRack(l), rackWoodScrews(l)]
  return [
    [`Boulon M8 × ${BOLT.length}, tête hexagonale, zingué, classe 8.8 (DIN 931)`, `**${h.frame}**`, `Châssis, tout fait, rien à couper : deux par croisement, et deux par cale de la planche de devant. Dont ${rack.bolts.length} pour le range-bois`],
    [`Vis M8 × ${LEVEL_ROD}, tête hexagonale, filetée jusqu’à la tête (DIN 933)`, `**${h.level}**`, 'Toute faite, rien à couper. Réglages de niveau : deux par traverse des tables, et quatre par place'],
    [`Vis M8 × ${HANG.long}, la même`, '**1**', 'Rangement du chevron d’appui, dans V16, tête et écrou noyés'],
    ['Écrou M8', `**${h.nuts + 3}**`, 'Deux pour le cale-tige, un par boulon du châssis, un par réglage, et un qui bloque la vis du rangement dans V16'],
    ['Écrou frein M8', `**${h.locknuts}**`, 'Un par réglage'],
    ['Rondelle M8', `**${h.washers + 6}**`, 'Sous chaque tête et chaque écrou'],
    ['Insert à visser M8 × 20, pour bois', `**${h.inserts}**`, `Dessous des traverses, et des glissières ; ${STOP_PLACES.length} dans le long chevron du bord, pour la butée automatique ; ${2 * DRILL_CLAMP.holes.length} de chaque côté de la perceuse, pour ses brides`],
    [`Tige filetée M8 × ${DRILL_CLAMP.rod}, rondelle et molette de 38 mm`, '**4**', 'Brides de la perceuse : deux entières pour les brides, deux coupées à 50 mm pour le guide'],
    ['Vis à bois 4 × 40, tête fraisée', '**4**', 'Guide de la perceuse : la plaque sous sa lambourde, avec de la colle'],
    [`Vis à bois 5 × ${BATTEN.screw}, tête fraisée`, '**4**', 'Traverses sous l’affleureuse : une à chaque bout, dans la glissière'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${4 * SKID.hold.length}**`, 'Cadres de la scie et de la raboteuse : quatre chacun, de dedans, dans les patins, à enlever pour l’échange'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${2 * SKID.at.length}**`, 'Patins de la place du centre, dans les glissières : à demeure'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${storeScrews(l).length}**`, 'Glissières de la raboteuse rangée, dans les poutres basses de côté'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${stopScrews(l).length}**`, 'Butées de la raboteuse rangée, dans les poteaux du fond, avec de la colle'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${rackScrewed.side}**`, 'Range-bois : supports des planchers, deux à chaque bout, à travers la semelle'],
    [`Vis à bois 5 × ${BATTEN.screw}, tête fraisée`, `**${rackScrewed.long}**`, 'Range-bois : lisses du casier dans ses poteaux et dans le bord de l’étagère'],
    ['Vis à bois 4 × 40, tête fraisée', `**${rackScrewed.short}**`, 'Range-bois : planchers, fond, côtés et étagère du casier. Dans le chant du MDF : avant-trou de 3 mm. Têtes noyées, surtout sous les plaques de plâtre'],
    ['Fixation au mur', `**${rack.anchors.length}**`, 'Range-bois : dans ses trois lisses, à travers 58 mm de bois. À choisir une fois le mur connu'],
    ['Vis à bois 5 × 50', `**${h.screws}**`, 'Plateaux, par-dessous : tête au fond d’un logement de 25 mm. Pas encore dessinées'],
    [`Vis à bois 5 × ${BATTEN.screw}, tête fraisée`, `**${screwCount().short}**`, 'Cadres des machines, tête cruciforme : lambourdes à plat l’une contre l’autre, avec de la colle'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${screwCount().long}**`, 'Cadres des machines, tête cruciforme : lambourde posée sur une autre, ou contre son bout, avec de la colle'],
    [`Vis à bois 5 × ${HOLDER.screw}, tête fraisée`, `**${holder(l).screws.length}**`, 'Planche percée des tuyaux, par-derrière, dans la poutre de devant, au-dessus de l’aspirateur'],
    [`Vis à bois 5 × ${BATTEN.screw}, tête fraisée`, `**${4 * l.laser.cleats.length}**`, 'Appuis de la planche du laser : deux dans chaque poteau, avec de la colle'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${rackScrews(l).length}**`, 'Renfort debout sur le bord arrière de la planche du laser : une à chaque bout, par-dessus, à travers la planche, jusque dans l’appui'],
    ['Vis à bois 4 × 40, tête fraisée', '**5**', 'Le même renfort : par-dessous, à travers la planche du laser, avec de la colle'],
    ['Vis à bois 4 × 40, tête fraisée', `**${rearHolder(l).screws.length}**`, 'Planche percée de derrière, dans sa traverse'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${rearHolder(l).pins.length}**`, 'Traverse de la planche percée de derrière, dans les deux poutres hautes de côté'],
    [`Tube PVC d’évacuation de 50, bouts de ${SLEEVE.long} mm`, `**${backers(l).length}**`, 'Manchons rigides des arrivées de tuyau, collés dans leurs deux planchettes'],
    [`Tube PVC d’évacuation de 50, bouts de ${DOCK.long} mm`, `**${holder(l).holes.length}**`, 'Manchons rigides au-dessus de l’aspirateur, collés dans les deux planches percées, de chaque côté de la poutre'],
    ['Vis à bois 4 × 40, tête fraisée', `**${twins(l).reduce((n, t) => n + t.screws.length, 0)}**`, 'Deuxièmes plaques percées des manchons, par-devant, dans la poutre de niveau'],
    [`Vis à bois 4 × ${BACKER.long}, tête fraisée`, `**${BACKER.screws.length * backers(l).length}**`, 'Planchettes des arrivées de tuyau, par-derrière, dans la poutre de niveau de devant'],
    ['Vis à bois 5 × 50, tête fraisée', `**${frontScrews(l)}**`, 'Renforts à fleur du bord, par-dessous, dans le plateau : tête au fond d’un logement de **25 mm, pas plus**, avec de la colle. Pas encore dessinées'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, `**${screwCount().stays}**`, 'Renforts des plateaux, tête cruciforme : une à chaque bout, à travers la traverse, avec de la colle'],
    ['Vis à bois 4 × 40, tête fraisée', `**${h.back}**`, 'Fond, par-devant, dans les poteaux. Têtes sous la surface : la planche glisse dessus'],
    ['Vis à bois 4 × 40, tête fraisée', `**${5 * l.pieces.filter((p) => p.name === 'Plaque arrière').length}**`, 'Plaque arrière : par-dessous, à travers l’étagère, dans son chant, avec de la colle'],
    ['Vis à bois 4 × 40, tête fraisée', `**${5 * l.spans.length}**`, 'Étagère : par-devant, à travers le fond, dans son chant, avec de la colle. Avant-trou de 3 mm'],
    ['Vis à bois 4 × 60, tête fraisée', `**${2 * l.posts.length / 2}**`, 'Étagère : deux dans le haut de chaque poteau du fond'],
    ['Lampe LED à pince à ressort et col de cygne', `**${l.lamps.length}**`, 'Pincées en haut du fond : voir plus bas'],
    ['Rallonge USB de 1 m', '**1**', 'Lampe de la perceuse : son câble de 1,50 m n’atteint pas la multiprise'],
    ['Bac Euronorm de 60 × 40 × 32 cm', `**${l.bins.filter((b) => b.high === BIN.high).length}**`, 'En bas : sous la deuxième table de gauche. Voir plus bas'],
    ['Bac Euronorm de 60 × 40 × 20 cm', `**${l.bins.filter((b) => b.high === BIN.low).length}**`, 'En bas, sous l’affleureuse'],
    ['Vis à bois 4 × 40, tête fraisée', `**${SWIRL.screws}**`, 'Caisse à copeaux : quatre par angle du fond, deux par bout de la traverse, quatre par grand côté du fond et trois derrière, trois par côté du couvercle et deux derrière, quatre dans les poutres du centre, avec de la colle. Dans le chant du MDF : avant-trou de 3 mm'],
    ['Vis papillon M6 × 30, avec rondelle large', '**2**', 'Tu en as déjà. Plaque de devant de la caisse à copeaux'],
    ['Écrou à griffes M6', '**2**', 'Tu en as déjà. Derrière la traverse de la caisse à copeaux, enfoncés par l’intérieur, avec de la colle époxy'],
    ['Coude PVC de 50, 87°, mâle et femelle', '**3**', 'Caisse à copeaux : deux pour l’arrivée, un pour le départ'],
    [`Tube PVC d’évacuation de 50, bouts de ${STUB.long} mm`, '**2**', 'Dans les deux coudes du dessus de la caisse à copeaux : les tuyaux s’y débranchent'],
    ['Coulisses à billes de 550 mm, sortie totale, épaisseur 12,7 mm', `**${l.chests.length} paires**`, 'Tiroirs : au-dessus des bacs de gauche, et celui sous la perceuse. Voir plus bas. Vis fournies'],
    ['Vis à bois 4 × 40, tête fraisée', `**${28 * l.chests.length}**`, 'Tiroirs : quatre par joue dans les poteaux, vingt par caisse, dont sept par-devant dans la façade, avec de la colle. Dans le chant du MDF : avant-trou de 3 mm'],
    [`Vis à bois 5 × ${BATTEN.long}, tête fraisée`, '**8**', 'Chevron d’appui : ses deux rails, deux par-dessus dans H5 et deux dans H6 chacun, avec de la colle'],
    [`Vis à bois 5 × ${BATTEN.screw}, tête fraisée`, `**${propRisers(l).filter((p) => p.name.endsWith('joue')).length * 2}**`, 'Rehausseurs du chevron d’appui : deux par joue, par-dessous, au fond d’un logement de 20 mm, avec de la colle'],
    [`Vis à bois 5 × ${PERCH.long}, tête fraisée`, '**2**', 'Support des rehausseurs, sous l’extincteur : par-dessus, à travers sa languette, dans l’entaille de H22, avec de la colle'],
    [`Vis à bois 5 × ${BATTEN.screw}, tête fraisée`, '**2**', 'Butée de fond du chevron d’appui, par-dessus, dans l’entaille de H6, avec de la colle'],
    ['Vis à bois 4 × 40, tête fraisée', `**${CLAMPS.screws + PRESSES.screws}**`, 'Râtelier à serre-joints et tablette des presses : les deux épaisseurs de contreplaqué de 3 mm dans leur chevron, avec de la colle'],
    [`Vis M8 × ${VISE.screw}, filetée jusqu’à la tête`, '**2**', 'Cale-tige, de bas en haut, tête noyée sous la semelle, avec deux rondelles et un écrou chacune'],
    ['Vis à bois 4 × 40, tête fraisée', '**3**', 'Cale-tige : la semelle dans son talon, avec de la colle'],
    ['Crochet et sa fixation au mur', '**6**', 'Deux pour les scies à main, deux pour le niveau de 1,80 m, deux pour la rallonge à butée, mur du fond. À choisir une fois le mur connu'],
    ['Fixation au mur', `**${CLAMPS.anchors + PRESSES.anchors}**`, 'Râtelier à serre-joints et tablette des presses : à travers leur chevron, 58 mm de bois. À choisir une fois le mur du fond connu'],
    ['Vis à bois 4 × 40, tête fraisée', `**${2 * LID.screws}**`, `Planche du dessus du chevron d’appui : ${LID.screws} dans chaque rail, en quinconce, sans colle`],
    ['Vis à bois 4 × 40, tête fraisée', '**12**', 'Rallonge à butée : quatre par-dessous dans chaque languette, quatre dans le pont, avec de la colle'],
    ['Vis à bois 4 × 25, tête fraisée', `**${4 * l.pieces.filter((p) => p.part === 'bandes').length + 54}**`, 'Bande sous la planche de devant l’affleureuse, têtes à fleur, sans colle ; et neuf dans les trois tasseaux devant le plancher du range-bois, treize dans celui de l’étagère du casier, dans le chant du MDF et les poteaux, et trente-deux dans les guides des panneaux, avec de la colle et des avant-trous de 2,5 mm. **Pas plus longues : elles perceraient la table, ou ressortiraient côté plaques**'],
    ['Interrupteur bipolaire 16 A en saillie', '**1**', 'Interrupteur général, tout à gauche : 76 × 76 × 64 mm. Un vrai bipolaire, pas un va-et-vient. Raccordé par un électricien'],
    ['Extincteur à poudre ABC de 2 kg', '**1**', 'Pendu sur le côté de V15, à droite de la raboteuse rangée'],
    ['Prise simple 16 A en saillie, avec terre', `**${h.sockets}**`, 'Devant, sous le bord des plateaux, vissées sur le premier renfort : 70 × 70 × 39 mm. Raccordées par un électricien'],
    ['Contreplaqué de 3 mm, feuille de 400 × 320 mm', `**environ ${sheetCount()}**`, 'Tu en as déjà. Boîtes accrochées au fond, boîtes du tiroir, gabarits de perçage, anneau et déflecteur de la caisse à copeaux, essais compris : modèle « Établi » de ton appli CNC'],
    ['[Équerre Dexter de 40 cm](https://www.leroymerlin.fr/produits/equerre-dexter-40-cm-89124084.html)', '**1**', '12,99 € le 29 décembre 2026. Rangée derrière le fond'],
    ['[Mètre ruban Dexter de 5 m](https://www.leroymerlin.fr/produits/metre-ruban-autobloquant-5-m-dexter-85609116.html)', '**1**', '3,99 € le 29 décembre 2026. Debout dans la fente de l’étagère'],
    ['[Télémètre laser Dexter de 20 m](https://www.leroymerlin.fr/produits/telemetre-laser-20m-dexter-90835584.html)', '**1**', '24,99 € le 29 décembre 2026. Debout à côté'],
    ['[Règle Dexter de 1 m](https://www.leroymerlin.fr/produits/regle-dexter-100-cm-75540766.html)', '**1**', '10,99 € le 29 décembre 2026. Tout à droite de l’étagère'],
    ['Multiprise de 4 à interrupteur, 16 A, avec terre, cordon de 1,5 m au moins en 3G1,5', '**2**', 'Collées sur V8 et V10, de chaque côté de la scie : scie, perceuse, affleureuse, aspirateur et lampes. 25 cm de haut au plus'],
    ['Groupe de 4 prises en saillie, 16 A, avec terre', '**1**', 'En bas de V8 : l’arrivée, les départs, et les deux multiprises'],
    ['Câble 3G2,5 rigide, gaine noire (U1000R2V)', `**${mainLength(l)} m**`, 'Du trou au plafond aux quatre prises, sous les plateaux, et au groupe, plafond supposé à 2,50 m. Du trou au tableau : pas compté'],
    ['Serflex de 300 × 4,8 mm', `**${3 * slings(l).length + 2 * beamTies(l).length + 2 * postTies(l).length + 4 + 2 * crateTies(l).length}**`, `Tuyaux des arrivées : ${slings(l).length} boucles lâches autour de la poutre et du tuyau, deux ou trois serflex bout à bout pour chacune. Et un sur ${beamTies(l).map((q) => q.beam.mark).join(' et ')}, de deux bout à bout. Tuyaux de la scie, de l’affleureuse et de l’aspirateur : un sur ${[...postTies(l).map((q) => q.mark), 'V9'].join(', ')}, pareil, et un deuxième sur V9 pour le flexible. Sous C7 et C2, autour des deux : un par tuyau de la caisse à copeaux, pareil. Tu en as déjà : pas dans les achats`],
    ['Boîte de dérivation étanche', '**1**', 'Contre la poutre basse, à droite de V10 : le câble de droite s’y partage'],
    ['Vis papillon M6 × 30, avec rondelle', '**4**', 'Tu en as déjà. Griffes du patin de la scie circulaire'],
    ['Écrou à griffes M6', '**4**', 'Tu en as déjà. Sous les deux cales du même patin, enfoncés avant de les coller'],
    ['Attache-câble à clouer, blanche, ronde, 10 mm', `**${power(l).ties.filter((t) => t.r === CABLE.main).length}**`, 'Câble 3G2,5 : contre les poutres basses, au dos des poteaux, sous les renforts des plateaux, et au mur de gauche'],
    ['Attache-câble à clouer, blanche, ronde, 8 mm', `**${power(l).ties.filter((t) => t.r === CABLE.lead).length}**`, 'Cordons des multiprises, au dos des poteaux et de la poutre du centre'],
    ['Attache-câble à clouer, blanche, ronde, 6 mm', `**${power(l).ties.filter((t) => t.r === CABLE.lamp).length}**`, 'Câbles des lampes, au dos de la plaque arrière. Elle fait 15 mm : le clou ne doit pas ressortir'],
    ['Pied réglable M10 à rotule, avec écrou à griffes et contre-écrou', `**${h.feet}**`, `Sous les poteaux, dont ${rack.feet.length} sous le range-bois, un au milieu de chaque semelle compris, réglé à ${FOOT} mm, à mi-course : 9 mm de chaque côté. **200 kg chacun au moins** : voir plus bas`],
    ['Rondelle large M10 de 30 mm', `**${h.feet}**`, 'Entre l’écrou à griffes et le contre-écrou, à plat contre le bois : elle répartit la charge du pied'],
  ]
}
export const hardwareTable = (l: Layout) => table(['Quincaillerie', 'Nombre', 'Où'], hardwareRows(l))
export const SCREWS = ['4 × 25', '4 × 40', '4 × 60', '5 × 50', '5 × 60', '5 × 100'] as const
/** Vis à bois, toutes places réunies, par taille. */
export const woodScrews = (l: Layout) => Object.fromEntries(SCREWS.map((size) => [size, hardwareRows(l).filter(([name]) => name.replace(/,.*/, '') === `Vis à bois ${size}`).reduce((n, [, count]) => n + Number(count.replaceAll('*', '')), 0)])) as Record<(typeof SCREWS)[number], number>
const mm = (v: number) => `${nb(v, 1)} mm`
export const summary = (l: Layout) => {
  const b = bending(l)
  return table(['Mesure', 'Valeur'], [
    ['Longueur, vide contre le mur compris', `${nb((ROOM.wall + ROOM.right) / 10)} cm`],
    ['Les deux planches du plateau de gauche', `${nb((l.joint - l.left) / 10)} et ${nb((-l.bays[0].wide / 2 - l.joint) / 10)} cm`],
    ['Du milieu de la perceuse au milieu du centre', `${nb(-l.bays[2].x / 10)} cm`],
    ['Du bout de la place du centre au mur', `${nb((ROOM.wall - l.bays[0].wide / 2) / 10)} cm`],
    ['Du milieu du centre au milieu de la place de droite', `${nb(l.bays[1].x / 10)} cm`],
    ['Profondeur, fond et poteaux compris', `${nb((l.settings.depth + PANEL + TALL) / 10, 1)} cm, plus 12 cm devant pour la poignée de la scie et ${nb(WALL_GAP / 10, 1)} cm derrière, jusqu’au mur`],
    ['Fond, au-dessus des tables', `${nb((BACK.height - BACK.below) / 10, 1)} cm`],
    ['Hauteur des tables, à gauche, au milieu, à droite', `${[l.left, 0, l.right].map((x) => nb(-l.ground(x) / 10, 1)).join(', ')} cm`],
    ['Poids du bois, sans les machines ni leurs cadres', `${nb(weight(l))} kg`],
    [`Charge des pieds, avec les machines, 100 kg de bois, ${BIN.load} kg par bac, ${DRAWER.load} et ${THIN_DRAWER.load} dans les tiroirs et ${SHELF.load} par mètre d’étagère`, `${feetLoad(l).total} kg en tout, ${feetLoad(l).mean} kg par pied ; ${feetLoad(l).worst} kg si quelqu’un monte sur un coin`],
    ['Course de chaque réglage', `${nb(Math.floor(travel.up + 1e-6))} mm vers le haut, ${nb(Math.floor(travel.down + 1e-6))} mm vers le bas`],
    ['Plateau, 20 kg entre deux renforts', `plie de ${mm(b.panel)}`],
    ['Fond, 10 kg poussés entre deux poteaux, sans compter l’étagère collée derrière', `plie de ${mm(b.back)}`],
    ['Une poutre de niveau seule, 50 kg au milieu', `plie de ${mm(b.beam)}`],
    [`Une poutre basse, sous deux bacs pleins de ${BIN.load} kg, le maximum de leur fiche`, `plie de ${mm(b.low)}`],
    ['Traverses sous l’affleureuse, 50 kg au milieu', `plient de ${mm(b.sleeper)}`],
  ])
}
const cmOf = (v: number) => `${nb(v / 10, 1)} cm`
/** Range-bois : ce qui va où. */
export const rackLevelTable = () => table(['Où', 'Quoi', 'Dessus du bras, du sol', 'Charge maximum'], [
  ...[...RACK_LEVELS].reverse().map((v) => [v.name, v.what, `environ ${nb((v.y + TALL + FOOT) / 10)} cm`, `**${v.load} kg**`]),
  ['Plancher du bas, contre les montants', `plaques de plâtre BA13, ${PLASTER.count} au plus, sur leur long chant`, '', `**${RACK_BOTTOM.plaster} kg**`],
  ['Même plancher, devant la séparation', 'panneaux sur chant, jusqu’à 160 × 80', '', `**${RACK_BOTTOM.panels} kg**`],
  ['Casier, côté mur du fond', 'chutes debout', '', `**${RACK_BOTTOM.bin} kg**`],
  ['Étagère du casier', 'petites chutes et mini-planches', '', `**${RACK_BOTTOM.small} kg**`],
])
export const rackSizeTable = (l: Layout) => {
  const [r, { soils }] = [rackLoads(l), woodRack(l)]
  const slope = Math.max(...soils) - Math.min(...soils)
  return table(['Mesure', 'Valeur'], [
    ['Longueur du meuble', cmOf(RACK_WIDTH)],
    ['Profondeur, bras du bas compris', cmOf(RACK_REACH)],
    ['Hauteur, pieds compris, là où le sol est le plus haut', cmOf(RACK_HEIGHT + FOOT)],
    ['Hauteur, là où il est le plus bas', `${cmOf(RACK_HEIGHT + FOOT + slope)}, ${cmOf(RACK_HEIGHT + 60 + slope)} pieds au plus haut`],
    ['Dessus du plancher, du sol', `${cmOf(RACK_BASE + FOOT)} au moins`],
    ['Longueur libre à côté', cmOf(RACK_FREE)],
    ['Allée jusqu’au bord des tables', cmOf(AISLE)],
    ['Bois le plus court sur les bras', cmOf(rackShortest())],
    ['Poids à vide, estimé', `${nb(r.own)} kg`],
    ['Charge totale permise', `${r.stored} kg`],
  ])
}
export const rackLoadTable = (l: Layout) => {
  const r = rackLoads(l)
  return `${table(['Niveau', 'Charge', 'Flexion du bras', 'Le bras descend de', 'Par boulon'], r.arms.map((a) => [a.level.name, `${a.level.load} kg`, `${nb(a.stress, 1)} N/mm² sur ${RACK_LIMIT.stress}`, `${nb(a.sag, 1)} mm`, `${nb(a.bolt / 9.81)} kg sur ${nb(RACK_LIMIT.bolt / 9.81)}`]))}\n\n${table(['Quoi', 'Valeur'], [
    [`Plancher sous les ${PLASTER.count} plaques de plâtre`, `descend de ${nb(r.floors.plaster, 1)} mm au milieu d’une travée`],
    ['Plancher sous les panneaux, chargé à fond', `descend de ${nb(r.floors.panels, 1)} mm`],
    ['Meuble plein, par pied', `${nb(r.mean)} kg en moyenne, ${nb(r.worst)} kg pour le plus chargé, sur ${RACK_LIMIT.foot} demandés`],
    ['Vide et pas fixé, pour le basculer en tirant en haut', `environ ${nb(r.tip)} kg seulement`],
    ['Bras pleins, ce que les lisses retiennent', `environ ${nb(r.pull)} kg en tout, plus quelqu’un qui s’accroche`],
  ])}`
}
/** Ce qui est mis au pif, d'après `GUESS`. */
export const guessTable = () => table(['À savoir', 'Valeur prise', 'Ce que ça change'], [
  ['Matière du mur d’en face', 'plein : béton ou parpaing', 'Les fixations : à choisir une fois le mur connu. Sur du placo seul, ça ne tient pas'],
  ['Le mur du fond, contre lequel il est calé', `celui de ${GUESS.end}, vu de l’établi ; le côté libre est vers la porte`, 'Tout le meuble se retourne si c’est l’autre'],
  ['Table de ping-pong, pliée', `${PINGPONG.long / 10} cm de long, ${PINGPONG.high / 10} de haut`, 'La place entre le range-bois et le mur du fond, donc celle qui reste côté porte'],
  ['Échelle emboîtée', `pied évasé de ${LADDER.base / 10} cm, ${LADDER.wide / 10} ailleurs, ${LADDER.thick / 10} d’épaisseur, ${LADDER.kg} kg`, 'Sa place sur le mur du fond, et l’épaisseur qui passe derrière la table'],
  ['Store de 4 m', `${AWNING.kg} kg`, 'La charge des bras du haut'],
  ['Table de ping-pong : épaisseur des plateaux relevés', `${PINGPONG.top / 10} cm, au milieu du pied`, 'L’échelle passe derrière eux'],
  ['Plaques de BA13 : taille', `${PLASTER.length / 10} × ${PLASTER.width / 10} cm, ${nb(PLASTER.thick, 1)} mm`, 'La hauteur des bras, et le nombre de cadres devant lesquels elles passent'],
  ['Plaques de BA13 : poids d’une', `${PLASTER.kg} kg`, 'La charge des pieds et du plancher'],
])
/** Ses mesures, prises rapidement. */
export const measuredTable = () => table(['Mesuré rapidement', 'Valeur'], [
  ['Entre le mur derrière l’établi et celui d’en face', cmOf(MEASURED.between)],
  ['Longueur disponible pour le range-bois', cmOf(MEASURED.long)],
  ['Plafond, au plus bas', cmOf(MEASURED.ceiling)],
])
