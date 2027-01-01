import { PLANK } from './props.ts'
import { BATTEN, BOLT, FOOT, PANEL, type P3, POCKET, ROOM, START, TALL, THIN, WALL_GAP, WASHER, type Layout } from './layout.ts'
/**
 * Range-bois, demande de l'utilisateur : tout son bois contre le mur d'en face, parallèle à l'établi, en chevron comme le châssis, compté dans les mêmes achats et les mêmes coupes.
 * Repère à lui (mm) : x droite quand on le regarde, y haut depuis le bas de son poteau le plus court, z vers soi depuis le mur. `toWorld` le pose dans le garage. Formes et charges choisies par l'assistant : proposées, pas validées.
 * Les plaques de plâtre glissent par le bout libre, à la demande de l'utilisateur, s'il y a 2,50 m après ; sinon par devant, comme le reste.
 */
/** Mesuré rapidement par l'utilisateur, à revérifier avant de couper : entre le mur derrière l'établi et celui d'en face, la longueur disponible depuis le mur du bout, et le plafond au plus bas. */
export const MEASURED = { between: 3760, long: 4340, ceiling: 2160 }
/** Hauteur au plus, du sol, pieds compris, même là où il est le plus bas : décision de l'utilisateur. */
export const RACK_TOP = 2100
/**
 * **Au pif, à mesurer** : tout ce qui manque encore, regroupé ici à la demande de l'utilisateur ; le reste se recalcule. Même liste dans « À faire ».
 * `end` : le mur du bout, contre lequel il veut le caler, vu de l'établi ; `plaster` : ses plaques de BA13, taille et poids (kg) d'une plaque ; `pingpong` : sa table de ping-pong pliée, modèle inconnu, taille courante, sauf `deep`, 70 cm au plus large, en bas, mesuré par lui ; `ladder` : son échelle en deux morceaux de 2,60 m, emboîtés : largeur du pied évasé, du reste, épaisseur et poids (kg) ; `awning` : le poids de son store, estimé par lui, déplacé à deux sans peine. `pingpong.top` : épaisseur des deux plateaux relevés, au milieu.
 */
