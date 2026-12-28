/** Source des cotes. Repère (mm) : x droite, y haut, z vers soi. Origine : la lame, au ras du plateau de la scie. */
export type P3 = [x: number, y: number, z: number]
export type Stock = 'chevron' | 'panneau'
export interface Piece {
  part: 'poteaux' | 'poutres' | 'planches' | 'traverses' | 'panneau-droite' | 'panneau-sortie'
  /** Même nom : même pièce, à la même longueur. */
  name: string
  stock: Stock
  from: P3
  to: P3
}
export interface Bolt {
  use: 'Châssis' | 'Planches de la scie' | 'Scie' | 'Niveau' | 'Panneaux'
  size: 'M6' | 'M8'
  length: number
  /** « écrou » : tige filetée coupée à la longueur, un écrou à chaque bout. « réglage » : deux écrous bloqués l'un contre l'autre font la tête. */
  head: 'hexagonale' | 'écrou' | 'réglage'
  /** Sous la tête, puis vers le bout. */
  at: P3
  dir: P3
  /** Du dessous de la tête à l'écrou ; pour un réglage, à ce qui est taraudé. */
  grip: number
  /** Tige filetée : ce qui dépasse avant `at`. */
  over: number
  /** Le bois qu'il traverse. */
  through: Piece[]
}
export interface Settings {
  /** Du sol au plateau. */
  height: number
  /** Largeur de la rallonge de droite. */
  right: number
  /** Profondeur de la table de sortie. */
  out: number
}
export const START: Settings = { height: 880, right: 800, out: 800 }
export const LIMITS: Record<keyof Settings, [min: number, max: number]> = { height: [800, 950], right: [400, 1000], out: [400, 1000] }

/** Bosch GTS 10 J. Plateau, hauteur, poids et lame : fiches Bosch, version récente. Le reste est estimé, à mesurer. */
export const SAW = {
  width: 642,
  depth: 634,
  height: 325,
  weight: 26,
  blade: { radius: 127, kerf: 2.8, up: 60 },
  /** Largeur de coupe à droite, version ancienne. */
  capacity: 460,
  /** Rails du guide, devant et derrière : dépassement. */
  rail: 33,
  /** Trous de fixation des pieds, de part et d'autre du milieu. */
  feet: { x: 245, z: 205 },
  /** Rainures du guide d'angle : distance à la lame, largeur, profondeur. */
  grooves: { at: [-140, 140], width: 20, depth: 10 },
}
/** Ce que la scie occupe ; sert au modèle et aux contrôles. */
export const SAW_BOXES: Record<'table' | 'body' | 'outlet' | 'crank' | 'frontRail' | 'backRail', [P3, P3]> = {
  table: [[-SAW.width / 2, -28, -SAW.depth / 2], [SAW.width / 2, 0, SAW.depth / 2]],
  body: [[-280, -SAW.height, -280], [280, -28, 280]],
  outlet: [[-35, -265, -385], [35, -195, -280]],
  crank: [[-60, -240, 280], [60, -120, 345]],
  frontRail: [[-SAW.width / 2, -58, SAW.depth / 2], [470, -20, SAW.depth / 2 + SAW.rail]],
  backRail: [[-SAW.width / 2, -58, -SAW.depth / 2 - SAW.rail], [470, -20, -SAW.depth / 2]],
}
export const PANEL = 19
/** Chevrons de pin de 63 × 70 de l'utilisateur, une fois dégauchis. Toujours posés sur chant, sauf sous la scie. */
export const [THIN, TALL] = [58, 64]
/** Table de sortie : plus basse, exprès, pour que la planche ne bute pas dessus. */
export const DROP = 0.5
/** Vide entre le plateau et chaque rallonge ; derrière, la place du rail du guide. */
export const GAP = { right: 1, back: 40 }
/** Panneaux coulissants : ils glissent d'autant dans tous les sens, car les trous des traverses (`LOOSE`) sont plus grands que les vis M6. */
export const SLIDE = 6
export const LOOSE = 6 + 2 * SLIDE
/** Pied réglable, à mi-course. */
export const FOOT = 40
/** Entre poutre et traverse : la place de l'écrou frein et du contre-écrou, et la course. */
export const PLAY = 25
/** Écrou frein M8, et sa rondelle. */
export const LOCKNUT = 8
/** Tige du châssis : la même longueur partout. */
export const FRAME_ROD = 150
/** Tige de réglage d'une rallonge : elle tourne sur place dans la poutre, et se visse dans un insert de la traverse. */
export const LEVEL_ROD = 120
/**
 * Tige de réglage de la scie : elle tourne sur place dans la planche, et se visse dans un manchon tenu sous la patte de la scie.
 * `play` : de la planche à la patte ; `foot` : épaisseur de la patte, estimée ; `short` : le boulon qui tient le manchon.
 */
export const SAW_ROD = { play: 60, length: 110, sleeve: 40, foot: 10, short: 25 }
/** Prise mini dans un filet. */
export const BITE = 8
export const NUT = { M6: 5.2, M8: 6.8 }
export const WASHER = 1.6

