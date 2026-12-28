import { CONTACT, NEMA17, PULLEY, SOCKETS } from '#lib/hardware'
import { nb } from '#lib/ui'
import { FENCE_START, RAIL, RAIL_X, SAW, SHIM, START, layout, TALL, THIN, type Layout, type P3 } from './layout.ts'
import { INERTIA, PROFILE } from './rail.ts'
import { boxOf, circle, nutSlot, outline, rect, tab, type Plate, type Point } from './plates.ts'

/** Guide parallèle : ce qui s'ajoute au bois de `layout.ts`. Chaque pièce occupe une boîte ; la 3D, les plans et les contrôles en sortent. */
export type FenceMaterial = 'alu' | 'steel' | 'dark' | 'ply' | 'belt' | 'red' | 'foam' | 'white' | 'pine'
export type FenceId = 'rails-guide' | 'chariots' | 'molettes' | 'moteurs-guide' | 'courroies-guide' | 'contacts-guide' | 'carte' | 'rail-traineau' | 'traineau'
/** Ce qui s'ajoute plus tard : sans lui, le guide marche à la main. */
export const KIT: readonly string[] = ['moteurs-guide', 'courroies-guide', 'contacts-guide', 'carte', 'cables-guide']
/** Ce qui part quand on enlève le guide, à la demande de l'utilisateur : il se lève tout droit, les rails restent. */
export const LIFTED: readonly string[] = ['guide', 'chariots', 'molettes']
export interface FencePart {
  part: FenceId
  key: string
  label: string
  from: P3
  to: P3
  material: FenceMaterial
  /** Se déplace avec le guide. */
  moving: boolean
  /** Ce qui la porte : un des deux rails, le guide, le châssis ; pour le traîneau (`sled.ts`), son rail, lui-même, et ses cales de serrage. */
  on: Side | 'guide' | 'châssis' | 'gauche' | 'traineau' | 'presseur'
  /** Cylindre, le long de cet axe ; `sides` : 6 pour un écrou. */
  round?: 0 | 1 | 2
  sides?: number
  plate?: Plate
  /** Dessinée en détail par la vue 3D ; ici, la place qu'elle prend. */
  look?: 'rail' | 'contact' | 'moteur' | 'poulie' | 'renvoi' | 'courroie' | 'molette' | 'carte'
}
export type Side = 'devant' | 'derrière'
export const SIDES: readonly Side[] = ['devant', 'derrière']
/** Vers le dehors de la table. */
export const outOf = (side: Side): 1 | -1 => (side === 'devant' ? 1 : -1)
export const railOf = (l: Layout, side: Side): number => (side === 'devant' ? l.rails.front : l.rails.rear)

const half = SAW.blade.kerf / 2
/** Contreplaqué des chariots et du kit, choix de l'utilisateur ; les cales sont dans le 3 mm des gabarits. */
export const [SHEET_T, THIN_T] = [5, 3]
/** Chariot : longueur, et dessus de la semelle, sous le plateau pour que la planche passe au-dessus. */
export const SHOE = { long: 150, top: RAIL.top + 2 * SHEET_T, inner: -10, outer: 20 }
/** Courroie : ligne moyenne du brin pincé (du milieu du rail, vers le dehors), axe des poulies, hauteur du milieu des dents. */
export const BELT = { strand: 33.7, off: 33.7 + PULLEY.radius, y: -36 }
export const IDLER_X = -45
/** Face du moteur, contre le dessous de la planche du haut. */
export const MOTOR_Y = RAIL.top - RAIL.high - SHEET_T
export const RAIL_SCREW = 'Vis M5 × 70 du rail, à travers le chevron'
export const RAIL_SHIM = 'Cale de 3 mm entre le bord du plateau et le rail, à demeure'
/** Languette collée sous la semelle de devant : elle glisse dans la fente du dessus du rail. */
export const KEY = 'Languette du chariot de devant'
export const motorX = (l: Layout): number => RAIL_X.to(l) - 29
/** Contact : milieu de ses oreilles, vers le dehors, et hauteur. */
export const SWITCH_AT = { off: 14, y: -18.5 }
/** Boîte de la carte : vissée devant la poutre basse de devant, entre les poteaux ; `up` : plus haut que son milieu, pour rester au-dessus des poutres en profondeur. */
export const BOX = { half: [70, 60], deep: 55, board: 15, up: 32, bolts: -17 } as const
export const boxAt = (l: Layout): P3 => {
  const beam = l.pieces.find((p) => p.name === 'Poutre basse, en largeur')!
  return [l.right - 204, (beam.from[1] + beam.to[1]) / 2 + BOX.up, beam.to[2]]
}
/** Largeur de coupe quand le guide touche les contacts, au bout droit. */
export const homeOf = (l: Layout): number => RAIL_X.to(l) - CONTACT.high - SHOE.long - half
export const PULLOFF = 1.5
/** Largeur de coupe : de la dent de droite à la face du guide (mm). */
export const cutRange = (l: Layout) => ({ min: 20, max: Math.floor((homeOf(l) - PULLOFF) / 10) * 10 })
export const START_CUT = FENCE_START - half

