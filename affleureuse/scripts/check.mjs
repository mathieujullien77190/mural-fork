// Contrôle la table d'affleureuse : planches, vis, collisions dans toute la course, réglages, fichier FluidNC et textes.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'

const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
globalThis.self ??= globalThis
// épaisseur mesurée, en option : node affleureuse/scripts/check.mjs 9.7
if (process.argv[2]) globalThis.plywood = Number(process.argv[2])
const { readModules, takeFrom } = await import('#lib/cad/read')
const { lengthOf, rounded } = await import('#lib/hardware')
const { extension, EXTENSION } = await import('../src/calc/mains.ts')
const { CABLES, centreOf, phoneCord, phoneFeed, routerCord } = await import('../src/calc/cables.ts')
const { dimensionsOf } = await import('../src/dimensions.ts')
const { JOIN, MAINS, STOP, TURN } = await import('../src/calc/mains.ts')
const { createMachine } = await import('../src/machine.ts')
const { DOWEL, DOWELS, GUARD_LOW, CLIPS, PLATES, spike, solidAt, toPlate, area } = await import('../src/calc/plates.ts')
const { BOLTS, boltCounts, smallParts } = await import('../src/calc/bolts.ts')
const { BENCH, BLOCK, BOARD_AT, CASE, COLLAR_HOLE, GAUGE, INSERT, STICKS, FEET, NICHE, PLY, FENCE, LIFT, RAIL, ROUTER, STICK, TABLE } = await import('../src/calc/layout.ts')
const { BLOCKS, CHANGE, GUARD: RULE, clampPose, refusal, REST, route, step } = await import('../src/calc/moves.ts')
const { CUTTERS, RACK } = await import('../src/calc/rack.ts')
const { command, solve } = await import('../src/calc/setup.ts')
const { BOARD, boardSvg, layOut, PIECES, SHEET } = await import('../src/calc/sheets.ts')
const { cncPanels, nameOf, RING_EXTRA } = await import('../src/calc/cut.ts')
const { forces, SPEED, STEPS_PER_MM } = await import('../src/calc/forces.ts')

let bad = 0
const check = (name, ok, detail = '') => {
  if (!ok) bad++
  console[ok ? 'log' : 'error'](`${ok ? 'ok   ' : 'ECHEC'} ${name}${ok || !detail ? '' : ` : ${detail}`}`)
}
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const near = (a, b, d = 1e-6) => Math.abs(a - b) < d

// ---- planches entre elles : du bois au même endroit, dans toute la course ----
const POSES = [LIFT.home, 0, 25, LIFT.work, LIFT.ring, LIFT.max].flatMap((h) => (h > LIFT.work ? [FENCE.clear, FENCE.home] : h > RULE.low ? [RULE.fence, FENCE.home] : [FENCE.min, 40, FENCE.home]).map((d) => [h, d]))
const shift = (g, [h, d]) => (g === 'chariot' ? [0, h, 0] : g === 'butee' ? [0, 0, -d] : [0, 0, 0])
const boxOf = (p) => {
  const us = p.outline.map((q) => q[0])
  const vs = p.outline.map((q) => q[1])
  const [a, b] = [[Math.min(...us), Math.min(...vs), p.from], [Math.max(...us), Math.max(...vs), p.from + p.t]]
  const back = p.plane === 'xy' ? (q) => q : p.plane === 'zy' ? ([u, v, n]) => [n, v, u] : ([u, v, n]) => [u, n, v]
  return new THREE.Box3(new THREE.Vector3(...back(a)), new THREE.Vector3(...back(b)))
}
const inPlate = (p, x, y, z) => {
  const [u, v, n] = toPlate(p.plane, x, y, z)
  if (p.sunk && Math.hypot(u - p.sunk[0], v - p.sunk[1]) < p.sunk[2] && n > p.from + p.t - p.sunk[3]) return false
  return n > p.from + 0.02 && n < p.from + p.t - 0.02 && solidAt(p, u, v)
}
/** Points d'une boîte, tous les 1,5 mm environ, à l'écart de ses faces. */
const samples = function* (b) {
  const n = [0, 1, 2].map((k) => Math.min(60, Math.max(2, Math.ceil((b.max.getComponent(k) - b.min.getComponent(k)) / 1.5))))
  const at = (k, i) => b.min.getComponent(k) + ((i + 0.5) / n[k]) * (b.max.getComponent(k) - b.min.getComponent(k))
  for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) yield [at(0, i), at(1, j), at(2, k)]
}
const boxes = new Map(PLATES.map((p) => [p, boxOf(p)]))
const clash = new Set()
for (const pose of POSES)
  PLATES.forEach((a, i) => {
    for (const b of PLATES.slice(i + 1)) {
      if (a.group === b.group && pose !== POSES[0]) continue
      const [sa, sb] = [shift(a.group, pose), shift(b.group, pose)]
      const c = boxes.get(a).clone().translate(new THREE.Vector3(...sa)).intersect(boxes.get(b).clone().translate(new THREE.Vector3(...sb)))
      if (c.isEmpty() || Math.min(...c.getSize(new THREE.Vector3()).toArray()) < 0.05) continue
      for (const [x, y, z] of samples(c)) if (inPlate(a, x - sa[0], y - sa[1], z - sa[2]) && inPlate(b, x - sb[0], y - sb[1], z - sb[2])) return void clash.add(`${a.label} | ${b.label} en ${[x, y, z].map((v) => v.toFixed(0))}, hauteur ${pose[0]}, butée ${pose[1]}`)
    }
  })
check(`${PLATES.length} planches : aucune n’entre dans une autre`, !clash.size, [...clash].join('\n      '))

// chaque tenon touche du bois : une planche fixe ou mobile n'est jamais isolée
const touches = (a, b) => boxes.get(a).clone().expandByScalar(0.6).intersectsBox(boxes.get(b)) && [...samples(boxes.get(a).clone().expandByScalar(0.6).intersect(boxes.get(b)))].some(([x, y, z]) => inPlate(b, x, y, z))
const alone = PLATES.filter((a) => a.label !== 'Anneau' && !PLATES.some((b) => b !== a && b.group === a.group && (touches(a, b) || touches(b, a))))
{
  // le module tient par le haut, par l'arrière et par la niche, pas seulement par le plateau
  const held = (cheek, names) => names.filter((n) => !PLATES.some((p) => p.label.startsWith(n) && (touches(cheek, p) || touches(p, cheek))))
  const cheeks = PLATES.filter((p) => p.label.startsWith('Grande joue'))
  const free = cheeks.flatMap((c) => held(c, ['Plateau, dessous', 'Montant du rail', 'Dos du module', 'Dos, dedans', 'Niche, fond', 'Niche, dessus', 'Niche, dessous']).map((n) => `${c.label} | ${n}`))
  check('grandes joues : tenues par le plateau, les montants, le dos et la niche', cheeks.length === 2 && !free.length, free.join(', '))
}
check('chaque planche en touche une autre de son groupe', !alone.length, alone.map((p) => p.label).join(', '))

// ---- vraie machine : pièces du commerce contre le bois, et entre elles ----
const file = readFileSync(new URL('../../lib/cad/modules.glb', import.meta.url))
const machine = createMachine(takeFrom(await readModules(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))))
{
  // traits noirs : tous sur une arête, aucun au milieu d'une face
  const segment = (u, v, [a, b], [c, d]) => {
    const t = Math.max(0, Math.min(1, ((u - a) * (c - a) + (v - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)))
    return Math.hypot(u - a - t * (c - a), v - b - t * (d - b))
  }
  const stray = new Set()
  let count = 0
  machine.group.updateMatrixWorld(true)
  machine.group.traverse((o) => {
    const p = o.userData.plate
    if (!p) return
    const pos = o.children.find((c) => c.isLineSegments).geometry.attributes.position
    for (let i = 0; i < pos.count; i += 2) {
      count++
      const [a, b] = [0, 1].map((k) => toPlate(p.plane, pos.getX(i + k) + o.position.x, pos.getY(i + k) + o.position.y, pos.getZ(i + k) + o.position.z))
      const [u, v] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const edge = [p.outline, ...p.slots].some((l) => l.some((q, n) => segment(u, v, q, l[(n + 1) % l.length]) < 0.05)) || p.round.some(([x, y, r]) => Math.abs(Math.hypot(u - x, v - y) - r) < 0.05)
      const face = [a, b].every((q) => Math.min(Math.abs(q[2] - p.from), Math.abs(q[2] - p.from - p.t)) < 0.01)
      if (!edge || !face) stray.add(p.label)
    }
  })
  check('traits noirs : tous sur une arête de planche', count > 1000 && !stray.size, [...stray].join(', '))
}
const bolts = new Set()
const goods = []
machine.group.traverse((o) => {
  if (!o.isMesh || !o.userData.part || o.userData.plate || o.userData.print) return
  let q = o
  while (q && !q.userData.bolt && !q.userData.cable) q = q.parent
  if (q?.userData.bolt) bolts.add(q)
  else if (!q?.userData.cable) goods.push(o)
})
const owner = (o) => (o.parent === null ? 'fixe' : o.parent === machine.group ? (o === machine.group.children[0] ? 'chariot' : o === machine.group.children[1] ? 'butee' : 'fixe') : owner(o.parent))
/** Contacts voulus : pièce posée ou serrée dans son logement. */
const CONTACT = new Set(['affleureuse|collier'])
const hits = new Set()
const v = new THREE.Vector3()
for (const pose of POSES) {
  machine.move(...pose)
  machine.group.updateMatrixWorld(true)
  for (const o of goods) {
    if (owner(o) === 'fixe' && pose !== POSES[0] && !['rails-hauteur', 'rails-butee', 'vis-hauteur', 'vis-butee', 'moteur-hauteur', 'moteurs-butee', 'contacts'].includes(o.userData.part.id)) continue
    const id = o.userData.part.id
    const own = new THREE.Box3().setFromObject(o)
    const near = PLATES.filter((p) => {
      if (owner(o) === p.group && pose !== POSES[0]) return false
      return boxes.get(p).clone().translate(v.set(...shift(p.group, pose))).intersectsBox(own)
    })
    if (!near.length) continue
    // les sommets et le milieu des triangles, à 0,15 mm près
    const pos = o.geometry.attributes.position
    const ix = o.geometry.index
    const pts = []
    for (let i = 0; i < (ix ? ix.count : pos.count); i += 3) {
      const t = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld))
      pts.push(t[0], t[0].clone().add(t[1]).add(t[2]).divideScalar(3), t[0].clone().lerp(t[1], 0.5))
    }
    for (const p of near) {
      if (CONTACT.has([id, p.part].sort().join('|'))) continue
      if (p.part === 'anneau' && pose[0] > LIFT.ring) continue // retiré pour changer de fraise
      const s = shift(p.group, pose)
      const e = 0.15
      const hit = pts.find((q) => [[e, 0, 0], [-e, 0, 0], [0, e, 0], [0, -e, 0], [0, 0, e], [0, 0, -e]].every(([a, b, c]) => inPlate(p, q.x - s[0] + a, q.y - s[1] + b, q.z - s[2] + c)))
      if (hit) hits.add(`${o.userData.unit.label} dans ${p.label} en ${hit.toArray().map((n) => n.toFixed(1))}, hauteur ${pose[0]}, butée ${pose[1]}`)
    }
  }
}
check('pièces du commerce : aucune ne traverse le bois, dans toute la course', !hits.size, [...hits].slice(0, 14).join('\n      '))

