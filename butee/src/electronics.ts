import * as THREE from 'three'
import type { TakeModule } from '#lib/cad'
import { BOARD, SOCKETS, type Vec } from '#lib/hardware'
import { boardPrint, driver, lighten, material, outward } from '#lib/three'
import { box, of, paint, rod } from './forms.ts'
import { CARD, DOUBLE } from './sizes.ts'

const [X, Y] = CARD.board
/** Dos de la carte, sur ses entretoises. */
const BACK = DOUBLE + CARD.lift
/** Dessus des fiches, où entrent les fils. */
const PLUG = BACK + 13.5
/** La carte MKS DLC32 V2.1, la même que la table d'affleureuse, son choix : ses prises, dans le repère de l'outil. `motor` : broches 2B, 2A, 1A, 1B ; `limit` : signal, puis masse, de la prise « X » ; `jack` : l'axe de sa prise ronde, par-dessous ; sa fiche est en L, à la demande de l'utilisateur, le fil part tout de suite à droite : `down`, `long`, ses deux branches, celles de la fiche coudée de l'affleureuse. */
export const PLUGS = {
  top: PLUG,
  motor: { x: [0, 1, 2, 3].map((i) => X + SOCKETS.motors.X + i * SOCKETS.motors.step), y: Y - SOCKETS.motors.y },
  limit: { x: X + SOCKETS.contacts.X, y: [Y - SOCKETS.contacts.signal, Y - SOCKETS.contacts.ground] },
  jack: { x: X + SOCKETS.power[0], y: Y - 37.7, z: BACK + 6.7, down: 11, long: 13 },
} as const

/** La carte, son pilote, ses entretoises et ses fiches. `take` : la carte tirée de sa CAO ; sans elle, un bloc. */
export const createElectronics = (take: TakeModule | null): { what: string; object: THREE.Group }[] => {
  const M = { black: material('plastique-noir'), white: material('plastique-blanc'), zinc: material('acier-brosse') }
  // les dessins de la carte ont leur coin à (0, 0) et son dos à 6
  const onBoard = (o: THREE.Object3D) => {
    o.position.sub(new THREE.Vector3(0, 6, 30.8))
    return outward(new THREE.Group().add(o))
  }
  const put = (...o: THREE.Object3D[]) => {
    const g = of(...o)
    g.position.set(X, Y, BACK)
    return of(g)
  }
  const [w, h] = [BOARD.width / 2, BOARD.height / 2]
  const circuit = put(...(take ? [outward(take('carte', [0, 6, 30.8])), onBoard(boardPrint())] : [box(paint(0x17191c), [-w, -h, 0], [w, h, 12])]))
  lighten(circuit)
  const corners = [-41, 41].flatMap((x) => [-31, 31].map((y) => [X + x, Y + y]))
  const { motor, limit, jack } = PLUGS
  const mid = (motor.x[0] + motor.x[3]) / 2
  return [
    { what: 'Carte MKS DLC32 V2.1', object: circuit },
    { what: 'Pilote TMC2209, avec son dissipateur, dans la place X', object: put(onBoard(driver(-36.2))) },
    { what: `Entretoises de ${CARD.lift} mm et vis M3 × 16 : 4`, object: of(...corners.flatMap(([x, y]) => [rod(M.black, 3.5, [x, y, DOUBLE], [x, y, BACK]), rod(M.zinc, 2.75, [x, y, BACK + 1.6], [x, y, BACK + 4.6])])) },
    { what: 'Fiches du moteur et du contact, sur « X-Motor » et « X »', object: of(box(M.white, [mid - 5, motor.y - 2, BACK + 5], [mid + 5, motor.y + 2, PLUG]), box(M.white, [limit.x - 2, limit.y[0] - 2.5, BACK + 5], [limit.x + 2, limit.y[1] + 4.9, PLUG])) },
    { what: 'Fiche en L de l’alimentation, sur « POWER »', object: of(rod(M.zinc, 2.75, [jack.x, jack.y, jack.z], [jack.x, jack.y + 9, jack.z]), box(M.white, [jack.x - 4.5, jack.y - jack.down, jack.z - 4.5], [jack.x + 4.5, jack.y - 0.5, jack.z + 4.5]), rod(M.white, 3, [jack.x, jack.y - 6.5, jack.z], [jack.x + jack.long, jack.y - 6.5, jack.z] as Vec)) },
  ]
}
