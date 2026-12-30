import * as THREE from 'three'
import { inkEdges } from '#lib/three'
import { SAW, SAW_BASE } from './calc/machines.ts'
import { CENTRE_PLUG, POWER_STRIP } from './calc/power.ts'
import { cable, plug } from './power.ts'
import { rounded } from '#lib/hardware'
import { box, collect, link, paint, pair, pipe, rod, round, sides, slab, type Chunk, type Side } from './shapes.ts'

const M = {
  cast: paint(0xc6cacd, 0.5, 0.35),
  steel: paint(0xaeb4b9, 0.35, 0.8),
  blue: paint(0x1b5c94, 0.5),
  black: paint(0x232528),
  red: paint(0xc8281c, 0.5),
  blade: paint(0x3f7fc4, 0.4, 0.4),
  clear: new THREE.MeshStandardMaterial({ color: 0xe8f0f5, roughness: 0.15, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }),
}
/** Vus de côté : l'axe de la lame, puis les trois articulations du bras. `src/work.ts` les fait bouger. */
export const HUB: Side = [60, 290]
export const [ANKLE, ELBOW, NECK]: [Side, Side, Side] = [[-250, 150], [SAW.front - SAW.fence - SAW.depth + 32, 340], [-75, 270]]
/** Son câble, du moteur à sa fiche, dans la prise du bas de la multiprise de gauche ; repère de la scie. */
const PLUG: [number, number, number] = [CENTRE_PLUG[0], CENTRE_PLUG[1], CENTRE_PLUG[2] - SAW.fence]
export const SAW_LEAD = rounded([[-190, 372, -40], [-170, 330, -140], [-96, 330, -240], [-90, 180, -300], [-90, 160, -586 - SAW.fence], [-190, 160, -586 - SAW.fence], [-236, 112, PLUG[2]], [-300, PLUG[1], PLUG[2]], PLUG], 40, 6) as [number, number, number][]
/**
 * Bosch GCM 12 GDL, tête levée et reculée, d'après les photos de sa fiche. Lame, largeur, profondeur et hauteurs : cotes connues (`SAW`) ; les formes sont estimées à l'œil.
 * Repère : la lame, au ras de sa table, sur la face du guide ; z vers soi.
 */