export const layout = (s: Settings) => {
  const pieces: Piece[] = []
  const bolts: Bolt[] = []
  const add = (part: Piece['part'], name: string, stock: Stock, from: P3, to: P3): Piece => {
    const p: Piece = { part, name, stock, from, to }
    pieces.push(p)
    return p
  }
  const floor = -s.height
  const [left, right] = [-SAW.width / 2, SAW.width / 2 + GAP.right + s.right]
  const rightFrom = SAW.width / 2 + GAP.right
  const back = -SAW.depth / 2 - GAP.back
  const end = back - s.out
  /** Ce qui dépasse sous un réglage : rondelle, deux écrous, un peu de tige. */
  const head = WASHER + 2 * NUT.M8 + 0.8
  const top = -PANEL - TALL - PLAY
  const seat = -SAW.height - SAW_ROD.play // dessus des planches
  const deck = seat - THIN

  // ---- poteaux : trois rangs de trois ; celui de devant à gauche s'arrête sous la scie ----
  const X = { gauche: -290, milieu: 330, droite: right - 16 - THIN }
  const Z = { devant: 235, milieu: -460, arrière: end + 17 + THIN }
  type Col = keyof typeof X
  type Row = keyof typeof Z
  const posts = {} as Record<Row, Record<Col, Piece>>
  for (const row of Object.keys(Z) as Row[]) {
    posts[row] = {} as Record<Col, Piece>
    for (const col of Object.keys(X) as Col[]) {
      const short = row === 'devant' && col === 'gauche'
      posts[row][col] = add('poteaux', short ? 'Poteau court' : 'Poteau', 'chevron', [X[col], floor + FOOT, Z[row]], [X[col] + THIN, short ? deck : top, Z[row] + TALL])
    }
  }

  // ---- poutres, posées contre les poteaux ; deux boulons à chaque croisement ----
  /** Les boulons des deux sens passent à des hauteurs différentes : ils se croisent dans le poteau sans se toucher. */
  const bolt = (beam: Piece, post: Piece) => {
    const alongX = beam.to[0] - beam.from[0] > beam.to[2] - beam.from[2]
    const axis = alongX ? 2 : 0
    const across = alongX ? 0 : 2
    const outer = beam.from[axis] >= post.to[axis] ? 1 : -1
    const middle = (beam.from[1] + beam.to[1]) / 2
    for (const [side, up] of alongX ? [[-15, -20], [15, 7]] : [[-15, 20], [15, -7]]) {
      const at: P3 = [0, middle + up, 0]
      at[axis] = outer > 0 ? beam.to[axis] : beam.from[axis]
      at[across] = (post.from[across] + post.to[across]) / 2 + side
      const dir: P3 = [0, 0, 0]
      dir[axis] = -outer
      bolts.push({ use: 'Châssis', size: 'M8', length: FRAME_ROD, head: 'écrou', over: WASHER + NUT.M8 + 2, at, dir, grip: THIN + post.to[axis] - post.from[axis], through: [beam, post] })
    }
  }
  /** Poutre de gauche à droite, contre une face d'un rang de poteaux. */
  const beamX = (name: string, y: number, row: Row, side: 'devant' | 'derrière', cols: Col[]) => {
    const z = side === 'devant' ? Z[row] + TALL : Z[row] - THIN
    const b = add('poutres', name, 'chevron', [X[cols[0]], y - TALL, z], [X[cols[cols.length - 1]] + THIN, y, z + THIN])
    for (const col of cols) bolt(b, posts[row][col])
    return b
  }
  /** Poutre d'avant en arrière, contre une face d'une file de poteaux ; `past` : ce qui dépasse à chaque bout. */
  const beamZ = (name: string, y: number, col: Col, side: 'gauche' | 'droite', rows: Row[], past = 0) => {
    const x = side === 'droite' ? X[col] + THIN : X[col] - THIN
    const b = add('poutres', name, 'chevron', [x, y - TALL, Z[rows[rows.length - 1]] - past], [x + THIN, y, Z[rows[0]] + TALL + past])
    for (const row of rows) bolt(b, posts[row][col])
    return b
  }
  const all: Col[] = ['gauche', 'milieu', 'droite']
  const outBeams = [beamX('Poutre de niveau, sortie', top, 'milieu', 'derrière', all), beamX('Poutre de niveau, sortie', top, 'arrière', 'derrière', all)]
  const rightBeams = [beamZ('Poutre de niveau, droite', top, 'milieu', 'droite', ['devant', 'milieu']), beamZ('Poutre de niveau, droite', top, 'droite', 'gauche', ['devant', 'milieu'])]
  beamX('Poutre avant', top - TALL, 'devant', 'derrière', ['milieu', 'droite'])
  beamZ('Poutre haute de côté', top - TALL, 'gauche', 'droite', ['milieu', 'arrière'])
  beamZ('Poutre haute de côté', top - TALL, 'droite', 'gauche', ['milieu', 'arrière'])
  const deckBeams = [beamZ('Poutre sous la scie', deck, 'gauche', 'droite', ['devant', 'milieu']), beamZ('Poutre sous la scie', deck, 'milieu', 'gauche', ['devant', 'milieu'])]
  const low = floor + 150
  // les poutres en profondeur dépassent, et passent sous celles en largeur : elles les portent, une tige debout les serre ensemble
  const under = [
    beamZ('Poutre basse, en profondeur', low, 'gauche', 'droite', ['devant', 'milieu', 'arrière'], THIN),
    beamZ('Poutre basse, en profondeur', low, 'milieu', 'droite', ['devant', 'milieu', 'arrière'], THIN),
    beamZ('Poutre basse, en profondeur', low, 'droite', 'gauche', ['devant', 'milieu', 'arrière'], THIN),
  ]
  // devant les poteaux : la visseuse passe derrière, sous les réglages de la scie
  const over = [beamX('Poutre basse, en largeur', low + TALL, 'devant', 'devant', all), beamX('Poutre basse, en largeur', low + TALL, 'arrière', 'derrière', all)]
  for (const a of over)
    for (const b of under)
      bolts.push({ use: 'Châssis', size: 'M8', length: FRAME_ROD, head: 'écrou', over: WASHER + NUT.M8 + 2, at: [(b.from[0] + b.to[0]) / 2, a.to[1], (a.from[2] + a.to[2]) / 2], dir: [0, -1, 0], grip: 2 * TALL, through: [a, b] })

  // ---- planches qui portent la scie ----
  for (const z of [SAW.feet.z, -SAW.feet.z]) {
    const plank = add('planches', 'Planche de la scie', 'chevron', [X.gauche, deck, z - TALL / 2], [X.milieu - 2, seat, z + TALL / 2])
    for (const beam of deckBeams)
      bolts.push({ use: 'Planches de la scie', size: 'M8', length: FRAME_ROD, head: 'écrou', over: WASHER + NUT.M8 + 2, at: [(beam.from[0] + beam.to[0]) / 2, seat, z], dir: [0, -1, 0], grip: THIN + TALL, through: [plank, beam] })
    for (const x of [-SAW.feet.x, SAW.feet.x]) bolts.push({ use: 'Scie', size: 'M8', length: SAW_ROD.length, head: 'réglage', over: head, at: [x, deck, z], dir: [0, 1, 0], grip: THIN + SAW_ROD.play - SAW_ROD.sleeve - WASHER, through: [plank] })
  }

  // ---- rallonges : panneau, traverses, points de niveau ----
  const level = (stiffener: Piece, beam: Piece, x: number, z: number, drop: number) =>
    bolts.push({ use: 'Niveau', size: 'M8', length: LEVEL_ROD, head: 'réglage', over: head, at: [x, beam.from[1], z], dir: [0, 1, 0], grip: TALL + PLAY - drop, through: [stiffener, beam] })
  const hold = (panel: Piece, stiffener: Piece, x: number, z: number, drop: number) =>
    bolts.push({ use: 'Panneaux', size: 'M6', length: 75, head: 'hexagonale', over: 0, at: [x, -PANEL - drop - TALL - WASHER, z], dir: [0, 1, 0], grip: TALL + WASHER, through: [stiffener, panel] })
  const mid = (p: Piece, axis: 0 | 2) => (p.from[axis] + p.to[axis]) / 2

  const side = add('panneau-droite', 'Rallonge de droite', 'panneau', [rightFrom, -PANEL, -SAW.depth / 2], [right, 0, SAW.depth / 2])
  for (const z of [140, -60, -275]) {
    const t = add('traverses', 'Traverse de droite', 'chevron', [rightFrom + 10, -PANEL - TALL, z - THIN / 2], [right - 10, -PANEL, z + THIN / 2])
    for (const b of rightBeams) level(t, b, mid(b, 0), z, 0)
    for (const x of [t.from[0] + 24, mid(t, 0), t.to[0] - 31]) hold(side, t, x, z, 0)
  }

  const out = add('panneau-sortie', 'Table de sortie', 'panneau', [left, -PANEL - DROP, end], [right, -DROP, back])
  const [first, last] = [-140, X.droite - THIN - 45]
  const count = Math.ceil((last - first) / 420) + 1
  for (let i = 0; i < count; i++) {
    let x = first + ((last - first) * i) / (count - 1)
    // ni au-dessus du poteau du milieu, ni de la poutre à sa droite : ils gêneraient la visseuse
    const [near, far] = [X.milieu - 30, X.milieu + 2 * THIN + 30]
    if (x > near && x < far) x = x < (near + far) / 2 ? near : far
    const t = add('traverses', 'Traverse de sortie', 'chevron', [x - THIN / 2, -PANEL - DROP - TALL, end + 10], [x + THIN / 2, -PANEL - DROP, back - 10])
    for (const b of outBeams) level(t, b, x, mid(b, 2), DROP)
    const [a, b] = [back - 38, mid(outBeams[1], 2) + 60]
    for (const z of [a, (outBeams[0].from[2] - 30 + b) / 2, b]) hold(out, t, x, z, DROP)
  }
  return { settings: s, pieces, bolts, floor, left, right, back, end, posts: Object.values(posts).flatMap((r) => Object.values(r)) }
}
export type Layout = ReturnType<typeof layout>
