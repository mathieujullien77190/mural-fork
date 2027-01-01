import * as THREE from 'three'
import { block, board } from '#lib/three'
import { CIRCULAR, GUIDE, guideClamps, guidePlace, guideStored, SLED, sledPieces } from './calc/guide.ts'
import { PANEL, type Layout, type P3 } from './calc/layout.ts'
import { PLANK, TRIALS } from './calc/props.ts'
import { CLAMP_NAME, createClamp } from './outrigger.ts'
import { type Sample } from './cut-run.ts'
import { box, paint, rod, slab } from './shapes.ts'

const size = (from: P3, to: P3) => to.map((v, i) => Math.round(v - from[i])).sort((a, b) => b - a)
/** Sa scie circulaire, forme simplifiée : modèle pas encore connu. Sa semelle en métal n'est pas dessinée, à la demande de l'utilisateur, mais le patin est fait pour elle. Origine : la lame, le dessous de la semelle. `deep` : lame sortie. */
const createSaw = (deep: number): THREE.Group => {
  const [teal, dark, steel] = [paint(0x1b7f86), paint(0x26282b), paint(0xb4b9bd, 0.3, 0.7)]
  const { radius } = CIRCULAR
  const axis = radius - deep
  const upper = new THREE.Shape()
  upper.absarc(0, axis, radius + 10, 0, Math.PI, false)
  // la poignée derrière, du côté d'où on pousse
  const grip = new THREE.Shape([[130, 150], [60, 205], [-20, 190], [-20, 168], [52, 178], [108, 132]].map(([x, y]) => new THREE.Vector2(x, y)))
  // dessinés vus de côté, le long de z : un quart de tour les met le long de la coupe
  const turn = (...list: THREE.Object3D[]) => {
    const g = new THREE.Group().add(...list)
    g.rotation.y = Math.PI / 2
    return g
  }
  return new THREE.Group().add(
    rod(steel, radius, [0, axis, -1], [0, axis, 1]),
    turn(slab(teal, upper, -14, 14)),
    rod(teal, 42, [0, axis + 22, 14], [0, axis + 22, 150]),
    rod(dark, 38, [0, axis + 22, 150], [0, axis + 22, 200]),
    turn(slab(dark, grip, -52, -20)),
  )
}
const profile = () => {
  const { groove, wide } = GUIDE
  return new THREE.Shape([[0, 0], [wide, 0], [wide, PANEL], [groove.at + groove.wide, PANEL], [groove.at + groove.wide, PANEL - groove.deep], [groove.at, PANEL - groove.deep], [groove.at, PANEL], [0, PANEL]].map(([z, y]) => new THREE.Vector2(z, y)))
}
/** Les vis papillon des griffes, `x` : le milieu de la scie. */
const wingsAt = (steel: THREE.Material, middle: number) => {
  const wings = new THREE.Group()
  const top = PANEL + SLED.plate + 3 * SLED.strip[1]
  for (const k of [-1, 1]) for (const z of SLED.rows) {
    const x = middle + k * (CIRCULAR.long / 2 + SLED.strip[0] / 2)
    wings.add(rod(steel, 9, [x, top, z], [x, top + 1.5, z]), rod(steel, 5, [x, top + 1.5, z], [x, top + 9, z]), box(steel, [x - 1.5, top + 5, z - 13], [x + 1.5, top + 17, z + 13]))
  }
  return wings
}
/** Le guide et le patin, rangés, à la demande de l'utilisateur. */
export const createGuideStored = (l: Layout, fibre: THREE.Material, steel: THREE.Material) => {
  const { guide, sled } = guideStored(l)
  const flat = new THREE.Group().add(slab(fibre, profile(), GUIDE.from, GUIDE.to))
  flat.position.set(...guide)
  const rest = new THREE.Group().add(...sledPieces(0).map((p) => (p.name.endsWith('plaque') ? board(p.from, p.to) : block(p.from, p.to, fibre))), wingsAt(steel, 0))
  rest.position.set(...sled)
  return { guide: flat, sled: rest }
}
/** Le guide en biais sur la planche d'exemple, ses deux serre-joints, le patin sous la scie, prête à entrer dans le bois. */
export const createGuide = (l: Layout, fibre: THREE.Material, steel: THREE.Material, trial = TRIALS[0]): Sample[] => {
  const { at, turn } = guidePlace(l, trial)
  const of = (...o: THREE.Object3D[]) => new THREE.Group().add(...o)
  /** Posé dans le repère du guide. */
  const put = (object: THREE.Object3D) => {
    const g = of(object)
    g.position.set(...at)
    g.rotation.y = turn
    return g
  }
  const { wide, from, to } = GUIDE
  // le trait, à la demande de l'utilisateur : d'un côté à l'autre de la planche, le long du bord du guide, du côté que la lame mange
  const slope = Math.tan((trial.turn * Math.PI) / 180)
  const reach = trial.wide / 2 / Math.cos((trial.turn * Math.PI) / 180)
  const mark = new THREE.Shape([[-reach, 0], [reach, 0], [reach - 2.5 * slope, 2.5], [-reach - 2.5 * slope, 2.5]].map(([a, b]) => new THREE.Vector2(a, b)))
  const line = new THREE.Mesh(new THREE.ShapeGeometry(mark), paint(0xc02a1d))
  line.rotation.x = -Math.PI / 2
  line.position.y = 0.5
  const saw = createSaw(PLANK.thick + PANEL + SLED.plate + GUIDE.beyond)
  saw.position.set(GUIDE.park, PANEL + SLED.plate, 0)
  return [
    { what: `Guide de scie : ${to - from} × ${wide} mm`, object: put(slab(fibre, profile(), from, to)), role: 'guide' },
    ...sledPieces(GUIDE.park).map((p) => ({ what: `${p.name} : ${size(p.from, p.to).join(' × ')} mm`, object: put(p.name.endsWith('plaque') ? board(p.from, p.to) : block(p.from, p.to, fibre)), role: 'scie' as const })),
    { what: `Exemple : trait de coupe, à ${Math.abs(trial.turn)}°`, object: put(line), role: 'trait', info: 'Le bord du guide se pose dessus. La lame mange le côté de la table.' },
    { what: 'Vis papillon M6 des griffes', object: put(wingsAt(steel, GUIDE.park)), role: 'scie' },
    { what: 'Exemple : scie circulaire, forme supposée', object: put(saw), role: 'scie', info: 'Une Makita simplifiée : ton modèle n’est pas encore connu. Le patin reste dessous, tenu par quatre griffes, sans percer la scie.' },
    ...guideClamps(l, trial).map(({ at: spot, turn: angle, top: high, low }) => {
      const { clamp, body } = createClamp(0, high, low)
      const object = of(clamp, body)
      object.position.set(...spot)
      object.rotation.y = angle
      Object.assign(object.userData, { top: high, low })
      return { what: CLAMP_NAME, object, role: 'guide-serré' as const, info: 'Deux, un à chaque bout du guide, derrière lui, hors du passage du moteur : ils le serrent sur la planche.' }
    }),
  ]
}
