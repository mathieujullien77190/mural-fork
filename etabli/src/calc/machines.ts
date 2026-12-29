import { FEET, FENCE, TABLE } from '#affleureuse/sizes'
import { BACK_GAP, BATTEN, layout, PANEL, SECOND, START, THIN, THIRD, TRAY, WALL_GAP, type Layout, type P3 } from './layout.ts'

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
 * Deux lambourdes à plat en travers d'une place, d'une glissière à l'autre, sous les pieds d'une machine qui n'en bouge plus : à la demande de l'utilisateur, pas de socle en contreplaqué sous
 * l'affleureuse. Rabotées à `TRAY.thick` : les glissières de l'affleureuse et de la perceuse restent à la même hauteur. `at` : leur arrière.
 */
export const SLEEPER = { half: SECOND.bay / 2 - TRAY.play, screw: 290 }
const sleepers = (at: [number, number]): Block[] => at.map((z) => batten('Traverse sous les pieds', [-SLEEPER.half, floor - TRAY.thick, z], [SLEEPER.half, floor, z + H]))
/**
 * Bosch GCM 12 GDL (0601B23600) : lame de 305, 2000 W. 70 cm de large, rallonges rentrées, et 80 de profondeur : mesurés par l'utilisateur. `fence` : la face de son guide ; il lui faut 34 cm
 * devant pour sa plus large coupe. `top` : du plateau au haut de la poignée, tête levée ; 740 mm en tout sur la fiche. Sa forme est dans `src/saw.ts`.
 */
export const SAW = { width: 700, depth: 800, front: 119, fence: -331, blade: 305, top: 740 - SAW_BASE, watts: 2000 }
/**
 * Cadre de la scie, tout en lambourdes sur chant (58 de haut), sans contreplaqué ni socle, le plus bas possible, à la demande de l'utilisateur : 165 mm. De chaque côté, un patin dehors, qui glisse sur la glissière ; les montants
 * contre lui ; le longeron du haut contre leur dedans, pour laisser la visseuse descendre jusqu'aux vis du patin (`screw`, `at` : depuis le bord des tables). La scie se boulonne sur les deux traverses du milieu.
 */
/** `hole` : rayon des trous dans les tablettes de la raboteuse, au-dessus de ces vis : l'embout long y passe, le cadre est trop bas pour la visseuse. */
export const SKID = { screw: 350 - T / 2, at: TRAY.screws, hole: 7 }
const saw = (): Block[] => {
  const name = 'Caisson de la scie'
  const [post, bed, top, back, front] = [350 - 2 * T, -TRAY.centre, -SAW_BASE, -565, -20]
  const across = (what: string, up: number, z: number) => batten(`${name}, ${what}`, [-post - T, up - H, z], [post + T, up, z + T])
  const ends = [back + H, front - H - T]
  return [
    ...both([batten(`${name}, patin`, [post + T, bed, back], [350, bed + H, front])]),
    ...both([back, front - H].map((z) => batten(`${name}, montant`, [post, bed, z], [post + T, top, z + H]))),
    ...both([batten(`${name}, longeron`, [post - T, top - 2 * H, back], [post, top - H, front])]),
    ...ends.map((z) => across('traverse', top, z)),
    ...[-414, -214].map((z) => across('traverse sous la scie', top, z - T / 2)),
  ]
}
/** Table d'affleureuse : la vraie, dessinée par son projet (`src/router.ts`) ; ses cotes en viennent aussi (`#affleureuse/sizes`). Ici, ses pieds seulement, pour les contrôles : pas redessinés. `arms` : ce qui dépasse le plus de chaque côté, les têtes de vis des patins de la butée, mesuré sur la 3D de son projet. `shift` : elle recule jusqu'à 1 cm du mur, à la demande de l'utilisateur ; ce qui dépasse le plus derrière est la joue de son enrouleur (`ROUTER_BACK`) ; `fence` : butée reculée à fond ; `aligned` : dans l'alignement du guide de la scie, à la demande de l'utilisateur, 1 mm en retrait pour que la planche ne décolle jamais de lui. */
const ROUTER_BACK = 375
export const ROUTER = { arms: 314.7, shift: layout(START).rows.derrière + WALL_GAP + ROUTER_BACK, fence: FENCE.max, aligned: layout(START).rows.derrière + WALL_GAP + ROUTER_BACK - SAW.fence + 1 }
/** De la face de sa butée, reculée à fond, au bord des tables. */
export const ROUTER_FREE = -(ROUTER.shift - ROUTER.fence)
/**
 * Planche de contreplaqué devant l'affleureuse, au ras des tables, collée sur deux cales, à la demande de l'utilisateur : elle bouche le vide laissé quand on l'a reculée. `gap` : jusqu'à son plateau, à sa demande.
 * Les cales sont boulonnées (`WEDGE` dans `layout.ts`), pas collées, contre les traverses des tables voisines : sans ça, l'affleureuse ne sortirait plus.
 */
