import { nb } from '#lib/ui'
import { pack, RAIL_SCREW, SHEET_T, THIN_T, type Cut, type FencePart } from './fence.ts'
import { RAIL, RAIL_X, START, layout, TALL, THIN, type Layout, type P3 } from './layout.ts'
import { boxOf, circle, outline, rect, tab, type Plate, type Point } from './plates.ts'
import { PROFILE } from './rail.ts'

/**
 * Traîneau de coupe en travers, guidé par un seul rail à gauche du plateau, à la demande de l'utilisateur.
 * `u` : distance à la face de la butée (0), positive vers soi. `rest` : place de cette face (z) quand il ne sert pas.
 */
export const SLED = {
  left: -350, right: 290, far: -460, near: 140, base: 10, slot: 1.6, rest: 170,
  /** Plus grande pièce, de l'avant à l'arrière : au-delà, il bascule devant la scie au départ. */
  deep: 300,
  /** Au-dessus de la lame : pont collé sur chaque butée, et bloc qui la cache quand elle ressort. */
  bridge: 80, guard: 58,
}
/** Rail de gauche : son milieu en x, son bout avant. Quatre millimètres le séparent du plateau de la scie. */
export const LEFT = { x: -335, front: 340 }
/** Le guide gêne le traîneau en dessous de cette largeur de coupe. */
export const SLED_CLEAR = SLED.right + 2
export const TONGUE = 'Languette du traîneau'
export const LEFT_SCREW = 'Vis M5 × 100 du rail de gauche, à travers la traverse'
export const JOINER = 'Raccord droit de 100 mm, dans les fentes'
export const leftRailEnd = (l: Layout): number => Math.max(LEFT.front - PROFILE.bar, l.end)
/** Cales entre la traverse de gauche et le rail (z). */
export const spacersAt = (l: Layout): number[] => {
  const beam = edgeBeam(l)
  const [a, b] = [beam.to[2] - 40, Math.max(leftRailEnd(l), beam.from[2]) + 40]
  return [a, (a + b) / 2, b]
}
export const edgeBeam = (l: Layout) => l.pieces.filter((p) => p.name === 'Traverse de sortie').sort((a, b) => a.from[0] - b.from[0])[0]

