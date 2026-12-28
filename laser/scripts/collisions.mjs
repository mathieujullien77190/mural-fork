// Construit la vraie machine 3D, l'emmène dans les coins de sa course, et cherche les pièces qui se traversent, sur leurs vrais triangles.
import { readFileSync } from 'node:fs'
import { parentPort, workerData } from 'node:worker_threads'
import * as THREE from 'three'

// les textures se dessinent dans un canevas : ici, un faux suffit
const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
globalThis.self ??= globalThis
const { readModules, takeFrom } = await import('#lib/cad/read')
const { createMachine } = await import('../src/machine.ts')

export const build = async () => {
  const file = readFileSync(new URL('../../lib/cad/modules.glb', import.meta.url))
  return createMachine(takeFrom(await readModules(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))))
}
/** Profondeur (mm) sous laquelle deux pièces se touchent sans se traverser. */
const DEEP = 0.35
const SHIFT = [[0, 0, 0], [DEEP, 0, 0], [-DEEP, 0, 0], [0, DEEP, 0], [0, -DEEP, 0], [0, 0, DEEP], [0, 0, -DEEP]]
/** Emboîtements voulus : axe et poulie, prise et fiche, tige et vérin. */
const ALLOWED = [
  /^Moteur.*\|Poulie/, /^Moteur.*\|Plaque (avant|arrière)/, /Contreplaqué/, /^Rotule\|Vérin/, /^Pied\|Pied réglable/, /^Ventilateur.*\|Tuyau/, /^(Doigt|Plaque de tête|Plaque avant|Plaque arrière).*\|Contact/, /^Dessus du capot\|Fenêtre/, /^Cadre de la fenêtre\|/,
  /^(Arrêt d’urgence|Clé)\|/, /^Bac\|Mousse/, /^Bac\|Passage/, /^Joint du capot\|/, /^Charnière\|/, /^Fiche de l’alimentation.*\|/, /\|Fiche de l’alimentation/, /^Boîte|^Carte.*\|Entretoise/,
  /^Attache de courroie\|/, /^Laser Tree K60\|Prises/, /^Capot.*\|Rotule|^Rotule\|/, /^Extincteur/,
]
const allowed = (a, b) => ALLOWED.some((r) => r.test(`${a}|${b}`) || r.test(`${b}|${a}`))

