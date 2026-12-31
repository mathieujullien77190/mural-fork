// Contrôle la table de la scie : bois, boulons, scie, niveau, coupes et textes, pour toutes les tailles permises.
import { readdirSync, readFileSync } from 'node:fs'
import * as THREE from 'three'

const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
globalThis.self ??= globalThis
const { BAR_ROD, BITE, GAP, layout, LIMITS, LOCKNUT, NUT, PANEL, POCKET, RAIL_X, SAW, SAW_BOXES, SAW_ROD, SHIM, SHORT, START, TALL, THIN, WASHER } = await import('../src/calc/layout.ts')
const { BAR, bars, bending, boltCounts, cutList, hardware, lengthOf, panels, sawTravel, travel } = await import('../src/calc/summary.ts')
const { cables, jackAt } = await import('../src/calc/cables.ts')
const { guideGap, LEVEL, RANGE, verdicts } = await import('../src/calc/levels.ts')
const { advice, bladeUp, bottomOf, duration, JOBS, MOST, mostCut, poseAt, pressAt, sledStart } = await import('../src/calc/work.ts')
const { boltOn, JOINER, SAWN, LEFT_SCREW, PRESS, SLED, SLED_CLEAR, sledCuts, sledParts, TONGUE } = await import('../src/calc/sled.ts')
const { AREA, PROFILE, SECTION } = await import('../src/calc/rail.ts')
const { readModules, takeFrom } = await import('#lib/cad/read')
const { BOX_SCREW, cuts, cutSvg, cutRange, fenceParts, HOME, homeOf, KEY, KIT, LIFTED, PULLOFF, RAIL_SCREW, RAIL_SHIM, screwsAt, SPEED, START_CUT, STEPS_PER_MM } = await import('../src/calc/fence.ts')
const { EASE, JIGS, lettersOf, marks, partsOf, PLY, SHEET, sheets, TAIL, templateSvg, TEXT, textOf, traits } = await import('../src/calc/templates.ts')
const { createMachine, PARTS } = await import('../src/machine.ts')

let bad = 0
const check = (name, problems) => {
  if (problems.length) bad++
  console[problems.length ? 'error' : 'log'](`${problems.length ? 'ECHEC' : 'ok   '} ${name}${problems.length ? ` : ${[...new Set(problems)].slice(0, 6).join(' ; ')}` : ''}`)
}
const HOME_AT = (l) => homeOf(l)
const near = (a, b, d = 1e-6) => Math.abs(a - b) < d
const overlap = (a, b) => [0, 1, 2].every((i) => Math.min(a.to[i], b.to[i]) - Math.max(a.from[i], b.from[i]) > 0.01)
/** Ce qu'occupe un boulon : tige, tête, écrous et rondelles, chacun dans sa boîte (section, puis longueur). */
const solids = (b) => {
  const axis = b.dir.findIndex((v) => v)
  const slab = (r, s, e) => {
    const [from, to] = [b.at.map((v) => v - r), b.at.map((v) => v + r)]
    const ends = [b.at[axis] + b.dir[axis] * s, b.at[axis] + b.dir[axis] * e]
    ;[from[axis], to[axis]] = [Math.min(...ends), Math.max(...ends)]
    return { from, to }
  }
  const r = 4
  const out = [{ what: 'tige', ...slab(r, -b.over, b.length - b.over) }]
  const one = WASHER + NUT[b.size]
  if (b.use === 'Barre du rail') {
    const { radius: q, length: h } = BAR_ROD.barrel
    const c = [b.at[0], b.at[1], b.at[2] + b.grip]
    return [...out, { what: 'écrou', ...slab(r * 2.1, -one, 0) }, { what: 'tourillon', from: [c[0] - q, c[1] - h / 2, c[2] - q], to: [c[0] + q, c[1] + h / 2, c[2] + q] }]
  }
  /** Les logements des écrous, un peu plus larges qu'eux. */
  const sunk = b.sunk ? [[-b.sunk, 0], [b.grip, b.grip + b.sunk]].map(([s, e]) => ({ what: 'logement', ...slab(POCKET.radius, s, e) })) : []
  if (b.head === 'écrou') return [...out, ...sunk, { what: 'écrou', ...slab(r * 2.1, -one, 0) }, { what: 'écrou', ...slab(r * 2.1, b.grip, b.grip + one) }]
  const wood = b.use === 'Niveau' ? TALL : THIN
  out.push({ what: 'tête', ...slab(r * 2.1, -one - NUT.M8, 0) }, { what: 'écrou frein', ...slab(r * 2.1, wood, wood + WASHER + LOCKNUT) })
  out.push(b.use === 'Niveau' ? { what: 'contre-écrou', ...slab(r * 2.1, b.grip - one, b.grip) } : { what: 'manchon', ...slab(7.5, b.grip, b.grip + SAW_ROD.sleeve) })
  return out
}

