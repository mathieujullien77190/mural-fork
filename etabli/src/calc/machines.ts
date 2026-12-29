import { FEET, FENCE, TABLE } from '#affleureuse/sizes'
import { BATTEN, layout, PANEL, SECOND, START, THIN, TRAY, WALL_GAP, type Layout, type P3 } from './layout.ts'

/** Ce qu'on peut poser dans une place. */
export type MachineId = 'scie' | 'affleureuse' | 'perceuse' | 'raboteuse'
export type Look = 'bois' | 'alu' | 'fonte' | 'noir' | 'vert' | 'bleu' | 'rouge' | 'acier' | 'jaune'
/** Bloc d'une machine. `bite` : planche entaillée par-derrière, au milieu, de cette demi-largeur et jusque-là. `round` : cylindre le long de cet axe, dans la boîte. Repère de la place : x depuis son milieu, y et z comme l'établi. */
export interface Block { from: P3; to: P3; look: Look; round?: 0 | 1 | 2; what: string; batten?: boolean; bite?: { half: number; front: number } }
export interface Machine {
  id: MachineId
  label: string
  info: string
  /** Largeur qu'il lui faut entre les poteaux. */
  wide: number
  /** Sa seule place, à la demande de l'utilisateur : 0 au centre, pour la scie et la raboteuse, une à la fois ; 1 à droite ; 2 à gauche. */
  bay: 0 | 1 | 2
  blocks: Block[]
}
const b = (what: string, look: Look, from: P3, to: P3, round?: Block['round']): Block => ({ what, look, from, to, round })
const floor = -TRAY.drop
/** Les deux côtés pareils : écrit pour celui de droite. */
const both = (list: Block[]): Block[] => list.flatMap((k) => [k, { ...k, from: [-k.to[0], k.from[1], k.from[2]], to: [-k.from[0], k.to[1], k.to[2]] }])

/** Hauteur de la table de la scie au-dessus de ses pieds : 3,75 pouces sur la fiche de sa jumelle américaine, la GCM12SD. À vérifier sur la sienne. */
export const SAW_BASE = 95
const { thin: T, tall: H } = BATTEN
const batten = (what: string, from: P3, to: P3): Block => ({ ...b(what, 'bois', from, to), batten: true })
/**
 * Caisson sous une machine : quatre montants, un cadre en haut et un en bas, les traverses contre le dedans des montants comme sur l'établi, et une plaque où boulonner la machine.
 * `mids` : milieu des traverses en plus sous la plaque ; elles posent sur les longerons.
 */
const crate = (name: string, top: number, half: number, back: number, front: number, mids: number[], lid: [half: number, back: number, front: number] = [half, back, front]): Block[] => {
  const y = top - PANEL
  const across = (what: string, up: number, z: number) => batten(`${name}, ${what}`, [-half, up - H, z], [half, up, z + T])
  return [
    b(`${name}, plaque`, 'bois', [-lid[0], y, lid[1]], [lid[0], top, lid[2]]),
    ...[back, front - H].flatMap((z) => both([batten(`${name}, montant`, [half - T, floor, z], [half, y, z + H])])),
    ...[y - H, floor + H].flatMap((up) => both([batten(`${name}, longeron`, [half - 2 * T, up - H, back], [half - T, up, front])])),
    ...[y, floor + 2 * H].flatMap((up) => [back + H, front - H - T].map((z) => across('traverse', up, z))),
    ...mids.map((z) => across('traverse', y, z - T / 2)),
  ]
}
/**
 * Deux lambourdes à plat en travers d'une place, d'une glissière à l'autre, sous les pieds d'une machine qui n'en bouge plus : à la demande de l'utilisateur, pas de socle en contreplaqué sous
 * l'affleureuse. Rabotées à l'épaisseur du socle : les glissières restent partout à la même hauteur. `at` : leur arrière.
 */
export const SLEEPER = { half: SECOND.bay / 2 - TRAY.play, screw: 290 }
const sleepers = (at: [number, number]): Block[] => at.map((z) => batten('Traverse sous les pieds', [-SLEEPER.half, floor - TRAY.thick, z], [SLEEPER.half, floor, z + H]))
/** Support d'une tablette de côté : deux montants, un longeron par-dessus, un autre entre eux en bas, vissé au socle. */
const stand = (name: string, x: number, back: number, front: number, posts: [number, number]): Block[] =>
  both([batten(`${name}, longeron`, [x, -PANEL - H, back], [x + T, -PANEL, front]), batten(`${name}, longeron du bas`, [x, floor, posts[0] + H], [x + T, floor + H, posts[1]]), ...posts.map((z) => batten(`${name}, montant`, [x, floor, z], [x + T, -PANEL - H, z + H]))])