export const createSaw = (): Chunk[] => {
  const { out, add } = collect('Scie')
  const [front, half, foot] = [SAW.front - SAW.fence, SAW.width / 2, -SAW_BASE]
  const engine: Side = [-20, 420]
  const [hub, ankle, elbow, neck] = [HUB, ANKLE, ELBOW, NECK]
  const R = SAW.blade / 2

  add('socle', ...pair(M.cast, [185, -40, -20], [300, 0, 150]), ...pair(M.cast, [205, foot + 12, 0], [290, -40, 130]), ...pair(M.cast, [195, foot, -110], [305, foot + 12, 150]), box(M.cast, [-205, foot + 12, -110], [205, -48, -20]), ...pair(M.cast, [205, foot + 12, -110], [290, -20, 0]))
  add('plateau tournant', rod(M.cast, 195, [0, foot + 14, 0], [0, -52, 0]), rod(M.blue, 176, [0, -52, 0], [0, -3, 0]), rod(M.cast, 170, [0, -3, 0], [0, 0, 0]))
  add('bras de l’onglet', box(M.blue, [-45, -58, 160], [45, -3, front - 62]), box(M.red, [-34, -3, 172], [34, 0, front - 70]), box(M.red, [-34, 0, -120], [34, 0.6, 172]), box(M.black, [-3, 0.6, -120], [3, 0.9, front - 90]))
  add('poignée de l’onglet', rod(M.steel, 12, [0, -32, front - 62], [0, -32, front - 45]), rod(M.blue, 26, [0, -32, front - 48], [0, -32, front], 22), slab(M.red, link([front - 130, -48], 18, [front - 78, -66], 9), 46, 58))
  const step: [number, number][] = [[42, 1], [330, 1], [330, 96], [262, 96], [238, 66], [118, 66], [88, 34], [42, 34]]
  add('guide', ...sides.map((k) => {
    const shape = new THREE.Shape(step.map(([x, y]) => new THREE.Vector2(k * x, y)))
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 14, bevelEnabled: false }), M.cast)
    mesh.position.z = -14
    inkEdges(mesh, shape, 14, 1)
    return mesh
  }), ...pair(M.blue, [275, 68, 0], [322, 90, 0.8]))
  // tirées jusqu'à 3 mm des tables, à la demande de l'utilisateur, pour voir ce que ça donne
  const tip = SAW.open / 2
  add('rallonges ouvertes', ...sides.flatMap((k) => [rod(M.steel, 6, [k * 200, -52, 30], [k * (tip - 12), -52, 30]), rod(M.steel, 6, [k * 200, -52, 110], [k * (tip - 12), -52, 110])]), ...pair(M.cast, [tip - 42, -14, 5], [tip, 0, 135]), ...pair(M.cast, [tip - 16, -70, 5], [tip, -14, 135]), ...sides.map((k) => rod(M.red, 9, [k * 296, -22, 150], [k * 296, -22, 172])))

  // ---- bras : biseau, cheville, coude, tête ; plié, il ne recule pas plus loin que le coude ----
  add('réglage du biseau', rod(M.blue, 78, [0, 32, -60], [0, 32, -22]), rod(M.cast, 62, [0, 32, -185], [0, 32, -60]), rod(M.black, 7, [70, 32, -160], [130, 70, -170]), rod(M.red, 12, [130, 70, -170], [148, 81, -173]))
  const bosses = (at: Side, r: number, x: number) => [rod(M.cast, r, [-x, at[1], at[0]], [x, at[1], at[0]]), rod(M.black, r * 0.45, [-x - 3, at[1], at[0]], [x + 3, at[1], at[0]])]
  add('pied du bras', slab(M.cast, link([-150, 42], 46, ankle, 32), -38, 38), ...bosses(ankle, 20, 62))
  add('bras articulé, arrière', ...[[40, 58], [-58, -40]].map(([a, b]) => slab(M.cast, link(ankle, 28, elbow, 31), a, b)), ...bosses(elbow, 20, 62))
  add('bras articulé, avant', ...[[20, 38], [-38, -20]].map(([a, b]) => slab(M.cast, link(elbow, 31, neck, 26), a, b)), ...bosses(neck, 18, 42))
  add('charnières du bras', box(M.cast, [-34, 118, -236], [34, 190, -205]), box(M.cast, [-112, 126, -214], [-20, 182, -194]), rod(M.cast, 17, [-108, 116, -190], [-108, 192, -190]), box(M.cast, [-112, 126, -186], [-20, 182, -166]), box(M.cast, [-34, 126, -186], [30, 236, -120]))

  // ---- tête ----
  const cover = new THREE.Shape()
  cover.absarc(hub[0], hub[1], R + 18, 0.25, Math.PI + 0.75, false)
  cover.closePath()
  const guard = new THREE.Shape()
  guard.absarc(hub[0], hub[1], R + 14, Math.PI + 0.75, 2 * Math.PI + 0.25, false)
  guard.closePath()
  const teeth = 60
  const disc = new THREE.Shape(Array.from({ length: teeth * 2 }, (_, i) => {
    const [r, a] = [i % 2 ? R - 7 : R, ((i + (i % 2 ? 0.6 : 0)) * Math.PI) / teeth]
    return new THREE.Vector2(hub[0] + r * Math.cos(a), hub[1] + r * Math.sin(a))
  }))
  add('lame de 305 mm', slab(M.blade, disc, -1.4, 1.4, false), rod(M.steel, 24, [-6, hub[1], hub[0]], [6, hub[1], hub[0]]))
  add('carter', slab(M.cast, cover, -24, 24), box(M.black, [-26, 435, 70], [26, 470, 150]))
  add('protecteur transparent', slab(M.clear, guard, -17, 17), slab(M.black, link(hub, 15, [-22, 165], 8), -34, -28))
  add('carter de courroie', slab(M.blue, link(hub, 50, engine, 74), 26, 68))
  add('moteur de 2000 W', rod(M.cast, 68, [-44, engine[1], engine[0]], [-24, engine[1], engine[0]]), rod(M.blue, 62, [-150, engine[1], engine[0]], [-44, engine[1], engine[0]]), rod(M.black, 64, [-218, engine[1], engine[0]], [-150, engine[1], engine[0]]), rod(M.black, 52, [-234, engine[1], engine[0]], [-218, engine[1], engine[0]]))
  add('support de tête', slab(M.cast, link(neck, 30, [30, 330], 48), -19, 19))
  const grip = link([66, 470], 46, [112, SAW.top - 28], 28)
  grip.holes.push(new THREE.Path(link([76, 505], 20, [104, SAW.top - 52], 13).getPoints(round / 2)))
  add('poignée', slab(M.blue, grip, -17, 17), rod(M.black, 21, [0, SAW.top - 22, 92], [0, SAW.top - 22, 134]), box(M.red, [-8, SAW.top - 66, 92], [8, SAW.top - 48, 116]))
  add('sortie de sciure', pipe(M.black, 24, [[-62, 330, -120], [-62, 345, -80], [-62, 300, -52], [-58, 230, -46], [-46, 170, -34]]), rod(M.black, 30, [-46, 172, -34], [-30, 128, -22], 36))
  // il passe sous la scie avant de remonter à sa prise, à la demande de l'utilisateur
  add('câble', cable(SAW_LEAD, 'lead'), ...plug(PLUG[0] - POWER_STRIP.plug.long, PLUG[1], PLUG[2], 1))
  for (const { object } of out) object.position.z = SAW.fence
  return out
}
