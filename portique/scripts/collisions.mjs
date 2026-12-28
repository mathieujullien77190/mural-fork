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
const { BUMP } = await import('../src/calc/relief.ts')
const { layout, PEN } = await import('../src/calc/layout.ts')

/** Contacts voulus : roue et rainure, axe et trou, courroie et poulie, pièce et son support. */
const ALLOWED = new Set(['chariot-haut|rail-haut', 'chariot-bas|rail-bas', 'chariot-feutre|montant', 'chariot-haut|courroies', 'chariot-bas|courroies', 'chariot-haut|moteur-haut', 'chariot-bas|moteur-bas', 'courroies|moteur-haut', 'courroies|moteur-bas', 'courroie-feutre|moteur-feutre', 'courroie-feutre|montant', 'chariot-feutre|courroie-feutre', 'chariot-feutre|feutre', 'feutre|pignons', 'pignons|servo', 'chariot-haut|contrepoids', 'chariot-bas|contrepoids', 'chariot-haut|renvoi', 'chariot-feutre|renvoi', 'contrepoids|renvoi', 'carte|montant', 'raccords|rail-haut', 'raccords|rail-bas', 'montant|raccords', 'rail-haut|vis-mur', 'rail-bas|vis-mur', 'contacts|fixations', 'chariot-haut|contacts', 'chariot-bas|contacts', 'contacts|courroies', 'feutre|ressorts', 'chariot-feutre|ressorts', 'chariot-feutre|pignons', 'chariot-haut|fixations', 'chariot-bas|fixations', 'fixations|montant', 'fixations|rail-haut', 'fixations|rail-bas', 'carte|fixations', 'fixations|moteur-feutre', 'courroies|fixations', 'eclisse|fixations', 'coque|fixations', 'cotes|fixations', 'cotes|raccords'])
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

/** Point (x, y) dans un contour, à plus de 0,3 mm du bord. */
const within = (outline, x, y) => [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]].every(([dx, dy]) => outline.reduce((inside, [ax, ay], i) => {
  const [bx, by] = outline[(i + 1) % outline.length]
  return ay > y + dy !== by > y + dy && x + dx < ((bx - ax) * (y + dy - ay)) / (by - ay) + ax ? !inside : inside
}, false))

export const findCollisions = async (l) => {
  const file = readFileSync(new URL('../../lib/cad/modules.glb', import.meta.url))
  const machine = createMachine(l, takeFrom(await readModules(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))))
  const { x, y, width, height } = l.travel
  const found = new Map()
  const outside = []
  for (const fx of [0, 0.5, 1])
    for (const fy of [0, 0.25, 0.48, 0.5, 0.52, 0.75, 1]) // au milieu : le contrepoids croise le feutre
      // au milieu, aussi feutre posé sur une bosse et dans un creux
      for (const [lift, surface] of [[PEN.lift, 0], [0, 0], ...(fx === 0.5 && fy === 0.5 ? [[0, BUMP], [0, -BUMP]] : [])]) {
        machine.move(x + fx * width, y + fy * height, lift, surface)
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
          if (!partial && id !== 'vis-mur' && id !== 'cables' && (b.min.x < -1 || b.max.x > l.wall.width + 1 || b.min.y < -l.wall.height - 1 || b.max.y > 1 || b.min.z < Math.min(surface, 0) - 0.5)) outside.push(`${id} hors du mur`)
          if (o.userData.cable) wires.push(o)
          if (id !== 'cables' && !partial) list.push([id, b.expandByScalar(-TOUCH), o.userData.unit.label, o])
        })
        // câbles : aucun point dans une pièce, les fils nus au bout ne comptent pas, ils entrent dans les prises ; les bras en biais et les peignes, fendus au droit des câbles, ont une boîte trop grande
        const v = new THREE.Vector3()
        for (const o of wires) {
          const own = new THREE.Box3().setFromObject(o, true)
          const near = list.filter(([id, b, label]) => !/^(Bras|Peigne)/.test(label) && b.intersectsBox(own))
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
            // le feutre et son servo : leurs boîtes se croisent dans un coin vide, on regarde les vrais points du servo
            if (round && other[0] === 'servo') {
              const c = round[1].getCenter(new THREE.Vector3())
              const r = round[1].getSize(new THREE.Vector3()).x / 2
              const p = other[3].geometry.attributes.position
              const q = new THREE.Vector3()
              for (let k = 0; k < p.count; k++) {
                q.fromBufferAttribute(p, k).applyMatrix4(other[3].matrixWorld)
                if (q.z > round[1].min.z && q.z < round[1].max.z && Math.hypot(q.x - c.x, q.y - c.y) < r) found.set(key, 'le servo entre dans le feutre')
              }
              continue
            }
            if (round) {
              const c = round[1].getCenter(new THREE.Vector3())
              const r = round[1].getSize(new THREE.Vector3()).x / 2
              const gap = Math.hypot(c.x - THREE.MathUtils.clamp(c.x, other[1].min.x, other[1].max.x), c.y - THREE.MathUtils.clamp(c.y, other[1].min.y, other[1].max.y))
              if (gap > r) continue
            }
            // le berceau entoure le servo : on regarde les vrais points du servo contre le contour de chaque couche, ou la boîte des autres pièces
            const wood = [list[i], list[j]].find((e) => e[0] === 'chariot-feutre')
            const motor = wood === list[i] ? list[j] : list[i]
            if (wood && motor[0] === 'servo') {
              const p = motor[3].geometry.attributes.position
              const q = new THREE.Vector3()
              const [ox, oy, b] = [x + fx * width, y + fy * height, wood[1]]
              const outline = wood[3].userData.outline ?? [[b.min.x - ox, -b.max.y - oy], [b.max.x - ox, -b.max.y - oy], [b.max.x - ox, -b.min.y - oy], [b.min.x - ox, -b.min.y - oy]]
              for (let k = 0; k < p.count; k++) {
                q.fromBufferAttribute(p, k).applyMatrix4(motor[3].matrixWorld)
                if (q.z > wood[1].min.z && q.z < wood[1].max.z && within(outline, q.x - ox, -q.y - oy)) found.set(key, `${wood[2]}, en ${(q.x - ox).toFixed(1)}, ${(-q.y - oy).toFixed(1)}, ${q.z.toFixed(1)}`)
              }
              continue
            }
            // soudures sous la carte : leur boîte couvre les appuis, on regarde leurs vrais points
            if (key === 'carte|coque') {
              const [board, part] = list[i][0] === 'carte' ? [list[i], list[j]] : [list[j], list[i]]
              const p = board[3].geometry.attributes.position
              const q = new THREE.Vector3()
              // un peigne passe au-dessus de la carte, seuls ses bouts descendent : on suit son contour
              const { comb } = part[3].userData
              const left = part[3].getWorldPosition(new THREE.Vector3()).x
              for (let k = 0; k < p.count; k++) if (part[1].containsPoint(q.fromBufferAttribute(p, k).applyMatrix4(board[3].matrixWorld)) && (!comb || within(comb, q.x - left, q.z))) found.set(key, `${board[2]} dans ${part[2]}, en ${q.toArray().map((v) => v.toFixed(1)).join(', ')}`)
              continue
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