/**
 * Bosch GCM 12 GDL (0601B23600) : lame de 305, 2000 W. 70 cm de large, rallonges rentrées, et 80 de profondeur : mesurés par l'utilisateur. `fence` : la face de son guide ; il lui faut 34 cm
 * devant pour sa plus large coupe. `top` : du plateau au haut de la poignée, tête levée ; 740 mm en tout sur la fiche. Sa forme est dans `src/saw.ts`.
 */
export const SAW = { width: 700, depth: 800, front: 131, fence: -319, blade: 305, top: 740 - SAW_BASE, watts: 2000 }
/**
 * Cadre de la scie, tout en lambourdes sur chant (58 de haut), sans contreplaqué ni socle, à la demande de l'utilisateur. De chaque côté, un patin dehors, qui glisse sur la glissière ; les montants
 * contre lui ; le longeron du haut contre leur dedans, pour laisser la visseuse descendre jusqu'aux vis du patin (`screw`, `at` : depuis le bord des tables). La scie se boulonne sur les deux traverses du milieu.
 */
export const SAW_FRAME = { screw: 350 - T / 2, at: TRAY.screws }
const saw = (): Block[] => {
  const name = 'Caisson de la scie'
  const [post, bed, top, back, front] = [350 - 2 * T, floor - TRAY.thick, -SAW_BASE, -565, -20]
  const across = (what: string, up: number, z: number) => batten(`${name}, ${what}`, [-post - T, up - H, z], [post + T, up, z + T])
  const ends = [back + H, front - H - T]
  return [
    ...both([batten(`${name}, patin`, [post + T, bed, back], [350, bed + H, front])]),
    ...both([back, front - H].map((z) => batten(`${name}, montant`, [post, bed, z], [post + T, top, z + H]))),
    ...both([batten(`${name}, longeron`, [post - T, top - 2 * H, back], [post, top - H, front])]),
    ...[...ends, -404 - T / 2, -204 - T / 2].map((z) => across('traverse', top, z)),
    ...ends.map((z) => across('traverse du bas', bed + H, z)),
  ]
}
/** Table d'affleureuse : la vraie, dessinée par son projet (`src/router.ts`) ; ses cotes en viennent aussi (`#affleureuse/sizes`). Ici, ses pieds seulement, pour les contrôles : pas redessinés. `arms` : ce qui dépasse le plus de chaque côté, les têtes de vis des patins de la butée, mesuré sur la 3D de son projet. `shift` : elle recule jusqu'à 1 cm du mur, à la demande de l'utilisateur ; ce qui dépasse le plus derrière est la joue de son enrouleur (`ROUTER_BACK`) ; `fence` : butée reculée à fond. */
const ROUTER_BACK = 375
export const ROUTER = { arms: 314.7, shift: layout(START).rows.derrière + WALL_GAP + ROUTER_BACK, fence: FENCE.max }
/** De la face de sa butée, reculée à fond, au bord des tables. */
export const ROUTER_FREE = -(ROUTER.shift - ROUTER.fence)
/**
 * Planche de contreplaqué devant l'affleureuse, au ras des tables, posée sur deux cales, à la demande de l'utilisateur : elle bouche le vide laissé quand on l'a reculée. `gap` : jusqu'à son plateau, à sa demande.
 * `peg` : un tourillon par cale, collé dedans, qui entre de `deep` sous la planche et la bloque, à sa demande : elle s'enlève en la levant.
 * Les cales sont vissées, pas collées, contre les traverses des tables voisines : sans ça, l'affleureuse ne sortirait plus.
 */