export const GUESS = { end: 'gauche' as 'gauche' | 'droite', plaster: { length: 2500, width: 1200, thick: 12.5, kg: 27 }, pingpong: { long: 1600, deep: 700, high: 1600, top: 240 }, ladder: { base: 700, wide: 400, thick: 150, kg: 16 }, awning: { kg: 60 } }
/** Huit, son nombre, et 2 mm entre elles, à la demande de l'utilisateur. */
export const PLASTER = { ...GUESS.plaster, count: 8, apart: 2 }
/** Sa table de ping-pong pliée, contre le mur du fond, entre lui et le bout du range-bois, à la demande de l'utilisateur ; `ease` : son jeu tout autour. Elle roule dehors par l'allée. */
export const PINGPONG = { ...GUESS.pingpong, ease: 25 }
/** Du mur du fond au range-bois : la table. */
export const RACK_GAP = PINGPONG.deep + 2 * PINGPONG.ease
/** Son échelle, à la demande de l'utilisateur : `long`, donné par lui. Accrochée au mur du fond, couchée sur le côté, derrière les plateaux de la table de ping-pong ; `mid` : son milieu, du sol, le plus haut possible sous le plafond, à sa demande ; `ease` : son jeu aux murs. */
export const LADDER = { ...GUESS.ladder, long: 2600, mid: 1770, ease: 20 }
const MDF_THICK = 15
/** Les deux boulons d'un croisement sont en diagonale, à cette distance du milieu. */
export const RACK_PAIR = 15
/** Du bas du poteau le plus court au dessus. Avec les pieds au plus haut et la pente du sol, l'ensemble reste sous les 2,10 m de l'utilisateur. */
export const RACK_HEIGHT = 2000
/** D'un cadre au suivant, et leur nombre : assez long pour qu'un bois de 3 m ne dépasse pas. */
export const RACK_STEP = 830
export const RACK_FRAMES = 5
/** Ce que la travée du casier a de plus que les autres, et ses cases : rien pour le moment, pour laisser la place de la table ; trois groupes, à la demande de l'utilisateur. */
export const RACK_BIN = { more: 0, cells: 3 }
/** Bras, depuis le dos des montants : 10 cm de plus partout, à la demande de l'utilisateur, moins 4 mm : au-delà, les côtés du casier ne tiennent plus à deux dans un panneau de MDF, il en faudrait deux de plus. */
const ARM = 476
/** Ce que les bras du bas ont en plus, à la demande de l'utilisateur ; les taquets restent où ils étaient. */
const MORE = 100
/** `lip` : ce que l'arrêt de devant dépasse au-dessus du bras, tout en haut il se boulonne après avoir posé le store, faute de place pour le lever par-dessus ; `deep` : place libre, du montant à l'arrêt, si elle n'est pas celle des autres ; `propped` : chaque bras repose aussi sur un montant de la séparation ou un poteau du casier ; `load` : charge permise (kg), choisie basse, pas essayée ; `share` : la part qu'un seul bras peut prendre : la moitié si un bois n'en touche que deux, moins si tous sont longs. */
/** Son store de 4 m par 20 par 20, tout en haut, à la demande de l'utilisateur, son dessus à `under` du plafond, sur les cinq bras. `at`, depuis le bout libre : il en dépasse de 2 cm. */
export const AWNING = { ...GUESS.awning, long: 4000, side: 200, at: -20, under: 20 }
/** Bras du haut : le store posé dessus arrive juste sous le plafond, pieds à mi-course. */
const TOP_ARM = MEASURED.ceiling - AWNING.under - FOOT - AWNING.side - TALL
export interface RackLevel { name: string; what: string; y: number; lip: number; load: number; share: number; deep?: number; propped?: boolean }
export const RACK_LEVELS: RackLevel[] = [
  { name: 'Niveau 1', what: 'chevrons, lambourdes et grosses planches, de 2,40 m au moins', y: 1310, lip: 130, load: 210, share: 0.35, propped: true, deep: ARM - 2 * TALL + MORE },
  { name: 'Niveau 2', what: 'lambris, tasseaux et planches légères ; profilés métalliques devant, à part', y: 1580, lip: 110, load: 80, share: 0.35 },
  { name: 'Niveau 3', what: 'ton store de 4 m, seul, sanglé', y: TOP_ARM, lip: 60, load: 70, share: 0.35, deep: AWNING.side + 10 },
]
/** Charges du bas (kg) : les plaques de plâtre, les panneaux devant elles, puis chaque étage du casier. */
export const RACK_BOTTOM = { plaster: Math.ceil((PLASTER.kg * PLASTER.count) / 10) * 10, panels: 90, bin: 40, small: 20 }
/** Le plus grand panneau prévu. */
export const RACK_PANEL = { length: 1600, width: 800 }
const POST = THIN
/** Lisses vissées au mur, derrière les montants : le bas du bois. La dernière, en bas, en plus, à la demande de l'utilisateur, par sécurité. Entre elle et celle du milieu, 91 cm : une porte intérieure couchée contre le mur, une seule, à sa demande. */
export const WALL_RAILS = [1180, RACK_HEIGHT - TALL, 200]
/** Porte intérieure courante, blanche, sans son cadre ni sa poignée, taille supposée. */
export const DOOR = { long: 2040, wide: 830, thick: 40 }
const FACE = POST + TALL
const FRONT = POST + ARM - TALL
const END = POST + ARM
/** Dos de l'arrêt d'un niveau : les bras du haut, raccourcis au plus juste pour le store, à la demande de l'utilisateur. */
const stopAt = (level: RackLevel) => (level.deep ? FACE + level.deep : FRONT)
export const RACK_WIDTH = RACK_STEP * (RACK_FRAMES - 1) + RACK_BIN.more + 2 * THIN
/** Du mur au devant des bras, puis des bras du bas, qui sortent plus que les taquets. */
export const RACK_DEPTH = END
export const RACK_REACH = END + MORE
/** Dessus du plancher du bas ; dessus de l'étagère des petits morceaux, et haut du casier. */
export const RACK_BASE = TALL + MDF_THICK
export const RACK_SHELF = 965
const BIN_TOP = 1279
/** Fond du casier, bas et haut de ses deux bandes : fermé en entier, il faudrait un panneau de MDF de plus. Un bois de moins de 30 cm passerait dessous : il va sur l'étagère. */
const BIN_BACK = [[350, 750], [BIN_TOP - 330, BIN_TOP]]
/** Guides en MDF de 15 couchés contre les montants, derrière les plaques de BA13, à la demande de l'utilisateur, pour qu'elles glissent sans accrocher : bas du bois. Quatre, à écart constant, à sa demande, aux mêmes hauteurs que ceux des panneaux ; celui du haut est là où elles s'appuient. */
const GUIDES = { tall: 60, thick: MDF_THICK, at: [0, 1, 2, 3].map((i) => RACK_BASE + i * 387) }
/** Taquets devant les panneaux, d'un seul morceau, à la demande de l'utilisateur, boulonnés en haut seulement contre le flanc du bras (`bolts`), au ras du plancher et non au bout du bras : on les enlève pour sortir un panneau par devant. Un panneau de moins de 70 cm de haut passerait dessous. */
export const LATCH = { from: 700, to: 1370, bolts: [1327, 1357] }

