// Contrôle la table de la scie : bois, boulons, scie, niveau, coupes et textes, pour toutes les tailles permises.
import { readdirSync, readFileSync } from 'node:fs'
import * as THREE from 'three'

const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
globalThis.self ??= globalThis
const { BITE, DROP, GAP, layout, LIMITS, LOCKNUT, NUT, PANEL, SAW, SAW_BOXES, SAW_ROD, START, TALL, THIN, WASHER } = await import('../src/calc/layout.ts')
const { BAR, bars, bending, boltCounts, cutList, hardware, lengthOf, panels, sawTravel, travel } = await import('../src/calc/summary.ts')
const { cutRange, fenceParts, HOME, PULLOFF, SPEED, START_CUT, STEPS_PER_MM } = await import('../src/calc/fence.ts')
const { EASE, JIGS, lettersOf, marks, partsOf, PLY, SHEET, sheets, TAIL, templateSvg, TEXT, textOf, traits } = await import('../src/calc/templates.ts')
const { createMachine, PARTS } = await import('../src/machine.ts')

let bad = 0
const check = (name, problems) => {
  if (problems.length) bad++
  console[problems.length ? 'error' : 'log'](`${problems.length ? 'ECHEC' : 'ok   '} ${name}${problems.length ? ` : ${[...new Set(problems)].slice(0, 6).join(' ; ')}` : ''}`)
}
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
  if (b.head === 'écrou') return [...out, { what: 'écrou', ...slab(r * 2.1, -one, 0) }, { what: 'écrou', ...slab(r * 2.1, b.grip, b.grip + one) }]
  const wood = b.use === 'Niveau' ? TALL : THIN
  out.push({ what: 'tête', ...slab(r * 2.1, -one - NUT.M8, 0) }, { what: 'écrou frein', ...slab(r * 2.1, wood, wood + WASHER + LOCKNUT) })
  out.push(b.use === 'Niveau' ? { what: 'contre-écrou', ...slab(r * 2.1, b.grip - one, b.grip) } : { what: 'manchon', ...slab(7.5, b.grip, b.grip + SAW_ROD.sleeve) })
  return out
}

