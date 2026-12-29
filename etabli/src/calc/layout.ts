/** Source des cotes. Repère (mm) : x droite, y haut, z vers soi. Origine : milieu de la place du centre, au ras des tables, au bord de devant. */
export type P3 = [x: number, y: number, z: number]
export interface Piece {
  /** Repère écrit sur le chevron, comme sur la table pour la scie : V debout, H couché, P sous un plateau, C coulisse, M montant du fond. Vide pour du contreplaqué. */
  mark: string
  part: 'poteaux' | 'poutres' | 'coulisses' | 'traverses' | 'plateaux' | 'montants' | 'fond'
  /** Même nom : même pièce. */
  name: string
  from: P3
  to: P3
}
const FAMILY: Record<Piece['part'], string> = { poteaux: 'V', poutres: 'H', coulisses: 'C', traverses: 'P', plateaux: '', montants: 'M', fond: '' }
export interface Bolt {
  use: 'Châssis' | 'Niveau'
  length: number
  /** Sous la tête, puis vers le bout. */
  at: P3
  dir: P3
  /** Du dessous de la tête à l'écrou ; pour un réglage, au bois qui est taraudé. */
  grip: number
  /** Ce qui dépasse avant `at`. */
  over: number
  /** Profondeur du logement de l'écrou, à chaque bout ; 0 : posé sur le bois. */
  sunk: number
  through: [Piece, Piece]
}
export interface Settings {
  /** Du sol au plateau : la hauteur de la scie à onglet de l'utilisateur, sur son pied. */
  height: number
  /** Profondeur des plateaux. */
  depth: number
  /** Largeur de la place du centre. */
  bay: number
}
/** Hauteur, profondeur de 60 : choix de l'utilisateur. Place : sa scie fait 70 cm de large, avec 1 cm de chaque côté. */
export const START: Settings = { height: 970, depth: 600, bay: 720 }
export const LIMITS: Record<keyof Settings, [min: number, max: number]> = { height: [900, 1020], depth: [600, 800], bay: [720, 1040] }

/** Du milieu de la place du centre au mur, à gauche, puis au bout de droite, demandes de l'utilisateur : la sortie de la dégauchisseuse a 3 m. `gap` : vide contre le mur. */
export const ROOM = { wall: 3200, right: 2300, gap: 10 }
/** Deuxième place, celle où l'affleureuse reste montée, à sa demande : sa largeur, et la table au bout, à droite. */
export const SECOND = { bay: 720, table: 630 }
/** Troisième place, au milieu de la table de gauche : la perceuse à colonne y reste montée, à sa demande. Même largeur que la deuxième : leurs socles s'échangent. */
export const THIRD = { bay: 720 }

/** Contreplaqué des plateaux et chevrons dégauchis : les mêmes que la table pour la scie, à la demande de l'utilisateur. */
export const PANEL = 15
export const [THIN, TALL] = [58, 64]
export const FOOT = 40
/** Entre poutre et traverse : la place de l'écrou frein et du contre-écrou, et la course du réglage. */
export const PLAY = 25
export const LOCKNUT = 8
export const FRAME_ROD = 115
export const POCKET = { radius: 10, depth: 13 }
export const LEVEL_ROD = 120
export const NUT = 6.8
export const WASHER = 1.6
/** Prise mini dans un filet. */
export const BITE = 8
/** Les deux trous d'un croisement, depuis son centre : de côté, puis vers le haut. */
export const PAIR: Record<'largeur' | 'profondeur', [side: number, up: number][]> = { largeur: [[-15, 0], [15, 0]], profondeur: [[0, -18], [0, 18]] }
/** Retrait des poteaux devant, pour les pieds et les serre-joints. Derrière, ils dépassent des plateaux de l'épaisseur du fond, qui se pose contre leurs montants. */
const INSET = { front: 20, back: -PANEL }
/**
 * Fond plat et vertical derrière les tables, demande de l'utilisateur : les planches s'y calent, les prises sont dessus. `below` : sous le ras des tables, pour ne laisser aucun jour quand
 * elles se règlent. `rib` : raidisseurs collés et vissés derrière, sur chant ; celui du bas là où les planches poussent. `rods` : tiges des montants. Ouvert derrière la place du centre : le bras de la scie y passe.
 */
export const BACK = { height: 395, below: 60, rib: 58, ribs: [30, 300], foot: -360, rods: [-265, -330] }
/** Réglettes de prises du commerce, posées sur le fond : `y` leur dessous, au-dessus des planches. Taille supposée. */
export const SOCKETS = { long: 400, high: 60, deep: 45, y: 240 }