/** Il fait face à l'établi : dans son repère, le mur de gauche de l'établi est du côté du plus grand x. */
const LEFT_WALL = GUESS.end === 'gauche'
/** Où est x = 0 sur le repère de l'établi : le meuble est calé contre le mur du bout. */
const ORIGIN = LEFT_WALL ? RACK_GAP + RACK_WIDTH - ROOM.wall : MEASURED.long - ROOM.wall - RACK_GAP
/** Le mur d'en face, sur le repère de l'établi : depuis celui qui est derrière les poteaux du fond. */
export const FAR_WALL = MEASURED.between - (START.depth + PANEL + TALL + WALL_GAP)
/** Du bord des tables au devant du range-bois. */
export const AISLE = FAR_WALL - RACK_REACH
/** Longueur qui reste à côté du meuble. */
export const RACK_FREE = MEASURED.long - RACK_GAP - RACK_WIDTH
/** Le casier est contre le mur du bout, les plaques au bout libre, à la demande de l'utilisateur : elles glissent droit par le bout, sans rien enlever. Sa travée : numéro… */
const BIN = LEFT_WALL ? RACK_FRAMES - 2 : 0
/** Un bois de cette longueur, depuis le bout libre, là où les bras sont serrés ; `at` négatif : il en dépasse. */
const placed = (long: number, at: number): [number, number] => (LEFT_WALL ? [at, at + long] : [RACK_WIDTH - at - long, RACK_WIDTH - at])
/** La place des plaques, debout devant les montants : 3 cm dehors, pour les prendre. */
export const plasterSpan = (): [number, number] => placed(PLASTER.length, -30)

export type RackStock = 'chevron' | 'lambourde' | 'mdf' | 'tasseau' | 'cale'
export interface RackPiece { mark: string; name: string; stock: RackStock; from: P3; to: P3; cuts?: { from: P3; to: P3 }[] }
/** Le vrai bois d'une pièce entaillée sur sa face de devant (`cuts`) : son dos entier, et ce qui reste devant, entre les entailles. */
export const rackSolids = (p: { from: P3; to: P3; cuts?: { from: P3; to: P3 }[] }): { from: P3; to: P3 }[] => {
  if (!p.cuts?.length) return [p]
  const z = p.cuts[0].from[2]
  const marks = [p.from[1], ...p.cuts.flatMap((c) => [c.from[1], c.to[1]]), p.to[1]]
  const left = Array.from({ length: marks.length / 2 }, (_, i) => ({ from: [p.from[0], marks[2 * i], z] as P3, to: [p.to[0], marks[2 * i + 1], p.to[2]] as P3 }))
  return [{ from: p.from, to: [p.to[0], p.to[1], z] }, ...left.filter((k) => k.to[1] > k.from[1])]
}
/** Comme les boulons du châssis : `at` sous la tête, `grip` jusqu'à l'écrou. `proud` : l'écrou n'est pas noyé, pour le desserrer. */
export interface RackBolt { at: P3; dir: P3; grip: number; length: number; over: number; sunk: number; proud?: boolean; through: [RackPiece, RackPiece] }

/** D'une séparation du casier à la suivante. */
const cellPitch = (wide: number) => (wide - MDF_THICK) / RACK_BIN.cells

/** Plaques et panneaux : 1 degré, juste de quoi ne pas basculer, à la demande de l'utilisateur, qui les veut droits. */
const LEAN = Math.PI / 180
/** Dos de la séparation entre les plaques et les panneaux, à la demande de l'utilisateur : juste devant le pied de la dernière plaque. */
const PARTITION = Math.ceil(FACE + GUIDES.thick + 2 + PLASTER.width * Math.sin(LEAN) + PLASTER.count * (PLASTER.thick + PLASTER.apart) + 1)
/** Tasseau de MDF debout contre le chant du plancher, devant les panneaux : les semelles sont plus longues d'autant, pour le porter. À la demande de l'utilisateur, pour garder toute la profondeur. */
const LIP = { thick: 10, tall: 40 }