const bag = {}
const say = (kind, text) => (bag[kind] ??= []).push(text)
const range = ([a, b], n) => Array.from({ length: n }, (_, i) => Math.round((a + ((b - a) * i) / (n - 1)) / 10) * 10)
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
        if (!(p.what === 'tige' && b.through.includes(w))) say('boulons', `${b.use}, ${p.what} dans ${w.name} (${at})`)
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
    if (b.head === 'réglage') {
      if (past < BITE) say('longueurs', `${b.use} : ${past} mm de prise`)
    } else if (past < WASHER + NUT[b.size] + 1) say('longueurs', `${b.use} trop court de ${WASHER + NUT[b.size] + 1 - past} mm (${at})`)
  })
  for (const t of l.pieces.filter((p) => p.part === 'traverses')) if (l.bolts.filter((b) => b.use === 'Niveau' && b.through[0] === t).length !== 2) say('niveau', `${t.name} sans ses deux points (${at})`)
  // aucune traverse derrière une rainure de la scie : la place d'une glissière, plus tard
  for (const t of l.pieces.filter((p) => p.name === 'Traverse de sortie')) for (const x of SAW.grooves.at) if (t.to[0] > x - 32 && t.from[0] < x + 32) say('glissières', `traverse derrière une rainure (${at})`)
  // tasseaux : deux par panneau, contre une traverse et sous le panneau
  const strips = l.pieces.filter((p) => p.stock === 'tasseau')
  if (strips.length !== 4) say('tasseaux', `${strips.length} tasseaux (${at})`)
  for (const b of strips) {
    const long = lengthOf(b) === b.to[0] - b.from[0] ? 0 : 2
    const k = 2 - long
    if (!l.pieces.some((t) => t.part === 'traverses' && near(t.to[1], b.to[1]) && (near(t.to[k], b.from[k]) || near(t.from[k], b.to[k])))) say('tasseaux', `ne suit pas une traverse (${at})`)
    if (!l.pieces.some((p) => p.stock === 'panneau' && near(p.from[1], b.to[1]) && [0, 2].every((i) => p.from[i] <= b.from[i] && p.to[i] >= b.to[i]))) say('tasseaux', `pas sous un panneau (${at})`)
  }
  // guide, de la plus petite coupe à la plus grande : il ne touche que ses rails
  const { min, max } = cutRange(l)
  if (max - min < 200) say('guide', `course de ${max - min} mm (${at})`)
  const gear = fenceParts(l)
  const beam = l.pieces.find((p) => p.part === 'guide')
  const still = [...l.pieces.filter((p) => p !== beam).map((p) => ({ ...p, label: p.name })), ...Object.entries(SAW_BOXES).map(([label, [from, to]]) => ({ label, from, to })), { label: 'interrupteur', from: [-215, -190, 265], to: [-145, -60, 420] }, { label: 'protecteur', from: [-14, 0, -160], to: [14, 91, 127] }, ...parts.flatMap((q, i) => q.map((o) => ({ ...o, label: `${l.bolts[i].use}, ${o.what}` })))]
  const fixed = gear.filter((p) => !p.moving)
  for (const p of fixed) for (const q of still) if (overlap(p, q)) say('guide', `${p.label} dans ${q.label} (${at})`)
  for (const cut of [min, START_CUT, (min + max) / 2, max, HOME - START_CUT > 0 && s === START ? HOME : max]) {
    const go = (p) => ({ ...p, from: [p.from[0] + cut - START_CUT, p.from[1], p.from[2]], to: [p.to[0] + cut - START_CUT, p.to[1], p.to[2]] })
    for (const p of [...gear.filter((g) => g.moving), { ...beam, label: 'guide' }].map(go)) {
      for (const q of still) if (overlap(p, q)) say('guide', `${p.label} dans ${q.label}, coupe de ${cut} (${at})`)
      // la tige de la molette va dans la fente du rail : voulu
      for (const q of fixed) if (overlap(p, q) && !(p.part === 'molettes' && q.part === 'rails-guide')) say('guide', `${p.label} dans ${q.label}, coupe de ${cut} (${at})`)
    }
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
  if (!near(side.to[1], 0) || !near(out.to[1], -DROP)) say('niveau', `hauteur des panneaux (${at})`)
  if (!near(side.from[0] - SAW.width / 2, GAP.right) || !near(-SAW.depth / 2 - out.to[2], GAP.back)) say('niveau', `vide autour de la scie (${at})`)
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
check('boulons : assez longs', bag.longueurs ?? [])
check('table de sortie : aucune traverse derrière les rainures de la scie', bag.glissières ?? [])
check('tasseaux : sous les panneaux, contre les traverses', bag.tasseaux ?? [])
check('guide : ne touche que ses rails, sur toute sa course ; interrupteur libre', bag.guide ?? [])
check('repères : un par chevron', bag.repères ?? [])
check('réglages : la visseuse passe tout droit par-dessous', bag.visseuse ?? [])
check('niveau : deux points par traverse, panneaux à leur hauteur', bag.niveau ?? [])
check('châssis : les poutres se portent, en bas et en haut', bag.appuis ?? [])
check('coupes : chevrons de 3 m et une seule plaque', bag.coupes ?? [])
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
    if (all.length !== pairs.length || all.length !== 2 * l.crossings.length) wrong.push(`${all.length} poses pour ${pairs.length} tiges`)
    l.crossings.forEach(({ beam, post }, i) => {
      const own = pairs.filter((b) => b.through[0] === beam && b.through[1] === post)
      for (const { jig, piece, where, edge } of [all[2 * i], all[2 * i + 1]]) {
        const beamy = jig.on === 'poutre'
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
        const corner = beamy ? [last ? size : where === 'slide' ? edge : 0, last ? 0 : wide] : [last ? 0 : wide, last ? 0 : where === 'slide' ? edge + jig.length : size]
        for (const [along, across] of jig.holes) {
          const [u, y] = [0, 1].map((k) => corner[k] + s[k] * along + c[k] * across)
          if (!own.some((b) => near(jig.model === 1 ? b.at[0] : -b.at[2], seen + u) && near(b.at[1], piece.from[1] + y))) wrong.push(`gabarit ${jig.name}, ${piece.name}, ${where}`)
        }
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
const m = createMachine(l)
m.group.updateMatrixWorld(true)
const wrong = []
for (const p of PARTS) if (!m.meshesOf(p.id).length) wrong.push(`${p.id} absent`)
for (const o of m.meshes) if (!o.userData.part) wrong.push(`${o.userData.unit.label} sans fiche`)
const woods = m.meshes.filter((o) => o.userData.unit.key.startsWith('bois-') && o.geometry.type === 'ExtrudeGeometry')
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
  const small = createMachine(layout(cas))
  small.group.updateMatrixWorld(true)
  for (const o of small.meshesOf('gabarits')) {
    const b = new THREE.Box3().setFromObject(o, true)
    if (b.min.x < table.from[0] || b.max.x > table.to[0] || b.min.z < table.from[2] || b.max.z > table.to[2]) wrong.push('gabarit hors de la petite table')
  }
}
check('modèle 3D : pièces à leur place, fiches, pieds au sol', wrong)

// ---- textes ----
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const docs = Object.fromEntries(readdirSync(new URL('../docs/', import.meta.url)).map((f) => [f, read(`../docs/${f}`)]))
const text = []
for (const [f, t] of Object.entries(docs)) for (const [, name] of t.matchAll(/<!-- ([\w-]+) -->/g)) if (!read('../src/main.ts').match(new RegExp(`\\b${name}'?: (\\(\\) =>|slotPicker)`))) text.push(`${f} : tableau ${name} inconnu`)
const must = [
  ['montage.md', '**Débranche la scie**'],
  ['montage.md', 'couteau diviseur et le protecteur sont en place'],
  ['montage.md', '**Jamais refermé**'],
  ['niveau.md', '**Scie débranchée, lame descendue'],
  ['achats.md', 'N\'achète rien'],
  ['decoupe.md', `${SAW.width} × ${SAW.depth} mm`],
  ['decoupe.md', `${SAW.height} mm`],
  ['decoupe.md', `il en fait ${PANEL}`],
  ['montage.md', '**Les panneaux sont verrouillés.**'],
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
  ['niveau.md', '**0,5 mm plus bas**'],
]
for (const [f, t] of must) if (!docs[f].includes(t)) text.push(`${f} : « ${t} » absent`)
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
let calls = 0
m.group.traverse((o) => {
  if (o.isMesh || o.isLineSegments) calls++
})
check(`3D légère pour un téléphone : ${calls} objets`, calls < 1000 ? [] : ['trop'])
if (bad) {
  console.error(`${bad} contrôle(s) en échec`)
  process.exit(1)
}