export const APRON = { gap: 2, side: 1, board: 'Planche de devant', wedge: 'Cale de la planche de devant', dowel: 'Tourillon de la planche de devant', peg: { radius: 4, long: 30, deep: 5 } }
export const ROUTER_FOOT = 'Affleureuse, pied'
const router = (): Block[] => {
  const r = FEET.radius
  const peg = APRON.peg.radius
  const [side, back] = [SECOND.bay / 2, ROUTER.shift + TABLE.front + APRON.gap]
  return [
    ...both(FEET.z.map((z) => b(ROUTER_FOOT, 'noir', [FEET.x - r, floor, z + ROUTER.shift - r], [FEET.x + r, floor + 58, z + ROUTER.shift + r], 1))),
    b(APRON.board, 'bois', [-side + APRON.side, -PANEL, back], [side - APRON.side, 0, 0]),
    ...both([batten(APRON.wedge, [side - T, -PANEL - H, back + 2], [side, -PANEL, -10])]),
    ...both([b(APRON.dowel, 'bois', [side - T / 2 - peg, -PANEL + APRON.peg.deep - APRON.peg.long, back / 2 - peg], [side - T / 2 + peg, -PANEL + APRON.peg.deep, back / 2 + peg], 1)]),
    ...sleepers([FEET.z[1] + ROUTER.shift - H / 2, FEET.z[0] + ROUTER.shift - H / 2]),
  ]
}
/**
 * Perceuse à colonne Bosch PBD 40 : semelle de 330 × 350 × 30, 650 de haut, course de 90, sur sa fiche. Sa semelle est sa table : c'est elle qui vient au ras de l'établi, la tête monte et descend.
 * `back` : derrière de la semelle ; `column` : milieu de la colonne ; `chuck` : bas du mandrin, tête remontée. Ces trois-là, et la forme, sont estimés sur photo. Dessin : `src/drill.ts`.
 */
export const DRILL = { width: 330, depth: 350, base: 30, height: 650, back: -565, column: -522, reach: 130, chuck: 215 }
/**
 * Cadre de la perceuse, d'un seul tenant, à la demande de l'utilisateur : quatre montants aux coins, posés sur les glissières ; deux longerons de chaque côté, contre leur dedans, ceux du bas vissés
 * dans les glissières ; dessus, trois traverses à plat. La semelle se boulonne sur les deux de derrière. La table est 15 plus haut que le dessous de la semelle : elle pose sur les montants, et sur des
 * cales de contreplaqué.
 */
const drill = (): Block[] => {
  const name = 'Caisson de la perceuse'
  const [half, front] = [DRILL.width / 2 + 2, DRILL.back + DRILL.depth + 3]
  const [x, rear, near] = [350 - T, DRILL.back + 2, -30]
  const [bed, seat] = [floor - TRAY.thick, -DRILL.base] // dessus des glissières, dessous de la semelle
  const flat = [rear, front - 20 - H, near - H] // les traverses, à plat : deux sous la semelle, une devant
  return [
    ...both([rear, near - H].map((z) => batten(`${name}, montant`, [x, bed, z], [x + T, -PANEL, z + H]))),
    ...both([seat - T, bed + H].map((top) => batten(`${name}, longeron`, [x - T, top - H, rear], [x, top, near]))),
    ...flat.map((z) => batten(`${name}, traverse à plat`, [-x, seat - T, z], [x, seat, z + H])),
    ...[rear, near - T].map((z) => batten(`${name}, traverse du bas`, [-x, bed + H, z], [x, bed + 2 * H, z + T])),
    ...both(flat.slice(0, 2).map((z) => b(`${name}, cale`, 'bois', [half + 5, seat, z], [x, -PANEL, z + H]))),
    b(`${name}, cale de devant`, 'bois', [-x, seat, flat[2]], [x, -PANEL, flat[2] + H]),
    // la table autour de la semelle, au même niveau : un chevron pose partout. D'une seule pièce, en U, à la demande de l'utilisateur
    { ...b('Table de la perceuse', 'bois', [-350, -PANEL, -590], [350, 0, -10]), bite: { half, front } },
  ]
}
/**
 * Raboteuse Metabo DH 330 : 579 de large, 574 de haut, passage de 330 × 152, sur sa fiche. Sans ses rallonges et pile au ras de l'établi, à la demande de l'utilisateur. `table` : du dessous à sa table,
 * `bed` : longueur de sa table, `length` : sans les rallonges, sortie des copeaux comprise ; ces trois-là sont estimés sur photo. `center` : milieu de sa largeur, qui prend toute la profondeur de
 * l'établi. Dessin : `src/planer.ts`.
 */