// entre pièces du commerce : boîtes englobantes de chaque élément
const units = new Map()
machine.move(0, 40)
machine.group.updateMatrixWorld(true)
for (const o of goods) {
  const u = units.get(o.userData.unit.key) ?? { label: o.userData.unit.label, id: o.userData.part.id, group: owner(o), list: [] }
  u.list.push(new THREE.Box3().setFromObject(o).expandByScalar(-0.3))
  units.set(o.userData.unit.key, u)
}
/** Éléments faits pour se toucher : sur le même rail, la même vis, le même corps. */
const SAME = new Set(['zero|zero', 'cles|cles', 'telephone|telephone', 'moteur-hauteur|vis-hauteur', 'moteurs-butee|vis-butee', 'affleureuse|fraise', 'protecteur|protecteur', 'affleureuse|protecteur'])
const crossed = new Set()
for (const pose of POSES) {
  const list = [...units.values()].map((u) => {
    const s = new THREE.Vector3(...shift(u.group, pose)).sub(v.set(...shift(u.group, [0, 40])))
    return { ...u, list: u.list.map((b) => b.clone().translate(s)) }
  })
  list.forEach((a, i) => list.slice(i + 1).forEach((b) => {
    const key = [a.id, b.id].sort().join('|')
    if (a.id === b.id && !/Patin/.test(a.label + b.label)) return
    if (SAME.has(key) || (a.label.startsWith('Rail') !== b.label.startsWith('Rail') && a.id === b.id)) return
    if (a.list.some((p) => b.list.some((q) => p.intersectsBox(q)))) crossed.add(`${a.label} | ${b.label}, hauteur ${pose[0]}, butée ${pose[1]}`)
  }))
}
{
  // boîtes trop grosses ici : la pince est bien plus fine que le corps. Mesuré sur ses vrais sommets
  let gap = Infinity
  const plate = [...units.values()].find((u) => u.label.startsWith('Plaque de zéro')).list[0]
  for (const pose of POSES) {
    const [s, s0] = [shift('butee', pose), shift('butee', [0, 40])]
    const b = plate.clone().translate(new THREE.Vector3(...s).sub(v.set(...s0)))
    for (const o of goods) if (o.userData.unit.label.startsWith('Affleureuse')) {
      const pos = o.geometry.attributes.position
      for (let i = 0; i < pos.count; i++) gap = Math.min(gap, b.distanceToPoint(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).add(new THREE.Vector3(0, pose[0], 0))))
    }
  }
  check('zéro : l’affleureuse passe à 5 mm au moins de la plaque, dans toute la course', gap >= 5 && gap < 1000, gap)
}
check('pièces du commerce : aucune n’en touche une autre', !crossed.size, [...crossed].slice(0, 10).join('\n      '))

// câbles : ni dans le bois, ni dans une pièce, ni l'un dans l'autre
const walk = (way) => way.flatMap((p, i) => {
  if (!i) return [p]
  const a = way[i - 1]
  const n = Math.ceil(Math.hypot(...p.map((c, k) => c - a[k])) / 2)
  return Array.from({ length: n }, (_, k) => p.map((c, m) => a[m] + ((c - a[m]) * (k + 1)) / n))
})
const lines = [...CABLES, ...MAINS].map((c) => ({ ...c, label: c.from ?? c.label, pts: walk(c.from ? centreOf(c) : rounded(c.way, TURN)) }))
lines.push({ label: 'Rallonge, 230 V', r: EXTENSION.r, pts: walk(extension()) })
/** Là où un câble 230 V entre dans sa prise ou sa fiche : ses 8 premiers et derniers millimètres. */
const plugged = (c, n) => !c.from && (n < 8 || n > c.pts.length - 9)
const wires = new Set()
for (const c of lines)
  for (const pose of POSES) {
    const moving = [...units.values()].filter((u) => !/^Serflex/.test(u.label)).map((u) => ({ ...u, s: shift(u.group, pose), s0: shift(u.group, [0, 40]) }))
    for (const [n, [x, y, z]] of c.pts.entries()) {
      for (const p of [...PLATES, ...CLIPS]) {
        const s = shift(p.group, pose)
        if ([[0, 0, 0], [c.r, 0, 0], [-c.r, 0, 0], [0, c.r, 0], [0, -c.r, 0], [0, 0, c.r], [0, 0, -c.r]].some(([a, b, d]) => inPlate(p, x + a - s[0], y + b - s[1], z + d - s[2]))) wires.add(`${c.label} dans ${p.label} en ${[x, y, z].map(Math.round)}`)
      }
      if (!plugged(c, n)) for (const u of moving) if (!/^(Carte|Moteur|Contact|Chargeur)/.test(u.label) && !(/^Surplus/.test(u.label) && /^Câble de la multiprise/.test(c.label)) && u.list.some((b) => b.containsPoint(v.set(x - u.s[0] + u.s0[0], y - u.s[1] + u.s0[1], z - u.s[2] + u.s0[2])))) wires.add(`${c.label} dans ${u.label} en ${[x, y, z].map(Math.round)}`)
    }
  }
// câble de l'affleureuse : suit le chariot, vérifié à chaque hauteur ; et loin de ceux de la carte
const { CORD, GROUND, GUARD_DEEP, GUARD_HALF, HANGERS, REEL, ZERO } = await import('../src/calc/plates.ts')
for (const pose of POSES)
  for (const [n, [x, y, z]] of walk(routerCord(pose[0])).entries()) {
    const last = Math.hypot(...walk(routerCord(pose[0])).at(-1).map((c, k) => c - [x, y, z][k])) < 14
    const r = CORD.radius
    for (const p of PLATES) {
      const s = shift(p.group, pose)
      if ([[0, 0, 0], [r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]].some(([a, b, d]) => inPlate(p, x + a - s[0], y + b - s[1], z + d - s[2]))) wires.add(`affleureuse dans ${p.label} en ${[x, y, z].map(Math.round)}`)
    }
    for (const u of units.values()) {
      if (/^Serflex/.test(u.label) || (u.id === 'affleureuse' && n < 18) || (last && /^Fiche/.test(u.label))) continue
      const [s, s0] = [shift(u.group, pose), shift(u.group, [0, 40])]
      if (u.list.some((b) => b.clone().expandByScalar(r).containsPoint(v.set(x - s[0] + s0[0], y - s[1] + s0[1], z - s[2] + s0[2])))) wires.add(`affleureuse dans ${u.label} en ${[x, y, z].map(Math.round)}, hauteur ${pose[0]}`)
    }
    for (const c of lines) if (c.pts.some((q) => Math.hypot(q[0] - x, q[1] - y, q[2] - z) < c.r + r)) wires.add(`affleureuse | ${c.label}`)
  }
// câble du téléphone : suit la butée
for (const pose of POSES) for (const way of [walk(phoneCord(pose[1])), walk(phoneFeed())]) {
  for (const [n, [x, y, z]] of way.entries()) {
    const r = 2
    for (const p of PLATES) {
      const s = shift(p.group, pose)
      if ([[0, 0, 0], [r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]].some(([a, b, d]) => inPlate(p, x + a - s[0], y + b - s[1], z + d - s[2]))) wires.add(`téléphone dans ${p.label} en ${[x, y, z].map(Math.round)}, butée ${pose[1]}`)
    }
    if (n < 6 || n > way.length - 14) continue
    for (const u of units.values()) {
      const [s, s0] = [shift(u.group, pose), shift(u.group, [0, 40])]
      if (u.list.some((b) => b.clone().expandByScalar(r).containsPoint(v.set(x - s[0] + s0[0], y - s[1] + s0[1], z - s[2] + s0[2])))) wires.add(`téléphone dans ${u.label} en ${[x, y, z].map(Math.round)}, butée ${pose[1]}`)
    }
    for (const c of lines) if (c.pts.some((q) => Math.hypot(q[0] - x, q[1] - y, q[2] - z) < c.r + r)) wires.add(`téléphone | ${c.label}`)
    if (walk(routerCord(pose[0])).some((q) => Math.hypot(q[0] - x, q[1] - y, q[2] - z) < CORD.radius + r)) wires.add('téléphone | affleureuse')
  }
}
lines.forEach((a, i) => lines.slice(i + 1).forEach((b) => a.pts.some((p) => b.pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < a.r + b.r)) && wires.add(`${a.label} | ${b.label} en ${a.pts.find((p) => b.pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < a.r + b.r)).map(Math.round)}`)))
check('câbles : aucun ne traverse une pièce ni un autre câble', !wires.size, [...wires].slice(0, 10).join('\n      '))

// fils des contacts du blocage : ils suivent la butée, par le petit trou du plateau
{
  const { LOCK_JOIN, LOCK_SPLICE, lockDrop, lockLead, lockLoop, lockTail, SOLD } = await import('../src/calc/cables.ts')
  const { GROOVE, GUARD, LOCK, LOCK_HOLE, LOCK_SWITCH, PRESSER, SOLE } = await import('../src/calc/plates.ts')
  const { STORED, usedWays, wholeWire } = await import('../src/zero.ts')
  const { SWITCH } = await import('../src/calc/layout.ts')
  const { lengthOf } = await import('#lib/hardware')
  const hit = new Set()
  const LONG = lengthOf(lockLoop(FENCE.min).centre) + lengthOf(lockDrop(FENCE.min).wires.centre)
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
  const inWood = (p, x, y, z, r) => [[0, 0, 0], [r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]].some(([a, b, d]) => inPlate(p, x + a, y + b, z + d))
  const parts = [...units.values()].filter((u) => !/^(Serflex|Goujon|Raccord des deux|Fiche Dupont)/.test(u.label) && !/blocage/.test(u.label))
  for (const d of [FENCE.min, -10, 0, 20, 33, 40, 60, 80, 100, 120, FENCE.max, FENCE.home]) {
    const pose = [0, d]
    const move = (w) => w.map(([x, y, z]) => [x, y, z - d])
    const [leads, tail, loop, drop] = [[1, -1].map((k) => lockLead(k).wires), lockTail(), lockLoop(d), lockDrop(d).wires]
    const all = [0, 1].flatMap((i) => [
      ...leads.map((l, n) => ({ name: `contact ${n ? 'gauche' : 'droite'}, fil ${i + 1}`, r: l.r, bits: [move(l.wires[i])] })),
      { name: `connecteurs vers la carte, fil ${i + 1}`, r: tail.r, bits: [move(tail.wires[i]), loop.wires[i], drop.wires[i]] },
    ]).map((w) => ({ ...w, pts: w.bits.flatMap(walk) }))
    for (const w of all) for (const [n, a] of w.bits.entries()) if (n && far(a[0], w.bits[n - 1].at(-1)) > 0.05) hit.add(`${w.name} coupé en deux, butée ${d}`)
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
      const close = Math.min(...a.pts.map((p) => Math.min(...b.pts.map((q) => far(p, q)))))
      if (close < (a.r + b.r) * 0.95) hit.add(`${a.name} | ${b.name} : ${close.toFixed(2)}, butée ${d}`)
    }))
    const others = [...lines, { label: 'téléphone', r: 2, pts: walk(phoneCord(d)) }, { label: 'noir', r: 0.7, pts: walk(wholeWire(1, (d === 33 ? usedWays() : STORED).black, 5)) }]
    for (const w of all) for (const p of w.pts) {
      const [x, y, z] = p
      if (y < w.r && y > 0 && Math.hypot(x - LOCK_HOLE[0], z - LOCK_HOLE[1]) > LOCK_HOLE[2] - w.r) hit.add(`${w.name} dans le plateau, butée ${d}`)
      for (const pl of [...PLATES, ...CLIPS]) { const s = shift(pl.group, pose); if (inWood(pl, x - s[0], y - s[1], z - s[2], w.r)) hit.add(`${w.name} dans ${pl.label} en ${p.map(Math.round)}, butée ${d}`) }
      for (const u of parts) { if (/^Carte/.test(u.label) && p[2] > BOARD_AT.z - 30) continue; const [s, s0] = [shift(u.group, pose), shift(u.group, [0, 40])]; if (u.list.some((b) => b.containsPoint(v.set(x - s[0] + s0[0], y - s[1] + s0[1], z - s[2] + s0[2])))) hit.add(`${w.name} dans ${u.label} en ${p.map(Math.round)}, butée ${d}`) }
      for (const c of others) if (c.pts.some((q) => far(p, q) < c.r + w.r)) hit.add(`${w.name} | ${c.label} en ${p.map(Math.round)}, butée ${d}`)
    }
    const whole = lengthOf(loop.centre) + lengthOf(drop.centre)
    if (Math.abs(whole - LONG) > 3) hit.add(`longueur ${Math.round(whole)} au lieu de ${Math.round(LONG)}, butée ${d}`)
    for (const b of [...tail.wires, ...loop.wires, ...drop.wires, ...leads.flatMap((l) => l.wires)]) for (let i = 1; i < b.length - 1; i++) {
      const [u, t] = [b[i].map((c, k) => c - b[i - 1][k]), b[i + 1].map((c, k) => c - b[i][k])]
      const [lu, lt] = [Math.hypot(...u), Math.hypot(...t)]
      const turn = Math.acos(Math.min(1, u.reduce((n, c, k) => n + c * t[k], 0) / lu / lt))
      if (turn > 0.05 && (lu + lt) / 2 / turn < 2) hit.add(`virage serré, ${((lu + lt) / 2 / turn).toFixed(1)} en ${b[i].map(Math.round)}, butée ${d}`)
    }
  }
  const splice = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...LOCK_SPLICE.at), new THREE.Vector3(...LOCK_SPLICE.size))
  for (const c of lines) if (c.pts.some((p) => splice.distanceToPoint(v.set(...p)) < c.r)) hit.add(`raccord | ${c.label}`)
  const join = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...LOCK_JOIN.at), new THREE.Vector3(...LOCK_JOIN.size))
  if (parts.some((u) => u.group === 'butee' && u.list.some((b) => b.clone().translate(new THREE.Vector3(0, 0, 40)).intersectsBox(join)))) hit.add('connecteurs dans une pièce')
  check('blocage : ses fils ne touchent rien, dans toute la course, et restent d’un seul tenant', !hit.size, [...hit].slice(0, 14).join('\n      '))
  // le câble de gauche va au domino ; celui de droite aussi, et ce qui en reste va du domino à la carte
  const [right, left, rest] = [lockLead(1).wires, lockLead(-1).wires, null].map((w) => Math.round(w ? lengthOf(w.centre) : [lockTail(), lockLoop(0), lockDrop(0).wires].reduce((n, b) => n + lengthOf(b.centre), 0)))
  check(`blocage : les deux câbles de 1 m suffisent (gauche ${left} ; droite ${right}, puis ${rest})`, left < SOLD - 100 && right + rest < SOLD - 60)
  // une tête de vis fait 11,6 mm sur ses angles ; les leviers dépassent de 1 mm
  check('blocage : les connecteurs laissent les rainures libres', [GUARD, PRESSER].every(([x]) => Math.abs(LOCK_JOIN.at[0] - x) - LOCK_JOIN.size[0] / 2 - 1 > GROOVE.half + 4))
  // la molette libre ne touche pas la lame ; serrée, elle la pousse. Son bord a six bosses : 12,6 mm au creux
  const [free, blade] = [LOCK.up + 5.6 + 27.5, SOLE + SWITCH.high]
  check('blocage : la lame est sous la molette, libre desserrée et poussée serrée', free >= blade && free - LOCK.up < blade - 1.5 && LOCK.x - LOCK_SWITCH.x + 2 < 14 && LOCK.x - LOCK_SWITCH.x - 2 > 8, `${free} ${blade}`)
}