const bag = {}
const say = (kind, text) => (bag[kind] ??= []).push(text)
const range = ([a, b], n) => Array.from({ length: n }, (_, i) => Math.min(b, Math.max(a, Math.round((a + ((b - a) * i) / (n - 1)) / 10) * 10)))
const { APART, LANES, PANEL_SCREW, panelScrews } = await import('../src/calc/panels.ts')
const cases = [START]
for (const height of range(LIMITS.height, 3)) for (const right of range(LIMITS.right, 13)) for (const out of range(LIMITS.out, 5)) cases.push({ height, right, out })
for (const s of cases) {
  const l = layout(s)
  const at = `${s.height}/${s.right}/${s.out}`
  const boxes = l.pieces
  boxes.forEach((a, i) => {
    if (a.to.some((v, k) => v - a.from[k] < 1)) say('bois', `${a.name} vide (${at})`)
    for (const b of boxes.slice(i + 1)) if (overlap(a, b)) say('bois', `${a.name} dans ${b.name} (${at})`)
    for (const [name, [from, to]] of Object.entries(SAW_BOXES)) if (overlap(a, { from, to })) say('scie', `${a.name} dans ${name} (${at})`)
  })
  const parts = l.bolts.map(solids)
  l.bolts.forEach((b, i) => {
    for (const p of parts[i])
      for (const w of boxes) {
        if (!overlap(p, w)) continue
        if (!((['tige', 'tourillon'].includes(p.what) || b.sunk) && b.through.includes(w))) say('boulons', `${b.use}, ${p.what} dans ${w.name} (${at})`)
      }
    // passage de la douille et de sa rallonge, puis de la visseuse, droit dans l'axe ; sous la scie, une petite visseuse à chocs
    if (b.head !== 'écrou') {
      const [x, y, z] = b.at
      const way = (rad, a, e) => ({ from: [x - rad, a, z - rad], to: [x + rad, e, z + rad] })
      for (const lane of b.use === 'Scie' ? [way(10, y - 75, y - 2), way(28, y - 200, y - 75)] : [way(10, y - 100, y - 2), way(28, y - 300, y - 100)]) for (const w of boxes) if (overlap(lane, w)) say('visseuse', `${b.use} : ${w.name} gêne (${at})`)
    }
    for (const w of b.through) if (!overlap(parts[i][0], w)) say('boulons', `${b.use} à côté de ${w.name} (${at})`)
    // du bois autour du trou : 1,5 fois le diamètre
    for (const w of b.through)
      for (const k of [0, 1, 2]) if (!b.dir[k] && (b.at[k] - w.from[k] < 12 || w.to[k] - b.at[k] < 12)) say('bords', `${b.use} au bord de ${w.name} (${at})`)
    for (let j = i + 1; j < parts.length; j++) for (const p of parts[i]) for (const q of parts[j]) if (overlap(p, q)) say('croisés', `${b.use} ${p.what} et ${l.bolts[j].use} ${q.what} (${at})`)
    const past = b.length - b.over - b.grip
    if (b.sunk) {
      if (Math.max(b.over, past) > b.sunk) say('noyés', `${b.use} dépasse du bois (${at})`)
      for (const [w, s] of [[b.through[0], -b.sunk], [b.through.at(-1), b.grip + b.sunk]]) {
        const k = b.dir.findIndex((v) => v)
        const face = b.at[k] + b.dir[k] * s
        if (!near(face, w.from[k]) && !near(face, w.to[k])) say('noyés', `${b.use} : logement hors de la face de ${w.name} (${at})`)
        for (const a of [0, 1, 2]) if (a !== k && (b.at[a] - w.from[a] < POCKET.radius + 3.9 || w.to[a] - b.at[a] < POCKET.radius + 3.9)) say('noyés', `${b.use} : logement au bord de ${w.name} (${at})`)
      }
    }
    if (b.head === 'réglage') {
      if (past < BITE) say('longueurs', `${b.use} : ${past} mm de prise`)
    } else if (past < WASHER + NUT[b.size] + 1) say('longueurs', `${b.use} trop court de ${WASHER + NUT[b.size] + 1 - past} mm (${at})`)
  })
  for (const t of l.pieces.filter((p) => p.part === 'traverses' && p.name !== 'Barre du rail')) if (l.bolts.filter((b) => b.use === 'Niveau' && b.through[0] === t).length !== 2) say('niveau', `${t.name} sans ses deux points (${at})`)
  // aucune traverse derrière une rainure de la scie : la place d'une glissière, plus tard
  for (const t of l.pieces.filter((p) => p.name === 'Traverse de sortie')) for (const x of SAW.grooves.at) if (t.to[0] > x - 32 && t.from[0] < x + 32) say('glissières', `traverse derrière une rainure (${at})`)
  // chaque rail est serré contre un chevron qui porte le plateau, jamais contre un poteau : il suit l'inclinaison
  const rails = fenceParts(l).filter((q) => q.part === 'rails-guide' && q.look === 'rail')
  for (const q of rails) {
    const held = l.pieces.filter((p) => q.to[1] - p.from[1] >= 20 && p.to[1] - q.from[1] >= 20 && p.to[0] - p.from[0] > 250 && (near(q.from[2], p.to[2] + SHIM.thick + SHIM.back) || near(q.to[2], p.from[2] - SHIM.thick - SHIM.back)))
    if (held.length !== 1 || held[0].part !== 'traverses') say('guide', `${q.label} tenu par ${held.map((p) => p.name)} (${at})`)
    // ses cales touchent à la fois le rail et le bord d'un plateau : une par vis
    const shims = fenceParts(l).filter((p) => p.label === RAIL_SHIM && p.on === q.on)
    const edge = (c) => l.pieces.some((p) => p.stock === 'panneau' && (near(c.from[2], p.to[2]) || near(c.to[2], p.from[2])) && c.to[1] - p.from[1] >= 2.9 && c.from[0] >= p.from[0] && c.to[0] <= p.to[0])
    if (shims.length !== screwsAt(l, q.on).length || !shims.every((c) => edge(c) && (near(c.to[2], q.from[2]) || near(c.from[2], q.to[2])))) say('guide', `${q.label} : cales mal placées (${at})`)
  }
  // deux poutres ne se touchent jamais bout contre côté
  const beams = l.pieces.filter((p) => p.part === 'poutres')
  for (const a of beams) for (const b of beams) if (a !== b && near(a.from[2], b.to[2], 1.5) && overlap({ from: [a.from[0], a.from[1], 0], to: [a.to[0], a.to[1], 1] }, { from: [b.from[0], b.from[1], 0], to: [b.to[0], b.to[1], 1] })) say('écarts', `${a.mark} touche ${b.mark} (${at})`)
  for (const a of beams) for (const b of beams) if (a !== b && near(a.from[0], b.to[0], 1.5) && overlap({ from: [0, a.from[1], a.from[2]], to: [1, a.to[1], a.to[2]] }, { from: [0, b.from[1], b.from[2]], to: [1, b.to[1], b.to[2]] })) say('écarts', `${a.mark} touche ${b.mark} (${at})`)
  // les autres bouts : à fleur des poteaux ; un bout en retrait l'est parce qu'une autre poutre est juste là
  for (const { beam, post, alongX } of l.crossings) {
    const k = alongX ? 0 : 2
    for (const [end, dir] of [['from', -1], ['to', 1]]) {
      const back = (post[end][k] - beam[end][k]) * dir
      if (near(back, 0) || back < -20) continue
      const longer = { from: [...beam.from], to: [...beam.to] }
      longer[end][k] = post[end][k] + dir
      const blocked = beams.some((q) => q !== beam && overlap(longer, q))
      if (back > 20) continue
      if (back !== SHORT || !blocked) say('écarts', `${beam.mark} : ${back} mm en retrait de ${post.mark} (${at})`)
    }
  }
  // jamais quatre trous au même endroit : deux poutres à la même hauteur dans un poteau n'y ont pas deux tiges chacune
  for (const post of l.posts) for (const h of new Set(l.crossings.filter((c) => c.post === post).map((c) => c.beam.from[1]))) {
    const count = l.bolts.filter((b) => b.use === 'Châssis' && b.through[1] === post && b.through[0].from[1] === h).length
    if (count > 3) say('trous', `${count} dans ${post.mark} (${at})`)
  }
  // guide, de la plus petite coupe à la plus grande : il ne touche que ses rails
  const { min, max } = cutRange(l)
  if (max - min < 200) say('guide', `course de ${max - min} mm (${at})`)
  const gear = fenceParts(l)
  const beam = l.pieces.find((p) => p.part === 'guide')
  const still = [...l.pieces.filter((p) => p !== beam).map((p) => ({ ...p, label: p.name })), ...Object.entries(SAW_BOXES).map(([label, [from, to]]) => ({ label, from, to })), { label: 'interrupteur', from: [-215, -190, 265], to: [-145, -60, 420] }, { label: 'protecteur', from: [-14, 0, -160], to: [14, 91, 127] }, ...parts.flatMap((q, i) => q.map((o) => ({ ...o, label: `${l.bolts[i].use}, ${o.what}` })))]
  const fixed = gear.filter((p) => !p.moving)
  for (const p of fixed) for (const q of still) if (overlap(p, q) && !(p.label === RAIL_SCREW && q.part === 'traverses') && !(p.label === BOX_SCREW && q.name === 'Poutre basse, en largeur')) say('guide', `${p.label} dans ${q.label} (${at})`)
  for (const cut of [min, START_CUT, (min + max) / 2, max, HOME - START_CUT > 0 && s === START ? HOME : max]) {
    const go = (p) => ({ ...p, from: [p.from[0] + cut - START_CUT, p.from[1], p.from[2]], to: [p.to[0] + cut - START_CUT, p.to[1], p.to[2]] })
    for (const p of [...gear.filter((g) => g.moving), { ...beam, label: 'guide' }].map(go)) {
      for (const q of still) if (overlap(p, q)) say('guide', `${p.label} dans ${q.label}, coupe de ${cut} (${at})`)
      // la tige de la molette et la languette vont dans la fente du rail : voulu
      for (const q of fixed) if (overlap(p, q) && !((p.part === 'molettes' || p.label === KEY) && q.part === 'rails-guide')) say('guide', `${p.label} dans ${q.label}, coupe de ${cut} (${at})`)
    }
  }
  // guide enlevé : il se lève tout droit, sans rien accrocher, et plus rien ne dépasse du plateau
  for (const p of [...gear.filter((g) => g.moving && LIFTED.includes(g.part)), { ...beam, label: 'guide' }]) {
    const up = { ...p, to: [p.to[0], p.to[1] + 200, p.to[2]] }
    for (const q of [...still, ...fixed]) if (overlap(up, q) && !((p.part === 'molettes' || p.label === KEY) && q.part === 'rails-guide')) say('enlever', `${p.label} accroche ${q.label} (${at})`)
  }
  for (const q of fixed) if (q.to[1] > 0) say('enlever', `${q.label} dépasse du plateau (${at})`)
  // traîneau : son rail ne touche que ses appuis ; lui, rien de sa première place à la dernière, guide enlevé ou au large
  const sled = sledParts(l)
  const railing = sled.filter((p) => !p.moving)
  const slotted = (p) => p.label === JOINER || (p.round === 1 && p.part === 'rail-traineau')
  for (const p of railing) for (const q of [...still, ...l.bolts.flatMap(solids).map((b) => ({ ...b, label: 'boulon' })), ...fixed])
    if (overlap(p, q) && !(p.label === LEFT_SCREW && q.part === 'traverses') && !(slotted(p) && q.look === 'rail')) say('traîneau', `${p.label || p.key} dans ${q.label || q.key} (${at})`)
  for (const p of railing) if (p.to[1] > 0) say('traîneau', `${p.label} dépasse du plateau (${at})`)
  const parked = [...gear.filter((g) => g.moving && LIFTED.includes(g.part)), { ...beam, label: 'guide' }].map((p) => ({ ...p, from: [p.from[0] + SLED_CLEAR - START_CUT, p.from[1], p.from[2]], to: [p.to[0] + SLED_CLEAR - START_CUT, p.to[1], p.to[2]] }))
  for (const ref of [0, SLED.rest, ...JOBS.filter((j) => j.kind === 'traineau').map(sledStart)])
    for (const p of sled.filter((q) => q.moving)) {
      const go = { ...p, from: [p.from[0], p.from[1], p.from[2] + ref - SLED.rest], to: [p.to[0], p.to[1], p.to[2] + ref - SLED.rest] }
      // le protecteur est enlevé pour le traîneau : la notice le dit
      for (const q of [...still.filter((s) => s.label !== 'protecteur'), ...fixed, ...railing, ...parked]) if (overlap(go, q) && !(p.label === TONGUE && q.look === 'rail')) say('traîneau', `${p.label} dans ${q.label || q.key}, butée à ${ref} (${at})`)
    }
  // câbles : ni bois, ni boulon, ni pièce du guide sur toute sa course, ni autre câble
  const lines = cables(l).map((c) => ({ ...c, pts: c.way.slice(1).flatMap((b, i) => {
    const a = c.way[i]
    const count = Math.max(1, Math.ceil(Math.hypot(...b.map((v, k) => v - a[k])) / 2))
    return Array.from({ length: count + 1 }, (_, n) => a.map((v, k) => v + ((b[k] - v) * n) / count))
  }), hull: { from: [0, 1, 2].map((k) => Math.min(...c.way.map((p) => p[k])) - 3), to: [0, 1, 2].map((k) => Math.max(...c.way.map((p) => p[k])) + 3) } }))
  const inside = (q, [x, y, z], r) => x > q.from[0] - r && x < q.to[0] + r && y > q.from[1] - r && y < q.to[1] + r && z > q.from[2] - r && z < q.to[2] + r
  const wide = (p) => (p.moving ? { ...p, from: [p.from[0] + min - START_CUT, p.from[1], p.from[2]], to: [p.to[0] + HOME_AT(l) - START_CUT, p.to[1], p.to[2]] } : p)
  const solid = [...still, ...gear.filter((p) => !['foam'].includes(p.material) && p.look !== 'carte').map(wide)]
  for (const c of lines) {
    for (const q of solid) if (overlap(c.hull, q) && c.pts.some((p) => inside(q, p, c.r - 0.05))) say('câbles', `${c.from} dans ${q.label || q.key} (${at})`)
    if (c.pts.some((p) => p[1] < l.floor + c.r)) say('câbles', `${c.from} dans le sol (${at})`)
    for (const d of lines) if (d !== c && c.pts.some((p) => d.pts.some((q) => Math.abs(p[0] - q[0]) < 6 && Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < c.r + d.r))) say('câbles', `${c.from} touche ${d.from} (${at})`)
  }
  // plateaux : au moins deux vis par traverse, trois à la taille choisie ; aucune ne touche une tige, une vis du rail ni ne sort dessus
  const held = panelScrews(l)
  const near2 = [...parts.flat(), ...fenceParts(l).filter((p) => p.label === RAIL_SCREW)]
  for (const t of l.pieces.filter((p) => /^Traverse/.test(p.name))) {
    const mine = held.filter((v) => v.through === t)
    if (mine.length < (s === START ? 3 : 2)) say('plateaux', `${t.mark} : ${mine.length} vis (${at})`)
    const spots = mine.map((v) => v.from).sort((a, b) => a - b)
    if (spots.some((v, i) => i && v - spots[i - 1] < APART)) say('plateaux', `${t.mark} : vis trop proches (${at})`)
  }
  for (const v of held) {
    const [x, y, z] = v.at
    const tube = (r, a, b) => ({ from: [x - r, a, z - r], to: [x + r, b, z + r] })
    const [body, well] = [tube(PANEL_SCREW.size / 2, y, y + PANEL_SCREW.length), tube(PANEL_SCREW.well, v.through.from[1], y)]
    if (body.to[1] > -3 || body.to[1] < -PANEL + 10) say('plateaux', `vis de mauvaise longueur (${at})`)
    for (const o of near2) if (overlap(body, o) || overlap(well, o)) say('plateaux', `${v.through.mark} : vis contre ${o.what ?? o.label} (${at})`)
    if ([0, 2].some((k) => well.from[k] < v.through.from[k] + 5 || well.to[k] > v.through.to[k] - 5)) say('plateaux', `${v.through.mark} : trou au bord (${at})`)
    if (!l.pieces.some((p) => p.stock === 'panneau' && overlap(p, body))) say('plateaux', `${v.through.mark} : vis à côté du plateau (${at})`)
    for (const [r, a, b] of LANES) for (const w of boxes) if (overlap(tube(r, v.through.from[1] - b, v.through.from[1] - a), w)) say('plateaux', `${v.through.mark} : ${w.name} gêne la visseuse (${at})`)
  }
  const names = l.pieces.map((p) => p.mark).filter(Boolean)
  if (new Set(names).size !== names.length || names.length !== l.pieces.filter((p) => p.stock === 'chevron').length) say('repères', `repère en double ou absent (${at})`)
  // en bas, chaque poutre en largeur repose sur les trois en profondeur
  const low = (n) => l.pieces.filter((p) => p.name === `Poutre basse, en ${n}`)
  for (const a of low('largeur')) for (const b of low('profondeur')) if (!near(a.from[1], b.to[1]) || b.from[2] > a.from[2] || b.to[2] < a.to[2]) say('appuis', `croisement non porté (${at})`)
  // en haut, à l'arrière, pareil : les deux poutres de niveau de la sortie reposent sur celles de côté
  const named = (name) => l.pieces.filter((p) => p.name === name)
  for (const a of named('Poutre de niveau, sortie')) for (const b of named('Poutre haute de côté')) if (!near(a.from[1], b.to[1]) || b.from[2] > a.from[2] || b.to[2] < a.to[2] || a.from[0] > b.from[0] || a.to[0] < b.to[0]) say('appuis', `croisement du haut non porté (${at})`)
  const [side, out] = ['panneau-droite', 'panneau-sortie'].map((id) => l.pieces.find((p) => p.part === id))
  if (!near(side.to[1], 0) || !near(out.to[1], 0)) say('niveau', `hauteur des panneaux (${at})`)
  if (!near(side.from[0] - SAW.width / 2, GAP.right) || !near(-SAW.depth / 2 - out.to[2], GAP.back)) say('niveau', `vide autour de la scie (${at})`)
  if (RAIL_X.to(l) - RAIL_X.from > PROFILE.bar) say('coupes', `rail plus long que sa barre (${at})`)
  if (!panels(l).fits) say('coupes', `les panneaux ne tiennent pas dans une plaque (${at})`)
  for (const cuts of bars(l)) if (cuts.reduce((a, c) => a + c + BAR.extra, 0) > BAR.length) say('coupes', `barre trop pleine (${at})`)
  if (cutList(l).reduce((n, r) => n + r.count, 0) !== l.pieces.filter((p) => p.stock === 'chevron').length) say('coupes', `pièces oubliées (${at})`)
  const b = bending(l)
  if (b.panel > 1 || b.stiffener > 0.5) say('raideur', `panneau ${b.panel.toFixed(2)}, traverse ${b.stiffener.toFixed(2)} mm (${at})`)
}
const n = `${cases.length} tailles`
check(`bois : rien ne se traverse, ${n}`, bag.bois ?? [])
check('bois : rien dans la scie, ses rails, sa manivelle ni sa sortie de sciure', bag.scie ?? [])
check('boulons : chacun traverse ses pièces, et rien d’autre', bag.boulons ?? [])
check('boulons : aucun n’en touche un autre, écrous compris', bag.croisés ?? [])
check('boulons : jamais au bord du bois', bag.bords ?? [])
check('poteaux : jamais quatre trous à la même hauteur', bag.trous ?? [])
check('boulons : assez longs', bag.longueurs ?? [])
check('châssis : écrous et rondelles noyés, rien ne dépasse, au moins 3,9 mm de bois autour', bag.noyés ?? [])
check('table de sortie : aucune traverse derrière les rainures de la scie', bag.glissières ?? [])
check('guide : ne touche que ses rails, sur toute sa course ; interrupteur libre', bag.guide ?? [])
check('guide : s’enlève tout droit vers le haut, et plus rien ne dépasse du plateau', bag.enlever ?? [])
check('traîneau : ne touche que son rail, sur toute sa course ; rail sous le plateau, interrupteur libre', bag.traîneau ?? [])
check('poutres : à fleur des poteaux, sauf un vide là où un bout tombe contre une autre', bag.écarts ?? [])
check('câbles : aucun ne touche une pièce, une vis ni un autre câble, à toutes les tailles', bag.câbles ?? [])
check('repères : un par chevron', bag.repères ?? [])
check('réglages : la visseuse passe tout droit par-dessous', bag.visseuse ?? [])
check('plateaux : vissés par-dessous, sans rien toucher ni sortir dessus, visseuse libre', bag.plateaux ?? [])
check('niveau : deux points par traverse, panneaux à leur hauteur', bag.niveau ?? [])
check('châssis : les poutres se portent, en bas et en haut', bag.appuis ?? [])
check('coupes : chevrons de 3 m, une plaque de 1600 × 800 par panneau, rails dans une barre', bag.coupes ?? [])
check('raideur : panneau sous 1 mm, traverse sous 0,5 mm, pour 20 kg', bag.raideur ?? [])
check('réglages : au moins 5 mm de course dans chaque sens', [travel, sawTravel].filter((t) => t.up < 5 || t.down < 5).map((t) => JSON.stringify(t)))