const build = (l: Layout) => {
  const pieces: RackPiece[] = []
  const bolts: RackBolt[] = []
  const add = (mark: string, name: string, stock: RackStock, from: P3, to: P3): RackPiece => {
    const p = { mark, name: `Range-bois : ${name}`, stock, from, to }
    pieces.push(p)
    return p
  }
  const bolt = (axis: 0 | 2, face: P3, span: number, through: RackBolt['through'], proud = false) => {
    const [at, dir]: [P3, P3] = [[...face], [0, 0, 0]]
    at[axis] += POCKET.depth
    dir[axis] = 1
    bolts.push({ at, dir, grip: span - (proud ? 1 : 2) * POCKET.depth, length: BOLT.length, over: WASHER, sunk: POCKET.depth, proud, through })
  }
  const frames = Array.from({ length: RACK_FRAMES }, (_, i) => i * RACK_STEP + (i > BIN ? RACK_BIN.more : 0))
  /** Bas des poteaux de chaque cadre : le sol descend trop pour la course des pieds, ils sont donc plus longs du côté bas, comme à l'établi. Même pente que lui, au même endroit en longueur : décision de l'utilisateur. */
  const soils = frames.map((a) => l.ground(ORIGIN - a - THIN))
  const lows = soils.map((s) => Math.round(s - Math.max(...soils)))
  const posts: RackPiece[] = []
  const latched: RackPiece[] = []
  const [start, stop] = plasterSpan()
  let [arms, stops] = [0, 0]
  /** Points de fixation au mur, sur le devant des lisses. */
  const anchors: P3[] = []
  frames.forEach((a, i) => {
    const n = i + 1
    // les bois debout à gauche, les bois en travers à droite, contre eux
    const upright = (mark: string, name: string, y: number, top: number, z: number) => add(mark, name, 'chevron', [a, y, z], [a + THIN, top, z + TALL])
    const join = (post: RackPiece, beam: RackPiece) => {
      const [y, z] = [(beam.from[1] + beam.to[1]) / 2, (post.from[2] + post.to[2]) / 2]
      for (const s of [-1, 1]) bolt(0, [a, y + s * RACK_PAIR, z + s * RACK_PAIR], 2 * THIN, [post, beam])
    }
    const across = (mark: string, name: string, y: number, more = 0) => add(mark, name, 'chevron', [a + THIN, y, POST], [a + 2 * THIN, y + TALL, END + more])
    const post = upright(`RM${n}`, 'montant', lows[i], RACK_HEIGHT, POST)
    posts.push(post)
    const sole = across(`RS${n}`, 'semelle', 0, LIP.thick)
    join(post, sole)
    const bin = i === BIN || i === BIN + 1
    const top = RACK_LEVELS[0].y + TALL
    // devant : un poteau de chaque côté du casier ; ailleurs un bout court sous le plancher, pour que les plaques sortent par devant
    const front = upright(`RF${n}`, bin ? 'poteau du casier' : 'pied de devant', lows[i], bin ? top : TALL, FRONT)
    join(front, sole)
    RACK_LEVELS.forEach((level, k) => {
      const arm = across(`RB${++arms}`, 'bras', level.y, stopAt(level) - FRONT)
      join(post, arm)
      if (!k && bin) join(front, arm)
      const stopper = upright(`RA${++stops}`, 'arrêt d’un bras', level.y, level.y + TALL + level.lip, stopAt(level))
      join(stopper, arm)
      if (!k && a > start + 100 && a + THIN < stop - 100) latched.push(arm)
    })
  })
  let rails = 0
  // plus long qu'une barre : deux morceaux, bout à bout au bord d'un montant
  const cut = frames[2] + THIN
  for (const y of WALL_RAILS)
    for (const [from, to] of [[0, cut], [cut, RACK_WIDTH]]) {
      const rail = add(`RL${++rails}`, 'lisse vissée au mur', 'chevron', [from, y, 0], [to, y + TALL, THIN])
      const held = posts.filter((p) => p.from[0] >= from && p.to[0] <= to)
      for (const post of held) for (const s of [-1, 1]) bolt(2, [post.from[0] + THIN / 2 + s * RACK_PAIR, y + TALL / 2 + s * RACK_PAIR, 0], THIN + TALL, [rail, post])
      // celle du bas passe derrière le fond du casier : aucune fixation là, pour pouvoir toutes les resserrer
      const low = y === WALL_RAILS[0]
      const spots = from ? [from + 140, ...(low && BIN ? [frames[3] - 350, frames[3] - 60] : [frames[3] + 200, to - 160])] : [low && !BIN ? frames[1] + 100 : 200, frames[1] + (low && !BIN ? 400 : 200), to - 160]
      for (const x of spots) anchors.push([x, y + TALL / 2, THIN])
    }
  // plancher plat et continu : sous le MDF, trois rangs de lambourdes debout entre les semelles, au même niveau qu'elles.
  // décalées d'une travée à l'autre : chaque bout se visse à travers la semelle, à côté du voisin
  for (const at of [[124, 160], [245, 281], [370, 406]])
    for (let i = 0; i < RACK_FRAMES - 1; i++) add('', 'support de plancher', 'lambourde', [frames[i] + 2 * THIN, TALL - BATTEN.tall, at[i % 2]], [frames[i + 1] + THIN, TALL, at[i % 2] + BATTEN.thin])
  // joints au milieu d'une semelle ; devant les plaques, il va jusqu'au bord, sans rien à franchir
  const edge = BIN ? frames[BIN] : frames[1] + THIN
  const middles = (BIN ? [1, 2] : [2, 3]).map((i) => frames[i] + 1.5 * THIN)
  const line = BIN ? [0, ...middles, edge] : [edge, ...middles, RACK_WIDTH]
  for (let i = 0; i < 3; i++) add('', 'plancher des plaques', 'mdf', [line[i], TALL, FACE + 1], [line[i + 1], RACK_BASE, END])
  // ---- casier des chutes, dans la travée contre le mur du bout : aussi profond que le reste, entre ses poteaux, ses tasseaux vissés devant eux, à la demande de l'utilisateur ----
  const [left, right] = [frames[BIN] + THIN, frames[BIN + 1]]
  add('', 'plancher du casier', 'mdf', [left, TALL, FACE + 1], [right, RACK_BASE, END])
  const [back, rail] = [FACE + MDF_THICK, END]
  for (const [from, to] of BIN_BACK) add('', 'fond du casier', 'mdf', [frames[BIN] + THIN / 2, from, FACE], [right + THIN, to, back])
  // trois cases : les séparations montent d'un trait, l'étagère se pose entre elles
  const pitch = cellPitch(right - left)
  for (let i = 0; i <= RACK_BIN.cells; i++) add('', i % RACK_BIN.cells ? 'séparation du casier' : 'côté du casier', 'mdf', [left + i * pitch, RACK_BASE, back], [left + i * pitch + MDF_THICK, BIN_TOP, rail])
  for (let i = 0; i < RACK_BIN.cells; i++) add('', 'étagère des petits morceaux', 'mdf', [left + i * pitch + MDF_THICK, RACK_SHELF - MDF_THICK, back], [left + (i + 1) * pitch, RACK_SHELF, rail])
  add('', 'tasseau de l’étagère du casier', 'tasseau', [frames[BIN], RACK_SHELF - MDF_THICK, END], [right + THIN, RACK_SHELF - MDF_THICK + LIP.tall, END + LIP.thick])
  // ---- guides derrière les plaques, joints au milieu d'un montant ----
  const ends = BIN ? [0, frames[1] + THIN / 2, frames[2] + THIN / 2, frames[BIN] + THIN / 2] : [frames[1] + THIN / 2, frames[2] + THIN / 2, frames[3] + THIN / 2, RACK_WIDTH]
  for (const y of GUIDES.at) for (let i = 0; i < 3; i++) add('', 'guide derrière les plaques', 'mdf', [ends[i], y, FACE], [ends[i + 1], y + GUIDES.tall, FACE + GUIDES.thick])
  // ---- séparation : un montant sous chaque bras du bas, debout sur le plancher au-dessus de la semelle : il porte aussi ce bras ; les plaques glissent derrière, en longueur ----
  frames.forEach((a, i) => {
    if (i !== BIN && i !== BIN + 1) add('', 'montant de la séparation', 'lambourde', [a + THIN, RACK_BASE, PARTITION], [a + 2 * THIN, RACK_LEVELS[0].y, PARTITION + BATTEN.thin])
  })
  // ---- quatre guides devant elle, dont un tout en haut, derrière les panneaux, à la demande de l'utilisateur, encastrés dans ses montants pour ne pas perdre de place  ; joint au milieu d'un montant ----
  const seam = (BIN ? frames[1] : frames[3]) + 1.5 * THIN
  const [near, far] = BIN ? [0, edge - 5] : [edge, RACK_WIDTH]
  const [notch, flush] = [PARTITION + BATTEN.thin - GUIDES.thick, PARTITION + BATTEN.thin]
  for (const p of pieces.filter((q) => q.name.includes('montant de la séparation'))) p.cuts = GUIDES.at.map((y) => ({ from: [p.from[0], y, notch], to: [p.to[0], y + GUIDES.tall, flush] }))
  for (const y of GUIDES.at) for (const [from, to] of [[near, seam], [seam, far]]) add('', 'guide derrière les panneaux', 'mdf', [from, y, notch], [to, y + GUIDES.tall, flush])
  // ---- tasseau debout contre le chant du plancher : il en dépasse de 2,5 cm ----
  // d'un bord à l'autre, à la demande de l'utilisateur, plus long qu'une barre : joint au milieu d'une semelle, puis bout à bout avec celui du casier
  const ribs = BIN ? [0, frames[2] + 1.5 * THIN, edge] : [edge, frames[2] + 1.5 * THIN, RACK_WIDTH]
  for (let i = 0; i < 2; i++) add('', 'tasseau devant les panneaux', 'tasseau', [ribs[i], TALL, END], [ribs[i + 1], TALL + LIP.tall, END + LIP.thick])
  // le même devant le casier, à sa demande, à la place d'une lisse
  add('', 'tasseau devant le casier', 'tasseau', [frames[BIN], TALL, END], [right + THIN, TALL + LIP.tall, END + LIP.thick])
  // ---- taquets ----
  for (const arm of latched) {
    const latch = add('', 'taquet des panneaux', 'lambourde', [arm.from[0] - THIN, LATCH.from, END], [arm.from[0], LATCH.to, END + BATTEN.thin])
    for (const y of LATCH.bolts) bolt(0, [latch.from[0], y, END + BATTEN.thin / 2], 2 * THIN, [latch, arm])
  }
  // ---- un pied de plus au milieu de chaque semelle, à la demande de l'utilisateur : le poids du plancher va droit au sol. Une cale, prise dans une chute, rattrape la pente ----
  const middle = (END + POST) / 2 - TALL / 2 + 22
  const under = frames.map((a, i) => {
    if (lows[i]) add('', 'cale du pied du milieu', 'cale', [a + THIN, lows[i], middle], [a + 2 * THIN, 0, middle + TALL])
    return { mark: `RS${i + 1}`, from: [a + THIN, lows[i], middle] as P3, to: [a + 2 * THIN, TALL, middle + TALL] as P3 }
  })
  /** Un pied sous chaque poteau, comme à l'établi, puis ceux du milieu. */
  const feet = [...pieces.filter((p) => /^R[MF]/.test(p.mark)).map(({ mark, from, to }) => ({ mark, from, to })), ...under]
  return { pieces, bolts, anchors, frames, feet, soils }
}
let made: ReturnType<typeof build> | undefined
export const woodRack = (l: Layout) => (made ??= build(l))
export const rackLength = (p: { from: P3; to: P3 }) => Math.round(Math.max(...p.to.map((v, i) => v - p.from[i])))