/** Vis d'un rail (x). Derrière, leurs têtes passent entre les traverses. */
export const screwsAt = (l: Layout, side: Side): number[] => {
  const [a, b] = [RAIL_X.from + 45, RAIL_X.to(l) - 26]
  if (side === 'devant') {
    const first = l.right - l.settings.right + 40
    return [0, 1, 2, 3].map((i) => first + ((b - first) * i) / 3)
  }
  const mids = l.pieces.filter((p) => p.name === 'Traverse de sortie').map((p) => (p.from[0] + p.to[0]) / 2).filter((x) => x > a)
  // la dernière, à côté de la dernière traverse, jamais dessus
  const last = mids[mids.length - 1]
  return [RAIL_X.from + 15, ...mids.slice(1).map((x, i) => (x + mids[i]) / 2), Math.abs(b - last) < 45 ? last - 45 : b]
}

export const fenceParts = (l: Layout): FencePart[] => {
  const out: FencePart[] = []
  const [x0, x1] = [RAIL_X.from, RAIL_X.to(l)]
  const [w, f, xm] = [RAIL.wide / 2, FENCE_START, motorX(l)]
  const railBottom = RAIL.top - RAIL.high
  type Extra = Partial<Pick<FencePart, 'moving' | 'round' | 'sides' | 'look' | 'plate'>>

  for (const side of SIDES) {
    const [rail, s] = [railOf(l, side), outOf(side)]
    /** `o` : distance au milieu du rail, vers le dehors. */
    const z = (o: number) => rail + s * o
    const add = (part: FenceId, key: string, label: string, material: FenceMaterial, from: P3, to: P3, extra: Extra = {}) => out.push({ part, key: `${key}-${side}`, label, material, from, to, moving: false, on: side, ...extra })
    const slab = (part: FenceId, key: string, label: string, material: FenceMaterial, [xa, xb]: Point, [ya, yb]: Point, [oa, ob]: Point, extra: Extra = {}) =>
      add(part, key, label, material, [xa, ya, Math.min(z(oa), z(ob))], [xb, yb, Math.max(z(oa), z(ob))], extra)
    /** Cylindre debout (axe y) ou couché (axe x ou z) : centre de son premier bout, puis longueur ; en z, la longueur va vers le dehors. */
    const rod = (part: FenceId, key: string, label: string, material: FenceMaterial, r: number, axis: 0 | 1 | 2, [x, y, o]: P3, long: number, extra: Extra = {}) => {
      const [a, b] = [[x, y, o], [x, y, o]]
      b[axis] += long
      slab(part, key, label, material, axis === 0 ? [a[0], b[0]] : [x - r, x + r], axis === 1 ? [a[1], b[1]] : [y - r, y + r], axis === 2 ? [a[2], b[2]] : [o - r, o + r], { round: axis, ...extra })
    }
    /** Planche : épaisseur le long de `axis`, contour et trous en (x, o), (x, y) ou (o, y). */
    const plate = (part: FenceId, key: string, label: string, axis: 0 | 1 | 2, [a, b]: Point, line: Point[], holes: Point[][] = [], moving = false) => {
      const put = (pts: Point[]) => pts.map(([u, v]): Point => (axis === 0 ? [z(u), v] : axis === 1 ? [u, z(v)] : [u, v]))
      const p: Plate = { axis, outline: put(line), holes: holes.map(put) }
      const [from, to] = boxOf(p, ...((axis === 2 ? [z(a), z(b)].sort((q, r) => q - r) : [a, b]) as Point))
      add(part, key, label, 'ply', from, to, { plate: p, moving })
    }

    // ---- rail, et ses vis à travers le chevron du plateau, dans la fente basse. Trou large dans le bois : le rail se règle en hauteur ----
    slab('rails-guide', 'rail', `Rail ${side} : ${PROFILE.name}, ${nb(x1 - x0)} mm`, 'alu', [x0, x1], [railBottom, RAIL.top], [-w, w], { look: 'rail' })
    for (const x of screwsAt(l, side)) {
      const screw = (material: FenceMaterial, r: number, a: number, long: number) => rod('rails-guide', `vis-rail-${x}`, RAIL_SCREW, material, r, 2, [x, RAIL.top - 30, a], long)
      // deux rondelles : la vis s'arrête avant le fond de la fente
      const back = -w - SHIM.thick - SHIM.back - THIN
      screw('steel', 2.5, back - 2.4, 70)
      screw('steel', 7.5, back - 2.4, 2.4)
      screw('steel', 4.2, back - 7.4, 5)
      slab('rails-guide', `cale-rail-${x}`, RAIL_SHIM, 'ply', [x - SHIM.long / 2, x + SHIM.long / 2], [railBottom, RAIL.top], [-w - SHIM.thick, -w])
    }

    // ---- chariot : semelle en deux couches ; dehors, une joue qui tient par ses tenons. Devant, joue double contre le rail et languette dans sa fente ----
    const front = side === 'devant'
    const label = `Chariot ${side}, contreplaqué de ${SHEET_T} mm`
    const carriage = (axis: 0 | 1 | 2, t: Point, line: Point[], holes: Point[][] = []) => plate('chariots', 'chariot', label, axis, t, line, holes, true)
    const [low, mid] = [RAIL.top, RAIL.top + SHEET_T]
    const tenons: Point[] = [[f + 70, f + 95], [f + 118, f + 143]]
    const knobAt: Point = [f + THIN / 2, 0]
    const fixed: Point[] = front ? [[f + 10, 5], [f + 48, 5]] : []
    const cheek = front ? 10 : 15
    carriage(1, [low, mid], outline(f, f + SHOE.long, SHOE.inner, SHOE.outer, { high: tenons.map(([a, b]) => tab(a, b, cheek - SHOE.outer)) }), [
      circle(...knobAt, 2.75), ...fixed.map((p) => circle(...p, 5)), ...(front ? tenons.map(([a, b]) => rect(a, b, -THIN_T, THIN_T)) : []),
    ])
    carriage(1, [mid, SHOE.top], outline(f, f + SHOE.long, SHOE.inner, SHOE.outer), [circle(...knobAt, 2.75), ...fixed.map((p) => circle(...p, 3))])
    const clampHoles: Point[] = [f + 11, f + 39].flatMap((x) => [BELT.y - 6, BELT.y + 6].map((y): Point => [x, y]))
    for (let o = cheek; o < SHOE.outer; o += SHEET_T)
      carriage(2, [o, o + SHEET_T], outline(f, f + SHOE.long, -51, low, { high: tenons.map(([a, b]) => tab(a, b, SHEET_T)) }), clampHoles.map((p) => circle(...p, o === 10 ? 3.2 : 1.7)))
    // deux épaisseurs de 3 mm dans une fente de 6,4 : le reste se rattrape au ruban
    if (front) for (const t of [[-THIN_T, 0], [0, THIN_T]] as Point[]) plate('chariots', 'chariot', KEY, 2, t, outline(f + 65, f + 146, low - 4.5, low, { high: tenons.map(([a, b]) => tab(a, b, SHEET_T)) }), [], true)
    plate('chariots', 'cale', `Cale de ${THIN_T} mm sous le guide`, 1, [SHOE.top, 1], outline(f, f + THIN, SHOE.inner, SHOE.outer), [circle(...knobAt, 2.75), ...fixed.map((p) => circle(...p, 3))], true)
    // le guide se met d'équerre une fois sur le chariot de devant, puis ces deux vis le gardent
    for (const [x, o] of fixed) rod('chariots', `equerre-${x}`, 'Vis M5 × 25 fraisée, dans un insert du guide', 'steel', 2.5, 1, [x, low, o], 25, { moving: true })

    // ---- molette : tige M5, écrou marteau dans la fente du rail ----
    const knob = (text: string, material: FenceMaterial, r: number, y: number, tall: number, extra: Extra = {}) => out.push({ part: 'molettes', key: `molette-${side}`, label: text, material, from: [knobAt[0] - r, y, rail - r], to: [knobAt[0] + r, y + tall, rail + r], moving: true, on: 'guide', round: 1, ...extra })
    knob(`Molette ${side} : tige M5, écrou marteau dans le rail`, 'steel', 2.5, RAIL.top - 6, 90)
    knob('', 'steel', 7.5, 1 + TALL, 1.2)
    knob('', 'red', 20, 2.2 + TALL, 16, { look: 'molette' })

    // ==== kit moteur : tout ce qui suit s'ajoute après ====
    // ---- pince de la courroie : trois couches contre la joue, une plaque alu, quatre vis M3 dont les têtes sont dans la joue ----
    const clamp = outline(f + 5, f + 45, BELT.y - 9, BELT.y + 9)
    for (const t of [[20, 25], [25, 30], [30, 33]] as Point[]) plate('courroies-guide', 'pince', 'Pince de la courroie', 2, t, clamp, clampHoles.map((p) => circle(...p, 1.7)), true)
    slab('courroies-guide', 'pince', '', 'alu', [f + 5, f + 45], [BELT.y - 9, BELT.y + 9], [34.4, 36.4], { moving: true })
    for (const [x, y] of clampHoles) {
      rod('courroies-guide', 'pince', '', 'steel', 1.5, 2, [x, y, 15], 25, { moving: true })
      rod('courroies-guide', 'pince', '', 'steel', 2.75, 2, [x, y, 12], 3, { moving: true })
      rod('courroies-guide', 'pince', '', 'steel', 3.1, 2, [x, y, 36.4], 2.4, { moving: true, sides: 6 })
    }
    // ---- courroie en boucle, à plat : une boîte par brin ----
    for (const k of [-1, 1]) slab('courroies-guide', 'courroie', 'Courroie GT2 de 6 mm, en boucle', 'belt', [IDLER_X, xm], [BELT.y - 3, BELT.y + 3], [BELT.off + k * PULLEY.radius - 0.7, BELT.off + k * PULLEY.radius + 0.7], { look: 'courroie' })
    // ---- moteur debout : face contre la planche du haut, corps emboîté dans celle du bas ----
    const m = NEMA17.size / 2
    const feet: Point[] = [[xm - 22, 0], [xm + 22, 0]]
    const under = MOTOR_Y - SHEET_T
    const deck = outline(xm - 29, x1, -9, 66)
    plate('moteurs-guide', 'support', 'Support du moteur, deux couches de 5 mm', 1, [MOTOR_Y, railBottom], deck, [...feet.map((p) => circle(...p, 2.75)), circle(xm, BELT.off, 11.3), ...[-15.5, 15.5].flatMap((a) => [-15.5, 15.5].map((b) => circle(xm + a, BELT.off + b, 1.7)))])
    plate('moteurs-guide', 'support', '', 1, [under, MOTOR_Y], deck, [...feet.map((p) => circle(...p, 2.75)), rect(xm - m - 0.3, xm + m + 0.3, BELT.off - m - 0.3, BELT.off + m + 0.3)])
    slab('moteurs-guide', 'moteur', `Moteur NEMA 17, ${side}`, 'dark', [xm - m, xm + m], [MOTOR_Y - NEMA17.body, MOTOR_Y], [BELT.off - m, BELT.off + m], { look: 'moteur' })
    for (const a of [-15.5, 15.5]) for (const b of [-15.5, 15.5]) rod('moteurs-guide', 'support', '', 'steel', 2.75, 1, [xm + a, railBottom, BELT.off + b], 3)
    rod('moteurs-guide', 'poulie', 'Poulie GT2 de 16 dents', 'alu', PULLEY.hubRadius, 1, [xm, BELT.y - PULLEY.hub, BELT.off], PULLEY.hub + PULLEY.back, { look: 'poulie' })
    // ---- renvoi : il coulisse sous le rail, c'est lui qui tend la courroie ----
    const slide: Point[] = [[x0 + 8, 0], [x0 + 24, 0]]
    for (const t of [[under, MOTOR_Y], [MOTOR_Y, railBottom]] as Point[]) plate('courroies-guide', 'renvoi', 'Support du renvoi, deux couches de 5 mm', 1, t, outline(x0, x0 + 32, -9, 48), [...slide.map((p) => circle(...p, 2.75)), circle(IDLER_X, BELT.off, 2.6)])
    rod('courroies-guide', 'poulie-renvoi', 'Poulie de renvoi, sur roulement', 'alu', PULLEY.hubRadius, 1, [IDLER_X, BELT.y - 4.5, BELT.off], 9, { look: 'renvoi' })
    const post = (r: number, y: number, tall: number, sides?: number) => rod('courroies-guide', 'renvoi', '', 'steel', r, 1, [IDLER_X, y, BELT.off], tall, sides ? { sides } : {})
    post(2.5, under, 35)
    post(4.6, under - 5, 5)
    post(4.6, railBottom, 4, 6)
    post(4, railBottom + 4, 7.5)
    post(4.6, BELT.y + 4.5, 5, 6)
    // vis M5 des deux supports, dans la fente du dessous
    for (const [part, key, list] of [['moteurs-guide', 'support', feet], ['courroies-guide', 'renvoi', slide]] as const)
      for (const [x, o] of list) {
        rod(part, key, '', 'steel', 2.5, 1, [x, under, o], 16)
        rod(part, key, '', 'steel', 4.6, 1, [x, under - 3, o], 3)
      }
    // ---- contact, sur une planche vissée au bout du rail ----
    const ears = [-1, 1].map((k): Point => [SWITCH_AT.off, SWITCH_AT.y + k * CONTACT.holes])
    const ends: Point[] = [[0, RAIL.top - 10], [0, RAIL.top - 30]]
    plate('contacts-guide', 'patte', 'Support du contact, au bout du rail', 0, [x1, x1 + SHEET_T], outline(-9, 30, -51, -4), [...ends.map((p) => circle(...p, 2.75)), ...ears.map((p) => circle(...p, 1.7))])
    for (const [o, y] of ends) rod('contacts-guide', 'patte', '', 'steel', 4.6, 0, [x1 + SHEET_T, y, o], 2.8)
    for (const [o, y] of ears) rod('contacts-guide', 'patte', '', 'steel', 3.1, 0, [x1 + SHEET_T, y, o], 2.4, { sides: 6 })
    slab('contacts-guide', 'contact', `Contact de fin de course, ${side}`, 'dark', [x1 - CONTACT.high, x1], [SWITCH_AT.y - 13.5, SWITCH_AT.y + 13.5], [SWITCH_AT.off - 3.5, SWITCH_AT.off + 14.5], { look: 'contact' })
  }

  // ---- boîte de la carte, contreplaqué de 5 mm à tenons ; les câbles entrent par-dessous, à travers une mousse fendue ----
  const [bx, by, bz] = boxAt(l)
  const [hx, hy] = BOX.half
  const T = SHEET_T
  const add = (key: string, label: string, material: FenceMaterial, from: P3, to: P3, extra: Extra = {}) => out.push({ part: 'carte', key, label, material, from, to, moving: false, on: 'châssis', ...extra })
  const wall = (key: string, label: string, axis: 0 | 1 | 2, [a, b]: Point, line: Point[], holes: Point[][] = []) => {
    const move = (pts: Point[]) => pts.map(([u, v]): Point => (axis === 0 ? [bz + u, by + v] : axis === 1 ? [bx + u, bz + v] : [bx + u, by + v]))
    const p: Plate = { axis, outline: move(line), holes: holes.map(move) }
    const at = [bx, by, bz][axis]
    const [from, to] = boxOf(p, at + a, at + b)
    add(key, label, 'ply', from, to, { plate: p })
  }
  const [grips, name] = [[[-40, -15], [15, 40]] as Point[], 'Boîte de la carte']
  const bolts: Point[] = [[-57, BOX.bolts], [57, BOX.bolts]]
  const pillars: Point[] = [-41, 41].flatMap((x) => [-31, 31].map((y): Point => [x, y]))
  wall('boite', name, 2, [0, T], outline(-hx, hx, -hy, hy, { low: [tab(-15, 15, -T)], high: [tab(-15, 15, -T)], left: grips.map(([a, b]) => tab(a, b, -T)), right: grips.map(([a, b]) => tab(a, b, -T)) }), [...bolts.map((p) => circle(...p, 2.75)), ...pillars.map((p) => circle(...p, 1.7))])
  for (const k of [-1, 1]) wall('boite', name, 0, k < 0 ? [-hx, T - hx] : [hx - T, hx], outline(T, BOX.deep - T, -hy, hy, { left: grips.map(([a, b]) => tab(a, b, T)), high: [tab(20, 35, -T)], low: [tab(7, 14, -T)], right: [nutSlot(-30), nutSlot(30)] }))
  wall('boite', name, 1, [hy - T, hy], outline(T - hx, hx - T, T, BOX.deep - T, { low: [tab(-15, 15, T)], left: [tab(20, 35, T)], right: [tab(20, 35, T)] }))
  wall('boite', name, 1, [-hy, T - hy], outline(T - hx, hx - T, T, 16, { low: [tab(-15, 15, T)], left: [tab(7, 14, T)], right: [tab(7, 14, T)] }))
  add('boite', name, 'foam', [bx + T - hx, by - hy, bz + 16], [bx + hx - T, by + T - hy, bz + BOX.deep - T])
  wall('couvercle', 'Couvercle de la boîte', 2, [BOX.deep - T, BOX.deep], outline(-hx - 3, hx + 3, -hy - 3, hy + 3), [-1, 1].flatMap((a) => [-30, 30].map((y) => circle(a * (hx - T / 2), y, 1.7))))
  for (const a of [-1, 1]) for (const y of [-30, 30]) add('couvercle', '', 'steel', [bx + a * (hx - T / 2) - 2.75, by + y - 2.75, bz + BOX.deep], [bx + a * (hx - T / 2) + 2.75, by + y + 2.75, bz + BOX.deep + 3], { round: 2 })
  for (const [x, y] of bolts) {
    const bolt = (r: number, a: number, b: number, sides?: number) => add('vis-boite', BOX_SCREW, 'steel', [bx + x - r, by + y - r, bz + a], [bx + x + r, by + y + r, bz + b], { round: 2, ...(sides ? { sides } : {}) })
    bolt(2.5, T + 1.2 - 80, T + 1.2)
    bolt(7.5, T, T + 1.2)
    bolt(4.6, T + 1.2, T + 4)
    bolt(7.5, -THIN - 1.2, -THIN)
    bolt(4.6, -THIN - 6.2, -THIN - 1.2, 6)
  }
  for (const [x, y] of pillars) add('carte', 'Carte MKS DLC32 et ses deux pilotes', 'white', [bx + x - 3, by + y - 3, bz + T], [bx + x + 3, by + y + 3, bz + BOX.board], { round: 2 })
  add('carte', 'Carte MKS DLC32 et ses deux pilotes', 'dark', [bx - 45, by - 35, bz + BOX.board], [bx + 45, by + 35, bz + BOX.board + 22], { look: 'carte' })
  return out
}
export const BOX_SCREW = 'Vis M5 × 80 de la boîte, à travers la poutre basse de devant'
/** Prises de la carte qui servent, en x depuis son milieu. */
export const socketX = (name: 'X' | 'Y1'): number => SOCKETS.motors[name] + 1.5 * SOCKETS.motors.step

