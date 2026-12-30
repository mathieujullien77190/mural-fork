/** Petites boîtes en contreplaqué de 3 mm à crans, accrochées sur le bord du fond comme les lampes, à la demande de l'utilisateur. Un support pour son étui à mèches, une boîte pour sa perceuse, une pour sa visseuse, une pour son niveau laser, deux pour ses chargeurs. La 3D et le modèle CNC (`cnc.ts`) sortent d'ici. */
import { BACK, PANEL, type P3 } from './layout.ts'

export type Point = [number, number]
/** `wall` : épaisseur du contreplaqué ; `play` : jeu du crochet sur le fond ; `lip` : ce qui descend derrière ; `finger` : largeur d'un cran, à peu près. */
export const BOX = { wall: 3, play: 1, lip: 43, finger: 12 }
/** `x` : son milieu sur l'établi ; tailles dehors ; `high` : la boîte ; `bottom` : son dessous, au-dessus des tables ; `open` : sans devant ; `pass` : le tuyau à main la traverse. */
export interface Tray { id: string; label: string; x: number; wide: number; deep: number; high: number; bottom: number; open?: boolean; pass?: boolean }
export const TRAYS: Tray[] = [
  // sans devant, à la demande de l'utilisateur : son étui a un petit tiroir ; il arrive au ras
  { id: 'mèches', label: 'Support de l’étui à mèches', x: -1135, wide: 217, deep: 202, high: 36, bottom: 210, open: true },
  // toujours sous la main, à sa demande : debout sur leur batterie, espacées, de chaque côté du joint du fond
  { id: 'visseuse', label: 'Boîte de la visseuse', x: -1485, wide: 88, deep: 122, high: 45, bottom: 210 },
  { id: 'perceuse', label: 'Boîte de la perceuse', x: -1345, wide: 88, deep: 122, high: 45, bottom: 210 },
  { id: 'niveau', label: 'Boîte du niveau laser', x: -935, wide: 78, deep: 100, high: 40, bottom: 210 },
  // tient le tuyau à main, l'embout vers la mèche de la perceuse à colonne, à sa demande
  { id: 'tuyau', label: 'Boîte qui tient le tuyau', x: -1922, wide: 54, deep: 273, high: 130, bottom: 210, pass: true },
  // cutters derrière, crayons devant, à sa demande
  { id: 'crayons', label: 'Boîte à crayons et cutters', x: 1040, wide: 140, deep: 84, high: 90, bottom: 210 },
  // à droite de la scie, près de la prise et de la multiprise ; dedans, un chargeur et sa batterie clipsée, à sa demande
  { id: 'chargeur-1', label: 'Boîte d’un chargeur', x: 680, wide: 126, deep: 174, high: 40, bottom: 210 },
  { id: 'chargeur-2', label: 'Boîte d’un chargeur', x: 860, wide: 126, deep: 174, high: 40, bottom: 210 },
]
/**
 * Étui à mèches de l'utilisateur, déjà conçu dans son projet de découpe (`range-meches`) : cotes recopiées de là, à reprendre s'il change. Posé dans son support, à sa demande.
 * `rows` : du fond vers soi, diamètre et place depuis le bord de derrière ; `cols` : trois lots, bois, métal, béton, trois trous de chaque. `long` : longueurs courantes des mèches.
 */
export const CASE = { wide: 209, deep: 198, high: 46, play: 1, cols: [35.9, 52.4, 68.9, 95.4, 111.9, 128.4, 154.9, 171.4, 187.9], rows: [[10, 32.9, 133], [9, 49.4, 125], [8, 65.9, 117], [7, 82.4, 109], [6, 98.9, 93], [5, 115.4, 86], [4, 131.9, 75], [3, 148.4, 61], [2.5, 164.9, 57], [2, 181.4, 49]] }
/**
 * Sa perceuse à percussion DeWalt DCD778D2T et sa visseuse à chocs DCF840D2T, debout sur leur batterie, le nez vers soi. `long` : du nez au dos ; `reach` : du dessus du corps au bas de la batterie. Longueurs et hauteurs de fiches, arrondies ; le reste estimé sur photo.
 * `axis` : du dessus du corps à l'axe ; `body` : sa largeur ; `back` : ce que le corps dépasse derrière la batterie ; `play` : jeu de la batterie contre le dos de la boîte.
 */