export const APRON = { gap: 2, side: 1, board: 'Planche de devant' }
export const ROUTER_FOOT = 'Affleureuse, pied'
const router = (): Block[] => {
  const r = FEET.radius
  const [side, back] = [SECOND.bay / 2, ROUTER.shift + TABLE.front + APRON.gap]
  return [
    ...both(FEET.z.map((z) => b(ROUTER_FOOT, 'noir', [FEET.x - r, floor, z + ROUTER.shift - r], [FEET.x + r, floor + 58, z + ROUTER.shift + r], 1))),
    b(APRON.board, 'bois', [-side + APRON.side, -PANEL, back], [side - APRON.side, 0, 0]),
    ...sleepers([FEET.z[1] + ROUTER.shift - H / 2, FEET.z[0] + ROUTER.shift - H / 2]),
  ]
}
/**
 * Perceuse à colonne Bosch PBD 40 : semelle de 330 × 350 × 30, 650 de haut, course de 90, sur sa fiche. Sa semelle est sa table : c'est elle qui vient au ras de l'établi, la tête monte et descend.
 * `back` : derrière de la semelle ; `column` : milieu de la colonne ; `chuck` : bas du mandrin, tête remontée. Ces trois-là, et la forme, sont estimés sur photo. Dessin : `src/drill.ts`.
 */
export const DRILL = { width: 330, depth: 350, base: 30, height: 650, back: -565, column: -522, reach: 130, chuck: 215 }
/** Table de contreplaqué autour de la perceuse : à 2 mm des tables de chaque côté, et devant jusqu'à leur bord, à la demande de l'utilisateur. */
export const DRILL_TABLE = { half: THIRD.bay / 2 - 2 }
/**
 * Cadre de la perceuse, d'un seul tenant, à la demande de l'utilisateur : quatre montants aux coins, posés sur les glissières ; deux longerons de chaque côté, contre leur dedans, ceux du bas vissés
 * dans les glissières ; dessus, trois traverses à plat. La semelle se boulonne sur les deux de derrière. La table est 15 plus haut que le dessous de la semelle : elle pose sur les montants, et sur des
 * cales de contreplaqué.
 */
/** Vis des longerons du bas de la perceuse dans les glissières, deux de chaque côté : x, z. */
export const DRILL_SCREWS: [number, number][] = [[350 - 1.5 * T, -430], [350 - 1.5 * T, -160]]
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
    { ...b('Table de la perceuse', 'bois', [-DRILL_TABLE.half, -PANEL, -590], [DRILL_TABLE.half, 0, 0]), bite: { half, front } },
  ]
}
/**
 * Raboteuse Metabo DH 330 : 579 de large, 574 de haut, passage de 330 × 152, sur sa fiche. Sans ses rallonges et pile au ras de l'établi, à la demande de l'utilisateur. `table` : du dessous à sa table,
 * `bed` : longueur de sa table, `length` : sans les rallonges, sortie des copeaux comprise ; ces trois-là sont estimés sur photo. `center` : milieu de sa largeur, qui prend toute la profondeur de
 * l'établi. Dessin : `src/planer.ts`.
 */
export const PLANER = { width: 579, length: 390, height: 574, pass: [330, 152], table: 95, bed: 300, center: -300, feet: 244, gap: 2 }
/** Rangée au sol sous le tiroir de droite, sans son cadre, quand la scie est au centre, à la demande de l'utilisateur. `back` : son dos, 5 mm devant le câble de la poutre basse. */
export const PLANER_STORE = { back: -541 }
/**
 * Son cadre, tout en lambourdes sur chant, sans plaque ni socle en contreplaqué, à la demande de l'utilisateur : les patins de celui de la scie, des montants qui montent jusqu'aux tablettes,
 * et une traverse sous chaque paire de pieds, où la machine se boulonne (`feet` : leur milieu, estimé sur photo).
 */