/** Vis à bois : `side`, 5 × 100, deux à chaque bout des supports, deux par montant de la séparation, à travers son bras, par le dessus ; `long`, 5 × 60, deux en biais au pied de chaque montant de la séparation ; `short`, 4 × 40, tout le MDF, sauf les guides des panneaux et les tasseaux, en 4 × 25 : plus longues, elles ressortiraient côté plaques. */
export const rackWoodScrews = (l: Layout) => {
  const count = (name: string) => woodRack(l).pieces.filter((p) => p.name.includes(name)).length
  // planchers : huit par morceau ; fond : trois par montant et par morceau ; côtés et séparations : quatre dans le fond ; chaque étagère : deux par côté, trois au fond ; guides : deux par montant ; cales : deux, en 5 × 60
  return { side: 4 * count('support') + 2 * count('montant de la séparation'), long: 2 * count('cale') + 2 * count('montant de la séparation'), short: 8 * (count('plancher des plaques') + count('plancher du casier')) + 12 + 4 * count('guide derrière les plaques') + (RACK_BIN.cells + 1) * 4 + 7 * RACK_BIN.cells }
}
/** Où il se pose : sur ses pieds, à mi-course. */
export const rackSpot = (l: Layout) => ({ x: ORIGIN, y: Math.max(...woodRack(l).soils) + FOOT, z: FAR_WALL })
/** Du repère du range-bois à celui de l'établi : il lui fait face, un demi-tour. */
export const toWorld = (l: Layout, [x, y, z]: P3): P3 => {
  const s = rackSpot(l)
  return [s.x - x, s.y + y, s.z - z]
}