export const sledParts = (l: Layout): FencePart[] => {
  const out: FencePart[] = []
  type Extra = Partial<FencePart>
  const add = (part: FencePart['part'], key: string, label: string, material: FencePart['material'], from: P3, to: P3, extra: Extra = {}) => out.push({ part, key, label, material, from, to, moving: false, on: 'gauche', ...extra })
  const plate = (part: FencePart['part'], key: string, label: string, axis: 0 | 1 | 2, [a, b]: Point, line: Point[], holes: Point[][], extra: Extra = {}) => {
    const p: Plate = { axis, outline: line, holes }
    const [from, to] = boxOf(p, a, b)
    add(part, key, label, 'ply', from, to, { plate: p, ...extra })
  }
  const [top, bottom] = [RAIL.top, RAIL.top - RAIL.high]
  const [x0, x1] = [LEFT.x - RAIL.wide / 2, LEFT.x + RAIL.wide / 2]
  const end = leftRailEnd(l)
  const front = l.rails.front

  // ---- le rail, et le bout qui prolonge celui de devant jusqu'au coin ----
  add('rail-traineau', 'rail-gauche', `Rail du traîneau : ${PROFILE.name}, ${nb(LEFT.front - end)} mm`, 'alu', [x0, bottom, end], [x1, top, LEFT.front], { look: 'rail' })
  add('rail-traineau', 'rail-coin', `Bout du rail de devant : ${nb(RAIL_X.from - x1)} mm`, 'alu', [x1, bottom, front - 10], [RAIL_X.from, top, front + 10], { look: 'rail', on: 'devant' })
  for (const s of [-1, 1]) add('rail-traineau', `raccord-${s}`, JOINER, 'steel', [RAIL_X.from - 50, top - 15, front + s * 6 - 2], [RAIL_X.from + 50, top - 5, front + s * 6 + 2], { on: 'devant' })
  // ---- équerre du coin, dessous : deux couches ; ses trous larges laissent régler ----
  const feet: Point[] = [[-318, front], [-295, front], [LEFT.x, 302], [LEFT.x, 256]]
  const corner: Point[] = [[x0, 240], [x1, 240], [x1, 280], [-285, 320], [-285, 340], [x0, 340]]
  for (const t of [[bottom - 2 * SHEET_T, bottom - SHEET_T], [bottom - SHEET_T, bottom]] as Point[]) plate('rail-traineau', 'coin', 'Équerre du coin, deux couches de 5 mm', 1, t, corner, feet.map((p) => circle(...p, 3.25)))
  for (const [x, z] of feet) {
    const y = bottom - 2 * SHEET_T
    add('rail-traineau', 'coin', '', 'steel', [x - 2.5, y, z - 2.5], [x + 2.5, y + 16, z + 2.5], { round: 1 })
    add('rail-traineau', 'coin', '', 'steel', [x - 4.6, y - 3, z - 4.6], [x + 4.6, y, z + 4.6], { round: 1 })
  }
  // ---- cales contre la traverse du bord gauche, et leurs vis ----
  const beam = edgeBeam(l)
  spacersAt(l).forEach((z, i) => {
    add('rail-traineau', `cale-gauche-${i}`, `Cale en chevron, rabotée à ${nb(beam.from[0] - x1)} mm`, 'pine', [x1, -62, z - 30], [beam.from[0], -20, z + 30])
    const screw = (r: number, a: number, b: number) => add('rail-traineau', `vis-gauche-${i}`, LEFT_SCREW, 'steel', [a, top - 30 - r, z - r], [b, top - 30 + r, z + r], { round: 0 })
    const head = beam.to[0] + 1.2
    screw(2.5, head - 100, head)
    screw(7.5, beam.to[0], head)
    screw(4.2, head, head + 5)
  })
  // ---- butée de fin de course, dans la fente : la lame ne ressort jamais du bloc ----
  const stop = SLED.far - 15
  plate('rail-traineau', 'fin', 'Butée de fin de course', 1, [top, top + SHEET_T], rect(x0, x1, stop - 15, stop + 15), [circle(LEFT.x, stop, 2.75)])
  add('rail-traineau', 'fin', '', 'steel', [LEFT.x - 2.5, top - 5, stop - 2.5], [LEFT.x + 2.5, top + SHEET_T, stop + 2.5], { round: 1 })
  add('rail-traineau', 'fin', '', 'steel', [LEFT.x - 4.6, top + SHEET_T, stop - 4.6], [LEFT.x + 4.6, top + SHEET_T + 2.8, stop + 4.6], { round: 1 })

  // ==== le traîneau, posé sur la scie ====
  const on: Extra = { on: 'traineau', moving: true }
  const z = (u: number) => SLED.rest + u
  const B = SLED.base
  plate('traineau', 'fond', `Fond du traîneau : contreplaqué de ${B} mm, ${SLED.right - SLED.left} × ${SLED.near - SLED.far} mm`, 1, [0, B], [
    [SLED.left, z(SLED.far)], [-SLED.slot, z(SLED.far)], [-SLED.slot, z(122)], [SLED.slot, z(122)], [SLED.slot, z(SLED.far)], [SLED.right, z(SLED.far)], [SLED.right, z(SLED.near)], [SLED.left, z(SLED.near)],
  ], [], on)
  // sous le fond, deux bandes percées ; la languette passe dedans et descend dans la fente. Joints décalés : rien ne dépasse 390 mm
  const tenons = [-420, -300, -160, -20, 100].map((c): Point => [z(c - 15), z(c + 15)])
  const within = (a: number, b: number) => tenons.filter(([p, q]) => p >= a && q <= b)
  const cutAt = (joint: number): Point[] => [[z(SLED.far), z(joint)], [z(joint), z(SLED.near)]]
  for (const [y, joint] of [[-2 * SHEET_T, -120], [-SHEET_T, -200]])
    for (const [a, b] of cutAt(joint)) plate('traineau', 'semelle', 'Semelle du traîneau, deux couches de 5 mm', 1, [y, y + SHEET_T], rect(x0, x1, a, b), within(a, b).map(([p, q]) => rect(LEFT.x - THIN_T, LEFT.x + THIN_T, p, q)), on)
  for (const [x, joint] of [[LEFT.x - THIN_T, -230], [LEFT.x, -90]])
    for (const [a, b] of cutAt(joint)) plate('traineau', 'languette', TONGUE, 0, [x, x + THIN_T], outline(a, b, top - 4.5, -2 * SHEET_T, { high: within(a, b).map(([p, q]) => tab(p, q, 2 * SHEET_T)) }), [], on)
  for (const [key, label, u] of [['butee', 'Butée : chevron dégauchi, d’équerre avec la lame', 0], ['traverse', 'Traverse du fond : chevron, il relie les deux moitiés', SLED.far]] as const) {
    add('traineau', key, label, 'pine', [SLED.left, B, z(u)], [SLED.right, B + TALL, z(u + THIN)], on)
    add('traineau', `pont-${key}`, 'Pont collé au-dessus de la lame', 'pine', [-SLED.bridge, B + TALL, z(u)], [SLED.bridge, B + 2 * TALL, z(u + THIN)], on)
  }
  add('traineau', 'cache', 'Cache-lame : bouts de chevron collés', 'pine', [-SLED.guard, B, z(THIN)], [SLED.guard, B + 2 * TALL, z(SLED.near)], on)
  return out
}
export const sledCuts = (l: Layout = layout(START)): Cut[] =>
  pack(sledParts(l), [
    ['Traîneau, contreplaqué de 5 mm', 'traineau-5mm', (p, t) => t === SHEET_T],
    ['Languette du traîneau, contreplaqué de 3 mm', 'traineau-3mm', (_, t) => t === THIN_T],
  ])
