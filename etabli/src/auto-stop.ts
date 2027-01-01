import * as THREE from 'three'
import { createMarks } from '#butee/machine'
import { PANEL, STOP, STOP_PLACES, stopHoles } from '#butee/sizes'
import { paint, rod, type Chunk } from './shapes.ts'

const of = (...o: THREE.Object3D[]) => new THREE.Group().add(...o)
/** Trous de toutes les places, dans les bandes, vus par-dessous ; une puce par place sur le chant de devant. */
export const createStopHoles = (steel: THREE.Material): Chunk[] => {
  const dark = paint(0x26292c)
  const y = -2 * PANEL
  const disc = (m: THREE.Material, r: number, x: number, z: number, low = 0.2) => rod(m, r, [x, y - low, z], [x, y + 1, z])
  const holes = STOP_PLACES.flatMap((s) => stopHoles(s).map((x) => [x, s.id] as const))
  return [
    { what: `Bagues des pions, dans les bandes : ${holes.length}`, object: of(...holes.flatMap(([x]) => [disc(steel, STOP.pin.bush / 2, x, STOP.pin.z), disc(dark, STOP.pin.size / 2, x, STOP.pin.z, 0.4)])) },
    { what: `Trous des vis, écrou à griffes M8 au-dessus : ${holes.length}`, object: of(...holes.map(([x]) => disc(dark, 4.5, x, STOP.screw.z, 0.3))) },
    { what: 'Noms des places, au marqueur', object: createMarks() },
    { what: `Puces RFID, une par place : ${STOP_PLACES.length}`, object: of(...STOP_PLACES.map((s) => rod(paint(0xefede4), STOP.tagSize / 2, [s.x + STOP.tag, -PANEL, -1], [s.x + STOP.tag, -PANEL, 0.3]))) },
  ]
}