// ---- plans de découpe des petites planches ----
export interface Cut {
  title: string
  file: string
  thick: number
  /** Déjà rangées sur la planche. */
  items: { label: string; outline: Point[]; holes: Point[][]; at: Point }[]
}
const AREA = { width: 400, height: 320, margin: 5, gap: 4 }
/** Range des petites planches sur la zone du laser. Un groupe : titre, fichier, et ce qui y va selon la pièce et son épaisseur. */
export const pack = (parts: FencePart[], groups: [string, string, (p: FencePart, thick: number) => boolean][]): Cut[] => {
  const all = parts.filter((p) => p.plate)
  const thickOf = (p: FencePart) => Math.round((p.to[p.plate!.axis] - p.from[p.plate!.axis]) * 10) / 10
  return groups.flatMap(([title, file, mine]) => {
    const items = all.filter((p) => mine(p, thickOf(p))).map((p) => {
      const { outline: line, holes } = p.plate!
      const us = line.map((q) => q[0])
      const vs = line.map((q) => q[1])
      const [u, v] = [Math.min(...us), Math.min(...vs)]
      const [w, h] = [Math.max(...us) - u, Math.max(...vs) - v]
      // trop haute pour la planche : couchée
      const turned = h > AREA.height - 2 * AREA.margin
      const move = (pts: Point[]) => pts.map(([a, b]): Point => (turned ? [b - v, w - (a - u)] : [a - u, b - v]))
      const short: Record<string, string> = { 'rails-guide': '', chariots: 'CHARIOT', molettes: '', 'moteurs-guide': 'MOTEUR', 'courroies-guide': 'COURROIE', 'contacts-guide': 'CONTACT', carte: 'BOITE', 'rail-traineau': 'RAIL GAUCHE', traineau: 'TRAINEAU' }
      return { label: `${short[p.part]}${p.on === 'devant' ? ' AVANT' : p.on === 'derrière' ? ' ARRIERE' : ''}`, outline: move(line), holes: holes.map(move), at: [0, 0] as Point, w: turned ? h : w, h: turned ? w : h }
    })
    items.sort((a, b) => b.h - a.h || b.w - a.w)
    const sheets: Cut[] = []
    let [x, y, tall] = [AREA.margin, AREA.margin, 0]
    const open = () => sheets.push({ title, file, thick: 0, items: [] })
    for (const it of items) {
      if (!sheets.length) open()
      if (x + it.w > AREA.width - AREA.margin) [x, y, tall] = [AREA.margin, y + tall + AREA.gap, 0]
      if (y + it.h > AREA.height - AREA.margin) {
        open()
        ;[x, y, tall] = [AREA.margin, AREA.margin, 0]
      }
      it.at = [x, y]
      sheets[sheets.length - 1].items.push(it)
      x += it.w + AREA.gap
      tall = Math.max(tall, it.h)
    }
    return sheets.map((s, i) => ({ ...s, thick: title.includes('3 mm') ? THIN_T : SHEET_T, title: sheets.length > 1 ? `${title}, ${i + 1} sur ${sheets.length}` : title, file: sheets.length > 1 ? `${file}-${i + 1}` : file }))
  })
}
/** Une planche par épaisseur : d'abord le guide à la main, puis le kit moteur. */
export const cuts = (l: Layout = layout(START)): Cut[] =>
  pack(fenceParts(l), [
    ['Chariots, contreplaqué de 5 mm', 'chariots-5mm', (p, t) => !KIT.includes(p.part) && t === SHEET_T],
    ['Cales, contreplaqué de 3 mm', 'cales-3mm', (_, t) => t === THIN_T],
    ['Kit moteur, contreplaqué de 5 mm', 'kit-5mm', (p, t) => KIT.includes(p.part) && t === SHEET_T],
  ])
