/** Une coupe à la scie circulaire sur le chevron d'appui : tout ce qui ne va pas, d'après le dessin. Rien n'a été essayé en vrai. */
import * as THREE from 'three'
import { CIRCULAR, fromGuide, GUIDE, guideBox, guideClamps, guideEnd, CUT_LONG, runAt, SLED } from '../src/calc/guide.ts'
import { PANEL, PROP } from '../src/calc/layout.ts'
import { CLAMP } from '../src/calc/outrigger.ts'
import { PLANK, plankBox, propBeam, propClamps, propRisers, riserClamps } from '../src/calc/props.ts'
import { createClamp } from '../src/outrigger.ts'

const near = (a, b) => Math.abs(a - b) < 1e-6
/** Deux nuages de points à moins de 6 mm l'un de l'autre : rangés par cases de 6 mm, seules les voisines sont comparées. */
const touch = (a, b) => {
  const reach = 6
  const box = (c) => [0, 1, 2].map((i) => c.reduce(([n, m], p) => [Math.min(n, p[i]), Math.max(m, p[i])], [Infinity, -Infinity]))
  const [p, q] = [box(a), box(b)]
  if (p.some(([n, m], i) => n > q[i][1] + reach || m < q[i][0] - reach)) return false
  const cells = new Map()
  const at = (v) => v.map((n) => Math.floor(n / reach))
  for (const v of a) {
    const key = at(v).join()
    if (cells.has(key)) cells.get(key).push(v)
    else cells.set(key, [v])
  }
  const steps = [-1, 0, 1]
  return b.some((v) => {
    const [x, y, z] = at(v)
    return steps.some((i) => steps.some((j) => steps.some((k) => cells.get(`${x + i},${y + j},${z + k}`)?.some((u) => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]) < reach))))
  })
}
export const sawCut = (l, trial) => {
  const wrong = new Set()
  const [plank, guide, end, near0] = [plankBox(l, trial), guideBox(), guideEnd(trial), trial.riser]
  // le patin entier sur le guide avant d'entrer dans le bois, et encore à moitié dans sa rainure à la fin
  const angle = (trial.turn * Math.PI) / 180
  const edge = trial.wide / 2 / Math.cos(angle)
  const chord = Math.sqrt(CIRCULAR.radius ** 2 - (CIRCULAR.radius - GUIDE.beyond) ** 2)
  if (GUIDE.park + SLED.long / 2 > GUIDE.to || GUIDE.park - CIRCULAR.radius < edge) wrong.add('guide trop court au départ')
  if (end + chord > -edge || end + SLED.long / 2 - GUIDE.from < SLED.long / 2) wrong.add('guide trop court à la fin')
  // la lame, sur toute la coupe : 3 cm au moins de chaque rehausseur et du chevron, 5 cm de la table
  const beam = propBeam(l)
  for (let s = end - chord; s <= GUIDE.park + chord; s += 2) {
    const [x, , z] = fromGuide(l, [s, 0, 0], trial)
    for (const q of propRisers(l, trial)) if (x > q.from[0] - 30 && x < q.to[0] + 30 && z > q.from[2] - 30 && z < q.to[2] + 30) wrong.add('la lame passe au-dessus d’un rehausseur')
    if (z < 50) wrong.add('la lame arrive sur la table')
  }
  if (-GUIDE.beyond - 30 < beam.to[1]) wrong.add('la lame touche le chevron')
  // le morceau de devant, coupé : son milieu entre les deux rehausseurs, et au-dessus d'eux
  {
    let [area, mx, mz] = [0, 0, 0]
    for (let x = -trial.wide / 2 + 5; x < trial.wide / 2; x += 10) { const a = trial.at + x * Math.tan(angle); const d = plank.to[2] - a; area += d; mx += d * x; mz += d * (a + d / 2) }
    const at = mz / area
    if (at < near0 + 60 || at > PROP.risers[1] - 60 || Math.abs(mx / area) > PROP.bar / 2 - 100) wrong.add(`le morceau de devant bascule : ${Math.round(at)}`)
  }
  // les serre-joints : bras sur le guide et sous la planche ; rien ne les touche, ni le bois, ni la scie tout le long de sa course, ni ceux de la table
  const inside = (v, b, d = 0.2) => v.every((n, i) => n > b.from[i] + d && n < b.to[i] - d)
  const cos = Math.cos(angle)
  const toGuide = ([x, y, z]) => { const [a, b] = [x - l.prop, z - trial.at]; return [a * cos + b * Math.sin(angle), y - plank.to[1], -a * Math.sin(angle) + b * cos] }
  const low = PANEL + SLED.plate
  /** Ce que la scie balaie : semelle, patin et griffes, moteur et poignée. */
  const swept = [
    { name: 'semelle', from: [end - 150, low, -CIRCULAR.other], to: [GUIDE.park + 150, low + 30, CIRCULAR.sole] },
    { name: 'patin', from: [end - 200, PANEL, SLED.from], to: [GUIDE.park + 200, low + 50, SLED.to] },
    { name: 'moteur', from: [end - 130, low + 20, -52], to: [GUIDE.park + 135, 330, 200] },
    // dessous : la lame, avec 1 cm autour
    { name: 'lame', from: [end - chord - 10, -PLANK.thick - GUIDE.beyond - 10, -12], to: [GUIDE.park + chord + 10, 0, 12] },
  ]
  const shapes = (list) => list.map(({ at, turn, top: high, low: under }) => {
    const all = new THREE.Group().add(...Object.values(createClamp(0, high, under)))
    all.position.set(...at)
    all.rotation.y = turn
    return { high, under, put: (x, y, z) => new THREE.Vector3(x, y, z).applyEuler(all.rotation).add(all.position).toArray() }
  })
  // les deux derniers tiennent la planche sur le rehausseur du bout
  const [mine, table] = [shapes([...guideClamps(l, trial), ...riserClamps(l, trial)]), shapes(propClamps(l, trial))]
  const cloud = ({ high, under, put }) => {
    const [w, d] = CLAMP.bar
    const out = []
    for (const [a, b] of [[[-w / 2, under - 210, 5], [w / 2, high + 30, 5 + d]], [[-12, high, 5 - CLAMP.throat], [12, high + 12, 5]], [[-11, high + 8, -35], [11, high + 50, 29]], [[-12, under - 12, 5 - CLAMP.throat], [12, under, 5]], [[-12, under - 105, 1], [12, under - 4, 117]]]) {
      for (let i = 0; i <= 6; i++) for (let j = 0; j <= 24; j++) for (let k = 0; k <= 24; k++) out.push(put(...[i / 6, j / 24, k / 24].map((t, n) => a[n] + (b[n] - a[n]) * t)))
    }
    return out
  }
  const clouds = [...mine, ...table].map(cloud)
  clouds.forEach((points, n) => {
    for (const v of points) {
      const own = toGuide(v)
      for (const q of swept) if (inside(own, q)) wrong.add(`serre-joint ${n} dans le passage : ${q.name}`)
      if (inside(own, guide)) wrong.add(`serre-joint ${n} dans le guide`)
      if (n < 4) for (const q of [plank, beam, ...propRisers(l, trial), ...l.pieces]) if (inside(v, q)) wrong.add(`serre-joint du guide dans ${q.name}`)
    }
  })
  clouds.forEach((m, i) => { for (const t of clouds.slice(i + 1)) if (touch(m, t)) wrong.add('deux serre-joints se touchent') })
  for (const { high, under, put } of mine.slice(2)) {
    const bar = propRisers(l, trial).find((p) => p.name.endsWith('barre') && near((p.from[2] + p.to[2]) / 2, PROP.risers[1]))
    if (high - under > CLAMP.open - 10 || [-50, -25].some((z) => !inside(put(0, high - 1, z), plank) || !inside(put(0, under + 1, z), bar))) wrong.add('la planche n’est pas serrée sur le rehausseur du bout')
  }
  for (const { high, under, put } of mine.slice(0, 2)) for (const z of [-50, -25]) {
    if (!inside(toGuide(put(0, high - 1, z)), guide)) wrong.add('serre-joint à côté du guide')
    if (!inside(put(0, under + 1, z), plank)) wrong.add('serre-joint à côté de la planche')
  }
  // son animation, dans un ordre sûr : jamais branchée si tout n'est pas serré, rien de desserré avant qu'elle soit débranchée
  for (let t = 0, last = GUIDE.park; t <= CUT_LONG; t += 0.05) {
    const r = runAt(trial, t)
    if (r.x > last + 1e-6 || r.x < end - 1e-6) wrong.add('animation : la scie sort de sa course')
    if (r.plug > 0 && [r.beam, ...r.risers, r.plank, r.table, r.riser, r.guide, r.clamps, r.saw].some((k) => k < 1)) wrong.add('animation : branchée avant que tout soit serré')
    if (r.cutting && r.plug < 1) wrong.add('animation : coupe sans être branchée')
    if (r.clamps > 0 && r.guide < 1 || r.risers.some((k) => k > 0) && r.beam < 1 || r.plank > 0 && r.risers.some((k) => k < 1) || r.table > 0 && r.plank < 1 || r.guide > 0 && (r.table < 1 || r.riser < 1) || r.saw > 0 && r.clamps < 1 || r.front < 1 && r.riser > 0 || r.back < 1 && r.table > 0) wrong.add('animation : mauvais ordre')
    last = r.x
  }
  if (PROP.risers[1] - near0 < 60) wrong.add('pas la place de deux rehausseurs')
  return [...wrong]
}
