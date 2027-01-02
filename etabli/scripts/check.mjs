// Contrôle l'établi : bois, tiges, places, machines et textes, aux tailles de `START`.
import { readdirSync, readFileSync } from 'node:fs'
import * as THREE from 'three'

const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.Path2D ??= class {}
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
const { BATTEN, DRILL_BED, KERF, MDF, PANEL, PROP, BACK, BACK_POST, BACK_GAP, BOLT, KEY, BIN, BITE, DRAWER, FOOT, LAMP, layout, NUT, POCKET, ROOM, ROUTER_GAP, SEPARATOR, SHELF, solidsOf, SOCKETS, START, TALL, THIN, TIE_DEEP, TRAY, VACUUM, WALL_GAP, WASHER } = await import('../src/calc/layout.ts')
const { packSheets } = await import('../src/calc/cuts.ts')
const { APRON, DRILL, PLANER, ROUTER, ROUTER_FOOT, SAW, SKID, SLEEPER, machines, skids } = await import('../src/calc/machines.ts')
const { separatorParts } = await import('../src/calc/separator.ts')
const { AISLE, FAR_WALL, GUESS, DOOR, RACK_DEPTH, rackSolids, RACK_GAP, ladderBox, LATCH, MEASURED, PINGPONG, pingpongBoxes, PLASTER, plasterSpan, RACK_BASE, RACK_BOTTOM, RACK_FREE, RACK_HEIGHT, RACK_LEVELS, RACK_LIMIT, RACK_PANEL, RACK_REACH, RACK_TOP, RACK_WIDTH, rackLoads, rackSamples, sampleSide, rackShortest, toWorld, woodRack } = await import('../src/calc/wood-rack.ts')
const { BAR, bars, battenList, bending, boards, feetLoad, STRIP, strips, cutList, plates, rackParts, SHEET, shelfParts, boardParts, drawerParts, mdfParts, mdfSheets, PLY_TRIES, plySheets, sheetParts, SPARE, travel } = await import('../src/calc/summary.ts')
const { createMachine, PARTS } = await import('../src/machine.ts')
const { readModules, takeFrom } = await import('#lib/cad/read')
const { createRouterTable } = await import('../src/router.ts')
const glb = readFileSync(new URL('../../lib/cad/modules.glb', import.meta.url))
const router = createRouterTable(takeFrom(await readModules(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength))))