export const PLANER = { width: 579, length: 390, height: 574, pass: [330, 152], table: 95, bed: 300, center: -300 }
const planer = (): Block[] => [
  ...crate('Caisson de la raboteuse', -PLANER.table, 200, -565, -20, [PLANER.center]),
  // de sa table aux plateaux, au même niveau : elles remplacent ses rallonges
  ...both([b('Tablette de la raboteuse', 'bois', [PLANER.bed / 2 + 4, -PANEL, -590], [350, 0, -10])]),
  ...stand('Tablette de la raboteuse', 204, -550, -30, [-550, -300]),
  ...stand('Tablette de la raboteuse', 350 - T, -550, -30, [-550, -300]),
]
export const machines = (): Machine[] => [
  { id: 'scie', label: 'Scie à onglet Bosch GCM 12 GDL', bay: 0, wide: SAW.width + 10, blocks: saw(), info: 'Bosch GCM 12 GDL, lame de 305 mm, 2000 W, 29 à 32 kg selon les fiches. Sans son pied, boulonnée sur un cadre de lambourdes, rallonges rentrées. 70 × 80 cm d’après tes mesures ; formes dessinées d’après photos. Bras plié et tête levée : elle recule jusqu’à 1 cm du mur, et sa poignée d’onglet dépasse devant de 13 cm. Contrôle à la main, débranchée, que sa tête ne touche le mur nulle part.' },
  { id: 'affleureuse', label: 'Table d’affleureuse', bay: 1, wide: 2 * (ROUTER.arms + SECOND.play), blocks: router(), info: `La vraie, celle de son projet : tout ce qui change là-bas change ici. Ses pieds posent sur deux lambourdes en travers, et règlent le niveau. Butée dessinée reculée à fond : il reste ${Math.floor(ROUTER_FREE / 10)} cm libres devant, jusqu’au bord des tables. Reculée jusqu’à 1 cm du mur, dans une encoche du fond.` },
  { id: 'perceuse', label: 'Perceuse à colonne Bosch PBD 40', bay: 2, wide: 700, blocks: drill(), info: 'Bosch PBD 40, 710 W, 11 kg. Sa semelle est sa table : son caisson la met au ras de l’établi, et une table de contreplaqué d’une seule pièce, en U, la prolonge tout autour. Un chevron pose à plat de chaque côté, c’est la tête qui monte et descend. Boulonnée à son caisson. Place de la colonne et forme estimées sur photo.' },
  { id: 'raboteuse', label: 'Raboteuse Metabo DH 330', wide: 700, bay: 0, blocks: planer(), info: 'Metabo DH 330, 1800 W, 35 kg : à deux pour la sortir. Le bois entre à droite et sort à gauche, 3 m jusqu’au mur. Sans ses rallonges, sa table est pile au ras de l’établi : deux tablettes de contreplaqué font la suite jusqu’aux plateaux. Elle met à l’épaisseur, elle ne redresse pas : voir la page Machines. Hauteur de sa table estimée sur photo.' },
]
/** Le socle de la raboteuse, seule machine à en avoir un, avec ses vis. */
export const tray = (l: Layout, bay: { wide: number }): { sheets: [P3, P3][]; screws: P3[] } => {
  const half = bay.wide / 2
  const back = l.rows.derrière + TRAY.back
  const under = l.slide
  return {
    sheets: [0, 1].map((i) => [[-half + TRAY.play, under + i * PANEL, back], [half - TRAY.play, under + (i + 1) * PANEL, -TRAY.front]]),
    screws: [-1, 1].flatMap((k) => TRAY.screws.map((z): P3 => [k * (half - 25), under + TRAY.thick, -z])),
  }
}
/** Chariot de transfert : ses coulisses sont à la hauteur des glissières. Pas encore dans les listes de bois. */
export const cart = (l: Layout, wide: number): Block[] => {
  const [x, near, far] = [wide / 2 - THIN, 30, 610]
  const base = l.floor + 110
  const rest = l.slide
  return [
    ...both([b('Chariot, coulisse', 'bois', [x - THIN, rest - 64, near], [x, rest, far]), ...[near + 10, far - 74].flatMap((z) => [
      b('Chariot, pied', 'bois', [x - THIN, base, z], [x, rest - 64, z + 64]),
      b('Chariot, roulette à frein', 'noir', [x - THIN + 14, l.floor, z - 5], [x - 14, l.floor + 90, z + 69], 0),
    ])]),
    b('Chariot, tablette', 'bois', [-x, base - 20, near], [x, base, far]),
  ]
}