// ---- charges et flexion : des ordres de grandeur, pas une note de calcul ----
const G = 9.81
const PINE = { density: 480, modulus: 9000 }
/** `stress` : flexion acceptée, longtemps chargé (N/mm²) ; `bolt` : par boulon (N), choisi bas parce qu'ils sont plus près du bord que ne le demandent les règles du bois ; `foot` : par pied (kg), comme à l'établi. */
export const RACK_LIMIT = { stress: 6, bolt: 1500, foot: 200 }
export const rackLoads = (l: Layout) => {
  const [section, inertia] = [(THIN * TALL ** 2) / 6, (THIN * TALL ** 3) / 12]
  // en porte-à-faux depuis le milieu du montant, la charge au milieu de la place libre
  const reachOf = (level: RackLevel) => (FACE + stopAt(level)) / 2 - (POST + TALL / 2)
  const arms = RACK_LEVELS.map((level) => {
    const [force, reach] = [level.load * level.share * G, reachOf(level)]
    // porté aux deux bouts : compté comme si tout pesait sur les boulons du montant, sans porte-à-faux
    if (level.propped) return { level, stress: (force * (FRONT - POST)) / 4 / section, sag: (force * (FRONT - POST) ** 3) / (48 * PINE.modulus * inertia), bolt: force / 2 }
    return { level, stress: (force * reach) / section, sag: (force * reach ** 3) / (3 * PINE.modulus * inertia), bolt: (force * reach) / (2 * RACK_PAIR * Math.SQRT2) + force / 2 }
  })
  const { pieces, feet } = woodRack(l)
  const weights = pieces.map((p) => ({ p, kg: (p.to.reduce((n, v, k) => n * (v - p.from[k]), 1) / 1e9) * (p.stock === 'mdf' || p.stock === 'tasseau' ? 750 : PINE.density) }))
  const own = weights.reduce((n, w) => n + w.kg, 0)
  const centre = weights.reduce((n, { p, kg }) => n + (kg * (p.from[2] + p.to[2])) / 2, 0) / own
  const low = RACK_BOTTOM.plaster + RACK_BOTTOM.panels
  const stored = RACK_LEVELS.reduce((n, v) => n + v.load, 0) + low + RACK_BOTTOM.bin + RACK_BOTTOM.small
  /** Un seul rang de supports, la pile entière dessus, répartie sur la longueur (mm) : le MDF est posé dessus partout. */
  const sag = (kg: number, long: number) => (5 * ((kg * G) / long) * (RACK_STEP - THIN) ** 4) / (384 * PINE.modulus * ((BATTEN.thin * BATTEN.tall ** 3) / 12))
  const floors = { plaster: sag(RACK_BOTTOM.plaster, PLASTER.length), panels: sag(RACK_BOTTOM.panels, RACK_PANEL.length) }
  /** Part d'une pile du bas que prend le pied de derrière, d'après la place de son milieu entre les deux poteaux. */
  const back = (from: number, to: number) => (FRONT + TALL / 2 - (from + to) / 2) / (FRONT - POST)
  /** Le pied le plus chargé, sous un montant (kg) : la part de chaque bras, la moitié de chaque pile du bas sur la même semelle, et sa part du meuble. Le pied du milieu n'est pas compté : il ne porte que s'il est bien réglé. */
  const worst = RACK_LEVELS.reduce((n, v) => n + v.load * v.share * (v.propped ? back(PARTITION, PARTITION + BATTEN.thin) : 1), 0) + 0.5 * (RACK_BOTTOM.plaster * back(FACE, PARTITION) + RACK_BOTTOM.panels * back(PARTITION + BATTEN.thin, END)) + own / (2 * RACK_FRAMES)
  /** Ce que les lisses retiennent (kg) : les bras pleins, qui tirent vers soi, au niveau de celle du bas. */
  const pull = RACK_LEVELS.reduce((n, v) => n + v.load * reachOf(v), 0) / WALL_RAILS[0]
  /** `tip` : vide et pas fixé, ce qu'il faut tirer en haut pour le basculer (kg). */
  return { arms, own, stored, floors, worst, mean: (own + stored) / feet.length, pull, tip: (own * (FRONT + TALL / 2 - centre)) / RACK_HEIGHT }
}
/** Le plus court bois qui pose sur deux bras. */
export const rackShortest = () => Math.ceil((RACK_STEP + THIN + 30) / 10) * 10

