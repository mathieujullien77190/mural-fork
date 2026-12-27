// Construit la vraie machine 3D, l'emmène dans les coins de sa zone, et cherche les pièces qui se traversent (boîtes englobantes).
import { readFileSync } from 'node:fs'
import { parentPort, workerData } from 'node:worker_threads'
import * as THREE from 'three'

// les textures se dessinent dans un canevas : ici, un faux suffit
const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
globalThis.self ??= globalThis

const { readModules, takeFrom } = await import('#lib/cad/read')
const { createMachine } = await import('../src/machine.ts')
const { layout, PEN } = await import('../src/calc/layout.ts')

/** Contacts voulus : roue et rainure, axe et trou, courroie et poulie, pièce et son support. */
const ALLOWED = new Set(['chariot-haut|rail-haut', 'chariot-bas|rail-bas', 'chariot-feutre|montant', 'chariot-haut|courroies', 'chariot-bas|courroies', 'chariot-haut|moteur-haut', 'chariot-bas|moteur-bas', 'courroies|moteur-haut', 'courroies|moteur-bas', 'courroie-feutre|moteur-feutre', 'courroie-feutre|montant', 'chariot-feutre|courroie-feutre', 'chariot-feutre|feutre', 'feutre|pignons', 'pignons|servo', 'chariot-feutre|servo', 'chariot-haut|contrepoids', 'chariot-bas|contrepoids', 'chariot-haut|renvoi', 'chariot-feutre|renvoi', 'contrepoids|renvoi', 'carte|montant', 'raccords|rail-haut', 'raccords|rail-bas', 'montant|raccords', 'rail-haut|vis-mur', 'rail-bas|vis-mur', 'chariot-haut|contacts', 'chariot-bas|contacts', 'contacts|courroies', 'feutre|ressorts', 'chariot-feutre|ressorts', 'chariot-feutre|pignons'])
/** Pénétration tolérée (mm) : sous ce seuil, les pièces se frôlent. */
const TOUCH = 0.6

/** Axe d'un câble, un point tous les 2 mm au plus. */
const axis = (o) => {
  const { path } = o.geometry.parameters
  const pts = path.pts.map((p) => p.clone().applyMatrix4(o.matrixWorld))
  return pts.flatMap((p, i) => {
    if (!i) return [p]
    const n = Math.ceil(p.distanceTo(pts[i - 1]) / 2)
    return Array.from({ length: n }, (_, k) => pts[i - 1].clone().lerp(p, (k + 1) / n))
  })
}

export const findCollisions = async (l) => {
  const file = readFileSync(new URL('../../lib/cad/modules.glb', import.meta.url))
  const machine = createMachine(l, takeFrom(await readModules(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))))
  const { x, y, width, height } = l.travel
  const found = new Map()
  const outside = []
  for (const fx of [0, 0.5, 1])
    for (const fy of [0, 0.25, 0.48, 0.5, 0.52, 0.75, 1]) // au milieu : le contrepoids croise le feutre
      for (const lift of [PEN.lift, 0]) {
        machine.move(x + fx * width, y + fy * height, lift)
        machine.group.updateMatrixWorld(true)
        const list = []
        const wires = []
        machine.group.traverse((o) => {
          if (!o.isMesh || o.userData.print) return
          const id = o.userData.part.id
          const b = new THREE.Box3().setFromObject(o, true)
          if (!Number.isFinite(b.min.x + b.max.x)) return void outside.push(`${id} sans taille`)
          // le brin de courroie est entier dans l'ordinateur, montré en partie : hors contrôle
          const partial = Number.isFinite(o.geometry.drawRange.count)
          // les vis entrent dans le mur ; la prise est sur le mur voisin
          if (!partial && id !== 'vis-mur' && id !== 'cables' && (b.min.x < -1 || b.max.x > l.wall.width + 1 || b.min.y < -l.wall.height - 1 || b.max.y > 1 || b.min.z < -0.5)) outside.push(`${id} hors du mur`)
          if (o.userData.cable) wires.push(o)
          if (id !== 'cables' && !partial) list.push([id, b.expandByScalar(-TOUCH), o.userData.unit.label])
        })
        // câbles : aucun point dans une pièce, les fils nus au bout ne comptent pas, ils entrent dans les prises ; les bras en biais ont une boîte trop grande
        const v = new THREE.Vector3()
        for (const o of wires) {
          const own = new THREE.Box3().setFromObject(o, true)
          const near = list.filter(([id, b, label]) => !label.startsWith('Bras') && b.intersectsBox(own))
          const p = o.geometry.attributes.position
          for (let i = 0; i < p.count && near.length; i++) {
            v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)
            for (const [id, b, label] of near) if (b.containsPoint(v)) found.set(`${o.userData.unit.label} | ${id} ${label}`, `${(v.x - x - fx * width).toFixed(0)}, ${(-v.y).toFixed(0)}, ${v.z.toFixed(0)}`)
          }
        }
        // et aucun câble dans un autre : distance entre leurs axes, sur quelques places
        if (fx === 0 && lift === PEN.lift && [0, 0.5, 1].includes(fy)) {
          const lines = wires.map((o) => ({ ...o.userData.cable, pts: axis(o) }))
          lines.forEach((a, i) => lines.slice(i + 1).forEach((b) => {
            if (a.name === b.name) return
            const near = (a.radius + b.radius) ** 2
            for (const p of a.pts) for (const q of b.pts) if (p.distanceToSquared(q) < near) return void found.set(`câble ${a.name} | câble ${b.name}`, `${(p.x - x).toFixed(0)}, ${(-p.y).toFixed(0)}, ${p.z.toFixed(0)}`)
          }))
        }
        for (let i = 0; i < list.length; i++)
          for (let j = i + 1; j < list.length; j++) {
            const key = [list[i][0], list[j][0]].sort().join('|')
            // un feutre est rond : sa boîte a des coins vides
            const round = [list[i], list[j]].find((e) => e[0] === 'feutre')
            const other = round === list[i] ? list[j] : list[i]
            // le feutre et son servo : placés comme dans la V1, seul un coin vide de la boîte dépasse
            const own = round && other[0] === 'servo'
            if (own) continue
            if (round) {
              const c = round[1].getCenter(new THREE.Vector3())
              const r = round[1].getSize(new THREE.Vector3()).x / 2
              const gap = Math.hypot(c.x - THREE.MathUtils.clamp(c.x, other[1].min.x, other[1].max.x), c.y - THREE.MathUtils.clamp(c.y, other[1].min.y, other[1].max.y))
              if (gap > r) continue
            }
            if (list[i][0] === list[j][0] || ALLOWED.has(key) || !list[i][1].intersectsBox(list[j][1])) continue
            const s = list[i][1].clone().intersect(list[j][1]).getSize(new THREE.Vector3())
            found.set(key, [s.x, s.y, s.z].map((v) => v.toFixed(1)).join(' × '))
          }
      }
  return { collisions: [...found].map(([k, v]) => `${k} (${v} mm)`), outside: [...new Set(outside)] }
}

// lancé par `check.mjs` dans un processus léger : mesures du mur et longueur des barres
if (workerData?.collisions) parentPort.postMessage(await findCollisions(layout(...workerData.collisions)))