// niche : longueur vendue, surplus dans son compartiment, rien devant la carte
{
  const { LANES, SOLD } = await import('../src/calc/cables.ts')
  const { COIL } = await import('../src/calc/plates.ts')
  const { lengthOf } = await import('#lib/hardware')
  const sold = CABLES.filter((c) => /^(Moteur|Contact)/.test(c.from))
  check('câbles : moteurs et contacts dessinés à leur longueur, 1 m', sold.length === 6 && sold.every((c) => Math.abs(lengthOf(centreOf(c)) - SOLD) < 10), sold.map((c) => `${c.from} ${Math.round(lengthOf(centreOf(c)))}`).join(', '))
  const cords = POSES.map((p) => Math.round(lengthOf(rounded(routerCord(p[0]), 22))))
  check('câble de l’affleureuse : 1,80 m, le surplus roulé devant la niche', cords.every((l) => Math.abs(l - CORD.length) < 40), `${Math.min(...cords)} à ${Math.max(...cords)}`)
  const inside = CABLES.filter((c) => c.wires).flatMap((c) => centreOf(c).filter(([x, y, z]) => z < NICHE.back && x > NICHE.left && x < NICHE.wall && y > NICHE.low).map((p) => ({ c, p })))
  check('niche : les fils montent contre le mur, aucun devant la carte', inside.length > 100 && inside.every(({ p: [x, y] }) => x < -54 || y > BOARD_AT.y + 18), inside.filter(({ p: [x, y] }) => x >= -54 && y <= BOARD_AT.y + 18).slice(0, 3).map(({ c, p }) => `${c.from} ${p.map(Math.round)}`).join(', '))
  check('niche : les boucles tiennent sur la tablette, et les fils descendent entre elle et le couvercle', LANES.length === 7 && LANES.every((l) => l.end - l.r > COIL.notch) && Object.values(COIL.notches).sort((a, b) => a[0] - b[0]).every(([x, half], i, all) => !i || x - half - all[i - 1][0] - all[i - 1][1] > 3.7) && lines.filter((c) => /^(Moteur|Contact|Plaque)/.test(c.label)).every((c) => c.pts.some(([x, y, z]) => Math.abs(y - COIL.floor - 5) < 2 && Object.values(COIL.notches).some(([n, half]) => Math.abs(x - n) + c.r + 1 < half) && z - c.r > COIL.front && z + c.r < COIL.notch)) && inside.every(({ p, c }) => p[2] - c.r > -325))
}

// fils sans gaine : d'un seul tenant, sans se toucher, virages larges
{
  const { STORED, usedWays, wholeWire } = await import('../src/zero.ts')
  const each = CABLES.filter((c) => c.wires && c.socket !== 'Probe').flatMap((c) => c.wires.wires.map((pts, i) => ({ label: `${c.from}, fil ${i + 1}`, r: c.wires.r, pts, ends: [c.ends[0].pins[i], c.ends[1].pins[i]] })))
  const probe = CABLES.find((c) => c.socket === 'Probe')
  const pair = (way, bends, name) => [0, 1].map((k) => ({ label: `Zéro ${name}, fil ${k ? 'noir' : 'bleu'}`, r: probe.wires.r, pts: wholeWire(k, k ? way.black : way.blue, bends[k]), ends: [probe.ends[0].pins[k]], small: true }))
  const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const [touch, tight] = [new Set(), new Set()]
  for (const set of [[...each, ...pair(STORED, [10, 5], 'rangé')], ...[0, LIFT.home].map((h) => [...each, ...pair(usedWays(h), [14, 12], 'en place')])]) {
    const fine = set.map((w) => ({ ...w, pts: walk(w.pts), box: new THREE.Box3().setFromPoints(w.pts.map((p) => new THREE.Vector3(...p))) }))
    fine.forEach((a, i) => fine.slice(i + 1).forEach((b) => {
      if (!a.box.clone().expandByScalar(3).intersectsBox(b.box)) return
      let least = [Infinity]
      for (const p of a.pts) for (const q of b.pts) { const d = apart(p, q); if (d < least[0]) least = [d, p] }
      if (least[0] < (a.r + b.r) * 0.97) touch.add(`${a.label} | ${b.label} : ${least[0].toFixed(2)} en ${least[1].map(Math.round)}`)
    }))
    for (const w of set) {
      if (!w.ends.every((e) => w.pts.some((p) => apart(p, e) < 0.05))) tight.add(`${w.label} : n’arrive pas à sa broche`)
      // un fil sur lui-même, et son rayon de virage
      const q = walk(w.pts)
      q.forEach((p, i) => { for (let k = i + 8; k < q.length; k++) if (apart(p, q[k]) < 2 * w.r * 0.97) touch.add(`${w.label} sur lui-même en ${p.map(Math.round)}`) })
      for (let i = 1; i < w.pts.length - 1; i++) {
        const [a, b, c] = [w.pts[i - 1], w.pts[i], w.pts[i + 1]].map((p) => new THREE.Vector3(...p))
        const [u, t] = [b.clone().sub(a), c.clone().sub(b)]
        const turn = u.angleTo(t)
        const radius = (u.length() + t.length()) / 2 / turn
        if (turn > 0.05 && radius < (w.small || w.r < 0.75 ? 2.5 : 5)) tight.add(`${w.label} : rayon ${radius.toFixed(1)} en ${b.toArray().map(Math.round)}`)
      }
    }
  }
  const hung = new Set()
  for (const [k, way] of [STORED.blue, STORED.black].entries()) for (const [x, y, z] of walk(wholeWire(k, way, [10, 5][k]))) for (const pose of POSES) {
    for (const p of [...PLATES, ...CLIPS]) { const s = shift(p.group, pose); if (inPlate(p, x - s[0], y - s[1], z - s[2])) hung.add(`${k ? 'noir' : 'bleu'} dans ${p.label} en ${[x, y, z].map(Math.round)}`) }
    for (const u of units.values()) { if (u.id === 'zero' || u.id === 'carte' || /^Serflex/.test(u.label)) continue; const [s, s0] = [shift(u.group, pose), shift(u.group, [0, 40])]; if (u.list.some((b) => b.clone().expandByScalar(k || /^Goujon/.test(u.label) ? 0.7 : 5).containsPoint(v.set(x - s[0] + s0[0], y - s[1] + s0[1], z - s[2] + s0[2])))) hung.add(`${k ? 'noir' : 'bleu'} contre ${u.label} en ${[x, y, z].map(Math.round)}`) }
  }
  check('zéro : rangés, les deux fils ne touchent rien, dans toute la course', !hung.size, [...hung].slice(0, 12).join('\n      '))
  check('fils : aucun ne se chevauche', !touch.size, [...touch].slice(0, 12).join('\n      '))
  check('fils : d’un seul tenant, sans virage serré', !tight.size, [...tight].slice(0, 14).join('\n      '))
  const [bs, bu, ks, ku] = [STORED.blue, usedWays(LIFT.home).blue, STORED.black, usedWays().black].map(lengthOf).map(Math.round)
  check(`zéro : assez de fil rangé pour s’en servir (bleu ${bs} pour ${bu}, noir ${ks} pour ${ku})`, bs >= bu && ks >= ku)
  const cord = lengthOf(extension())
  check(`rallonge : ${Math.round(cord)} mm dessinés sur ${EXTENSION.length}`, cord < EXTENSION.length && cord > EXTENSION.length - 800)
  const round = extension().filter((p) => p[2] < -346 && Math.hypot(p[0] - REEL.x, p[1] - REEL.y) < REEL.cheek)
  check('rallonge : la joue de l’enrouleur la retient, le noyau est assez profond', round.length > 200 && round.every((p) => Math.hypot(p[0] - REEL.x, p[1] - REEL.y) - EXTENSION.r >= REEL.core && p[2] - EXTENSION.r > -345 - REEL.deep))
  const self = extension()
  check('rallonge : ne se croise pas', self.every((p, i) => self.slice(i + 14).every((q) => apart(p, q) > 2 * EXTENSION.r)))
}
// fiches : hors du bois, et chaque fil du côté machine part bien de la prise de son moteur ou de son contact
const loose = new Set()
for (const c of CABLES)
  for (const { pins, grip, plug } of c.ends) {
    for (const [x, y, z] of [...pins, grip]) if (PLATES.some((p) => p.group === 'fixe' && inPlate(p, x, y, z))) loose.add(`${c.from} : fil dans le bois en ${[x, y, z].map(Math.round)}`)
    const body = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...plug.at), new THREE.Vector3(...plug.size))
    if (![...units.values()].some((u) => /^(Carte|Moteur|Contact)/.test(u.label) && u.list.some((b) => b.intersectsBox(body)))) loose.add(`${c.from} : fiche en l’air`)
  }