/** Triangles d'un élément, dans la machine. */
const collect = (machine) => {
  machine.group.updateMatrixWorld(true)
  const units = new Map()
  const v = new THREE.Vector3()
  machine.group.traverse((o) => {
    if (!o.isMesh || o.userData.print || o.userData.light || !o.userData.part) return
    const { key, label } = o.userData.unit
    let q = o
    let [cable, bolts] = [null, false]
    while (q && q !== machine.group) {
      cable ??= q.userData.cable ?? null
      bolts ||= Boolean(q.userData.bolts)
      if (q.parent === machine.group || machine.homes.includes(q.parent)) break
      q = q.parent
    }
    const u = units.get(key) ?? { label, part: o.userData.part.id, home: q?.parent, cable, bolts, tris: [], box: new THREE.Box3() }
    const [p, ix] = [o.geometry.attributes.position, o.geometry.index]
    const n = Math.min(ix ? ix.count : p.count, o.geometry.drawRange.count)
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld)
      if (Number.isNaN(v.x + v.y + v.z)) throw new Error(`forme cassée : ${label}`)
      u.tris.push(v.x, v.y, v.z)
      u.box.expandByPoint(v)
    }
    units.set(key, u)
  })
  return [...units.values()]
}
/** Le point est-il dans le solide ? Compte les faces croisées par un rayon vers +x : entrées et sorties se compensent. */
const inside = (t, x, y, z) => {
  let turns = 0
  for (let i = 0; i < t.length; i += 9) {
    const [ay, az, by, bz, cy, cz] = [t[i + 1] - y, t[i + 2] - z, t[i + 4] - y, t[i + 5] - z, t[i + 7] - y, t[i + 8] - z]
    const [u, w, s] = [by * cz - bz * cy, cy * az - cz * ay, ay * bz - az * by]
    if (!((u > 0 && w > 0 && s > 0) || (u < 0 && w < 0 && s < 0))) continue
    const d = u + w + s
    if ((u * t[i] + w * t[i + 3] + s * t[i + 6]) / d > x) turns += d > 0 ? 1 : -1
  }
  return turns !== 0
}
/** Triangles qui touchent la boîte, à l'aplomb du rayon. */
const slice = (t, b) => {
  // rangés par cases : un point ne regarde que les triangles de la sienne
  const N = 40
  const [y0, z0, dy, dz] = [b.min.y - 1, b.min.z - 1, (b.max.y - b.min.y + 2) / N, (b.max.z - b.min.z + 2) / N]
  const cells = new Map()
  for (let i = 0; i < t.length; i += 9) {
    if (Math.max(t[i + 1], t[i + 4], t[i + 7]) < b.min.y || Math.min(t[i + 1], t[i + 4], t[i + 7]) > b.max.y || Math.max(t[i + 2], t[i + 5], t[i + 8]) < b.min.z || Math.min(t[i + 2], t[i + 5], t[i + 8]) > b.max.z || Math.max(t[i], t[i + 3], t[i + 6]) < b.min.x) continue
    const cell = (v, from, step) => Math.max(0, Math.min(N - 1, Math.floor((v - from) / step)))
    const [a, c] = [cell(Math.min(t[i + 1], t[i + 4], t[i + 7]), y0, dy), cell(Math.max(t[i + 1], t[i + 4], t[i + 7]), y0, dy)]
    const [d, e] = [cell(Math.min(t[i + 2], t[i + 5], t[i + 8]), z0, dz), cell(Math.max(t[i + 2], t[i + 5], t[i + 8]), z0, dz)]
    for (let p = a; p <= c; p++) for (let q = d; q <= e; q++) {
      const list = cells.get(p * N + q) ?? []
      for (let k = 0; k < 9; k++) list.push(t[i + k])
      cells.set(p * N + q, list)
    }
  }
  return { size: cells.size, at: (y, z) => cells.get(Math.floor((y - y0) / dy) * N + Math.floor((z - z0) / dz)) ?? [] }
}
/** Un point de la surface de `a` enfoncé dans `b`. */
const pierce = (a, b, zone) => {
  const solid = slice(b.tris, zone)
  if (!solid.size) return null
  const t = a.tris
  let budget = 200000
  for (let i = 0; i < t.length; i += 9) {
    if (Math.max(t[i], t[i + 3], t[i + 6]) < zone.min.x || Math.min(t[i], t[i + 3], t[i + 6]) > zone.max.x || Math.max(t[i + 1], t[i + 4], t[i + 7]) < zone.min.y || Math.min(t[i + 1], t[i + 4], t[i + 7]) > zone.max.y || Math.max(t[i + 2], t[i + 5], t[i + 8]) < zone.min.z || Math.min(t[i + 2], t[i + 5], t[i + 8]) > zone.max.z) continue
    const side = Math.max(Math.hypot(t[i + 3] - t[i], t[i + 4] - t[i + 1], t[i + 5] - t[i + 2]), Math.hypot(t[i + 6] - t[i], t[i + 7] - t[i + 1], t[i + 8] - t[i + 2]))
    const n = Math.min(24, Math.max(1, Math.ceil(side / 6)))
    for (let p = 0; p <= n; p++) for (let q = 0; q <= n - p; q++) {
      const [u, w] = [p / n, q / n]
      const x = t[i] + (t[i + 3] - t[i]) * u + (t[i + 6] - t[i]) * w
      const y = t[i + 1] + (t[i + 4] - t[i + 1]) * u + (t[i + 7] - t[i + 1]) * w
      const z = t[i + 2] + (t[i + 5] - t[i + 2]) * u + (t[i + 8] - t[i + 2]) * w
      if (x < zone.min.x || x > zone.max.x || y < zone.min.y || y > zone.max.y || z < zone.min.z || z > zone.max.z) continue
      if (!budget--) throw new Error(`trop de points : ${a.label} | ${b.label}`)
      // un peu à côté des arêtes : le rayon ne doit pas passer pile dessus
      if (SHIFT.every(([dx, dy, dz]) => inside(solid.at(y + dy + 0.017, z + dz + 0.013), x + dx + 0.011, y + dy + 0.017, z + dz + 0.013))) return [x, y, z]
    }
  }
  return null
}
export const findCollisions = (machine, [x, z, thick, lid], first = true) => {
  machine.move(x, z, thick)
  machine.openLid(lid)
  const units = collect(machine)
  const found = new Set()
  // les dents des courroies touchent leurs poulies : contrôlées à part
  const list = units.filter((u) => !/^Courroie/.test(u.label))
  list.forEach((a, i) => list.slice(i + 1).forEach((b) => {
    if (!first && a.home === b.home && a.home !== machine.group && !/Maillon/.test(a.label + b.label)) return
    if ((/Maillon/.test(a.label) && /Maillon/.test(b.label)) || (a.cable && b.cable) || allowed(a.label, b.label)) return
    // une vis est dans ce qu'elle serre ; elle ne doit gêner que ce qui bouge
    if ((a.bolts || b.bolts) && a.home === b.home) return
    const zone = a.box.clone().intersect(b.box)
    if (zone.isEmpty() || Math.min(...zone.getSize(new THREE.Vector3()).toArray()) < DEEP) return
    // les fiches entrent dans leurs prises
    const plug = [a, b].find((u) => u.cable)
    const other = plug === a ? b : a
    if (plug && /^(Carte|Moteur|Contact|Relais|Bornes|Bloc|Pompe|Arrêt|Clé|Maillon|Fiche|Laser Tree|Prises)/.test(other.label)) return
    const hit = pierce(a, b, zone) ?? (plug === b ? pierce(b, a, zone) : plug ? null : pierce(b, a, zone))
    if (hit) found.add(`${a.label} | ${b.label} en ${hit.map((v) => v.toFixed(1)).join(', ')} (poutre ${x}, tête ${z}, bois ${thick}, capot ${lid})`)
  }))
  return [...found]
}
// lancé par `check.mjs`, une place de la machine par processus léger
if (parentPort && workerData?.laser) parentPort.postMessage(findCollisions(await build(), ...workerData.laser))
