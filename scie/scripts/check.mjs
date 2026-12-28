// Contrôle la table de la scie : bois, boulons, scie, niveau, coupes et textes, pour toutes les tailles permises.
import { readdirSync, readFileSync } from 'node:fs'
import * as THREE from 'three'

const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
globalThis.self ??= globalThis
const { BITE, DROP, GAP, layout, LIMITS, LOCKNUT, LOOSE, NUT, PANEL, SAW, SAW_BOXES, SAW_ROD, SLIDE, START, TALL, THIN, WASHER } = await import('../src/calc/layout.ts')
const { BAR, bars, bending, boltCounts, cutList, hardware, lengthOf, panels, sawTravel, travel } = await import('../src/calc/summary.ts')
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
  const r = b.size === 'M8' ? 4 : 3
  const out = [{ what: 'tige', ...slab(r, -b.over, b.length - b.over) }]
  if (b.head === 'hexagonale') return [...out, { what: 'tête', ...slab(15, -4, WASHER) }]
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
        // la rondelle d'une vis de panneau s'appuie sous la traverse
        if (!(p.what === 'tige' && b.through.includes(w)) && !(p.what === 'tête' && b.use === 'Panneaux' && w === b.through[0])) say('boulons', `${b.use}, ${p.what} dans ${w.name} (${at})`)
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
    if (b.use === 'Panneaux') {
      if (past < 7 || past > 13) say('longueurs', `vis de panneau : ${past} mm dans le panneau`)
    } else if (b.head === 'réglage') {
      if (past < BITE) say('longueurs', `${b.use} : ${past} mm de prise`)
    } else if (past < WASHER + NUT[b.size] + 1) say('longueurs', `${b.use} trop court de ${WASHER + NUT[b.size] + 1 - past} mm (${at})`)
  })
  for (const t of l.pieces.filter((p) => p.part === 'traverses')) if (l.bolts.filter((b) => b.use === 'Niveau' && b.through[0] === t).length !== 2) say('niveau', `${t.name} sans ses deux points (${at})`)
  // en bas, chaque poutre en largeur repose sur les trois en profondeur
  const low = (n) => l.pieces.filter((p) => p.name === `Poutre basse, en ${n}`)
  for (const a of low('largeur')) for (const b of low('profondeur')) if (!near(a.from[1], b.to[1]) || b.from[2] > a.from[2] || b.to[2] < a.to[2] || !l.bolts.some((v) => v.through[0] === a && v.through[1] === b)) say('appuis', `croisement non porté (${at})`)
  const [side, out] = ['panneau-droite', 'panneau-sortie'].map((id) => l.pieces.find((p) => p.part === id))
  if (!near(side.to[1], 0) || !near(out.to[1], -DROP)) say('niveau', `hauteur des panneaux (${at})`)
  if (!near(side.from[0] - SAW.width / 2, GAP.right) || !near(-SAW.depth / 2 - out.to[2], GAP.back)) say('niveau', `vide autour de la scie (${at})`)
  // le panneau glisse de SLIDE sans toucher le rail du guide, et la rondelle de 30 mm couvre toujours le trou
  if (GAP.back - SLIDE < SAW.rail || SLIDE < GAP.right || LOOSE / 2 + SLIDE > 15) say('niveau', 'coulissement')
  if (!panels(l).fits) say('coupes', `les panneaux ne tiennent pas dans une plaque (${at})`)
  for (const cuts of bars(l)) if (cuts.reduce((a, c) => a + c + BAR.extra, 0) > BAR.length) say('coupes', `barre trop pleine (${at})`)
  if (cutList(l).reduce((n, r) => n + r.count, 0) !== l.pieces.length - 2) say('coupes', `pièces oubliées (${at})`)
  const b = bending(l)
  if (b.panel > 1 || b.stiffener > 0.5) say('raideur', `panneau ${b.panel.toFixed(2)}, traverse ${b.stiffener.toFixed(2)} mm (${at})`)
}
const n = `${cases.length} tailles`
check(`bois : rien ne se traverse, ${n}`, bag.bois ?? [])
check('bois : rien dans la scie, ses rails, sa manivelle ni sa sortie de sciure', bag.scie ?? [])
check('boulons : chacun traverse ses pièces, et rien d’autre', bag.boulons ?? [])
check('boulons : aucun n’en touche un autre, écrous compris', bag.croisés ?? [])
check('boulons : jamais au bord du bois', bag.bords ?? [])
check('boulons : assez longs, et aucun ne ressort du panneau', bag.longueurs ?? [])
check('réglages et vis des panneaux : la visseuse passe tout droit par-dessous', bag.visseuse ?? [])
check('niveau : deux points par traverse, panneaux à leur hauteur', bag.niveau ?? [])
check('châssis : les poutres basses se portent et sont serrées aux six croisements', bag.appuis ?? [])
check('coupes : chevrons de 3 m et une seule plaque', bag.coupes ?? [])
check('raideur : panneau sous 1 mm, traverse sous 0,5 mm, pour 20 kg', bag.raideur ?? [])
check('réglages : au moins 5 mm de course dans chaque sens', [travel, sawTravel].filter((t) => t.up < 5 || t.down < 5).map((t) => JSON.stringify(t)))