check('câbles : chaque fiche est dans une prise', !loose.size, [...loose].join('\n      '))
check('câblage : la 3D et la notice disent la même prise', CABLES.every((c) => read('../docs/cablage.md').split('\n').some((l) => l.startsWith(`| ${c.from} `) && l.includes(c.socket))), CABLES.map((c) => `${c.from} → ${c.socket}`).join(', '))

// ---- vis : le bois est percé là où elles passent, et elles prennent assez de filet ----
const wrong = new Set()
for (const b of BOLTS) {
  for (let t = 0.3; t < b.length; t += 0.5) {
    const q = b.at.map((c, i) => c + b.dir[i] * t)
    // le boulon du collier passe dans un trou percé après collage, dans la tranche
    if (b.use !== 'Serrage du collier') for (const p of PLATES) if (p.group === b.group && inPlate(p, ...q)) wrong.add(`${b.use} : bois non percé, ${p.label} en ${q.map((n) => n.toFixed(1))}`)
  }
  const size = Number(b.size.slice(1))
  // une rondelle sous chaque écrou
  const hold = b.length - b.grip - (b.into.startsWith('écrou') && b.into !== 'écrou anti-jeu' ? 0.5 : 0)
  const [least, most] = { écrou: [0.8 * size, 12], 'écrou freiné': [6, 14], patin: [2.9, 3.5], moteur: [2.9, 4.5], 'écrou anti-jeu': [3, 4.5], molette: [9, 20], plaque: [2.9, 3], griffes: [10, 40] }[b.into]
  if (hold < least || hold > most) wrong.add(`${b.use} : ${hold.toFixed(1)} mm de filet pris, attendu ${least} à ${most}`)
}
check(`${BOLTS.length} vis : bois percé et filet suffisant`, !wrong.size, [...wrong].slice(0, 12).join('\n      '))

{
  // tout se tient par serrage : du bois plein tout autour, sous la tête et sous l'écrou, rien ne prend dans le bois lui-même
  const loose = new Set()
  // le blocage de la butée serre le côté du caisson, qui ne bouge pas : sa tête s'y appuie
  const wood = (b, t, r) => {
    const [u, v] = b.dir[0] ? [[0, 1, 0], [0, 0, 1]] : b.dir[1] ? [[1, 0, 0], [0, 0, 1]] : [[1, 0, 0], [0, 1, 0]]
    return Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).filter((a) => PLATES.some((p) => (p.group === b.group) && inPlate(p, ...b.at.map((c, k) => c + b.dir[k] * t + r * (Math.cos(a) * u[k] + Math.sin(a) * v[k]))))).length
  }
  for (const b of BOLTS) {
    if (b.use === 'Serrage du collier') continue
    const r = Number(b.size.slice(1)) * 0.9
    const [head, nut] = [wood(b, b.washer ? 0.7 : 0.2, r), wood(b, b.grip - 0.2, r)]
    if (b.washer && head < 12) loose.add(`${b.use} : tête, ${head} points sur 12`)
    if (b.into === 'écrou' && nut < 12) loose.add(`${b.use} : écrou, ${nut} points sur 12`)
    if (b.into === 'plaque' && (nut < 12 || wood(b, b.grip - PLY + 0.2, r) < 12 || wood(b, b.grip - PLY - 0.3, r))) loose.add(`${b.use} : bois autour, ${nut} points sur 12`)
    // fentes : il reste deux bords
    if (b.into === 'molette' && (nut < 6 || head < 6)) loose.add(`${b.use} : molette ${nut}, tête ${head} points sur 12`)
    // rien ne doit gêner l'écrou ni sa rondelle
    if (b.into === 'écrou' && wood(b, b.grip + 0.3, r)) loose.add(`${b.use} : écrou dans le bois`)
  }
  check('vis : toutes serrées, tête et écrou sur du bois plein', !loose.size, [...loose].join('\n      '))
  const text = read('../docs/achats.md')
  const [m3, m4] = [smallParts('M3'), smallParts('M4')]
  check('achats : écrous et rondelles', text.includes(`${m3.nuts} écrous et ${m3.washers} rondelles M3`) && text.includes(`${m4.nuts} écrous et ${m4.washers} rondelles M4`), JSON.stringify([m3, m4]))
}

// ---- courses ----
const half = BLOCK.length / 2
const span = (blocks, a, b) => [Math.min(...blocks) - half + a, Math.max(...blocks) + half + b]
const [low, high] = span(LIFT.blocks, LIFT.home, LIFT.max)
check('hauteur : les patins restent sur leurs rails', low > LIFT.rail.top - LIFT.rail.length && high < LIFT.rail.top, `${low} à ${high}`)
const [rear, fore] = span(FENCE.blocks, -FENCE.home, -FENCE.min)
check('butée : les patins restent sur leurs rails', rear > FENCE.rail.back && fore < FENCE.rail.back + FENCE.rail.length, `${rear} à ${fore}`)
check('changement de fraise : écrou et filetage au-dessus du plateau, corps dessous', LIFT.max - STICK - ROUTER.keys >= 4 && LIFT.max - STICK - ROUTER.collet <= 0.01)
check('hauteur : la fraise la plus longue rentre sous la table, la plus courte sort de 20 mm, pince au ras', LIFT.min - STICK + STICKS.most <= -5 && LIFT.work - STICK + STICKS.least >= 20)
check('hauteur : jusqu’à `ring`, l’affleureuse ne touche pas l’anneau', LIFT.ring - STICK - ROUTER.collet + ROUTER.hub.rise <= -TABLE.top - 3 && LIFT.max - STICK - ROUTER.collet <= 0 && ROUTER.hub.radius < INSERT.through && LIFT.ring > LIFT.work && read('../docs/logiciel.md').includes(`\`Z${LIFT.ring}\``) && read('../docs/logiciel.md').includes(`G53 G0 Z${LIFT.max}`))
{
  // le zéro part d'en bas : la fraise la plus courte atteint la plaque, et l'anneau n'est jamais poussé
  const reach = LIFT.home + 1 + Number(read('../docs/logiciel.md').match(/G38\.2 Z(\d+)/)[1])
  check('zéro de la hauteur : assez long pour la fraise la plus courte, sans pousser l’anneau', reach >= STICK - STICKS.least + 2 && reach <= LIFT.ring, `${reach}`)
}
{
  // ce qui tient l'affleureuse et la butée : chaque trou en face de celui de la pièce d'à côté, au centième
  const round = (label) => PLATES.find((p) => p.label === label).round
  const at = (label, u, v) => round(label).some(([a, b]) => near(a, u, 0.01) && near(b, v, 0.01))
  const off = []
  const need = (what, ok) => ok || off.push(what)
  for (const [k, side] of [[1, 'droite'], [-1, 'gauche']]) {
    const post = round(`Montant du rail, ${side}`).filter(([u, , r]) => r < 2 && near(Math.abs(u), LIFT.rail.x))
    need(`rail de la hauteur, ${side}`, post.length === 12 && post.every(([u]) => near(u, k * LIFT.rail.x)))
    need(`patins de la hauteur, ${side}`, LIFT.blocks.every((y) => [-1, 1].every((a) => [-1, 1].every((b) => at('Plaque du chariot', k * LIFT.rail.x + a * BLOCK.holes, y + b * BLOCK.holes)))))
    const name = k > 0 ? 'droit' : 'gauche'
    need(`patins de la butée, ${side}`, FENCE.blocks.every((z) => [-1, 1].every((a) => [-1, 1].every((b) => at(`Bras ${name}`, z + a * BLOCK.holes, FENCE.rail.y + b * BLOCK.holes)))))
    const rail = PLATES.filter((p) => p.label.startsWith(`Côté ${name},`)).map((p) => [p, p.round.filter(([, v, r]) => r < 2 && near(v, FENCE.rail.y))])
    for (const layer of ['dehors', 'dedans']) need(`rail de la butée, ${side}, ${layer}`, rail.filter(([p]) => p.label.includes(layer)).reduce((n, [, l]) => n + l.length, 0) === 12)
    need(`vis de la butée, ${side}`, [`Tablette du palier, ${side}`, `Tablette du moteur, ${side}`, `Porte-écrou, ${name}`].every((l) => at(l, k * FENCE.x, FENCE.y)))
  }
  need('vis de la hauteur', ['Tablette du palier', 'Tablette du moteur', 'Porte-écrou'].every((l) => at(l, 0, LIFT.z)))
  // collier : ses quatre trous l'un sur l'autre, centrés sur l'axe de la fraise et entre les rails
  const layers = PLATES.filter((p) => p.label.startsWith('Collier, couche'))
  need('collier', layers.length === 4 && layers.every((p) => { const wall = p.outline.map(([u, v]) => Math.hypot(u, v)).filter((d) => near(d, COLLAR_HOLE.diameter / 2, 0.01)); return wall.length > 40 }))
  need('anneau et plateau', at('Anneau', 0, 0) && PLATES.some((p) => p.label.startsWith('Plateau, dessus') && p.round.some(([u, v, r]) => r === INSERT.seat && !u && !v)))
  check('alignement : rails, patins, vis, collier et anneau, trou en face de trou', !off.length, off.join(', '))
}
{
  // entraxes des pièces du commerce, lus sur les fiches, leurs photos ou la CAO de la carte
  const { MOTOR_HOLE } = await import('../src/calc/plates.ts')
  const off = []
  const gap = (label, r, want) => {
    const h = PLATES.filter((p) => p.label.replace(/ \d$/, '') === label).flatMap((p) => p.round).filter((c) => near(c[2], r, 0.001))
    const got = h.flatMap((a, i) => h.slice(i + 1).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])))
    if (!want.every((w) => got.some((g) => near(g, w, 0.06)))) off.push(`${label} : ${got.map((g) => g.toFixed(1))}`)
  }
  for (const l of ['Tablette du moteur', 'Tablette du moteur, droite', 'Tablette du moteur, gauche']) gap(l, 1.6, [31, 31 * Math.SQRT2])
  for (const l of ['Tablette du palier', 'Tablette du palier, droite', 'Tablette du palier, gauche']) gap(l, 2.2, [36])
  for (const l of ['Porte-écrou', 'Porte-écrou, droit', 'Porte-écrou, gauche']) gap(l, 1.6, [17.5])
  for (const l of ['Support du contact', 'Tablette du palier, droite', 'Tablette du palier, gauche', 'Semelle de la butée, dessus']) gap(l, 1.6, [20.1])
  gap('Niche, fond, côté carte', 1.6, [82, 62])
  if (MOTOR_HOLE * 2 < 23.2) off.push('bossage du moteur')
  check('trous des pièces du commerce : aux cotes des fiches', !off.length, off.join(', '))
}
check('rails : trous au pas du commerce', (LIFT.rail.length - 2 * RAIL.end) % RAIL.pitch === 0 && (FENCE.rail.length - 2 * RAIL.end) % RAIL.pitch === 0)
const f = forces()
check('moteur : au moins 3 fois le poids à monter', f.push > 3 * f.weight, `${f.push.toFixed(0)} N pour ${f.weight.toFixed(0)}`)
check('vis : retient le poids sans courant', f.leadAngle < f.slipAngle)

