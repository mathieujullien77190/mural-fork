// Contrôle l'établi : bois, tiges, places, machines et textes, aux tailles de `START`.
import { readdirSync, readFileSync } from 'node:fs'
import * as THREE from 'three'

const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.Path2D ??= class {}
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
const { BATTEN, DRILL_BED, KERF, MDF, PANEL, BACK, BACK_POST, BACK_GAP, BOLT, KEY, BIN, BITE, DRAWER, FOOT, LAMP, layout, NUT, POCKET, ROOM, SHELF, solidsOf, SOCKETS, START, THIN, TRAY, VACUUM, WALL_GAP, WASHER } = await import('../src/calc/layout.ts')
const { packSheets } = await import('../src/calc/cuts.ts')
const { APRON, DRILL, PLANER, ROUTER, ROUTER_FOOT, SAW, SKID, SLEEPER, machines, skids } = await import('../src/calc/machines.ts')
const { BAR, bars, battenList, bending, boards, feetLoad, STRIP, strips, cutList, plates, SHEET, shelfParts, boardParts, drawerParts, mdfParts, mdfSheets, sheetParts, travel } = await import('../src/calc/summary.ts')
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
  // renforts des plateaux, sauf celui du milieu : trois entre deux traverses, d'une face à l'autre, sans rien toucher d'autre ; décalés d'une travée à l'autre pour la vis
  if (l.pieces.filter((p) => p.part === 'plateaux').some((t) => l.stays.filter((k) => k.from[0] > t.from[0] && k.to[0] < t.to[0]).length !== (t.name === 'Plateau milieu' ? 0 : t.hole ? 12 : 6))) say('niveau', 'renforts de plateau manquants')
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
  if (SOCKETS.y + SOCKETS.high > BACK_POST - 5) say('fond', 'prises contre l’étagère')
  if (l.sockets.length !== 5) say('fond', 'il faut cinq prises')
  if (l.cutoff > Math.min(...l.sockets) - SOCKETS.long - 20) say('fond', 'interrupteur général pas tout à gauche')
  for (const x of [l.cutoff, ...l.sockets]) {
    // l'ouverture garde du bois tout autour, et le corps tient derrière, dans l'épaisseur des poteaux
    const box = { from: [x - SOCKETS.long / 2, SOCKETS.y, -s.depth - SOCKETS.inset - SOCKETS.deep], to: [x + SOCKETS.long / 2, SOCKETS.y + SOCKETS.high, -s.depth] }
    if (!boardsBack.some((p) => box.from[0] - p.from[0] >= 20 && p.to[0] - box.to[0] >= 20 && p.to[1] - box.to[1] >= 20)) say('fond', `prises trop près d’un bord (${at})`)
    if (box.from[2] < l.posts.find((p) => p.name === 'Poteau du fond').from[2]) say('fond', `prises plus profondes que les poteaux (${at})`)
    for (const w of l.pieces) if (w.name !== 'Fond' && overlap(box, w)) say('fond', `prises dans ${w.mark} ${w.name} (${at})`)
  }
  // chaque lampe est pincée sur un panneau, loin des poteaux et des prises
  if (l.lamps.length !== 3) say('fond', 'il faut trois lampes')
  for (const { x } of l.lamps) {
    if (!boardsBack.some((p) => x - 30 > p.from[0] && x + 30 < p.to[0])) say('fond', `lampe hors d’un panneau (${at})`)
    if (l.posts.some((p) => x + 30 > p.from[0] && x - 30 < p.to[0]) || l.sockets.some((v) => Math.abs(v - x) < SOCKETS.long / 2 + 30)) say('fond', `lampe sur un poteau ou une prise (${at})`)
  }
  // une longue planche, contre le guide de la scie ou sortant de la raboteuse, passe devant la colonne de la perceuse et sous son mandrin
  if (DRILL.chuck < PLANER.pass[1] || DRILL.column + 25 > Math.min(SAW.fence, PLANER.center - PLANER.pass[0] / 2)) say('machines', 'la perceuse barre la longue planche')
  if (SOCKETS.y < 200 || BACK.below < 20) say('fond', 'prises trop basses, ou jour sous le fond')

  // ---- bacs : posés sur leur tablette, ils se tirent sans rien toucher et se soulèvent un peu ----
  if (l.bins.length !== 4) say('bacs', 'il en faut quatre')
  l.bins.forEach(({ at: [x, y, z], high }, i) => {
    if (l.bins.some(({ at: [o] }, j) => j !== i && Math.abs(x - o) < BIN.wide + 3)) say('bacs', 'les deux rebords se touchent')
    const way = { from: [x - BIN.wide / 2 - 5, y + 0.1, z - BIN.long / 2 + 0.1], to: [x + BIN.wide / 2 + 5, y + high + 60, 700] }
    for (const p of l.pieces) if (overlap(way, p)) say('bacs', `bac ${i} touche ${p.mark} ${p.name} (${at})`)
    if (z + BIN.long / 2 > 0) say('bacs', 'dépasse devant')
    // sous une machine : 25 mm libres sous son cadre, et la place de le sortir
    for (const m of machines()) for (const k of m.blocks) if (overlap({ from: [k.from[0] + l.bays[m.bay].x, k.from[1] - 25, k.from[2]], to: [k.to[0] + l.bays[m.bay].x, k.to[1], k.to[2] + 700] }, { from: [x - BIN.wide / 2 - 5, y, z - BIN.long / 2], to: [x + BIN.wide / 2 + 5, y + high, z + BIN.long / 2] })) say('bacs', `bac ${i} trop près de ${k.what}`)
  })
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
  if (l.chests.length !== 1) say('tiroirs', 'il en faut un')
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
        for (const w of l.pieces.filter((p) => p.part !== 'cales').flatMap(solidsOf)) if (overlap(way, w)) say('machines', `${k.what} touche ${w.mark} ${w.name} (${at})`)
        if (k.from[1] < slide - 1e-6) say('machines', `${k.what} dans la glissière (${at})`)
      }
      // rien de dur au-dessus du niveau des tables hors de la place, sur le passage d'une planche
      for (const k of m.blocks) if (k.to[1] > 0.01 && k.from[1] < 40 && Math.max(-k.from[0], k.to[0]) > bay.wide / 2) say('machines', `${k.what} barre le passage (${at})`)
    }
  })
  // ---- listes ----
  if (bars(l).flat().length !== l.pieces.filter((p) => p.mark).length || cutList(l).some((r) => r.length + BAR.extra > BAR.length)) say('listes', `chevrons (${at})`)
  if (mdfSheets(l).flat().length !== mdfParts(l).length + drawerParts(l).length + shelfParts(l).length + boardParts(l).length || mdfSheets(l).some((s) => s.some((p, i) => s.slice(i + 1).some((q) => p.x < q.x + q.w + KERF - 1e-6 && q.x < p.x + p.w + KERF - 1e-6 && p.y < q.y + q.h + KERF - 1e-6 && q.y < p.y + p.h + KERF - 1e-6))) || mdfSheets(l).flat().some((p) => p.x + p.w > MDF.length + 1e-6 || p.y + p.h > MDF.width + 1e-6)) say('listes', `MDF (${at})`)
  if (plates(l).flat().length !== boards(l).reduce((n, r) => n + r.count, 0) || [SHEET].some((sheet) => packSheets(sheetParts(l), sheet, SHEET.cut).some((s) => s.some((p, i) => p.x + p.w > sheet.length + 1e-6 || p.y + p.h > sheet.width + 1e-6 || s.slice(i + 1).some((q) => p.x < q.x + q.w + SHEET.cut - 1e-6 && q.x < p.x + p.w + SHEET.cut - 1e-6 && p.y < q.y + q.h + SHEET.cut - 1e-6 && q.y < p.y + p.h + SHEET.cut - 1e-6))))) say('listes', `plaques (${at})`)
}
for (const kind of ['bois', 'tiges', 'visseuse', 'niveau', 'châssis', 'fond', 'aspirateur', 'bacs', 'tiroirs', 'places', 'machines', 'listes']) {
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
        for (const w of plan.pieces.filter((p) => p.part !== 'cales').flatMap(solidsOf)) if (q.userData.unit.label.endsWith('câble') ? wired(q, w) : overlap({ from, to: id === 'perceuse' ? [to[0], to[1] + 700, to[2]] : [to[0], to[1], to[2] + 700] }, w, 0.5)) hits.add(`${q.userData.unit.label} touche ${w.mark} ${w.name} (${bay})`)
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
    ...(Math.abs(all.min.z - l.rows.derrière - WALL_GAP) < 0.5 ? [] : [`dos à ${(all.min.z - l.rows.derrière).toFixed(1)} du mur : reprendre ROUTER_BACK`]),
    ...machines().find((m) => m.id === 'affleureuse').blocks.filter((k) => k.what === APRON.board).flatMap((k) => {
      const [bay, from, to] = [l.bays[1].x, k.from, k.to]
      const touch = router.meshes.filter((q) => { const b = new THREE.Box3().setFromObject(q.mesh, true); return overlap({ from, to }, { from: b.min.toArray(), to: b.max.toArray() }) })
      return [...(touch.length ? [`${k.what} touche ${touch[0].label}`] : [])]
    }),
    // ses deux cales, enlevées avant qu'elle sorte : en place, elles ne la touchent pas, et la planche pose dessus
    ...(l.pieces.filter((p) => p.part === 'cales').length === 2 ? [] : ['pas ses deux cales']),
    ...l.pieces.filter((p) => p.part === 'cales').flatMap((p) => router.meshes.filter((q) => { const b = new THREE.Box3().setFromObject(q.mesh, true); return overlap(p, { from: [b.min.x + l.bays[1].x, b.min.y, b.min.z], to: [b.max.x + l.bays[1].x, b.max.y, b.max.z] }) }).map((q) => `cale dans ${q.label}`)),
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
  const boards = [l.laser.shelf, l.mill.shelf, ...l.mill.cleats, ...l.rack.shelves, ...l.rack.cleats, ...l.rack.lips, l.rack.rear, l.mill.rear].map((k) => ({ ...k, name: k.what }))
  for (const k of boards) for (const q of [...solid, ...boards]) if (q !== k && overlap(k, q)) wrong.add(`${k.name} dans ${q.name}`)
  for (const k of l.mill.cleats) if (l.posts.filter((p) => (near(p.to[0], k.from[0]) || near(p.from[0], k.to[0])) && Math.min(p.to[2], k.to[2]) - Math.max(p.from[2], k.from[2]) > 60).length !== 2 || !near(k.to[1], l.mill.shelf.from[1])) wrong.add('appui sans ses deux poteaux')
  const { shelf } = l.laser
  const { OUT } = await import('../src/calc/layout.ts')
  // leurs cordons, sur la table : hors de la machine jusqu'à son côté gauche, au-dessus du bois, et les fiches à côté d'elle
  {
    const { POWER_STRIP, tableLeads } = await import('../src/calc/power.ts')
    for (const [size, count] of [[LASER, 1], [MILL, 2]]) {
      const edge = l.laser.x + OUT - size.width / 2
      const ways = tableLeads(l, edge, count)
      if (ways.length !== count || ways.some((way) => way[0][0] + POWER_STRIP.plug.radius > edge - 5 || way.some((p) => p[1] < 4 || p[0] > edge + 21))) wrong.add('cordon du laser ou de la CNC mal placé')
      if (count > 1 && ways[0].some((p) => ways[1].some((q) => Math.hypot(...p.map((v, k) => v - q[k])) < 9))) wrong.add('cordons de la CNC l’un dans l’autre')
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
    for (const b of l.bolts.filter((q) => q.use === 'Niveau')) if (overlap(way, { from: [b.at[0] - 9, b.at[1] - b.over, b.at[2] - 9], to: [b.at[0] + 9, b.at[1], b.at[2] + 9] })) wrong.add(`${where}, touche un réglage`)
    // sur la table, les tuyaux restent derrière le fond, sauf la collerette de l'adaptateur : pièce par pièce
    const shapes = stowed ? [way] : made.locate(id).map((q) => ({ from: q.min.toArray(), to: q.max.toArray() }))
    const ahead = (z) => (stowed ? z + HOSE.radius : Math.min(z + HOSE.radius, -START.depth))
    for (const h of Object.values(hoses(l))) if (h.way.some((p) => shapes.some((q) => overlap(q, { from: p.map((v) => v - (HOSE.radius + 12)), to: [p[0] + (HOSE.radius + 12), p[1] + (HOSE.radius + 12), ahead(p[2])] })))) wrong.add(`${where}, touche ${h.label}`)
    for (const c of power(l).cords) if (c.way.some((p) => overlap(way, { from: p.map((v) => v - 6), to: p.map((v) => v + 6) }))) wrong.add(`${where}, touche ${c.label}`)
    if (Math.abs(body.from[1] - (stowed ? board.to[1] : 0)) > 0.5 || body.from[0] < top.from[0] || body.to[0] > top.to[0] || body.to[2] > 0.5 || Math.abs((body.from[0] + body.to[0]) / 2 - l.laser.x - (stowed ? 0 : OUT)) > 9) wrong.add(`${where}, mal posé`)
    if ([size.width, size.height, size.depth].some((v, k) => Math.abs(v - (body.to[k] - body.from[k])) > 18)) wrong.add(`${id} pas à sa taille`)
  }
  // les deux étages sous la perceuse : posés sur leurs poutres ou leurs appuis, 25 cm libres au-dessus de chacun, rien ne les traverse
  {
    const { RACK } = await import('../src/calc/layout.ts')
    const [bottom, upper] = l.rack.shelves
    if (l.pieces.filter((p) => /^Poutre basse/.test(p.name) && near(p.to[1], bottom.from[1]) && p.from[0] < bottom.from[0] && p.to[0] > bottom.to[0]).length !== 2) wrong.add('étage du bas pas posé')
    for (const k of l.rack.cleats) if (l.posts.filter((p) => (near(p.to[0], k.from[0]) || near(p.from[0], k.to[0])) && Math.min(p.to[2], k.to[2]) - Math.max(p.from[2], k.from[2]) > 60).length !== 2 || !near(k.to[1], upper.from[1])) wrong.add('appui d’étage sans ses deux poteaux')
    const { cleatScrews, rackScrews } = await import('../src/calc/screws.ts')
    const all = [...cleatScrews(l), ...rackScrews(l)].map((v) => ({ v, box: { from: [Math.min(v.at[0], v.at[0] + v.dir * v.long), v.at[1] - 4, v.at[2] - 4], to: [Math.max(v.at[0], v.at[0] + v.dir * v.long), v.at[1] + 4, v.at[2] + 4] } }))
    if (cleatScrews(l).length !== 16 || rackScrews(l).length !== 8) wrong.add('vis d’appui manquantes')
    for (const [i, { box }] of all.entries()) {
      if (all.some((o, n) => n > i && overlap(o.box, box))) wrong.add('deux vis d’appui se touchent')
      if (l.bolts.some((o) => overlap(box, { from: o.at.map((t, n) => t - (o.dir[n] ? 110 : 10)), to: o.at.map((t, n) => t + (o.dir[n] ? 110 : 10)) }))) wrong.add('vis d’appui contre un boulon')
    }
    for (const [{ rear, cleats }, upper] of [[l.rack, l.rack.shelves[1]], [l.mill, l.mill.shelf]]) if (!near(rear.to[1], upper.from[1]) || !near(rear.from[0], cleats[0].to[0]) || !near(rear.to[0], cleats[1].from[0]) || rear.from[2] < upper.from[2] || rear.from[2] > upper.from[2] + 5) wrong.add('appui de derrière mal posé')
    // leurs têtes : devant les poteaux, dehors
    if (rackScrews(l).some((v) => l.posts.some((p) => v.at[0] >= p.from[0] - 0.1 && v.at[0] <= p.to[0] + 0.1 && v.at[2] + 6 > p.from[2] && v.at[2] - 6 < p.to[2]))) wrong.add('vis d’appui cachée par un poteau')
    if (l.rack.lips.length !== 2 || l.rack.lips.some((k, i) => !near(k.from[1], l.rack.shelves[i].to[1]) || !near(k.from[2], l.rack.shelves[i].from[2]))) wrong.add('baguette pas au bord de derrière')
    const rooms = [[bottom.to[1], upper.from[1]], [upper.to[1], -RACK.head]].map(([a, b]) => ({ from: [bottom.from[0] + 40, a + 0.1, l.rack.lips[0].to[2] + 0.1], to: [bottom.to[0] - 40, b, 700] }))
    if (rooms.some((r) => r.to[1] - r.from[1] < 250)) wrong.add('étage trop bas')
    const drill = machines().find((m) => m.id === 'perceuse').blocks.map((k) => ({ name: k.what, from: [k.from[0] + l.bays[2].x, k.from[1], k.from[2]], to: [k.to[0] + l.bays[2].x, k.to[1], k.to[2]] }))
    for (const r of rooms) {
      for (const q of [...solid, ...drill, ...l.rack.shelves.map((k) => ({ ...k, name: k.what }))]) if (overlap(r, q)) wrong.add(`place d’un étage, touche ${q.name}`)
      for (const b of l.bolts.filter((q) => q.use === 'Niveau')) if (overlap(r, { from: [b.at[0] - 9, b.at[1] - b.over, b.at[2] - 9], to: [b.at[0] + 9, b.at[1], b.at[2] + 9] })) wrong.add('place d’un étage, touche un réglage')
    }
    for (const q of [...l.rack.shelves, ...l.rack.cleats, ...l.rack.lips, l.rack.rear, l.mill.rear]) {
      for (const h of Object.values(hoses(l))) if (h.way.some((p) => overlap(q, { from: p.map((v) => v - HOSE.radius), to: p.map((v) => v + HOSE.radius) }))) wrong.add(`${q.what} dans ${h.label}`)
      for (const c of power(l).cords) if (c.way.some((p) => overlap(q, { from: p.map((v) => v - 6), to: p.map((v) => v + 6) }))) wrong.add(`${q.what} dans ${c.label}`)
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
      for (const w of solid) if (overlap(way, w)) wrong.add(`raboteuse rangée, touche ${w.name}`)
      for (const b of l.bolts.filter((o) => o.use === 'Niveau')) if (overlap(way, { from: [b.at[0] - 9, b.at[1] - b.over, b.at[2] - 9], to: [b.at[0] + 9, b.at[1], b.at[2] + 9] })) wrong.add('raboteuse rangée, touche un réglage')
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
  const { CABLE, HUB, outletY, power, POWER_STRIP } = await import('../src/calc/power.ts')
  const { strips, hub, z, cords, junctions, ties, plugs } = power(l)
  const solid = [...l.pieces.flatMap((p) => solidsOf(p).map((q) => ({ ...q, name: p.mark || p.name }))), ...l.rails.map((r) => ({ ...r, name: r.what })),
    ...l.bins.map(({ at, high }) => ({ name: 'bac', from: [at[0] - BIN.wide / 2, at[1], at[2] - BIN.long / 2], to: [at[0] + BIN.wide / 2, at[1] + high, at[2] + BIN.long / 2] })),
    ...l.chests.flatMap((c) => [...c.cheeks, ...c.box, ...c.slides.flat()].map((k) => ({ name: k.what, from: k.from, to: k.to }))),
    { name: 'aspirateur', from: [l.vacuum - VACUUM.width / 2, l.ground(l.vacuum), -VACUUM.front - VACUUM.depth], to: [l.vacuum + VACUUM.width / 2, l.ground(l.vacuum) + VACUUM.height, -VACUUM.front] }]
  const body = (o, s) => ({ from: [Math.min(s.x, s.x + s.dir * o.deep), o.y, z - o.wide / 2], to: [Math.max(s.x, s.x + s.dir * o.deep), o.y + o.long, z + o.wide / 2] })
  const wrong = new Set()
  const against = (what, b) => { for (const q of solid) if (overlap(b, q)) wrong.add(`${what} dans ${q.name}`) }
  strips.forEach((s, i) => against(`multiprise ${i}`, body(POWER_STRIP, s)))
  against('groupe technique', body(HUB, hub))
  junctions.forEach((j) => against('boîte de dérivation', j))
  for (const p of plugs) { const r = POWER_STRIP.plug.radius; against('fiche', { from: [p.x - (p.dir < 0 ? 45 : 0), p.y - r, z - r], to: [p.x + (p.dir > 0 ? 45 : 0), p.y + r, z + r] }) }
  for (const c of cords) for (const p of c.way) against(c.label, { from: p.map((v) => v - CABLE[c.kind] * 0.9), to: p.map((v) => v + CABLE[c.kind] * 0.9) })
  // l'arrière du bras tourne autour du milieu du guide : tout reste au-delà de son cercle, sauf ce qui passe sous lui
  const reach = Math.hypot(SAW.front - SAW.fence - SAW.depth, 65)
  for (const s of strips) if (Math.hypot(s.x + s.dir * (POWER_STRIP.deep + POWER_STRIP.plug.long + 28), z + 18 - SAW.fence) < reach + 15) wrong.add('le bras de la scie touche une fiche')
  if (outletY(POWER_STRIP, 0) - POWER_STRIP.plug.radius < 10 || POWER_STRIP.y + POWER_STRIP.long > BACK_POST - 5) wrong.add('multiprise trop basse ou trop haute')
  for (const p of l.sockets) if (!cords.some((c) => { const e = c.way.at(-1); return c.kind === 'main' && Math.abs(e[0] - p) < 1 && e[1] > SOCKETS.y && e[1] < SOCKETS.y + SOCKETS.high && Math.abs(e[2] + START.depth + SOCKETS.inset + SOCKETS.deep) < 1 })) wrong.add(`bloc en ${Math.round(p)} sans courant`)
  if (cords.filter((c) => c.kind === 'lamp').length !== l.lamps.length || new Set(plugs.map((p) => `${p.into} ${p.dir} ${p.y}`)).size !== plugs.length || plugs.some((p) => p.into === 'strip' && p.dir > 0 && p.y === outletY(POWER_STRIP, 0))) wrong.add('deux fiches dans la même prise')
  // ceux des outils : sans serflex, et jamais derrière les poteaux
  for (const c of cords.filter((q) => /perceuse|affleureuse|aspirateur/.test(q.label))) if (c.way.some((p) => p[2] < l.rows.derrière) || ties.some((t) => c.way.some((p) => Math.hypot(...p.map((v, k) => v - t.at[k])) < 8))) wrong.add(`${c.label} attaché, ou contre le mur`)
  // tout passe par l'interrupteur général : l'arrivée y entre, deux câbles en partent, aucun autre ne vient du plafond
  {
    const at = (c, end) => { const e = c.way.at(end); return Math.abs(e[0] - l.cutoff) < SOCKETS.long / 2 && Math.abs(e[2] + START.depth + SOCKETS.inset + SOCKETS.deep) < 1 }
    const main = cords.filter((c) => c.kind === 'main')
    const from = main.filter((c) => c.label.includes('plafond'))
    if (from.length !== 1 || !at(from[0], -1) || main.filter((c) => c !== from[0] && (at(c, 0) || at(c, -1))).length !== 2) wrong.add('interrupteur général contourné')
  }
  // l'arrivée descend contre le mur de gauche
  if (!cords.some((c) => c.label.includes('plafond') && c.way.slice(0, 2).every((p) => near(p[0] + ROOM.wall, CABLE.off)))) wrong.add('arrivée loin du mur de gauche')
  // les câbles des lampes tiennent dans le centimètre laissé au mur
  if (cords.some((c) => c.kind === 'lamp' && c.way.some((p) => p[2] - CABLE[c.kind] < l.rows.derrière - WALL_GAP))) wrong.add('câble de lampe contre le mur')
  // deux câbles ne passent jamais au même endroit
  for (const [i, a] of cords.entries()) for (const b of cords.slice(i + 1)) if (a.way.some((p) => b.way.some((q) => Math.hypot(...p.map((v, k) => v - q[k])) < CABLE[a.kind] + CABLE[b.kind]))) wrong.add(`${a.label} dans ${b.label}`)
  // les trous des serflex restent dans la plaque arrière, loin de ses bouts et les uns des autres
  const holed = ties.filter((t) => t.plate)
  if (!holed.length || holed.some((t, i) => !l.pieces.some((p) => p.name === 'Plaque arrière' && t.at[0] - p.from[0] > 20 && p.to[0] - t.at[0] > 20 && t.at[1] - 12 > p.from[1] && t.at[1] + 12 < p.to[1]) || holed.some((u, j) => j > i && Math.abs(u.at[0] - t.at[0]) < 30))) wrong.add('trous de serflex mal placés')
  const loops = ties.filter((t) => t.beam || (t.axis === 0 && t.face[2] > 0)).map((t) => t.at[0]).sort((a, b) => a - b)
  if (loops.some((x, i) => i && x - loops[i - 1] > 2 * CABLE.tie)) wrong.add('câble mal tenu')
  verify('multiprises et câbles', [...wrong])
  console.log(`      ${ties.length} serflex, ${cords.map((c) => `${c.label} ${Math.round(c.long)}`).join(', ')}`)
}
// ---- tuyaux des copeaux : rien ne les coince, butée reculée ou alignée, et l'aspirateur sort toujours ----
{
  const { BACKER, backers, OUTLET, PORTS, NOZZLE, nozzleOf, handOf, HOLDER, holder, rearHolder, HOLE, holesOf, HOSE, hookUp, hoses } = await import('../src/calc/hoses.ts')
  const { CABLE, power } = await import('../src/calc/power.ts')
  const { createSaw } = await import('../src/saw.ts')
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
  for (const h of Object.values(hoses(l))) if (!held.holes.some((q) => Math.abs(q.x - h.end[0]) < 0.01 && Math.abs(q.y - h.end[1]) < 0.01) || h.end[2] < held.to[2] + 5) wrong.add(`${h.label} hors de son trou`)
  held.holes.forEach((a, i) => { if (a.x - HOLDER.hole < held.from[0] + 12 || a.x + HOLDER.hole > held.to[0] - 12 || a.y - HOLDER.hole < held.from[1] + 12 || held.holes.slice(i + 1).some((b) => Math.abs(a.x - b.x) < 2 * HOLDER.hole + 12)) wrong.add('trou de la planche trop près d’un bord') })
  for (const s of held.screws) if (s.at[1] - 10 < held.beam.from[1] || s.at[1] + 10 > held.beam.to[1] || s.at[2] + s.long + 2 > held.beam.to[2] - 4 || l.bolts.some((b) => b.dir[2] && Math.hypot(b.at[0] - s.at[0], b.at[1] - s.at[1]) < 16) || l.bolts.some((b) => b.dir[1] && Math.hypot(b.at[0] - s.at[0], b.at[2] - Math.max(s.at[2], Math.min(s.at[2] + s.long + 2, b.at[2]))) < 9)) wrong.add(`vis de la planche des tuyaux mal placée en ${s.at.map(Math.round)}`)
  // celle de derrière : sur sa traverse, elle sur les deux poutres, dans aucun bois ; chaque tuyau y passe tout droit
  const rear = rearHolder(l)
  // les sorties de tuyau : leur planchette, loin des joints et des prises ; derrière, le tuyau reste droit jusqu'au dos de la planchette
  for (const k of backers()) {
    for (const q of [...wood, ...drill]) if (overlap(k, q)) wrong.add(`${k.what} dans ${q.name}`)
    if (!l.pieces.some((p) => p.name === 'Fond' && k.from[0] > p.from[0] + 5 && k.to[0] < p.to[0] - 5 && k.from[1] > p.from[1] && k.to[1] < p.to[1])) wrong.add('planchette sur un joint du fond')
    if (l.sockets.some((s) => s - SOCKETS.long / 2 < k.to[0] && s + SOCKETS.long / 2 > k.from[0] && k.to[1] > SOCKETS.y)) wrong.add('planchette sur une prise')
    for (const c of power(l).cords) if (c.way?.some((p) => overlap(around(p, 4), k))) wrong.add(`${k.what} contre un câble`)
  }
  if (BACKER.screws.some(([a, b]) => Math.abs(b) < HOLE.radius + 12 || Math.abs(b) > BACKER.half[1] - 12 || Math.abs(a) > BACKER.half[0] - 12)) wrong.add('vis de planchette trop près d’un bord')
  if (OUTLET.sunk < 1 || 2 * PANEL - OUTLET.sunk < 20) wrong.add('sortie : le bout dépasse, ou tient trop peu')
  if (BACKER.long > 2 * PANEL - 3) wrong.add('vis de planchette qui ressort devant')
  for (const [id, { x, y }] of Object.entries(PORTS)) if (hoses(l)[id].way.some((p) => p[2] > -START.depth - 2 * PANEL + 2 && p[1] > 0 && Math.hypot(p[0] - x, p[1] - y) > 1)) wrong.add('tuyau plié avant de sortir de sa planchette')
  for (const k of [rear, rear.beam]) for (const q of [...wood, ...drill, ...(k === rear ? [rear.beam] : [])]) if (overlap(k, q)) wrong.add(`${k.what} dans ${q.name ?? q.what}`)
  if (rear.sides.length !== 2 || rear.sides.some((p) => !near(p.to[1], rear.beam.from[1])) || rear.pins.some((s) => !rear.sides.some((p) => s.at[0] - 10 > p.from[0] && s.at[0] + 10 < p.to[0]))) wrong.add('traverse des tuyaux mal posée')
  if (l.bolts.some((b) => overlap(rear.beam, { from: [b.at[0] - 9, b.at[1] - (b.over ?? 0), b.at[2] - 9], to: [b.at[0] + 9, b.at[1] + (b.dir[1] ? b.length : 9), b.at[2] + 9] }))) wrong.add('traverse des tuyaux sur un réglage')
  for (const h of [hoses(l), hoses(l, 0, true)].flatMap((q) => Object.values(q))) for (const p of h.way) if (p[2] > rear.from[2] - 2 && Math.abs(p[0] - l.vacuum) < 170 && p[1] < 0 && !rear.holes.some((q) => Math.hypot(p[0] - q.x, p[1] - q.y) < 0.5)) wrong.add(`${h.label} pas droit entre les deux planches`)
  // le flexible, branché sur chacun : jamais devant les tables, ni dans le bois, ni dans l'aspirateur au-dessus de sa prise
  for (const h of Object.values(hoses(l))) for (const p of hookUp(l, h)) {
    if (p[2] + HOSE.pipe > 0) wrong.add(`flexible de ${h.label} devant l’établi de ${Math.round(p[2] + HOSE.pipe)} mm`)
    for (const q of wood) if (q !== vacuum && overlap(around(p, HOSE.pipe * 0.95), q)) wrong.add(`flexible de ${h.label} dans ${q.name} en ${p.map(Math.round)}`)
    if (p[2] < -VACUUM.front && p[1] > -400 && p[1] - HOSE.pipe < l.ground(l.vacuum) + VACUUM.height + 5) wrong.add(`flexible de ${h.label} dans l’aspirateur`)
  }
  const cords = power(l).cords
  router.group.removeFromParent()
  for (const t of [0, 0.5, 1]) {
    router.align(t)
    router.group.updateMatrixWorld(true)
    const table = router.meshes.filter((q) => q.key !== 'affleureuse-vis').map((q) => { const b = boxOf(q.mesh, q.label); return { ...b, from: [b.from[0] + l.bays[1].x, b.from[1], b.from[2]], to: [b.to[0] + l.bays[1].x, b.to[1], b.to[2]] } })
    const both = hoses(l, t)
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
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => { const y = a === both.left && b === both.drill ? b.way.at(-1) : null; const hit = a.way.find((p) => !(y && far(p, y) < 110) && b.way.some((q) => far(p, q) < 2 * HOSE.radius)); if (hit) wrong.add(`${a.label} contre ${b.label} en ${hit.map(Math.round)}`) }))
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
  for (const side of ['left', 'drill', 'right']) for (const p of handOf(l, side)) for (const q of [...wood, ...tool]) if (overlap(around(p, HOSE.pipe * 0.9), q) && !(q.name === 'Fond' && p[2] < -START.depth + 20)) wrong.add(`tuyau à main dans ${q.name} en ${p.map(Math.round)}`)
  for (const side of ['left', 'drill', 'right']) {
    const { from, to } = nozzleOf(l, side)
    for (let t = 0; t <= 1; t += 0.05) { const p = from.map((v, i) => v + (to[i] - v) * t); for (const q of [...wood, ...tool]) if (overlap(around(p, 20 + (NOZZLE.mouth[1] / 2 - 20) * t), q)) wrong.add(`embout dans ${q.name}`) }
    if (to[1] > 15 || to[0] > l.right || to[0] < l.left) wrong.add('embout loin de la table')
  }
  for (const hose of Object.values(hoses(l))) for (const p of hookUp(l, hose)) for (const q of wood) if (q !== vacuum && overlap(around(p, HOSE.pipe * 0.9), q)) wrong.add(`flexible dans ${q.name}`)
  verify('tuyaux des copeaux', [...wrong])
  console.log(`      ${Object.values(hoses(l)).map((h) => `${h.label} ${Math.round(h.long)}`).join(', ')}`)
}
// ---- boîtes à accrocher : les crans s'emboîtent, le crochet coiffe le fond, le plan tient sur la feuille ----
{
  const { BOX, boxesSvg, boxSheets, CASE, cornerOf, GUN, layOut, PLAN, platesOf, TRAYS } = await import('../src/calc/boxes.ts')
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
    if (l.lamps.some((q) => Math.abs(q.x - t.x) < t.wide / 2 + 30) || l.sockets.some((x) => t.bottom < SOCKETS.y + SOCKETS.high + 12 && Math.abs(x - t.x) < t.wide / 2 + SOCKETS.long / 2 + 20) || TRAYS.some((o) => o !== t && Math.abs(o.x - t.x) < (o.wide + t.wide) / 2 + 10)) wrong.add(`${t.label} contre une lampe, des prises ou l'autre boîte`)
  }
  const spots = layOut().map(({ plate: p, sheet, x, y }) => ({ from: [x + 1000 * sheet, y], to: [x + 1000 * sheet + p.wide, y + p.high], right: x + p.wide }))
  if (spots.some((a, i) => a.right > PLAN.width - 4 || a.to[1] > PLAN.height - 4 || spots.some((b, j) => j > i && [0, 1].every((k) => Math.min(a.to[k], b.to[k]) > Math.max(a.from[k], b.from[k]))))) wrong.add('plan qui déborde')
  const plan = Array.from({ length: boxSheets() }, (_, i) => boxesSvg(i)).join('')
  if ((plan.match(/<path/g) ?? []).length !== TRAYS.reduce((n, t) => n + (t.open ? 6 : 7), 0) || /NaN/.test(plan)) wrong.add('plan incomplet')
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
    const { RACK } = await import('../src/calc/layout.ts')
    const rods = l.bolts.filter((q) => q.use === 'Niveau').map((b) => ({ from: [b.at[0] - 9, b.at[1] - b.over, b.at[2] - 9], to: [b.at[0] + 9, b.at[1], b.at[2] + 9] }))
    for (const [i, a] of crates.entries()) {
      const deck = l.rack.shelves[a.tool.floor]
      if (a.from[0] < deck.from[0] || a.to[0] > deck.to[0] || a.from[2] < l.rack.lips[0].to[2] || a.to[1] > (a.tool.floor ? -RACK.head : l.rack.shelves[1].from[1]) - 20) wrong.add(`${a.tool.name} dépasse de son étage`)
      for (const q of [...l.pieces, ...l.rack.cleats, l.rack.rear, ...l.rack.lips, ...rods, ...crates.slice(i + 1)]) if (overlap(a, q)) wrong.add(`${a.tool.name} dans ${q.name ?? q.what ?? q.tool?.name ?? 'un réglage'}`)
    }
    made.dispose()
  }
  verify('boîtes à accrocher', [...wrong].slice(0, 6))
}
// ---- rangement du tiroir : rien ne se traverse, tout tient dans le tiroir et sur les feuilles ----
{
  const { BOX, PLAN } = await import('../src/calc/boxes.ts')
  const { binAt, binPlates, BINS, letters, load, RACK, rackPlace, rackSheets, rackSvg, roomOf, slats } = await import('../src/calc/organizer.ts')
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
  const sheets = rackSheets()
  for (const s of sheets) for (const v of [...rackSvg(s).matchAll(/ d="([^"]+)"/g)].map((m) => m[1].slice(1, -1).split('L').map((q) => q.split(' ').map(Number)))) if (v.flat().some(Number.isNaN) || v.some(([x, y]) => x < 4.9 || y < 4.9 || x > PLAN.width - 4.9 || y > PLAN.height - 4.9)) wrong.add('plan qui déborde')
  if (sheets.flat().length !== 10 + all.length) wrong.add('planches oubliées au plan')
  verify('rangement du tiroir', [...wrong].slice(0, 6))
  console.log(`      ${BINS.length} boîtes, ${all.length} planches, ${sheets.length - 1} feuilles`)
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
  const { from, to, front } = tops[0].hole
  const rest = l.pieces.filter((p) => p.name === 'Traverse')
  const beds = l.stays.filter((k) => k.what === DRILL_BED)
  verify('découpe de la perceuse', [
    ...(tops.length === 2 && near(tops[0].to[0] - tops[0].from[0], 1600) && near(tops[0].to[0], tops[1].from[0]) ? [] : ['pas deux planches, dont une entière']),
    ...(near(to - from, DRILL.width + 2) && near(front, DRILL.back + DRILL.depth + 1) && near((from + to) / 2, l.bays[2].x) ? [] : ['découpe ratée']),
    ...([[from, 'to'], [to, 'from']].every(([x, k]) => rest.some((t) => near(t[k][0], x))) && rest.some((t) => t.from[0] + 25 < l.joint && t.to[0] - 25 > l.joint) ? [] : ['bord sans traverse']),
    ...(beds.length === 2 && beds.every((k) => near(k.to[1], -DRILL.base) && k.from[2] > DRILL.back && k.to[2] <= front) ? [] : ['semelle mal posée']),
  ])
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
  const free = /^(homme|traits|prises : .*cordon|plateaux : Trait|multiprises : (Câble|Rallonge)|tuyaux : Embout fin)/
  for (const k of mute) if (!free.test(k)) wrong.add(`${k} : sans achat`)
  verify('liens vers les achats', [...wrong])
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
const need = { 'machines.md': ['Débranche', 'Jamais une pièce trop courte', 'ne redresse pas', 'Roulettes freinées', 'Remets les quatre vis', 'jamais un bloc branché dans un autre', 'masque FFP2'], 'a-faire.md': ['À mesurer'], 'achats.md': ['<!-- achats -->', 'avant les mesures'], 'pieces.md': ['quincaillerie', 'masque FFP2', '200 kg au moins'], 'decoupe.md': ['pieces', 'caissons'], 'calculs.md': ['mesures'] }
verify('textes', Object.entries(need).flatMap(([f, words]) => words.filter((w) => !docs[f]?.includes(w)).map((w) => `${f} : « ${w} » absent`)))
// ---- mesure : elle s'accroche au vrai coin, et jamais à un coin caché ----
{
  const { PerspectiveCamera, Vector3 } = await import('three')
  const { cornerAt } = await import('../src/measure.ts')
  const plan = layout(START)
  const machine = createMachine(plan, [null, null, null], null)
  machine.group.updateMatrixWorld(true)
  const camera = new PerspectiveCamera(32, 1.5, 40, 30000)
  camera.position.set(1500, 1500, 4000)
  camera.lookAt(0, -200, -300)
  camera.updateMatrixWorld(true)
  const view = { camera, width: 1200, height: 800, meshes: () => machine.meshes.filter((m) => m.userData.part.id !== 'homme') } // il est caché au départ
  const px = (p) => {
    const s = new Vector3(...p).project(camera)
    return { x: ((s.x + 1) / 2) * 1200, y: ((1 - s.y) / 2) * 800 }
  }
  const wrong = []
  for (const top of plan.pieces.filter((p) => p.part === 'plateaux')) {
    const corner = [top.to[0], 0, 0]
    const { x, y } = px(corner)
    const got = cornerAt(view, { x: x - 2, y: y - 1 }, 22)
    if (!got || got.distanceTo(new Vector3(...corner)) > 0.1) wrong.push(`${top.name} : ${got?.toArray().map(Math.round)}`)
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
  const { crossesOf, FOOT_JIG, JIGS, poses, sheets, templateSvg, traits, wordsOf } = await import('../src/calc/templates.ts')
  const { EASE, partsOf, PLY, SHEET, TAIL, TEXT } = await import('#lib/jigs')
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
    if (Math.max(...text.map((t) => t.length)) * TEXT * 0.68 > j.length + (j.middle ? 0 : TAIL) - 2 || text.length * (TEXT + 1.5) > j.between + EASE - 8) wrong.add(`${j.name} : trop de texte sur le dos`)
  }
  let parts = 0
  sheets().forEach((_, k) => {
    const boxes = [...templateSvg(k).matchAll(/<path d="M([^Z]*)Z/g)].map(([, d]) => span(d.split('L').map((p) => p.split(' ').map(Number))))
    parts += boxes.length
    boxes.forEach((a, i) => {
      if (a[0][0] < 5 || a[1][0] < 5 || a[0][1] > SHEET.width - 5 || a[1][1] > SHEET.height - 5) wrong.add('pièce hors de la planche')
      for (const b of boxes.slice(i + 1)) if (close(a, b, PLY)) wrong.add('pièces du plan trop proches')
    })
  })
  if (parts !== 4 * JIGS.length + 1) wrong.add('pièces du plan')
  // posés sur la table de droite, sans dépasser ni se toucher
  const machine = createMachine(l, [null, null, null], null)
  machine.group.updateMatrixWorld(true)
  const spots = machine.locate('gabarits')
  const table = l.pieces.filter((p) => p.part === 'plateaux').at(-1)
  spots.forEach((b, i) => {
    if (b.min.x < table.from[0] || b.max.x > table.to[0] || b.min.z < table.from[2] || b.max.z > table.to[2] || b.min.y < 0) wrong.add('gabarit hors de la table')
    if (spots.some((o, n) => n > i && o.intersectsBox(b))) wrong.add('gabarits l’un dans l’autre')
  })
  if (spots.length !== JIGS.length || machine.locate('traits').length !== lines.length) wrong.add('gabarits ou traits pas dessinés')
  machine.dispose()
  verify(`gabarits : ${JIGS.length} modèles, ${sheets().length} planches, ${all.length} poses, ${lines.length} traits`, [...wrong])
}
console.log(`      ${bars(l).length} chevrons, ${plates(l).length} plaques, plis : ${Object.entries(flex).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')}`)
if (bad) process.exit(1)
console.log('Tout est bon')