export const sledList = (l: Layout): string => {
  const rows: [string, string | number, string][] = [
    [`Barre du même lot que le guide, ${PROFILE.name}`, `${nb(LEFT.front - leftRailEnd(l))} mm`, 'Rail de gauche'],
    ['Chute du même profilé', `${nb(RAIL_X.from - LEFT.x - 10)} mm`, 'Prolonge le rail de devant jusqu’au coin'],
    ['Raccord droit pour fente de 6, 100 mm, avec ses vis', 2, 'Bout du rail de devant'],
    ['Vis M5 × 100, rondelle large, écrou marteau', spacersAt(l).length, 'Rail de gauche, à travers la traverse'],
    ['Vis M5 × 16, écrou marteau', 4, 'Équerre du coin'],
    ['Vis M5 × 10, écrou marteau', 1, 'Butée de fin de course'],
    [`Contreplaqué de ${SLED.base} mm`, `${SLED.right - SLED.left} × ${SLED.near - SLED.far} mm`, 'Fond, à couper à la scie : trop grand pour le laser'],
    [`Chevron de ${THIN} × ${TALL}`, `2 × ${SLED.right - SLED.left} mm`, 'Butée et traverse du fond'],
    [`Chevron de ${THIN} × ${TALL}`, `2 × ${2 * SLED.bridge} mm`, 'Ponts'],
    [`Chevron de ${THIN} × ${TALL}`, `4 × ${SLED.near - THIN} mm`, 'Cache-lame, collés deux par deux'],
    ['Contreplaqué de 5 mm et de 3 mm', '1 planche et 1 chute', 'Semelle, languette, équerre, butée de fin'],
  ]
  return ['| Pièce | Nombre | Où |', '|---|---|---|', ...rows.map(([a, b, c]) => `| ${a} | **${b}** | ${c} |`)].join('\n')
}
/** Pour le contrôle : une vis d'un rail, dans le chevron qu'elle traverse. */
export const RAIL_SCREWS: readonly string[] = [RAIL_SCREW, LEFT_SCREW]
