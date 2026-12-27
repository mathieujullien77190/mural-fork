// Construit la vraie machine 3D, l'emmène dans les coins de sa zone, et cherche les pièces qui se traversent (boîtes englobantes).
import { readFileSync } from 'node:fs'
import * as THREE from 'three'

// les textures se dessinent dans un canevas : ici, un faux suffit
const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
globalThis.self ??= globalThis

const { readModules, takeFrom } = await import('#lib/cad/read')
const { createMachine } = await import('../src/machine.ts')

/** Contacts voulus : roue et rainure, axe et trou, courroie et poulie, pièce et son support. */
const ALLOWED = new Set(['chariot-haut|rail-haut', 'chariot-bas|rail-bas', 'chariot-feutre|montant', 'chariot-haut|courroies', 'chariot-bas|courroies', 'chariot-haut|moteur-haut', 'chariot-bas|moteur-bas', 'courroies|moteur-haut', 'courroies|moteur-bas', 'courroie-feutre|moteur-feutre', 'courroie-feutre|montant', 'chariot-feutre|courroie-feutre', 'chariot-feutre|feutre', 'chariot-haut|contrepoids', 'carte|montant'])
/** Pénétration tolérée (mm) : sous ce seuil, les pièces se frôlent. */
const TOUCH = 0.6

export const findCollisions = async (l) => {
  const file = readFileSync(new URL('../../lib/cad/modules.glb', import.meta.url))
  const machine = createMachine(l, takeFrom(await readModules(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))))
  const { x, y, width, height } = l.area
  const found = new Map()
  const outside = []
  for (const fx of [0, 0.5, 1])
    for (const fy of [0, 0.25, 0.48, 0.5, 0.52, 0.75, 1]) // au milieu : le contrepoids croise le feutre
      for (const lift of [0, 5]) {
        machine.move(x + fx * width, y + fy * height, lift)
        machine.group.updateMatrixWorld(true)
        const list = []
        machine.group.traverse((o) => {
          if (!o.isMesh || o.userData.print) return
          const id = o.userData.part.id
          const b = new THREE.Box3().setFromObject(o, true)
          if (!Number.isFinite(b.min.x + b.max.x)) return void outside.push(`${id} sans taille`)
          // le brin de courroie est entier dans l'ordinateur, montré en partie : hors contrôle
          const partial = Number.isFinite(o.geometry.drawRange.count)
          if (!partial && (b.min.x < -1 || b.max.x > l.wall.width + 1 || b.min.y < -l.wall.height - 1 || b.max.y > 1 || b.min.z < -0.5)) outside.push(`${id} hors du mur`)
          if (id !== 'cables' && !partial) list.push([id, b.expandByScalar(-TOUCH)])
        })
        for (let i = 0; i < list.length; i++)
          for (let j = i + 1; j < list.length; j++) {
            const key = [list[i][0], list[j][0]].sort().join('|')
            if (list[i][0] === list[j][0] || ALLOWED.has(key) || !list[i][1].intersectsBox(list[j][1])) continue
            const s = list[i][1].clone().intersect(list[j][1]).getSize(new THREE.Vector3())
            found.set(key, [s.x, s.y, s.z].map((v) => v.toFixed(1)).join(' × '))
          }
      }
  return { collisions: [...found].map(([k, v]) => `${k} (${v} mm)`), outside: [...new Set(outside)] }
}
