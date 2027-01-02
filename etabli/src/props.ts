import * as THREE from 'three'
import { block, board, hexagon, threadedRod } from '#lib/three'
import { BOLT, NUT, TALL, THIN, WASHER, type Layout } from './calc/layout.ts'
import { HANG, hangHole, LID, lidScrews, PLANK, plankBox, propBeam, propClamps, propLid, propRails, propRisers, propStop, propStored, riserClamps, TRIALS, type PropPart } from './calc/props.ts'
import { CLAMP_NAME, createClamp } from './outrigger.ts'
import { createScrews } from './screws.ts'
import { type Sample } from './cut-run.ts'

const of = (...o: THREE.Object3D[]) => new THREE.Group().add(...o)
const long = (p: PropPart) => Math.round(Math.max(...p.to.map((v, i) => v - p.from[i])))
/** Le trou du chevron : rails, butée et planche du dessus. Vissés : ils restent quand le chevron n'est pas là, à la demande de l'utilisateur. */
export const createTunnel = (l: Layout, pine: THREE.Material): Sample[] => {
  const lid = propLid(l)
  return [
    ...[...propRails(l), propStop(l)].map((p) => ({ what: `${p.name} : ${long(p)} mm`, object: of(block(p.from, p.to, pine)) })),
    { what: `${lid.name} : ${long(lid)} mm`, object: of(board(lid.from, lid.to)) },
    { what: `Vis à bois 4 × ${LID.long} de la planche du dessus : ${lidScrews(l).length}`, object: createScrews(lidScrews(l)) },
  ]
}
/** Le chevron glissé sous la table de droite, ses rehausseurs, et une planche d'exemple dessus, à l'équerre de l'établi. */
export const createProps = (l: Layout, pine: THREE.Material, trial = TRIALS[0]): Sample[] => {
  const beam = propBeam(l)
  const { from, to } = beam
  const plank = plankBox(l, trial)
  return [
    { what: `${beam.mark} · ${beam.name} : 58 × 64, ${to[2] - from[2]} mm`, object: of(block(from, to, pine, null, [{ at: hangHole(l), axis: 1, out: 1, depth: TALL, radius: HANG.hole / 2, through: true }])), role: 'chevron' },
    ...propRisers(l, trial).map((p, i) => ({ what: `${p.name} : ${long(p)} mm`, object: of(block(p.from, p.to, pine)), role: i < 3 ? 'rehausseur-0' as const : 'rehausseur-1' as const })),
    { what: `Exemple : planche de ${PLANK.long} × ${trial.wide}`, object: of(board(plank.from, plank.to)), role: 'planche', info: 'Exemple, pour voir : ni comptée, ni à acheter.' },
    ...[...propClamps(l, trial), ...riserClamps(l, trial)].map(({ at, turn, top, low }, i) => {
      const { clamp, body } = createClamp(0, top, low)
      const object = of(clamp, body)
      object.position.set(...at)
      object.rotation.y = turn
      Object.assign(object.userData, { top, low })
      return { what: CLAMP_NAME, object, role: i > 1 ? 'rehausseur' as const : 'table' as const, info: i > 1 ? 'Deux, un à chaque bout : ils pincent la planche sur le rehausseur du bout : le morceau de devant y reste tenu après la coupe.' : 'Deux, en biais dans les coins, le même que celui de la rallonge à butée : ils bloquent la planche sur la table, par-dessous le renfort à fleur, ou le plateau.' }
    }),
  ]
}
/** Le chevron rangé, et la vis où il pend, bloquée dans le poteau par un écrou noyé, sans rien sur le chevron, à la demande de l'utilisateur, contre le poteau du fond à droite. */
export const createStored = (l: Layout, pine: THREE.Material, steel: THREE.Material): { beam: THREE.Group; screw: THREE.Group } => {
  const { from, to, at, hole } = propStored(l)
  const beam = of(block(from, to, pine, null, [{ at: hole, axis: 0, out: 1, depth: TALL, radius: HANG.hole / 2, through: true }]))
  // le long de x, depuis la tête
  const head = at[0] - THIN + HANG.sunk - WASHER
  const along = (g: THREE.BufferGeometry, x: number) => {
    const mesh = new THREE.Mesh(g, steel)
    mesh.rotation.z = -Math.PI / 2
    mesh.position.x = x
    return mesh
  }
  const ring = new THREE.CylinderGeometry(8.4, 8.4, WASHER, 20).translate(0, WASHER / 2, 0)
  const screw = of(along(threadedRod(8, HANG.long), head), along(hexagon(13, BOLT.head), head - BOLT.head), along(ring, head), along(ring.clone(), at[0] - HANG.sunk), along(hexagon(13, NUT), at[0] - HANG.sunk + WASHER))
  screw.position.set(0, at[1], at[2])
  return { beam, screw }
}