export const cutSvg = (c: Cut): string => {
  const n = (v: number) => String(Math.round(v * 100) / 100)
  const path = (pts: Point[], [x, y]: Point) => `M${pts.map(([a, b]) => `${n(a + x)} ${n(b + y)}`).join('L')}Z`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${AREA.width}mm" height="${AREA.height}mm" viewBox="0 0 ${AREA.width} ${AREA.height}">
<g id="decoupe" fill="none" stroke="#000" stroke-width="0.2">
${c.items.map((i) => `<path d="${[i.outline, ...i.holes].map((p) => path(p, i.at)).join('')}"/>`).join('\n')}
</g>
<g id="gravure" fill="#1f5f99" font-family="sans-serif" font-size="3">
${c.items.filter((i) => Math.max(...i.outline.map((p) => p[1])) > 12).map((i) => `<text x="${n(i.at[0] + 3)}" y="${n(i.at[1] + 10)}">${i.label}</text>`).join('\n')}
</g>
</svg>
`
}

// ---- réglages de la carte ----
export const STEPS_PER_MM = (200 * 8) / PULLEY.perTurn
/** Le fichier de la carte vaut pour la table de départ. */
export const HOME = Math.round(homeOf(layout(START)) * 10) / 10
export const SPEED = 3000 // mm/min
/** Le bout libre du rail de devant : ce qu'il plie sous une charge (mm). Inertie calculée sur la vraie coupe. */
export const railSag = (newtons: number): number => (newtons * (SAW.width / 2 + 40 - 20) ** 3) / (3 * 69000 * INERTIA)
export const fenceTable = (l: Layout): string => {
  const { min, max } = cutRange(l)
  const beam = l.rails.front - l.rails.rear
  const rows = [
    ['Largeur de coupe avec le guide', `**${nb(min)} à ${nb(max)} mm**`],
    ['Bout libre du rail de devant, 5 kg posés dessus', `plie de ${nb(railSag(50), 1)} mm`],
    ['Longueur du guide', `${nb(beam + 40)} mm, d’un bout à l’autre de la table`],
    ['Guide poussé de côté au milieu, 5 kg', `plie de ${nb((50 * beam ** 3) / (48 * 9000 * ((TALL * THIN ** 3) / 12)), 1)} mm`],
    ['Avec les moteurs : un pas', `${nb(1 / STEPS_PER_MM, 2)} mm en théorie`],
    ['Avec les moteurs : force de chacun, à l’arrêt', `environ ${nb(NEMA17.torque / PULLEY.radius)} N`],
  ]
  return ['| Mesure | Valeur |', '|---|---|', ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')
}
type Row = [name: string, count: number | string, where: string]
const list = (rows: Row[]) => ['| Pièce | Nombre | Où |', '|---|---|---|', ...rows.map(([a, b, c]) => `| ${a} | **${b}** | ${c} |`)].join('\n')
/** Le guide à la main. */
export const fenceList = (l: Layout): string => {
  const screws = SIDES.reduce((n, side) => n + screwsAt(l, side).length, 0)
  const long = RAIL_X.to(l) - RAIL_X.from
  return list([
    [long <= PROFILE.bar ? `[${PROFILE.name}, lot de ${PROFILE.pack} barres de ${nb(PROFILE.bar)} mm](${PROFILE.link})` : `Profilé 2040 en T, fente de 6, en barres de plus de ${nb(long)} mm : le lot de ${nb(PROFILE.bar)} mm est trop court pour cette rallonge`, 1, RAIL_X.to(l) - RAIL_X.from === PROFILE.bar ? 'Les deux rails, barres entières' : `Les deux rails, à couper à ${nb(long)} mm`],
    ['Vis M5 × 70 et deux rondelles larges', screws, 'Rails, à travers le chevron du plateau'],
    [`Cale de 3 mm, ${SHIM.long} × ${RAIL.high} mm, percée à 8 mm au milieu`, screws, 'Entre le bord du plateau et le rail ; dans une chute des gabarits'],
    ['Écrou marteau M5 pour fente de 6', screws + 2, 'Vis des rails, molettes'],
    ['Molette M5, tige M5 de 90 mm, rondelle', 2, 'Le blocage, dessus'],
    ['Vis M5 × 25 fraisée, et insert M5 pour bois', 2, 'Guide sur le chariot de devant'],
    ['Contreplaqué de 5 mm, 400 × 320 mm', 1, 'Les deux chariots'],
    ['Contreplaqué de 3 mm', '1 chute', 'Cales et languette, le même que les gabarits'],
    ['Ruban glissant', '1 rouleau', 'Semelles, joues et languette'],
  ])
}
/** Le kit moteur, plus tard. */
export const kitList = (l: Layout): string => {
  const loop = Math.ceil((2 * (motorX(l) - IDLER_X) + 2 * Math.PI * PULLEY.radius + 60) / 10) * 10
  return list([
    ['Moteur NEMA 17 plat', 2, 'Un par rail'],
    ['Poulie GT2 de 16 dents, axe de 5 mm', 2, 'Sur les moteurs'],
    ['Poulie de renvoi GT2 lisse, 16 dents, trou de 5 mm', 2, 'Au bout gauche des rails'],
    ['Courroie GT2 de 6 mm', `${nb((2 * loop) / 1000, 2)} m`, 'Deux boucles, le chariot ferme chacune'],
    ['Contact de fin de course', 2, 'Au bout droit des rails'],
    ['Carte MKS DLC32 V2.1, 2 pilotes TMC2209', 1, 'Dans sa boîte, sur la poutre basse de devant'],
    ['Alimentation 20 V', 1, 'La même que les autres machines'],
    ['Contreplaqué de 5 mm, 400 × 320 mm', cuts().filter((c) => c.file.startsWith('kit')).length, 'Supports, pinces et boîte'],
    ['Plaque alu de 2 mm, 40 × 18 mm', 2, 'Pinces des courroies'],
    ['Écrou marteau M5 pour fente de 6', 8, 'Supports des moteurs et des renvois'],
    ['Vis M5 × 16', 12, 'Supports sous les rails, planches des contacts'],
    ['Vis M5 × 35, 2 écrous, 1 écrou frein', 2, 'Axes des renvois'],
    ['Vis M5 × 80, 2 rondelles larges, écrou', 2, 'Boîte sur la poutre basse de devant'],
    ['Vis M3 × 25 et écrou', 8, 'Pinces des courroies'],
    ['Vis M3 × 16 et écrou', 4, 'Couvercle'],
    ['Vis M3 × 8', 8, 'Moteurs'],
    ['Vis M3 × 10 et écrou', 4, 'Contacts'],
    ['Entretoise M3 de 10 mm, 2 vis', 4, 'Carte'],
  ])
}
