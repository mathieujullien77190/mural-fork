/** Source des cotes. Repère (mm) : x droite, y haut, z vers soi. Origine : la lame, au ras du plateau de la scie. */
export type P3 = [x: number, y: number, z: number]
export type Stock = 'chevron' | 'panneau' | 'tasseau'
export interface Piece {
  /** Repère écrit sur le chevron : A, B… Z, AA… Vide pour un panneau. */
  mark: string
  part: 'poteaux' | 'poutres' | 'planches' | 'traverses' | 'guide' | 'cales-guide' | 'tasseaux' | 'panneau-droite' | 'panneau-sortie'
  /** Même nom : même pièce, à la même longueur. */
  name: string
  stock: Stock
  from: P3
  to: P3
}
export interface Bolt {
  use: 'Châssis' | 'Planches de la scie' | 'Scie' | 'Niveau' | 'Guide'
  size: 'M8'
  length: number
  /** « écrou » : tige filetée coupée à la longueur, un écrou à chaque bout. « réglage » : deux écrous bloqués l'un contre l'autre font la tête. */
  head: 'écrou' | 'réglage'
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
  /** Trous de fixation des pieds, de part et d'autre du milieu. */
  feet: { x: 245, z: 205 },
  /** Rainures du guide d'angle : distance à la lame, largeur, profondeur. */
  grooves: { at: [-140, 140], width: 20, depth: 10 },
}
/** Ce que la scie occupe ; sert au modèle et aux contrôles. */
export const SAW_BOXES: Record<'table' | 'body' | 'outlet' | 'crank', [P3, P3]> = {
  table: [[-SAW.width / 2, -28, -SAW.depth / 2], [SAW.width / 2, 0, SAW.depth / 2]],
  body: [[-280, -SAW.height, -280], [280, -28, 280]],
  outlet: [[-35, -265, -385], [35, -195, -280]],
  crank: [[-60, -240, 280], [60, -120, 345]],
}
export const PANEL = 19
/** Chevrons de pin de 63 × 70 de l'utilisateur, une fois dégauchis. Toujours posés sur chant, sauf sous la scie. */
export const [THIN, TALL] = [58, 64]
/** Table de sortie : plus basse, exprès, pour que la planche ne bute pas dessus. */
export const DROP = 0.5
/** Vide entre le plateau et chaque rallonge, poussée contre la scie. Le guide et les rails d'origine sont démontés. */
export const GAP = { right: 1, back: 1 }
/** Tasseaux vissés sous les panneaux, contre les traverses : le panneau glisse vers la scie, sans se mettre de travers. */
export const BATTEN = { size: 20, end: 40 }
/** Rails du guide : profilé alu 20 × 40, debout, l'un devant la scie, l'autre au bout de la table de sortie. `out` : du bord de la table à leur milieu. */
export const RAIL = { wide: 20, high: 40, top: -12, out: { front: 25, rear: 26 } }
/** Poteaux en x, vus d'un autre fichier. */
export const POST_X = { milieu: 330, droite: (l: { right: number }) => l.right - 16 - THIN }
/** Les rails commencent juste à gauche de la lame : l'interrupteur de la scie, devant, reste libre. */
export const RAIL_X = { from: -60, to: (l: { right: number }) => l.right - 16 }
/** Face gauche du guide dans le modèle ; il glisse ensuite. */
export const FENCE_START = 301.4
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
export const NUT = { M8: 6.8 }
export const WASHER = 1.6

/**
 * Les deux trous d'un croisement, depuis son centre : de côté (+x ou +z), puis vers le haut.
 * Symétriques : après un demi-tour, les mêmes trous, donc un seul gabarit pour les deux bouts d'une poutre.
 * Les tiges des deux sens passent à des hauteurs différentes : elles se croisent dans le poteau sans se toucher.
 */
export const PAIR: Record<'largeur' | 'profondeur', [side: number, up: number][]> = { largeur: [[-15, -20], [15, 20]], profondeur: [[-15, 7], [15, -7]] }