// ---- modèle 3D ----
const l = layout(START)
const m = createMachine(l)
m.group.updateMatrixWorld(true)
const wrong = []
for (const p of PARTS) if (!m.meshesOf(p.id).length) wrong.push(`${p.id} absent`)
for (const o of m.meshes) if (!o.userData.part) wrong.push(`${o.userData.unit.label} sans fiche`)
const woods = m.meshes.filter((o) => o.userData.unit.key.startsWith('bois-'))
woods.forEach((o, i) => {
  o.geometry.computeBoundingBox()
  const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
  const p = l.pieces[i]
  if (!['x', 'y', 'z'].every((k, a) => near(b.min[k], p.from[a], 0.01) && near(b.max[k], p.to[a], 0.01))) wrong.push(`${p.name} mal placé`)
})
const all = new THREE.Box3()
for (const o of m.meshes) all.union(new THREE.Box3().setFromObject(o))
if (!near(all.min.y, l.floor, 0.01)) wrong.push(`pose à ${all.min.y}, sol à ${l.floor}`)
check('modèle 3D : pièces à leur place, fiches, pieds au sol', wrong)

// ---- textes ----
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const docs = Object.fromEntries(readdirSync(new URL('../docs/', import.meta.url)).map((f) => [f, read(`../docs/${f}`)]))
const text = []
for (const [f, t] of Object.entries(docs)) for (const [, name] of t.matchAll(/<!-- (\w+) -->/g)) if (!read('../src/main.ts').includes(`${name}: () =>`)) text.push(`${f} : tableau ${name} inconnu`)
const must = [
  ['montage.md', '**Débranche la scie**'],
  ['montage.md', 'couteau diviseur et le protecteur sont en place'],
  ['montage.md', '**Jamais refermé**'],
  ['niveau.md', '**Scie débranchée, lame descendue'],
  ['achats.md', 'N\'achète rien'],
  ['decoupe.md', `${SAW.width} × ${SAW.depth} mm`],
  ['decoupe.md', `${SAW.height} mm`],
  ['decoupe.md', `en fait ${PANEL}`],
  ['achats.md', `${THIN} × ${TALL} mm`],
  ['niveau.md', '**par-dessous**'],
  ['niveau.md', '**collée à la scie**'],
  ['niveau.md', 'Quatre réglages, une scie droite'],
  ['decoupe.md', `**${LOOSE} mm**`],
  ['calculs.md', `${SAW.capacity} mm de la lame`],
  ['niveau.md', '**0,5 mm plus bas**'],
]
for (const [f, t] of must) if (!docs[f].includes(t)) text.push(`${f} : « ${t} » absent`)
check('textes : tableaux, cotes et avertissements', text)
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