// ---- gabarits : posés comme le disent les tableaux, leurs croix tombent sur les tiges, sur la poutre et sur le poteau ----
{
  const wrong = []
  // le flanc avant se découpe vu de dehors, `s` à droite et `c` en bas : en main, il tourne, il ne se retourne pas
  const HELD = {
    poutre: { first: [[1, 0], [0, -1]], last: [[-1, 0], [0, 1]], slide: [[1, 0], [0, -1]] },
    poteau: { first: [[0, -1], [-1, 0]], last: [[0, 1], [1, 0]], slide: [[0, -1], [-1, 0]] },
  }
  for (const h of Object.values(HELD)) for (const [k, [s, c]] of Object.entries(h)) if (s[0] * c[1] - s[1] * c[0] !== -1) wrong.push(`gabarit en miroir (${k})`)
  for (const cas of cases) {
    const l = layout(cas)
    const pairs = l.bolts.filter((b) => b.use === 'Châssis')
    const all = marks(l)
    if (all.length !== 2 * l.crossings.length || pairs.length !== all.length - l.crossings.filter((c) => c.single).length) wrong.push(`${all.length} poses pour ${pairs.length} tiges`)
    l.crossings.forEach(({ beam, post, single }, i) => {
      const own = pairs.filter((b) => b.through[0] === beam && b.through[1] === post)
      for (const { jig, piece, where, edge, shim } of [all[2 * i], all[2 * i + 1]]) {
        let hit = 0
        const beamy = jig.on === 'poutre'
        if (shim && shim !== PLY) wrong.push(`${piece.name} : cale de ${shim} mm`)
        if ((where === 'slide') !== jig.middle) wrong.push(`gabarit ${jig.name} mal choisi`)
        // vu de devant (modèle 1) ou du côté droit (modèle 2) : u vers la droite, y vers le haut, depuis le coin bas gauche de la pièce
        const seen = jig.model === 1 ? piece.from[0] : -piece.to[2]
        const size = lengthOf(piece)
        const thick = jig.model === 1 ? piece.to[2] - piece.from[2] : piece.to[0] - piece.from[0]
        const wide = beamy ? piece.to[1] - piece.from[1] : jig.model === 1 ? piece.to[0] - piece.from[0] : piece.to[2] - piece.from[2]
        if (!near(thick, jig.between) || !near(wide, jig.cover)) wrong.push(`gabarit ${jig.name} : pas à la taille du chevron`)
        const [s, c] = HELD[jig.on][where]
        const last = where === 'last'
        // le coin entre fond et dos
        const corner = beamy ? [last ? size + shim : where === 'slide' ? edge : -shim, last ? 0 : wide] : [last ? 0 : wide, last ? 0 : where === 'slide' ? edge + jig.length : size]
        for (const [along, across] of jig.holes) {
          const [u, y] = [0, 1].map((k) => corner[k] + s[k] * along + c[k] * across)
          const left = u + seen < (jig.model === 1 ? post.from[0] + post.to[0] : -post.from[2] - post.to[2]) / 2
          if (own.some((b) => near(jig.model === 1 ? b.at[0] : -b.at[2], seen + u) && near(b.at[1], piece.from[1] + y))) hit++
          else if (!single || left) wrong.push(`gabarit ${jig.name}, ${piece.name}, ${where}`)
        }
        if (hit !== (single ? 1 : 2)) wrong.push(`gabarit ${jig.name}, ${piece.name} : ${hit} trous`)
      }
    })
  }
  // traits : à la bonne distance du bout, et au bord du croisement
  for (const cas of cases) {
    const l = layout(cas)
    const slides = marks(l).filter((m) => m.where === 'slide')
    const lines = traits(l)
    // les repères gravés valent à toutes les tailles
    for (const j of JIGS) if (lettersOf(j, l).join() !== lettersOf(j).join()) wrong.push(`gabarit ${j.name} : repères ${lettersOf(j, l)} au lieu de ${lettersOf(j)}`)
    for (const m of slides) if (!lines.some((t) => t.piece === m.piece && t.edge === m.edge)) wrong.push(`${m.piece.name} : trait absent`)
    for (const t of lines) {
      const end = t.axis === 2 ? t.piece.to[2] : t.piece.from[t.axis]
      if (!near(Math.abs(t.to[t.axis] - end), t.edge) || !near(t.from[t.axis], end)) wrong.push(`${t.piece.name} : trait mal placé`)
      const touching = l.crossings.some((c) => (c.beam === t.piece || c.post === t.piece) && [c.beam, c.post].some((q) => q !== t.piece && near(t.axis === 2 ? q.to[2] : q.from[t.axis], t.to[t.axis])))
      if (!touching) wrong.push(`${t.piece.name} : trait loin du croisement`)
    }
  }
  const start = marks(layout(START))
  const span = (pts) => [0, 1].map((k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))])
  const close = (a, b, d) => [0, 1].every((k) => a[k][0] < b[k][1] + d && b[k][0] < a[k][1] + d)
  for (const j of JIGS) {
    const name = `gabarit ${j.name}`
    if (!start.some((m) => m.jig === j)) wrong.push(`${name} ne sert à rien`)
    const p = partsOf(j)
    const holes = p.front.holes.map(span)
    // le texte, compté large
    const { lines, at } = textOf(j, 'rear')
    const half = (Math.max(...lines.map((t) => t.length)) * TEXT * 0.68) / 2
    holes.push([[at[0] - half, at[0] + half], [at[1] - TEXT - 1, at[1] + TEXT + 1]])
    holes.forEach((a, i) => {
      if (a[0][0] < 3 - (j.middle ? 0 : TAIL) || a[1][0] < 3 || a[0][1] > j.length - 1 || a[1][1] > j.cover - 3) wrong.push(`${name} : trou ou texte au bord`)
      for (const b of holes.slice(i + 1)) if (close(a, b, 0)) wrong.push(`${name} : trous ou texte qui se touchent`)
    })
    if (j.middle) continue
    // le fond entre dans les fentes et tient des deux côtés
    const [stop, slot] = [span(p.stop.outline), span(p.front.holes[2])]
    if (slot[0][1] !== 0 || slot[0][1] - slot[0][0] < PLY || stop[1][0] < slot[1][0] || stop[1][1] > slot[1][1] || stop[0][1] - stop[0][0] < j.between + EASE + 2 * PLY + 6) wrong.push(`${name} : fond`)
  }
  for (const j of JIGS) {
    const lines = ['DOS', j.name, ...lettersOf(j)]
    if (Math.max(...lines.map((t) => t.length)) * TEXT * 0.68 > j.length + (j.middle ? 0 : TAIL) - 2 || lines.length * (TEXT + 1.5) > j.between - 8) wrong.push(`gabarit ${j.name} : trop de repères sur le dos`)
    const p = partsOf(j)
    if (j.middle !== Boolean(p.base) || (j.middle && !near(Math.max(...p.front.outline.map((q) => q[1])), j.cover + EASE + PLY))) wrong.push(`gabarit ${j.name} : étui mal fermé`)
  }
  // rien d'oublié : chaque chevron debout ou couché est gravé, sur un gabarit par sens où il est croisé
  {
    const l = layout(START)
    const cut = JIGS.map((j) => [j, lettersOf(j).join(' ').split(' ')])
    for (const { beam, post, alongX } of l.crossings) for (const [p, on] of [[beam, 'poutre'], [post, 'poteau']]) if (!cut.some(([j, words]) => j.on === on && j.model === (alongX ? 1 : 2) && words.includes(p.mark))) wrong.push(`${p.mark} absent des gabarits`)
    for (const p of l.pieces.filter((q) => ['poutres', 'poteaux'].includes(q.part))) if (!l.crossings.some((c) => c.beam === p || c.post === p)) wrong.push(`${p.mark} sans croisement`)
  }
  let parts = 0
  sheets().forEach((_, k) => {
    const boxes = [...templateSvg(k).matchAll(/<path d="M([^Z]*)Z/g)].map(([, d]) => span(d.split('L').map((p) => p.split(' ').map(Number))))
    parts += boxes.length
    boxes.forEach((a, i) => {
      if (a[0][0] < 5 || a[1][0] < 5 || a[0][1] > SHEET.width - 5 || a[1][1] > SHEET.height - 5) wrong.push(`hors de la planche : ${a}`)
      for (const b of boxes.slice(i + 1)) if (close(a, b, 3)) wrong.push('pièces du plan trop proches')
    })
  })
  if (parts !== 4 * JIGS.length + 1) wrong.push('pièces du plan')
  check(`gabarits : ${JIGS.length} modèles sur ${sheets().length} planches, croix sur les tiges, ${n}`, wrong)
}

// ---- modèle 3D ----
const l = layout(START)
const glb = readFileSync(new URL('../../lib/cad/modules.glb', import.meta.url))
const take = takeFrom(await readModules(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength)))
const m = createMachine(l, take)
m.group.updateMatrixWorld(true)
const wrong = []
for (const p of PARTS) if (!m.meshesOf(p.id).length) wrong.push(`${p.id} absent`)
for (const o of m.meshes) if (!o.userData.part) wrong.push(`${o.userData.unit.label} sans fiche`)
const woods = m.meshes.filter((o) => o.userData.unit.key.startsWith('bois-') && ['ExtrudeGeometry', 'BufferGeometry'].includes(o.geometry.type))
woods.forEach((o, i) => {
  o.geometry.computeBoundingBox()
  const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
  const p = l.pieces[i]
  if (!['x', 'y', 'z'].every((k, a) => near(b.min[k], p.from[a], 0.01) && near(b.max[k], p.to[a], 0.01))) wrong.push(`${p.name} mal placé`)
})
const all = new THREE.Box3()
for (const o of m.meshes) all.union(new THREE.Box3().setFromObject(o))
if (!near(all.min.y, l.floor, 0.01)) wrong.push(`pose à ${all.min.y}, sol à ${l.floor}`)
for (const cas of cases) {
  const table = layout(cas).pieces.find((p) => p.part === 'panneau-sortie')
  if (cas.right !== LIMITS.right[0] || cas.out !== LIMITS.out[0]) continue
  const small = createMachine(layout(cas), take)
  small.group.updateMatrixWorld(true)
  for (const o of small.meshesOf('gabarits')) {
    const b = new THREE.Box3().setFromObject(o, true)
    if (b.min.x < table.from[0] || b.max.x > table.to[0] || b.min.z < table.from[2] || b.max.z > table.to[2]) wrong.push('gabarit hors de la petite table')
  }
}
check('modèle 3D : pièces à leur place, fiches, pieds au sol', wrong)