const planerFrame = (): Block[] => {
  const name = 'Caisson de la raboteuse'
  const [post, bed, top, back, front] = [350 - 2 * T, -TRAY.centre, -PLANER.table, -565, -20]
  const feet = [-1, 1].map((k) => PLANER.center + k * PLANER.feet)
  return [
    ...both([batten(`${name}, patin`, [post + T, bed, back], [350, bed + H, front])]),
    ...both([back, front - H].map((z) => batten(`${name}, montant`, [post, bed, z], [post + T, -PANEL, z + H]))),
    ...both([top - H, -PANEL].map((up) => batten(`${name}, longeron`, [post - T, up - H, back], [post, up, front]))),
    ...feet.map((z) => batten(`${name}, traverse sous les pieds`, [-post, top - H, z - T / 2], [post, top, z + T / 2])),
  ]
}
const planer = (): Block[] => [
  ...planerFrame(),
  // de sa table aux plateaux, au même niveau : elles remplacent ses rallonges. À 2 mm de chacun, et de la profondeur des tables, à la demande de l'utilisateur
  ...both([b('Tablette de la raboteuse', 'bois', [PLANER.bed / 2 + PLANER.gap, -PANEL, -START.depth + BACK_GAP], [START.bay / 2 - PLANER.gap, 0, 0])]),
]
export const machines = (): Machine[] => [
  { id: 'scie', label: 'Scie à onglet Bosch GCM 12 GDL', bay: 0, wide: SAW.width + 10, blocks: saw(), info: 'Bosch GCM 12 GDL, lame de 305 mm, 2000 W, 29 à 32 kg selon les fiches. Sans son pied, boulonnée sur un cadre de lambourdes, rallonges rentrées. 70 × 80 cm d’après tes mesures ; formes dessinées d’après photos. Bras plié et tête levée : elle recule jusqu’au dos des poteaux, l’établi à 1 cm du mur, et sa poignée d’onglet dépasse devant de 12 cm. Contrôle à la main, débranchée, que sa tête ne touche le mur nulle part.' },
  { id: 'affleureuse', label: 'Table d’affleureuse', bay: 1, wide: 2 * (ROUTER.arms + SECOND.play), blocks: router(), info: `La vraie, celle de son projet : tout ce qui change là-bas change ici. Ses pieds posent sur deux lambourdes en travers, et règlent le niveau. Butée dessinée reculée à fond : il reste ${Math.floor(ROUTER_FREE / 10)} cm libres devant, jusqu’au bord des tables. Un bouton la met dans l’alignement du guide de la scie, 1 mm en retrait : fraise descendue sous la table et machine débranchée. Son protecteur et ses cales de côté ne sont pas dessinés ici : remets le protecteur avant de fraiser. Reculée jusqu’à 2 cm du mur, dans une encoche du fond.` },
  { id: 'perceuse', label: 'Perceuse à colonne Bosch PBD 40', bay: 2, wide: 2 * DRILL_TABLE.half, blocks: drill(), info: 'Bosch PBD 40, 710 W, 11 kg. Sa semelle est sa table : son caisson la met au ras de l’établi, et une table de contreplaqué d’une seule pièce, en U, la prolonge tout autour. Un chevron pose à plat de chaque côté, c’est la tête qui monte et descend. Boulonnée à son caisson. Place de la colonne et forme estimées sur photo.' },
  { id: 'raboteuse', label: 'Raboteuse Metabo DH 330', wide: START.bay - 2 * PLANER.gap, bay: 0, blocks: planer(), info: 'Metabo DH 330, 1800 W, 35 kg : à deux pour la sortir. Boulonnée sur un cadre de lambourdes, sans contreplaqué dessous. Le bois entre à droite et sort à gauche, 3 m jusqu’au mur. Sans ses rallonges, sa table est pile au ras de l’établi : deux tablettes de contreplaqué font la suite jusqu’aux plateaux. Elle met à l’épaisseur, elle ne redresse pas : voir la page Machines. Hauteur de sa table estimée sur photo.' },
]
/** Chariot de transfert : ses coulisses sont à la hauteur des glissières. Pas encore dans les listes de bois. */
export const cart = (l: Layout, wide: number): Block[] => {
  const [x, near, far] = [wide / 2 - THIN, 30, 610]
  const floor = l.ground(l.bays[0].x)
  const base = floor + 110
  const rest = -TRAY.centre
  return [
    ...both([b('Chariot, coulisse', 'bois', [x - THIN, rest - 64, near], [x, rest, far]), ...[near + 10, far - 74].flatMap((z) => [
      b('Chariot, pied', 'bois', [x - THIN, base, z], [x, rest - 64, z + 64]),
      b('Chariot, roulette à frein', 'noir', [x - THIN + 14, floor, z - 5], [x - 14, floor + 90, z + 69], 0),
    ])]),
    b('Chariot, tablette', 'bois', [-x, base - 20, near], [x, base, far]),
  ]
}
/** Trait fin sur les tables fixes, des deux côtés de la scie, dans le prolongement de son guide ; pas sur l'affleureuse, à la demande de l'utilisateur. */
export const GUIDE_LINE = { wide: 1.2 }