// ---- bois d'exemple : décoratif, à la demande de l'utilisateur ; il n'entre dans aucune liste, ni achat, ni coupe, ni poids du meuble ----
export type RackLook = 'bois' | 'clair' | 'mdf' | 'metal' | 'platre' | 'blanc'
/** `tilt` : penché vers le mur (radians), autour de son arête du bas, derrière (`from`) : à la demande de l'utilisateur, il range ses planches en biais. */
export interface RackSample { name: string; look: RackLook; place: string; from: P3; to: P3; tilt?: number }
/** Inclinaison des plaques et des panneaux, presque debout, à la demande de l'utilisateur ; des petits morceaux, au plus, moins si la place manque. */
export const RACK_LEAN = { big: LEAN, small: (12 * Math.PI) / 180 }
/** Les quatre coins vus de côté, [z, y], penchés. */
export const sampleSide = ({ from, to, tilt = 0 }: Pick<RackSample, 'from' | 'to' | 'tilt'>): [number, number][] => {
  const [s, c, h, d] = [Math.sin(tilt), Math.cos(tilt), to[1] - from[1], to[2] - from[2]]
  return ([[0, 0], [d, 0], [d, h], [0, h]] as const).map(([z, y]) => [from[2] + z * c - y * s, from[1] + y * c + z * s])
}
export const rackSamples = (l: Layout): RackSample[] => {
  const { frames } = woodRack(l)
  const out: RackSample[] = []
  const inner = FACE + 4
  const lay = (level: number, name: string, look: RackLook, long: number, [high, deep]: [number, number], cols: number, rows: number, z: number, at = 200) => {
    const { y, name: place } = RACK_LEVELS[level]
    const [a, b] = placed(long, at)
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) out.push({ name, look, place, from: [a, y + TALL + r * high, inner + z + c * (deep + 1)], to: [b, y + TALL + (r + 1) * high, inner + z + c * (deep + 1) + deep] })
  }
  lay(0, 'chevron 63 × 75, 3 m', 'bois', 3000, [63, 75], 2, 2, 0, 20)
  lay(0, 'lambourde 38 × 63, 3 m', 'bois', 3000, [38, 63], 1, 3, 153, 20)
  lay(1, 'lambris 10 × 90, 2 m', 'clair', 2000, [10, 90], 1, 8, 0, 200)
  lay(1, 'planche 27 × 100, 2 m', 'clair', 2000, [27, 100], 1, 3, 92, 200)
  lay(1, 'tasseau 27 × 40, 2,44 m', 'clair', 2440, [27, 40], 1, 3, 194, 20)
  lay(1, 'tube acier 40 × 40, 2 m', 'metal', 2000, [40, 40], 2, 1, 250, 200)
  lay(2, 'store de 4 m', 'clair', AWNING.long, [AWNING.side, AWNING.side], 1, 1, 0, AWNING.at)
  // en biais : le haut contre les montants, le pied avancé, chacun contre le précédent
  const [tilt, foot] = [RACK_LEAN.big, FACE + GUIDES.thick + 2 + PLASTER.width * Math.sin(RACK_LEAN.big)]
  const step = (thick: number) => thick / Math.cos(tilt)
  for (let i = 0; i < PLASTER.count; i++) {
    const z = foot + i * step(PLASTER.thick + PLASTER.apart)
    const [a, b] = plasterSpan()
    out.push({ name: 'plaque de plâtre BA13, 250 × 120', look: 'platre', place: 'Plaques de plâtre', from: [a, RACK_BASE, z], to: [b, RACK_BASE + PLASTER.width, z + PLASTER.thick], tilt })
  }
  const next = PARTITION + BATTEN.thin + 2 + RACK_PANEL.width * Math.sin(tilt)
  /** Panneaux et planches debout, à la demande de l'utilisateur : tailles mélangées, dont 2 m en 60, 50 et 40 de large. Les plus hauts derrière ; longueur, largeur, épaisseur, depuis le bout. */
  const boards: [string, RackLook, number, number, number, number][] = [
    ['panneau 160 × 80, 15 mm', 'clair', RACK_PANEL.length, RACK_PANEL.width, 15, 500],
    ['panneau 160 × 80, 15 mm', 'mdf', RACK_PANEL.length, RACK_PANEL.width, 15, 500],
    [`planche 200 × 60, ${PLANK.thick} mm`, 'clair', 2000, 600, PLANK.thick, 200],
    ['planche 200 × 50, 18 mm', 'bois', 2000, 500, 18, 200],
    [`planche 200 × 40, ${PLANK.thick} mm`, 'clair', 2000, 400, PLANK.thick, 200],
    ['planche 120 × 30, 15 mm', 'mdf', 1200, 300, 15, 600],
  ]
  let deep = next
  for (const [name, look, long, wide, thick, at] of boards) {
    const [a, b] = placed(long, at)
    out.push({ name, look, place: 'Panneaux', from: [a, RACK_BASE, deep], to: [b, RACK_BASE + wide, deep + thick], tilt })
    deep += step(thick + 1)
  }
  const [near, far] = placed(DOOR.long, 20)
  out.push({ name: 'porte intérieure 204 × 83', look: 'blanc', place: 'Porte', from: [near, WALL_RAILS[2] + TALL, 6], to: [far, WALL_RAILS[2] + TALL + DOOR.wide, 6 + DOOR.thick] })
  const stand = (bottom: number, name: string, look: RackLook, [wide, deep]: [number, number], heights: number[], cell: number) =>
    // autant qu'il en tient dans une case
    heights.slice(0, Math.floor((cellPitch(frames[BIN + 1] - frames[BIN] - THIN) - MDF_THICK - 8) / (wide + 4))).forEach((h, i) => {
      // le pied avance jusqu'au tasseau, au plus
      const room = END - (FACE + MDF_THICK) - 8 - deep
      const lean = Math.min(RACK_LEAN.small, Math.asin(Math.min(1, room / h)))
      const from: P3 = [frames[BIN] + THIN + cell * cellPitch(frames[BIN + 1] - frames[BIN] - THIN) + MDF_THICK + 6 + i * (wide + 4), bottom, FACE + MDF_THICK + 4 + h * Math.sin(lean)]
      out.push({ name, look, place: 'Casier', from, to: [from[0] + wide, bottom + h, from[2] + deep], tilt: lean })
    })
  stand(RACK_BASE, 'chute de chevron', 'bois', [63, 75], [820, 640, 520, 450, 700], 0)
  stand(RACK_BASE, 'chute de planche', 'clair', [27, 150], [800, 720, 610, 560, 480, 750, 390, 300, 660, 540], 1)
  stand(RACK_BASE, 'chute de panneau', 'mdf', [15, 170], [700, 650, 500, 420, 600, 380, 560, 460, 340, 520], 2)
  stand(RACK_SHELF, 'petite chute', 'bois', [38, 63], [260, 220, 180, 250, 150, 200], 0)
  stand(RACK_SHELF, 'mini-planche', 'clair', [12, 120], [300, 260, 220, 280, 180, 240, 160, 140, 200, 120, 100], 1)
  stand(RACK_SHELF, 'chute de contreplaqué', 'mdf', [15, 100], [280, 240, 190, 260, 210, 150, 230, 170], 2)
  return out
}