// ---- cotes affichées ----
machine.move(0, 40)
const full = machine.bounds()
const sizes = dimensionsOf(full).map((d) => d.label)
check('dimensions : plateau de 59,6 × 55 cm, à 38,8 cm de haut', sizes[0].endsWith('59,6 cm') && sizes[1].endsWith('55 cm') && sizes[2].endsWith('38,8 cm'), sizes.join(', '))
check('dimensions : la machine pose au sol et rien n’est oublié', near(full.min.y, BENCH) && PLATES.every((p) => boxes.get(p).max.x <= full.max.x + 0.01))
console.log(`      ${sizes.join(' ; ')}`)

// ---- pieds, niche et 230 V ----
{
  // du socle serré contre l'écrou, à la tige qui affleure l'écrou du dessus (rondelles de 1,6)
  const [least, most] = [FEET.base + 6 + 6 + 1.6 - FEET.up, FEET.total - 2 * PLY - 2 * 1.6 - 6.5 - FEET.up]
  check('pieds : réglage possible avec leur tige', least <= FEET.least && FEET.most <= most && FEET.rise >= FEET.least && FEET.rise <= FEET.most, `${least} à ${most}`)
  const blocks = PLATES.filter((p) => /^Cale de pied/.test(p.label)).map((p) => boxes.get(p))
  check('pieds : cales 10 mm plus haut que le cadre, encastrées de 10 mm des deux côtés', blocks.length === 8 && near(Math.min(...blocks.map((b) => b.min.y)), TABLE.floor + 10) && blocks.every((b) => near(Math.max(b.max.x, -b.min.x), CASE.side - PLY) && (near(b.max.z, CASE.front - PLY) || near(b.min.z, -345 + PLY))))
  check('niche : rien ne dépasse du plateau, derrière', [...units.values()].every((u) => u.list.every((b) => b.min.z >= TABLE.back || u.group === 'butee' || u.id === 'enrouleur')) && PLATES.every((p) => p.group === 'butee' || p.part === 'enrouleur' || boxes.get(p).min.z >= TABLE.back))
  check('arrêt d’urgence : en retrait du bord du plateau, à moins de 10 mm', [...units.values()].filter((u) => u.id === 'arret').every((u) => { const z = Math.max(...u.list.map((b) => b.max.z)) + 0.3; return z <= TABLE.front && z > TABLE.front - 10 }))
  for (const c of MAINS) {
    const used = c.way.reduce((n, p, i) => n + (i ? Math.hypot(...p.map((v, k) => v - c.way[i - 1][k])) : 0), 0) + c.coiled
    check(`${c.label} : ${Math.round(used)} mm sur ${c.length}`, used < c.length)
  }
}
{
  const hung = [...units.values()].filter((u) => u.id === 'cles').flatMap((u) => u.list)
  check('clés : pendues dedans à gauche, sans se toucher, ni rien d’autre, ni dépasser dehors', hung.length === 4 && hung.every((b) => b.max.x < -CASE.side + 2 * PLY + HANGERS.out + 0.1 && b.min.x > -CASE.side - 0.1 && b.max.y < -2 * PLY) && [...units.values()].every((u) => ['cles', 'caisson'].includes(u.id) || u.list.every((q) => !hung.some((b) => b.intersectsBox(q)))) && HANGERS.z[1] - HANGERS.z[0] > 2 * HANGERS.wrench.half + 5)
}
// ---- serflex : leur boîte contient les câbles qu'ils serrent, donc mesurés sur leurs vrais triangles ----
{
  const { STORED, wholeWire } = await import('../src/zero.ts')
  const { SPOOL, POWER_TIES, COIL } = await import('../src/calc/plates.ts')
  const all = [...lines, { label: 'affleureuse', r: CORD.radius, pts: walk(routerCord(0)) }, { label: 'bleu', r: 0.75, pts: walk(wholeWire(0, STORED.blue, 10)) }, { label: 'noir', r: 0.75, pts: walk(wholeWire(1, STORED.black, 5)) }]
  machine.move(0, 40)
  machine.group.updateMatrixWorld(true)
  const wrong = []
  const ties = new Map()
  for (const o of goods) if (/^Serflex/.test(o.userData.unit.label)) ties.set(o.userData.unit.key, [...(ties.get(o.userData.unit.key) ?? []), o])
  for (const list of ties.values()) {
    const name = list[0].userData.unit.label
    const tris = list.flatMap((o) => {
      const [pos, ix] = [o.geometry.attributes.position, o.geometry.index]
      return Array.from({ length: (ix ? ix.count : pos.count) / 3 }, (_, i) => new THREE.Triangle(...[0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, ix ? ix.getX(3 * i + k) : 3 * i + k).applyMatrix4(o.matrixWorld))))
    })
    const box = new THREE.Box3().setFromPoints(tris.flatMap((t) => [t.a, t.b, t.c]))
    const held = new Set()
    const near = new THREE.Vector3()
    for (const c of all) {
      const pts = c.pts.map((q) => new THREE.Vector3(...q)).filter((q) => box.distanceToPoint(q) < c.r)
      if (pts.some((q) => box.containsPoint(q))) held.add(c.label)
      const hit = pts.find((q) => tris.some((t) => t.closestPointToPoint(q, near).distanceTo(q) < c.r - 0.5))
      if (hit) wrong.push(`${c.label} dans ${name} en ${hit.toArray().map(Math.round)}`)
    }
    // les sept câbles de la carte, ou un seul
    if (/carte/.test(name) ? held.size < 7 : held.size !== 1) wrong.push(`${name} : tient ${[...held].join(', ') || 'rien'}`)
  }
  const holes = [...SPOOL.ties, ...POWER_TIES].every(([x, y]) => !inPlate(PLATES.find((p) => p.label === 'Niche, fond, côté 230 V'), x, y, -230)) && COIL.ties.every(([z, y]) => !inPlate(PLATES.find((p) => p.label === 'Grande joue, côté carte'), -75, y, z))
  check(`${ties.size} serflex de câbles : chacun passe par ses trous et serre les siens`, holes && !wrong.length, wrong.slice(0, 12).join('\n      '))
}
// ---- crochets ----
{
  const ways = [...lines.map((c) => ({ label: c.label, pts: c.pts })), { label: 'affleureuse', pts: walk(routerCord(0)) }, { label: 'téléphone', pts: walk(phoneCord(40)) }]
  const hooks = PLATES.filter((p) => p.part === 'crochets')
  // le rouleau est posé sur le sien : son câble n'y passe pas
  const held = hooks.map((p) => ways.filter((w) => w.pts.some((q) => boxes.get(p).containsPoint(v.set(...q)))).map((w) => w.label))
  check(`${hooks.length} crochets : chacun tient un câble`, held.every((h, i) => h.length || /rouleau|rallonge/.test(hooks[i].label)), hooks.filter((_, i) => !held[i].length).map((p) => p.label).join(', '))
  const post = boxes.get(PLATES.find((p) => p.label === 'Montant du rail, gauche'))
  check('contact de la hauteur : ses fils traversent le montant gauche, sous leur support', ways.find((w) => w.label === 'Contact de la hauteur').pts.some((q) => post.containsPoint(v.set(...q))))
  check('module : la languette tient les câbles du moteur et du contact', ['Moteur de la hauteur', 'Contact de la hauteur'].every((n) => ways.find((w) => w.label === n).pts.some((q) => boxes.get(PLATES.find((p) => p.label === 'Dos du module')).containsPoint(v.set(...q)))))
  // petits U : chaque câble de gauche dans le creux des siens, à l'aise, et personne d'autre ; pattes collées sur du bois plein
  const { CLIP, HELD, WALLS } = await import('../src/calc/plates.ts')
  const { STORED, usedWays, wholeWire } = await import('../src/zero.ts')
  const wayOf = (n) => ways.find((w) => w.label === n).pts
  const names = { 'moteur -1': 'Moteur de la butée, gauche', 'moteur 1': 'Moteur de la butée, droite', 'moteur 0': 'Moteur de la hauteur', 'contact -1': 'Contact de la butée, gauche', 'contact 1': 'Contact de la butée, droite', 'contact 0': 'Contact de la hauteur' }
  const all = [STORED, usedWays()].map((w) => ({ ...Object.fromEntries(Object.entries(names).map(([id, n]) => [id, [wayOf(n), /moteur/.test(id) ? 2.5 : 1.4]])), bleu: [walk(wholeWire(0, w.blue, 5)), 0.8], noir: [walk(wholeWire(1, w.black, 5)), 0.8] }))
  const inHollow = ({ wall, run, at }, pts, r) => pts.some(([x, y, z]) => {
    const [along, across] = run === 'x' ? [x, y] : run === 'y' ? [y, wall === 'back' ? x : z] : [z, wall === 'top' ? x : y]
    const [face, k] = WALLS[wall]
    if (wall === 'top') return Math.abs((run === 'x' ? x : z) - at[0]) < 1.5 && Math.abs((run === 'x' ? z : x) - at[1]) + r < CLIP.wide / 2 && k * (y - face) - r > 0 && k * (y - face) + r < CLIP.deep
    const depth = k * ((wall === 'niche' ? x : z) - face)
    return Math.abs(along - at[0]) < 1.5 && Math.abs(across - at[1]) + r < CLIP.wide / 2 && depth - r > 0 && depth + r < CLIP.deep
  })
  const astray = HELD.filter((c) => !all.every((set) => Object.entries(set).every(([n, [pts, r]]) => inHollow(c, pts, r) === c.holds.includes(n))))
  check(`${HELD.length} petits U, tous pareils : chacun tient ses fils`, !astray.length, astray.map((c) => `${c.plate.label} ${c.wall} ${c.at} : ${Object.entries(all[0]).filter(([, [p, r]]) => inHollow(c, p, r)).map(([n]) => n)}`).join('\n      '))
  const glued = ({ wall, run, at }) => [-21, -13, 13, 21].every((d) => {
    const [along, across] = [at[0], at[1] + d]
    const [face, k] = WALLS[wall]
    const [f, z] = [face - k, run === 'z']
    const p = wall === 'top' ? [run === 'x' ? along : across, f, run === 'x' ? across : along] : wall === 'niche' ? [f, z ? across : along, z ? along : across] : [run === 'x' ? along : across, run === 'x' ? across : along, f]
    return PLATES.some((w) => inPlate(w, ...p))
  })
  const loose = HELD.filter((c) => !glued(c))
  check('petits U : les deux pattes collées sur du bois plein', !loose.length, loose.map((c) => `${c.wall} ${c.at}`).join(', '))
  const box = CLIPS.map((p) => { const [a, b] = [p.outline.map((q) => q[0]), p.outline.map((q) => q[1])]; const e = [[Math.min(...a), Math.max(...a)], [Math.min(...b), Math.max(...b)], [p.from, p.from + p.t]]; const [x, y, z] = p.plane === 'xy' ? e : p.plane === 'xz' ? [e[0], e[2], e[1]] : [e[2], e[1], e[0]]; return new THREE.Box3(new THREE.Vector3(x[0], y[0], z[0]), new THREE.Vector3(x[1], y[1], z[1])) })
  const hits = new Set()
  box.forEach((a, i) => {
    box.slice(i + 1).forEach((b) => a.intersectsBox(b) && hits.add(`U ${HELD[i].at} | U`))
    for (const pose of POSES) for (const u of units.values()) { const s = new THREE.Vector3(...shift(u.group, pose)).sub(v.set(...shift(u.group, [0, 40]))); if (u.list.some((b) => b.clone().translate(s).intersectsBox(a))) hits.add(`U ${HELD[i].wall} ${HELD[i].at} | ${u.label}`) }
    for (const [p, b] of boxes) for (const pose of POSES) if (b.clone().expandByScalar(-0.1).translate(new THREE.Vector3(...shift(p.group, pose))).intersectsBox(a) && [0, 1, 2, 3, 4].some((t) => { const q = a.min.clone().lerp(a.max, t / 4); const s = shift(p.group, pose); return inPlate(p, q.x - s[0], q.y - s[1], q.z - s[2]) })) hits.add(`U ${HELD[i].wall} ${HELD[i].at} | ${p.label}`)
  })
  check('petits U : aucun au-dessus de la niche, où il ne pourrait pas les coller', box.every((b) => b.min.y < NICHE.high || b.max.x < NICHE.left - PLY || b.min.x > NICHE.right + PLY || b.min.z > NICHE.deep))
  check('petits U : ne touchent rien', !hits.size, [...hits].slice(0, 9).join('\n      '))
  const big = /230 V|multiprise|affleureuse/
  check('crochets : fermés seulement là où la fiche passe', hooks.every((p, i) => !/fermé/.test(p.label) || !held[i].some((l) => big.test(l))), JSON.stringify(held))
  const free = ways.filter((w) => !held.some((h) => h.includes(w.label)) && !/^(affleureuse|Plaque et pince de zéro|(Moteur|Contact) de la butée|Rallonge|Câble 20 V|Moteur de la hauteur|Contact de la hauteur|Câble de la multiprise, côté|téléphone)/.test(w.label))
  // celui du téléphone monte tout droit dans la niche ; son trou n'est jamais sous la butée
  const { PHONE_HOLE: hole } = await import('../src/calc/plates.ts')
  const under = (p) => p.plane !== 'xz' ? boxes.get(p).min.x < hole.x + 15 && boxes.get(p).max.x > hole.x - 15 : true
  check('prise du plateau : l’écrou serre 8 mm de bois, et passe dans la couche du dessous et la niche', PLY - hole.sink.depth <= 8 && hole.under > 26 / Math.sqrt(3) + 1.5 && PLATES.filter((p) => p.sunk).length === 1)
  check('trou du téléphone : derrière la butée, même reculée à fond', Math.min(...PLATES.filter((p) => p.group === 'butee' && boxes.get(p).min.y < 60 && under(p)).map((p) => boxes.get(p).min.z)) - FENCE.home > hole.z + hole.sink.radius + 5)
  const { MAINS_HOLE: [x0, z0, x1, z1] } = await import('../src/calc/plates.ts')
  const { JOIN } = await import('../src/calc/mains.ts')
  check('trou des câbles 230 V : au plus juste, mais la fiche de la multiprise y passe', [x1 - x0, z1 - z0].every((w) => w >= 2 * JOIN.radius + 3 && w <= 2 * JOIN.radius + 6))
  check('crochets : chaque long câble est tenu', !free.length, free.map((w) => w.label).join(', '))
}
{
  // réglé à la main dans la Simulation : il descend jusqu'au bout, et la plaque se pose
  machine.move(0, 40)
  machine.slide('protecteur', BLOCKS.protecteur.min)
  machine.group.updateMatrixWorld(true)
  const plate = new THREE.Box3().setFromObject(goods.find((o) => o.userData.unit.label.startsWith('Plaque de zéro')))
  check('protecteur baissé à fond : la plaque touche la table, et rien ne le refuse', near(plate.min.y, 0, 0.01) && !refusal({ height: 0, fence: 40 }, BLOCKS.protecteur.min) && refusal({ height: 0.5, fence: 40 }, BLOCKS.protecteur.min) !== '', plate.min.y)
  machine.slide('protecteur', 0)
}
// ---- zéro : le fil noir pend sous la table, sa pince couchée au bord du trou ----
{
  const { STORED } = await import('../src/zero.ts')
  const behind = Math.min(...PLATES.filter((p) => p.group === 'butee').map((p) => boxes.get(p).min.z)) - FENCE.home
  check('zéro : le trou du fil noir est derrière la butée, même reculée à fond, et la pince n’y passe pas', GROUND[1] + 8 < behind && GROUND[2] < 2, `${GROUND[1]} pour ${behind}`)
  check('zéro : le fil noir pend sans toucher l’établi', Math.min(...STORED.black.map((p) => p[1])) > BENCH + 40)
}