export const GUN = { axis: 33, body: 62, back: 22, play: 2, drill: { long: 228, reach: 203 }, driver: { long: 130, reach: 229 } }
/** Chargeur DeWalt et la batterie de 2 Ah clipsée dessus, à plat : le chargeur estimé sur photo, les vendeurs donnent 145 à 170 mm sur 105 à 120 ; la batterie, 110 × 80 × 45 à 48 mm sur les fiches DeWalt. `high` : du corps ; `hump` : de sa partie haute, derrière. */
export const CHARGER = { wide: 118, deep: 165, high: 48, hump: 75, battery: { wide: 80, long: 110, high: 48 } }
/** Son niveau laser Dexter à croix verte : emballé, il fait 102 × 96 × 88 mm sur sa fiche ; nu, estimé. */
export const LEVEL = { wide: 66, deep: 86, high: 94 }
/** Ses trois cutters, debout, de gauche à droite : le plus grand d'après une fiche de vendeur, 210 × 50 × 30 ; les deux autres estimés sur sa photo. `at` : leur milieu dans la boîte. */
export const CUTTERS = { fatmax: { long: 210, wide: 48, high: 30, at: 28 }, stanley: { long: 175, wide: 38, high: 26, at: 75 }, orange: { long: 195, wide: 34, high: 24, at: 115 } }
/** Crayons devant eux, pour montrer : posés au fond en `foot`, appuyés au ras du haut en `rim` (x, z depuis le coin de la boîte). */
export const PENCIL = { long: 175, radius: 3.6 }
export const PENCILS: { foot: Point; rim: Point; color: number }[] = [
  { foot: [40, 50], rim: [22, 74], color: 0xe3b21c },
  { foot: [62, 46], rim: [70, 74], color: 0xc0392b },
  { foot: [98, 48], rim: [118, 74], color: 0x2f6fb0 },
]
/** Haut du fond. */
const RIM = BACK.height - BACK.below

/** Le tuyau à main dans sa boîte : il la traverse de gauche à droite, en descendant à 45°, en face de la mèche. `z` : du fond à son milieu ; `y` : son milieu au dehors du côté droit, depuis le dessous ; `radius` : tuyau de 42 dehors, supposé, et 1 mm de jeu en tout. */
export const PASS = { z: 238, y: 39, radius: 21.5 }
/** Trou d'un côté, un ovale debout : milieu depuis le coin de la planche, demi-largeur et demi-hauteur. */
export interface Oval { at: Point; half: Point }