// ---- contre le mur du fond : dans le repère du range-bois ----
/** Du bout libre au mur du fond. */
const END_WALL = RACK_WIDTH + RACK_GAP
type Box = { from: P3; to: P3 }
/** Le sol, au pied du mur du fond. */
const endFloor = (l: Layout) => l.ground(rackSpot(l).x - END_WALL) - rackSpot(l).y
/** La table pliée : `base`, son pied, large ; `leaves`, ses plateaux relevés, au milieu. */
export const pingpongBoxes = (l: Layout): { base: Box; leaves: Box } => {
  const [y, x, z] = [endFloor(l), END_WALL - PINGPONG.ease - PINGPONG.deep / 2, PINGPONG.ease + PINGPONG.long]
  const slab = (deep: number, low: number, high: number): Box => ({ from: [x - deep / 2, y + low, z - PINGPONG.long], to: [x + deep / 2, y + high, z] })
  return { base: slab(PINGPONG.deep, 0, 200), leaves: slab(PINGPONG.top, 200, PINGPONG.high) }
}
export const ladderBox = (l: Layout): Box => {
  const [y, x, z] = [endFloor(l) + LADDER.mid, END_WALL - LADDER.ease, LADDER.ease + LADDER.long]
  return { from: [x - LADDER.thick, y - LADDER.base / 2, z - LADDER.long], to: [x, y + LADDER.base / 2, z] }
}