/**
 * Socle d'une machine : deux couches de contreplaqué collées, posées sur les deux coulisses. `drop` : du dessus des tables au dessus du socle, la hauteur de la table d'affleureuse,
 * qui se pose dessus sans rien d'autre. `play` : de chaque côté. `stop` : le taquet du fond, qui l'arrête. `knob` : ses deux molettes, du bord de devant.
 */
export const TRAY = { thick: 2 * PANEL, drop: 398, play: 2, front: 10, stop: 48, knob: 110 }

export const layout = (s: Settings) => {
  const pieces: Piece[] = []
  const bolts: Bolt[] = []
  const counts = new Map<string, number>()
  const add = (part: Piece['part'], name: string, from: P3, to: P3): Piece => {
    const family = FAMILY[part]
    const n = (counts.get(family) ?? 0) + 1
    counts.set(family, n)
    const p: Piece = { mark: family && `${family}${n}`, part, name, from, to }
    pieces.push(p)
    return p
  }
  const floor = -s.height
  const top = -PANEL - TALL - PLAY // dessus des poteaux et des poutres de niveau
  const half = s.bay / 2
  const [left, right] = [-ROOM.wall + ROOM.gap, ROOM.right]
  const second: [number, number] = [right - SECOND.table - SECOND.bay, right - SECOND.table]
  const mid = (left - half) / 2
  const third: [number, number] = [mid - THIRD.bay / 2, mid + THIRD.bay / 2]
  const Z = { devant: -INSET.front - TALL, derrière: -s.depth + INSET.back }
  type Row = keyof typeof Z

  /** Poteaux, deux par deux. `side` : le côté où se posent les poutres en profondeur ; `bay` : le côté d'une place, où se pose une coulisse. */
  interface Column { x: number; posts: Record<Row, Piece>; side: 1 | -1; bay: 1 | -1 | 0 }
  const column = (x: number, side: 1 | -1, bay: Column['bay'] = 0): Column => {
    const post = (z: number) => add('poteaux', 'Poteau', [x, floor + FOOT, z], [x + THIN, top, z + TALL])
    return { x, posts: { devant: post(Z.devant), derrière: post(Z.derrière) }, side, bay }
  }
  const far = [column(left, 1), column(third[0] - THIN, -1, 1)]
  const close = [column(third[1], 1, -1), column(-half - THIN, -1, 1)]
  const middle = [column(half, 1, -1), column(second[0] - THIN, -1, 1)]
  const end = [column(second[1], 1, -1), column(right - THIN, -1)]
  const wings = [
    { name: 'gauche', cols: far, from: left, to: third[0] },
    { name: 'gauche', cols: close, from: third[1], to: -half },
    { name: 'milieu', cols: middle, from: half, to: second[0] },
    { name: 'droite', cols: end, from: second[1], to: right },
  ]

  const crossings: { beam: Piece; post: Piece }[] = []
  const bolt = (beam: Piece, post: Piece) => {
    const axis = beam.to[0] - beam.from[0] > beam.to[2] - beam.from[2] ? 2 : 0
    const across = axis === 2 ? 0 : 2
    crossings.push({ beam, post })
    const outer = beam.from[axis] >= post.to[axis] ? 1 : -1
    for (const [side, up] of PAIR[axis === 2 ? 'largeur' : 'profondeur']) {
      const at: P3 = [0, (beam.from[1] + beam.to[1]) / 2 + up, 0]
      at[axis] = (outer > 0 ? beam.to[axis] : beam.from[axis]) - outer * POCKET.depth
      at[across] = (post.from[across] + post.to[across]) / 2 + side
      const dir: P3 = [0, 0, 0]
      dir[axis] = -outer
      const grip = THIN + post.to[axis] - post.from[axis] - 2 * POCKET.depth
      bolts.push({ use: 'Châssis', length: FRAME_ROD, grip, over: (FRAME_ROD - grip) / 2, sunk: POCKET.depth, at, dir, through: [beam, post] })
    }
  }
  /** Poutre de gauche à droite, en dedans d'un rang de poteaux. */
  const beamX = (name: string, y: number, row: Row, cols: Column[]) => {
    const z = row === 'devant' ? Z.devant - THIN : Z.derrière + TALL
    const b = add('poutres', name, [cols[0].x, y - TALL, z], [cols[cols.length - 1].x + THIN, y, z + THIN])
    for (const c of cols) bolt(b, c.posts[row])
    return b
  }
  /** Chevron d'avant en arrière, contre une face de deux poteaux. */
  const beamZ = (part: 'poutres' | 'coulisses', name: string, y: number, c: Column, side: number) => {
    const x = side > 0 ? c.x + THIN : c.x - THIN
    const b = add(part, name, [x, y - TALL, Z.derrière], [x + THIN, y, Z.devant + TALL])
    for (const p of Object.values(c.posts)) bolt(b, p)
    return b
  }
  const low = floor + 150
  const level = wings.map((w) => (['devant', 'derrière'] as const).map((row) => beamX('Poutre de niveau', top, row, w.cols)))
  for (const w of wings) {
    for (const c of w.cols) {
      beamZ('poutres', 'Poutre haute de côté', top - TALL, c, c.side)
      beamZ('poutres', 'Poutre basse de côté', low, c, c.side)
    }
    for (const row of ['devant', 'derrière'] as const) beamX('Poutre basse', low + TALL, row, w.cols)
  }
  // les places : reliées en bas seulement, sous le socle ; rien devant ni derrière la machine
  for (const cols of [[far[1], close[0]], [close[1], middle[0]], [middle[1], end[0]]]) for (const row of ['devant', 'derrière'] as const) beamX('Poutre de liaison', low + 2 * TALL, row, cols)
  const rest = -TRAY.drop - TRAY.thick // dessus des coulisses
  for (const w of wings) for (const c of w.cols) if (c.bay) beamZ('coulisses', 'Coulisse', rest, c, c.bay)

  // ---- plateaux, traverses, points de niveau ----
  const head = WASHER + 2 * NUT + 0.8
  wings.forEach((w, i) => {
    const mids = w.cols.map((c) => c.x + THIN / 2)
    // une traverse sur chaque file de poteaux, une entre deux
    const at = mids.flatMap((x, k) => {
      const next = mids[k + 1]
      if (next === undefined) return [x]
      return next - x > 380 ? [x, (x + next) / 2] : [x]
    })
    for (const x of at) {
      const t = add('traverses', 'Traverse', [x - THIN / 2, -PANEL - TALL, -s.depth + 10], [x + THIN / 2, -PANEL, -10])
      for (const b of level[i]) bolts.push({ use: 'Niveau', length: LEVEL_ROD, grip: TALL + PLAY, over: head, sunk: 0, at: [x, b.from[1], (b.from[2] + b.to[2]) / 2], dir: [0, 1, 0], through: [t, b] })
    }
    add('plateaux', `Plateau ${w.name}`, [w.from, -PANEL, -s.depth], [w.to, 0, 0])
  })
  // ---- fond : un montant derrière chaque poteau du fond, un panneau d'un montant à l'autre ----
  const face = -s.depth // son devant, au bord des plateaux
  const spans: [number, number][] = []
  for (const [cols, from, to] of [[[...far, ...close], left, -half], [[...middle, ...end], half, right]] as const) {
    const mids = cols.map((c) => {
      const x = Math.min(Math.max(c.x + (THIN - TALL) / 2, from), to - TALL)
      const post = c.posts.derrière
      const m = add('montants', 'Montant du fond', [x, BACK.foot, face - PANEL - THIN], [x + TALL, BACK.height - BACK.below, face - PANEL])
      crossings.push({ beam: m, post })
      const grip = THIN + TALL - 2 * POCKET.depth
      for (const y of BACK.rods) bolts.push({ use: 'Châssis', length: FRAME_ROD, grip, over: (FRAME_ROD - grip) / 2, sunk: POCKET.depth, at: [c.x + THIN / 2, y, m.from[2] + POCKET.depth], dir: [0, 0, 1], through: [m, post] })
      return x + TALL / 2
    })
    mids.slice(1).forEach((x, i) => {
      const [a, b] = [i ? mids[i] : from, i === mids.length - 2 ? to : x]
      spans.push([a, b])
      add('fond', 'Fond', [a, -BACK.below, face - PANEL], [b, BACK.height - BACK.below, face])
      for (const y of BACK.ribs) add('fond', 'Raidisseur du fond', [mids[i] + TALL / 2 + 1, y, face - PANEL - BACK.rib], [x - TALL / 2 - 1, y + PANEL, face - PANEL])
    })
  }
  /** Une réglette de prises de chaque côté du centre, une au bout de droite : milieu, en largeur. */
  const sockets = [spans[2], spans[3], spans[5]].map(([a, b]) => (a + b) / 2)
  /** Les places, centre, droite, gauche : leur milieu et leur largeur. */
  const bays = [{ x: 0, wide: s.bay }, { x: (second[0] + second[1]) / 2, wide: SECOND.bay }, { x: mid, wide: THIRD.bay }]
  return { settings: s, pieces, bolts, crossings, floor, left, right, bays, sockets, spans, rest, posts: pieces.filter((p) => p.part === 'poteaux'), rows: Z }
}
export type Layout = ReturnType<typeof layout>