export const layout = (s: Settings) => {
  const pieces: Piece[] = []
  const bolts: Bolt[] = []
  let marked = 0
  const letters = (i: number): string => (i < 26 ? '' : letters(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26))
  const add = (part: Piece['part'], name: string, stock: Stock, from: P3, to: P3): Piece => {
    const p: Piece = { mark: stock === 'chevron' ? letters(marked++) : '', part, name, stock, from, to }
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
  const X = { gauche: -290, milieu: POST_X.milieu, droite: POST_X.droite({ right }) }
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
  const crossings: { beam: Piece; post: Piece; alongX: boolean }[] = []
  const bolt = (beam: Piece, post: Piece) => {
    const alongX = beam.to[0] - beam.from[0] > beam.to[2] - beam.from[2]
    crossings.push({ beam, post, alongX })
    const axis = alongX ? 2 : 0
    const across = alongX ? 0 : 2
    const outer = beam.from[axis] >= post.to[axis] ? 1 : -1
    const middle = (beam.from[1] + beam.to[1]) / 2
    for (const [side, up] of PAIR[alongX ? 'largeur' : 'profondeur']) {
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
  /** Poutre d'avant en arrière, contre une face d'une file de poteaux ; `past` : ce qui dépasse derrière, puis devant. */
  const beamZ = (name: string, y: number, col: Col, side: 'gauche' | 'droite', rows: Row[], past: [back: number, front: number] = [0, 0]) => {
    const x = side === 'droite' ? X[col] + THIN : X[col] - THIN
    const b = add('poutres', name, 'chevron', [x, y - TALL, Z[rows[rows.length - 1]] - past[0]], [x + THIN, y, Z[rows[0]] + TALL + past[1]])
    for (const row of rows) bolt(b, posts[row][col])
    return b
  }
  const all: Col[] = ['gauche', 'milieu', 'droite']
  const outBeams = [beamX('Poutre de niveau, sortie', top, 'milieu', 'derrière', all), beamX('Poutre de niveau, sortie', top, 'arrière', 'derrière', all)]
  const rightBeams = [beamZ('Poutre de niveau, droite', top, 'milieu', 'droite', ['devant', 'milieu']), beamZ('Poutre de niveau, droite', top, 'droite', 'gauche', ['devant', 'milieu'])]
  beamX('Poutre avant', top - TALL, 'devant', 'derrière', ['milieu', 'droite'])
  // elles dépassent derrière, et passent sous les poutres de niveau de la sortie : elles les portent, comme en bas
  beamZ('Poutre haute de côté', top - TALL, 'gauche', 'droite', ['milieu', 'arrière'], [THIN, 0])
  beamZ('Poutre haute de côté', top - TALL, 'droite', 'gauche', ['milieu', 'arrière'], [THIN, 0])
  const deckBeams = [beamZ('Poutre sous la scie', deck, 'gauche', 'droite', ['devant', 'milieu']), beamZ('Poutre sous la scie', deck, 'milieu', 'gauche', ['devant', 'milieu'])]
  const low = floor + 150
  // les poutres en profondeur dépassent, et passent sous celles en largeur : elles les portent. Rien ne les visse entre elles, choix de l'utilisateur
  beamZ('Poutre basse, en profondeur', low, 'gauche', 'droite', ['devant', 'milieu', 'arrière'], [THIN, THIN])
  beamZ('Poutre basse, en profondeur', low, 'milieu', 'droite', ['devant', 'milieu', 'arrière'], [THIN, THIN])
  beamZ('Poutre basse, en profondeur', low, 'droite', 'gauche', ['devant', 'milieu', 'arrière'], [THIN, THIN])
  // devant les poteaux : la visseuse passe derrière, sous les réglages de la scie
  beamX('Poutre basse, en largeur', low + TALL, 'devant', 'devant', all)
  beamX('Poutre basse, en largeur', low + TALL, 'arrière', 'derrière', all)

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
  const mid = (p: Piece, axis: 0 | 2) => (p.from[axis] + p.to[axis]) / 2

  /** Tasseau contre une face de la traverse, le long d'elle. */
  const batten = (t: Piece, across: 0 | 2, side: 1 | -1) => {
    const [from, to] = [[...t.from] as P3, [...t.to] as P3]
    const along = across === 0 ? 2 : 0
    ;[from[along], to[along]] = [t.from[along] + BATTEN.end, t.to[along] - BATTEN.end]
    ;[from[across], to[across]] = side > 0 ? [t.to[across], t.to[across] + BATTEN.size] : [t.from[across] - BATTEN.size, t.from[across]]
    from[1] = t.to[1] - BATTEN.size
    add('tasseaux', `Tasseau de ${BATTEN.size} × ${BATTEN.size}`, 'tasseau', from, to)
  }
  // les panneaux sont posés sur les traverses, pas fixés pour l'instant : choix de l'utilisateur
  add('panneau-droite', 'Rallonge de droite', 'panneau', [rightFrom, -PANEL, -SAW.depth / 2], [right, 0, SAW.depth / 2])
  for (const z of [140, -60, -275]) {
    const t = add('traverses', 'Traverse de droite', 'chevron', [rightFrom + 10, -PANEL - TALL, z - THIN / 2], [right - 10, -PANEL, z + THIN / 2])
    for (const b of rightBeams) level(t, b, mid(b, 0), z, 0)
    // un tasseau du côté du milieu, sur les deux traverses du bord
    if (z === 140) batten(t, 2, -1)
    if (z === -275) batten(t, 2, 1)
  }

  add('panneau-sortie', 'Table de sortie', 'panneau', [left, -PANEL - DROP, end], [right, -DROP, back])
  // jamais derrière une rainure de la scie, pour pouvoir y mettre une glissière plus tard : une au bord, une entre les deux, puis la suite. Celle du milieu évite
  // aussi le poteau et la poutre à sa droite, qui gêneraient la visseuse
  const [near, last] = [X.milieu - 30, X.droite - THIN - 45]
  const count = Math.ceil((last - near) / 420)
  for (const x of [X.gauche + THIN / 2, 0, ...Array.from({ length: count + 1 }, (_, i) => near + ((last - near) * i) / count)]) {
    const t = add('traverses', 'Traverse de sortie', 'chevron', [x - THIN / 2, -PANEL - DROP - TALL, end + 10], [x + THIN / 2, -PANEL - DROP, back - 10])
    for (const b of outBeams) level(t, b, x, mid(b, 2), DROP)
    if (x === X.gauche + THIN / 2) batten(t, 0, 1)
    if (x === last) batten(t, 0, -1)
  }
  // ---- guide : les cales des deux rails, puis le guide ----
  const seatY = RAIL.top - RAIL.high
  const clamp = (block: Piece, other: Piece, at: P3, dir: P3, grip: number) => bolts.push({ use: 'Guide', size: 'M8', length: FRAME_ROD, head: 'écrou', over: WASHER + NUT.M8 + 2, at, dir, grip, through: [block, other] })
  for (const col of ['milieu', 'droite'] as const) {
    const post = posts.devant[col]
    const block = add('cales-guide', 'Cale du rail, devant', 'chevron', [X[col], seatY - 120, post.to[2]], [X[col] + THIN, seatY, post.to[2] + THIN])
    for (const y of [-120, -160]) clamp(block, post, [X[col] + THIN / 2, y, block.to[2]], [0, 0, -1], THIN + TALL)
  }
  // derrière, contre la dernière poutre de niveau : à l'écart des poteaux, des traverses et du passage de la visseuse
  for (const x of [100, X.droite - THIN - 2]) {
    const beam = outBeams[1]
    const block = add('cales-guide', 'Cale du rail, derrière', 'chevron', [x, seatY - 120, beam.from[2] - THIN], [x + THIN, seatY, beam.from[2]])
    for (const y of [-120, -160]) clamp(block, beam, [x + THIN / 2, y, block.from[2]], [0, 0, 1], 2 * THIN)
  }
  const rails = { front: SAW.depth / 2 + RAIL.out.front, rear: end - RAIL.out.rear }
  // d'un bout à l'autre de la table
  add('guide', 'Guide', 'chevron', [FENCE_START, 1, rails.rear - 20], [FENCE_START + THIN, 1 + TALL, rails.front + 20])
  return { settings: s, rails, pieces, bolts, crossings, floor, left, right, back, end, posts: Object.values(posts).flatMap((r) => Object.values(r)) }
}
export type Layout = ReturnType<typeof layout>
