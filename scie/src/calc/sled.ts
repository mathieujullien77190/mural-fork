import { nb } from '#lib/ui'
import { pack, RAIL_SCREW, SHEET_T, THIN_T, type Cut, type FencePart } from './fence.ts'
import { RAIL, RAIL_X, START, layout, type Layout, type P3 } from './layout.ts'
import { boxOf, circle, outline, rect, tab, type Plate, type Point } from './plates.ts'
import { PROFILE } from './rail.ts'

/**
 * Traîneau de coupe en travers, tout en contreplaqué de 10 mm, à la demande de l'utilisateur, guidé par un seul rail à gauche du plateau. La lame y est dans une boîte.
 * `u` : distance à la face de la butée (0), positive vers soi. `rest` : place de cette face (z) quand il ne sert pas.
 */
export const SLED = {
  left: -350, right: 290, far: -450, near: 150, base: 10, slot: 1.6, rest: 170,
  /** Plus grande pièce, de l'avant à l'arrière : au-delà, il bascule devant la scie au départ. */
  deep: 300,
  /** Butée et traverse du fond : deux couches ; leur hauteur, et la face avant de la traverse. */
  fence: 20, tall: 100, back: -390,
  /** Boîte de la lame : demi-largeur dedans, hauteur d'une joue, axe de ses molettes, et son jeu au-dessus du bois. */
  box: 50, cheek: 85, knob: 100, gap: 3,
}
/** Rail de gauche : son milieu en x, son bout avant. Quatre millimètres le séparent du plateau de la scie. */
export const LEFT = { x: -335, front: 340 }
/** Le guide gêne le traîneau en dessous de cette largeur de coupe. */
export const SLED_CLEAR = SLED.right + 2
export const TONGUE = 'Languette du traîneau'
export const LEFT_SCREW = 'Vis M5 × 100 du rail de gauche, à travers la traverse'
export const CHEEK = 'Joue réglable de la boîte : à descendre au ras du bois'
/** Bas des joues quand il ne sert pas : réglé pour du 18 mm. */
export const CHEEK_REST = SLED.base + 18 + SLED.gap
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
  // ---- butée et traverse du fond : deux couches collées, des goussets les tiennent debout ----
  const H = B + SLED.tall
  const wall = rect(SLED.left, SLED.right, B, H)
  for (const [key, label, u] of [['butee', 'Butée, deux couches de 10 mm, d’équerre avec la lame', 0], ['traverse', 'Traverse du fond, deux couches de 10 mm : elle relie les deux moitiés', SLED.back - SLED.fence]] as const)
    for (const k of [0, B]) plate('traineau', key, label, 2, [z(u + k), z(u + k + B)], wall, [], on)
  for (const x of [-300, -170, 170, 270]) {
    plate('traineau', `gousset-${x}`, 'Gousset', 0, [x, x + B], [[z(SLED.fence), B], [z(SLED.fence + 70), B], [z(SLED.fence + 15), H - 10], [z(SLED.fence), H - 10]], [], on)
    const o = SLED.back - SLED.fence
    plate('traineau', `gousset-${x}`, 'Gousset', 0, [x, x + B], [[z(o - 40), B], [z(o), B], [z(o), H - 10], [z(o - 10), H - 10]], [], on)
  }
  // ---- boîte de la lame : couvercle d'un bout à l'autre ; derrière la butée, deux flancs et un fond où la lame finit sa course ----
  const w = SLED.box
  plate('traineau', 'couvercle', 'Couvercle de la boîte : il passe au-dessus de toute la ligne de coupe', 1, [H, H + B], rect(-w, w, z(SLED.back - SLED.fence), z(SLED.near)), [], on)
  const grip: Point = [B + 25, B + 75]
  for (const s of [-1, 1]) {
    const at: Point = s < 0 ? [-w - B, -w] : [w, w + B]
    plate('traineau', 'boite-lame', 'Boîte de la lame, derrière la butée', 0, at, outline(z(SLED.fence), z(SLED.near), B, H + B, { right: [tab(...grip, -B)] }), [], on)
    // joue : elle monte et descend, deux molettes dans un tasseau collé sous le couvercle
    const knobs = [-340, -50]
    const low = CHEEK_REST
    plate('traineau', `joue${s}`, CHEEK, 0, at, rect(z(SLED.back + 1), z(-1), low, low + SLED.cheek), knobs.map((u) => rect(z(u - 2.75), z(u + 2.75), low + 15, low + 80)), on)
    for (const k of [0, B]) {
      const x = s < 0 ? -w + k : w - B - k
      plate('traineau', 'tasseau', 'Tasseau des joues, deux couches de 10 mm', 0, [x, x + B], rect(z(SLED.back), z(0), H - 20, H), [], on)
    }
    for (const u of knobs) {
      const turn = (material: FencePart['material'], r: number, a: number, b: number) => add('traineau', 'molette-joue', 'Molette M5 × 25, dans un insert du tasseau', material, [Math.min(s * a, s * b), SLED.knob - r, z(u) - r], [Math.max(s * a, s * b), SLED.knob + r, z(u) + r], { ...on, round: 0 })
      turn('steel', 2.5, w - 14, w + B + 1.2)
      turn('steel', 7.5, w + B, w + B + 1.2)
      turn('red', 10, w + B + 1.2, w + B + 13)
    }
  }
  plate('traineau', 'boite-lame', '', 2, [z(SLED.near - B), z(SLED.near)], outline(-w, w, B, H, { left: [tab(...grip, B)], right: [tab(...grip, B)] }), [], on)
  return out
}
/** Trop longues pour le laser, ou de simples bandes : à la scie. */
export const SAWN: readonly string[] = ['fond', 'butee', 'traverse', 'couvercle', 'tasseau']
export const sledCuts = (l: Layout = layout(START)): Cut[] =>
  pack(sledParts(l), [
    ['Traîneau, contreplaqué de 5 mm', 'traineau-5mm', (p, t) => t === SHEET_T],
    ['Traîneau, contreplaqué de 10 mm', 'traineau-10mm', (p, t) => t === SLED.base && !SAWN.includes(p.key)],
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
    [`Contreplaqué de ${SLED.base} mm, à la scie : fond`, `${SLED.right - SLED.left} × ${SLED.near - SLED.far} mm`, 'Trop grand pour le laser'],
    [`Contreplaqué de ${SLED.base} mm, à la scie : bandes`, `4 × ${SLED.right - SLED.left} × ${SLED.tall} mm`, 'Butée et traverse du fond, collées deux par deux'],
    [`Contreplaqué de ${SLED.base} mm, à la scie : couvercle`, `${SLED.near - SLED.back + SLED.fence} × ${2 * SLED.box} mm`, 'Boîte de la lame'],
    [`Contreplaqué de ${SLED.base} mm, à la scie : tasseaux`, `4 × ${-SLED.back} × 20 mm`, 'Sous le couvercle, collés deux par deux'],
    [`Contreplaqué de ${SLED.base} mm, au laser`, 'plans plus bas', 'Joues, goussets, flancs et fond de la boîte'],
    ['Molette M5 × 25, rondelle large, insert M5 pour bois', 4, 'Joues de la boîte'],
    ['Contreplaqué de 5 mm et de 3 mm', '1 planche et 1 chute', 'Semelle, languette, équerre, butée de fin'],
  ]
  return ['| Pièce | Nombre | Où |', '|---|---|---|', ...rows.map(([a, b, c]) => `| ${a} | **${b}** | ${c} |`)].join('\n')
}
/** Pour le contrôle : une vis d'un rail, dans le chevron qu'elle traverse. */
export const RAIL_SCREWS: readonly string[] = [RAIL_SCREW, LEFT_SCREW]