// ---- rail : la coupe dessinée pèse ce que dit le vendeur, et rien ne touche le fond de ses fentes ----
{
  const wrong = []
  const weight = (AREA * 2.7) / 1000
  if (Math.abs(weight / PROFILE.weight - 1) > 0.08) wrong.push(`${weight.toFixed(3)} kg/m au lieu de ${PROFILE.weight.toFixed(3)}`)
  for (const [k, size] of [20, 40].entries()) if (!near(Math.max(...SECTION.map((p) => p[k])) - Math.min(...SECTION.map((p) => p[k])), size)) wrong.push('encombrement')
  const parts = fenceParts(l)
  for (const p of parts.filter((q) => q.label === RAIL_SCREW)) {
    const rail = parts.find((q) => q.look === 'rail' && q.on === p.on)
    const into = p.on === 'devant' ? p.to[2] - rail.from[2] : rail.to[2] - p.from[2]
    if (into > PROFILE.deep) wrong.push(`vis au fond de la fente : ${into.toFixed(2)} mm`)
  }
  const keys = parts.filter((p) => p.label === KEY)
  const width = Math.max(...keys.map((p) => p.to[2])) - Math.min(...keys.map((p) => p.from[2]))
  if (width > PROFILE.slot || PROFILE.slot - width > 0.5) wrong.push(`languette de ${width} mm dans une fente de ${PROFILE.slot}`)
  check(`rail : vraie coupe, ${weight.toFixed(2)} kg/m, vis et languette à leur place`, wrong)
}
// ---- petites planches : rangées sans se toucher, dans la zone du laser ----
{
  const wrong = []
  const plans = [...cuts(), ...sledCuts()]
  for (const c of plans) {
    const boxes = c.items.map((i) => [0, 1].map((k) => [Math.min(...i.outline.map((p) => p[k])) + i.at[k], Math.max(...i.outline.map((p) => p[k])) + i.at[k]]))
    boxes.forEach((a, i) => {
      if (a[0][0] < 4.9 || a[1][0] < 4.9 || a[0][1] > 395.1 || a[1][1] > 315.1) wrong.push(`${c.title} : hors de la planche`)
      for (const b of boxes.slice(i + 1)) if ([0, 1].every((k) => a[k][0] < b[k][1] + 3 && b[k][0] < a[k][1] + 3)) wrong.push(`${c.title} : pièces trop proches`)
      const it = c.items[i]
      for (const h of it.holes) for (const [x, y] of h) if (x < 1 || y < 1 || x > a[0][1] - a[0][0] - 1 || y > a[1][1] - a[1][0] - 1) wrong.push(`${c.title} : trou au bord, ${it.label}`)
    })
    if (!cutSvg(c).includes('width="400mm"')) wrong.push('échelle')
  }
  const count = plans.reduce((s, c) => s + c.items.length, 0)
  if (count !== fenceParts(l).filter((p) => p.plate).length + sledParts(l).filter((p) => p.plate && !SAWN.includes(p.key)).length) wrong.push('planches oubliées')
  check(`guide et traîneau : ${count} petites planches sur ${plans.length} plans`, wrong)
}
// ---- simulation : chaque réglage déplace ce qu'il porte, et rien d'autre ----
{
  const wrong = []
  const low = (id, unit) => {
    m.group.updateMatrixWorld(true)
    const b = new THREE.Box3()
    for (const o of m.meshesOf(id)) if (!unit || o.userData.unit.key === unit) b.union(new THREE.Box3().setFromObject(o))
    return b.min.y
  }
  const watch = { scie: ['scie', 'scie'], droite: ['panneau-droite'], sortie: ['panneau-sortie'], devant: ['rails-guide', 'rail-devant'], derrière: ['rails-guide', 'rail-derrière'], poteaux: ['poteaux'], pieds: ['pieds'] }
  const moved = { pieds: ['scie', 'droite', 'sortie', 'devant', 'derrière', 'poteaux'], scie: ['scie'], droite: ['droite', 'devant'], sortie: ['sortie', 'derrière'] }
  const read = () => Object.fromEntries(Object.entries(watch).map(([k, a]) => [k, low(...a)]))
  m.level(LEVEL)
  const rest = read()
  for (const k of Object.keys(RANGE)) {
    if (!(RANGE[k][0] < 0 && RANGE[k][1] > 0)) wrong.push(`${k} ne bouge pas`)
    m.level({ ...LEVEL, [k]: 3 })
    const now = read()
    for (const w of Object.keys(watch)) if (!near(now[w] - rest[w], moved[k].includes(w) ? 3 : 0, 1e-3)) wrong.push(`${k} déplace ${w} de ${(now[w] - rest[w]).toFixed(2)}`)
  }
  m.level(LEVEL)
  if (!verdicts(l, LEVEL).every((v) => v.ok) || !near(guideGap(l, LEVEL), 1)) wrong.push('au repos, tout doit être bon')
  if (!verdicts(l, { ...LEVEL, sortie: 1 })[0].text.includes('Dangereux') || verdicts(l, { ...LEVEL, scie: 2 }).every((v) => !v.text.includes('frotte'))) wrong.push('avertissements')
  check('simulation : chaque réglage déplace ce qu’il porte', wrong)
}