// ---- plaque et pince de zéro, en place ----
{
  const { SHOWN_AT } = await import('../src/zero.ts')
  machine.zero(true)
  machine.move(0, SHOWN_AT)
  machine.group.updateMatrixWorld(true)
  const of = (name) => new THREE.Box3().setFromObject(machine.used.children.find((o) => o.userData.unit?.label.startsWith(name) || o.children[0]?.userData.unit?.label.startsWith(name)))
  const plate = new THREE.Box3().setFromObject(machine.group.children[1].children.find((o) => o.userData.guard !== undefined))
  const [clip, ground] = [ of('Pince crocodile : fil bleu'), of('Pince crocodile : fil noir')]
  check('zéro : la plaque touche la pointe de la fraise, la pince tient sa queue', near(plate.min.y, 0, 0.01) && plate.min.z < -INSERT.hole && plate.max.z > INSERT.hole && clip.max.y < -20 && clip.min.y > -STICK && clip.containsPoint(v.set(0, (clip.min.y + clip.max.y) / 2, 0)), `${plate.min.y} ; ${clip.min.y} à ${clip.max.y}`)
  const knob = BOLTS.find((b) => b.use === 'Protecteur')
  check('zéro : la vis de la pince est à plus de 35 mm des molettes', Math.abs(knob.at[0]) - 16 - Math.abs(ZERO.x) > 35)
  check('zéro : l’autre pince tient le bout de la vis de la plaque', ground.containsPoint(v.set(ZERO.x, 20, ZERO.deep - SHOWN_AT)) && ground.min.y > PLY + GAUGE.plate + 2.9, `${ground.min.toArray()} ; ${ground.max.toArray()}`)
  check('zéro : la plaque dépasse du bois de 3 mm : elle touche la tige la première, même un peu penchée', near(GAUGE.edge - GUARD_DEEP, GAUGE.out) && GAUGE.half === GUARD_HALF && GUARD_HALF <= 75 && near(plate.max.z + SHOWN_AT, GAUGE.edge, 0.01))
  const inside = new Set()
  machine.used.traverse((o) => {
    if (!o.isMesh) return
    const pos = o.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      for (const p of PLATES) {
        const s = shift(p.group, [0, SHOWN_AT])
        if (p.part === 'protecteur') s[1] += BLOCKS.protecteur.min
        if (inPlate(p, v.x - s[0], v.y - s[1], v.z - s[2])) inside.add(`${o.userData.unit.label} dans ${p.label} en ${v.toArray().map(Math.round)}`)
      }
    }
  })
  check('zéro : en place, rien ne traverse le bois', !inside.size, [...inside].slice(0, 8).join('\n      '))
  machine.move(10, SHOWN_AT)
  check('zéro : se range dès que la fraise bouge', !machine.used.visible)
  machine.zero(false)
}
// ---- râtelier ----
check('râtelier : 12 fraises, au moins 3 mm entre deux', CUTTERS.length === 12 && CUTTERS.every((a, i) => CUTTERS.slice(i + 1).every((b) => Math.hypot(a.x - b.x, a.z - b.z) >= (a.diameter + b.diameter) / 2 + 3)))
check('râtelier : entre les côtés, et milieu libre pour passer l’affleureuse', CUTTERS.every((c) => Math.abs(c.x) + c.diameter / 2 < CASE.side - 2 * PLY) && 2 * RACK.x[0] > ROUTER.body + 60)

// ---- téléphone ----
{
  const { PHONE } = await import('../src/calc/layout.ts')
  const frames = PLATES.filter((p) => p.part === 'telephone')
  const frame = { outline: frames.flatMap((p) => p.outline) }
  const wood = (u, w) => frames.some((p) => solidAt(p, u, w))
  const z = (Math.min(...frame.outline.map((q) => q[1])) + Math.max(...frame.outline.map((q) => q[1]))) / 2
  const free = (l, w) => Array.from({ length: 41 }, (_, i) => i / 20 - 1).every((k) => [-1, 1].every((e) => !wood((k * l) / 2, z + (e * w) / 2) && !wood((e * l) / 2, z + (k * w) / 2)))
  check('téléphone : rien ne gêne les boutons, derrière', Array.from({ length: 131 }, (_, i) => i - 65).every((x) => !wood(x, z - PHONE.width / 2 - 1)))
  check('téléphone : son cadre est à sa taille exacte', free(PHONE.length - 0.1, PHONE.width - 0.1) && !free(PHONE.length + 0.1, PHONE.width - 0.1) && !free(PHONE.length - 0.1, PHONE.width + 0.1))
  const top = (part) => Math.max(...PLATES.filter((p) => p.part === part && (part !== 'butee' || /^Face/.test(p.label))).map((p) => boxes.get(p).max.y))
  check('téléphone : le dessus de son cadre est au ras du haut de la butée', Math.abs(top('telephone') - top('butee')) < 0.01, `${top('telephone')} et ${top('butee')}`)
}

