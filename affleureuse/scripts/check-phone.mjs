// La vue 3D telle que le téléphone la reçoit : elle se construit, bouge, et reste assez légère pour qu'il ne coupe pas la 3D.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'

const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
globalThis.self ??= globalThis
globalThis.matchMedia = () => ({ matches: true })
const { readModules, takeFrom } = await import('#lib/cad/read')
const { createMachine } = await import('../src/machine.ts')

const file = readFileSync(new URL('../../lib/cad/modules.glb', import.meta.url))
const machine = createMachine(takeFrom(await readModules(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))))
machine.move(20, 40)
machine.zero(true)
machine.zero(false)
machine.move(0, 60)

let [draws, triangles, bytes] = [0, 0, 0]
const seen = new Set()
machine.group.traverse((o) => {
  const g = o.geometry
  if (!g) return
  draws += Array.isArray(o.material) ? g.groups.length : 1
  if (o.isMesh) triangles += (g.index?.count ?? g.attributes.position.count) / 3
  if (seen.has(g)) return
  seen.add(g)
  for (const a of [...Object.values(g.attributes), ...(g.index ? [g.index] : [])]) bytes += a.array.byteLength
})
let failed = false
const check = (name, value, most, unit) => {
  const ok = value > 0 && value <= most
  failed ||= !ok
  console.log(`${ok ? 'ok   ' : 'ECHEC'} téléphone : ${name}, ${Math.round(value)} ${unit} (au plus ${most})`)
}
check('objets dessinés par image', draws, 1000, 'dessins')
check('formes', triangles / 1000, 480, 'milliers de triangles')
check('mémoire des formes', bytes / 1e6, 20, 'Mo')
process.exit(failed ? 1 : 0)