// ---- coupes de la simulation : le bois suit la lame et le guide, rien ne se perd ----
{
  const wrong = []
  const half = SAW.blade.kerf / 2
  for (const j of JOBS) {
    const say = (t) => wrong.push(`${j.id} : ${t}`)
    if (bladeUp(j) > MOST) say(`lame à ${bladeUp(j)} mm`)
    if (j.cut > mostCut(j) || j.cut < cutRange(l).min) say('largeur de départ')
    const area = (p) => (p.to[0] - p.from[0]) * (p.to[2] - p.from[2])
    const phases = []
    for (let i = 0; i <= 40; i++) {
      const pose = poseAt(j, j.cut, (duration(j) * i) / 40)
      phases.push(pose.phase)
      const lost = j.long * j.wide - pose.pieces.reduce((s, p) => s + area(p), 0)
      if (lost < -1e-6 || lost > j.long * SAW.blade.kerf + 1e-6) say('bois perdu')
      if (!pose.pieces.every((p) => p.from[1] === bottomOf(j) && p.to[0] <= half + j.cut + 1e-9)) say('bois hors du guide')
    }
    if (phases[0] !== (j.kind === 'guide' ? 'avant' : 'serrage') || !phases.includes('avant') || !phases.includes('coupe') || phases.at(-1) !== 'fini') say(`étapes ${[...new Set(phases)]}`)
    for (const cas of cases) if (!advice(layout(cas), j, j.cut, true).length || (j.kind === 'guide' && advice(layout(cas), j, j.cut, false).every((v) => v.ok))) say('conseils')
  }
  // en fin de course, la lame au plus haut reste dans la boîte, à 15 mm de son fond
  const reach = Math.sqrt(SAW.blade.radius ** 2 - (SAW.blade.radius - MOST) ** 2)
  const inside = SLED.near - SLED.base - reach
  if (inside < 15) wrong.push(`lame à ${inside.toFixed(0)} mm du fond de la boîte`)
  // fendues par le couteau diviseur, la butée et la planche du bout gardent de quoi relier les deux moitiés ; il passe sous la boîte
  if (SLED.base + SLED.tall + SLED.more - (MOST + 18) < 40) wrong.push('butée fendue presque jusqu’en haut')
  if (SLED.base + SLED.tall - (MOST + 18) < 10) wrong.push('planche du bout coupée en deux')
  if (MOST > SLED.base + SLED.tall - 20) wrong.push('la lame est trop près du dessus de la boîte')
  for (const j of JOBS.filter((q) => q.kind === 'traineau')) if (j.long > -SLED.far - SLED.fence) wrong.push(`${j.id} : bois trop large pour le traîneau`)
  // cales de serrage : tout en haut, le bois le plus haut passe ; tout en bas, rien ne bute ; elles se posent sur le bois, loin de la lame
  const own = sledParts(l).filter((p) => p.moving)
  const [down, stay] = [own.filter((p) => p.on === 'presseur'), own.filter((p) => p.on !== 'presseur')]
  if (PRESS.rest < boltOn(MOST)) wrong.push('cales de serrage trop basses')
  for (const [bolt, flipped] of [[boltOn(0), false], [boltOn(PRESS.flip), false], [PRESS.rest, false], [boltOn(PRESS.flip, true), true], [boltOn(58), true], [boltOn(MOST), true]])
    for (const p of down) {
      if (bolt < PRESS.low + 4 || bolt > PRESS.rest) wrong.push(`boulon hors de la fente, à ${bolt}`)
      const y = flipped ? [2 * PRESS.rest - p.to[1], 2 * PRESS.rest - p.from[1]] : [p.from[1], p.to[1]]
      const go = { ...p, from: [p.from[0], y[0] + bolt - PRESS.rest, p.from[2]], to: [p.to[0], y[1] + bolt - PRESS.rest, p.to[2]] }
      // le boulon coulisse dans la fente de la butée : voulu
      for (const q of stay) if (overlap(go, q) && !(near(p.to[0] - p.from[0], 8) && q.key === 'butee')) wrong.push(`${p.label}, boulon à ${bolt}, dans ${q.label || q.key}`)
    }
  // la fente laisse passer le boulon, du fond nu jusqu'en haut, et reste ouverte
  for (const w of stay.filter((q) => q.key === 'butee')) for (const s of [-1, 1]) {
    const slot = w.plate.outline.filter(([x]) => near(Math.abs(x - s * PRESS.x), PRESS.slot / 2, 0.01)).map((p) => p[1])
    if (slot.length !== 4 || Math.min(...slot) !== PRESS.low || Math.max(...slot) !== SLED.base + SLED.tall) wrong.push('fente de la butée')
  }
  const pads = down.filter((p) => p.plate)
  if (pads.length !== 2 * PRESS.layers || pads.some((p) => Math.min(Math.abs(p.from[0]), Math.abs(p.to[0])) < 150)) wrong.push('cales de serrage trop près de la lame')
  for (const j of JOBS.filter((q) => q.kind === 'traineau')) {
    const pose = poseAt(j, j.cut, 0)
    if (!near(pressAt(j, duration(j)).bolt, boltOn(j.thick)) || !near(pressAt(j, 0).bolt, PRESS.rest)) wrong.push(`${j.id} : cale à côté du bois`)
    const face = pose.lead + j.long - SLED.rest
    for (const p of pads) if (!pose.pieces.some((w) => w.from[0] <= p.from[0] && w.to[0] >= p.to[0] && w.from[2] <= p.from[2] + face && w.to[2] >= p.to[2] + face)) wrong.push(`${j.id} : une cale dans le vide`)
  }
  // au départ, il ne bascule pas devant la scie
  if (Math.max(...JOBS.filter((j) => j.kind === 'traineau').map(sledStart)) + (SLED.far + SLED.near) / 2 > SAW.depth / 2) wrong.push('le traîneau bascule au départ')
  check(`coupes : ${JOBS.length} bois passent dans la lame, boîte et bascule vérifiées`, wrong)
}