let bad = 0
const bag = {}
const say = (kind, text) => (bag[kind] ??= new Set()).add(text)
const near = (a, b) => Math.abs(a - b) < 1e-6
const overlap = (a, b, gap = 0.01) => [0, 1, 2].every((i) => Math.min(a.to[i], b.to[i]) - Math.max(a.from[i], b.from[i]) > gap)
const slab = (b, r, s, e) => {
  const axis = b.dir.findIndex((v) => v)
  const [from, to] = [b.at.map((v) => v - r), b.at.map((v) => v + r)]
  const ends = [b.at[axis] + b.dir[axis] * s, b.at[axis] + b.dir[axis] * e]
  ;[from[axis], to[axis]] = [Math.min(...ends), Math.max(...ends)]
  return { from, to }
}
/** Tige, puis ses bouts : logements, ou écrous à l'air libre. */
const solids = (b) => {
  const one = WASHER + NUT
  const rod = { what: 'tige', ...slab(b, 4, -b.over, b.length - b.over) }
  if (b.sunk) return [rod, { what: 'logement', ...slab(b, POCKET.radius, -b.sunk, 0) }, { what: 'logement', ...slab(b, POCKET.radius, b.grip, b.grip + b.sunk) }]
  return [rod, { what: 'tête', ...slab(b, 8.4, -one - NUT, 0) }, { what: 'contre-écrou', ...slab(b, 8.4, b.grip - one, b.grip) }]
}
const cases = [START]
for (const s of cases) {
  const l = layout(s)
  const at = `${s.height}/${s.depth}/${s.bay}`
  l.pieces.forEach((a, i) => {
    if (a.to.some((v, k) => v - a.from[k] < 1)) say('bois', `${a.mark} ${a.name} vide (${at})`)
    for (const b of l.pieces.slice(i + 1)) if (overlap(a, b)) say('bois', `${a.mark} ${a.name} dans ${b.mark} ${b.name} (${at})`)
    if (a.from[0] < l.left - 1e-6 || a.to[0] > l.right + 1e-6 || a.to[2] > 1e-6 || a.from[2] < -s.depth - (a.part === 'plateaux' || a.part === 'traverses' ? 0 : 79) - 1e-6) say('bois', `${a.mark} dépasse des tables (${at})`)
  })
  const parts = l.bolts.map(solids)
  l.bolts.forEach((b, i) => {
    for (const p of parts[i]) for (const w of l.pieces) if (overlap(p, w) && !(b.through.includes(w) && ['tige', 'logement'].includes(p.what))) say('tiges', `${p.what} dans ${w.mark} ${w.name} (${at})`)
    for (const w of b.through) {
      if (!overlap(parts[i][0], w)) say('tiges', `à côté de ${w.mark} (${at})`)
      for (const k of [0, 1, 2]) if (!b.dir[k] && Math.min(b.at[k] - w.from[k], w.to[k] - b.at[k]) < 12) say('tiges', `au bord de ${w.mark} (${at})`)
    }
    for (let j = i + 1; j < parts.length; j++) for (const p of parts[i]) for (const q of parts[j]) if (overlap(p, q)) say('tiges', `deux se croisent : ${b.through.map((w) => w.mark)} et ${l.bolts[j].through.map((w) => w.mark)} (${at})`)
    const past = b.length - b.over - b.grip
    if (b.sunk ? past < WASHER + NUT + 1 || past > b.sunk : past < KEY + BITE) say('tiges', `mauvaise longueur, ${past} mm (${at})`)
    // la visseuse passe droit sous chaque réglage
    // tête noyée, et l'écrou tombe sur le bout fileté
    if (b.sunk && (WASHER + BOLT.head > b.sunk || b.over + b.grip + WASHER < b.length - BOLT.thread)) say('tiges', `tête ou filetage (${at})`)
    if (!b.sunk) {
      const [x, y, z] = b.at
      for (const [r, a, e] of [[10, y - 100, y - 16], [28, y - (b.through[0].name === 'Glissière' ? 230 : 300), y - 100]]) for (const w of l.pieces) if (overlap({ from: [x - r, a, z - r], to: [x + r, e, z + r] }, w)) say('visseuse', `${w.mark} ${w.name} gêne sous ${b.through[0].mark} (${at})`)
    }
  })
  for (const t of l.pieces.filter((p) => p.part === 'traverses' || p.name === 'Glissière')) if (l.bolts.filter((b) => b.use === 'Niveau' && b.through[0] === t).length !== 2) say('niveau', `${t.mark} sans ses deux points (${at})`)
  for (const p of l.pieces.filter((q) => q.part === 'plateaux')) if (l.pieces.filter((t) => t.part === 'traverses' && t.from[0] >= p.from[0] - 1e-6 && t.to[0] <= p.to[0] + 1e-6).length < 2) say('niveau', `${p.name} : moins de deux traverses (${at})`)
  // renforts des plateaux, sauf celui du milieu : deux lambourdes entre deux traverses, d'une face à l'autre, sans rien toucher d'autre ; décalées d'une travée à l'autre pour la vis
  if (l.pieces.filter((p) => p.part === 'plateaux').some((t) => l.stays.filter((k) => k.from[0] > t.from[0] && k.to[0] < t.to[0]).length !== (t.name === 'Plateau milieu' ? 0 : t.hole ? 8 : 4))) say('niveau', 'renforts de plateau manquants')
  for (const k of l.stays) {
    if (l.pieces.filter((p) => p.part === 'traverses' && (near(p.to[0], k.from[0]) || near(p.from[0], k.to[0]))).length !== 2) say('niveau', 'renfort de plateau sans ses deux traverses')
    for (const p of l.pieces) if (overlap(k, p)) say('niveau', `renfort de plateau dans ${p.mark} ${p.name}`)
    for (const c of l.chests) for (const q of [...c.cheeks, ...c.box]) if (overlap(k, q, -5)) say('niveau', `renfort de plateau contre ${q.what}`)
    for (const b of l.bolts) for (const q of solids(b)) if (overlap(k, q, -1)) say('niveau', 'renfort de plateau contre une tige')
    for (const o of l.stays) if (o !== k && Math.abs(o.from[0] - k.to[0] - THIN) < 1 && Math.abs(o.from[2] + o.to[2] - k.from[2] - k.to[2]) / 2 < Math.max(o.to[2] - o.from[2], k.to[2] - k.from[2]) / 2 + 8 - 1e-6) say('niveau', 'pas la place de visser un renfort')
  }
  // chaque file de poteaux tient par une poutre haute et une basse dans les deux sens, sauf le coin de devant à droite : rien en bas devant la raboteuse rangée
  for (const p of l.posts) if (l.crossings.filter((c) => c.post === p).length < (p.from[0] === l.right - THIN && p.name === 'Poteau de devant' ? 3 : 4)) say('châssis', `${p.mark} mal tenu (${at})`)

  // ---- fond : plat, continu de chaque côté du centre, ouvert derrière la scie, prises au-dessus des planches ----
  const boardsBack = l.pieces.filter((p) => p.name === 'Fond')
  const ups = l.posts.filter((p) => p.name === 'Poteau du fond')
  if (ups.length !== l.posts.length / 2 || ups.some((p) => Math.abs(p.from[1] - FOOT - l.ground((p.from[0] + p.to[0]) / 2)) > 0.6 || !near(p.to[1], BACK_POST))) say('fond', `poteaux pas d’un seul tenant (${at})`)
  for (const p of l.pieces.filter((q) => q.part === 'plateaux')) if (!near(p.to[2] - p.from[2], 600) || !near(p.from[2], -s.depth + BACK_GAP)) say('fond', `plateau sans son jour (${at})`)
  if (boardsBack.some((p) => !near(p.to[2], -s.depth))) say('fond', `pas plat (${at})`)
  for (const p of boardsBack) {
    if (ups.filter((u) => near(u.to[2], p.from[2]) && Math.min(u.to[0], p.to[0]) - Math.max(u.from[0], p.from[0]) > 25).length < 2 || p.to[0] - p.from[0] > MDF.length || ![p.from[0], p.to[0]].every((x) => ups.some((u) => x >= u.from[0] - 1e-6 && x <= u.to[0] + 1e-6)) || 2 * (p.to[1] - p.from[1]) + KERF > MDF.width) say('fond', `panneau sans ses poteaux, ou trop grand pour le MDF (${at})`)
    if (p.from[0] < s.bay / 2 - 1e-6 && p.to[0] > -s.bay / 2 + 1e-6) say('fond', `ferme la place du centre (${at})`)
  }
  // l'étagère : continue de chaque côté du centre, rien derrière la scie, posée sur les poteaux sans dépasser derrière eux, sa bande debout dessus, joints décalés ; le bord du fond laisse la place de la pince des lampes
  const [shelves, plate] = ['Étagère', 'Plaque arrière'].map((n) => l.pieces.filter((p) => p.name === n))
  if (LAMP.front > 60 || SHELF.lip < LAMP.clamp + 10) say('fond', 'pas la place de la pince des lampes')
  for (const run of [shelves, plate]) if (!near(run[0].from[0], l.left) || !near(run.at(-1).to[0], l.right) || run.filter((p, i) => i && !near(p.from[0], run[i - 1].to[0])).length !== 1 || run.some((p) => (p.from[0] < s.bay / 2 - 1e-6 && p.to[0] > -s.bay / 2 + 1e-6) || p.to[0] - p.from[0] > SHELF.piece + 1e-6)) say('fond', 'étagère avec un trou, ou morceau trop long')
  for (const p of shelves) if (ups.filter((u) => near(u.to[1], p.from[1]) && Math.min(u.to[0], p.to[0]) - Math.max(u.from[0], p.from[0]) > 25).length < 2 || !near(p.to[2], boardsBack[0].from[2]) || p.from[2] < ups[0].from[2] - 1e-6) say('fond', 'étagère mal posée')
  for (const p of plate) if (p.to[1] < boardsBack[0].to[1] + 20 || !near(p.from[1], shelves[0].to[1]) || !near(p.from[2], ups[0].from[2])) say('fond', 'plaque arrière mal posée')
  const ends = l.pieces.filter((p) => p.name === 'Bout de l’étagère')
  if (ends.length !== 1 || !near(ends[0].from[0], l.left) || ends.some((p) => !near(p.from[1], shelves[0].to[1]) || !near(p.from[2], plate[0].to[2]) || !near(p.to[2], boardsBack[0].from[2]) || !near(p.to[1], boardsBack[0].to[1]) || l.pieces.some((q) => q !== p && overlap(p, q)))) say('fond', 'bouts de l’étagère mal posés')
  if (shelves.some((p) => plate.some((q) => ![l.left, s.bay / 2].some((x) => near(p.from[0], x) || near(q.from[0], x)) && Math.abs(p.from[0] - q.from[0]) < 150))) say('fond', 'joints de l’étagère et de sa bande trop proches')
  // les prises, devant, sous les plateaux : rien sur le fond, aucune dans un bois, et rien ne dépasse du bord des tables
  if (l.outlets.length !== 5 || l.outlets.some((o, i) => o.main !== !i || (i && o.x < l.outlets[i - 1].x))) say('prises', 'il en faut quatre, l’interrupteur général tout à gauche')
  l.outlets.forEach((a, i) => {
    if (a.to[2] > 0) say('prises', 'une prise dépasse du bord des tables')
    if (!near(a.from[2], a.stay.to[2]) || a.from[0] < a.stay.from[0] - 1e-6 || a.to[0] > a.stay.to[0] + 1e-6) say('prises', 'une prise sans son renfort')
    for (const q of [...l.pieces, ...l.stays, ...l.rails, ...l.chests.flatMap((c) => [...c.cheeks, ...c.box]), ...l.outlets.slice(i + 1)]) if (overlap(a, q)) say('prises', `prise dans ${q.mark || q.what || q.name}`)
    for (const b of l.bolts) for (const q of solids(b)) if (overlap(a, q)) say('prises', 'prise contre un boulon')
  })
  // à droite de la scie, contre V9 ; toutes au même niveau, à la demande de l'utilisateur, à côté des planches des tuyaux
  if (!near(l.outlets[4].to[0], l.pieces.find((p) => p.mark === 'V15').from[0] - 1)) say('prises', 'la prise tout à droite n’est pas contre V15')
  if (!near(l.outlets[3].from[0], l.pieces.find((p) => p.mark === 'V9').to[0] + 1)) say('prises', 'la prise à droite de la scie n’est pas contre V9')
  {
    const { backers, twins } = await import('../src/calc/hoses.ts')
    for (const o of l.outlets) for (const q of [...twins(l), ...backers(l)]) if (overlap(o, q)) say('prises', `prise dans ${q.what || q.name}`)
    if (l.outlets.slice(1).some((o) => !near(o.from[1], l.outlets[1].from[1]))) say('prises', 'les quatre prises ne sont pas au même niveau')
  }
  // un trou par câble dans la poutre de niveau, avec 2 cm de bois au-dessus et au-dessous
  if (l.pierced.length !== 5 || l.pierced.some((q) => SOCKETS.lane + SOCKETS.hole > q.stay.to[1] - 20 || SOCKETS.lane - SOCKETS.hole < q.stay.from[1] + 20)) say('prises', 'poutre mal percée pour un câble')
  // chaque lampe est pincée sur un panneau, loin des poteaux et des prises
  if (l.lamps.length !== 3) say('fond', 'il faut trois lampes')
  for (const { x } of l.lamps) {
    if (!boardsBack.some((p) => x - 30 > p.from[0] && x + 30 < p.to[0])) say('fond', `lampe hors d’un panneau (${at})`)
    if (l.posts.some((p) => x + 30 > p.from[0] && x - 30 < p.to[0])) say('fond', `lampe sur un poteau (${at})`)
  }
  // une longue planche, contre le guide de la scie ou sortant de la raboteuse, passe devant la colonne de la perceuse et sous son mandrin
  if (DRILL.chuck < PLANER.pass[1] || DRILL.column + 25 > Math.min(SAW.fence, PLANER.center - PLANER.pass[0] / 2)) say('machines', 'la perceuse barre la longue planche')
  if (BACK.below < 20) say('fond', 'jour sous le fond')

  // ---- bacs : posés sur leur tablette, ils se tirent sans rien toucher et se soulèvent un peu ----
  if (l.bins.length !== 3) say('bacs', 'il en faut trois')
  l.bins.forEach(({ at: [x, y, z], high }, i) => {
    if (l.bins.some(({ at: [o] }, j) => j !== i && Math.abs(x - o) < BIN.wide + 3)) say('bacs', 'les deux rebords se touchent')
    const way = { from: [x - BIN.wide / 2 - 5, y + 0.1, z - BIN.long / 2 + 0.1], to: [x + BIN.wide / 2 + 5, y + high + 60, 700] }
    for (const p of l.pieces) if (overlap(way, p)) say('bacs', `bac ${i} touche ${p.mark} ${p.name} (${at})`)
    if (z + BIN.long / 2 > 0) say('bacs', 'dépasse devant')
    // sous une machine : 25 mm libres sous son cadre, et la place de le sortir
    for (const m of machines()) for (const k of m.blocks) if (overlap({ from: [k.from[0] + l.bays[m.bay].x, k.from[1] - 25, k.from[2]], to: [k.to[0] + l.bays[m.bay].x, k.to[1], k.to[2] + 700] }, { from: [x - BIN.wide / 2 - 5, y, z - BIN.long / 2], to: [x + BIN.wide / 2 + 5, y + high, z + BIN.long / 2] })) say('bacs', `bac ${i} trop près de ${k.what}`)
  })
  // ---- caisse à copeaux : vissée sur les deux poutres du centre ; et les cadres glissent au-dessus de ses coudes ----
  {
    const { separatorBox, HOOP, HOOP_LONG, SLOTS, SWIRL, WING } = await import('../src/calc/separator.ts')
    const { from, to } = l.separator
    const crate = separatorBox(l)
    const under = l.pieces.filter((p) => p.name === 'Poutre de liaison du centre' && near(p.to[1], from[1]))
    if (under.length !== 2 || under.some((p) => p.from[0] > from[0] || p.to[0] < to[0] || p.from[2] < from[2] || p.to[2] > to[2])) say('caisse à copeaux', 'pas posée sur les deux poutres')
    const wood = [...crate.walls, crate.lid, ...crate.frame, crate.door, { ...crate.bin, what: 'bac à copeaux' }]
    wood.forEach((a, i) => wood.slice(i + 1).forEach((b) => overlap(a, b) && say('caisse à copeaux', `${a.what} dans ${b.what}`)))
    if (crate.door.to[2] + WING.head > 0) say('caisse à copeaux', 'plaque ou vis papillon devant les tables')
    // la vis traverse la plaque et prend tout le fût de l'écrou, sans dépasser derrière ; elle passe au-dessus du cadre
    if (WING.long - 1.6 < 2 * PANEL - 3 || WING.long - 1.6 > 2 * PANEL + 1) say('caisse à copeaux', 'vis papillon trop courte ou trop longue')
    for (const [x, y] of crate.wings) if (y - 12 < crate.frame[3].to[1] || y + 12 > crate.under || Math.abs(x - crate.middle[0]) + 12 > (to[0] - from[0]) / 2 - PANEL) say('caisse à copeaux', 'écrou à griffes sans place')
    const top = to[1] + SWIRL.elbow.up + SWIRL.elbow.radius
    // la caisse, puis ce qui dépasse dessus : les deux coudes
    const pipes = [crate.middle[0] - SWIRL.elbow.radius, crate.middle[0] + SWIRL.elbow.reach + 30]
    const way = { from: [from[0], from[1] + 0.1, from[2]], to: [to[0], crate.lid.to[1] + 10, 700] }
    const over = { from: [pipes[0], to[1], from[2]], to: [pipes[1], top + 10, 700] }
    for (const p of l.pieces) if (overlap(way, p) || overlap(over, p)) say('caisse à copeaux', `touche ${p.mark} ${p.name}`)
    for (const m of machines().filter((q) => q.bay === 0)) for (const k of m.blocks) if (overlap({ from: [k.from[0], k.from[1] - 20, k.from[2] - 700], to: [k.to[0], k.to[1], k.to[2] + 700] }, { from: way.from, to: [to[0], crate.lid.to[1], 0] }) || overlap({ from: [k.from[0], k.from[1] - 20, k.from[2] - 700], to: [k.to[0], k.to[1], k.to[2] + 700] }, { from: over.from, to: [pipes[1], top, 0] })) say('caisse à copeaux', `trop près de ${k.what}`)
    // l'anneau tient dans la caisse ; les tasseaux du couvercle y entrent sans le toucher
    if (2 * SWIRL.radius > Math.min(to[0] - from[0], to[2] - from[2]) - 2 * PANEL - 5 || Math.hypot(50, SWIRL.inlet + 25) + 5 > SWIRL.radius - SWIRL.ring || SWIRL.radius > 148 || SWIRL.gap < 70) say('caisse à copeaux', 'anneau ou arrivée hors de la caisse')
    // la plaque percée tient entre les parois, et le tour plié fait le rond
    if (HOOP.plate[0] > to[0] - from[0] - 2 * PANEL || HOOP.plate[1] > to[2] - from[2] - 2 * PANEL || Math.min(...HOOP.plate) / 2 - SWIRL.radius < 6) say('caisse à copeaux', 'plaque percée trop grande ou trop fine')
    if (Math.abs(HOOP.pieces * HOOP_LONG - 2 * Math.PI * (SWIRL.radius - 1.5)) > 3) say('caisse à copeaux', 'tour trop court ou trop long')
    if (!HOOP.joints.includes(SWIRL.slot.bridge.at) || SLOTS.some(([a, b]) => b - a < 60)) say('caisse à copeaux', 'languette du déflecteur ailleurs que sous le raccord libre')
    // le plein du déflecteur dépasse les deux raccords d'un morceau, d'au moins 3 cm chacun
    const past = HOOP.joints.map((a) => (a - SWIRL.slot.start - SWIRL.slot.angle + 720) % 360).filter((a) => a < 360 - SWIRL.slot.angle).flatMap((a) => [a, 360 - SWIRL.slot.angle - a])
    if (past.length !== 4 || Math.min(...past) * (Math.PI / 180) * SWIRL.radius < 30) say('caisse à copeaux', 'le déflecteur ne prend pas les trois morceaux du tour')
    // le bac : tout ce qui tombe de la fente y tombe, il passe sous le déflecteur, et se tire sans rien toucher
    const r = SWIRL.radius
    const { bin, door } = crate
    // ses parois sont en retrait de son bord, supposées
    if (bin.from[0] + 20 > crate.middle[0] - r || bin.from[2] + 20 > crate.middle[1] - r || bin.to[2] - 20 < crate.middle[1] + r) say('caisse à copeaux', 'des copeaux tombent à côté du bac')
    // le cadre va des parois jusqu'au-dessus du bac, à 2 mm de lui, sans boucher la fente
    const hole = [crate.frame[0].to[0], crate.frame[1].from[0], crate.frame[2].to[2], crate.frame[3].from[2]]
    if (hole[0] < bin.from[0] + 25 || hole[1] > bin.to[0] - 25 || hole[2] < bin.from[2] + 25 || hole[3] > bin.to[2] - 25 || !near(crate.frame[0].from[1] - bin.to[1], 2)) say('caisse à copeaux', 'des copeaux passent à côté du bac')
    if (hole[0] > crate.middle[0] - r || hole[1] < crate.middle[0] + r || hole[2] > crate.middle[1] - r || hole[3] < crate.middle[1] + r) say('caisse à copeaux', 'cadre sous la fente')
    // 1 cm suffit : on le vide aux trois quarts
    if (bin.to[1] > crate.floor - 9) say('caisse à copeaux', 'bac contre le déflecteur')
    for (const k of [...crate.walls, ...l.pieces, ...l.rails]) if (overlap({ from: bin.from, to: [bin.to[0], bin.to[1], 700] }, k)) say('caisse à copeaux', `bac bloqué par ${k.what ?? k.mark}`)
    // les tuyaux ont la place de reculer, embouts sortis de leurs manchons, avant de toucher la glissière
    const { DROP } = await import('../src/calc/separator.ts')
    const { HOSE, PLUG } = await import('../src/calc/hoses.ts')
    const slide = Math.min(...l.pieces.filter((p) => p.from[0] > to[0] && p.from[1] < to[1] + SWIRL.elbow.up + HOSE.radius && p.to[1] > to[1] && p.from[0] < 420).map((p) => p.from[0]))
    if (slide - DROP - HOSE.radius < PLUG.long - PLUG.out + 1) say('caisse à copeaux', 'pas la place de débrancher les tuyaux')
    // la plaque couvre tout le devant, et le fond ne retient pas le bac
    if (![0, 1].every((i) => near(door.from[i], from[i]) && near(door.to[i], to[i])) || !near(door.from[2], to[2]) || !near(from[1] + PANEL, bin.from[1])) say('caisse à copeaux', 'plaque de devant trop petite')
  }
  // chacun pose sur ses deux rails, eux sur les deux poutres, et la butée touche son dos ; tiré, son milieu reste derrière le bout des rails
  for (const { rails, bins } of l.racks) {
    const [, y0, z0] = bins[0].at
    const named = (what) => rails.filter((r) => r.what.startsWith(what)).sort((a, b) => a.from[0] - b.from[0])
    const [flats, guides, stops] = [named('Rail'), named('Guide'), named('Butée')]
    if (guides.length !== bins.length + 1 || bins.map((_, i) => i).some((i) => !near(guides[i + 1].from[0] - guides[i].to[0], BIN.foot + 2))) say('bacs', 'pas 2 mm de jeu entre les guides')
    const lying = [...flats, ...guides]
    const under = l.pieces.filter((p) => /^Poutre (basse|de liaison)/.test(p.name) && near(p.to[1], flats[0].from[1]) && p.from[0] < flats[0].from[0] && p.to[0] > flats[0].to[0])
    if (under.length !== 2 || under.some((p) => lying.some((r) => r.from[0] < p.from[0] || r.to[0] > p.to[0] || Math.min(p.to[2], r.to[2]) - Math.max(p.from[2], r.from[2]) < 50))) say('bacs', 'rails pas posés sur les deux poutres')
    for (const { at: [x] } of bins) if (flats.filter((r) => near(r.to[1], y0) && Math.abs((r.from[0] + r.to[0]) / 2 - x) < BIN.wide / 2).length !== 2) say('bacs', 'bac sans ses deux rails')
    if (z0 + BIN.out > flats[0].to[2] - 20) say('bacs', 'un bac tiré bascule')
    if (stops.length !== 1 || !near(stops[0].to[2], z0 - BIN.long / 2) || stops[0].to[1] < y0 + 30) say('bacs', 'butée mal placée')
    if (flats.some((r) => !near(r.to[1], stops[0].from[1]) || !near(r.from[2], stops[0].from[2]))) say('bacs', 'butée pas posée sur les rails')
    for (const r of rails) {
      for (const p of l.pieces) if (overlap(r, p)) say('bacs', `${r.what} dans ${p.mark} ${p.name}`)
      for (const o of rails) if (o !== r && overlap(r, o)) say('bacs', `${r.what} dans ${o.what}`)
    }
  }
  // ---- tiroirs : ils s'ouvrent en entier sans rien toucher, bacs dessous compris ; rien ne se croise dans la caisse ----
  if (l.chests.length !== 2) say('tiroirs', 'il en faut deux')
  l.chests.forEach((c, i) => {
    // deux tiroirs voisins ne se touchent pas, et une joue ne cache aucun écrou noyé
    for (const o of l.chests.slice(i + 1)) for (const a of [...c.cheeks, ...c.box]) for (const b of [...o.cheeks, ...o.box]) if (overlap(a, b, -1)) say('tiroirs', `${a.what} touche ${b.what} d’un autre tiroir`)
    for (const k of c.cheeks) for (const b of l.bolts.filter((q) => q.sunk && q.dir[0])) for (const x of [b.at[0] - b.dir[0] * b.sunk, b.at[0] + b.dir[0] * (b.grip + b.sunk)]) if (Math.abs(x - k.from[0]) < 1 || Math.abs(x - k.to[0]) < 1) if (b.at[1] + POCKET.radius > k.from[1] && b.at[1] - POCKET.radius < k.to[1] && b.at[2] + POCKET.radius > k.from[2] && b.at[2] - POCKET.radius < k.to[2]) say('tiroirs', `joue du tiroir ${i} sur un écrou`)
  })
  l.chests.forEach((c, i) => {
    const fixed = [...c.cheeks, ...c.slides[0]]
    const moving = [...c.box, ...c.slides[2]]
    const all = [...c.cheeks, ...c.slides.flat(), ...c.box]
    all.forEach((a, n) => all.slice(n + 1).forEach((b) => overlap(a, b) && say('tiroirs', `${a.what} dans ${b.what}`)))
    for (const k of moving) {
      const way = { from: k.from, to: [k.to[0], k.to[1], k.to[2] + DRAWER.slide.long] }
      for (const p of l.pieces) if (overlap(way, p)) say('tiroirs', `${k.what} touche ${p.mark} ${p.name}`)
      for (const f of fixed) if (overlap(way, f)) say('tiroirs', `${k.what} frotte sur ${f.what}`)
      for (const { at: [x, y, z], high } of l.bins) if (overlap(way, { from: [x - BIN.wide / 2, y, z - BIN.long / 2], to: [x + BIN.wide / 2, y + high + 10, z + BIN.long / 2 + 700] })) say('tiroirs', `${k.what} touche un bac`)
    }
    for (const k of c.cheeks) {
      for (const p of l.pieces) if (overlap(k, p)) say('tiroirs', `joue dans ${p.mark} ${p.name}`)
      const posts = l.posts.filter((p) => (near(p.to[0], k.from[0]) || near(p.from[0], k.to[0])) && Math.min(p.to[2], k.to[2]) - Math.max(p.from[2], k.from[2]) > 45)
      if (posts.length !== 2) say('tiroirs', `joue du tiroir ${i} sans ses deux poteaux`)
    }
    // une seule épaisseur devant : la façade touche les côtés et le dessous
    const door = c.box.find((k) => k.what.includes('façade'))
    if (c.box.filter((k) => !k.batten).length !== 5 || c.box.filter((k) => !k.batten && near(k.to[2], door.from[2])).length !== 3) say('tiroirs', 'devant pas d’une seule épaisseur')
    if (c.box.some((k) => Boolean(k.mdf) === k.what.includes('façade'))) say('tiroirs', 'façade en contreplaqué, le reste en MDF')
    // les renforts : collés sous le dessous, jamais plus bas que les côtés
    const deck = c.box.find((k) => k.what === 'Tiroir, dessous')
    if (c.box.filter((k) => k.batten).length !== 5 || c.box.filter((k) => k.batten).some((k) => !near(k.to[1], deck.from[1]) || !near(k.from[1], c.box[0].from[1]) || !near(k.to[1] - k.from[1], DRAWER.rib.thick))) say('tiroirs', 'renforts mal placés')
    if (!near(Math.max(...c.box.map((k) => k.to[2])), l.posts[0].to[2])) say('tiroirs', 'façade pas à fleur des poteaux')
    if (c.box[0].to[2] - c.box[0].from[2] < DRAWER.slide.long) say('tiroirs', 'plus court que ses coulisses')
  })
  // ---- aspirateur : il entre et sort en roulant, avec au moins 5 mm partout ----
  {
    const [x, w, y] = [l.vacuum, VACUUM.width / 2 + 5, l.ground(l.vacuum) - 4]
    const way = { from: [x - w, y, -VACUUM.front - VACUUM.depth - 5], to: [x + w, y + VACUUM.height + 13, 700] }
    for (const p of l.pieces) if (overlap(way, p)) say('aspirateur', `touche ${p.mark} ${p.name} (${at})`)
  }

  // ---- places : les cadres glissent vers soi sans rien toucher ----
  l.bays.forEach((bay, i) => {
    if (i === 2) return // la perceuse est fixe, dans le plateau
    const rails = l.pieces.filter((p) => p.name === 'Glissière' && p.from[0] >= bay.x - bay.wide / 2 - 1e-6 && p.to[0] <= bay.x + bay.wide / 2 + 1e-6)
    const slide = i ? l.slide : -TRAY.centre
    if (rails.length !== 2 || rails.some((r) => !near(r.to[1], slide))) say('places', `place ${i} sans ses deux glissières (${at})`)
    if (!near(l.slide + TRAY.thick, -TRAY.drop)) say('places', `glissières à la mauvaise hauteur (${at})`)
    for (const m of machines()) {
      if (m.bay !== i) continue
      // chaque pied et chaque montant pose sur une traverse, ou droit sur une glissière
      {
        const on = (k, q, shift) => Math.min(q.to[0], k.to[0] + shift) - Math.max(q.from[0], k.from[0] + shift) > Math.min(23, k.to[0] - k.from[0] - 1) && Math.min(q.to[2], k.to[2]) - Math.max(q.from[2], k.from[2]) > k.to[2] - k.from[2] - 1
        const under = m.blocks.filter((k) => k.what === 'Traverse sous les pieds')
        if (under.some((k) => !near(k.from[1], slide) || rails.some((r) => Math.min(k.to[0] + bay.x, r.to[0]) - Math.max(k.from[0] + bay.x, r.from[0]) < 50))) say('places', `${m.label} : traverses mal posées`)
        for (const k of under) for (const x of [-SLEEPER.screw, SLEEPER.screw]) if (!rails.some((r) => bay.x + x - 10 > r.from[0] && bay.x + x + 10 < r.to[0]) || m.blocks.some((q) => near(q.from[1], k.to[1]) && x + 7 > q.from[0] && x - 7 < q.to[0] && q.to[2] > k.from[2] && q.from[2] < k.to[2])) say('places', `${m.label} : vis de traverse hors de la glissière, ou couverte`)
        // les patins du centre, à demeure : sur les glissières, et le cadre glisse entre eux
        if (i === 0) for (const p of skids()) {
          if (!near(p.from[1], slide) || !rails.some((r) => Math.min(p.to[0], r.to[0]) - Math.max(p.from[0], r.from[0]) > 30)) say('places', 'patin hors de sa glissière')
          for (const k of m.blocks) if (overlap({ from: k.from, to: [k.to[0], k.to[1], k.to[2] + 700] }, p)) say('places', `${k.what} dans un patin`)
          // le patin touche le cadre, à la demande de l'utilisateur
          if (!m.blocks.some((k) => near(p.from[0] > 0 ? k.to[0] : k.from[0], p.from[0] > 0 ? p.from[0] : p.to[0]))) say('places', 'patin loin du cadre')
          for (const w of l.pieces) if (overlap(p, w)) say('places', `patin dans ${w.mark}`)
        }
        const feet = m.blocks.filter((k) => /pied$|montant/.test(k.what))
        if (feet.length !== 4 || feet.some((k) => !under.some((q) => near(q.to[1], k.from[1]) && on(k, q, 0)) && !rails.some((r) => near(r.to[1], k.from[1]) && on(k, r, bay.x)))) say('places', `${m.label} : un pied dans le vide`)
      }
      if (m.wide > bay.wide) say('machines', `${m.label} trop large (${at})`)
      for (const k of m.blocks) {
        if (k.from.some((v, n) => k.to[n] - v <= 0)) say('machines', `${k.what} vide (${at})`)
        // en place, et tout le long de sa sortie
        const way = { from: [k.from[0] + bay.x, k.from[1], k.from[2]], to: [k.to[0] + bay.x, k.to[1], k.to[2] + 700] }
        for (const w of l.pieces.filter((p) => !leaves(p, l)).flatMap(solidsOf)) if (overlap(way, w)) say('machines', `${k.what} touche ${w.mark} ${w.name} (${at})`)
        if (k.from[1] < slide - 1e-6) say('machines', `${k.what} dans la glissière (${at})`)
      }
      // rien de dur au-dessus du niveau des tables hors de la place, sur le passage d'une planche
      for (const k of m.blocks) if (k.to[1] > 0.01 && k.from[1] < 40 && Math.max(-k.from[0], k.to[0]) > bay.wide / 2) say('machines', `${k.what} barre le passage (${at})`)
    }
  })
  // ---- listes ----
  if (bars(l).flat().length !== l.pieces.filter((p) => p.mark).length + 7 + woodRack(l).pieces.filter((p) => p.stock === 'chevron').length || cutList(l).some((r) => r.length + BAR.extra > BAR.length)) say('listes', `chevrons (${at})`)
  if (mdfSheets(l).flat().length !== mdfParts(l).length + drawerParts(l).length + shelfParts(l).length + boardParts(l).length + separatorParts(l).length + rackParts(l).length + 6 || mdfSheets(l).some((s) => s.some((p, i) => s.slice(i + 1).some((q) => p.x < q.x + q.w + KERF - 1e-6 && q.x < p.x + p.w + KERF - 1e-6 && p.y < q.y + q.h + KERF - 1e-6 && q.y < p.y + p.h + KERF - 1e-6))) || mdfSheets(l).flat().some((p) => p.x + p.w > MDF.length + 1e-6 || p.y + p.h > MDF.width + 1e-6)) say('listes', `MDF (${at})`)
  if (plates(l).flat().length !== boards(l).reduce((n, r) => n + r.count, 0) || [SHEET].some((sheet) => plySheets(l).some((s) => s.some((p, i) => p.x + p.w > sheet.length + 1e-6 || p.y + p.h > sheet.width + 1e-6 || s.slice(i + 1).some((q) => p.x < q.x + q.w + SHEET.cut - 1e-6 && q.x < p.x + p.w + SHEET.cut - 1e-6 && p.y < q.y + q.h + SHEET.cut - 1e-6 && q.y < p.y + p.h + SHEET.cut - 1e-6))))) say('listes', `plaques (${at})`)
}
// ceux qui ont une erreur sans être dans la liste sortent aussi : aucun ne doit se taire
for (const kind of new Set(['bois', 'tiges', 'visseuse', 'niveau', 'châssis', 'fond', 'aspirateur', 'bacs', 'caisse à copeaux', 'tiroirs', 'places', 'machines', 'listes', ...Object.keys(bag)])) {
  const list = [...(bag[kind] ?? [])]
  if (list.length) bad++
  console[list.length ? 'error' : 'log'](`${list.length ? 'ECHEC' : 'ok   '} ${kind}${list.length ? ` (${list.length}) : ${list.slice(0, 5).join(' ; ')}` : ''}`)
}
const verify = (name, problems) => {
  if (problems.length) bad++
  console[problems.length ? 'error' : 'log'](`${problems.length ? 'ECHEC' : 'ok   '} ${name}${problems.length ? ` : ${problems.slice(0, 6).join(' ; ')}` : ''}`)
}
const l = layout(START)
const flex = bending(l)
verify('longueur de la pièce, course et flexion', [
  ...(ROOM.wall + ROOM.right === 5579 ? [] : ['longueur']),
  ...(travel.up >= 5 && travel.down >= 5 ? [] : [`course ${travel.up}/${travel.down}`]),
  ...(feetLoad(l).worst <= 200 ? [] : [`pied le plus chargé : ${feetLoad(l).worst} kg`]),
  ...Object.entries(flex).filter(([k, v]) => v > (k === 'back' ? 12 : 2.5)).map(([k, v]) => `${k} plie de ${v.toFixed(1)} mm`),
])
// ---- caissons en tasseaux : rien ne se traverse, chaque tasseau en touche au moins deux autres ----
{
  const wrong = []
  for (const m of machines()) {
    const wood = m.blocks.filter((k) => k.look === 'bois')
    wood.forEach((a, i) => {
      for (const c of wood.slice(i + 1)) if (overlap(a, c)) wrong.push(`${a.what} dans ${c.what}`)
      if (a.batten && a.what !== 'Traverse sous les pieds' && wood.filter((c) => c !== a && overlap(a, c, -0.01)).length < 2) wrong.push(`${a.what} mal tenu`)
    })
  }
  if (strips().flat().length !== battenList().reduce((n, r) => n + r.count, 0) || battenList().some((r) => r.length + STRIP.extra > STRIP.length)) wrong.push('liste')
  verify('caissons en lambourdes', wrong)
}
// ---- vis des cadres et des renforts : chacune dans du bois d'un bout à l'autre, sans en toucher une autre, et la visseuse passe ----
{
  const { access, frameScrews, holdScrews, holesIn, LATE, room, SCREW, skidScrews, stayScrews } = await import('../src/calc/screws.ts')
  const wrong = []
  // tous les 2 mm, le tour du corps de la vis est dans du bois
  const within = (s, wood) => {
    for (let d = 1; d < s.long + SCREW.sunk; d += 2) for (const i of [0, 1, 2]) for (const k of [-1, 1]) {
      if (i === s.axis) continue
      const p = s.at.map((v, n) => v + (n === s.axis ? s.dir * d : n === i ? k * SCREW.radius : 0))
      if (!wood.some((w) => p.every((v, n) => v > w.from[n] - 0.01 && v < w.to[n] + 0.01))) return false
    }
    return true
  }
  for (const m of machines()) {
    const wood = m.blocks.filter((k) => k.batten)
    const { screws, missed } = frameScrews(m.id)
    if (wood.reduce((n, k) => n + holesIn(k, screws).length, 0) !== screws.length) wrong.push(`${m.id} : tête sans son creux`)
    wrong.push(...missed.map((v) => `${v} sans vis`))
    screws.forEach((s, i) => {
      if (!within(s, wood)) wrong.push(`${m.id} : vis ${i} ressort`)
      if (screws.slice(i + 1).some((o) => overlap(room(s, SCREW.radius + 1), room(o, SCREW.radius + 1)))) wrong.push(`${m.id} : vis ${i} dans une autre`)
      if (wood.some((k) => !LATE.test(k.what) && overlap(access(s), k, 0.1))) wrong.push(`${m.id} : vis ${i} sans accès`)
    })
  }
  // celles des dessus et des glissières : dans du bois, loin des autres, et rien au-dessus de la tête
  for (const m of machines()) {
    const all = m.blocks.filter((k) => k.look === 'bois')
    const { x } = l.bays[m.bay]
    const rails = l.pieces.filter((p) => p.name === 'Glissière').map((p) => ({ from: [p.from[0] - x, p.from[1], p.from[2]], to: [p.to[0] - x, p.to[1], p.to[2]] }))
    if (m.bay === 0) rails.push(...skids())
    const [keep, glued] = [holdScrews(m.id), frameScrews(m.id).screws]
    if (m.id === 'perceuse') continue
    if (keep.length !== 4) wrong.push(`${m.id} : pas quatre vis sur l'établi`)
    const list = [...keep, ...glued]
    for (const [i, s] of keep.entries()) {
      if (!within(s, [...all, ...rails])) wrong.push(`${m.id} : vis de dessus ou de glissière ${i} hors du bois, en ${s.at.map(Math.round)}`)
      if (all.some((k) => overlap(access(s), k, 0.1))) wrong.push(`${m.id} : vis de dessus ou de glissière ${i} couverte`)
      if (list.some((o, n) => n !== i && overlap(room(s, SCREW.radius + 1), room(o, SCREW.radius + 1)))) wrong.push(`${m.id} : vis de dessus ou de glissière ${i} dans une autre`)
    }
  }
  // celles des patins : dans la glissière, loin des tiges des réglages et de celles qui retiennent les cadres
  {
    const wood = [...skids(), ...l.pieces.filter((p) => p.name === 'Glissière')]
    for (const s of skidScrews()) {
      if (!within(s, wood)) wrong.push('vis de patin hors du bois')
      if ([...holdScrews('scie'), ...holdScrews('raboteuse')].some((o) => overlap(room(s), room(o)))) wrong.push('vis de patin dans une autre')
      if (l.bolts.some((b) => overlap(room(s), { from: [b.at[0] - 7, b.at[1], b.at[2] - 7], to: [b.at[0] + 7, b.at[1] + b.length, b.at[2] + 7] }) && b.use === 'Niveau')) wrong.push('vis de patin contre un réglage')
    }
  }
  const wood = [...l.stays, ...l.pieces.filter((p) => p.name === 'Traverse')]
  for (const s of stayScrews(l)) if (!within(s, wood)) wrong.push('vis de renfort hors du bois')
  if (wood.reduce((n, k) => n + holesIn(k, stayScrews(l)).length, 0) !== stayScrews(l).length) wrong.push('renfort : tête sans son creux')
  verify('vis des lambourdes', wrong)
}
/** Ce qui s'enlève avec la planche de devant l'affleureuse, avant de la sortir : les deux cales, et sa bande. */
function leaves(p, plan) {
  const [k1, k2] = plan.pieces.filter((q) => q.part === 'cales').sort((a, b) => a.from[0] - b.from[0])
  return p.part === 'cales' || p.part === 'bandes'
}
/** Une machine seule, à sa place. */
const chosen = (id) => [0, 1, 2].map((i) => (machines().find((m) => m.id === id).bay === i ? id : null))
// ---- les machines dessinées en détail : la boîte de chaque morceau, en place et pendant la sortie ----
{
  const hits = new Set()
  // un câble fait le tour : on regarde ses points, pas sa boîte
  const wired = (q, w) => {
    const at = q.geometry.attributes.position
    for (let i = 0; i < at.count; i++) if (new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(q.matrixWorld).toArray().every((v, k) => v > w.from[k] + 0.5 && v < w.to[k] - 0.5)) return true
    return false
  }
  for (const bay of [START.bay]) {
    const plan = layout({ ...START, bay })
    for (const id of ['scie', 'affleureuse', 'perceuse', 'raboteuse']) {
      const made = createMachine(plan, chosen(id), router)
      made.group.updateMatrixWorld(true)
      const all = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }
      for (const q of made.meshes) {
        if (q.userData.part?.id !== id) continue
        q.geometry.computeBoundingBox()
        const box = q.geometry.boundingBox.clone().applyMatrix4(q.matrixWorld)
        const [from, to] = [box.min.toArray(), box.max.toArray()]
        if ([...from, ...to].some((v) => !Number.isFinite(v))) hits.add(`${q.userData.unit.label} : forme ratée`)
        if (!q.userData.unit.label.endsWith('câble') && from[1] < (['scie', 'raboteuse'].includes(id) ? -TRAY.centre : plan.slide) - 0.5) hits.add(`${q.userData.unit.label} dans la glissière`)
        // la raboteuse se mesure sans ses rallonges ni son caisson
        if (!q.userData.unit.label.endsWith('câble') && (id !== 'raboteuse' || (q.userData.unit.label.startsWith('Raboteuse') && !/rallonges$/.test(q.userData.unit.label)))) for (const k of [0, 1, 2]) [all.min[k], all.max[k]] = [Math.min(all.min[k], from[k]), Math.max(all.max[k], to[k])]
        for (const w of plan.pieces.filter((p) => !leaves(p, plan)).flatMap(solidsOf)) if (q.userData.unit.label.endsWith('câble') ? wired(q, w) : overlap({ from, to: id === 'perceuse' ? [to[0], to[1] + 700, to[2]] : [to[0], to[1], to[2] + 700] }, w, 0.5)) hits.add(`${q.userData.unit.label} touche ${w.mark} ${w.name} (${bay})`)
      }
      const [w, h, d] = [0, 1, 2].map((k) => all.max[k] - all.min[k])
const size = { scie: [SAW.open, SAW.depth, SAW.top], raboteuse: [PLANER.length, PLANER.width, PLANER.height - PLANER.table] }[id]
      if (id === 'scie' && Math.abs(all.min[2] - plan.posts.find((p) => p.name === 'Poteau du fond').from[2]) > 2) hits.add('la scie pas au ras du dos des poteaux')
      if (size && [w - size[0], d - size[1], all.max[1] - size[2]].some((v) => Math.abs(v) > 5)) hits.add(`${id} de ${w.toFixed(0)} × ${d.toFixed(0)}, haut à ${all.max[1].toFixed(0)}`)
      made.dispose()
    }
  }
  // les rallonges de la raboteuse, ouvertes, entrent entre les tables
  if (START.bay < PLANER.open + 5) hits.add('rallonges trop longues')
  verify('machines en détail', [...hits])
}
// ---- butée alignée avec le guide de la scie : 1 mm en retrait, dans sa course, rien devant, et ses vis la suivent ----
{
  const { FENCE } = await import('#affleureuse/sizes')
  const { NO_CLAMP } = await import('../src/router.ts')
  router.group.removeFromParent()
  const spot = (test) => { router.group.updateMatrixWorld(true); return router.meshes.filter(test).reduce((a, q) => a.union(new THREE.Box3().setFromObject(q.mesh, true)), new THREE.Box3()) }
  const face = (q) => q.label.includes('Face de la butée, devant')
  const wrong = []
  const far = spot(face).max.z
  // affleureuse tout en bas : la fraise ne dépasse pas, et rien ne touche le bac dessous
  const bit = spot((q) => q.key.startsWith('affleureuse-fraise'))
  if (bit.isEmpty() || bit.max.y > -1) wrong.push(`fraise à ${bit.max.y}`)
  const tub = l.bins.find(({ at }) => Math.abs(at[0] - l.bays[1].x) < 1)
  if (spot((q) => q.key !== 'affleureuse-vis').min.y < tub.at[1] + tub.high + 5) wrong.push('touche le bac')
  const loose = router.meshes.filter((q) => q.key === 'affleureuse-vis').map((q) => [q, new THREE.Box3().setFromObject(q.mesh, true).min.z])
  router.align(1)
  if (!near(Math.round((spot(face).max.z - SAW.fence) * 100) / 100, -1)) wrong.push(`face à ${spot(face).max.z}, guide à ${SAW.fence}`)
  if (ROUTER.aligned < FENCE.min || ROUTER.aligned > FENCE.max) wrong.push('hors de sa course')
  const above = router.meshes.filter((q) => q.key !== 'affleureuse-vis').filter((q) => { const b = new THREE.Box3().setFromObject(q.mesh, true); return b.max.y > 2 && b.max.z > SAW.fence - 0.9 })
  if (above.length) wrong.push(`${above[0].label} devant la butée`)
  if (!loose.some(([q, z]) => Math.abs(new THREE.Box3().setFromObject(q.mesh, true).min.z - z - (spot(face).max.z - far)) < 0.1)) wrong.push('vis restées derrière')
  if (router.meshes.some((q) => NO_CLAMP.parts.includes(q.mesh.userData.part?.id) || /Protecteur|Cale de côté|Plaque de zéro/.test(q.label))) wrong.push('cale ou protecteur encore là')
  // le trait : pile au guide de la scie, juste devant la butée alignée
  const drawn = createMachine(l, ['scie', 'affleureuse', null], router)
  drawn.group.updateMatrixWorld(true)
  const lines = drawn.meshes.filter((m) => m.userData.unit.key.startsWith('trait')).map((m) => new THREE.Box3().setFromObject(m, true))
  if (lines.length !== l.pieces.filter((p) => p.part === 'plateaux').length + 1 || lines.some((b) => l.pieces.some((p) => p.hole && b.min.x < p.hole.to - 0.1 && b.max.x > p.hole.from + 0.1)) || lines.some((b) => !near(Math.round(b.min.z * 100) / 100, SAW.fence) || b.max.y > 0.5)) wrong.push('trait mal placé')
  drawn.dispose()
  router.align(0)
  if (Math.abs(spot(face).max.z - far) > 0.01) wrong.push('ne revient pas')
  verify('butée alignée avec la scie', wrong)
}
// ---- la vraie table d'affleureuse : elle a pu changer dans son projet ----
{
  router.group.removeFromParent()
  router.group.updateMatrixWorld(true)
  const box = (list) => list.reduce((a, q) => a.union(new THREE.Box3().setFromObject(q.mesh, true)), new THREE.Box3())
  const all = box(router.meshes)
  const feet = machines().find((m) => m.id === 'affleureuse').blocks.filter((k) => k.what === ROUTER_FOOT)
  const real = router.meshes.filter((q) => q.label.endsWith('Pied réglable M8')).map((q) => new THREE.Box3().setFromObject(q.mesh, true)).filter((b) => b.min.y < -TRAY.drop + 1)
  verify('vraie affleureuse', [
    ...(Math.abs(Math.max(-all.min.x, all.max.x) - ROUTER.arms) < 0.2 ? [] : [`dépasse de ${Math.max(-all.min.x, all.max.x).toFixed(1)} de chaque côté : reprendre ROUTER.arms, et la largeur de sa place`]),
    ...(Math.abs(all.min.y + TRAY.drop) < 0.2 ? [] : [`bas à ${all.min.y.toFixed(1)}`]),
    ...(Math.abs(all.min.z - l.rows.derrière - ROUTER_GAP) < 0.5 ? [] : [`dos à ${(all.min.z - l.rows.derrière).toFixed(1)} du dos des poteaux : reprendre ROUTER_BACK`]),
    ...machines().find((m) => m.id === 'affleureuse').blocks.filter((k) => k.what === APRON.board).flatMap((k) => {
      const [bay, from, to] = [l.bays[1].x, k.from, k.to]
      const touch = router.meshes.filter((q) => { const b = new THREE.Box3().setFromObject(q.mesh, true); return overlap({ from, to }, { from: b.min.toArray(), to: b.max.toArray() }) })
      return [...(touch.length ? [`${k.what} touche ${touch[0].label}`] : [])]
    }),
    // ses deux cales, enlevées avant qu'elle sorte : en place, elles ne la touchent pas, et la planche pose dessus
    ...(l.pieces.filter((p) => p.part === 'cales').length === 2 ? [] : ['pas ses deux cales']),
    ...l.pieces.filter((p) => leaves(p, l)).flatMap((p) => router.meshes.filter((q) => { const b = new THREE.Box3().setFromObject(q.mesh, true); return overlap(p, { from: [b.min.x + l.bays[1].x, b.min.y, b.min.z], to: [b.max.x + l.bays[1].x, b.max.y, b.max.z] }) }).map((q) => `cale dans ${q.label}`)),
    ...(l.pieces.filter((p) => p.part === 'cales').every((p) => l.bolts.filter((b) => b.through[0] === p).length === 2) ? [] : ['cale sans ses deux boulons']),
    ...(l.pieces.filter((p) => p.bite).length === 1 ? [] : ['fond sans son encoche']),
    ...(real.length === 4 && real.every((b) => feet.some((k) => [0, 2].every((a) => Math.abs(b.min.getComponent(a) - k.from[a]) < 1 && Math.abs(b.max.getComponent(a) - k.to[a]) < 1))) ? [] : ['pieds ailleurs que prévu']),
    ...(router.meshes.length > 300 && router.meshes.some((q) => q.key === 'affleureuse-vis') ? [] : ['pièces perdues']),
    ...router.meshes.filter((q) => /· (Câble|Fil|Rallonge|Fiche|Surplus|Pince)|Dupont| → [^8]/.test(q.label)).map((q) => `${q.label} encore là`),
  ])
}
// ---- l'aspirateur dessiné fait la taille de sa fiche, à peine penché par la pente du sol ----
{
  const made = createMachine(l, [null, null, null], null)
  made.group.updateMatrixWorld(true)
  const [box] = made.locate('aspirateur').reduce((a, q) => [a[0] ? a[0].union(q) : q.clone()], [])
  const size = box.max.clone().sub(box.min).toArray()
  verify('aspirateur en détail', [VACUUM.width, VACUUM.height, VACUUM.depth].some((v, k) => Math.abs(v - size[k]) > 4) ? [size.map(Math.round).join(' × ')] : [])
  made.dispose()
}
// ---- le laser et la CNC : rangés sous la table du bout, ou posés dessus, sans toucher au reste ----
{
  const { LASER, MILL } = await import('../src/calc/layout.ts')
  const { HOSE, hoses } = await import('../src/calc/hoses.ts')
  const { power } = await import('../src/calc/power.ts')
  const made = createMachine(l, chosen('scie'), router)
  const top = l.pieces.find((p) => p.name === 'Plateau gauche')
  const wrong = new Set()
  const solid = [...l.pieces.flatMap((p) => solidsOf(p).map((q) => ({ ...q, name: `${p.mark} ${p.name}` }))), ...l.stays.map((k) => ({ ...k, name: k.what })), ...l.rails.map((k) => ({ ...k, name: k.what })), ...l.chests.flatMap((c) => [...c.cheeks, ...c.box, ...c.slides.flat()]).map((k) => ({ ...k, name: k.what }))]
  const boards = [l.laser.shelf, l.mill.shelf, ...l.laser.cleats, l.laser.rear, l.rack.shelf, l.rack.lip].map((k) => ({ ...k, name: k.what }))
  for (const k of boards) for (const q of [...solid, ...boards]) if (q !== k && overlap(k, q)) wrong.add(`${k.name} dans ${q.name}`)
  for (const k of l.laser.cleats) if (l.posts.filter((p) => (near(p.to[0], k.from[0]) || near(p.from[0], k.to[0])) && Math.min(p.to[2], k.to[2]) - Math.max(p.from[2], k.from[2]) > 60).length !== 2 || !near(k.to[1], l.laser.shelf.from[1])) wrong.add('appui sans ses deux poteaux')
  const { shelf } = l.mill
  const { OUT } = await import('../src/calc/layout.ts')
  // leurs cordons, sur la table : hors de la machine jusqu'à son dos, au-dessus du bois, devant le fond, et la fiche à côté d'elle
  {
    const { POWER_STRIP, tableLead } = await import('../src/calc/power.ts')
    for (const [id, size, back] of [['laser', LASER, -LASER.front - LASER.depth], ['cnc', MILL, 18 - MILL.depth]]) {
      const edge = l.mill.x + OUT - size.width / 2
      const way = tableLead(l, id)
      if (way[0][0] + POWER_STRIP.plug.radius > edge - 5 || way.some((p) => (p[1] < 4 && p[1] > -95 && p[2] < 4) || p[2] < -START.depth + 4 || (p[0] > edge - 6 && p[2] > back + 3)) || Math.abs(way.at(-1)[2] - back) > 12) wrong.add('cordon du laser ou de la CNC mal placé')
    }
  }
  if (l.pieces.filter((p) => /^Poutre basse/.test(p.name) && near(p.to[1], shelf.from[1]) && Math.min(p.to[2], shelf.to[2]) - Math.max(p.from[2], shelf.from[2]) > 50 && p.from[0] < shelf.from[0] && p.to[0] > shelf.to[0]).length !== 2) wrong.add('planche pas posée sur les deux poutres')
  for (const [id, size, board] of [['laser', LASER, l.laser.shelf], ['cnc', MILL, l.mill.shelf]]) for (const stowed of [true, false]) {
    made.stow({ laser: stowed || id !== 'laser', mill: stowed || id !== 'cnc' })
    const box = made.locate(id).reduce((a, q) => a.union(q), new THREE.Box3())
    const body = { from: box.min.toArray(), to: box.max.toArray() }
    const where = `${id} ${stowed ? 'rangé' : 'sur la table'}`
    // rangé, il sort droit devant, avec 1 cm partout, sans toucher les tiges des réglages
    const way = stowed ? { from: [body.from[0] - 10, body.from[1] + 0.1, body.from[2] - 10], to: [body.to[0] + 10, body.to[1] + 10, 700] } : body
    for (const q of [...solid, ...boards]) if (overlap(way, q)) wrong.add(`${where}, touche ${q.name}`)
    for (const b of l.bolts.filter((q) => q.use === 'Niveau')) if (overlap(way, { from: [b.at[0] - 9, b.at[1] - b.over - BOLT.head, b.at[2] - 9], to: [b.at[0] + 9, b.at[1], b.at[2] + 9] })) wrong.add(`${where}, touche un réglage`)
    // sur la table, les tuyaux restent derrière le fond, sauf la collerette de l'adaptateur : pièce par pièce
    const shapes = stowed ? [way] : made.locate(id).map((q) => ({ from: q.min.toArray(), to: q.max.toArray() }))
    const ahead = (z) => (stowed ? z + HOSE.radius : Math.min(z + HOSE.radius, -START.depth))
    for (const h of Object.values(hoses(l))) if (h.way.some((p) => shapes.some((q) => overlap(q, { from: p.map((v) => v - (HOSE.radius + 12)), to: [p[0] + (HOSE.radius + 12), p[1] + (HOSE.radius + 12), ahead(p[2])] })))) wrong.add(`${where}, touche ${h.label}`)
    for (const c of power(l).cords) if (c.way.some((p) => overlap(way, { from: p.map((v) => v - 6), to: p.map((v) => v + 6) }))) wrong.add(`${where}, touche ${c.label}`)
    if (Math.abs(body.from[1] - (stowed ? board.to[1] : 0)) > 0.5 || body.from[0] < top.from[0] || body.to[0] > top.to[0] || body.to[2] > 0.5 || Math.abs((body.from[0] + body.to[0]) / 2 - (stowed ? l[id === 'laser' ? 'laser' : 'mill'].x : l.mill.x + OUT)) > 9) wrong.add(`${where}, mal posé`)
    if ([size.width, size.height, size.depth].some((v, k) => Math.abs(v - (body.to[k] - body.from[k])) > 18)) wrong.add(`${id} pas à sa taille`)
  }
  // l'étage sous la perceuse, posé sur ses poutres ; la planche du laser, son renfort et ses vis
  {
    const { shelf: bottom, lip } = l.rack
    if (l.pieces.filter((p) => /^Poutre basse/.test(p.name) && near(p.to[1], bottom.from[1]) && p.from[0] < bottom.from[0] && p.to[0] > bottom.to[0]).length !== 2) wrong.add('étage pas posé')
    if (!near(lip.from[1], bottom.to[1]) || !near(lip.from[2], bottom.from[2])) wrong.add('baguette pas au bord de derrière')
    const { cleatScrews, rackScrews } = await import('../src/calc/screws.ts')
    if (cleatScrews(l).length !== 8 || rackScrews(l).length !== 2) wrong.add('vis d’appui manquantes')
    const all = [...cleatScrews(l), ...rackScrews(l)].map((v) => { const end = v.at.map((t, n) => t + (n === v.axis ? v.dir * v.long : 0)); return { v, end, box: { from: v.at.map((t, n) => Math.min(t, end[n]) - (n === v.axis ? 0 : 4)), to: v.at.map((t, n) => Math.max(t, end[n]) + (n === v.axis ? 0 : 4)) } } })
    for (const [i, { box }] of all.entries()) {
      if (all.some((o, n) => n > i && overlap(o.box, box))) wrong.add('deux vis d’appui se touchent')
      if (l.bolts.some((o) => overlap(box, { from: o.at.map((t, n) => t - (o.dir[n] ? 110 : 10)), to: o.at.map((t, n) => t + (o.dir[n] ? 110 : 10)) }))) wrong.add('vis d’appui contre un boulon')
    }
    const { rear, cleats, shelf: high } = l.laser
    if (!near(rear.from[1], high.to[1]) || rear.from[2] < high.from[2] || rear.from[0] < high.from[0] || rear.to[0] > high.to[0]) wrong.add('renfort de derrière mal posé')
    // chacune de ses vis finit dans un appui, d'au moins 20 mm
    for (const { v, end } of all.slice(-2)) if (!cleats.some((k) => v.at[0] - 4 > k.from[0] && v.at[0] + 4 < k.to[0] && v.at[2] - 4 > k.from[2] && v.at[2] + 4 < k.to[2] && k.to[1] - end[1] > 20 && end[1] > k.from[1] + 5)) wrong.add('vis du renfort hors de son appui')
    for (const q of [bottom, lip, high, l.mill.shelf, ...cleats, rear]) {
      for (const h of Object.values(hoses(l))) if (h.way.some((p) => overlap(q, { from: p.map((v) => v - HOSE.radius), to: p.map((v) => v + HOSE.radius) }))) wrong.add(`${q.what} dans ${h.label}`)
      for (const c of power(l).cords) if (c.way.some((p) => overlap(q, { from: p.map((v) => v - 6), to: p.map((v) => v + 6) }))) wrong.add(`${q.what} dans ${c.label}`)
    }
    // les tiroirs, ouverts comme fermés, ne touchent ni tuyau, ni manchon, ni planchette, ni câble
    const { backers, coilOf, PORTS, SLEEVE, twins, HAND } = await import('../src/calc/hoses.ts')
    for (const c of l.chests) for (const k of [...c.cheeks, ...c.slides.flat(), ...c.box]) {
      const way = { from: k.from, to: [k.to[0], k.to[1], k.to[2] + (c.cheeks.includes(k) ? 0 : 550)] }
      for (const h of Object.values(hoses(l))) if (h.way.some((p) => overlap(way, { from: p.map((v) => v - HOSE.radius - 1), to: p.map((v) => v + HOSE.radius + 1) }))) wrong.add(`${k.what} dans ${h.label}`)
      for (const w of power(l).cords) if (w.way.some((p) => overlap(way, { from: p.map((v) => v - 6), to: p.map((v) => v + 6) }))) wrong.add(`${k.what} dans ${w.label}`)
      for (const q of [...backers(l), ...twins(l)]) if (overlap(way, q)) wrong.add(`${k.what} dans ${q.what}`)
      for (const { x, y } of Object.values(PORTS)) if (overlap(way, { from: [x - SLEEVE.radius, y - SLEEVE.radius, -170], to: [x + SLEEVE.radius, y + SLEEVE.radius, 700] })) wrong.add(`${k.what} dans un manchon`)
      for (const b of l.bolts.filter((q) => q.use === 'Niveau')) if (overlap(way, { from: [b.at[0] - 9, b.at[1] - b.over - BOLT.head, b.at[2] - 9], to: [b.at[0] + 9, b.at[1], b.at[2] + 9] })) wrong.add(`${k.what} dans un réglage`)
    }
    // le tuyau à main enroulé : sa vraie longueur, posé à droite du laser, sans rien toucher, et il ne se traverse pas
    const coil = coilOf(l)
    const run = coil.slice(1).reduce((n, p, i) => n + Math.hypot(...p.map((v, k) => v - coil[i][k])), 0)
    if (Math.abs(run - HAND) > 30) wrong.add(`tuyau enroulé de ${Math.round(run)} mm`)
    made.stow({ laser: true, mill: true })
    const boxes = [...solid, ...boards.filter((q) => q.name !== high.what), ...['laser', 'cnc'].flatMap((id) => made.locate(id).map((b) => ({ name: id, from: b.min.toArray(), to: b.max.toArray() })))]
    for (const [i, p] of coil.entries()) {
      const spot = { from: p.map((v) => v - HOSE.radius), to: p.map((v) => v + HOSE.radius) }
      if (spot.from[1] < high.to[1] - 0.1 || spot.from[0] < high.from[0] || spot.to[0] > high.to[0] || spot.to[2] > -20) wrong.add('tuyau enroulé pas sur sa planche')
      for (const q of boxes) if (overlap(spot, q)) wrong.add(`tuyau enroulé dans ${q.name}`)
      if (coil.slice(i + 12).some((q) => Math.hypot(...q.map((v, k) => v - p[k])) < 2 * HOSE.radius)) wrong.add('tuyau enroulé dans lui-même')
    }
  }
  // la raboteuse, rangée sur son cadre : chaque morceau sort droit devant, avec 4 mm partout ; son cadre pose sur les deux poutres basses
  {
    const { createPlaner } = await import('../src/planer.ts')
    const { STORE } = await import('../src/calc/layout.ts')
    const bodies = createPlaner(true).filter((q) => !/(câble|manivelle)$/.test(q.what)).map(({ object }) => { object.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(object, true); return { from: b.min.toArray(), to: b.max.toArray() } })
    // tournée d'un quart de tour, comme dans `machine.ts`
    const parts = [...bodies, ...machines().find((m) => m.id === 'raboteuse').blocks].map(({ from, to }) => ({
      from: [l.store.x + STORE.shift - to[2], l.store.y + TRAY.centre + from[1], STORE.z + from[0]], to: [l.store.x + STORE.shift - from[2], l.store.y + TRAY.centre + to[1], STORE.z + to[0]],
    }))
    const [lo, hi] = [0, 1, 2].map((k) => [Math.min(...parts.map((q) => q.from[k])), Math.max(...parts.map((q) => q.to[k]))]).reduce(([a, b], [c, d]) => [[...a, c], [...b, d]], [[], []])
    console.log(`      raboteuse rangée : ${lo.map(Math.round)} à ${hi.map(Math.round)}`)
    for (const q of parts) {
      const way = { from: [q.from[0] - 4, Math.max(q.from[1] - 4, l.store.y + 0.1), q.from[2] - 4], to: [q.to[0] + 4, q.to[1] + 4, 700] }
      for (const w of [...solid, l.outlets.at(-1)]) if (overlap(way, w)) wrong.add(`raboteuse rangée, touche ${w.name ?? w.what ?? 'la prise'}`)
      for (const b of l.bolts.filter((o) => o.use === 'Niveau')) if (overlap(way, { from: [b.at[0] - 9, b.at[1] - b.over - BOLT.head, b.at[2] - 9], to: [b.at[0] + 9, b.at[1], b.at[2] + 9] })) wrong.add('raboteuse rangée, touche un réglage')
      for (const h of Object.values(hoses(l))) if (h.way.some((p) => overlap(q, { from: p.map((v) => v - HOSE.radius), to: p.map((v) => v + HOSE.radius) }))) wrong.add(`raboteuse rangée, touche ${h.label}`)
      for (const c of power(l).cords) if (c.way.some((p) => overlap(way, { from: p.map((v) => v - 6), to: p.map((v) => v + 6) }))) wrong.add(`raboteuse rangée, touche ${c.label}`)
    }
    const rails = l.pieces.filter((p) => p.name === 'Poutre basse de côté').slice(-2)
    // les deux lambourdes : 2 à 3 mm de jeu de chaque côté du cadre, rien dans leur bois, leurs vis dans la poutre, loin des boulons
    const { stopScrews, storeScrews } = await import('../src/calc/screws.ts')
    const base = parts.filter((q) => q.from[1] < l.store.y + 50)
    const [a, b] = [Math.min(...base.map((q) => q.from[0])), Math.max(...base.map((q) => q.to[0]))]
    if (l.store.guides.length !== 2 || [a - l.store.guides[0].to[0], l.store.guides[1].from[0] - b].some((v) => Math.abs(v) > 0.05)) wrong.add('glissières de la raboteuse mal placées')
    if (l.store.stops.length !== 2 || l.store.stops.some((g) => !near(g.to[2], Math.min(...base.map((q) => q.from[2]))) || !base.some((q) => Math.min(q.to[0], g.to[0]) - Math.max(q.from[0], g.from[0]) > 20 && near(q.from[2], g.to[2])))) wrong.add('butées de la raboteuse rangée mal placées')
    for (const v of stopScrews(l)) {
      const [x, y, z] = v.at
      const tip = x + v.dir * v.long
      const [a1, b1] = [Math.min(x, tip), Math.max(x, tip)]
      if (!l.posts.some((p) => p.name === 'Poteau du fond' && tip > p.from[0] + 8 && tip < p.to[0] - 8 && z > p.from[2] + 10 && z < p.to[2] - 10) || l.bolts.some((o) => overlap({ from: [a1, y - 4, z - 4], to: [b1, y + 4, z + 4] }, { from: o.at.map((t, n) => t - (o.dir[n] ? 110 : 10)), to: o.at.map((t, n) => t + (o.dir[n] ? 110 : 10)) }))) wrong.add('vis de butée de rangement mal placée')
    }
    for (const c of power(l).cords) for (const g of [...l.store.guides, ...l.store.stops]) if (c.way.some((p) => overlap(g, { from: p.map((v) => v - 5), to: p.map((v) => v + 5) }))) wrong.add(`${g.what} dans ${c.label}`)
    for (const g of [...l.store.guides, ...l.store.stops]) for (const w of [...solid, ...parts]) if (overlap(g, w)) wrong.add(`${g.what} dans ${w.name ?? 'la raboteuse'}`)
    for (const v of storeScrews(l)) {
      const [x, y, z] = v.at
      if (!rails.some((p) => x - 8 > p.from[0] && x + 8 < p.to[0] && z < p.to[2] - 20 && z > p.from[2] + 20 && y - v.long > p.from[1] + 10) || l.bolts.some((o) => overlap({ from: [x - 4, y - v.long, z - 4], to: [x + 4, y, z + 4] }, { from: o.at.map((t, n) => t - (o.dir[n] ? 110 : 10)), to: o.at.map((t, n) => t + (o.dir[n] ? 110 : 10)) }))) wrong.add('vis de glissière de rangement mal placée')
    }
    // le même encombrement que le dessin
    const drawn = made.locate('raboteuse').reduce((a, q) => a.union(q), new THREE.Box3())
    if ([0, 1, 2].some((k) => Math.abs(drawn.min.toArray()[k] - lo[k]) > 4 || Math.abs(drawn.max.toArray()[k] - hi[k]) > 4)) wrong.add('raboteuse rangée, pas dessinée là où elle est contrôlée')
    // 61 cm libres entre les poteaux, à la demande de l'utilisateur
    const beams = l.posts.filter((p) => p.name === 'Poteau de devant').slice(-2)
    if (beams[1].from[0] - beams[0].to[0] < 610) wrong.add('moins de 61 cm pour la raboteuse')
    if (Math.abs(lo[1] - l.store.y) > 0.5 || rails.length !== 2 || rails.some((p) => !near(p.to[1], l.store.y) || machines().find((m) => m.id === 'raboteuse').blocks.filter((k) => /longeron/.test(k.what) && near(k.from[1], -TRAY.centre)).filter((k) => Math.min(p.to[2], STORE.z + k.to[0]) - Math.max(p.from[2], STORE.z + k.from[0]) > 30 && Math.min(p.to[0], l.store.x + STORE.shift - k.from[2]) - Math.max(p.from[0], l.store.x + STORE.shift - k.to[2]) > 20).length < 2)) wrong.add('raboteuse rangée, mal posée')
    for (const h of Object.values(hoses(l))) for (const p of h.way) if ([...l.store.guides, ...l.store.stops].some((q) => overlap(q, { from: p.map((v) => v - HOSE.radius), to: p.map((v) => v + HOSE.radius) }))) wrong.add(`rail de la raboteuse dans ${h.label}`)
  }
  made.dispose()
  verify('laser, CNC, caisse et raboteuse', [...wrong])
}
// ---- multiprises, groupe technique et câbles : rien ne traverse le bois, les bacs, les tiroirs ni l'aspirateur, et le bras de la scie tourne sans les toucher ----
{
  const { AUTO, CABLE, HUB, outletY, power, POWER_STRIP } = await import('../src/calc/power.ts')
  const { strips, hub, auto, z, cords, junctions, ties, plugs } = power(l)
  const solid = [...l.pieces.flatMap((p) => solidsOf(p).map((q) => ({ ...q, name: p.mark || p.name }))), ...l.rails.map((r) => ({ ...r, name: r.what })),
    ...l.bins.map(({ at, high }) => ({ name: 'bac', from: [at[0] - BIN.wide / 2, at[1], at[2] - BIN.long / 2], to: [at[0] + BIN.wide / 2, at[1] + high, at[2] + BIN.long / 2] })),
    ...l.chests.flatMap((c) => [...c.cheeks, ...c.box, ...c.slides.flat()].map((k) => ({ name: k.what, from: k.from, to: k.to }))),
    { name: 'caisse à copeaux', from: l.separator.from, to: l.separator.to },
    { name: 'aspirateur', from: [l.vacuum - VACUUM.width / 2, l.ground(l.vacuum), -VACUUM.front - VACUUM.depth], to: [l.vacuum + VACUUM.width / 2, l.ground(l.vacuum) + VACUUM.height, -VACUUM.front] }]
  const body = (o, s) => ({ from: [Math.min(s.x, s.x + s.dir * o.deep), o.y, z - o.wide / 2], to: [Math.max(s.x, s.x + s.dir * o.deep), o.y + o.long, z + o.wide / 2] })
  const wrong = new Set()
  // les bouts de papier disent bien ce qui est branché ; la scie et le chargeur ont leur fiche ailleurs dans le modèle
  const { LABELS } = await import('../src/calc/power.ts')
  const lampFor = ['Lampe perceuse', 'Lampe scie', 'Lampe affleureuse']
  let lampAt = 0
  for (const c of cords) {
    if (c.plug?.into !== 'strip') continue
    const n = [0, 1, 2, 3].find((k) => Math.abs(outletY(POWER_STRIP, k) - c.plug.y) < 1)
    const text = LABELS[c.plug.dir > 0 ? 0 : 1][n]
    const wanted = c.kind === 'lamp' ? lampFor[lampAt++] : /perceuse/.test(c.label) ? 'Perceuse' : /affleureuse/.test(c.label) ? 'Affleureuse' : /aspirateur/.test(c.label) ? 'Aspirateur' : c.label
    if (text !== wanted) wrong.add(`étiquette fausse : ${text} pour ${wanted}`)
  }
  // une seule lampe est trop loin pour son câble : il y a une rallonge USB, d'un mètre
  if (cords.filter((c) => c.kind === 'lamp' && c.long > LAMP.cable - 100).length !== 1 || cords.some((c) => c.kind === 'lamp' && c.long > LAMP.cable + 900)) wrong.add('câble de lampe trop court')
  const against = (what, b, free = []) => { for (const q of solid) if (!free.includes(q.name) && overlap(b, q)) wrong.add(`${what} dans ${q.name}`) }
  strips.forEach((s, i) => against(`multiprise ${i}`, body(POWER_STRIP, s)))
  against('groupe technique', body(HUB, hub))
  junctions.forEach((j) => against('boîte de dérivation', j))
  for (const p of plugs) { const r = POWER_STRIP.plug.radius; against('fiche', { from: [p.x - (p.dir < 0 ? 45 : 0), p.y - r, z - r], to: [p.x + (p.dir > 0 ? 45 : 0), p.y + r, z + r] }) }
  // celui de l'aspirateur part de sa tête : dedans au départ, à sa hauteur ; dehors, il n'y revient plus
  const born = (c, i) => c.label.includes('prise auto') ? c.way.slice(0, i + 1).every((p) => p[0] > l.vacuum - VACUUM.width / 2 - 5) : c.label.includes('aspirateur') && c.way.slice(0, i + 1).every((p) => p[2] > -VACUUM.front - VACUUM.depth - 5)
  {
    const [x, y, at] = cords.find((c) => c.label.includes('aspirateur')).way[0]
    const up = y - l.ground(l.vacuum)
    if (Math.hypot(x - l.vacuum, at + VACUUM.front + VACUUM.depth / 2) > 138 || up < 415 || up > 560) wrong.add('câble de l’aspirateur pas relié à sa tête')
  }
  for (const c of cords) for (const [i, p] of c.way.entries()) if (!born(c, i)) against(c.label, { from: p.map((v) => v - CABLE[c.kind] * 0.9), to: p.map((v) => v + CABLE[c.kind] * 0.9) }, c.kind === 'main' ? l.pierced.map((q) => q.stay.mark) : [])
  // la prise auto : contre le fond, dans rien, au-dessus des planches, loin des boîtes, hors du bras ; sa rallonge assez longue, et derrière le bord des tables
  {
    const { cornerOf, TRAYS } = await import('../src/calc/boxes.ts')
    against('prise auto', auto)
    const fiche = { from: [auto.from[0], auto.from[1] - POWER_STRIP.plug.long, auto.from[2]], to: auto.to }
    if (!l.pieces.some((p) => p.name === 'Fond' && near(p.to[2], auto.from[2]) && p.from[0] < auto.from[0] - 12 && p.to[0] > auto.to[0] + 12 && p.to[1] > auto.to[1])) wrong.add('prise auto pas sur le fond')
    if (fiche.from[1] < 180) wrong.add('prise auto trop basse')
    for (const t of TRAYS) { const c = cornerOf(t, START.depth); if (overlap(fiche, { from: c, to: [c[0] + t.wide, c[1] + t.high + 60, c[2] + t.deep] }, -30)) wrong.add(`prise auto contre ${t.label}`) }
    if (Math.hypot(auto.from[0], auto.to[2] - SAW.fence) < Math.hypot(SAW.front - SAW.fence - SAW.depth, 65) + 15) wrong.add('le bras de la scie touche la prise auto')
    const { long, way } = cords.find((c) => c.label.includes('prise auto'))
    if (long > AUTO.buy - 300) wrong.add(`rallonge de la prise auto trop courte : ${Math.round(long)}`)
    if (way.some((p) => p[2] > -CABLE.lead)) wrong.add('rallonge de la prise auto devant les tables')
  }
  // l'arrière du bras tourne autour du milieu du guide : tout reste au-delà de son cercle, sauf ce qui passe sous lui
  const reach = Math.hypot(SAW.front - SAW.fence - SAW.depth, 65)
  for (const s of strips) if (Math.hypot(s.x + s.dir * (POWER_STRIP.deep + POWER_STRIP.plug.long + 28), z + 18 - SAW.fence) < reach + 15) wrong.add('le bras de la scie touche une fiche')
  if (outletY(POWER_STRIP, 0) - POWER_STRIP.plug.radius < 10 || POWER_STRIP.y + POWER_STRIP.long > BACK_POST - 5) wrong.add('multiprise trop basse ou trop haute')
  /** Bouts de câble qui entrent dans une prise. */
  const enters = (c, end, o) => c.way.at(end).every((v, k) => v > o.from[k] + 3 && v < o.to[k] - 3)
  const main = cords.filter((c) => c.kind === 'main')
  for (const o of l.outlets) if (!main.some((c) => enters(c, -1, o))) wrong.add(`prise en ${Math.round(o.x)} sans courant`)
  // la poutre des prises : seulement par son trou ; les renforts, jamais
  for (const c of main) for (const p of c.way) for (const k of new Set(l.pierced.map((q) => q.stay))) if (overlap({ from: p.map((v) => v - CABLE.main * 0.9), to: p.map((v) => v + CABLE.main * 0.9) }, k) && !l.pierced.some((q) => q.stay === k && Math.hypot(p[0] - q.x, p[1] - SOCKETS.lane) < SOCKETS.hole - CABLE.main)) wrong.add(`${c.label} dans ${k.mark}`)
  for (const c of cords) for (const p of c.way) for (const k of l.stays) {
    if (!overlap({ from: p.map((v) => v - CABLE[c.kind] * 0.9), to: p.map((v) => v + CABLE[c.kind] * 0.9) }, k)) continue
    wrong.add(`${c.label} dans ${k.what}`)
  }
  main.forEach((a, i) => main.slice(i + 1).forEach((b) => { if (a.way.some((p) => p[1] > -100 && b.way.some((q) => Math.hypot(...p.map((v, k) => v - q[k])) < 2 * CABLE.main))) wrong.add(`${a.label} dans ${b.label}`) }))
  if (cords.filter((c) => c.kind === 'lamp').length !== l.lamps.length || new Set(plugs.map((p) => `${p.into} ${p.dir} ${p.y}`)).size !== plugs.length || plugs.some((p) => p.into === 'strip' && p.dir > 0 && p.y === outletY(POWER_STRIP, 0))) wrong.add('deux fiches dans la même prise')
  // ceux des outils : sans attache, et jamais derrière les poteaux
  for (const c of cords.filter((q) => /affleureuse/.test(q.label))) if (c.way.some((p) => p[2] < l.rows.derrière) || ties.some((t) => c.way.some((p) => Math.hypot(...p.map((v, k) => v - t.at[k])) < 8))) wrong.add(`${c.label} attaché, ou contre le mur`)
  // tout passe par l'interrupteur général : l'arrivée y entre, deux câbles en partent, aucun autre ne vient du plafond
  {
    const at = (c, end) => enters(c, end, l.outlets[0])
    const from = main.filter((c) => c.label.includes('plafond'))
    if (from.length !== 1 || !at(from[0], -1) || main.filter((c) => c !== from[0] && (at(c, 0) || at(c, -1))).length !== 2) wrong.add('interrupteur général contourné')
  }
  // celui de la perceuse passe derrière, mais sans aucune attache
  // celui de l'aspirateur : trois attaches au moins, et assez de boucle avant la première pour le sortir, avec 10 cm de mou ; elle ne traîne pas par terre
  {
    const { VACUUM_OUT } = await import('../src/calc/power.ts')
    const { way } = cords.find((c) => c.label.includes('aspirateur'))
    const mine = ties.map((t) => way.findIndex((p) => Math.hypot(...p.map((v, k) => v - t.at[k])) < 14)).filter((i) => i >= 0)
    const free = way.slice(0, Math.min(...mine) + 1)
    const loop = free.slice(1).reduce((n, p, i) => n + Math.hypot(...p.map((v, k) => v - free[i][k])), 0)
    const need = Math.hypot(...free.at(-1).map((v, k) => v - free[0][k] - (k === 2 ? VACUUM_OUT : 0))) + 100
    console.log(`      boucle de l’aspirateur ${Math.round(loop)}, il en faut ${Math.round(need)}`)
    if (mine.length < 3 || loop < need) wrong.add('câble de l’aspirateur mal attaché, ou boucle trop courte')
    if (free.some((p) => p[1] < l.ground(p[0]) + 150)) wrong.add('boucle de l’aspirateur trop basse')
  }
  if (ties.some((t) => cords.find((c) => c.label.includes('perceuse')).way.some((p) => Math.hypot(...p.map((v, k) => v - t.at[k])) < 8))) wrong.add('câble de la perceuse attaché')
  // l'arrivée descend contre le mur de gauche
  if (!cords.some((c) => c.label.includes('plafond') && c.way.slice(0, 2).every((p) => near(p[0] + ROOM.wall, CABLE.off)))) wrong.add('arrivée loin du mur de gauche')
  // les câbles des lampes tiennent dans le jour laissé au mur, et tous les autres aussi
  if (WALL_GAP < TIE_DEEP) wrong.add('attache plus épaisse que le jour derrière les poteaux')
  // seule l'arrivée traverse le mur, à son trou, près du plafond
  for (const c of cords) if (c.way.some((p) => p[2] - CABLE[c.kind] < l.rows.derrière - WALL_GAP && !(c.label.includes('plafond') && p[1] > c.way[0][1] - 30))) wrong.add(`${c.label} dans le mur`)
  // deux câbles ne passent jamais au même endroit
  for (const [i, a] of cords.entries()) for (const b of cords.slice(i + 1)) if (a.way.some((p) => b.way.some((q) => Math.hypot(...p.map((v, k) => v - q[k])) < CABLE[a.kind] + CABLE[b.kind]))) wrong.add(`${a.label} dans ${b.label}`)
  // chaque attache est contre du bois, ou le mur : 1 cm plus loin que lui, elle ne tiendrait rien
  for (const t of ties) {
    const n = t.face.findIndex((v) => v)
    const p = t.at.map((v, k) => (k === n ? v - t.face[n] * ((t.off ?? CABLE.off) + 2) : v))
    if (t.at[0] > l.left && ![...l.pieces, ...l.stays].some((q) => p.every((v, k) => v > q.from[k] && v < q.to[k]))) wrong.add(`attache dans le vide en ${t.at.map(Math.round)}`)
  }
  const loops = ties.filter((t) => t.axis === 0 && t.face[2] > 0).map((t) => t.at[0]).sort((a, b) => a - b)
  if (loops.some((x, i) => i && x - loops[i - 1] > 2 * CABLE.tie)) wrong.add('câble mal tenu')
  verify('multiprises et câbles', [...wrong])
  console.log(`      ${ties.length} attaches, ${cords.map((c) => `${c.label} ${Math.round(c.long)}`).join(', ')}`)
}
// ---- tuyaux des copeaux : rien ne les coince, butée reculée ou alignée, et l'aspirateur sort toujours ----
{
  const { drillHand, HAND, HAND_EASE, reachOf, slings, beamTies, postTies, BACKER, backers, NOZZLE, nozzleOf, handOf, HOLDER, holder, rearHolder, twins, HOLE, holesOf, HOSE, hoses, SLEEVE, PLUG, DOCK, PORT_FRONT } = await import('../src/calc/hoses.ts')
  const { crateTies, flexTie, freeOf, hookUp, POST, separatorBox, SWIRL, toVacuum, vacuumTie } = await import('../src/calc/separator.ts')
  const { CABLE, power } = await import('../src/calc/power.ts')
  const { createSaw } = await import('../src/saw.ts')
  const { lengthOf } = await import('#lib/hardware')
  const wrong = new Set()
  const around = (p, r) => ({ from: p.map((v) => v - r), to: p.map((v) => v + r) })
  const boxOf = (o, name) => { const b = new THREE.Box3().setFromObject(o, true); return { name, from: b.min.toArray(), to: b.max.toArray() } }
  const vacuum = { name: 'aspirateur', from: [l.vacuum - VACUUM.width / 2, l.ground(l.vacuum), -VACUUM.front - VACUUM.depth], to: [l.vacuum + VACUUM.width / 2, l.ground(l.vacuum) + VACUUM.height + 10, 700] }
  const wood = [...l.pieces.flatMap((p) => solidsOf(p).map((q) => ({ ...q, name: p.mark || p.name }))), ...l.stays.map((k) => ({ ...k, name: k.what })), ...l.rails.map((k) => ({ ...k, name: k.what })), vacuum]
  const frame = [...skids(), ...machines().find((m) => m.id === 'scie').blocks].map((k) => ({ name: k.what, from: k.from, to: k.to }))
  // la perceuse, à sa place, et les tiroirs, les bacs et les câbles partout
  const shift = (k, x) => ({ name: k.what ?? k.name, from: [k.from[0] + x, k.from[1], k.from[2]], to: [k.to[0] + x, k.to[1], k.to[2]] })
  const drill = [...machines().find((m) => m.id === 'perceuse').blocks.map((k) => shift(k, l.bays[2].x)), ...machines().find((m) => m.id === 'affleureuse').blocks.map((k) => shift(k, l.bays[1].x)),
    ...l.chests.flatMap((c) => [...c.cheeks, ...c.box, ...c.slides.flat()]),
    ...l.bins.map(({ at, high }) => ({ name: 'bac', from: [at[0] - BIN.wide / 2, at[1], at[2] - BIN.long / 2], to: [at[0] + BIN.wide / 2, at[1] + high, at[2] + BIN.long / 2] }))].map((k) => ({ ...k, name: k.name ?? k.what }))
  const [saw, wire] = [[], []]
  for (const { what, object } of createSaw()) { object.updateMatrixWorld(true); object.traverse((o) => {
    if (!o.isMesh || what.endsWith('sortie de sciure')) return
    if (!what.endsWith('câble')) return void saw.push(boxOf(o, what))
    const at = o.geometry.attributes.position
    for (let i = 0; i < at.count; i++) wire.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).toArray())
  }) }
  const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
  // la planche percée : contre sa poutre, dans aucun bois, au-dessus de l'aspirateur, chaque bout dans son trou, chaque vis dans la poutre
  const held = holder(l)
  for (const q of [...wood, ...l.bins.map(({ at, high }) => ({ name: 'bac', from: [at[0] - BIN.wide / 2, at[1], at[2] - BIN.long / 2], to: [at[0] + BIN.wide / 2, at[1] + high, at[2] + BIN.long / 2] }))]) if (overlap(held, q)) wrong.add(`planche des tuyaux dans ${q.name}`)
  if (held.from[1] < l.ground(l.vacuum) + VACUUM.height + 20) wrong.add('planche des tuyaux trop près de l’aspirateur')
  if (Math.abs(held.to[2] - held.beam.from[2]) > 0.01) wrong.add('planche des tuyaux pas contre sa poutre')
  for (const h of Object.values(hoses(l))) if (!held.holes.some((q) => Math.abs(q.x - h.end[0]) < 0.01 && Math.abs(q.y - h.end[1]) < 0.01) || h.end[2] > -DOCK.plug - 10 || h.end[2] < 30 - DOCK.front - DOCK.long) wrong.add(`${h.label} hors de son trou`)
  // l'embout mâle : 0,5 à 1,5 mm de jeu, à remplir de ruban, 3 cm au moins dans le manchon, sans toucher le tuyau souple qui y entre par-derrière
  const loose = SLEEVE.inside - PLUG.radius
  if (loose < 0.5 || loose > 1.5 || PLUG.long - PLUG.out < 30 || DOCK.plug !== DOCK.front + PLUG.long - PLUG.out || DOCK.stop < DOCK.plug + 10 || SLEEVE.stop < PORT_FRONT + PLUG.long - PLUG.out + 10) wrong.add('embout qui ne va pas dans son manchon')
  // les serflex de V8 et V10 : et V12 : autour du poteau et de son tuyau, celui de la scie comme celui de la dégauchisseuse, sans toucher bois, câble ni tuyau
  for (const { mark, duct, post, way } of [...postTies(l), vacuumTie(l)]) for (const planer of [false, true]) {
    const tube = duct ? hoses(l, 0, planer)[duct].way : toVacuum(l)
    const all = way.slice(1).flatMap((p, i) => Array.from({ length: 21 }, (_, t) => p.map((v, k) => way[i][k] + ((v - way[i][k]) * t) / 20)))
    const near = Math.min(...tube.flatMap((p) => all.map((q) => far(p, q))))
    if (near < HOSE.radius || near > HOSE.radius + 6) wrong.add(`serflex de ${mark} à ${Math.round(near)} mm du milieu du tuyau`)
    const inside = tube.filter((p) => p[0] > Math.min(...way.map((q) => q[0])) && p[0] < Math.max(...way.map((q) => q[0])) && p[2] > post.from[2] && p[2] < Math.max(...way.map((q) => q[2])) && Math.abs(p[1] - way[0][1]) < 12)
    if (!inside.length) wrong.add(`le tuyau ne passe pas dans le serflex de ${mark}`)
    for (const p of all) {
      for (const q of [...l.pieces, ...l.rails]) if (overlap(around(p, 0.9), q)) wrong.add(`serflex de ${mark} dans ${q.name}`)
      for (const c of power(l).cords) if (c.way.some((q) => far(p, q) < CABLE[c.kind] + 0.9)) wrong.add(`serflex de ${mark} dans ${c.label}`)
    }
  }
  // le flexible, contre le dos de V9
  {
    const { way } = flexTie(l)
    const all = way.slice(1).flatMap((p, i) => Array.from({ length: 41 }, (_, t) => p.map((v, k) => way[i][k] + ((v - way[i][k]) * t) / 40)))
    for (const planer of [false, true]) for (const h of Object.values(hoses(l, 0, planer))) {
      const near = Math.min(...hookUp(l, h).flatMap((p) => all.map((q) => far(p, q))))
      if (near < HOSE.pipe || near > HOSE.radius + 6) wrong.add(`serflex du flexible à ${Math.round(near)} mm du milieu du tuyau`)
      for (const o of [toVacuum(l), h.way]) if (o.some((p) => all.some((q) => far(p, q) < HOSE.radius))) wrong.add('serflex du flexible dans un autre tuyau')
    }
    for (const p of all) {
      for (const q of [...l.pieces, ...l.rails, ...machines().filter((m) => m.bay === 0).flatMap((m) => m.blocks), ...skids()]) if (overlap(around(p, 0.9), q)) wrong.add(`serflex du flexible dans ${q.name ?? q.what}`)
      for (const c of power(l).cords) if (c.way.some((q) => far(p, q) < CABLE[c.kind] + 0.9)) wrong.add(`serflex du flexible dans ${c.label}`)
    }
    // après lui, la même longueur pour les quatre manchons, et des virages pas plus serrés que les autres
    for (const planer of [false, true]) for (const h of Object.values(hoses(l, 0, planer))) {
      const w = hookUp(l, h)
      if (Math.abs(freeOf(w) - POST.free) > 2) wrong.add(`flexible de ${h.label} : ${Math.round(freeOf(w))} mm après le serflex de V9`)
      const back = POST.z - Math.min(...w.filter((p) => p[1] > POST.tie).map((p) => p[2]))
      if (back < 2 * HOSE.tight - 2) wrong.add(`flexible de ${h.label} plié trop court : ${Math.round(back)}`)
    }
  }
  // sous C7 et C2 : contre son tuyau, sans toucher ni bois, ni réglage, ni câble, ni les autres tuyaux
  for (const { id, hose, way } of crateTies(l)) {
    const all = way.slice(1).flatMap((p, i) => Array.from({ length: 41 }, (_, t) => p.map((v, k) => way[i][k] + ((v - way[i][k]) * t) / 40)))
    const near = Math.min(...hose.flatMap((p) => all.map((q) => far(p, q))))
    if (near < HOSE.radius || near > HOSE.radius + 6) wrong.add(`serflex de C7 et C2 (${id}) à ${Math.round(near)} mm du milieu du tuyau`)
    const others = [...crateTies(l).filter((q) => q.id !== id).map((q) => q.hose), ...[false, true].flatMap((planer) => Object.values(hoses(l, 0, planer)).map((h) => h.way))]
    for (const p of all) {
      for (const q of [...l.pieces, ...l.rails, ...skids(), ...machines().filter((m) => m.bay === 0).flatMap((m) => m.blocks)]) if (overlap(around(p, 0.9), q)) wrong.add(`serflex de C7 et C2 (${id}) dans ${q.name ?? q.what}`)
      for (const b of l.bolts.filter((q) => q.use === 'Niveau')) if (Math.hypot(p[0] - b.at[0], p[2] - b.at[2]) < 11 && p[1] > b.at[1] - b.over - BOLT.head && p[1] < b.at[1] + b.length - b.over) wrong.add(`serflex de C7 et C2 (${id}) dans un réglage`)
      for (const c of power(l).cords) if (c.way.some((q) => far(p, q) < CABLE[c.kind] + 0.9)) wrong.add(`serflex de C7 et C2 (${id}) dans ${c.label}`)
      for (const o of others) if (o.some((q) => far(p, q) < HOSE.radius)) wrong.add(`serflex de C7 et C2 (${id}) dans un autre tuyau`)
    }
  }
  // les deuxièmes plaques : contre le devant de la poutre, dans aucun bois, réglage ni câble ; vis dans la poutre, loin des réglages et des vis de derrière
  const behindScrews = [...held.screws, ...backers(l).flatMap((k) => BACKER.screws.map(([a, b]) => ({ at: [k.x + a, k.to[1] + b] })))]
  for (const t of twins(l)) {
    for (const q of [...wood, ...l.bolts.map((b) => ({ name: 'un réglage', ...around(b.at, 8) }))]) if (overlap(t, q)) wrong.add(`${t.what} dans ${q.name}`)
    for (const c of power(l).cords) if (c.way.some((p) => overlap(around(p, 4), t))) wrong.add(`${t.what} contre un câble`)
    const tube = t.holes.length > 1 ? DOCK : { ...SLEEVE, front: PORT_FRONT }
    if (Math.abs(t.from[2] - t.beam.to[2]) > 0.01 || tube.front > -t.to[2] + 0.01 || tube.stop > tube.front + tube.long - 30) wrong.add(`${t.what} mal posée, ou manchon trop court`)
    for (const s of t.screws) {
      if (s.at[1] - 10 < t.beam.from[1] || s.at[1] + 10 > t.beam.to[1]) wrong.add('vis d’une deuxième plaque hors de la poutre')
      if (l.bolts.some((b) => b.dir[1] && Math.hypot(b.at[0] - s.at[0], b.at[2] - Math.max(s.at[2] - s.long - 2, Math.min(s.at[2], b.at[2]))) < 9)) wrong.add('vis d’une deuxième plaque dans un réglage')
      if (behindScrews.some((o) => Math.hypot(o.at[0] - s.at[0], o.at[1] - s.at[1]) < 12)) wrong.add('vis d’une deuxième plaque contre une de derrière')
    }
  }
  // les manchons : à travers la planche, juste sous la poutre, dans aucun autre bois, et le flexible enfoncé de 3 cm au moins
  for (const q of held.holes) {
    const tube = { from: [q.x - SLEEVE.radius, q.y - SLEEVE.radius, -DOCK.front - DOCK.long], to: [q.x + SLEEVE.radius, q.y + SLEEVE.radius, -DOCK.front] }
    const gap = held.beam.from[1] - tube.to[1]
    if (gap < 0 || gap > 2 || tube.from[2] > held.from[2] - 10 || DOCK.plug < DOCK.front + 30) wrong.add('manchon de l’aspirateur mal tenu')
    for (const w of wood) if (overlap(tube, w)) wrong.add(`manchon de l’aspirateur dans ${w.name}`)
  }
  held.holes.forEach((a, i) => { if (a.x - SLEEVE.radius < held.from[0] + 12 || a.x + SLEEVE.radius > held.to[0] - 12 || a.y - SLEEVE.radius < held.from[1] + 12 || held.holes.slice(i + 1).some((b) => Math.abs(a.x - b.x) < 2 * SLEEVE.radius + 12)) wrong.add('trou de la planche trop près d’un bord') })
  for (const s of held.screws) if (s.at[1] - 10 < held.beam.from[1] || s.at[1] + 10 > held.beam.to[1] || s.at[2] + s.long + 2 > held.beam.to[2] - 4 || l.bolts.some((b) => b.dir[2] && Math.hypot(b.at[0] - s.at[0], b.at[1] - s.at[1]) < 16) || l.bolts.some((b) => b.dir[1] && Math.hypot(b.at[0] - s.at[0], b.at[2] - Math.max(s.at[2], Math.min(s.at[2] + s.long + 2, b.at[2]))) < 9)) wrong.add(`vis de la planche des tuyaux mal placée en ${s.at.map(Math.round)}`)
  // celle de derrière : sur sa traverse, elle sur les deux poutres, dans aucun bois ; chaque tuyau y passe tout droit
  const rear = rearHolder(l)
  // le tuyau à main va partout, de chaque côté, avec du mou, sans compter son embout
  for (const side of ['left', 'right']) {
    console.log(`      tuyau à main, ${side} : ${Math.round(reachOf(l, side))} mm jusqu'au plus loin`)
    if (HAND < reachOf(l, side) + HAND_EASE) wrong.add(`tuyau à main trop court (${side})`)
    if (lengthOf(handOf(side)) > HAND) wrong.add(`tuyau à main dessiné trop long (${side})`)
  }
  // leurs tuyaux ne touchent jamais le sol, et pendent à des boucles pas trop écartées
  for (const id of ['left', 'right']) {
    const { way } = hoses(l)[id]
    for (const p of way) if (p[1] - HOSE.radius < l.ground(p[0]) + 12) wrong.add(`tuyau par terre en ${p.map(Math.round)}`)
    const xs = slings(l).filter((s) => s.id === id).map((s) => s.x).sort((a, b) => a - b)
    console.log(`      boucles ${id} : ${xs.map(Math.round).join(', ')}`)
    // le serflex de la poutre de niveau : autour d'elle et du tuyau, dans rien d'autre
    const strap = beamTies(l).find((s) => s.id === id)
    if (!strap?.beam || strap.beam.mark !== (id === 'left' ? 'H2' : 'H6')) wrong.add('serflex de H2 ou H6 perdu')
    else strap.way.slice(1).forEach((p, i) => {
      for (let t = 0; t <= 1; t += 0.1) {
        const at = p.map((v, k) => strap.way[i][k] * (1 - t) + v * t)
        for (const q of [...l.pieces, ...l.rails]) if (overlap(around(at, 1.8), q)) wrong.add(`serflex de ${strap.beam.mark} dans ${q.name}`)
        for (const c of power(l).cords) if (c.way.some((w) => overlap(around(w, 4), around(at, 1.8)))) wrong.add(`serflex de ${strap.beam.mark} dans un câble`)
        if (way.some((w) => Math.hypot(...w.map((v, k) => v - at[k])) < HOSE.radius)) wrong.add(`serflex de ${strap.beam.mark} dans le tuyau`)
      }
    })
    if (xs.length < 3 || xs.some((x, i) => i && x - xs[i - 1] > 650)) wrong.add('tuyau mal pendu')
  }
  // les arrivées du tuyau à main : leur planchette contre le dos de la poutre, le trou dedans, aucun réglage ni bois devant
  for (const k of backers(l)) {
    for (const q of [...wood, ...drill]) if (overlap(k, q)) wrong.add(`${k.what} dans ${q.name}`)
    for (const c of power(l).cords) if (c.way?.some((p) => overlap(around(p, 4), k))) wrong.add(`${k.what} contre un câble`)
    if (k.y - SLEEVE.radius - k.from[1] < 12 || k.y + SLEEVE.radius > k.beam.from[1]) wrong.add('trou d’une arrivée mal placé')
    // le manchon traverse sa planchette, appuie presque sous la poutre, et ne touche rien d'autre
    const tube = { from: [k.x - SLEEVE.radius, k.y - SLEEVE.radius, -PORT_FRONT - SLEEVE.long], to: [k.x + SLEEVE.radius, k.y + SLEEVE.radius, -PORT_FRONT] }
    if (tube.from[2] > k.from[2] - 10 || k.beam.from[1] - tube.to[1] > 2 || SLEEVE.stop < PORT_FRONT + 40 || SLEEVE.inside < HOSE.radius) wrong.add('manchon mal tenu')
    for (const q of wood) if (overlap(tube, q)) wrong.add(`manchon dans ${q.name}`)
    if (BACKER.screws.some(([a, b]) => Math.abs(a) > BACKER.wide / 2 - 12 || k.to[1] + b - 10 < k.beam.from[1] || k.to[1] + b + 10 > k.beam.to[1])) wrong.add('vis de planchette hors de la poutre')
    if (l.bolts.some((b) => Math.abs(b.at[0] - k.x) < HOSE.radius + 12 && b.at[2] > k.to[2] && b.at[1] - b.over < k.y + HOSE.radius && b.at[1] > -300)) wrong.add('un réglage devant une arrivée')
  }
  for (const k of [rear, rear.beam]) for (const q of [...wood, ...drill, ...(k === rear ? [rear.beam] : [])]) if (overlap(k, q)) wrong.add(`${k.what} dans ${q.name ?? q.what}`)
  if (rear.sides.length !== 2 || rear.sides.some((p) => !near(p.to[1], rear.beam.from[1])) || rear.pins.some((s) => !rear.sides.some((p) => s.at[0] - 10 > p.from[0] && s.at[0] + 10 < p.to[0]))) wrong.add('traverse des tuyaux mal posée')
  if (l.bolts.some((b) => overlap(rear.beam, { from: [b.at[0] - 9, b.at[1] - (b.over ?? 0), b.at[2] - 9], to: [b.at[0] + 9, b.at[1] + (b.dir[1] ? b.length : 9), b.at[2] + 9] }))) wrong.add('traverse des tuyaux sur un réglage')
  for (const h of [hoses(l), hoses(l, 0, true)].flatMap((q) => Object.values(q))) for (const p of h.way) if (p[2] > rear.from[2] - 2 && Math.abs(p[0] - l.vacuum) < 170 && p[1] < 0 && !rear.holes.some((q) => Math.hypot(p[0] - q.x, p[1] - q.y) < 0.5)) wrong.add(`${h.label} pas droit entre les deux planches`)
  // le flexible, branché sur chacun : jamais devant les tables, ni dans le bois, ni dans l'aspirateur au-dessus de sa prise
  const deck = separatorBox(l)
  const crate = [...deck.walls, deck.lid, deck.door].map((k) => ({ name: k.what, from: k.from, to: k.to }))
  const drain = toVacuum(l)
  const frames = [...skids(), ...machines().filter((m) => m.bay === 0).flatMap((m) => m.blocks)].map((k) => ({ name: k.what, from: k.from, to: k.to }))
  const rods = l.bolts.filter((q) => q.use === 'Niveau').map((b) => ({ name: 'un réglage', from: [b.at[0] - 9, b.at[1] - b.over - BOLT.head, b.at[2] - 9], to: [b.at[0] + 9, b.at[1] + b.length - b.over, b.at[2] + 9] }))
  // l'embase, large et basse, puis la cuve et la tête, rondes, plus en retrait
  const [foot, centre] = [l.ground(l.vacuum), -VACUUM.front - VACUUM.depth / 2]
  const body = [{ from: vacuum.from, to: [vacuum.to[0], foot + 135, -VACUUM.front] }, { from: [l.vacuum - 165, foot, centre - 165], to: [l.vacuum + 165, foot + 576, centre + 165] },
    // sa poignée, une barre fine en travers, plus basse sur ses côtés
    ...[[142, 655], [105, VACUUM.height]].map(([k, up]) => ({ from: [l.vacuum - k, foot + 520, centre - 13], to: [l.vacuum + k, foot + up, centre + 13] }))]
  const lines = [['tuyau de la caisse à l’aspirateur', drain, HOSE.radius], ...[hoses(l), hoses(l, 0, true)].flatMap((q) => Object.values(q)).map((h) => [`flexible de ${h.label}`, hookUp(l, h), HOSE.pipe])]
  for (const [name, way, r] of lines) {
    for (const p of way) {
      if (p[2] + r > 0) wrong.add(`${name} devant l’établi`)
      for (const q of [...wood.filter((k) => k !== vacuum), ...frames, ...crate, ...rods, held, rear, rear.beam]) {
        const hole = q === held && held.holes.some((h) => Math.hypot(p[0] - h.x, p[1] - h.y) + r <= HOLDER.hole)
        if (!hole && overlap(around(p, r * 0.95), q)) wrong.add(`${name} dans ${q.name ?? q.what} en ${p.map(Math.round)}`)
      }
      // il finit dans sa prise, au milieu de la cuve
      if (!(way === drain && far(p, drain.at(-1)) < 90) && body.some((k) => overlap(around(p, r * 0.95), k))) wrong.add(`${name} dans l’aspirateur en ${p.map(Math.round)}`)
      for (const c of power(l).cords) if (c.way.some((q) => far(p, q) < r + CABLE[c.kind])) wrong.add(`${name} dans ${c.label} en ${p.map(Math.round)}`)
      for (const [planer, set] of [[false, hoses(l)], [true, hoses(l, 0, true)]]) for (const h of Object.values(set)) if (far(p, h.end) > 60 && h.way.some((q) => far(p, q) < r + HOSE.radius - 1)) wrong.add(`${name} contre ${h.label}${planer ? ' (dégauchisseuse)' : ''} en ${p.map(Math.round)}`)
      if (way !== drain && drain.some((q) => far(p, q) < r + HOSE.radius)) wrong.add(`${name} contre le tuyau de la caisse en ${p.map(Math.round)}`)
    }
  }
  console.log(`      caisse à copeaux ${Math.round(deck.room)} L, tuyau vers l’aspirateur ${Math.round(lengthOf(drain))}, flexible ${lines.slice(1, 5).map(([, w]) => Math.round(lengthOf(w))).join(', ')}`)
  for (const h of Object.values(hoses(l))) for (const p of hookUp(l, h)) {
    if (p[2] + HOSE.pipe > 0) wrong.add(`flexible de ${h.label} devant l’établi de ${Math.round(p[2] + HOSE.pipe)} mm`)
    for (const q of wood) if (q !== vacuum && overlap(around(p, HOSE.pipe * 0.95), q)) wrong.add(`flexible de ${h.label} dans ${q.name} en ${p.map(Math.round)}`)
    if (p[0] + HOSE.pipe > l.vacuum - VACUUM.width / 2 && p[2] < -VACUUM.front && p[1] > -400 && p[1] - HOSE.pipe < l.ground(l.vacuum) + 576 + 40) wrong.add(`flexible de ${h.label} dans l’aspirateur`)
  }
  const cords = power(l).cords
  router.group.removeFromParent()
  for (const t of [0, 0.5, 1]) {
    router.align(t)
    router.group.updateMatrixWorld(true)
    const table = router.meshes.filter((q) => q.key !== 'affleureuse-vis').map((q) => { const b = boxOf(q.mesh, q.label); return { ...b, from: [b.from[0] + l.bays[1].x, b.from[1], b.from[2]], to: [b.to[0] + l.bays[1].x, b.to[1], b.to[2]] } })
    const both = hoses(l, t)
    // les câbles, contre la vraie table : la rallonge sort de son enrouleur
    for (const c of cords) for (const p of c.way) for (const q of table) if (!/Enrouleur/.test(q.name) && overlap(around(p, CABLE[c.kind] * 0.95), q)) wrong.add(`${c.label} dans ${q.name} en ${p.map(Math.round)}`)
    const back = table.find((q) => q.name.includes('Fond du carter'))
    if (Math.abs(back.from[2] - both.router.way[0][2]) > 0.6 || Math.abs((back.from[0] + back.to[0]) / 2 - both.router.way[0][0]) > 1) wrong.add('tuyau à côté du carter')
    for (const [id, hose] of Object.entries(both)) for (const p of hose.way) {
      const b = around(p, HOSE.radius * 0.95)
      const inHole = holesOf(l).some((h) => Math.hypot(p[0] - h.x, p[1] - h.y) + HOSE.radius <= HOLE.radius)
      if (overlap(b, held) && !held.holes.some((h) => Math.hypot(p[0] - h.x, p[1] - h.y) + HOSE.radius <= HOLDER.hole)) wrong.add(`${hose.label} dans la planche des tuyaux`)
      for (const q of wood) if (q.name === 'Fond' ? !inHole && overlap({ from: [b.from[0], b.from[1], p[2] - 1], to: [b.to[0], b.to[1], p[2] + 1] }, q) : overlap(b, q)) wrong.add(`${hose.label} dans ${q.name} en ${p.map(Math.round)}`)
      if (far(p, hose.way[0]) > 45) for (const q of [...saw, ...frame, ...drill, ...table]) if (overlap(b, q)) wrong.add(`${hose.label} dans ${q.name} en ${p.map(Math.round)}`)
      for (const c of cords) if (c.way.some((q) => far(p, q) < HOSE.radius + CABLE[c.kind])) wrong.add(`${hose.label} dans ${c.label} en ${p.map(Math.round)}`)
      if (wire.some((q) => far(p, q) < HOSE.radius)) wrong.add(`${hose.label} dans le câble de la scie en ${p.map(Math.round)}`)
    }
    if (Object.values(both).some((h) => h.way.some((p) => p[2] - HOSE.radius < l.rows.derrière - WALL_GAP))) wrong.add('tuyau dans le mur')
    const all = Object.values(both)
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => { const hit = a.way.find((p) => b.way.some((q) => far(p, q) < 2 * HOSE.radius)); if (hit) wrong.add(`${a.label} contre ${b.label} en ${hit.map(Math.round)}`) }))
  }
  // sous les arrivées : la raboteuse rangée, tirée devant, et les boîtes d'outils
  {
    const { toolBoxes } = await import('../src/calc/tools.ts')
    const low = [...toolBoxes(l).map((t) => ({ ...t, name: t.tool.name })), { name: 'raboteuse rangée', from: [1734, -856, -633], to: [2313, -241, 9] }]
    const { left, right } = hoses(l)
    for (const h of [left, right]) for (const p of h.way) for (const q of low) if (overlap(around(p, HOSE.radius), q)) wrong.add(`${h.label} dans ${q.name}`)
    for (const k of backers(l)) for (const q of low) if (q.from[0] < k.to[0] && q.to[0] > k.from[0] && q.to[1] > k.from[1] - 5) wrong.add(`${k.what} barre ${q.name}`)
  }
  // la dégauchisseuse à la place de la scie, sur le même tuyau : ni elle, ni son cadre, ni son câble, ni le bois qui sort
  {
    const { createPlaner } = await import('../src/planer.ts')
    const [body, lead] = [machines().find((m) => m.id === 'raboteuse').blocks.map((k) => shift(k, 0)), []]
    for (const { what, object } of createPlaner()) { object.updateMatrixWorld(true); object.traverse((o) => {
      if (!o.isMesh || what.endsWith('sortie des copeaux')) return
      if (!what.endsWith('câble')) return void body.push(boxOf(o, what))
      const at = o.geometry.attributes.position
      for (let i = 0; i < at.count; i++) lead.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).toArray())
    }) }
    body.push({ name: 'bois raboté', from: [-3000, 0, PLANER.center - PLANER.pass[0] / 2], to: [1000, PLANER.pass[1], PLANER.center + PLANER.pass[0] / 2] })
    const { POWER_STRIP } = await import('../src/calc/power.ts')
    const strip = { name: 'multiprise', from: [-START.bay / 2, POWER_STRIP.y, -649 - POWER_STRIP.wide / 2], to: [-START.bay / 2 + POWER_STRIP.deep + POWER_STRIP.plug.long, POWER_STRIP.y + POWER_STRIP.long, -649 + POWER_STRIP.wide / 2] }
    const all = hoses(l, 0, true)
    for (const p of all.saw.way) {
      const b = around(p, HOSE.radius * 0.95)
      for (const q of [...wood, ...body, strip]) if (overlap(b, q)) wrong.add(`${all.saw.label} dans ${q.name} en ${p.map(Math.round)}`)
      if (lead.some((q) => far(p, q) < HOSE.radius)) wrong.add(`${all.saw.label} dans son câble en ${p.map(Math.round)}`)
      for (const c of cords) if (c.way.some((q) => far(p, q) < HOSE.radius + CABLE[c.kind])) wrong.add(`${all.saw.label} dans ${c.label} en ${p.map(Math.round)}`)
      for (const o of [all.router, all.left, all.right]) if (o.way.some((q) => far(p, q) < 2 * HOSE.radius)) wrong.add(`${all.saw.label} contre ${o.label}`)
    }
    for (const p of lead) if (body.slice(0, -1).some((q) => p.every((v, i) => v > q.from[i] + 6 && v < q.to[i] - 6))) wrong.add(`câble de la dégauchisseuse dans elle en ${p.map(Math.round)}`)
    console.log(`      ${all.saw.label} ${Math.round(all.saw.long)}`)
  }
  router.align(0)
  const { createDrill } = await import('../src/drill.ts')
  const tool = createDrill().flatMap(({ what, object }) => { object.updateMatrixWorld(true); const list = []; object.traverse((o) => o.isMesh && list.push(shift(boxOf(o, what), l.bays[2].x))); return list })
  for (const side of ['left', 'right']) for (const p of handOf(side)) for (const q of [...wood, ...tool]) if (overlap(around(p, HOSE.radius * 0.9), q) ) wrong.add(`tuyau à main dans ${q.name} en ${p.map(Math.round)}`)
  // tenu dans sa boîte, à la perceuse : il passe pile par les deux trous, sans toucher la machine ni le bois, et l'embout arrive près de la mèche, au-dessus de la semelle
  {
    const { TRAYS, platesOf, cornerOf } = await import('../src/calc/boxes.ts')
    const { DRILL } = await import('../src/calc/machines.ts')
    const { way, from, to } = drillHand(l)
    const t = TRAYS.find((q) => q.pass)
    const c = cornerOf(t, START.depth)
    if (lengthOf(way) > HAND) wrong.add(`tuyau à main trop court pour sa boîte : ${Math.round(lengthOf(way))}`)
    console.log(`      tuyau à main, à la perceuse : ${Math.round(lengthOf(way))} mm`)
    const holed = platesOf(t).filter((p) => p.hole)
    if (holed.length !== 2) wrong.add('boîte du tuyau sans ses deux trous')
    for (const p of holed) {
      const { at: [a, b], half: [w, h] } = p.hole
      if (a - w < 12 || a + w > p.wide - 12 || b - h < 6 || b + h > p.high - 5) wrong.add(`trou trop près du bord : ${p.label}`)
      const x = c[0] + p.at[0] + 1.5
      const [y, z] = [from[1] - (x - from[0]), c[2] + p.at[2] - a]
      if (!near(y, c[1] + b) || !near(z, from[2])) wrong.add(`tuyau pas en face du trou : ${p.label}`)
    }
    for (const p of way) for (const q of [...wood, ...tool]) if (overlap(around(p, HOSE.radius * 0.9), q)) wrong.add(`tuyau de la perceuse dans ${q.name} en ${p.map(Math.round)}`)
    for (const o of TRAYS) if (o !== t) { const k = cornerOf(o, START.depth); for (const p of way) if (overlap(around(p, HOSE.radius), { from: k, to: [k[0] + o.wide, k[1] + o.high + 160, k[2] + o.deep] })) wrong.add(`tuyau de la perceuse dans ${o.label}`) }
    for (let n = 0; n <= 1; n += 0.05) { const p = from.map((v, i) => v + (to[i] - v) * n); for (const q of [...wood, ...tool]) if (overlap(around(p, 20 + (NOZZLE.mouth[1] / 2 - 20) * n), q)) wrong.add(`embout de la perceuse dans ${q.name}`) }
    if (Math.hypot(to[0] - l.bays[2].x, to[2] - DRILL.column - DRILL.reach) > 40 || to[1] < 40 || to[1] > 130) wrong.add(`embout loin de la mèche ${to.map(Math.round)}`)
  }
  for (const side of ['left', 'right']) {
    const { from, to } = nozzleOf(side)
    for (let t = 0; t <= 1; t += 0.05) { const p = from.map((v, i) => v + (to[i] - v) * t); for (const q of [...wood, ...tool]) if (overlap(around(p, 20 + (NOZZLE.mouth[1] / 2 - 20) * t), q)) wrong.add(`embout dans ${q.name}`) }
    if (to[1] > 15 || to[0] > l.right || to[0] < l.left) wrong.add('embout loin de la table')
  }
  for (const hose of Object.values(hoses(l))) for (const p of hookUp(l, hose)) for (const q of wood) if (q !== vacuum && overlap(around(p, HOSE.pipe * 0.9), q)) wrong.add(`flexible dans ${q.name}`)
  verify('tuyaux des copeaux', [...wrong])
  console.log(`      ${Object.values(hoses(l)).map((h) => `${h.label} ${Math.round(h.long)}`).join(', ')}`)
}
// ---- boîtes à accrocher : les crans s'emboîtent, le crochet coiffe le fond ----
{
  const { BOX, CASE, cornerOf, GUN, platesOf, TRAYS } = await import('../src/calc/boxes.ts')
  const wrong = new Set()
  const inside = ([x, y], ring) => ring.reduce((odd, [ax, ay], i) => { const [bx, by] = ring[(i + 1) % ring.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd }, false)
  const fond = l.pieces.filter((p) => p.name === 'Fond')
  for (const t of TRAYS) {
    const plates = platesOf(t)
    const corner = cornerOf(t, START.depth)
    const n = (p) => [p.u[1] * p.v[2] - p.u[2] * p.v[1], p.u[2] * p.v[0] - p.u[0] * p.v[2], p.u[0] * p.v[1] - p.u[1] * p.v[0]]
    const has = (p, q) => {
      const d = q.map((v, i) => v - p.at[i])
      const [a, b, c] = [p.u, p.v, n(p)].map((w) => w.reduce((s, v, i) => s + v * d[i], 0))
      return c > 0 && c < BOX.wall && inside([a, b], p.outline)
    }
    // point par point : jamais deux planches au même endroit, et aucun trou dans l'enveloppe des joints
    const [tall, T, over] = [plates[0].high, BOX.wall, 2 * BOX.wall + PANEL + BOX.play]
    // de 2 en 2 pour la grande : aucune planche de 3 ne passe entre deux points
    const pace = 2
    for (let x = 0.5; x < t.wide; x += pace) for (let y = 0.5; y < tall; y += pace) for (let z = T - over + 0.5; z < t.deep; z += pace) {
      const count = plates.filter((p) => has(p, [x, y, z])).length
      const shell = z > 0 ? y < t.high && (x < T || x > t.wide - T || y < T || z < T || (!t.open && z > t.deep - T)) || (z < T && y < tall) : y > tall - T || (z < T - over + T && y > tall - BOX.lip)
      if (count !== (shell ? 1 : 0)) wrong.add(`${t.label} : ${count} planche(s) en ${[x, y, z]}`)
    }
    const whole = { from: [corner[0], corner[1], corner[2]], to: [corner[0] + t.wide, corner[1] + tall, corner[2] + t.deep] }
    if (!fond.some((p) => near(corner[1] + tall - T, p.to[1]) && near(corner[2], p.to[2]) && whole.from[0] > p.from[0] + 10 && whole.to[0] < p.to[0] - 10)) wrong.add(`${t.label} ne coiffe pas le fond`)
    const back = { from: [corner[0], corner[1] + tall - BOX.lip, corner[2] + T - over], to: [corner[0] + t.wide, corner[1] + tall, corner[2] + 2 * T - over] }
    for (const p of l.pieces) if (overlap(back, p) || overlap(whole, p)) wrong.add(`${t.label} dans ${p.name}`)
    if (l.lamps.some((q) => Math.abs(q.x - t.x) < t.wide / 2 + 30) || TRAYS.some((o) => o !== t && Math.abs(o.x - t.x) < (o.wide + t.wide) / 2 + 10)) wrong.add(`${t.label} contre une lampe ou l'autre boîte`)
  }
  // l'étui à mèches : dans son support, avec un peu de jeu, et ses mèches dedans
  const holder = TRAYS.find((t) => t.id === 'mèches')
  const spare = [holder.wide - 2 * BOX.wall - CASE.wide, holder.deep - (holder.open ? 1 : 2) * BOX.wall - CASE.deep]
  if (!holder.open) wrong.add('devant du support : le tiroir de l’étui ne s’ouvre plus')
  if (spare.some((v) => v < 1 || v > 4) || CASE.cols.length * CASE.rows.length !== 90 || CASE.cols.some((x) => x < 8 || x > CASE.wide - 8) || CASE.rows.some(([, z]) => z < 8 || z > CASE.deep - 8)) wrong.add('étui à mèches mal posé')
  if (holder.bottom < 200 || -START.depth + holder.deep > SAW.fence - 20) wrong.add('étui à mèches sur le passage des planches')
  // perceuse, visseuse, niveau et chargeurs : dans leur boîte, au-dessus du passage des planches, loin de tout et les unes des autres
  {
    const made = createMachine(l, ['scie', 'affleureuse', 'perceuse'], null)
    made.group.updateMatrixWorld(true)
    const all = made.locate('boîtes').map((b) => ({ from: b.min.toArray(), to: b.max.toArray() }))
    if (all.length !== TRAYS.length + 8) wrong.add('outil accroché pas dessiné')
    const guns = all.slice(TRAYS.length + 1)
    const press = made.locate('perceuse').map((b) => ({ from: b.min.toArray(), to: b.max.toArray() }))
    const lamps = l.lamps.map((q) => q.x)
    for (const [i, id] of ['visseuse', 'perceuse', 'niveau', 'chargeur-1', 'chargeur-2'].entries()) {
      const [g, n] = [guns[i], TRAYS.findIndex((t) => t.id === id)]
      const [t, c] = [TRAYS[n], cornerOf(TRAYS[n], START.depth)]
      // le corps dépasse derrière la batterie, par-dessus le bord du fond
      if (i < 2) {
        const gun = GUN[id === 'perceuse' ? 'drill' : 'driver']
        if (c[1] + BOX.wall + gun.reach - 2 * GUN.axis < fond[0].to[1] + BOX.wall + 5) wrong.add(`${id} : le corps touche le fond`)
        g.from[2] = c[2] + BOX.wall
      }
      if (g.from[0] < c[0] - 5 || g.to[0] > c[0] + t.wide + 5 || !near(g.from[1], c[1] + BOX.wall)) wrong.add(`${id} mal posée`)
      if (t.bottom < 200 || g.to[2] > SAW.fence - 20) wrong.add(`${id} sur le passage des planches`)
      if (all.some((o, k) => k !== TRAYS.length + 1 + i && k !== n && overlap(o, g)) || l.pieces.some((p) => overlap(p, g)) || press.some((p) => overlap(p, g))) wrong.add(`${id} dans autre chose`)
      if (lamps.some((x) => x + 40 > g.from[0] && x - 40 < g.to[0])) wrong.add(`${id} contre une lampe`)
    }
    // cutters et crayons : dans leur boîte, sans se toucher, loin des lampes
    const { CUTTERS } = await import('../src/calc/boxes.ts')
    const pot = TRAYS.find((t) => t.id === 'crayons')
    const home = cornerOf(pot, START.depth)
    const knives = Object.values(CUTTERS).sort((a, b) => a.at - b.at)
    knives.forEach((c, i) => { if (c.at - c.wide / 2 < (i ? knives[i - 1].at + knives[i - 1].wide / 2 : 0) + 1 || c.at + c.wide / 2 > pot.wide - 2 * BOX.wall - 1) wrong.add('cutters trop serrés') })
    for (const g of all.slice(TRAYS.length + 6)) if (g.from[0] < home[0] || g.to[0] > home[0] + pot.wide || g.from[1] < home[1] + BOX.wall - 0.1 || g.from[2] < home[2] + BOX.wall || g.to[2] > home[2] + pot.deep + 30) wrong.add(`cutters ou crayons hors de leur boîte ${JSON.stringify(g)}`)
    if (all[TRAYS.length + 6].to[2] > home[2] + 40 + BOX.wall) wrong.add('cutters sur les crayons')
    const { BIN_USES } = await import('../src/calc/tools.ts')
    if (BIN_USES.length !== l.bins.length || made.locate('bacs').length !== l.bins.length + 1) wrong.add('bac sans nom, ou clés pas dessinées')
    // l'homme : sa taille pile, les pieds au sol, devant les tables, sans rien toucher
    const { PERSON } = await import('../src/person.ts')
    const [man] = made.locate('homme')
    if (Math.abs(man.max.y - man.min.y - PERSON.high) > 0.01 || Math.abs(man.min.y - l.ground(0)) > 0.01 || man.min.z < 0) wrong.add(`homme mal posé : ${JSON.stringify(man)}`)
    if (!press.length) wrong.add('perceuse à colonne introuvable')
    // les boîtes d'outils : posées sur leur étage, entre les poteaux, sans rien toucher
    const { toolBoxes, TOOLS } = await import('../src/calc/tools.ts')
    const crates = toolBoxes(l)
    if (made.locate('outils').length !== TOOLS.length) wrong.add('boîte d’outil pas dessinée')
    const over = Math.min(...l.chests[0].box.map((k) => k.from[1]))
    const rods = l.bolts.filter((q) => q.use === 'Niveau').map((b) => ({ from: [b.at[0] - 9, b.at[1] - b.over - BOLT.head, b.at[2] - 9], to: [b.at[0] + 9, b.at[1], b.at[2] + 9] }))
    for (const [i, a] of crates.entries()) {
      const deck = l.rack.shelf
      if (a.from[0] < deck.from[0] || a.to[0] > deck.to[0] || a.from[2] < l.rack.lip.to[2] || a.to[1] > over - 20) wrong.add(`${a.tool.name} dépasse de son étage`)
      for (const q of [...l.pieces, l.rack.lip, ...rods, ...crates.slice(i + 1)]) if (overlap(a, q)) wrong.add(`${a.tool.name} dans ${q.name ?? q.what ?? q.tool?.name ?? 'un réglage'}`)
      // posée sur l'étage, ou sur d'autres boîtes qui portent son milieu
      const mid = [(a.from[0] + a.to[0]) / 2, (a.from[2] + a.to[2]) / 2]
      if (!near(a.from[1], deck.to[1]) && !crates.some((q) => near(q.to[1], a.from[1]) && q.from[0] < mid[0] && q.to[0] > mid[0] && q.from[2] < mid[1] && q.to[2] > mid[1])) wrong.add(`${a.tool.name} mal portée`)
    }
    made.dispose()
  }
  verify('boîtes à accrocher', [...wrong].slice(0, 6))
}
// ---- rangement du tiroir : rien ne se traverse, tout tient dans le tiroir ----
{
  const { BOX } = await import('../src/calc/boxes.ts')
  const { binAt, binPlates, BINS, letters, load, RACK, rackPlace, roomOf, slats } = await import('../src/calc/organizer.ts')
  const wrong = new Set()
  const { at, inside: room } = rackPlace(l)
  const inside = ([x, y], ring) => ring.reduce((odd, [ax, ay], i) => { const [bx, by] = ring[(i + 1) % ring.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd }, false)
  const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d]
  const place = (p, shift, name) => {
    const [n, base] = [cross(p.u, p.v), p.at.map((v, i) => v + shift[i] + at[i])]
    const world = (a, b, c) => base.map((v, i) => v + p.u[i] * a + p.v[i] * b + n[i] * c)
    const ends = p.outline.flatMap(([a, b]) => [world(a, b, 0), world(a, b, BOX.wall)])
    return { p, n, base, world, name, from: [0, 1, 2].map((i) => Math.min(...ends.map((q) => q[i]))), to: [0, 1, 2].map((i) => Math.max(...ends.map((q) => q[i]))) }
  }
  const all = [...slats().map((p) => place(p, [0, 0, 0], p.label)), ...BINS.flatMap((b) => binPlates(b).map((p) => place(p, binAt(b), `${b.name}, ${p.label}`)))]
  for (const q of all) if (![0, 1, 2].every((i) => q.from[i] > room.from[i] + (i === 1 ? -0.01 : 0.3) && q.to[i] < room.to[i] - (i === 1 ? 2 : 0.3))) wrong.add(`${q.name} dépasse du tiroir`)
  // chaque planche, tâtée tous les 1,4 mm et sur trois couches, contre celles qui l'approchent
  for (const a of all) for (const b of all) {
    if (a === b || !overlap(a, b, 0.02)) continue
    const xs = a.p.outline.map((q) => q[0])
    const ys = a.p.outline.map((q) => q[1])
    search: for (let u = Math.min(...xs) + 0.13; u < Math.max(...xs); u += 1.4) for (let v = Math.min(...ys) + 0.13; v < Math.max(...ys); v += 1.4) for (const c of [0.1, 1.5, 2.9]) {
      const w = a.world(u, v, c)
      if (w.some((q, i) => q < b.from[i] || q > b.to[i])) continue
      const d = w.map((q, i) => q - b.base[i])
      const [e, f, g] = [b.p.u, b.p.v, b.n].map((k) => k.reduce((s, q, i) => s + q * d[i], 0))
      if (g > 0.01 && g < BOX.wall - 0.01 && inside([u, v], a.p.outline) && inside([e, f], b.p.outline)) { wrong.add(`${a.name} dans ${b.name}`); break search }
    }
  }
  // chaque pied est au-dessus d'un creux, et chaque case est prise une fois par étage
  const taken = new Map()
  for (const b of BINS) for (let x = 0; x < b.wide; x++) for (let z = 0; z < b.deep; z++) for (let f = 0; f < b.floors; f++) { const k = [b.at[0] + x, b.at[1] + z, f + (b.on ? 1 : 0)].join(); taken.set(k, (taken.get(k) ?? 0) + 1) }
  const base = [...taken.keys()].filter((k) => k.endsWith(',0'))
  if (base.length !== RACK.cells[0] * RACK.cells[1] || [...taken.values()].some((n) => n !== 1) || base.some((k) => k.split(',').slice(0, 2).some((v, i) => Number(v) >= RACK.cells[i]))) wrong.add('case vide ou prise deux fois')
  // tout ce qui est dessiné reste dans le tiroir, et le poids sous sa charge
  const made = createMachine(l, [null, null, null], null)
  made.group.updateMatrixWorld(true)
  const drawn = made.locate('casiers').map((b) => ({ from: b.min.toArray(), to: b.max.toArray() }))
  if (drawn.length !== BINS.length + 1) wrong.add('boîte pas dessinée')
  if (drawn.some((d) => [0, 1, 2].some((i) => d.from[i] < room.from[i] - 0.1 || d.to[i] > room.to[i] + 0.1))) wrong.add('une boîte sort du tiroir')
  const kg = load()
  if (kg.content + kg.wood > DRAWER.load) wrong.add(`trop lourd : ${kg.content + kg.wood} kg`)
  if (new Set(BINS.map((b) => b.id)).size !== BINS.length || BINS.some((b) => letters(b.name, roomOf(b)[0] + 6) < 6)) wrong.add('nom en double ou illisible')
  console.log(`      visserie ${kg.content.toFixed(1)} kg, bois ${kg.wood.toFixed(1)} kg`)
  made.dispose()
  verify('rangement du tiroir', [...wrong].slice(0, 6))
  console.log(`      ${BINS.length} boîtes, ${all.length} planches`)
}
// ---- modèle CNC : toutes les découpes de 3 mm, chacune une fois, sur la feuille ; dans la vue, aucune boîte dans une autre ----
{
  const { cncPanels, CUT_SHEET, FAMILIES, sheetCount, spanOf } = await import('../src/calc/cnc.ts')
  const { platesOf, TRAYS } = await import('../src/calc/boxes.ts')
  const { binPlates, BINS, slats, TEST } = await import('../src/calc/organizer.ts')
  const { swirlPanels } = await import('../src/calc/separator.ts')
  const { JIGS } = await import('../src/calc/templates.ts')
  const { clampPlates, SMALL_SHEET, smallSheets } = await import('../src/calc/clamp-rack.ts')
  const wrong = new Set()
  const panels = cncPanels()
  // le râtelier : dans ses planches de 300, joints décalés, et leur nombre écrit dans les pages
  for (const { outer } of clampPlates()) if (spanOf(outer).some(([a, b]) => b - a > SMALL_SHEET.side - 2 * SMALL_SHEET.margin)) wrong.add('râtelier : plus grand que sa planche')
  for (const what of ['râtelier', 'tablette']) {
    const [low, high] = [0, 1].map((layer) => clampPlates().filter((p) => p.what === what && p.layer === layer).slice(1).map((p) => p.outer[0][0]))
    if (low.some((a) => high.some((b) => Math.abs(a - b) < 60))) wrong.add('râtelier : joints l’un sur l’autre')
  }
  for (const page of ['pieces', 'decoupe', 'range-bois']) if (!new RegExp(`${smallSheets()} planches de 300 × 300`).test(readFileSync(new URL(`../docs/${page}.md`, import.meta.url), 'utf8'))) wrong.add(`${page} : ${smallSheets()} planches de 300`)
  const wanted = [2 * binPlates(TEST).length + 1, 4 * JIGS.length, swirlPanels().length, TRAYS.reduce((n, q) => n + platesOf(q).length, 0), slats().length + BINS.reduce((n, q) => n + binPlates(q).length, 0), clampPlates().length]
  FAMILIES.forEach((q, i) => {
    const n = panels.filter((p) => p.category === q.name).length
    if (n !== wanted[i]) wrong.add(`${q.name} : ${n} pièces au lieu de ${wanted[i]}`)
  })
  const [wide, high] = [CUT_SHEET.width, CUT_SHEET.height].map((v) => v - 2 * CUT_SHEET.margin)
  for (const p of panels) {
    const rings = [p.outer, ...p.holes]
    if (p.thickness !== 3 || [...rings.flat(2), ...p.position, ...p.rotation].some((v) => !Number.isFinite(v))) wrong.add(`${p.id} : pièce ratée`)
    const [[a, b], [c, d]] = spanOf(p.outer)
    if (Math.max(b - a, d - c) > wide || Math.min(b - a, d - c) > high) wrong.add(`${p.id} : plus grande que la feuille`)
    for (const h of p.holes) for (const [x, y] of h) if (x < a + 1 || x > b - 1 || y < c + 1 || y > d - 1) wrong.add(`${p.id} : trou au bord`)
    for (const { at: [x, y], text } of p.words) if (x < a || x > b || y < c || y > d || !text) wrong.add(`${p.id} : texte dehors`)
  }
  // la boîte de chaque pièce, tournée et posée : elle retombe où la boîte la met
  const placed = (p) => {
    const [[a, b], [c, d]] = spanOf(p.outer)
    const box = new THREE.Box3(new THREE.Vector3((a - b) / 2, (c - d) / 2, -1.5), new THREE.Vector3((b - a) / 2, (d - c) / 2, 1.5))
    return box.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p.position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...p.rotation.map((v) => (v * Math.PI) / 180))), new THREE.Vector3(1, 1, 1)))
  }
  const back = panels.filter((p) => p.category === 'Boîtes du fond')
  let first = 0
  for (const q of TRAYS) {
    const list = platesOf(q)
    const whole = new THREE.Box3()
    for (const p of back.slice(first, first + list.length)) whole.union(placed(p))
    const size = whole.getSize(new THREE.Vector3())
    if (Math.abs(size.x - q.wide) > 0.1 || size.y < q.high - 0.1 || size.z < q.deep - 0.1) wrong.add(`${q.label} : mal remontée, ${size.toArray().map((v) => v.toFixed(1))}`)
    first += list.length
  }
  verify('modèle CNC, contreplaqué de 3 mm', [...wrong].slice(0, 6))
  console.log(`      ${panels.length} pièces, environ ${sheetCount()} feuilles de ${CUT_SHEET.width} × ${CUT_SHEET.height}`)
}
// ---- extincteur : dehors, contre V15, dans aucune pièce, au-dessus du sol, hors du chemin de la raboteuse rangée ----
{
  const { EXTINGUISHER } = await import('../src/calc/layout.ts')
  const wrong = new Set()
  const made = createMachine(l, ['scie', 'affleureuse', 'perceuse'], router)
  made.group.updateMatrixWorld(true)
  const [box] = made.locate('extincteur')
  const post = l.posts.find((p) => p.mark === 'V15')
  if (!box || Math.abs(box.min.x - l.right) > 0.6 || Math.abs(box.max.y - box.min.y - EXTINGUISHER.high) > 6 || box.max.x > l.right + 135) wrong.add('mal posé ou pas à sa taille')
  if (!post || !near(post.to[0], l.right) || l.extinguisher[1] < post.from[1] || l.extinguisher[1] + EXTINGUISHER.high > post.to[1] || Math.abs(l.extinguisher[2] - (post.from[2] + post.to[2]) / 2) > 1) wrong.add('pas sur V15')
  for (const m of made.meshes) if (m.userData.part?.id !== 'extincteur' && box?.clone().expandByScalar(-1).intersectsBox(new THREE.Box3().setFromObject(m))) wrong.add(`touche ${m.userData.unit?.label}`)
  made.dispose()
  verify('extincteur', [...wrong].slice(0, 6))
}
// ---- voir travailler : le bois passe sans rien toucher, la tête non plus, et tout reprend sa place ----
{
  const { STOCK, WORKS } = await import('../src/work.ts')
  const { DRILL } = await import('../src/calc/machines.ts')
  const wrong = new Set()
  const spot = new THREE.Vector3()
  for (const [work, { machine: id, bay, long, guide, rest, ready, still }] of Object.entries(WORKS)) {
    const choice = ['scie', 'affleureuse', 'perceuse']
    choice[bay] = id
    const made = createMachine(l, choice, router)
    router.align(guide ? 1 : 0)
    made.suck(guide ? 1 : 0, 'saw', false)
    made.arm(rest === 'gauche')
    made.group.updateMatrixWorld(true)
    const others = made.meshes.filter((m) => !['homme', 'traits', 'gabarits', 'appui', 'cale-tige', 'brides', 'butée-auto', id, ...(rest ? [] : ['rallonge'])].includes(m.userData.part?.id) && !/Tuyau à main|Embout|embout/.test(m.userData.unit?.label))
    const still0 = new Map(made.meshesOf(id).map((m) => [m, m.matrixWorld.clone()]))
    const boxes = others.filter((m) => m.userData.part?.id !== 'tuyaux').map((m) => [m, new THREE.Box3().setFromObject(m)])
    const head = made.meshesOf(id).filter((m) => /carter|moteur|support de tête|poignée$|sortie|bras articulé|tête|interrupteur|mandrin/.test(m.userData.unit.label))
    const pipes = made.meshes.filter((m) => m.userData.part?.id === 'tuyaux' && /Tuyau de la (scie|dégau)|Réduction/.test(m.userData.unit.label))
    if (!head.length || (id !== 'perceuse' && !pipes.length)) wrong.add(`${work} : rien à contrôler`)
    let moved = 0
    for (let t = 0; t < long; t += 0.1) {
      made.work(work, t)
      made.group.updateMatrixWorld(true)
      const wood = made.stock(work).filter((o) => o.visible).map((o) => new THREE.Box3().setFromObject(o).expandByScalar(-0.6))
      if (!wood.length || wood.some((w) => w.isEmpty() || ![...w.min, ...w.max].every(Number.isFinite))) { wrong.add(`${work} : bois raté à ${t.toFixed(1)} s`); break }
      if (wood.some((w) => w.min.x < 20 - ROOM.wall)) wrong.add(`${work} : bois dans le mur de gauche à ${t.toFixed(1)} s`)
      for (const w of wood) {
        // les longs câbles et les attaches, d'un seul tenant : point par point, sinon par leur boîte
        const wide = boxes.filter(([, q]) => w.intersectsBox(q)).map(([m]) => m)
        for (const m of wide.filter((m) => !['prises', 'câbles', 'technique', 'multiprises'].includes(m.userData.part?.id) && !/Câble|Attaches/.test(m.userData.unit.label))) wrong.add(`${work} : bois dans ${m.userData.unit.label}`)
        for (const m of [...head, ...pipes, ...wide.filter((m) => /Câble|Attaches/.test(m.userData.unit.label))]) {
          const { position } = m.geometry.attributes
          for (let i = 0; i < position.count; i++) if (w.containsPoint(spot.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld))) { wrong.add(`${work} : ${m.userData.unit.label} dans le bois à ${t.toFixed(1)} s`); break }
        }
      }
      for (const m of head) {
        moved = Math.max(moved, still0.get(m).elements[13] - m.matrixWorld.elements[13])
        const { position } = m.geometry.attributes
        for (let i = 0; i < position.count; i += 3) if (spot.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld).y < 0) { wrong.add(`${work} : ${m.userData.unit.label} sous la table à ${t.toFixed(1)} s`); break }
      }
    }
    if (work.startsWith('couper-large')) {
      // chaque passe s'arrête avant l'autre bord, et les deux ensemble coupent toute la largeur
      const left = (t) => {
        made.work(work, t)
        return made.stock(work)[0].parent.children.filter((o) => o.isMesh && o.visible && o.geometry.parameters?.width === STOCK.kerf).length
      }
      const [none, one, two] = [left(0), left(7), left(14.2)]
      if (none !== 80 || one < 30 || one > 48 || two) wrong.add(`${work} : coupe pas finie, ${[none, one, two]}`)
    }
    if (!(still < long) || moved < 40) wrong.add(`${work} : la tête ne descend pas`)
    // pas encore lancée : le bois est posé, la machine n'a pas bougé
    made.work(work, ready)
    made.group.updateMatrixWorld(true)
    if (!made.stock(work).some((o) => o.visible)) wrong.add(`${work} : pas de bois avant de lancer`)
    for (const m of head) if (m.matrixWorld.elements.some((v, i) => Math.abs(v - still0.get(m).elements[i]) > 1e-3)) wrong.add(`${work} : ${m.userData.unit.label} bouge avant de lancer`)
    if (rest) {
      // le bout du morceau gardé touche la butée, de son côté
      const side = rest === 'gauche' ? -1 : 1
      const kept = new THREE.Box3().setFromObject(made.stock(work)[0])
      const stops = made.meshesOf('rallonge').filter((m) => m.userData.unit.label.startsWith('Butée')).map((m) => new THREE.Box3().setFromObject(m))
      const gap = Math.min(...stops.map((b) => (side > 0 ? b.min.x - kept.max.x : kept.min.x - b.max.x)))
      if (stops.length !== 2 || Math.abs(gap) > 0.05) wrong.add(`${work} : pas contre la butée, ${gap}`)
    }
    if (guide) {
      // le long morceau s'appuie au guide de la scie et passe devant la butée, 1 mm derrière lui
      made.work(work, still)
      made.group.updateMatrixWorld(true)
      const long0 = made.stock(work).map((o) => new THREE.Box3().setFromObject(o)).sort((a, b) => b.max.x - b.min.x - a.max.x + a.min.x)[0]
      const face = router.meshes.filter((q) => q.label.includes('Face de la butée, devant')).reduce((a, q) => a.union(new THREE.Box3().setFromObject(q.mesh, true)), new THREE.Box3())
      if (!near(Math.round((long0.min.z - face.max.z) * 10) / 10, 1) || long0.min.x > face.min.x || long0.max.x < face.max.x) wrong.add(`${work} : pas contre la butée`)
    }
    made.work(null)
    made.group.updateMatrixWorld(true)
    for (const [m, q] of still0) if (m.matrixWorld.elements.some((v, i) => Math.abs(v - q.elements[i]) > 1e-3)) wrong.add(`${work} : ${m.userData.unit.label} ne revient pas`)
    made.dispose()
  }
  if (STOCK.drilled.high + STOCK.drilled.scrap > DRILL.chuck - 120) wrong.add('percer : la mèche commence dans le bois')
  router.align(0)
  verify('voir travailler', [...wrong].slice(0, 12))
}
// ---- repères des chevrons : un nom par chevron, cachés au départ, montrés seulement à la demande ----
{
  const made = createMachine(l, [null, null, null], null)
  const names = made.meshes.filter((m) => m.userData.name)
  const wrong = []
  const labels = new Set(names.map((m) => m.userData.unit.label.split(' ')[0]))
  for (const p of l.pieces) if (p.mark && !labels.has(p.mark)) wrong.push(`${p.mark} sans son nom`)
  if (names.some((m) => m.visible)) wrong.push('montrés au départ')
  made.hide(new Set(), new Set())
  if (names.some((m) => m.visible) || made.meshes.some((m) => !m.userData.name && !m.visible && !/^Exemple : (planche 200|petit serre-joint)/.test(m.userData.unit.label))) wrong.push('mal cachés')
  made.hide(new Set(['traverses']), new Set(), true)
  if (names.some((m) => m.visible === (m.userData.part.id === 'traverses'))) wrong.push('mal montrés')
  made.dispose()
  verify('noms des pièces', wrong)
}
// ---- bord des plateaux : traverse ou renfort à fleur partout, sauf au passage du chevron d'appui ; et la bande de la planche de devant l'affleureuse ----
{
  const { BAND, bandScrews } = await import('../src/calc/layout.ts')
  const wrong = []
  const beams = l.pieces.filter((p) => p.name === 'Traverse')
  const front = l.pieces.filter((k) => k.part === 'fleur')
  for (const k of front) if (!near(k.to[2], 0) || !near(k.to[1], -PANEL) || k.to[0] - k.from[0] < 150) wrong.push('renfort pas à fleur')
  for (const top of l.pieces.filter((p) => p.part === 'plateaux')) for (let x = top.from[0] + 1; x < top.to[0]; x += 5) {
    if ([...front, ...beams].some((p) => x >= p.from[0] - 0.1 && x <= p.to[0] + 0.1 && near(p.to[2], 0))) continue
    if (Math.abs(x - l.prop) < 66) continue
    wrong.push(`rien sous le bord en ${Math.round(x)}`)
    break
  }
  const bands = l.pieces.filter((p) => p.part === 'bandes')
  const [k1, k2] = l.pieces.filter((p) => p.part === 'cales').sort((a, b) => a.from[0] - b.from[0])
  if (bands.length !== 1 || !near(bands[0].from[0], k1.to[0]) || !near(bands[0].to[0], k2.from[0])) wrong.push('rien entre les cales')
  if (2 * PANEL - BAND.screw < 4) wrong.push('vis trop longue')
  for (const b of bands) for (const [x, z] of bandScrews(b)) if (x < b.from[0] + 12 || x > b.to[0] - 12 || z > -12 || z < b.from[2] + 12) wrong.push('vis au bord')
  // un boulon de cale derrière un renfort ne se dévisserait plus
  for (const b of l.bolts.filter((o) => o.through[0].part === 'cales')) for (const k of front) if (b.at[2] + 12 > k.from[2]) wrong.push('boulon de cale caché par un renfort')
  verify(`bord des plateaux : renforts à fleur de ${front.map((p) => Math.round(p.to[0] - p.from[0])).join(', ')} mm`, wrong)
}
// ---- chevron d'appui : il glisse jusqu'à sa butée sans rien toucher, tenu entre ses rails et sa bride ; ses rehausseurs sont au ras des tables, et la lame passe au-dessus de lui ----
{
  const { PLANK, plankBox, propBattens, propBeam, propClamps, propLid, lidScrews, propLoad, propRails, propRisers, propStop } = await import('../src/calc/props.ts')
  const { weight } = await import('../src/calc/summary.ts')
  const wrong = new Set()
  const [beam, rails, hold, stop, risers] = [propBeam(l), propRails(l), propLid(l), propStop(l), propRisers(l)]
  const fixed = [...rails, hold, stop]
  const wood = [...l.pieces.flatMap((p) => solidsOf(p).map((q) => ({ ...q, name: `${p.mark} ${p.name}` }))), ...l.stays]
  const nameOf = (q) => q.name || q.what
  const body = [beam]
  for (const s of [...body, ...fixed, ...risers]) {
    for (const q of wood) if (overlap(s, q)) wrong.add(`${nameOf(s) ?? 'chevron'} dans ${nameOf(q)}`)
    for (const q of l.outlets) if (overlap(s, q)) wrong.add(`${nameOf(s) ?? 'chevron'} dans une prise`)
    for (const b of l.bolts) for (const t of solids(b)) if (overlap(s, t)) wrong.add(`${nameOf(s) ?? 'chevron'} dans un boulon`)
  }
  const all = [...fixed, ...risers]
  all.forEach((a, i) => {
    for (const q of all.slice(i + 1)) if (overlap(a, q)) wrong.add(`${a.name} dans ${q.name}`)
    for (const s of body) if (overlap(a, s)) wrong.add(`chevron dans ${a.name}`)
  })
  // les rails sur les deux poutres de niveau, le chevron et sa butée au fond de leurs entailles, jamais plus profondes que le tiers
  const beds = l.pieces.filter((p) => p.name === 'Poutre de niveau' && p.from[0] < l.prop && p.to[0] > l.prop)
  if (beds.length !== 2 || [beam, ...rails].some((p) => beds.some((q) => !near(p.from[1], p === beam ? q.notch.down : q.to[1]) || Math.min(p.to[2], q.to[2]) - Math.max(p.from[2], q.from[2]) < 23))) wrong.add('pas posé sur H5 et H6')
  if (rails.some((p) => !near(p.to[0], beam.from[0] - PROP.play) && !near(p.from[0], beam.to[0] + PROP.play)) || PROP.play > 1) wrong.add('jeu sur les côtés')
  if (!near(stop.to[2], beam.from[2]) || !near(stop.from[1], beds[0].notch.down) || stop.to[1] - 62 < beds[0].from[1] + 3) wrong.add('butée de fond')
  if (beds.some((q) => q.to[1] - q.notch.down > 64 / 3 || !near(q.notch.from, beam.from[0] - PROP.play) || !near(q.notch.to, beam.to[0] + PROP.play)) || rails[0].to[1] - 102 < beds[0].from[1] + 3) wrong.add('entaille')
  if (!near(hold.from[1], beam.to[1] + PROP.play) || hold.to[1] > -BACK.below + 15 || hold.from[2] > beam.from[2]) wrong.add('planche du dessus')
  // rangé contre le poteau du fond à droite : rien dedans, sa vis assez longue, le trou loin de là où il plie
  {
    const { HANG, hangHole, propStored } = await import('../src/calc/props.ts')
    const { RULER } = await import('../src/calc/layout.ts')
    const { post, from, to, at } = propStored(l)
    const kept = { from, to }
    for (const q of [...wood, ...l.outlets]) if (overlap(kept, q)) wrong.add(`chevron rangé dans ${nameOf(q)}`)
    for (const b of l.bolts) for (const t of solids(b)) if (overlap(kept, t) || overlap({ from: [post.from[0], at[1] - 15, at[2] - 15], to: [post.to[0], at[1] + 15, at[2] + 15] }, t)) wrong.add('rangement dans un boulon')
    const e = l.extinguisher
    if (e[2] - 55 < to[2] + 50 || from[2] < post.from[2] - 15 + 8) wrong.add('chevron rangé : contre l’extincteur ou le mur')
    const ruler = -START.depth - PANEL - 8
    if (RULER.over > 0 && to[2] > ruler - 1) wrong.add('chevron rangé devant la règle')
    if (at[1] < -40 || at[1] > post.to[1] - 60 || Math.abs(at[2] - (post.from[2] + post.to[2]) / 2) > 12) wrong.add('vis du rangement mal placée')
    const out = HANG.long - 1.6 - (58 - HANG.sunk) + 1.6 - 1.6
    if (out < 64 + 10 || to[1] > l.floor + 1950) wrong.add(`vis du rangement trop courte : ${out}`)
    // affaibli par le trou : moins chargé là qu'au bord de la table, trou ou pas
    const bend = propLoad(30, 10).stress * ((PROP.risers[1] - hangHole(l)[2]) / (PROP.risers[1] + 113)) * (58 / (58 - HANG.hole))
    if (bend > propLoad(30, 10).stress * 0.75) wrong.add(`chevron trop affaibli par son trou : ${bend}`)
    if (hangHole(l)[2] < 300 || hangHole(l)[2] > 900) wrong.add('trou du chevron mal placé')
  }
  // les rehausseurs sous l'extincteur : rien ne se touche, et il reste libre
  {
    const { perch, perchScrews, propStored, risersStored } = await import('../src/calc/props.ts')
    const { room, storeScrews } = await import('../src/calc/screws.ts')
    const { EXTINGUISHER } = await import('../src/calc/layout.ts')
    const [support, kept] = [perch(l), risersStored(l)]
    const can = { from: l.extinguisher.map((v, i) => v - (i === 1 ? 0 : EXTINGUISHER.radius)), to: l.extinguisher.map((v, i) => v + (i === 1 ? EXTINGUISHER.high : EXTINGUISHER.radius)) }
    const beside = [{ ...propStored(l), name: 'le chevron rangé' }, { ...can, name: 'l’extincteur' }]
    for (const s of [...support.solids, ...kept]) {
      for (const q of [...wood, ...l.outlets, ...beside, ...l.store.guides, ...l.store.stops]) if (overlap(s, q)) wrong.add(`${s.name}, rangé, dans ${nameOf(q)}`)
      for (const b of l.bolts) for (const t of solids(b)) if (overlap(s, t)) wrong.add(`${s.name}, rangé, dans un boulon`)
      if (s.from[1] < l.ground(l.right) + 20) wrong.add('rehausseurs rangés trop bas')
    }
    kept.forEach((a, i) => { for (const q of [...support.solids, ...kept.slice(i + 1)]) if (overlap(a, q)) wrong.add('rehausseurs rangés l’un dans l’autre') })
    if (!readFileSync(new URL('../docs/decoupe.md', import.meta.url), 'utf8').includes(`**${Math.round(support.to[0] - support.from[0])} mm**, le repère A3`)) wrong.add('support : pas dans la page Découpe')
    if (Math.max(...kept.map((p) => p.to[1])) > can.from[1] - 100) wrong.add('pas la place de prendre l’extincteur')
    // à mi-bois : chacun garde sa moitié, et les deux se touchent
    const { beam, solids: [tongue] } = support
    if (!beam.notch || !near(tongue.from[1], beam.notch.down) || beam.notch.down - beam.from[1] < 31 || !near(tongue.from[2], beam.notch.from) || !near(tongue.to[2], beam.notch.to)) wrong.add('support mal emboîté')
    for (const s of perchScrews(l)) {
      const [x, , z] = s.at
      if (x < tongue.from[0] + 12 || x > tongue.to[0] - 12 || z < tongue.from[2] + 11 || z > tongue.to[2] - 11 || s.at[1] - s.long - 2 - 4 < beam.from[1]) wrong.add('vis du support mal placée')
      if (storeScrews(l).some((q) => overlap(room(s), room(q)))) wrong.add('vis du support dans celles de la raboteuse')
      for (const b of l.bolts) for (const t of solids(b)) if (overlap(room(s), t)) wrong.add('vis du support dans un boulon')
    }
  }
  // ses vis : toutes dans un rail, loin des bords, sans ressortir, ni dans un boulon
  for (const { at: [x, , z], long } of lidScrews(l)) {
    const rail = rails.find((p) => x > p.from[0] + 7 && x < p.to[0] - 7 && z > p.from[2] + 15 && z < p.to[2] - 15)
    if (!rail || long - PANEL > rail.to[1] - rail.from[1] - 10) wrong.add('vis de la planche du dessus')
    for (const b of l.bolts) for (const t of solids(b)) if (overlap({ from: [x - 2, hold.from[1] - long + PANEL, z - 2], to: [x + 2, hold.to[1], z + 2] }, t)) wrong.add('vis de la planche du dessus dans un boulon')
  }
  // au milieu de la table, et au ras de son dessus
  const top = l.pieces.find((p) => p.name === 'Plateau droite')
  if (!near((top.from[0] + top.to[0]) / 2, l.prop) || PROP.risers.some((z) => !risers.some((p) => near(p.to[1], 0) && p.from[2] < z && p.to[2] > z)) || PROP.risers.some((z) => z + 29 > PROP.out)) wrong.add('rehausseurs mal placés')
  // la lame, 2 cm sous le bois, à 3 cm au moins du chevron
  if (beam.to[1] > -20 - 30) wrong.add('la lame touche le chevron')
  // la planche, devant le fond et la butée reculée de l'affleureuse ; une moitié coupée porte encore sur ses deux rehausseurs
  const plank = plankBox(l)
  if (plank.from[0] < 1650 || plank.from[2] < BACK_GAP - START.depth || plank.to[2] > AISLE - 500) wrong.add('planche mal posée')
  const middle = PLANK.back + PLANK.long * 0.75
  if (PROP.risers[0] < PLANK.back + PLANK.long / 2 + 30 || PROP.risers[0] > middle - 100 || PROP.risers[1] < middle + 50) wrong.add('une moitié bascule après la coupe')
  // ses deux serre-joints, en diagonale dans les coins : bras sur la planche et sous le bord de la table, barre devant la table et hors de la planche
  const { CLAMP } = await import('../src/calc/outrigger.ts')
  const { createClamp } = await import('../src/outrigger.ts')
  for (const { at, turn, top: high, low } of propClamps(l)) {
    if (high - low > CLAMP.open - 10) wrong.add('serre-joint trop petit')
    const made = createClamp(0, high, low)
    const all = new THREE.Group().add(made.clamp, made.body)
    all.position.set(...at)
    all.rotation.y = turn
    const put = (x, y, z) => new THREE.Vector3(x, y, z).applyEuler(all.rotation).add(all.position).toArray()
    const inside = (v, b) => v.every((n, i) => n > b.from[i] + 0.2 && n < b.to[i] - 0.2)
    // le milieu des deux bras, de 5 mm avant leur bout à 3 cm
    for (const z of [5 - CLAMP.throat + 5, 5 - CLAMP.throat + 30]) {
      if (!inside(put(0, high - 1, z), plank)) wrong.add('serre-joint à côté de la planche')
    }
    // le bras du dessous porte sur 2 cm au moins
    if (![-25, -42].every((z) => [...l.pieces, ...l.stays].some((b) => inside(put(0, low + 1, z), b)))) wrong.add('serre-joint dans le vide')
    // ses faces, point par point : dans rien
    const hard = [...l.pieces, ...l.stays, ...l.outlets, ...fixed, ...risers, ...body, plank]
    const [w, d] = CLAMP.bar
    const boxes = [[[-w / 2, low - 210, 5], [w / 2, high + 30, 5 + d]], [[-12, high, 5 - CLAMP.throat], [12, high + 12, 5]], [[-12, low - 12, 5 - CLAMP.throat], [12, low, 5]], [[-12, low - 105, 1], [12, low - 4, 117]]]
    for (const [a, b] of boxes) for (let x = a[0]; x <= b[0] + 0.01; x += (b[0] - a[0]) / 6) for (let y = a[1]; y <= b[1]; y += 3) for (let z = a[2]; z <= b[2] + 0.01; z += (b[2] - a[2]) / 24) {
      const v = put(x, y, z)
      for (const q of hard) if (inside(v, q)) wrong.add(`serre-joint dans ${q.mark ?? ''} ${q.name ?? q.what ?? 'une prise'}`)
    }
  }
  const { lift, sag, stress, tip, beam: bent } = propLoad(30, 10)
  console.log(`      chevron d’appui : ${Math.round(lift)} kg sous la planche, ${Math.round(sag)} mm, ${stress.toFixed(1)} MPa, H5 ${bent.toFixed(1)} MPa`)
  if (bent > 12) wrong.add(`H5 trop chargée : ${bent} MPa`)
  if (lift > 80 || sag > 16 || stress > 9) wrong.add(`trop chargé : ${lift} kg, ${sag} mm, ${stress} MPa`)
  // le bois de l'établi seul, sans ses machines, le retient
  if (weight(l) * 290 < tip * 1.5) wrong.add(`bascule : ${weight(l) * 290} contre ${tip}`)
  // aucun câble ni tuyau fixe dans le passage
  {
    const made = createMachine(l, [null, null, null], null)
    made.group.updateMatrixWorld(true)
    const spot = new THREE.Vector3()
    for (const m of made.meshes) {
      const { part, unit } = m.userData
      if (!['technique', 'prises', 'tuyaux', 'niveau', 'vis', 'boulons'].includes(part.id) || /Tuyau à main/.test(unit.label)) continue
      const at = m.geometry.attributes.position
      for (let i = 0; i < at.count; i++) {
        spot.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld)
        if ([...body, ...fixed].some((b) => [spot.x, spot.y, spot.z].every((v, k) => v > b.from[k] + 0.1 && v < b.to[k] - 0.1))) { wrong.add(`${unit.label} dans le passage`); break }
      }
    }
    made.dispose()
  }
  const doc = readFileSync(new URL('../docs/decoupe.md', import.meta.url), 'utf8')
  const long = (p) => Math.round(Math.max(...p.to.map((v, i) => v - p.from[i])))
  for (const text of [`| Chevron d'appui, A1 | ${long(beam)} mm |`, `| Rail | ${long(rails[0])} mm |`, `| Planche du dessus | ${long(hold)} × ${hold.to[0] - hold.from[0]} mm |`, `| Barre de rehausseur | ${PROP.bar} mm |`, `| Butée de fond | 58 × ${stop.to[2] - stop.from[2]} mm |`]) if (!doc.includes(text)) wrong.add(`pas dans la page Découpe : ${text}`)
  // les joues, de la même largeur que leur barre
  for (const p of risers) if (!near(p.to[2] - p.from[2], 58)) wrong.add('rehausseur pas de la même largeur partout')
  if (propBattens(l).length !== 7) wrong.add('lambourdes')
  verify('chevron d’appui', [...wrong])
}
// ---- guide de scie, en biais sur la planche : le patin coulisse sans rien toucher, la lame passe loin des rehausseurs et de la table, les deux morceaux tiennent seuls ----
{
  const { CIRCULAR, GUIDE, guideBox, guideBoards, GUIDE_DEEP, guideSticks, guideWeight, SLED, sledPieces } = await import('../src/calc/guide.ts')
  const { PLANK, TRIALS } = await import('../src/calc/props.ts')
  const { sawCut } = await import('./saw-cut.mjs')
  const { ribBars, ribSticks } = await import('../src/calc/summary.ts')
  const wrong = new Set()
  const [guide, sled] = [guideBox(), sledPieces()]
  const [plate, tongue] = sled
  const g = GUIDE.groove
  if (!near(tongue.from[2], g.at) || !near(tongue.to[2], g.at + g.wide) || tongue.from[1] < PANEL - g.deep + 0.5 || !near(plate.from[1], guide.to[1])) wrong.add('languette mal placée')
  if (plate.from[2] < CIRCULAR.guard) wrong.add('patin dans le capot')
  sled.forEach((a, i) => { for (const b of sled.slice(i + 1)) if (overlap(a, b)) wrong.add(`${a.name} dans ${b.name}`) })
  if (GUIDE_DEEP !== 43 || PLANK.thick + GUIDE.beyond > GUIDE_DEEP + GUIDE.least) wrong.add('bois trop épais')
  // le dessin suit : au repos, la planche entière et rien d'autre ; coupée, ses deux morceaux à la même place
  {
    const { CUT_LONG, CUT_STEPS } = await import('../src/calc/guide.ts')
    const made = createMachine(l, [null, null, null], null)
    const seen = (name) => {
      made.group.updateMatrixWorld(true)
      const all = new THREE.Box3()
      for (const m of made.meshes) if (m.userData.part.id === 'appui' && m.userData.unit.label.startsWith(name)) all.expandByObject(m)
      return all.getSize(new THREE.Vector3())
    }
    const count = made.meshes.length
    for (const [n, t] of TRIALS.entries()) {
      made.tryCut(n)
      if (made.meshes.length !== count) wrong.add('animation : des pièces en trop')
      if (!near(seen('Exemple : planche').x, t.wide) || seen('Exemple : morceau').x > 1) wrong.add('animation : mal rangée au repos')
      for (let at = 0; at < CUT_LONG; at += 0.7) {
        made.sawCut(at)
        if (Number.isNaN(seen('').x)) wrong.add('animation : position perdue')
        const wire = made.meshes.find((m) => m.userData.length)
        if (Math.abs(wire.userData.length - 1) > 0.01) wrong.add(`animation : le câble s’allonge, ${wire.userData.length.toFixed(2)}`)
      }
      const open = CUT_STEPS.findIndex((s) => s.id === 'devant')
      made.sawCut(CUT_STEPS.slice(0, open).reduce((n, s) => n + s.long, 0) + 0.1)
      if (Math.abs(seen('Exemple : morceau').z - PLANK.long) > 1 || seen('Exemple : planche').x > 1) wrong.add('animation : les deux morceaux ne font pas la planche')
      made.sawCut(null)
      if (!near(seen('Exemple : planche').x, t.wide) || seen('Exemple : câble').x > 1) wrong.add('animation : mal remise en place')
    }
    made.dispose()
  }
  // l'animation part des rangements : la pièce, à l'heure 0, est pile à sa place rangée
  {
    const { clampHung, CLAMPS, clampPlates, clampRack } = await import('../src/calc/clamp-rack.ts')
    const { ladderBox, pingpongBoxes, rackSamples, toWorld } = await import('../src/calc/wood-rack.ts')
    const { propBeam, propRisers, propStored, risersStored } = await import('../src/calc/props.ts')
    const { CLAMP } = await import('../src/calc/outrigger.ts')
    const { sampleOf } = await import('../src/trips.ts')
    const made = createMachine(l, [null, null, null], null)
    const boxOf = (test) => { made.group.updateMatrixWorld(true); const b = new THREE.Box3(); for (const m of made.meshes) if (test(m.userData.unit)) b.expandByObject(m, true); return b }
    const same = (a, b, play) => ['min', 'max'].every((k) => ['x', 'y', 'z'].every((i) => Math.abs(a[k][i] - b[k][i]) < play))
    const real = (...list) => { const b = new THREE.Box3(); for (const { from, to } of list) b.expandByPoint(new THREE.Vector3(...from)).expandByPoint(new THREE.Vector3(...to)); return b }
    for (const [n, t] of TRIALS.entries()) {
      made.tryCut(n)
      const sample = rackSamples(l)[sampleOf(l, t.wide)]
      if (!sample || !near(sample.to[2] - sample.from[2], PLANK.thick)) { wrong.add('pas de planche pareille dans le range-bois'); continue }
      made.sawCut(0)
      if (!same(boxOf((u) => u.key.startsWith('appui-') && u.label.startsWith('A1') && u.key !== 'appui-rangé'), real(propStored(l)), 0.5)) wrong.add('animation : le chevron ne part pas de son rangement')
      if (!same(boxOf((u) => /^appui-\d/.test(u.key) && u.label.startsWith('Rehausseur')), real(...risersStored(l)), 0.5)) wrong.add('animation : les rehausseurs ne partent pas de leur support')
      const at = sampleOf(l, t.wide)
      if (!same(boxOf((u) => u.key.startsWith('appui-') && u.label.startsWith('Exemple : planche')), boxOf((u) => u.key === `range-exemple-${at}`), 1)) wrong.add('animation : la planche ne part pas du range-bois')
      const [moved, hung] = [boxOf((u) => /^appui-\d/.test(u.key) && /^Serre-joint/.test(u.label)), boxOf((u) => /^râtelier-serre-joint-[0-5]$/.test(u.key))]
      // le bas de la barre mis à part : elle est dessinée plus longue quand elle serre plus épais
      moved.min.y = hung.min.y
      if (!same(moved, hung, 1)) wrong.add('animation : les serre-joints ne partent pas du râtelier')
      // rangé contre rien
      const rest = boxOf((u) => /^râtelier-serre-joint/.test(u.key))
      for (const b of [ladderBox(l), ...Object.values(pingpongBoxes(l))]) if (rest.intersectsBox(real({ from: toWorld(l, b.from), to: toWorld(l, b.to) }))) wrong.add('serre-joints rangés dans l’échelle ou la table')
      if (!same(boxOf((u) => /^appui-\d/.test(u.key) && u.label.startsWith('Guide de scie')), boxOf((u) => u.key === 'guide-rangé'), 1)) wrong.add('animation : le guide ne part pas de H14 et H16')
      made.sawCut(null)
      for (const [name, parts] of [['A1', [propBeam(l)]], ['Rehausseur', propRisers(l, t)]]) if (!same(boxOf((u) => /^appui-\d/.test(u.key) && u.label.startsWith(name)), real(...parts), 0.5)) wrong.add(`animation : ${name} mal posé à la fin`)
    }
    made.dispose()
    const { slots, shelf, screws, wall, top } = clampRack(l)
    if (slots[0] - 15 < shelf.from[2] || slots.at(-1) + 15 > shelf.to[2] || CLAMPS.slot.wide < CLAMP.bar[0] + 2 || wall - shelf.from[0] - CLAMPS.slot.back < CLAMP.bar[1] + 10 || CLAMPS.slot.back < CLAMP.throat + 5) wrong.add('râtelier : serre-joint mal tenu')
    // la tablette des presses : sous les petits, et loin des grands
    const { HUNG: kinds, PRESSES } = await import('../src/calc/clamp-rack.ts')
    const { ledge } = clampRack(l)
    const view = createMachine(l, [null, null, null], null)
    view.group.updateMatrixWorld(true)
    const boxes = new Map()
    for (const m of view.meshes) { const k = m.userData.unit.key; if (/^(râtelier|presse)/.test(k)) boxes.set(k, (boxes.get(k) ?? new THREE.Box3()).expandByObject(m, true)) }
    for (const [a, p] of boxes) if (/^presse/.test(a)) for (const [b, q] of boxes) {
      // une presse touche la planche qu'elle pince, et la planche son chevron
      if (a !== b && !/mur/.test(a + b) && !(/^presses/.test(a) || /^presses/.test(b)) && p.intersectsBox(q) || /^presses/.test(a) && /^râtelier/.test(b) && !/mur/.test(b) && p.intersectsBox(q)) wrong.add(`${a} dans ${b}`)
    }
    view.dispose()
    if (ledge.spots.at(-1)[2] + 25 > slots[kinds.findIndex((v) => v)] - 15) wrong.add('presses sous un grand serre-joint')
    for (const p of [ledge.shelf, ledge.batten]) for (const b of Object.values(pingpongBoxes(l))) if (overlap(p, b)) wrong.add('tablette des presses dans la table')
    if (CLAMPS.slot.back < 29 + 12) wrong.add('râtelier : vis dans une fente')
    for (const p of clampPlates().filter((q) => q.what === 'râtelier')) if (!screws.some((s) => { const u = s.at[2] - (shelf.from[2] + shelf.to[2]) / 2; return u > p.outer[0][0] + 20 && u < p.outer.at(-1)[0] - 20 })) wrong.add('râtelier : un morceau sans vis')
    for (const b of [ladderBox(l), ...Object.values(pingpongBoxes(l))]) for (const p of [shelf, clampRack(l).batten]) if (overlap(p, b)) wrong.add('râtelier dans l’échelle ou la table')
    const { barOf, HUNG } = await import('../src/calc/clamp-rack.ts')
    if (HUNG.length !== CLAMPS.count || Math.min(...HUNG.map((open) => CLAMPS.high + 30 - barOf(open))) < 50) wrong.add('râtelier : un serre-joint touche le sol')
    if (clampHung(l, 0).top > toWorld(l, ladderBox(l).from)[1] || top < 0) wrong.add('râtelier trop haut')
  }
  // le guide et le patin rangés : rien ne se touche, et le chevron se décroche
  {
    const { guideStored } = await import('../src/calc/guide.ts')
    const { propStored, risersStored } = await import('../src/calc/props.ts')
    const { beams, guideBox: hung, sledBox } = guideStored(l)
    const box = l.separator
    for (const a of [hung, sledBox]) for (const b of [...l.pieces, ...l.rails, box, propStored(l), ...risersStored(l)]) if (overlap(a, b)) wrong.add(`guide rangé : ${a.name} dans ${b.mark || b.name || b.what || 'la caisse'}`)
    if (beams.map((p) => p.mark).join() !== 'H14,H16' || beams.some((p) => !near(p.to[1], hung.from[1]) || p.from[0] < hung.from[0] || p.to[0] > hung.to[0])) wrong.add('guide mal posé sur H14 et H16')
    // il passe entre la poutre de devant et le guide
    if (-142 - hung.to[2] < 3 * 17 + 50 || sledBox.from[2] < hung.from[2] || sledBox.to[2] > hung.to[2]) wrong.add('patin : pas la place de le poser sur le guide')
    const made = createMachine(l, [null, null, null], null)
    made.group.updateMatrixWorld(true)
    // ni tuyau ni câble dedans
    const space = new THREE.Box3(new THREE.Vector3(...hung.from), new THREE.Vector3(...hung.to)).expandByScalar(-1)
    const point = new THREE.Vector3()
    for (const m of made.meshes) {
      const at = m.geometry.getAttribute('position')
      if (/^(guide|patin)-rangé$/.test(m.userData.unit.key) || m.userData.part.id === 'appui' || !at) continue
      for (let i = 0; i < at.count; i++) if (space.containsPoint(point.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld))) { wrong.add(`guide rangé : touche ${m.userData.unit.label}`); break }
    }
    for (const [key, want] of [['guide-rangé', hung], ['patin-rangé', { from: [sledBox.from[0], sledBox.from[1] - SLED.tongue, sledBox.from[2]], to: sledBox.to }]]) {
      const b = new THREE.Box3()
      for (const m of made.meshes) if (m.userData.unit.key === key) b.expandByObject(m, true)
      if ([0, 1, 2].some((i) => Math.abs(b.min.getComponent(i) - want.from[i]) > 1 || Math.abs(b.max.getComponent(i) - want.to[i]) > 1)) wrong.add(`${key} : dessin à côté, ${b.min.toArray().map(Math.round)} ${b.max.toArray().map(Math.round)} au lieu de ${want.from.map(Math.round)} ${want.to.map(Math.round)}`)
    }
    made.dispose()
  }
  // le niveau de 1,80 m : entre l'échelle et les serre-joints, son poids entre ses crochets
  {
    const { clampHung, longLevel } = await import('../src/calc/clamp-rack.ts')
    const { ladderBox, toWorld } = await import('../src/calc/wood-rack.ts')
    const spirit = longLevel(l)
    const ladder = ladderBox(l)
    if (spirit.to[1] > ladder.from[1] - 20) wrong.add('niveau dans l’échelle')
    if (toWorld(l, spirit.from)[1] < clampHung(l, 0).top + 50 + 20) wrong.add('niveau dans les serre-joints')
    for (const b of Object.values(pingpongBoxes(l))) if (overlap(spirit, b)) wrong.add('niveau dans la table de ping-pong')
    for (const p of woodRack(l).pieces) if (overlap(spirit, p)) wrong.add('niveau dans le range-bois')
  }
  // le cale-tige : chaque tige sur les deux flancs de son V, serrée par la mâchoire, et les vis assez longues
  {
    const { BLOCK_TOP, seat, VISE } = await import('../src/calc/rod-vise.ts')
    for (let d = VISE.min; d <= VISE.max; d++) {
      const s = seat(d)
      if (s.touch > s.deep - 0.2) wrong.add(`cale-tige : ${d} mm sort du V`)
      if (s.top < 1) wrong.add(`cale-tige : ${d} mm pas serré`)
      if (BLOCK_TOP + s.top + BATTEN.thin + 1.6 + 6.5 > VISE.sunk - 1.6 + VISE.screw) wrong.add(`cale-tige : vis trop courtes pour ${d} mm`)
    }
    if (VISE.large + 4.5 + 5 > VISE.bolts || VISE.small + VISE.large > 58 / 2 || VISE.long / 2 - VISE.bolts < 25) wrong.add('cale-tige : vis trop près')
  }
  // les brides de la perceuse : inserts en plein chevron, à côté du joint et des réglages ; le guide évite la colonne, les tiges sont assez longues, et rien ne touche la machine, même tête descendue
  {
    const { CLAMP_MAX, clampGuide, clampHoles, DRILL_AXIS, DRILL_CLAMP: C, WINDOW } = await import('../src/calc/drill-clamps.ts')
    const { DRILL } = await import('../src/calc/machines.ts')
    const level = l.bolts.filter((b) => b.use === 'Niveau')
    const joint = l.pieces.find((p) => p.name === 'Plateau gauche').to[0]
    for (const [x, z] of clampHoles(l)) {
      if (!l.pieces.some((p) => p.part === 'traverses' && p.from[0] <= x - 12 && p.to[0] >= x + 12 && p.from[2] <= z - 20 && p.to[2] >= z + 20)) wrong.add(`brides : insert en ${z} hors du chevron`)
      if (Math.abs(x - l.bays[2].x) - C.insert < WINDOW + 8 || Math.abs(x - joint) < C.insert + 4) wrong.add(`brides : insert en ${z} trop près d'un bord`)
      if (level.some((b) => Math.hypot(b.at[0] - x, b.at[2] - z) < 20)) wrong.add(`brides : insert en ${z} sur un réglage`)
    }
    for (const away of [C.near, C.face, C.far]) {
      const { face, fence } = clampGuide(away)
      const reach = fence.from[2] - C.holes[0]
      if (fence.from[2] < DRILL.column + 34 + 2) wrong.add(`brides : guide dans la colonne à ${away}`)
      if (reach < C.run[0] || reach > C.run[1]) wrong.add(`brides : fente du guide trop courte à ${away}`)
      if (reach < C.star + 2) wrong.add(`brides : molette contre le guide à ${away}`)
      if (face >= DRILL_AXIS) wrong.add('brides : guide sous la mèche')
    }
    const away = Math.hypot(C.side - C.nose[0], C.stud - C.nose[1])
    if (away < C.slot[0] || away > C.slot[1]) wrong.add('brides : tige hors de la fente')
    if (C.sunk < 1 || C.sunk + 20 > C.deep || C.deep > 30) wrong.add('brides : inserts pas noyés, ou trou trop profond')
    if (CLAMP_MAX < 75) wrong.add('brides : tige trop courte pour un chevron')
    const made = createMachine(l, [null, null, 'perceuse'], null)
    made.group.updateMatrixWorld(true)
    const spot = new THREE.Vector3()
    const points = (m) => Array.from({ length: m.geometry.attributes.position.count }, (_, i) => spot.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld).clone())
    const mine = made.meshes.filter((m) => m.userData.part.id === 'brides')
    const boxOf = (m) => new THREE.Box3().setFromObject(m, true)
    for (const m of made.meshes) if (m.userData.part.id === 'brides-trous' && boxOf(m).max.y > -0.9) wrong.add('brides : un insert dépasse')
    // le mandrin et la tête, descendus de toute la course, et la colonne
    const drill = made.meshes.filter((m) => m.userData.part.id === 'perceuse')
    if (!mine.length || !drill.length) wrong.add('brides : pas dessinées')
    for (const m of mine) {
      const b = boxOf(m)
      if (b.min.y < -C.grip - C.sunk - 0.1) wrong.add(`brides : ${m.userData.unit.label} trop bas`)
      for (const d of drill) for (const down of [0, 90]) {
        if (/semelle/.test(d.userData.unit.label) || (down && /colonne/.test(d.userData.unit.label))) continue
        const q = boxOf(d).expandByScalar(-0.5)
        q.min.y -= down
        q.max.y -= down
        if (q.intersectsBox(b) && points(m).some((p) => q.containsPoint(p))) wrong.add(`brides : ${m.userData.unit.label} dans ${d.userData.unit.label}`)
      }
      for (const o of made.meshes) {
        if (/^(brides|brides-trous|perceuse|homme|traits|gabarits|plateaux|traverses|appui|rallonge|butée-auto|cale-tige)$/.test(o.userData.part.id) || /Tuyau à main|Embout|embout/.test(o.userData.unit.label)) continue
        const q = boxOf(o).expandByScalar(-0.6)
        if (!q.isEmpty() && q.intersectsBox(b) && points(o).some((p) => b.containsPoint(p))) wrong.add(`brides : ${m.userData.unit.label} touche ${o.userData.unit.label}`)
      }
    }
    made.dispose()
  }
  // ce qui est posé ou rangé ailleurs : le cale-tige sur sa table, la rallonge au mur, contre rien
  {
    const { outriggerHung } = await import('../src/calc/clamp-rack.ts')
    const made = createMachine(l, [null, 'scie', null], null)
    made.group.updateMatrixWorld(true)
    const all = new Map()
    for (const m of made.meshes) { const { part, unit } = m.userData; if (['appui', 'rallonge', 'homme', 'gabarits', 'traits', 'butée-auto'].includes(part.id)) continue; const k = `${part.id}|${unit.key}`; if (!all.has(k)) all.set(k, []); all.get(k).push(new THREE.Box3().setFromObject(m, true).expandByScalar(-0.6)) }
    const mine = (id) => [...all].filter(([k]) => k.startsWith(`${id}|`)).flatMap(([, b]) => b)
    for (const id of ['cale-tige', 'rallonge-rangée']) for (const [k, list] of all) {
      if (k.startsWith(`${id}|`) || /crochets|attaches/.test(k) || /^(prises|multiprises|tuyaux|niveau|ping-pong|vis|boulons)\|/.test(k) && id === 'rallonge-rangée') continue
      if (list.some((q) => mine(id).some((b) => b.intersectsBox(q)))) wrong.add(`${id} dans ${k}`)
    }
    const want = outriggerHung(l)
    const got = mine('rallonge-rangée').reduce((a, b) => a.union(b), new THREE.Box3())
    if ([0, 1, 2].some((i) => Math.abs(got.min.getComponent(i) - want.from[i]) > 1.5 || Math.abs(got.max.getComponent(i) - want.to[i]) > 1.5)) wrong.add('rallonge rangée : dessin à côté')
    made.hide(new Set(['cale-tige', 'appui']), new Set())
    const clamps = made.meshes.filter((m) => /^râtelier-serre-joint-\d+$/.test(m.userData.unit.key) && m.visible)
    if (new Set(clamps.map((m) => m.userData.unit.key)).size !== 11) wrong.add('rallonge montée : son serre-joint est encore au râtelier')
    made.dispose()
  }
  // la butée automatique : à chaque place, sur toute sa course, elle ne touche que la table, et ses trous tombent dans un renfort à fleur
  {
    const BUTEE = await import('#butee/sizes')
    const { STOP, STOP_PLACES, stopBoxes, stopHoles, stopKnob, stopLength, stopArm, stopRange } = BUTEE
    const made = createMachine(l, ['scie', 'affleureuse', 'perceuse'].map((id) => ['scie', 'affleureuse', 'perceuse'].find((x) => machines().find((m) => m.id === x).bay === ['scie', 'affleureuse', 'perceuse'].indexOf(id))), router)
    made.group.updateMatrixWorld(true)
    const skip = /^(appui|rallonge|homme|gabarits|traits|cale-tige|brides|butée-auto|trous-butée)$/
    const all = made.meshes.filter((m) => !skip.test(m.userData.part.id) && !/Tuyau à main|Embout|Flexible|cordon/.test(m.userData.unit.label)).map((m) => [`${m.userData.part.id} ${m.userData.unit.label}`, new THREE.Box3().setFromObject(m, true).expandByScalar(-0.6), m]).filter(([, b]) => !b.isEmpty() && b.max.z > -365 && b.min.z < 70 && b.max.y > -165 && b.min.y < 70)
    const front = l.pieces.filter((k) => k.part === 'fleur')
    const at = (b, x) => new THREE.Box3(new THREE.Vector3(b.from[0] + x, b.from[1], b.from[2]), new THREE.Vector3(b.to[0] + x, b.to[1], b.to[2]))
    const known = new Map()
    const points = (m) => {
      if (!known.has(m)) {
        const p = m.geometry.attributes.position
        known.set(m, Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)).filter((v) => v.z > -365 && v.z < 135 && v.y > -165 && v.y < 70))
      }
      return known.get(m)
    }
    const boxes = stopBoxes()
    for (const s of STOP_PLACES) {
      for (const b of boxes) for (const u of b.arm ? [STOP.travel[0], 0, 110, STOP.travel[1]] : [0]) {
        const mine = at(b, s.x + u)
        // attaches, câbles et tuyaux : de longs objets d'un seul tenant, contrôlés par leurs points
        for (const [name, q, m] of all) if (mine.intersectsBox(q) && (!/^(technique|tuyaux|multiprises) /.test(name) || points(m).some((v) => mine.containsPoint(v)))) wrong.add(`butée ${s.id} : ${b.name} dans ${name}`)
      }
      const drilled = (o) => [...stopHoles(o), stopKnob(o)]
      for (const x of drilled(s)) {
        // en plein bois, dans un renfort à fleur
        if (!front.some((p) => near(p.to[2], 0) && p.from[0] <= x - 17 && p.to[0] >= x + 17)) wrong.add(`butée ${s.id} : trou en ${Math.round(x)}, pas dans un renfort`)
        for (const o of STOP_PLACES) if (o !== s) for (const y of drilled(o)) if (Math.abs(x - y) < STOP.pin.bush + 10) wrong.add(`butée : trous de ${s.id} et ${o.id} trop près`)
      }
      // l'interrupteur général reste libre
      const main = l.outlets.find((o) => o.main)
      if (s.x + STOP.body[0] < main.to[0] + 20 && s.x + STOP.body[1] > main.from[0]) wrong.add(`butée ${s.id} : devant l’interrupteur général`)
      const [lo, hi] = stopRange(s)
      for (const n of [lo, (lo + hi) / 2, hi]) if (!near(stopLength(s, stopArm(s, n)), n)) wrong.add(`butée ${s.id} : longueur fausse`)
      // la planche d'exemple touche la joue
      made.stop(s, 50)
      made.group.updateMatrixWorld(true)
      const [wood, cheek] = ['Exemple : planche 140', 'Bras, joue droite'].map((t) => made.meshes.filter((m) => m.userData.part.id === 'butée-auto' && m.userData.unit.label.startsWith(t)).reduce((a, m) => a.union(new THREE.Box3().setFromObject(m, true)), new THREE.Box3()))
      if (Math.abs(wood.min.x - cheek.max.x) > 0.1) wrong.add(`butée ${s.id} : la planche ne touche pas la joue`)
    }
    // cotes recopiées dans le projet de la butée ; le reste de l'outil : `npm run check:butee`
    if (BUTEE.PANEL !== PANEL || BUTEE.EDGE.thick !== THIN || BUTEE.EDGE.high !== TALL || BUTEE.FENCE !== SAW.fence) wrong.add('butée : épaisseur du plateau ou guide de la scie changés, à reprendre dans butee/src/sizes.ts')
    made.dispose()
  }
  // les scies à main : au mur, contre rien, ni l'échelle ni les serre-joints rangés
  {
    const { ladderBox, toWorld } = await import('../src/calc/wood-rack.ts')
    const made = createMachine(l, [null, null, null], null)
    made.group.updateMatrixWorld(true)
    const near1 = new Map()
    for (const m of made.meshes) { const k = m.userData.unit.key; near1.set(k, (near1.get(k) ?? new THREE.Box3()).expandByObject(m)) }
    const ladder = ladderBox(l)
    const ladderAt = new THREE.Box3().expandByPoint(new THREE.Vector3(...toWorld(l, ladder.from))).expandByPoint(new THREE.Vector3(...toWorld(l, ladder.to)))
    const saws = [...near1].filter(([k]) => /^Scie à (bois|métaux)/.test(k))
    if (saws.length !== 2 || saws[0][1].intersectsBox(saws[1][1])) wrong.add('scies à main l’une dans l’autre')
    for (const [name, b] of saws) {
      if (b.min.x < -ROOM.wall || b.intersectsBox(ladderAt)) wrong.add(`${name} dans le mur ou l’échelle`)
      for (const [k, q] of near1) if (!/^Scie/.test(k) && b.intersectsBox(q) && q.getSize(new THREE.Vector3()).length() < 1500) wrong.add(`${name} dans ${k}`)
    }
    made.dispose()
  }
  // son trou est vissé : il reste quand le chevron est caché, et le chevron est alors rangé
  {
    const made = createMachine(l, [null, null, null], null)
    made.hide(new Set(['appui']), new Set())
    const seen = (part) => made.meshes.filter((m) => m.userData.part.id === part)
    if (!seen('appui-trou').length || seen('appui-trou').some((m) => !m.visible) || seen('appui').some((m) => m.visible) || seen('appui').some((m) => /^(Rail|Butée|Planche)/.test(m.userData.unit.label))) wrong.add('le trou du chevron part avec lui')
    made.dispose()
  }
  // chaque coupe d'exemple, une par une
  for (const t of TRIALS) for (const text of sawCut(l, t)) wrong.add(`${t.wide} de large, ${t.turn}°, à ${t.at} : ${text}`)
  // ses morceaux sortent des chutes : ni panneau ni tasseau de plus
  const ribs = ribBars(l)
  if (ribs.some((b) => b.left < 0) || ribs.flatMap((b) => b.cuts).length !== ribSticks(l).length + guideSticks().length) wrong.add('tasseaux')
  const doc = readFileSync(new URL('../docs/decoupe.md', import.meta.url), 'utf8')
  const [{ long, wide }] = guideBoards()
  const kg = guideWeight().toFixed(1).replace('.', ',')
  for (const text of [`| Guide | ${long} × ${wide} mm |`, `| Plaque du patin | ${SLED.long} × ${SLED.to - SLED.from} mm |`, `${GUIDE_DEEP} mm`, `${kg} kg`, `${SLED.to - 10} mm`]) if (!doc.includes(text)) wrong.add(`pas dans la page Découpe : ${text}`)
  verify(`guide de scie, ${kg} kg`, [...wrong])
}
// ---- rallonge à butée : au ras de la table, contre son bord, dans des chutes, et la planche bute dessus ----
{
  const { CLAMP, HALF, JAW, OUTRIGGER, outrigger, tipping } = await import('../src/calc/outrigger.ts')
  const { STOCK } = await import('../src/work.ts')
  const { packSheets, packSticks } = await import('../src/calc/cuts.ts')
  const { BAR, barSticks, SHEET } = await import('../src/calc/summary.ts')
  const wrong = []
  const parts = outrigger()
  // retournée, à gauche : pareil, contre le bord de la table, sans rien toucher dessous
  for (const p of outrigger(-1)) for (const q of [...l.pieces, ...l.stays]) if (overlap(p, q, 0.05)) wrong.push(`${p.name}, à gauche, dans ${q.name ?? q.what}`)
  if (!l.pieces.some((p) => p.part === 'plateaux' && near(p.to[1], 0) && near(p.to[2], 0) && p.from[0] <= outrigger(-1)[0].from[0] && p.to[0] >= -OUTRIGGER.at)) wrong.push('à gauche : pas de table dessous')
  parts.forEach((p, i) => {
    for (const q of parts.slice(i + 1)) if (overlap(p, q, 0.05)) wrong.push(`${p.name} dans ${q.name}`)
    for (const q of [...l.pieces, ...l.stays]) if (overlap(p, q, 0.05)) wrong.push(`${p.name} dans ${q.name ?? q.what}`)
  })
  const by = Object.fromEntries(parts.map((p) => [p.name, p]))
  const [first, last] = [parts[0], parts[1]]
  const top = l.pieces.filter((p) => p.part === 'plateaux' && p.from[0] <= OUTRIGGER.at && p.to[0] >= last.to[0])
  if (top.length !== 1 || !near(top[0].to[1], 0) || !near(top[0].to[2], by.Languette.from[2]) || !near(by.Languette.to[1], 0)) wrong.push('pas au ras de la table, ou pas contre elle')
  if (!near(first.from[0], OUTRIGGER.at) || !near(outrigger(-1)[1].to[0], -OUTRIGGER.at) || !near(STOCK.panel.right, OUTRIGGER.at) || OUTRIGGER.out < SAW.fence + STOCK.panel.deep) wrong.push('la planche ne bute pas, ou dépasse la languette')
  const { alone, held } = tipping(STOCK.panel.right, STOCK.panel.deep, SAW.fence, 12)
  if (Math.round(alone * 10) / 10 !== 1.4 || Math.round(held) !== 8) wrong.push(`bascule : ${alone} et ${held} kg, pas ceux de la doc`)
  // le serre-joint choisi s'ouvre assez, même sur une traverse, sa barre passe, et ses mâchoires s'arrêtent avant la poutre de niveau
  for (const side of [-1, 1]) {
    const x = side * (OUTRIGGER.at + HALF)
    const [a, b] = [5 - CLAMP.throat, 5]
    const under = [...l.pieces, ...l.stays].filter((p) => p.to[1] <= 0.1 && p.from[1] > -120 && p.from[0] < x + 12 && p.to[0] > x - 12 && p.to[2] > a && p.from[2] < b)
    const low = Math.min(...under.map((p) => p.from[1]))
    if (!near(low, side > 0 ? JAW.right : JAW.left)) wrong.push(`mâchoire à ${low}`)
    if (!under.length || OUTRIGGER.high + 15 - low > CLAMP.open - 10) wrong.push(`serre-joint : ${OUTRIGGER.high + 15 - low} mm à pincer`)
    const jaw = { from: [x - 12, low - 105, a], to: [x + 12, low, b + 110] }
    for (const q of [...l.pieces, ...l.stays]) if (overlap(jaw, q, 0.05)) wrong.push(`serre-joint dans ${q.name ?? q.what}`)
  }
  // il tient plus que ce que la planche lui fait porter au moment où elle bascule
  const load = (held * (SAW.fence + STOCK.panel.deep) + 12 * (SAW.fence + STOCK.panel.deep / 2)) / OUTRIGGER.out
  if ((CLAMP.kg * (CLAMP.throat / 2 - 5)) / OUTRIGGER.out < load) wrong.push(`serre-joint trop faible : ${load} kg`)
  // dans les chutes, ou le chevron de réserve : rien de plus à acheter
  const size = (p) => p.to.map((v, i) => v - p.from[i]).sort((a, b) => b - a)
  const sticks = parts.filter((p) => !p.panel).map((p) => ({ name: p.name, length: size(p)[0] }))
  const panels = parts.filter((p) => p.panel).map((p) => ({ name: p.name, long: size(p)[0], wide: size(p)[1] }))
  if (packSticks([...barSticks(l), ...sticks], BAR.length, BAR.extra).length > packSticks(barSticks(l), BAR.length, BAR.extra).length + SPARE) wrong.push('un chevron de plus que la réserve')
  // une des deux languettes se prend dans la fenêtre de la perceuse, coupée dans le plateau
  const window = l.pieces.find((p) => p.hole).hole
  if (window.to - window.from < 230 + 2 * SHEET.cut || window.front - window.back < 298 + 2 * SHEET.cut) wrong.push('languette plus grande que la fenêtre de la perceuse')
  panels.splice(panels.findIndex((p) => p.name === 'Languette'), 1)
  // l'autre et le pont, en MDF, sont dans ses panneaux
  const cut = mdfSheets(l).flat()
  for (const p of panels) if (!cut.some((q) => q.name === `Rallonge à butée, ${p.name.toLowerCase()}` && near(q.long, p.long) && near(q.wide, p.wide))) wrong.push(`${p.name} : pas dans les coupes`)
  const doc = readFileSync(new URL('../docs/decoupe.md', import.meta.url), 'utf8')
  for (const p of parts) if (!doc.includes(`| ${p.name} | ${size(p).slice(0, 2).join(' × ')} mm |`) && !doc.includes(`| ${p.name} | ${size(p)[0]} mm |`)) wrong.push(`${p.name} : pas dans la page Découpe`)
  verify('rallonge à butée', wrong)
}
// ---- l'équerre tient entre le fond et la plaque arrière, loin des lampes et du crochet de la boîte ----
{
  const { SQUARE } = await import('../src/calc/layout.ts')
  const { BOX, TRAYS } = await import('../src/calc/boxes.ts')
  const made = createMachine(l, [null, null, null], null)
  made.group.updateMatrixWorld(true)
  const [b] = made.locate('équerre')
  const box = { from: b.min.toArray(), to: b.max.toArray() }
  const wrong = l.pieces.filter((p) => overlap(box, p, 0.05)).map((p) => `dans ${p.name}`)
  const shelf = l.pieces.find((p) => p.name === 'Étagère' && p.from[0] < box.from[0] && p.to[0] > box.from[0])
  const plate = l.pieces.find((p) => p.name === 'Plaque arrière')
  const gap = -START.depth - PANEL - plate.to[2]
  if (!near(box.from[1], shelf.to[1])) wrong.push('pas posée')
  if (gap - SQUARE.thick < 10 || box.from[2] < plate.to[2] + 5.1 || box.to[2] > -START.depth - PANEL - 5) wrong.push('trop juste')
  if (box.to[2] > -START.depth - 2 * BOX.wall - PANEL - BOX.play - 8) wrong.push('contre un crochet')
  for (const [x, half] of l.lamps.map((q) => [q.x, 40])) if (x + half > box.from[0] && x - half < box.to[0]) wrong.push(`contre ce qui est en ${x}`)
  // règle, mètre et télémètre : posés, dans la fente, loin des autres
  const { RULER, RANGE } = await import('../src/calc/layout.ts')
  const tools = made.locate('équerre').map((q) => ({ from: q.min.toArray(), to: q.max.toArray() }))
  if (tools.length !== 4) wrong.push('outil pas dessiné')
  if (!near(Math.round(tools[1].to[0] - l.right), RULER.over)) wrong.push('règle : ne dépasse pas de 5 cm')
  if (!near(Math.round(tools[3].to[1] - tools[3].from[1]), RANGE.high)) wrong.push('télémètre')
  tools.slice(1).forEach((t, i) => {
    const name = ['règle', 'mètre', 'télémètre'][i]
    if (l.pieces.some((p) => overlap(t, p, 0.05)) || tools.some((o) => o !== t && overlap(o, t))) wrong.push(`${name} dans autre chose`)
    if (Math.abs(t.from[1] - shelf.to[1]) > 0.01 || t.from[2] < plate.to[2] + 3 || t.to[2] > -START.depth - PANEL - 3) wrong.push(`${name} : trop juste`)
    for (const [x, half] of [...l.lamps.map((q) => [q.x, 40]), ...TRAYS.map((q) => [q.x, q.wide / 2 + 5])]) if (x + half > t.from[0] && x - half < t.to[0]) wrong.push(`${name} contre ce qui est en ${x}`)
  })
  verify('équerre, règle, mètre et télémètre', wrong)
  made.dispose()
}
// ---- la découpe de la perceuse : juste autour de sa semelle, dans une planche entière, qui pose de chaque côté sur une traverse ----
{
  const tops = l.pieces.filter((p) => p.name === 'Plateau gauche')
  const { from, to, back, front } = tops[0].hole
  const rest = l.pieces.filter((p) => p.name === 'Traverse')
  const beds = l.stays.filter((k) => k.what === DRILL_BED)
  verify('découpe de la perceuse', [
    ...(tops.length === 2 && near(tops[0].to[0] - tops[0].from[0], 1600) && near(tops[0].to[0], tops[1].from[0]) ? [] : ['pas deux planches, dont une entière']),
    ...(near(to - from, DRILL.width + 2) && near(front, DRILL.back + DRILL.depth + 1) && near(back, DRILL.back - 1) && back - tops[0].from[2] > 50 && near((from + to) / 2, l.bays[2].x) ? [] : ['découpe ratée']),
    ...([[from, 'to'], [to, 'from']].every(([x, k]) => rest.some((t) => near(t[k][0], x))) && rest.some((t) => t.from[0] + 25 < l.joint && t.to[0] - 25 > l.joint) ? [] : ['bord sans traverse']),
    ...(beds.length === 2 && beds.every((k) => near(k.to[1], -DRILL.base) && k.from[2] > DRILL.back && k.to[2] <= front) ? [] : ['semelle mal posée']),
  ])
}
// ---- textes : les places des poteaux, dans « À faire », suivent le modèle ----
{
  const { readFileSync } = await import('node:fs')
  const text = readFileSync(new URL('../docs/a-faire.md', import.meta.url), 'utf8')
  const real = [...new Set(l.pieces.filter((p) => p.name.startsWith('Poteau')).map((p) => Math.round(((p.from[0] + p.to[0]) / 2 + ROOM.wall) / 10)))].sort((a, b) => a - b)
  const said = `${real.slice(0, -1).join(', ')} et ${real.at(-1)} cm du mur de gauche`
  verify('places des poteaux dans la doc', text.includes(said) ? [] : [`attendu : ${said}`])
}
// ---- câbles et tuyaux, contre chaque pièce dessinée, triangle par triangle ----
{
  const wrong = new Set()
  const { power, CABLE } = await import('../src/calc/power.ts')
  const { hoses, HOSE } = await import('../src/calc/hoses.ts')
  const { hookUp, toVacuum } = await import('../src/calc/separator.ts')
  const l = layout(START)
  const CELL = 60
  /** Au bout, il entre dans sa prise, son manchon ou sa boîte. */
  const END = 45
  for (const planer of [false, true]) {
    const set = Object.values(hoses(l, 0, planer))
    const lines = [
      ...power(l).cords.map((c) => ({ name: c.label, own: c.label, way: c.way, r: CABLE[c.kind] })),
      ...set.map((h) => ({ name: h.label, own: h.label, way: h.way, r: HOSE.radius })),
      { name: 'Tuyau de la caisse à copeaux', own: 'Tuyau de la caisse à copeaux', way: toVacuum(l), r: HOSE.radius },
      ...set.map((h) => ({ name: `Flexible, ${h.label}`, own: 'Flexible', way: hookUp(l, h), r: HOSE.pipe })),
    ]
    const grid = new Map()
    for (const line of lines) {
      const steps = line.way.slice(1).map((p, i) => Math.hypot(...p.map((v, k) => v - line.way[i][k])))
      const total = steps.reduce((n, s) => n + s, 0)
      let run = 0
      steps.forEach((step, i) => {
        const n = Math.max(1, Math.ceil(step / 10))
        for (let t = 0; t < n; t++) {
          const at = run + (step * t) / n
          const p = new THREE.Vector3(...line.way[i + 1].map((v, k) => line.way[i][k] + ((v - line.way[i][k]) * t) / n))
          const key = p.toArray().map((v) => Math.floor(v / CELL)).join()
          if (!grid.has(key)) grid.set(key, [])
          grid.get(key).push({ line, p, end: Math.min(at, total - at) < END })
        }
        run += step
      })
    }
    const made = createMachine(l, [planer ? 'raboteuse' : 'scie', 'affleureuse', 'perceuse'], router)
    made.group.updateMatrixWorld(true)
    const [tri, near, box] = [new THREE.Triangle(), new THREE.Vector3(), new THREE.Box3()]
    for (const mesh of made.meshes) {
      const part = mesh.userData.part?.id
      const label = mesh.userData.unit?.label ?? ''
      // les boîtes électriques, où les câbles entrent ; le bonhomme et les traits de pose
      if (['homme', 'traits', 'technique'].includes(part)) continue
      const { position } = mesh.geometry.attributes
      const { index } = mesh.geometry
      const dots = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld))
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => dots[index ? index.getX(i + k) : i + k])
        tri.set(a, b, c)
        box.setFromPoints([a, b, c]).expandByScalar(HOSE.radius + 1)
        const [from, to] = [box.min, box.max].map((p) => p.toArray().map((v) => Math.floor(v / CELL)))
        for (let x = from[0]; x <= to[0]; x++) for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) for (const { line, p, end } of grid.get(`${x},${y},${z}`) ?? []) {
          // une vis n'a rien à faire dans un câble, même à son bout
          if ((end && part !== 'vis') || label.startsWith(line.own) || !box.containsPoint(p)) continue
          tri.closestPointToPoint(p, near)
          if (near.distanceTo(p) < line.r - 1) wrong.add(`${line.name} dans ${label || part}`)
        }
      }
    }
  }
  // la page des coupes : chaque morceau couvre son dessin, tient dans son rouleau, et rien n'y manque
  const { mainCuts, markOf } = await import('../src/calc/power.ts')
  const { flexCut, hoseCuts, HOSE_GIVEN, HOSE_ROLL } = await import('../src/calc/separator.ts')
  const [mains, tubes, flex] = [mainCuts(l), hoseCuts(l), flexCut(l)]
  const sum = (list, key) => list.reduce((n, c) => n + c[key], 0)
  const drawn = power(l).cords.filter((c) => c.kind === 'main')
  if (Math.abs(sum(mains, 'drawn') - sum(drawn, 'long')) > 5 || drawn.some((c) => !markOf(c.label))) wrong.add('un morceau de 3G2,5 manque à la page des coupes')
  if ([...mains, ...tubes, flex].some((c) => !(c.length >= c.drawn)) || sum(mains, 'length') > 50000 || sum(tubes, 'length') > HOSE_ROLL || flex.length > HOSE_GIVEN) wrong.add('morceau de tuyau ou de câble trop court, ou rouleau trop petit')
  verify('câbles et tuyaux dans aucune pièce', [...wrong])
}
// ---- échange au centre : la raboteuse rangée glisse droit devant avec tout ce qu'elle porte ; la scie sort de même ----
{
  const wrong = []
  const { STORE } = await import('../src/calc/layout.ts')
  const made = createMachine(layout(START), ['scie', 'affleureuse', 'perceuse'], router)
  const at = (id) => { made.group.updateMatrixWorld(true); return made.meshes.filter((q) => q.userData.part?.id === id).map((q) => new THREE.Box3().setFromObject(q, true).min.z) }
  for (const [id, args, by] of [['raboteuse', [[0, 0, 0], 0, 0, 1], STORE.pull], ['scie', [[1, 0, 0]], 900]]) {
    made.slide()
    const before = at(id)
    made.slide(...args)
    const after = at(id)
    if (!before.length || after.some((z, i) => !near(z - before[i], by))) wrong.push(`${id} ne glisse pas en entier`)
  }
  made.dispose()
  verify('échange au centre', wrong)
}
// ---- la 3D se construit, et chaque pièce a sa fiche ----
const lost = []
const seen = new Set()
for (const m of machines()) {
  const made = createMachine(layout({ ...START, bay: START.bay }), chosen(m.id), router)
  made.slide([1, 1, 1], 1, 1)
  for (const q of made.meshes) q.userData.part ? seen.add(q.userData.part.id) : lost.push(q.userData.unit?.label)
  made.dispose()
}
verify('3D', [...lost, ...PARTS.filter((p) => !seen.has(p.id)).map((p) => `${p.label} jamais dessiné`)])
// ---- fiche d'une pièce : ses liens tombent sur une vraie ligne d'achat, et chaque ligne a sa pièce ----
{
  const { buyNames, isOwned } = await import('../src/calc/buys.ts')
  const { shopping } = await import('../src/calc/shopping.ts')
  const [list, wrong, used, mute] = [shopping(l), new Set(), new Set(), new Set()]
  for (const m of machines()) {
    const made = createMachine(layout(START), chosen(m.id), router)
    for (const { userData: { part, unit } } of made.meshes) {
      const names = buyNames(part.id, unit.label)
      if (!names.length && !isOwned(part.id) && part.id !== 'affleureuse') mute.add(`${part.id} : ${unit.label}`)
      for (const name of names) {
        const rows = list.filter((b) => b.name.startsWith(name))
        if (rows.length !== 1) wrong.add(`${name} : ${rows.length} lignes`)
        for (const b of rows) used.add(b.name)
      }
    }
    made.dispose()
  }
  for (const b of list) if (!used.has(b.name)) wrong.add(`${b.name} : aucune pièce`)
  // l'anneau et le déflecteur de la caisse sortent de ses plaques, et il a déjà les papillons et leurs écrous : non comptés à la demande de l'utilisateur
  const free = /^(homme|butée-auto|trous-butée|cale-tige : (Exemple|Serre-joint)|brides : (Exemple|Cale)|niveau-long|scies-main : Scie|(range-bois|râtelier|appui-rangé) : (Exemple)|rallonge : Serre-joint|appui : (Exemple|Serre-joint|Patin, plaque|Vis papillon)|séparateur : (Caisse à copeaux, cadre|Anneau|Déflecteur|Scotch|Vis papillon|Écrou à griffes|Étiquette)|traits|prises : .*cordon|plateaux : Trait|multiprises : (Câble|Rallonge)|tuyaux : (Embout fin|Serflex))/
  for (const k of mute) if (!free.test(k)) wrong.add(`${k} : sans achat`)
  verify('liens vers les achats', [...wrong])
}
// ---- range-bois : bois, boulons, pieds, charges, plancher et sortie des plaques, bois d'exemple jamais compté ----
{
  const { pieces, bolts, anchors, feet, soils } = woodRack(l)
  const nameOf = (p) => p.mark || p.name.replace('Range-bois : ', '')
  const pairs = (list) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b]))
  const hits = (a, b) => overlap(a, b, 0.01)
  // bois penchés : longueur d'abord, puis leurs profils vus de côté, séparés ou non par un de leurs bords
  const meet = (a, b) => {
    if (Math.min(a.to[0], b.to[0]) - Math.max(a.from[0], b.from[0]) <= 0.01) return false
    const [p, q] = [sampleSide(a), sampleSide(b)]
    return [p, q].every((s) => s.every((v, i) => {
      const w = s[(i + 1) % 4]
      const n = [w[1] - v[1], v[0] - w[0]].map((k) => k / Math.hypot(w[1] - v[1], v[0] - w[0]))
      const [f, g] = [p, q].map((t) => t.map((c) => c[0] * n[0] + c[1] * n[1]))
      return Math.min(Math.max(...f), Math.max(...g)) - Math.max(Math.min(...f), Math.min(...g)) > 0.01
    }))
  }
  const spanOf = (b) => b.grip + b.sunk * (b.proud ? 1 : 2)
  const solid = (b, r) => {
    const axis = b.dir.findIndex((v) => v)
    const [from, to] = [b.at.map((v) => v - r), b.at.map((v) => v + r)]
    from[axis] = b.at[axis] - b.sunk
    to[axis] = from[axis] + spanOf(b)
    return { from, to, axis }
  }
  // le trou de 8,5 sur toute sa longueur, et ses logements, au bout seulement
  const drilled = (b) => {
    const { from, to, axis } = solid(b, POCKET.radius)
    const cut = (r, lo, hi) => ({ from: b.at.map((v, i) => (i === axis ? lo : v - r)), to: b.at.map((v, i) => (i === axis ? hi : v + r)) })
    return [cut(4.25, from[axis], to[axis]), cut(POCKET.radius, from[axis], from[axis] + b.sunk), ...(b.proud ? [] : [cut(POCKET.radius, to[axis] - b.sunk, to[axis])])]
  }
  const slope = Math.max(...soils) - Math.min(...soils)
  const highest = RACK_HEIGHT + 60 + slope
  verify('range-bois : bois', [
    ...pairs(pieces).filter(([a, b]) => rackSolids(a).some((x) => rackSolids(b).some((y) => hits(x, y)))).map(([a, b]) => `${nameOf(a)} dans ${nameOf(b)}`),
    ...pieces.filter((p) => { const s = p.to.map((v, i) => v - p.from[i]).sort((a, b) => a - b); return s[0] <= 0 || (p.stock === 'chevron' ? !near(s[0], 58) || !near(s[1], 64) : p.stock === 'cale' ? s[0] > 30 || !near(s[1], 58) || !near(s[2], 64) : p.stock === 'tasseau' ? !near(s[0], 10) || !near(s[1], 40) || s[2] > 2440 - 5 : p.stock === 'lambourde' ? !near(s[0], 34) || !near(s[1], 58) : !near(s[0], 15)) }).map((p) => `${nameOf(p)} : section`),
    ...pieces.filter((p) => p.from[0] < 0 || p.to[0] > RACK_WIDTH || p.to[1] > RACK_HEIGHT || p.from[2] < 0 || p.to[2] > RACK_REACH).map((p) => `${nameOf(p)} dépasse`),
    ...(highest <= RACK_TOP && RACK_TOP < MEASURED.ceiling ? [] : [`hauteur : ${Math.round(highest)} mm`]),
    ...(new Set([...pieces, ...l.pieces].filter((p) => p.mark).map((p) => p.mark)).size === [...pieces, ...l.pieces].filter((p) => p.mark).length ? [] : ['repère en double']),
    ...pieces.filter((p) => p.stock === 'chevron' && !cutList(l).some((r) => r.marks.includes(p.mark))).map((p) => `${p.mark} pas dans les coupes`),
    ...(Math.hypot(Math.max(...feet.map((p) => p.to[1] - p.from[1])) + 60, RACK_DEPTH - 58) < MEASURED.ceiling ? [] : ['un cadre ne se relève pas sous le plafond']),
  ])
  verify('range-bois : boulons, pieds et mur', [
    ...bolts.flatMap((b) => {
      const s = solid(b, POCKET.radius)
      const need = b.grip + 2 * b.over + NUT
      return [
        ...(need > b.length || b.length - BOLT.thread > b.grip + 2 * b.over ? [`${b.through.map(nameOf)} : longueur`] : []),
        ...pieces.filter((p) => !b.through.includes(p) && hits(s, p)).map((p) => `${b.through.map(nameOf)} touche ${nameOf(p)}`),
        ...b.through.filter((p) => !hits(s, p) || [0, 1, 2].some((k) => k !== s.axis && (b.at[k] - 10 < p.from[k] + 3 || b.at[k] + 10 > p.to[k] - 3))).map((p) => `bord de ${nameOf(p)}`),
        ...(near(b.through[0].to[s.axis], b.through[1].from[s.axis]) ? [] : [`${b.through.map(nameOf)} pas en contact`]),
      ]
    }),
    ...pairs(bolts).filter(([a, b]) => (a.dir.join() === b.dir.join() ? hits(solid(a, POCKET.radius), solid(b, POCKET.radius)) : drilled(a).some((v) => drilled(b).some((w) => overlap(v, w, -1))))).map(([a, b]) => `${a.through.map(nameOf)} croise ${b.through.map(nameOf)}`),
    ...pieces.filter((p) => p.stock === 'chevron' && !bolts.some((b) => b.through.includes(p))).map((p) => `${nameOf(p)} pas boulonné`),
    ...anchors.flatMap((at) => {
      const hole = { from: [at[0] - 12, at[1] - 12, 0], to: [at[0] + 12, at[1] + 12, 300] }
      return [...pieces.filter((p) => !/lisse vissée/.test(p.name) && hits(p, hole)).map((p) => `${nameOf(p)} gêne une fixation`), ...bolts.filter((b) => hits(solid(b, 10), hole)).map(() => 'fixation dans un boulon'), ...(pieces.some((p) => /lisse vissée/.test(p.name) && hits(p, hole)) ? [] : ['fixation hors d’une lisse'])]
    }),
    // la tige du pied, 50 mm de trou au milieu du poteau
    ...feet.flatMap((p) => {
      const [x, z] = [(p.from[0] + p.to[0]) / 2, (p.from[2] + p.to[2]) / 2]
      const hole = { from: [x - 6, p.from[1], z - 6], to: [x + 6, p.from[1] + 40, z + 6] }
      return bolts.filter((b) => hits(solid(b, 4.5), hole)).map(() => `${p.mark} : pied dans un boulon`)
    }),
    ...(feet.length === 15 ? [] : ['pas trois pieds par cadre']),
    ...feet.filter((p) => { const [x, y] = toWorld(l, [p.from[0] + 58, p.from[1], 0]); const foot = y - l.ground(x); return foot < 42 || foot > 60 }).map((p) => `${p.mark} : course du pied`),
  ])
  const r = rackLoads(l)
  verify('range-bois : charges', [
    ...r.arms.flatMap((a) => [...(a.stress > RACK_LIMIT.stress ? [`${a.level.name} plie`] : []), ...(a.bolt > RACK_LIMIT.bolt ? [`${a.level.name} : ${Math.round(a.bolt)} N par boulon`] : [])]),
    ...RACK_LEVELS.slice(1).filter((v, i) => v.load > RACK_LEVELS[i].load).map((v) => `${v.name} plus chargé que celui du dessous`),
    ...(r.worst <= RACK_LIMIT.foot ? [] : [`pied : ${Math.round(r.worst)} kg`]),
    ...Object.values(r.floors).filter((v) => v > 2).map((v) => `plancher : ${v.toFixed(1)} mm`),
  ])
  // plancher : au même niveau, sans trou d'un bout à l'autre des plaques, joints sur une semelle ; rien devant, sauf les taquets, qui tournent
  const floor = pieces.filter((p) => /plancher des plaques/.test(p.name)).sort((a, b) => a.from[0] - b.from[0])
  const [start, stop] = plasterSpan()
  const soles = pieces.filter((p) => p.mark.startsWith('RS'))
  const way = (from, to, high) => ({ from: [from, RACK_BASE, 122], to: [to, RACK_BASE + high + 20, RACK_REACH + 100] })
  const handle = 120
  verify('range-bois : plancher des plaques, sortie par le bout et par devant', [
    ...(floor.every((p) => near(p.to[1], RACK_BASE)) ? [] : ['pas de niveau']),
    ...floor.slice(1).filter((p, i) => !near(p.from[0], floor[i].to[0]) || !soles.some((s) => s.from[0] + 10 < p.from[0] && s.to[0] - 10 > p.from[0] && near(s.to[1], p.from[1]))).map(() => 'joint pas sur une semelle'),
    // par le bout libre : tout droit, taquets debout et panneaux en place
    ...(() => {
      const outward = GUESS.end === 'gauche' ? [start - PLASTER.length, stop] : [start, stop + PLASTER.length]
      const slides = rackSamples(l).filter((i) => i.look === 'platre').map((i) => ({ ...i, from: [outward[0], ...i.from.slice(1)], to: [outward[1], ...i.to.slice(1)] }))
      const boards = rackSamples(l).filter((i) => i.place === 'Panneaux').map((i) => ({ ...i, from: [outward[0], ...i.from.slice(1)], to: [outward[1], ...i.to.slice(1)] }))
      return [...pieces.filter((p) => boards.some((s) => meet(s, p))), ...[...pieces, ...rackSamples(l).filter((i) => i.look !== 'platre')].filter((p) => slides.some((s) => meet(s, p)))].map((p) => `${nameOf(p)} barre la sortie par le bout`)
    })(),
    // 3 cm dans le vide au bout, au plus
    ...(floor[0].from[0] <= start + 31 && floor.at(-1).to[0] >= stop - 31 ? [] : ['plaque hors du plancher']),
    ...pieces.filter((p) => !/taquet|de la séparation|tasseau|guide derrière/.test(p.name) && hits(way(start, stop, PLASTER.width), p)).map((p) => `${nameOf(p)} barre la sortie`),
    ...pieces.filter((p) => /taquet/.test(p.name)).flatMap((p) => [
      ...(bolts.filter((b) => b.through.includes(p)).length === 2 ? [] : ['taquet : deux boulons']),
      ...(LATCH.from < RACK_BASE + RACK_PANEL.width - 50 ? [] : ['taquet trop haut pour un panneau']),
    ]),
    ...(pieces.filter((p) => /taquet/.test(p.name)).length >= 2 ? [] : ['deux taquets au moins']),
    ...(near(FAR_WALL - RACK_REACH, AISLE) && AISLE - handle > 700 + 600 ? [] : ['allée trop étroite pour une machine sortie']),
    ...(RACK_GAP + RACK_WIDTH + RACK_FREE === MEASURED.long && RACK_FREE > 0 ? [] : ['plus long que la place']),
  ])
  const items = rackSamples(l)
  const rolled = items.find((i) => /^store/.test(i.name))
  verify('range-bois : porte contre le mur', items.filter((i) => i.place === 'Porte').flatMap((i) => [
    // glissée par le bout libre, elle ne touche ni bois ni boulon
    ...pieces.filter((p) => hits({ from: [Math.min(i.from[0], GUESS.end === 'gauche' ? -DOOR.long : 0), ...i.from.slice(1)], to: [Math.max(i.to[0], GUESS.end === 'gauche' ? 0 : RACK_WIDTH + DOOR.long), ...i.to.slice(1)] }, p)).map((p) => `${nameOf(p)} barre une porte`),
    ...(pieces.some((p) => /lisse vissée/.test(p.name) && near(p.to[1], i.from[1])) && i.to[2] < 58 ? [] : ['porte mal posée']),
  ]))
  verify('range-bois : store sous le plafond', [
    ...(near(toWorld(l, rolled.to)[1] - Math.max(...soils), MEASURED.ceiling - 20) ? [] : ['pas à 2 cm du plafond']),
    ...(pieces.filter((p) => /bras$/.test(p.name) && near(p.to[1], rolled.from[1]) && p.from[0] >= rolled.from[0] && p.to[0] <= rolled.to[0]).length === 5 ? [] : ['pas posé sur cinq bras']),
  ])
  // contre le mur du fond : la table de ping-pong et l'échelle, ni l'une dans l'autre, ni dans les meubles
  const { base, leaves } = pingpongBoxes(l)
  const ladder = ladderBox(l)
  const real = (b) => { const [p, q] = [toWorld(l, b.from), toWorld(l, b.to)]; return { from: p.map((v, i) => Math.min(v, q[i])), to: p.map((v, i) => Math.max(v, q[i])) } }
  verify('mur du fond : table de ping-pong et échelle', [
    ...[['table', base], ['table', leaves], ['échelle', ladder]].flatMap(([name, b]) => [...pieces.filter((p) => hits(b, p)).map((p) => `${name} dans ${nameOf(p)}`), ...[...l.pieces, ...l.stays].filter((p) => hits(real(b), p)).map((p) => `${name} dans ${p.name ?? p.what}`)]),
    ...(hits(ladder, base) || hits(ladder, leaves) ? ['échelle dans la table'] : []),
    ...(real(ladder).to[1] - l.ground(real(ladder).from[0]) < MEASURED.ceiling - 30 ? [] : ['échelle trop haute']),
    ...items.filter((i) => [base, leaves, ladder].some((b) => meet(i, b))).map((i) => `${i.name} dans la table ou l’échelle`),
    // tirée devant le range-bois, elle passe entre lui et la poignée de la scie
    ...(PINGPONG.long + 2 * PINGPONG.ease < AISLE - handle ? [] : ['la table ne sort pas par l’allée']),
  ])
  const density = { bois: 480, clair: 480, mdf: 750, platre: (PLASTER.kg * 1e9) / (PLASTER.length * PLASTER.width * PLASTER.thick) }
  // tubes : 2 mm d'épaisseur
  const kgOf = (i) => { const s = i.to.map((v, k) => v - i.from[k]); const v = s[0] * s[1] * s[2]; return /^store/.test(i.name) ? GUESS.awning.kg : i.look === 'metal' ? ((v - s[0] * (s[1] - 4) * (s[2] - 4)) * 7850) / 1e9 : (v * density[i.look]) / 1e9 }
  const kg = (place) => items.filter((i) => i.place === place).reduce((n, i) => n + kgOf(i), 0)
  const { shopping } = await import('../src/calc/shopping.ts')
  const lists = [...cutList(l).map((r) => r.name), ...battenList().map((r) => r.name ?? r.what ?? ''), ...mdfSheets(l).flat().map((p) => p.name), ...boards(l).map((p) => p.name), ...shopping(l).map((b) => b.name)].join('\n')
  verify('range-bois : bois d’exemple, compté nulle part', [
    ...pairs(items).filter(([a, b]) => meet(a, b)).map(([a, b]) => `${a.name} dans ${b.name}`),
    ...items.flatMap((i) => pieces.filter((p) => meet(i, p)).map((p) => `${i.name} dans ${nameOf(p)}`)),
    ...items.filter((i) => lists.includes(i.name) || /exemple/i.test(lists)).map((i) => `${i.name} dans une liste`),
    ...RACK_LEVELS.flatMap((v) => [...(kg(v.name) > v.load || !kg(v.name) ? [`${v.name} : ${Math.round(kg(v.name))} kg`] : []), ...items.filter((i) => i.place === v.name && ((i.to[1] > v.y + 64 + v.lip && !/^store/.test(i.name)) || i.to[0] - i.from[0] < rackShortest())).map((i) => `${i.name} : trop haut ou trop court`)]),
    ...(kg('Panneaux') > RACK_BOTTOM.panels || kg('Plaques de plâtre') > RACK_BOTTOM.plaster || kg('Casier') > RACK_BOTTOM.bin + RACK_BOTTOM.small ? [`bas trop chargé : ${['Panneaux', 'Plaques de plâtre', 'Casier'].map((p) => Math.round(kg(p)))}`] : []),
  ])
  console.log(`      ${RACK_WIDTH} × ${RACK_REACH} mm, ${Math.round(highest)} de haut au plus ; allée ${AISLE}, libre à côté ${RACK_FREE} ; pied ${Math.round(r.worst)} kg ; ${bolts.length} boulons`)
}
// ---- achats : une ligne par produit, assez de lots, et le total des prix relevés ----
{
  const { lots, shopping, shoppingTable, totalOf } = await import('../src/calc/shopping.ts')
  const list = shopping(l)
  verify('achats', [
    ...list.filter((b) => !(b.need > 0) || lots(b) * b.pack < b.need || (b.price && !b.url)).map((b) => b.name),
    ...(new Set(list.map((b) => b.name)).size === list.length ? [] : ['ligne en double']),
    ...(/undefined|NaN/.test(shoppingTable(l)) ? ['trou dans la liste'] : []),
  ])
  console.log(`      ${list.length} lignes, ${totalOf(list).toFixed(2)} € ; ${list.filter((b) => b.group === 'Visserie').map((b) => `${b.name} ${b.need}`).join(', ')}`)
}
// ---- textes ----
const docs = Object.fromEntries(readdirSync(new URL('../docs/', import.meta.url)).map((f) => [f, readFileSync(new URL(`../docs/${f}`, import.meta.url), 'utf8')]))
const need = { 'construire.md': ['Rien ne se charge avant ça', 'Masque FFP2', 'par un électricien', 'quatre vis qui retiennent le cadre', 'Rien n\'a été essayé', 'à 1,5 cm du mur', 'Un cadre seul tombe'], 'machines.md': ['Débranche', 'Jamais une pièce trop courte', 'ne redresse pas', 'Roulettes freinées', 'Remets les quatre vis', 'jamais un bloc branché dans un autre', 'masque FFP2'], 'a-faire.md': ['À mesurer'], 'achats.md': ['<!-- achats -->', 'avant les mesures'], 'pieces.md': ['quincaillerie', 'masque FFP2', '200 kg au moins'], 'decoupe.md': ['pieces', 'caissons'], 'calculs.md': ['mesures'], 'range-bois.md': ['Fixe-le au mur avant de charger', 'Rien n\'a été essayé', 'Règle les pieds d\'abord', 'une fois le mur connu', 'Jamais plus haut que l\'arrêt', 'Bouts qui dépassent', 'à deux, debout', 'Remets les taquets', 'craignent l\'eau', 'têtes de vis noyées'] }
verify('textes', Object.entries(need).flatMap(([f, words]) => words.filter((w) => !docs[f]?.includes(w)).map((w) => `${f} : « ${w} » absent`)))
// ---- manuel : étapes numérotées de suite, chaque chevron du châssis à sa place, avec ce qui le tient
{
  const wrong = []
  const text = docs['construire.md']
  const steps = [...text.matchAll(/^(\d+)\. \[ \] (.+)$/gm)]
  steps.forEach(([, n], i) => Number(n) !== i + 1 && wrong.push(`étape ${n} mal numérotée`))
  const l = layout(START)
  const marks = new Set(l.pieces.map((p) => p.mark).filter(Boolean))
  for (const [, mark] of text.matchAll(/\b([VHCPK]\d+)\b/g)) if (!marks.has(mark)) wrong.push(`${mark} n’existe pas`)
  for (const mark of marks) if (!/^P/.test(mark) && !new RegExp(`\\b${mark}\\b`).test(text)) wrong.push(`${mark} dans aucune étape`)
  // les cadres et les blocs suivent les boulons
  const bolted = (a, b) => l.bolts.some(({ through }) => through.length === 2 && through.some((p) => p.mark === a) && through.some((p) => p.mark === b))
  const frames = [...text.matchAll(/^\| \d[^|]*\|([^|]+)\|([^|]+)\|([^|]*)\|$/gm)].map(([, ...c]) => c.map((t) => t.match(/[VHC]\d+/g) ?? []))
  if (frames.length !== 8) wrong.push('il faut huit cadres')
  for (const [posts, beams, more] of frames) {
    for (const h of beams) for (const v of posts) if (!bolted(h, v)) wrong.push(`${h} pas boulonnée à ${v}`)
    if (more[0] && !posts.every((v) => bolted(more[0], v)) || more[1] && !bolted(more[0], more[1])) wrong.push(`${more} mal placées`)
  }
  for (const [from, to, name] of [[0, 3, 'Bloc de gauche'], [4, 5, 'Bloc du milieu'], [6, 7, 'Bloc de droite']]) {
    const posts = frames.slice(from, to + 1).flatMap(([p]) => p)
    for (const h of steps.find(([, , t]) => t.includes(name))?.[2].match(/H\d+/g) ?? [name]) if (posts.filter((v) => bolted(h, v)).length !== to - from + 1) wrong.push(`${name} : ${h} ne le relie pas`)
  }
  verify(`manuel : ${steps.length} étapes`, wrong)
}
// ---- mesure : elle s'accroche au vrai coin, et jamais à un coin caché ----
{
  const { PerspectiveCamera, Vector3 } = await import('three')
  const { cornerAt } = await import('#lib/three')
  const plan = layout(START)
  const machine = createMachine(plan, [null, null, null], null)
  machine.group.updateMatrixWorld(true)
  const camera = new PerspectiveCamera(32, 1.5, 40, 30000)
  camera.position.set(1500, 1500, 4000)
  camera.lookAt(0, -200, -300)
  camera.updateMatrixWorld(true)
  const view = { camera, width: 1200, height: 800, meshes: () => machine.meshes.filter((m) => m.userData.part.id !== 'homme' && !m.userData.part.id.startsWith('range-')) } // cachés au départ
  const px = (p) => {
    const s = new Vector3(...p).project(camera)
    return { x: ((s.x + 1) / 2) * 1200, y: ((1 - s.y) / 2) * 800 }
  }
  const wrong = []
  for (const top of plan.pieces.filter((p) => p.part === 'plateaux')) {
    // au ras du renfort du bord, collé devant : un de leurs coins, à deux pixels les uns des autres
    const { x, y } = px([top.to[0], 0, 0])
    const got = cornerAt(view, { x: x - 2, y: y - 1 }, 22)
    if (![0, PANEL, 2 * PANEL].some((z) => got?.distanceTo(new Vector3(top.to[0], 0, -z)) < 0.1)) wrong.push(`${top.name} : ${got?.toArray().map(Math.round)}`)
  }
  // le haut d'une traverse est sous son plateau : on ne la voit pas d'en haut
  // sauf celles au bord de la découpe de la perceuse, vues par elle
  for (const t of plan.pieces.filter((p) => p.part === 'traverses' && p.name === 'Traverse' && !plan.pieces.some((q) => q.hole && (near(q.hole.from, p.to[0]) || near(q.hole.to, p.from[0]))) && plan.pieces.some((q) => q.part === 'plateaux' && q.from[0] < p.from[0] - 100 && q.to[0] > p.to[0] + 100))) {
    const under = [t.to[0], -PANEL, -START.depth / 2 - 100]
    const back = [t.to[0], -PANEL, t.from[2]]
    for (const p of [under, back]) if (cornerAt(view, px(p), 30)?.distanceTo(new Vector3(...back)) < 0.1) wrong.push(`${t.mark} : coin caché pris`)
  }
  verify('mesure accrochée aux coins', wrong)
}
// ---- gabarits : posés comme le disent les tableaux, leurs croix tombent sur chaque boulon, sur chaque chevron ; rien n'est oublié ----
{
  const { crossesOf, FOOT_JIG, JIGS, poses, traits, wordsOf } = await import('../src/calc/templates.ts')
  const { EASE, partsOf, TAIL, TEXT } = await import('#lib/jigs')
  const wrong = new Set()
  const [all, lines] = [poses(l), traits(l)]
  const done = new Map()
  for (const p of all) {
    const { jig, piece, along, across } = p
    const where = `${jig.name} sur ${piece.mark}`
    const third = 3 - along - across
    if (!near(piece.to[third] - piece.from[third], jig.between) || !near(piece.to[across] - piece.from[across], jig.cover)) wrong.add(`${where} : pas à la taille du chevron`)
    // la profondeur ne compte pas : le trou traverse
    const hits = crossesOf(p).map((c) => p.bolts.findIndex((b) => Math.abs(b.at[along] - c[along]) < 0.02 && Math.abs(b.at[across] - c[across]) < 0.02))
    if (hits.includes(-1) || new Set(hits).size !== p.bolts.length) wrong.add(`${where} : croix à côté`)
    for (const b of p.bolts) done.set(b, [...(done.get(b) ?? []), piece])
    if (p.where === 'slide') {
      if (p.edge < -0.01 || p.edge + jig.length > p.long + 0.01) wrong.add(`${where} : dépasse du chevron`)
      if (p.edge > 0.01 && !lines.some((t) => t.piece === piece && near(t.edge, p.edge) && t.jigs.includes(jig.name))) wrong.add(`${where} : trait absent`)
    } else if (jig.middle) wrong.add(`${where} : étui sans trait`)
    if (jig.off && (across === 2 ? p.off <= 0 : p.off * (piece.from[0] - l.bays.toSorted((a, b) => Math.abs(a.x - piece.from[0]) - Math.abs(b.x - piece.from[0]))[0].x) >= 0)) wrong.add(`${where} : dos du mauvais côté`)
    if (!wordsOf(jig).back.join(' ').split(' ').includes(piece.mark)) wrong.add(`${where} : repère pas gravé`)
  }
  for (const b of l.bolts) if ((done.get(b) ?? []).length !== 2 || b.through.some((p) => !done.get(b).includes(p))) wrong.add('trou sans gabarit')
  for (const t of lines) if (t.at <= t.piece.from[t.axis] || t.at >= t.piece.to[t.axis]) wrong.add(`${t.piece.mark} : trait hors du chevron`)
  if (JIGS.filter((j) => j.tip).length !== 1 || FOOT_JIG.middle || partsOf(FOOT_JIG).stop.holes.length !== 1) wrong.add('gabarit du pied')
  const span = (pts) => [0, 1].map((k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))])
  const close = (a, b, d) => [0, 1].every((k) => a[k][0] < b[k][1] + d && b[k][0] < a[k][1] + d)
  for (const j of JIGS) {
    const { front, back } = wordsOf(j)
    const half = (Math.max(...front.lines.map((t) => t.length)) * TEXT * 0.68) / 2
    const holes = [...partsOf(j).front.holes.map(span), [[front.at[0] - half, front.at[0] + half], [front.at[1] - TEXT - 1, front.at[1] + TEXT + 1]]]
    holes.forEach((a, i) => {
      if (a[0][0] < 3 - (j.middle ? 0 : TAIL) || a[1][0] < 3 || a[0][1] > j.length - 1 || a[1][1] > j.cover - 3) wrong.add(`${j.name} : trou ou texte au bord`)
      for (const b of holes.slice(i + 1)) if (close(a, b, 0)) wrong.add(`${j.name} : trous ou texte qui se touchent`)
    })
    const text = ['DOS', j.name, ...back]
    if (Math.max(...text.map((t) => t.length)) * TEXT * 0.68 > j.length + (j.middle ? 0 : TAIL) - 2 || text.length * (TEXT + 1.5) > j.between + EASE - 8) wrong.add(`${j.name} : trop de texte sur le dos (${text.join(', ')})`)
  }
  // posés sur la table de droite, sans dépasser ni se toucher
  const machine = createMachine(l, [null, null, null], null)
  machine.group.updateMatrixWorld(true)
  const spots = machine.locate('gabarits')
  const table = l.pieces.filter((p) => p.part === 'plateaux').at(-1)
  spots.forEach((b, i) => {
    if (b.min.x < table.from[0] || b.max.x > table.to[0] || b.min.z < table.from[2] || b.max.z > 0 || b.min.y < 0) wrong.add('gabarit hors de la table')
    if (spots.some((o, n) => n > i && o.intersectsBox(b))) wrong.add('gabarits l’un dans l’autre')
  })
  // chaque trait a sa distance sur les quatre faces : du bon côté, sur son chevron, sans toucher le trait d'avant
  {
    const seen = new Map()
    machine.group.updateMatrixWorld(true)
    machine.group.traverse((c) => { if (c.name === 'distance') seen.set(c.parent, [...(seen.get(c.parent) ?? []), new THREE.Box3().setFromObject(c)]) })
    const middle = (t) => t.piece.from.map((v, k) => (k === t.axis ? t.at : (v + t.piece.to[k]) / 2))
    for (const t of lines) {
      const [, labels] = [...seen].find(([o]) => o.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(...middle(t))) < 0.1) ?? [null, []]
      if (labels.length !== 4) wrong.add(`${t.piece.mark} à ${t.edge} : distance pas écrite`)
      const [from, to] = [t.piece.from[t.axis], t.piece.to[t.axis]]
      for (const b of labels) {
        const [a, z] = ['min', 'max'].map((e) => b[e].getComponent(t.axis))
        if (a < from || z > to || (t.axis ? a < t.at : z > t.at)) wrong.add(`${t.piece.mark} à ${t.edge} : distance hors du chevron, ou du mauvais côté`)
        if (lines.some((q) => q !== t && q.piece === t.piece && q.at > a && q.at < z)) wrong.add(`${t.piece.mark} à ${t.edge} : distance sur un autre trait`)
      }
    }
  }
  if (spots.length !== JIGS.length || machine.locate('traits').length !== lines.length) wrong.add('gabarits ou traits pas dessinés')
  machine.dispose()
  verify(`gabarits : ${JIGS.length} modèles, ${all.length} poses, ${lines.length} traits`, [...wrong])
}
console.log(`      ${bars(l).length} chevrons, ${plates(l).length} plaques, plis : ${Object.entries(flex).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')}`)
if (bad) process.exit(1)
console.log('Tout est bon')
