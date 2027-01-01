import { CONTACT, NUT8 } from '#lib/hardware'

export type P3 = [x: number, y: number, z: number]
/** Épaisseur des plateaux et des bandes de l'établi, et le devant du guide de la scie : recopiés, contrôlés par `check:etabli`. */
export const PANEL = 15
export const FENCE = -331
/** Bois de l'outil : le contreplaqué de 10 mm de la table d'affleureuse, son choix ; deux épaisseurs collées (`DOUBLE`) là où il faut plus épais. */
export const WOOD = 10
export const DOUBLE = 2 * WOOD

/**
 * Butée automatique de la scie, à la demande de l'utilisateur : un outil qui se fixe par-dessous, au bord de devant de l'établi, à des places percées d'avance ; une puce dit laquelle, et une vis sans fin amène la butée à la longueur demandée. Proposée, pas essayée.
 * `u` : le long de l'outil, depuis son milieu, vers la droite. À gauche de la scie seulement, à la demande de l'utilisateur.
 */
export const STOP = {
  body: [-220, 290], top: -4, bottom: -174,
  /** Course du bras : son milieu. */
  travel: [-68, 215],
  /** Où le bras touche le contact de départ. */
  home: -70,
  /** Pattes sous la bande : leur milieu, leur largeur, leur profondeur ; un pion et une vis à molette chacune. */
  lugs: [-160, 140], lug: 50, lugDeep: 62, pin: { z: -18, size: 10, out: 10, long: 30, bush: 14 }, screw: { z: -45, nut: 20 },
  rail: { from: -125, long: 400, y: -26, block: 45.4, apart: 64 },
  thread: { from: -162, long: 400, y: -75, z: 43, nut: 30 },
  coupler: [-179, -154], motor: [-190, -180], near: [-149, -139], far: [237, 247], bearing: [[-139, -127], [225, 237]],
  /** Le bras : sa moitié de largeur, ses joues, et jusqu'où il va, à la ligne du guide. Il repose sur la table, sans jour (`gap`), à la demande de l'utilisateur. */
  half: 40, high: 63, reach: FENCE, gap: 0,
  tag: -199, tagSize: 25, kerf: 2.6,
} as const
/** Boîte de la carte, emboîtée dans la couche de devant ; son fond est la plaque. `jack` : prise de l'alimentation. */
export const CARD = { x: [-70, 100], y: [-170, -100], front: 65, tabs: [[-40, -10], [35, 65]], lid: [0, 30], jack: 11 } as const
/** Petite planche derrière le bois, au bout du bras, à la demande de l'utilisateur : une seule pièce de contreplaqué de 15, qu'il coupe à la scie. Sa face est dans la ligne du guide de la scie. `over` : ce qui dépasse derrière le bois ; `screws` : ses vis à bois, dans le bout des joues. */
export const BACK = { over: 60, screws: [[-35, 25], [-35, 50], [35, 25], [35, 50]], long: 30 } as const
/** Nom de la place, au marqueur sur la table, à la demande de l'utilisateur : milieu, depuis celui de la place, là où le bras ne passe pas. */
export const MARK = { x: -160, z: -40, high: 36 } as const
/** Attaches des fils : deux trous dans la plaque, `long` : le sens des fils. Le serflex passe dedans. */
export const TIES = [
  { at: [-162, -58], long: 1 },
  ...[-174, -118, -76, 8, 46].map((u) => ({ at: [u, -135], long: 0 })),
  { at: [170, -135], long: 0 },
] as const
export const TIE = { half: 8, hole: 4 } as const
export interface StopPlace { id: string; x: number }
/** Places : milieu de l'outil, depuis la lame ; chaque patte tombe sous une bande, entre deux traverses. */
export const STOP_PLACES: StopPlace[] = [-650, -906, -1177, -1406, -1585, -1855, -2125, -2395, -2665].map((x, i) => ({ id: `G${i + 1}`, x }))
/** Longueur coupée, bras en `u` : du trait de la lame à la joue de droite. */
export const stopLength = (s: StopPlace, u: number): number => -(s.x + u + STOP.half) - STOP.kerf / 2
export const stopArm = (s: StopPlace, length: number): number => -(length + STOP.kerf / 2 + STOP.half) - s.x
export const stopRange = (s: StopPlace): [number, number] => STOP.travel.map((u) => stopLength(s, u)).sort((a, b) => a - b) as [number, number]
/** Places où cette longueur passe, celle où il reste le plus de course d'abord. */
export const stopPlaces = (length: number): StopPlace[] => {
  const room = (s: StopPlace) => Math.min(stopArm(s, length) - STOP.travel[0], STOP.travel[1] - stopArm(s, length))
  return STOP_PLACES.filter((s) => room(s) >= -1e-9).sort((a, b) => room(b) - room(a))
}
export interface StopBox { name: string; from: P3; to: P3; arm?: boolean; wood?: boolean }
/** Blocs de l'outil ; `arm` : ils suivent le bras, comptés depuis son milieu. */
export const stopBoxes = (): StopBox[] => {
  const { body, top, bottom, rail, thread, half, high, reach, gap } = STOP
  const [T, D] = [WOOD, DOUBLE]
  const up = (name: string, [a, b]: readonly [number, number]): StopBox => ({ name, from: [a, -104, D], to: [b, -48, 65], wood: true })
  return [
    { name: 'Plaque', from: [body[0], bottom, 0], to: [body[1], top, D], wood: true },
    ...STOP.lugs.map((u, i): StopBox => ({ name: `Patte ${i + 1}`, from: [u - STOP.lug / 2, -2 * PANEL - T, -STOP.lugDeep], to: [u + STOP.lug / 2, -2 * PANEL, 0], wood: true })),
    ...STOP.lugs.map((u, i): StopBox => ({ name: `Porte-pion ${i + 1}`, from: [u - STOP.lug / 2, -2 * PANEL - D, -STOP.lugDeep], to: [u + STOP.lug / 2, -2 * PANEL - T, -2], wood: true })),
    { name: 'Rail', from: [rail.from, rail.y - 6, D], to: [rail.from + rail.long, rail.y + 6, D + 8] },
    up('Support du moteur', STOP.motor),
    up('Support de palier, côté moteur', STOP.near),
    up('Support de palier, au bout', STOP.far),
    { name: 'Moteur', from: [STOP.motor[0] - 23.3, thread.y - 21.15, thread.z - 21.15], to: [STOP.motor[0], thread.y + 21.15, thread.z + 21.15] },
    ...STOP.bearing.map(([a, b], i): StopBox => ({ name: `Palier ${i + 1}`, from: [a, thread.y - 24, thread.z - 13.5], to: [b, thread.y + 24, thread.z + 13.5] })),
    { name: 'Boîte de la carte', from: [CARD.x[0], CARD.y[0], D], to: [CARD.x[1], CARD.y[1], CARD.front] },
    { name: 'Support du contact', from: [STOP.near[0], -48, D], to: [STOP.near[1], -8, 50] },
    { name: 'Contact de départ', from: [STOP.near[1], -40, 23], to: [-125, -12, 45] },
    ...[-1, 1].map((k): StopBox => ({ name: `Patin ${k < 0 ? 1 : 2}`, arm: true, from: [(k * rail.apart) / 2 - rail.block / 2, rail.y - 13.5, D + 1], to: [(k * rail.apart) / 2 + rail.block / 2, rail.y + 13.5, D + 13] })),
    { name: 'Platine', arm: true, wood: true, from: [-55, -46, D + 13], to: [55, gap, D + 13 + T] },
    { name: 'Patte de l’écrou', arm: true, wood: true, from: [-T / 2, -95, 25], to: [T / 2, -46, 63] },
    { name: 'Écrou', arm: true, from: [-T / 2 - thread.nut, thread.y - 11, thread.z - 11], to: [-T / 2, thread.y + 11, thread.z + 11] },
    // coupée à la scie par l'utilisateur, d'un seul morceau de 15 : pas dans les découpes
    { name: 'Petite planche', arm: true, wood: true, from: [-half, gap, FENCE - PANEL], to: [half + BACK.over, high, FENCE] },
    { name: 'Bras, dessous', arm: true, wood: true, from: [-half, gap, reach], to: [half, gap + T, D + 13 + T] },
    ...[-1, 1].map((k): StopBox => ({ name: `Bras, joue ${k < 0 ? 'gauche' : 'droite'}`, arm: true, wood: true, from: [Math.min(k * half, k * (half - T)), gap + T, reach], to: [Math.max(k * half, k * (half - T)), high, D + 13 + T] })),
  ]
}
type Point = [number, number]
/** Une planche de 10 mm. `axis` : l'axe de son épaisseur, `at` : où elle commence ; `layer` : son rang, si la pièce est doublée ; contour et trous dans les deux autres axes, `u` puis `v`, aux cotes de l'outil. */
export interface StopPlate { part: string; layer: number; arm: boolean; axis: 0 | 1 | 2; at: number; outer: Point[]; holes: Point[][] }
/** Axes du contour, selon celui de l'épaisseur. */
export const STOP_AXES = [[2, 1], [0, 2], [0, 1]] as const
/** Pièces doublées : deux planches collées, joints croisés. */
export const DOUBLED = ['Plaque']
const circle = (u: number, v: number, d: number): Point[] => Array.from({ length: 32 }, (_, i): Point => [u + (d / 2) * Math.cos((Math.PI * i) / 16), v + (d / 2) * Math.sin((Math.PI * i) / 16)])
const rect = ([a, b]: readonly number[], [c, d]: readonly number[]): Point[] => [[a, c], [b, c], [b, d], [a, d]]
/** Trous des vis du rail, un tous les 25 mm, sauf devant le tenon d'une patte. */
export const railHoles = (): number[] => Array.from({ length: STOP.rail.long / 25 }, (_, i) => STOP.rail.from + 12.5 + 25 * i).filter((u) => STOP.lugs.every((g) => Math.abs(u - g) > 20))
/** Toutes les découpes de l'outil, à la machine, à la demande de l'utilisateur : elle place les trous et les tenons, pas la main. Trou de 3 mm : une pige, pour coller deux planches au même endroit. */
export const stopPlates = (): StopPlate[] => {
  const { rail, thread, pin, screw, half, high, gap, body, top, bottom, reach, lugs } = STOP
  const [T, D] = [WOOD, DOUBLE]
  const boxes = new Map(stopBoxes().map((b) => [b.name, b]))
  const out: StopPlate[] = []
  const cut = (part: string, axis: 0 | 1 | 2, of: (layer: number) => { outer: Point[]; holes?: Point[][] }[]) => {
    const { from, arm = false } = boxes.get(part)!
    for (let layer = 0; layer < (DOUBLED.includes(part) ? 2 : 1); layer++) for (const { outer, holes = [] } of of(layer)) out.push({ part, layer, arm, axis, at: from[axis] + layer * T, outer, holes })
  }
  const tenon = [-91, -61]
  // la plaque, derrière puis devant : deux morceaux par couche, joints croisés. Derrière, les logements ; devant, les mortaises
  cut('Plaque', 2, (k) => {
    const seam = k ? 75 : -25
    const holes = [
      // vis M3 du rail : la tête devant, l'écrou noyé dans la couche de derrière
      ...railHoles().map((u) => circle(u, rail.y, k ? 3.2 : 6.6)),
      ...[-205, -100, 120, 275].map((u) => circle(u, -162, 3)),
      ...TIES.flatMap(({ at: [u, v], long }) => [-1, 1].map((n) => long ? circle(u + n * TIE.half, v, TIE.hole) : circle(u, v + n * TIE.half, TIE.hole))),
      ...(k ? [
        ...[STOP.motor, STOP.near, STOP.far].map((u) => rect(u, tenon)),
        circle(-199, -114, 12),
        ...CARD.tabs.flatMap((t) => [rect(t, [CARD.y[0], CARD.y[0] + T]), rect(t, [CARD.y[1] - T, CARD.y[1]])]),
      ] : lugs.map((u) => rect([u - 15, u + 15], [-2 * PANEL - T, -2 * PANEL]))),
    ]
    // lecteur de puce, logé derrière ; ses fils descendent dans une rainure, puis passent devant par un trou
    const left: Point[] = k ? rect([body[0], seam], [bottom, top]) : [[body[0], bottom], [seam, bottom], [seam, top], [body[0], top], [body[0], -8], [-178, -8], [-178, -70], [-192, -70], [-192, -121], [-206, -121], [-206, -70], [body[0], -70]]
    const inside = (a: number, b: number) => holes.filter((h) => h[0][0] >= a && h[0][0] < b)
    return [{ outer: left, holes: inside(body[0], seam) }, { outer: rect([seam, body[1]], [bottom, top]), holes: inside(seam, body[1]) }]
  })
  lugs.forEach((u, i) => cut(`Patte ${i + 1}`, 1, () => [{
    outer: [[u - 25, -STOP.lugDeep], [u + 25, -STOP.lugDeep], [u + 25, 0], [u + 15, 0], [u + 15, T], [u - 15, T], [u - 15, 0], [u - 25, 0]],
    // le pion y glisse
    holes: [circle(u, pin.z, pin.size + 0.2), circle(u, screw.z, 8.5)],
  }]))
  // à part, sous la patte : le pion y est collé, et la molette serre les deux. Ses pions retirés, l'outil sort par devant ; collés à l'outil, ils le bloqueraient, le bras étant posé sur la table
  lugs.forEach((u, i) => cut(`Porte-pion ${i + 1}`, 1, () => [{ outer: rect([u - 25, u + 25], [-STOP.lugDeep, -2]), holes: [circle(u, pin.z, pin.size), circle(u, screw.z, 8.5)] }]))
  const { y, z } = thread
  const foot: Point[] = [[D, tenon[1]], [T, tenon[1]], [T, tenon[0]], [D, tenon[0]]]
  const upright = (holes: Point[][]) => () => [{ outer: [[D, -104], [65, -104], [65, -48], [D, -48], ...foot] as Point[], holes }]
  cut('Support du moteur', 0, upright([circle(z, y, 22.5), ...[-15.5, 15.5].flatMap((a) => [-15.5, 15.5].map((b) => circle(z + a, y + b, 3.2)))]))
  const bearing = [circle(z, y, 14), ...[-18, 18].map((b) => circle(z, y + b, 4.3))]
  cut('Support de palier, au bout', 0, upright(bearing))
  // plus haut : il porte aussi le contact de départ
  cut('Support de palier, côté moteur', 0, () => [{
    outer: [[D, -104], [65, -104], [65, -48], [50, -48], [50, -8], [D, -8], ...foot],
    holes: [...bearing, ...[-CONTACT.holes, CONTACT.holes].map((b) => circle(29, rail.y + b, 3.2))],
  }])
  const t = T / 2
  cut('Platine', 2, () => [{
    outer: [[-55, -46], [-t, -46], [-t, -26], [t, -26], [t, -46], [55, -46], [55, gap], [20, gap], [20, gap + T], [5, gap + T], [5, gap], [-5, gap], [-5, gap + T], [-20, gap + T], [-20, gap], [-55, gap]],
    holes: [-1, 1].flatMap((k) => [-10, 10].flatMap((a) => [-10, 10].map((b) => circle((k * rail.apart) / 2 + a, rail.y + b, 3.2)))),
  }])
  const end = D + 13 + T
  cut('Patte de l’écrou', 0, () => [{ outer: [[25, -95], [63, -95], [63, -46], [end, -46], [end, -26], [end - T, -26], [end - T, -46], [25, -46]], holes: [circle(z, y, 10.4), ...[0, 1, 2, 3].map((i) => circle(z + NUT8.holes * Math.cos((i * Math.PI) / 2), y + NUT8.holes * Math.sin((i * Math.PI) / 2), 3.2))] }])
  const tabs = [[-300, -260], [-180, -140], [-60, -20]]
  const edge = (k: number): Point[] => tabs.flatMap(([a, b]): Point[] => [[k * half, a], [k * (half - T), a], [k * (half - T), b], [k * half, b]])
  cut('Bras, dessous', 1, () => [{
    outer: [[-half, reach], [half, reach], ...edge(1), [half, end], [20, end], [20, end - T], [5, end - T], [5, end], [-5, end], [-5, end - T], [-20, end - T], [-20, end], [-half, end], ...edge(-1).reverse()],
  }])
  for (const side of ['gauche', 'droite']) cut(`Bras, joue ${side}`, 0, () => [{
    outer: [[reach, gap + T], ...tabs.flatMap(([a, b]): Point[] => [[a, gap + T], [a, gap], [b, gap], [b, gap + T]]), [end, gap + T], [end, high], [reach, high]],
  }])
  // boîte de la carte : dessus et dessous entre la plaque et le couvercle, côtés entre eux, couvercle en force
  const { x: [x0, x1], y: [y0, y1], front, tabs: feet, lid, jack } = CARD
  const inner = front - T
  const [a, b] = [30, 45]
  const one = (part: string, axis: 0 | 1 | 2, at: number, outer: Point[], holes: Point[][] = []) => out.push({ part, layer: 0, arm: false, axis, at, outer, holes })
  for (const [name, at] of [['Boîte, dessous', y0], ['Boîte, dessus', y1 - T]] as const) one(name, 1, at, [
    [x0, D], ...feet.flatMap(([c, d]): Point[] => [[c, D], [c, T], [d, T], [d, D]]), [x1, D],
    [x1, a], [x1 - T, a], [x1 - T, b], [x1, b], [x1, inner], [lid[1], inner], [lid[1], front], [lid[0], front], [lid[0], inner], [x0, inner], [x0, b], [x0 + T, b], [x0 + T, a], [x0, a],
  ])
  for (const [name, at, wires] of [['Boîte, côté des fils', x0, true], ['Boîte, côté de la prise', x1 - T, false]] as const) one(name, 0, at, [
    [D, y0 + T], [a, y0 + T], [a, y0], [b, y0], [b, y0 + T], [inner, y0 + T], [inner, y1 - T], [b, y1 - T], [b, y1], [a, y1], [a, y1 - T], [D, y1 - T],
    // les fils entrent à plat, contre la plaque
    ...(wires ? [[D, -127.5], [D + 7, -127.5], [D + 7, -142.5], [D, -142.5]] as Point[] : []),
  ], wires ? [] : [circle(38, (y0 + y1) / 2, jack)])
  one('Boîte, couvercle', 2, inner, [
    [x0, y0], [lid[0], y0], [lid[0], y0 + T], [lid[1], y0 + T], [lid[1], y0], [x1, y0], [x1, y1], [lid[1], y1], [lid[1], y1 - T], [lid[0], y1 - T], [lid[0], y1], [x0, y1],
  ], Array.from({ length: 6 }, (_, i) => rect([-45 + i * 8, -41 + i * 8], [y0 + 20, y1 - 20])))
  return out
}
/** Percements d'une place, depuis le trait de la lame : deux bagues et deux écrous, un de chaque par patte. */
export const stopHoles = (s: StopPlace): number[] => STOP.lugs.map((u) => s.x + u)
const nb = (v: number) => String(Math.round(Math.abs(v)))
export const stopTable = (): string => ['| Place | Trous, depuis le trait de la lame | Longueurs |', '|---|---|---|', ...STOP_PLACES.map((s) => {
  const [a, b] = stopRange(s)
  return `| **${s.id}** | ${stopHoles(s).map(nb).sort((p, q) => Number(p) - Number(q)).join(' et ')} mm | ${Math.ceil(a)} à ${Math.floor(b)} mm |`
})].join('\n')