// ---- textes ----
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const docs = Object.fromEntries(readdirSync(new URL('../docs/', import.meta.url)).map((f) => [f, read(`../docs/${f}`)]))
const text = []
for (const [f, t] of Object.entries(docs)) for (const [, name] of t.matchAll(/<!-- ([\w-]+) -->/g)) if (!read('../src/main.ts').match(new RegExp(`\\b${name}'?: (\\(\\) =>|slotPicker)`))) text.push(`${f} : tableau ${name} inconnu`)
const must = [
  ['a-faire.md', '**Scie débranchée, lame descendue.**'],
  ['a-faire.md', `| ${SAW.height} mm |`],
  ['a-faire.md', `| ${SAW.width} mm |`],
  ['a-faire.md', `| ${SAW.depth} mm |`],
  ['a-faire.md', `| ${2 * SAW.feet.x} × ${2 * SAW.feet.z} mm |`],
  ['montage.md', '**Débranche la scie**'],
  ['montage.md', 'couteau diviseur et le protecteur sont en place'],
  ['montage.md', '**Jamais refermé**'],
  ['niveau.md', '**Scie débranchée, lame descendue'],
  ['achats.md', 'N\'achète rien'],
  ['decoupe.md', `${SAW.width} × ${SAW.depth} mm`],
  ['decoupe.md', `${SAW.height} mm`],
  ['montage.md', '**Les panneaux sont vissés.**'],
  ['montage.md', `${PANEL_SCREW.size} × ${PANEL_SCREW.length}`],
  ['decoupe.md', `**${2 * PANEL_SCREW.well} mm**, profond de **${TALL - PANEL_SCREW.grip} mm**`],
  ['gabarits.md', 'perce avant le montage'],
  ['achats.md', `${THIN} × ${TALL} mm`],
  ['niveau.md', '**par-dessous**'],
  ['gabarits.md', 'qui regarde **vers l\'avant**'],
  ['gabarits.md', '**Haut d\'un poteau :** le dos est à droite'],
  ['gabarits.md', 'la face qui regarde **vers la droite**'],
  ['niveau.md', 'Quatre réglages, une scie droite'],
  ['guide.md', 'Ne bouge le guide que lame arrêtée'],
  ['guide.md', 'La carte ne commande jamais la scie'],
  ['guide.md', '**Jamais refermé**'],
  ['niveau.md', '**Jamais plus haute que la scie**'],
  ['traineau.md', 'Le protecteur de lame ne passe pas'],
  ['traineau.md', 'L\'arrêt doit rester accessible'],
  ['traineau.md', '**butée de fin de course**'],
  ['traineau.md', 'jamais à la clé'],
]
for (const [f, t] of must) if (!docs[f].includes(t)) text.push(`${f} : « ${t} » absent`)
for (const c of cables(l)) if (!docs['guide.md'].split('\n').some((t) => t.startsWith(`| ${c.from} `) && t.includes(c.socket))) text.push(`guide.md : ${c.from} → ${c.socket} absent`)
for (const id of KIT) if (!PARTS.some((p) => p.id === id && p.group.startsWith('Kit'))) text.push(`${id} hors du kit`)
check('textes : tableaux, cotes et avertissements', text)
const yaml = read('../firmware/config.yaml')
const value = (k) => Number(yaml.match(new RegExp(`${k}: ([-\\d.]+)`))?.[1])
const pins = [...yaml.matchAll(/(?:gpio|I2SO)\.\d+/g)].map((q) => q[0])
const setup = []
if (value('steps_per_mm') !== STEPS_PER_MM || value('max_rate_mm_per_min') !== SPEED || value('mpos_mm') !== HOME || !near(value('max_travel_mm'), HOME - cutRange(layout(START)).min) || value('pulloff_mm') !== PULLOFF) setup.push('le fichier ne suit pas les cotes')
if (new Set(pins).size !== pins.length) setup.push('broche en double')
if (/spindle|relay/i.test(yaml)) setup.push('ne doit rien commander de la scie')
check('FluidNC : pas, course et broches', setup)
const h = hardware(l)
check(`quincaillerie : ${l.bolts.length} boulons comptés`, boltCounts(l).reduce((s, r) => s + r.count, 0) === l.bolts.length && h.feet === 9 && l.pieces.every((p) => lengthOf(p) > 0) ? [] : ['compte faux'])
// fiche d'une pièce : ses liens tombent sur un vrai chapitre
{
  const { buyTitles, buyTrouble } = await import('#lib/ui')
  const { RULES } = await import('../src/calc/buys.ts')
  const titles = ['achats', 'guide', 'traineau'].flatMap((page) => buyTitles(readFileSync(new URL(`../docs/${page}.md`, import.meta.url), 'utf8')).map((t) => `${page}/${t}`))
  check('achats : chaque pièce mène à son chapitre', buyTrouble(RULES, titles, m.meshes.map((o) => ({ part: o.userData.part.id, label: o.userData.unit.label }))))
}
let calls = 0
m.group.traverse((o) => {
  if (o.isMesh || o.isLineSegments) calls++
})
check(`3D légère pour un téléphone : ${calls} objets`, calls < 1000 ? [] : ['trop'])
if (bad) {
  console.error(`${bad} contrôle(s) en échec`)
  process.exit(1)
}
