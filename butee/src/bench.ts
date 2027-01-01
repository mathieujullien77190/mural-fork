import * as THREE from 'three'
import { createMitreSaw } from '#lib/mitre-saw'
import { board, material, underInk } from '#lib/three'
import { createMarks } from './machine.ts'
import { FENCE, PANEL, STOP, STOP_PLACES, stopHoles, type P3 } from './sizes.ts'

/** Devant du fond de l'établi. */
const WALL = -602
/** Le bout d'établi où l'outil se pose, simplifié, avec la vraie scie : le reste est dans le projet Établi. Seuls les trous des bandes y sont aux bonnes cotes. */
export const createBench = () => {
  const paint = (color: number) => underInk(new THREE.MeshStandardMaterial({ color, roughness: 0.6 }))
  const M = { steel: material('acier'), dark: paint(0x26292c), white: paint(0xefede4) }
  const of = (...o: THREE.Object3D[]) => new THREE.Group().add(...o)
  /** Disque, ou cylindre, le long de l'axe donné. */
  const round = (m: THREE.Material, r: number, axis: 0 | 1 | 2, long: number, at: P3) => {
    const g = new THREE.CylinderGeometry(r, r, long, 40)
    if (axis === 0) g.rotateZ(Math.PI / 2)
    if (axis === 2) g.rotateX(Math.PI / 2)
    const mesh = new THREE.Mesh(g, m)
    mesh.position.set(...at)
    return mesh
  }
  const [left, right] = [-3109, -423]
  const under = -2 * PANEL
  const holes = STOP_PLACES.flatMap(stopHoles)
  return [
    { id: 'table', what: 'Tables de gauche', object: of(board([left, -PANEL, WALL], [-1509, 0, 0]), board([-1509, -PANEL, WALL], [right, 0, 0])) },
    { id: 'table', what: 'Bande sous le bord', object: of(board([left, under, -64], [right, -PANEL, 0])) },
    { id: 'table', what: 'Fond', object: of(board([left, 0, WALL - PANEL], [right, 338, WALL])) },
    { id: 'places', what: `Bagues en acier des pions : ${holes.length}`, object: of(...holes.flatMap((x) => [round(M.steel, STOP.pin.bush / 2, 1, 1, [x, under + 0.3, STOP.pin.z]), round(M.dark, STOP.pin.size / 2, 1, 1, [x, under + 0.1, STOP.pin.z])])) },
    { id: 'places', what: `Trous des molettes, écrou à griffes M8 au-dessus : ${holes.length}`, object: of(...holes.map((x) => round(M.dark, 4.5, 1, 1, [x, under + 0.2, STOP.screw.z]))) },
    { id: 'places', what: `Puces RFID : ${STOP_PLACES.length}`, object: of(...STOP_PLACES.map((s) => round(M.white, STOP.tagSize / 2, 2, 0.6, [s.x + STOP.tag, -PANEL, 0.1]))) },
    { id: 'noms', what: 'Noms des places, au marqueur', object: createMarks() },
    ...createMitreSaw(FENCE, 840).map(({ what, object }) => ({ id: 'scie', what, object })),
  ]
}