// ---- réglages ----
const s = (o) => solve({ job: 'feuillure', bit: 12, stick: STICK, height: 6.5, distance: 8, ...o })
check('feuillure : la fraise dépasse de la butée de la largeur voulue', near(s({}).fence + 6, 8) && s({}).passes.join() === '3,6,6.5')
check('rainure : bord proche à la bonne distance', near(s({ job: 'rainure', distance: 25 }).fence - 6, 25))
check('fraise sortie plus court : le chariot compense', near(s({ stick: 30 }).height, 6.5 + STICK - 30))
check('réglages impossibles refusés', [{ height: 60 }, { distance: 200 }, { bit: 40 }, { bit: 26 }, { height: NaN }, { distance: -1 }, { bit: NaN }, { stick: NaN }, { distance: NaN }].every((o) => s(o).errors.length))
check('butée : la fraise ne touche pas le bord de son ouverture', s({ height: 24 }).errors.length === 0 && s({ height: 25 }).errors.length > 0 && s({ height: 25, job: 'rainure', distance: 25 }).errors.length === 0)
const under = Math.min(...PLATES.filter((p) => p.part === 'protecteur').map((p) => boxes.get(p).min.y))
{
  // de partout vers partout, par pas de 5 et 10 mm : aucune position du trajet n'est interdite
  const all = []
  for (let height = LIFT.home; height <= LIFT.max; height += 6.1) for (let fence = FENCE.min; fence <= FENCE.home; fence += 12) all.push(clampPose({ height, fence }))
  const free = all.filter((p) => !refusal(p))
  const bad = new Set()
  for (const from of free) for (const to of free) {
    let now = from
    for (const goal of route(from, to)) for (let i = 0; i < 400 && (now.height !== goal.height || now.fence !== goal.fence); i++) {
      now = step(now, goal, 0.1)
      if (refusal(now)) bad.add(`${JSON.stringify(from)} vers ${JSON.stringify(to)}`)
    }
    if (now.height !== to.height || now.fence !== to.fence) bad.add(`n’arrive pas : ${JSON.stringify(to)}`)
  }
  check('simulation : aucun bouton ne fait toucher la butée', !bad.size && !refusal(REST) && !refusal(CHANGE), [...bad].slice(0, 4).join(' ; '))
  check('simulation : la fraise ne touche jamais le protecteur', all.every((p) => refusal(p) || p.height < under - 2 || p.fence > boxes.get(PLATES.find((q) => q.label === 'Protecteur, tablette')).max.z + 15), `dessous à ${under}`)
}
{
  // protecteur et cales : leurs vis restent dans les fentes, et la 3D les déplace avec leurs boulons
  const held = BOLTS.filter((b) => ['Protecteur', 'Cales de côté'].includes(b.use))
  const faces = PLATES.filter((p) => p.label.startsWith('Face de la butée'))
  const free = (x, y) => [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].every(([a, b]) => faces.every((p) => !solidAt(p, x + a, y + b)))
  // tête à six pans, angles dans le sens de la rainure : rayon dans la direction `a`, compté depuis x
  const hex = (a) => 5 / Math.cos((((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6 - (Math.PI / 6) * Math.sign(((((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6) || 1))
  {
    const bad = new Set()
    for (const b of BOLTS.filter((v) => v.into === 'molette')) {
      const { min, max } = BLOCKS[b.use === 'Protecteur' ? 'protecteur' : 'presseurs']
      const woods = PLATES.filter((p) => p.label.startsWith('Face de la butée'))
      const hits = (move, turn) => Array.from({ length: 72 }, (_, i) => (i * Math.PI) / 36).filter((a) => {
        const [across, down] = [hex(a) * Math.cos(a + turn), hex(a) * Math.sin(a + turn)]
        const q = [b.at[0] + across, b.at[1] + move + down, b.at[2] - 2]
        return woods.some((p) => inPlate(p, ...q))
      }).length
      for (let move = min; move <= max; move++) {
        if (hits(move, 0)) bad.add(`${b.use} : la tête touche à ${move}`)
        if (!hits(move, Math.PI / 12) || !hits(move, -Math.PI / 12)) bad.add(`${b.use} : la tête tourne à ${move}`)
      }
    }
    {
      const { LOCK } = await import('../src/calc/plates.ts')
      const locks = BOLTS.filter((b) => b.into === 'griffes')
      // pied : rondelle de 1,6 et tête de 4, sous le filet ; collerette de l'écrou à 9,5 mm de la table
      check('blocage de la butée : desserré, le pied ne touche ni la table ni l’écrou ; serré, la molette reste loin du bois', locks.length === 2 && locks.every((b) => near(b.at[1] - 5.6, LOCK.up)) && LOCK.up >= 1.5 && LOCK.up + 5.6 < 9.5 && 5.6 + 24 - 5 - 21 >= 3 && LOCK.flange > 6)
      check('blocage de la butée : le pied reste sur le plateau, loin de ses trous, dans toute la course', [FENCE.min, FENCE.max, FENCE.home].every((d) => [-1, 1].every((s) => Array.from({ length: 12 }, (_, i) => i * Math.PI / 6 + 0.1).every((a) => PLATES.some((p) => p.label.startsWith('Plateau, dessus') && inPlate(p, s * LOCK.x + 6 * Math.cos(a), -1, LOCK.z - d + 6 * Math.sin(a)))))))
    }
    {
      const feet = () => machine.group.children.flatMap((g) => g.children).filter((o) => o.userData.bolt?.into === 'griffes').map((o) => new THREE.Box3().setFromObject(o).min.y)
      const [up, down] = [false, true].map((on) => { machine.lock(on); machine.group.updateMatrixWorld(true); return feet() })
      machine.lock(false)
      check('blocage de la butée : le pied se pose pile sur le plateau, et remonte de 2 mm', up.length === 2 && up.every((y) => near(y, 2, 0.01)) && down.every((y) => near(y, 0, 0.01)), `${up} ; ${down}`)
    }
    check('réglages à la main : les têtes coulissent dans leur rainure sans pouvoir tourner', !bad.size, [...bad].slice(0, 6).join('\n      '))
    check('réglages à la main : le bout des vis dépasse de 7 mm au plus', BOLTS.every((b) => b.into !== 'molette' || b.length - b.grip - 13 <= 7))
  }
  const along = (b, from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i).every((k) => free(b.at[0], b.at[1] + k))
  check('protecteur et cales : vis dans leurs fentes, en bas comme en haut', held.length === 4 && held.every((b) => { const { min, max } = BLOCKS[b.use === 'Protecteur' ? 'protecteur' : 'presseurs']; return along(b, min, max) }))
  {
    // la tige, puis la tête derrière, montent tout droit hors de la butée et par les encoches du support du téléphone
    const stuck = new Set()
    const fixed = PLATES.filter((p) => p.group === 'butee' && !['protecteur', 'presseurs'].includes(p.part))
    for (const b of held) for (let up = 0; up < 110; up++) for (let z = -PLY - 4; z < 0; z += 0.4) for (let a = 0; a < 12; a++) {
      const r = z < -PLY ? hex((a * Math.PI) / 6) : 3
      const [x, y] = [b.at[0] + r * Math.cos((a * Math.PI) / 6), b.at[1] + up + r * Math.sin((a * Math.PI) / 6)]
      for (const p of fixed) if (inPlate(p, x, y, z)) stuck.add(`${b.use} : ${p.label}`)
    }
    check('protecteur et cales : s’enlèvent par le haut, boulons compris', !stuck.size, [...stuck].join(', '))
  }
  const low = (id) => Math.min(...machine.meshesOf(id).map((m) => new THREE.Box3().setFromObject(m).min.y))
  const before = ['protecteur', 'presseurs', 'pieds'].map(low)
  machine.slide('protecteur', BLOCKS.protecteur.min)
  machine.slide('presseurs', BLOCKS.presseurs.max)
  machine.stand(FEET.most)
  machine.group.updateMatrixWorld(true)
  const after = ['protecteur', 'presseurs', 'pieds'].map(low)
  check('simulation : protecteur, cales et pieds bougent de ce qui est demandé, sans toucher la table', near(after[0] - before[0], BLOCKS.protecteur.min, 0.01) && near(after[1] - before[1], BLOCKS.presseurs.max, 0.01) && near(after[2] - before[2], FEET.rise - FEET.most, 0.01) && after[0] > -0.01, `${before} ; ${after}`)
  machine.slide('presseurs', BLOCKS.presseurs.min)
  machine.group.updateMatrixWorld(true)
  check('protecteur : descend jusqu’à la table, pas plus bas', near(after[0], 0, 0.01), `${after[0]}`)
  check('cales de côté : descendent jusqu’à la table, pas plus bas', near(low('presseurs'), 0, 0.01), low('presseurs'))
  machine.slide('protecteur', 0)
  machine.slide('presseurs', 0)
  machine.stand(FEET.rise)
  check('simulation : protecteur remonté, la fraise peut monter d’autant', !refusal({ height: RULE.low + 10, fence: 40 }, 10) && refusal({ height: RULE.low + 11, fence: 40 }, 10) && refusal({ height: 5, fence: 40 }, -15))
}
check('commande', command(2, 3) === 'G21 G90 G0 X2 Z3')

// ---- découpe ----
{
  const { pieces, count } = layOut()
  const near4 = (a, b) => a.x < b.x + b.width + SHEET.gap - 1e-6 && b.x < a.x + a.width + SHEET.gap - 1e-6 && a.y < b.y + b.height + SHEET.gap - 1e-6 && b.y < a.y + a.height + SHEET.gap - 1e-6
  const over = pieces.some((a, i) => pieces.slice(i + 1).some((b) => a.board === b.board && a.piece === b.piece && near4(a, b)))
  check(`découpe : chaque pièce une fois, sans se toucher, sur ${count} planches`, pieces.length === PLATES.length && new Set(pieces.map((p) => p.plate)).size === PLATES.length && !over)
  check(`découpe : quatre morceaux par planche de ${BOARD.width} × ${BOARD.height}, trait compris, qui entrent dans la machine`, PIECES.every((p) => p.width <= SHEET.width && p.height <= SHEET.height && p.x + p.width <= BOARD.width && p.y + p.height <= BOARD.height) && near(PIECES[3].x - PIECES[0].width, BOARD.kerf) && near(PIECES[3].y - PIECES[0].height, BOARD.kerf))
  check(`découpe : tout tient dans son morceau, marge de ${SHEET.margin}`, pieces.every(({ outline, piece }) => outline.every(([x, y]) => x >= SHEET.margin - 1e-6 && y >= SHEET.margin - 1e-6 && x <= PIECES[piece].width - SHEET.margin + 1e-6 && y <= PIECES[piece].height - SHEET.margin + 1e-6)))
  const turned = (line) => Math.sign(line.reduce((sum, [x, y], i) => { const [u, v] = line[(i + 1) % line.length]; return sum + x * v - u * y }, 0))
  check('découpe : aucune pièce en miroir', pieces.every((p) => turned(p.outline) === -turned(p.plate.outline)))
  check('planches : le plan a toutes les pièces', Array.from({ length: count }, (_, b) => boardSvg(b).split('<title>').length - 1).reduce((a, b) => a + b, 0) === PLATES.length)
  check('découpe : la page Achats donne le bon nombre de planches', readFileSync(new URL('../docs/achats.md', import.meta.url), 'utf8').includes(`plan en remplit **${count}**`))
}
// ---- fichier pour le projet CNC ----
{
  const panels = cncPanels()
  // chaque planche, tournée comme le fait le projet CNC, retombe dans la boîte de la même sur la table
  const off = panels.filter((p, i) => {
    const want = boxes.get(PLATES[i])
    const [us, vs] = [0, 1].map((k) => p.outer.map((q) => q[k]))
    const size = new THREE.Vector3(Math.max(...us) - Math.min(...us), Math.max(...vs) - Math.min(...vs), p.thickness)
    const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(p.rotation ?? [0, 0, 0]).map((a) => (a * Math.PI) / 180), 'XYZ'))
    const box = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(), size).applyMatrix4(turn).translate(new THREE.Vector3(...p.position))
    return box.min.distanceTo(want.min) > 0.01 + 2 * RING_EXTRA * (PLATES[i].part === 'anneau') || box.max.distanceTo(want.max) > 0.01 + 2 * RING_EXTRA * (PLATES[i].part === 'anneau')
  })
  check(`fichier CNC : ${panels.length} pièces de bois, chacune à sa place`, panels.length === PLATES.length && !off.length, off.length)
  // un coin repéré de chaque planche, remis dans la table par la même rotation : ni miroir, ni quart de tour en trop
  const wrong = panels.filter((p, i) => {
    const mid = [0, 1].map((k) => { const l = p.outer.map((q) => q[k]); return (Math.min(...l) + Math.max(...l)) / 2 })
    const turn = new THREE.Euler(...(p.rotation ?? [0, 0, 0]).map((a) => (a * Math.PI) / 180), 'XYZ')
    return p.outer.some(([a, b]) => {
      const q = new THREE.Vector3(a - mid[0], mid[1] - b, 0).applyEuler(turn).add(new THREE.Vector3(...p.position))
      const [u, v] = toPlate(PLATES[i].plane, q.x, q.y, q.z)
      return !PLATES[i].outline.some(([c, d]) => Math.hypot(u - c, v - d) < 0.01) && PLATES[i].part !== 'anneau'
    })
  })
  check('fichier CNC : aucune pièce en miroir', !wrong.length, wrong.length)
  const size = (p) => [0, 1].map((k) => Math.max(...p.outer.map((q) => q[k])) - Math.min(...p.outer.map((q) => q[k]))).sort((a, b) => b - a)
  check('fichier CNC : chaque pièce tient sur la machine, marge de 5', panels.every((p) => size(p)[0] <= 390.001 && size(p)[1] <= 310.001))
  check('fichier CNC : chaque pièce a un nom à graver, écrit sur le plan', PLATES.every((p) => /^[PBCHG]-\d\d$/.test(nameOf(p))) && Array.from({ length: layOut().count }, (_, b) => boardSvg(b)).join('').includes('P-01 Plateau'))
}
{
  // les noms gravés sont ceux du plan, dessiné pour du 10 mm, quelle que soit l'épaisseur donnée à l'export
  const at = (t) => execFileSync(process.execPath, ['--input-type=module', '-e', `globalThis.plywood = ${t}
const { nameOf } = await import('${new URL('../src/calc/cut.ts', import.meta.url)}')
const { PLATES } = await import('${new URL('../src/calc/plates.ts', import.meta.url)}')
console.log(PLATES.map(nameOf).join())`], { encoding: 'utf8' }).trim()
  const [thin, real, thick] = [9.5, 10, 10.3].map(at)
  check('fichier CNC : mêmes noms de 9,5 à 10,3 mm', real.length > 500 && thin === real && thick === real)
}
// ---- grandes planches : deux couches goujonnées ----
{
  const through = (d, p) => p.plane === d.plane && p.group === d.group && p.from > d.from - 0.1 && p.from + p.t < d.from + d.length + 0.1 && p.round.some(([u, v, r]) => u === d.u && v === d.v && r === DOWEL.radius)
  const crossed = DOWELS.map((d) => PLATES.filter((p) => through(d, p)))
  check(`${DOWELS.length} goujons : chacun traverse toutes ses couches`, crossed.every((l, i) => l.length === DOWELS[i].length / PLY))
  check('enrouleur : un goujon au centre, le dos n’est pas percé', DOWELS.filter((d) => d.part === 'enrouleur').length === 1 && PLATES.filter((p) => p.label.startsWith('Dos, ') && solidAt(p, REEL.x, REEL.y)).length === 2)
  const thin = DOWELS.filter((d, i) => crossed[i].some((p) => Array.from({ length: 24 }, (_, k) => (k * Math.PI) / 12).some((a) => !solidAt(p, d.u + 7 * Math.cos(a), d.v + 7 * Math.sin(a)))))
  check('goujons : au moins 3 mm de bois autour', !thin.length, thin.map((d) => `${d.part} ${d.u}, ${d.v}`).join(' ; '))
  const parts = PLATES.filter((p) => / \d$/.test(p.label) && !/^(Râtelier|Collier|Plateau)/.test(p.label))
  const few = parts.filter((p) => crossed.filter((l) => l.includes(p)).length < 2)
  check(`${parts.length} morceaux : au moins deux goujons chacun`, parts.length > 30 && !few.length, few.map((p) => p.label).join(', '))
  // deux morceaux voisins d'une couche sont pontés par un même morceau de l'autre, goujonné des deux côtés du joint
  const linked = (a, b) => crossed.some((l) => l.includes(a) && l.includes(b))
  const open = []
  parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
    if (a.from !== b.from || a.plane !== b.plane || a.label.replace(/ \d$/, '') !== b.label.replace(/ \d$/, '') || !touches(a, b)) return
    if (!parts.some((c) => linked(a, c) && linked(b, c))) open.push(`${a.label} | ${b.label}`)
  }))
  // plateau, sans goujon : sous chaque joint, un même morceau de l'autre couche dépasse des deux côtés
  const LAP = 40
  const tops = PLATES.filter((p) => p.part === 'table')
  const rect = (p) => [0, 1].map((k) => [Math.min(...p.outline.map((q) => q[k])), Math.max(...p.outline.map((q) => q[k]))])
  const holds = (p, q) => rect(p).every(([a, b], k) => q[k] >= a && q[k] <= b)
  let seams = 0
  tops.forEach((a, i) => tops.slice(i + 1).forEach((b) => {
    if (a.from !== b.from) return
    const [ra, rb] = [rect(a), rect(b)]
    for (const k of [0, 1]) {
      const at = [ra[k][1], ra[k][0]].find((v, n) => near(v, rb[k][n]))
      const [low, high] = [Math.max(ra[1 - k][0], rb[1 - k][0]), Math.min(ra[1 - k][1], rb[1 - k][1])]
      if (at === undefined || high - low < 1) continue
      seams++
      for (let n = 1; n < 20; n++) {
        const w = low + ((high - low) * n) / 20
        const pts = [-LAP, LAP].map((d) => (k ? [w, at + d] : [at + d, w]))
        if (!tops.some((c) => c.from !== a.from && pts.every((q) => holds(c, q)))) return void open.push(`${a.label} | ${b.label}`)
      }
    }
  }))
  check(`plateau : ${tops.length} morceaux sans goujon`, tops.length === 9 && seams >= 9 && !DOWELS.some((d) => d.part === 'table'), `${tops.length}, ${seams} joints`)
  check('joints : décalés, chacun ponté par l’autre couche', !open.length, open.join(', '))
}
{
  const front = PLATES.filter((p) => p.label.startsWith('Face de la butée, devant'))
  const pegs = DOWELS.filter((d) => d.part === 'butee' && d.plane === 'xy')
  const others = PLATES.filter((p) => p.group === 'butee' && !front.includes(p) && !['protecteur', 'presseurs'].includes(p.part))
  const box = (p) => boxes.get(p)
  check('butée : devant lisse, cinq goujons en haut, aucun tenon', front.length === 2 && pegs.length === 5 && pegs.every((d) => d.v >= 75) && others.every((p) => box(p).max.z <= -PLY + 0.01 || box(p).max.y <= 1.01 || p.part === 'bras'), others.filter((p) => box(p).max.z > -PLY + 0.01).map((p) => p.label).join(', '))
  const arm = PLATES.filter((p) => p.label.startsWith('Bras'))
  check('butée : la couche de devant couvre le bout des bras', arm.length === 2 && arm.every((p) => !solidAt(p, -PLY / 2, 45) && solidAt(p, -PLY - 5, 10)))
}
{
  // tour mesuré à 2 mm près : l'affleureuse entre toujours, et la fente la serre toujours
  const [small, big] = [205 - 2, 205 + 2].map((c) => c / Math.PI)
  const { diameter, slit } = COLLAR_HOLE
  check('collier : le serrage rattrape l’erreur de mesure', diameter > big && diameter - slit / Math.PI < small && Math.abs(ROUTER.grip - 205 / Math.PI) < 0.1, `${small.toFixed(1)} à ${big.toFixed(1)}`)
  const layers = PLATES.filter((p) => p.part === 'collier' && p.plane === 'xz')
  const rim = -STICK - ROUTER.collet
  check('collier : ses quatre couches sont sur la partie droite du corps', layers.length === 4 && Math.max(...layers.map((p) => p.from + p.t)) <= rim && Math.min(...layers.map((p) => p.from)) >= rim - ROUTER.gripLength, `${rim}`)
}
check('montage : autant de goujons que sur le modèle', read('../docs/montage.md').includes(`${DOWELS.length} goujons`))
check(`planches : toutes en ${PLY} mm`, PLATES.every((p) => p.t === PLY))
// une fente au ras du bord est une encoche : à dessiner dans le contour, sinon la 3D scintille et la fraise coupe à côté
const rim = PLATES.filter((p) => p.slots.some((h) => h.some(([u, v]) => p.outline.some(([a, b], i) => {
  const [c, d] = p.outline[(i + 1) % p.outline.length]
  const t = Math.max(0, Math.min(1, ((u - a) * (c - a) + (v - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)))
  return Math.hypot(u - a - t * (c - a), v - b - t * (d - b)) < 0.5
}))))
check('planches : aucune fente au ras du bord', !rim.length, rim.map((p) => p.label).join(', '))
check('planches : aucune paroi sans épaisseur', PLATES.every((p) => [p.outline, ...p.slots].every((l) => spike(l) < 0)), PLATES.filter((p) => [p.outline, ...p.slots].some((l) => spike(l) >= 0)).map((p) => p.label).join(', '))
check('planches : pas de surface nulle', PLATES.every((p) => area(p) > 200))

// ---- fichier et textes ----
const yaml = read('../firmware/config.yaml')
const axis = (name) => yaml.split(new RegExp(`\\n  ${name}:\\n`))[1].split(/\n  \w:\n|\n\w/)[0]
const value = (t, k) => Number(t.match(new RegExp(`${k}: ([-\\d.]+)`))?.[1])
const [ax, az] = [axis('x'), axis('z')]
check('FluidNC : pas, vitesses et courses suivent les cotes', value(ax, 'steps_per_mm') === STEPS_PER_MM && value(az, 'steps_per_mm') === STEPS_PER_MM && value(ax, 'max_rate_mm_per_min') === SPEED.fence && value(az, 'max_rate_mm_per_min') === SPEED.height && value(ax, 'mpos_mm') === FENCE.home && near(value(ax, 'max_travel_mm'), FENCE.home - FENCE.min) && value(az, 'mpos_mm') === LIFT.home && near(value(az, 'max_travel_mm'), LIFT.max - LIFT.home))
const pins = [...yaml.matchAll(/(?:gpio|I2SO)\.\d+/g)].map((m) => m[0])
check('FluidNC : aucune broche en double', new Set(pins).size === pins.length)
check('FluidNC : aucun démarrage de l’affleureuse', !/spindle|relay/i.test(yaml))
const docs = Object.fromEntries(['achats', 'cablage', 'calculs', 'logiciel', 'montage'].map((n) => [n, read(`../docs/${n}.md`)]))
const rows = [...docs.achats.matchAll(/<summary class="buy"><b>(.*?)<\/b>.*?<span>([\d,]+) €<small>/g)].map((m) => [m[1].replace(/^\d+\. /, ''), Number(m[2].replace(',', '.'))])
const total = rows.reduce((n, r) => n + r[1], 0).toFixed(2).replace('.', ',')
check('achats : une seule liste, numérotée sans trou', [...docs.achats.matchAll(/<summary class="buy"><b>(\d+)\. /g)].every((m, i) => Number(m[1]) === i + 1) && !/^\| \d|^## /m.test(docs.achats))
check('achats : total juste', docs.achats.includes(`**${total} €**`), total)
const asins = [...docs.achats.matchAll(/summary.*?dp\/(\w+)/g)].map((m) => m[1])
check('achats : aucun produit en double', new Set(asins).size === asins.length)
for (const { name, count } of boltCounts()) check(`achats : vis ${name}, ${count}`, docs.achats.includes(`${name.replace(/ (cylindrique|six pans)/, '')} (${count})`), `« ${name.replace(/ (cylindrique|six pans)/, '')} (${count}) » absent`)
check('textes : sécurité et mesures à prendre', docs.montage.includes('Débranche') && docs.logiciel.includes('fraise arrêtée') && docs.achats.includes('Mesure'))
check('textes : les dangers restent en rouge', [['logiciel', 'Ne règle que fraise arrêtée'], ['logiciel', 'Elle ne sait pas si la fraise tourne'], ['logiciel', 'n\'est un arrêt d\'urgence']].every(([n, t]) => read(`../docs/${n}.md`).split('\n').some((l) => l.startsWith('> ') && l.includes(t))))
check('textes : la fraise ne tourne jamais contre la plaque', docs.montage.includes('ne doit jamais toucher la plaque en tournant'))
check('textes : fraises de 25 mm au plus', docs.logiciel.includes(`${ROUTER.maxBit} mm`))
check('textes : arrêt d’urgence, multiprise et pieds achetés et branchés', ['Arrêt d’urgence', 'Multiprise', 'Pieds réglables'].every((n) => rows.some((r) => r[0].startsWith(n))) && /mur.*arrêt d’urgence.*multiprise/i.test(docs.cablage))
check('câblage : chaque broche du fichier', ['gpio.36', 'gpio.35', 'gpio.34', 'gpio.22', 'gpio.4'].every((p) => docs.cablage.includes(p)))
check('bas du caisson à hauteur prévue', near(Math.min(...PLATES.filter((p) => p.part === 'caisson').map((p) => boxes.get(p).min.y)), TABLE.floor))
// ---- fiche d'une pièce : ses liens tombent sur une vraie ligne d'achat ----
{
  const { buyTitles, buyTrouble } = await import('#lib/ui')
  const { RULES } = await import('../src/calc/buys.ts')
  const pieces = []
  machine.group.traverse((o) => o.isMesh && o.userData.part && pieces.push({ part: o.userData.part.id, label: o.userData.unit.label }))
  const wrong = buyTrouble(RULES, buyTitles(docs.achats), pieces)
  check('achats : chaque pièce mène à sa ligne', !wrong.length, wrong.slice(0, 6).join(' ; '))
}
if (bad) {
  console.error(`\nTable d'affleureuse : ${bad} erreur(s).`)
  process.exit(1)
}
console.log("\nTable d'affleureuse : tout est bon.")