/** Un bord à crans : `keep`, il garde le premier et le dernier ; `open` : le joint s'arrête là, au bout du bord ou avant, sans coin en face ; `path` : le bord tout tracé, place et retrait, à la place des crans réguliers. */
export interface Edge { keep: boolean; open?: number; path?: Point[] }
type Edges = Partial<Record<'left' | 'right' | 'bottom' | 'top', Edge>>
/** Contour d'une planche ; le même découpage des deux côtés d'un joint, donc les crans s'emboîtent. */
export const outline = (w: number, h: number, edges: Edges): Point[] => {
  const T = BOX.wall
  /** Le long d'un bord : où ça change, et de combien le bord rentre. */
  const steps = (long: number, e?: Edge): Point[] => {
    if (!e) return [[0, 0], [long, 0]]
    if (e.path) return e.path
    const [a, b] = [T, e.open ?? long - T]
    const n = Math.max(3, 2 * Math.floor((b - a) / BOX.finger / 2) + 1)
    const out: Point[] = []
    for (let i = 0; i < n; i++) {
      const depth = (i % 2 === 0) === e.keep ? 0 : T
      out.push([i ? a + ((b - a) * i) / n : 0, depth], [i < n - 1 ? a + ((b - a) * (i + 1)) / n : (e.open ?? long), depth])
    }
    if (e.open !== undefined && e.open < long) out.push([e.open, 0], [long, 0])
    return out
  }
  const [bottom, right, top, left] = [steps(w, edges.bottom), steps(h, edges.right), steps(w, edges.top), steps(h, edges.left)]
  const first = (s: Point[]) => s[0][1]
  const last = (s: Point[]) => s[s.length - 1][1]
  const ring: Point[] = [
    [first(left), first(bottom)], ...bottom.slice(1, -1).map(([x, d]): Point => [x, d]),
    [w - first(right), last(bottom)], ...right.slice(1, -1).map(([y, d]): Point => [w - d, y]),
    [w - last(right), h - last(top)], ...top.slice(1, -1).reverse().map(([x, d]): Point => [x, h - d]),
    [last(left), h - first(top)], ...left.slice(1, -1).reverse().map(([y, d]): Point => [d, y]),
  ]
  return ring.filter((p, i) => Math.hypot(p[0] - ring[(i + 1) % ring.length][0], p[1] - ring[(i + 1) % ring.length][1]) > 1e-6)
}

/** Une planche : son plan, puis où elle va : `at` le coin, `u` et `v` ses deux sens ; l'épaisseur part vers u × v. */
export interface Panel { label: string; wide: number; high: number; outline: Point[]; hole?: Oval; at: P3; u: P3; v: P3 }
export interface Plate extends Panel { tray: Tray }
export const platesOf = (t: Tray): Plate[] => {
  const T = BOX.wall
  const { wide: w, deep: d, high: h } = t
  const [tall, over] = [RIM + T - t.bottom, 2 * T + PANEL + BOX.play]
  const [X, Y]: P3[] = [[1, 0, 0], [0, 1, 0]]
  const away: P3 = [0, 0, -1]
  const make = (label: string, wide: number, high: number, edges: Edges, at: P3, u: P3, v: P3): Plate => ({ tray: t, label, wide, high, outline: outline(wide, high, edges), at, u, v })
  const [up, down] = [{ keep: true, open: h }, { keep: false, open: h }]
  const front = t.open ? undefined : down
  /** `x` : du dehors du côté droit au milieu de l'épaisseur. */
  const pass = (x: number) => t.pass ? { hole: { at: [d - PASS.z, PASS.y + x] as Point, half: [PASS.radius, PASS.radius * Math.SQRT2 + T / 2] as Point } } : {}
  return [
    make('Dos', w, tall, { left: up, right: up, bottom: { keep: true }, top: { keep: true } }, [0, 0, 0], X, Y),
    ...(t.open ? [] : [make('Devant', w, h, { left: up, right: up, bottom: { keep: true } }, [0, 0, d - T], X, Y)]),
    { ...make('Côté gauche', d, h, { left: front, right: down, bottom: { keep: true } }, [0, 0, d], away, Y), ...pass(w - T / 2) },
    { ...make('Côté droit', d, h, { left: front, right: down, bottom: { keep: true } }, [w - T, 0, d], away, Y), ...pass(T / 2) },
    make('Dessous', w, d, { left: { keep: false }, right: { keep: false }, bottom: t.open ? undefined : { keep: false }, top: { keep: false } }, [0, 0, d], X, away),
    make('Crochet, dessus', w, over, { bottom: { keep: false }, top: { keep: false } }, [0, tall - T, T], X, away),
    make('Crochet, derrière', w, BOX.lip, { top: { keep: true } }, [0, tall - BOX.lip, T - over], X, Y),
  ]
}
/** Coin de la boîte dans l'établi : à gauche, en bas, contre le devant du fond. */
export const cornerOf = (t: Tray, depth: number): P3 => [t.x - t.wide / 2, t.bottom, -depth]

