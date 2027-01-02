import * as THREE from 'three'
import { createMitreSaw } from '#lib/mitre-saw'
import { block, board, material, underInk, woodMaterials } from '#lib/three'
import { createMarks, createSockets } from './machine.ts'
import { EDGE, FENCE, PANEL, stopPockets } from './sizes.ts'

/** Devant du fond de l'établi. */
const WALL = -602
/** Le bout d'établi où l'outil se pose, simplifié, avec la vraie scie : le reste est dans le projet Établi. Seuls les trous du renfort y sont aux bonnes cotes. */
export const createBench = () => {
  const of = (...o: THREE.Object3D[]) => new THREE.Group().add(...o)
  const [left, right] = [-3109, -423]
  return [
    { id: 'table', what: 'Tables de gauche', object: of(board([left, -PANEL, WALL], [-1509, 0, 0]), board([-1509, -PANEL, WALL], [right, 0, 0])) },
    { id: 'table', what: 'Renforts à fleur du bord, simplifiés', object: of(block([left, -PANEL - EDGE.high, -EDGE.thick], [right, -PANEL, 0], underInk(woodMaterials().face), null, stopPockets())) },
    { id: 'table', what: 'Fond', object: of(board([left, 0, WALL - PANEL], [right, 338, WALL])) },
    ...createSockets(material('acier')).map((o) => ({ id: 'places', ...o })),
    { id: 'noms', what: 'Noms des places, au marqueur', object: createMarks() },
    ...createMitreSaw(FENCE, 840).map(({ what, object }) => ({ id: 'scie', what, object })),
  ]
}
