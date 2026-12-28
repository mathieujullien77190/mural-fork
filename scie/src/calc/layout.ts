/** Source des cotes. Repère (mm) : x droite, y haut, z vers soi. Origine : la lame, au ras du plateau de la scie. */
export type P3 = [x: number, y: number, z: number]
export type Stock = 'chevron' | 'panneau'
export interface Piece {
  /** Repère écrit sur le chevron, choix de l'utilisateur : une lettre par famille (`FAMILY`), puis un numéro. Vide pour un panneau. */
  mark: string
  part: 'poteaux' | 'poutres' | 'planches' | 'traverses' | 'guide' | 'panneau-droite' | 'panneau-sortie'
  /** Même nom : même pièce, à la même longueur. */
  name: string
  stock: Stock
  from: P3
  to: P3
}
/** V : debout ; H : couché ; P : porte un plateau ; S : sous la scie ; G : guide. La barre du rail a le sien, R. */
const FAMILY: Record<Piece['part'], string> = { poteaux: 'V', poutres: 'H', traverses: 'P', planches: 'S', guide: 'G', 'panneau-droite': '', 'panneau-sortie': '' }
export interface Bolt {
  use: 'Châssis' | 'Poutre sur poutre' | 'Planches de la scie' | 'Scie' | 'Niveau' | 'Barre du rail'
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
  /** Profondeur du logement où l'écrou et sa rondelle sont noyés, à chaque bout ; 0 : posés sur le bois. */
  sunk: number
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
/** Table de sortie : une plaque de contreplaqué de 1600 × 800 entière, choix de l'utilisateur ; la rallonge de droite en découle. */
export const START: Settings = { height: 880, right: 957, out: 800 }
export const LIMITS: Record<keyof Settings, [min: number, max: number]> = { height: [800, 950], right: [407, 957], out: [400, 800] }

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
/** Contreplaqué, choix de l'utilisateur : le plus épais de son magasin, à mesurer sur la plaque. */
export const PANEL = 15
/** Chevrons de pin de 63 × 70 de l'utilisateur, une fois dégauchis. Toujours posés sur chant, sauf sous la scie. */
export const [THIN, TALL] = [58, 64]
/** Vide entre le plateau et chaque rallonge, poussée contre la scie. Le guide et les rails d'origine sont démontés. */
export const GAP = { right: 1, back: 1 }
/**
 * Rails du guide : profilé alu 20 × 40, debout, l'un devant la scie, l'autre au bout de la table de sortie. Chacun est serré contre un chevron
 * posé sous le panneau, à la demande de l'utilisateur : quand on règle l'inclinaison du plateau, le rail suit. `out` : du bord de la table à leur milieu.
 */
export const RAIL = { wide: 20, high: 40, top: -12, out: 13 }
/**
 * Le rail prend la ligne du bord du plateau, à la demande de l'utilisateur : serré contre lui à travers des cales de contreplaqué, une par vis, qui restent en place.
 * `back` : retrait du chevron derrière elles, comblé au papier, pour qu'il n'impose pas sa forme.
 */
export const SHIM = { thick: 3, back: 1, long: 30 }
/**
 * Les poutres arrivent à fleur des poteaux, à la demande de l'utilisateur. Seule exception : un bout qui tomberait contre le côté d'une autre poutre s'arrête avant,
 * de l'épaisseur du contreplaqué des gabarits. Un chevron un peu trop long ne pousse alors rien.
 */
export const SHORT = 3
/** Barre qui porte le rail de derrière : tige M8 dans le bout de chaque traverse, prise dans un écrou à tourillon. De côté et en hauteur, elle évite la tige de réglage. */
export const BAR_ROD = { length: 120, bite: 40, side: 15, y: -66, barrel: { radius: 8, length: 24 } }
/** Poteaux en x, vus d'un autre fichier. */
export const POST_X = { milieu: 330, droite: (l: { right: number }) => l.right - 16 - THIN }
/** Les rails commencent juste à gauche de la lame : l'interrupteur de la scie, devant, reste libre. À droite, jamais plus loin qu'une barre du commerce, entière. */
export const RAIL_X = { from: -60, bar: 1200, to: (l: { right: number }) => Math.min(l.right - 16, RAIL_X.from + RAIL_X.bar) }
/** Face gauche du guide dans le modèle ; il glisse ensuite. */
export const FENCE_START = 301.4
/** Pied réglable, à mi-course. */
export const FOOT = 40
/** Entre poutre et traverse : la place de l'écrou frein et du contre-écrou, et la course. */
export const PLAY = 25
/** Écrou frein M8, et sa rondelle. */
export const LOCKNUT = 8
/** Tige du châssis : la même longueur partout, écrous et rondelles noyés dans le bois, à la demande de l'utilisateur. */
export const FRAME_ROD = 115
/** Logement de l'écrou et de sa rondelle, à chaque bout : assez large pour une douille de 13. `stacked` : plus profond là où deux poutres sont l'une sur l'autre, pour garder la même tige. */
export const POCKET = { radius: 10, depth: 13, stacked: 17 }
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
 * Les deux trous d'un croisement, depuis son centre : de côté (+x ou +z), puis vers le haut. Côte à côte dans un sens, l'un au-dessus de l'autre dans l'autre sens.
 * C'est la place qui laisse le plus de bois autour des logements (3,9 mm au moins), même là où deux poutres à la même hauteur se croisent dans un poteau.
 * Symétriques : un seul gabarit pour les deux bouts d'une poutre, et les mêmes trous s'il est posé à l'envers.
 */
export const PAIR: Record<'largeur' | 'profondeur', [side: number, up: number][]> = { largeur: [[-15, 0], [15, 0]], profondeur: [[0, -18], [0, 18]] }

export const layout = (s: Settings) => {
  const pieces: Piece[] = []
  const bolts: Bolt[] = []
  const counts = new Map<string, number>()
  const markOf = (part: Piece['part'], name: string) => {
    const family = name === 'Barre du rail' ? 'R' : FAMILY[part]
    const count = (counts.get(family) ?? 0) + 1
    counts.set(family, count)
    return `${family}${count}`
  }
  const add = (part: Piece['part'], name: string, stock: Stock, from: P3, to: P3): Piece => {
    const p: Piece = { mark: stock === 'chevron' ? markOf(part, name) : '', part, name, stock, from, to }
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
  const rails = { front: SAW.depth / 2 + RAIL.out, rear: end - RAIL.out }
  const X = { gauche: -290, milieu: POST_X.milieu, droite: POST_X.droite({ right }) }
  const Z = { devant: 291, milieu: -460, arrière: end }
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

  /** Tige du châssis à travers `total` mm de bois : entre les deux logements, et autant de tige à chaque bout. */
  const stud = (total: number, depth = POCKET.depth) => {
    const grip = total - 2 * depth
    return { size: 'M8', length: FRAME_ROD, head: 'écrou', grip, over: (FRAME_ROD - grip) / 2, sunk: depth } as const
  }
  // ---- poutres, posées contre les poteaux ; deux boulons à chaque croisement ----
  const crossings: { beam: Piece; post: Piece; alongX: boolean; single: boolean }[] = []
  /** `count` : 1 ou 0 tige là où deux poutres à la même hauteur se croisent dans un poteau. Jamais quatre trous au même endroit, à la demande de l'utilisateur. */
  const bolt = (beam: Piece, post: Piece, count = 2) => {
    if (!count) return
    const alongX = beam.to[0] - beam.from[0] > beam.to[2] - beam.from[2]
    crossings.push({ beam, post, alongX, single: count === 1 })
    const axis = alongX ? 2 : 0
    const across = alongX ? 0 : 2
    const outer = beam.from[axis] >= post.to[axis] ? 1 : -1
    const middle = (beam.from[1] + beam.to[1]) / 2
    for (const [side, up] of PAIR[alongX ? 'largeur' : 'profondeur'].slice(0, count)) {
      const at: P3 = [0, middle + up, 0]
      at[axis] = (outer > 0 ? beam.to[axis] : beam.from[axis]) - outer * POCKET.depth
      at[across] = (post.from[across] + post.to[across]) / 2 + side
      const dir: P3 = [0, 0, 0]
      dir[axis] = -outer
      bolts.push({ use: 'Châssis', ...stud(THIN + post.to[axis] - post.from[axis]), at, dir, through: [beam, post] })
    }
  }
  /** Poutre de gauche à droite, contre une face d'un rang de poteaux. */
  const beamX = (name: string, y: number, row: Row, side: 'devant' | 'derrière', cols: Col[], held: Partial<Record<Col, number>> = {}) => {
    const z = side === 'devant' ? Z[row] + TALL : Z[row] - THIN
    const b = add('poutres', name, 'chevron', [X[cols[0]], y - TALL, z], [X[cols[cols.length - 1]] + THIN, y, z + THIN])
    for (const col of cols) bolt(b, posts[row][col], held[col])
    return b
  }
  /** Poutre d'avant en arrière, contre une face d'une file de poteaux. */
  const beamZ = (name: string, y: number, col: Col, side: 'gauche' | 'droite', rows: Row[], short = 0) => {
    const x = side === 'droite' ? X[col] + THIN : X[col] - THIN
    const b = add('poutres', name, 'chevron', [x, y - TALL, Z[rows[rows.length - 1]] + short], [x + THIN, y, Z[rows[0]] + TALL])
    for (const row of rows) bolt(b, posts[row][col])
    return b
  }
  const all: Col[] = ['gauche', 'milieu', 'droite']
  const outBeams = [beamX('Poutre de niveau, sortie', top, 'milieu', 'derrière', all, { milieu: 1, droite: 0 }), beamX('Poutre de niveau, sortie', top, 'arrière', 'devant', all)]
  // leur bout de derrière tombe contre la première poutre de la sortie
  const rightBeams = [beamZ('Poutre de niveau, droite', top, 'milieu', 'droite', ['devant', 'milieu'], SHORT), beamZ('Poutre de niveau, droite', top, 'droite', 'gauche', ['devant', 'milieu'], SHORT)]
  // juste sous les poutres de niveau de droite, à la demande de l'utilisateur : elle les porte
  const frontBeam = beamX('Poutre avant', top - TALL, 'devant', 'derrière', ['milieu', 'droite'])
  // elles passent sous les poutres de niveau de la sortie : elles les portent, comme en bas
  beamZ('Poutre haute de côté', top - TALL, 'gauche', 'droite', ['milieu', 'arrière'])
  const under = beamZ('Poutre haute de côté', top - TALL, 'droite', 'gauche', ['milieu', 'arrière'])
  // la première poutre de niveau se fixe sur celle-ci, pas sur le poteau, où la poutre de droite a déjà ses deux trous
  for (const s of [-1, 1])
    bolts.push({ use: 'Poutre sur poutre', ...stud(2 * TALL, POCKET.stacked), at: [(under.from[0] + under.to[0]) / 2 + 15 * s, top - POCKET.stacked, (outBeams[0].from[2] + outBeams[0].to[2]) / 2 + 15 * s], dir: [0, -1, 0], through: [outBeams[0], under] })
  const deckBeams = [beamZ('Poutre sous la scie', deck, 'gauche', 'droite', ['devant', 'milieu']), beamZ('Poutre sous la scie', deck, 'milieu', 'gauche', ['devant', 'milieu'])]
  const low = floor + 150
  // les poutres en profondeur passent sous celles en largeur : elles les portent. Rien ne les visse entre elles, choix de l'utilisateur
  beamZ('Poutre basse, en profondeur', low, 'gauche', 'droite', ['devant', 'milieu', 'arrière'])
  beamZ('Poutre basse, en profondeur', low, 'milieu', 'droite', ['devant', 'milieu', 'arrière'])
  beamZ('Poutre basse, en profondeur', low, 'droite', 'gauche', ['devant', 'milieu', 'arrière'])
  // en dedans des poteaux : rien ne dépasse aux pieds
  beamX('Poutre basse, en largeur', low + TALL, 'devant', 'derrière', all)
  beamX('Poutre basse, en largeur', low + TALL, 'arrière', 'devant', all)
  // une troisième au milieu, juste sous la première poutre de niveau de la sortie, à la demande de l'utilisateur : plus raide
  beamX('Poutre basse, en largeur', low + TALL, 'milieu', 'derrière', all)

  // ---- planches qui portent la scie ----
  for (const z of [SAW.feet.z, -SAW.feet.z]) {
    const plank = add('planches', 'Planche de la scie', 'chevron', [X.gauche, deck, z - TALL / 2], [X.milieu - 2, seat, z + TALL / 2])
    for (const beam of deckBeams)
      bolts.push({ use: 'Planches de la scie', ...stud(THIN + TALL), at: [(beam.from[0] + beam.to[0]) / 2, seat - POCKET.depth, z], dir: [0, -1, 0], through: [plank, beam] })
    for (const x of [-SAW.feet.x, SAW.feet.x]) bolts.push({ use: 'Scie', size: 'M8', length: SAW_ROD.length, head: 'réglage', over: head, sunk: 0, at: [x, deck, z], dir: [0, 1, 0], grip: THIN + SAW_ROD.play - SAW_ROD.sleeve - WASHER, through: [plank] })
  }

  // ---- rallonges : panneau, traverses, points de niveau ----
  const level = (stiffener: Piece, beam: Piece, x: number, z: number) =>
    bolts.push({ use: 'Niveau', size: 'M8', length: LEVEL_ROD, head: 'réglage', over: head, sunk: 0, at: [x, beam.from[1], z], dir: [0, 1, 0], grip: TALL + PLAY, through: [stiffener, beam] })
  const mid = (p: Piece, axis: 0 | 2) => (p.from[axis] + p.to[axis]) / 2

  // les panneaux sont posés sur les traverses, et vissés par-dessous : `panels.ts`
  add('panneau-droite', 'Rallonge de droite', 'panneau', [rightFrom, -PANEL, -SAW.depth / 2], [right, 0, SAW.depth / 2])
  // celle de devant porte le rail, juste en retrait du bord du plateau : c'est lui qui donne la ligne, par les cales
  for (const z of [rails.front - RAIL.wide / 2 - SHIM.thick - SHIM.back - THIN / 2, 0, -275]) {
    const t = add('traverses', 'Traverse de droite', 'chevron', [rightFrom + 10, -PANEL - TALL, z - THIN / 2], [right - 10, -PANEL, z + THIN / 2])
    // celle de devant : ses réglages passent juste devant la poutre avant, avec la place de la douille
    for (const b of rightBeams) level(t, b, mid(b, 0), Math.abs(z - frontBeam.to[2]) < TALL ? frontBeam.to[2] + 11 : z)
  }

  add('panneau-sortie', 'Table de sortie', 'panneau', [left, -PANEL, end], [right, 0, back])
  // jamais derrière une rainure de la scie, pour pouvoir y mettre une glissière plus tard : une à chaque bord, une entre les deux rainures, puis la suite. Celle du milieu évite
  // aussi le poteau et la poutre à sa droite, qui gêneraient la visseuse
  const [near, last] = [X.milieu - 30, X.droite + THIN / 2]
  const count = Math.ceil((last - near) / 420)
  const barFrom = rails.rear + RAIL.wide / 2 + SHIM.thick + SHIM.back
  const outs: Piece[] = []
  for (const x of [X.gauche + THIN / 2, 0, ...Array.from({ length: count + 1 }, (_, i) => near + ((last - near) * i) / count)]) {
    const t = add('traverses', 'Traverse de sortie', 'chevron', [x - THIN / 2, -PANEL - TALL, barFrom + THIN], [x + THIN / 2, -PANEL, back - 10])
    outs.push(t)
    for (const b of outBeams) level(t, b, x, mid(b, 2))
  }
  // la barre du rail, au bout des traverses : elle fait corps avec le plateau, et le rail avec elle
  const bar = add('traverses', 'Barre du rail', 'chevron', [RAIL_X.from, -PANEL - TALL, barFrom], [RAIL_X.to({ right }), -PANEL, barFrom + THIN])
  // ni celle de gauche, où il n'y a pas de rail, ni celle de droite, où est le moteur
  for (const t of outs.slice(1, -1))
    bolts.push({ use: 'Barre du rail', size: 'M8', length: BAR_ROD.length, head: 'écrou', over: WASHER + NUT.M8 + 2, sunk: 0, at: [mid(t, 0) + BAR_ROD.side, BAR_ROD.y, barFrom], dir: [0, 0, 1], grip: THIN + BAR_ROD.bite, through: [bar, t] })
  // ---- guide, d'un bout à l'autre de la table ----
  add('guide', 'Guide', 'chevron', [FENCE_START, 1, rails.rear - 20], [FENCE_START + THIN, 1 + TALL, rails.front + 20])
  return { settings: s, rails, pieces, bolts, crossings, floor, left, right, back, end, posts: Object.values(posts).flatMap((r) => Object.values(r)) }
}
export type Layout = ReturnType<typeof layout>
