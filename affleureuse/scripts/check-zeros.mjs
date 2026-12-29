// Mise à zéro de la page Simulation : déroule les deux guides sur la vraie machine 3D. Rien ne se traverse, chaque pince est là au bon moment, et tout revient en place.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'

const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
globalThis.self ??= globalThis
const { readModules, takeFrom } = await import('#lib/cad/read')
const { createMachine } = await import('../src/machine.ts')
const { createController } = await import('../src/app/helpers/controller.ts')
const { current, dropped, FIND, STEPS } = await import('../src/app/helpers/guide.ts')
const { stageOf } = await import('../src/stage.ts')
const { solidAt, PLATES, toPlate } = await import('../src/calc/plates.ts')
const { INSERT, STICK } = await import('../src/calc/layout.ts')

let bad = 0
const check = (name, ok, detail = '') => {
  if (!ok) bad++
  console.log(`${ok ? 'ok   ' : 'ECHEC'} ${name}${ok ? '' : ` : ${detail}`}`)
}
const file = readFileSync(new URL('../../lib/cad/modules.glb', import.meta.url))
const machine = createMachine(takeFrom(await readModules(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))))
const v = new THREE.Vector3()
const seen = (o) => !o || (o.visible && seen(o.parent))
/** Pièces du zéro qu'on voit : objets de la page, par nom. */
const zeroParts = () => {
  const list = []
  machine.group.traverse((o) => o.isMesh && /^(Pince crocodile|Fil (bleu|noir))/.test(o.userData.unit?.label ?? '') && seen(o) && list.push(o))
  return list
}
/** Une par pince et par fil. */
const pieces = () => new Set(zeroParts().map((o) => (o.userData.unit.label.startsWith('Pince') ? o.parent.uuid : o.uuid))).size
/** Sommets de `o` dans le bois, à la position du moment. */
const inWood = (o, { carriage, fence }, raise) => {
  const pos = o.geometry.attributes.position
  for (let i = 0; i < pos.count; i += 3) {
    v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
    for (const p of PLATES) {
      const s = [0, p.group === 'chariot' ? carriage : p.part === 'protecteur' ? raise : 0, p.group === 'butee' ? -fence : 0]
      const [a, b, n] = toPlate(p.plane, v.x - s[0], v.y - s[1], v.z - s[2])
      if (p.sunk && Math.hypot(a - p.sunk[0], b - p.sunk[1]) < p.sunk[2] && n > p.from + p.t - p.sunk[3]) continue
      if (n > p.from + 0.05 && n < p.from + p.t - 0.05 && solidAt(p, a, b)) return `${o.userData.unit.label} dans ${p.label} en ${v.toArray().map(Math.round)}`
    }
  }
  return ''
}
const walk = (kind, start) => {
  const hits = new Set()
  const shown = []
  const c = createController(null, start)
  c.openGuide()
  c.play(0)
  c.pickGuide(kind)
  let last = ''
  let tested = ''
  for (let n = 0; n < 4000 && c.read().guide; n++) {
    const { live, guide } = c.read()
    const step = current(guide)
    const raise = dropped(guide)
    machine.slide('protecteur', raise)
    machine.show(stageOf(guide))
    machine.move(live.carriage, live.fence)
    const at = `${guide.step}`
    if (at !== last) {
      last = at
      machine.group.updateMatrixWorld(true)
      // toujours deux pinces et deux fils, jamais en double
      if (pieces() !== 4) hits.add(`étape ${guide.step + 1} : ${pieces()} pièces sur 4`)
      shown.push(step.title)
    }
    const key = [guide.step, Math.round(live.carriage / 6), Math.round(live.fence / 12)].join()
    if (key !== tested) {
      tested = key
      machine.group.updateMatrixWorld(true)
      for (const o of zeroParts()) {
        const why = inWood(o, live, raise)
        if (why) hits.add(`étape ${guide.step + 1}, ${why}`)
      }
    }
    // la plaque, baissée : la pointe reste dessous, ou devant son bord
    if (raise < 0 && live.carriage > 0.01 && live.fence < FIND.at - 0.01) hits.add(`pointe à ${live.carriage}, butée à ${live.fence}`)
    if (!guide.busy) c.nextStep()
    c.play(0.1, 5)
  }
  const { live, guide } = c.read()
  machine.slide('protecteur', 0)
  machine.show(null)
  machine.move(0, 40)
  check(`zéros en 3D, ${kind} : va au bout, toutes les étapes montrées`, !guide && shown.length === STEPS[kind].length, `${shown.length} étapes`)
  check(`zéros en 3D, ${kind} : ni pince ni fil dans le bois, deux de chaque à chaque étape`, !hits.size, [...hits].slice(0, 10).join('\n      '))
  return live
}
const [low, far] = [walk('hauteur', { height: 10, fence: 100 }), walk('butee', { height: 0, fence: 40 })]
check('zéros en 3D : finissent fraise rentrée, et butée reculée après la tige', low.carriage === -FIND.back && low.fence === FIND.under && far.fence === FIND.away, `${low.carriage} ${low.fence} ${far.fence}`)
machine.group.updateMatrixWorld(true)
check('zéros en 3D : après, les pinces sont rangées et rien ne reste en place', pieces() === 4 && !machine.used.visible)
check('zéros en 3D : la pince bleue debout passe dans le trou de l’anneau', Math.hypot(12.5, 5.4) < INSERT.hole && STICK > 30)
if (bad) process.exit(1)
