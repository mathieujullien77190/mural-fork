import { FEET, FENCE, TABLE } from '#affleureuse/sizes'
import { BACK_GAP, BATTEN, DRILL_CUT, layout, PANEL, SECOND, START, THIN, THIRD, TRAY, WALL_GAP, type Layout, type P3 } from './layout.ts'

/** Ce qu'on peut poser dans une place. */
export type MachineId = 'scie' | 'affleureuse' | 'perceuse' | 'raboteuse'
export type Look = 'bois' | 'alu' | 'fonte' | 'noir' | 'vert' | 'bleu' | 'rouge' | 'acier' | 'jaune'
/** Bloc d'une machine. `round` : cylindre le long de cet axe, dans la boîte. Repère de la place : x depuis son milieu, y et z comme l'établi. */
export interface Block { from: P3; to: P3; look: Look; round?: 0 | 1 | 2; what: string; batten?: boolean }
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
/** Du milieu de la place du centre au dehors des patins, au jeu près : la place, moins les deux coulisses et leur jeu. */
export const HALF = START.bay / 2 - THIN - TRAY.play
const batten = (what: string, from: P3, to: P3): Block => ({ ...b(what, 'bois', from, to), batten: true })
/**
 * Deux lambourdes à plat en travers d'une place, d'une glissière à l'autre, sous les pieds d'une machine qui n'en bouge plus : à la demande de l'utilisateur, pas de socle en contreplaqué sous
 * l'affleureuse. Rabotées à `TRAY.thick`. `at` : leur arrière.
 */
export const SLEEPER = { half: SECOND.bay / 2 - TRAY.play, screw: 290 }
const sleepers = (at: [number, number]): Block[] => at.map((z) => batten('Traverse sous les pieds', [-SLEEPER.half, floor - TRAY.thick, z], [SLEEPER.half, floor, z + H]))
/**
 * Bosch GCM 12 GDL (0601B23600) : lame de 305, 2000 W. 70 cm de large, rallonges rentrées, et 80 de profondeur : mesurés par l'utilisateur. `open` : largeur rallonges tirées jusqu'aux tables, course à vérifier ; `fence` : la face de son guide ; il lui faut 34 cm
 * devant pour sa plus large coupe. `top` : du plateau au haut de la poignée, tête levée ; 740 mm en tout sur la fiche. Sa forme est dans `src/saw.ts`.
 */
export const SAW = { width: 700, open: START.bay - 6, depth: 800, front: 119, fence: -331, blade: 305, top: 740 - SAW_BASE, watts: 2000 }
/**
 * Cadre de la scie, tout en lambourdes sur chant (58 de haut), sans contreplaqué ni socle, le plus bas possible, à la demande de l'utilisateur : deux lambourdes l'une sur l'autre, 116 mm. De chaque côté, les montants, qui glissent sur la glissière, puis
 * le longeron contre leur dedans. La scie se boulonne sur les deux traverses du milieu.
 */
/**
 * Les deux patins de la place du centre, vissés à demeure sur les glissières, à la demande de l'utilisateur : le cadre de la scie et celui de la raboteuse glissent entre eux, `play` de chaque côté.
 * `at` : leurs vis, depuis le bord des tables ; `hold` : celles qui retiennent un cadre, de dedans, à travers longeron et montant : depuis le bord des tables, et depuis le milieu de la hauteur.
 */
export const SKID = { play: 2, at: TRAY.screws, hold: [[35, 10], [63, -10]] }
export const skids = (): Block[] => both([batten('Patin de la place du centre', [HALF - T + SKID.play, -TRAY.centre, -565], [HALF + SKID.play, -TRAY.centre + H, -20])])
const saw = (): Block[] => {
  const name = 'Caisson de la scie'
  const [post, bed, top, back, front] = [HALF - 2 * T, -TRAY.centre, -SAW_BASE, -565, -20]
  const across = (what: string, up: number, z: number) => batten(`${name}, ${what}`, [-post - T, up - H, z], [post + T, up, z + T])
  const ends = [back + H, front - H - T]
  return [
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
 * Perceuse à colonne Bosch PBD 40 : semelle de 330 × 350 × 30, mesurée par l'utilisateur, 650 de haut, course de 90, sur sa fiche. Sa semelle est sa table : elle est au ras du plateau, dans sa découpe, boulonnée sur deux renforts (`DRILL_BED` dans `layout.ts`) ; la tête monte et descend.
 * `back` : derrière de la semelle ; `column` : milieu de la colonne ; `chuck` : bas du mandrin, tête remontée. Ces trois-là, et la forme, sont estimés sur photo. Dessin : `src/drill.ts`.
 */
export const DRILL = { width: DRILL_CUT.width, depth: DRILL_CUT.depth, base: DRILL_CUT.base, height: 650, back: DRILL_CUT.back, column: -522, reach: 130, chuck: 215 }
/**
 * Raboteuse Metabo DH 330 : 579 de large, 574 de haut, passage de 330 × 152, sur sa fiche. Pile au ras de l'établi, avec ses rallonges d'origine, à la demande de l'utilisateur.
 * `open` : rallonges ouvertes, mesuré par l'utilisateur, et 360 fermées ; `bed` : sa table entre elles : chacune fait 290 et commence 50 à l'intérieur, mesuré par lui. `table` : du dessous à sa table, `length` : sans les rallonges, sortie des copeaux comprise ; ces deux-là sont estimés sur photo. `center` : milieu de sa largeur, qui prend toute la profondeur de
 * l'établi. Dessin : `src/planer.ts`.
 */
export const PLANER = { width: 579, length: 390, height: 574, pass: [330, 152], table: 95, bed: 260, center: -300, feet: 244, gap: 2, open: 840 }
/**
 * Son cadre, tout en lambourdes sur chant, sans plaque ni socle en contreplaqué, à la demande de l'utilisateur : comme celui de la scie, avec une traverse sous chaque paire de pieds, où la machine se boulonne (`feet` : leur milieu, estimé sur photo).
 */
const planer = (): Block[] => {
  const name = 'Caisson de la raboteuse'
  const [post, bed, top, back, front] = [HALF - 2 * T, -TRAY.centre, -PLANER.table, -565, -20]
  const feet = [-1, 1].map((k) => PLANER.center + k * PLANER.feet)
  return [
    ...both([back, front - H].map((z) => batten(`${name}, montant`, [post, bed, z], [post + T, top, z + H]))),
    ...both([batten(`${name}, longeron`, [post - T, top - 2 * H, back], [post, top - H, front])]),
    ...feet.map((z) => batten(`${name}, traverse sous les pieds`, [-post, top - H, z - T / 2], [post, top, z + T / 2])),
  ]
}
export const machines = (): Machine[] => [
  { id: 'scie', label: 'Scie à onglet Bosch GCM 12 GDL', bay: 0, wide: SAW.width + 10, blocks: saw(), info: 'Bosch GCM 12 GDL, lame de 305 mm, 2000 W, 29 à 32 kg selon les fiches. Sans son pied, boulonnée sur un cadre de lambourdes. 70 × 80 cm rallonges rentrées, d’après tes mesures ; dessinées ouvertes, jusqu’aux tables ; formes dessinées d’après photos. Bras plié et tête levée : elle recule jusqu’au dos des poteaux, l’établi à 1 cm du mur, et sa poignée d’onglet dépasse devant de 12 cm. Contrôle à la main, débranchée, que sa tête ne touche le mur nulle part.' },
  { id: 'affleureuse', label: 'Table d’affleureuse', bay: 1, wide: 2 * (ROUTER.arms + SECOND.play), blocks: router(), info: `La vraie, celle de son projet : tout ce qui change là-bas change ici. Ses pieds posent sur deux lambourdes en travers, et règlent le niveau. Butée dessinée reculée à fond : il reste ${Math.floor(ROUTER_FREE / 10)} cm libres devant, jusqu’au bord des tables. Un bouton la met dans l’alignement du guide de la scie, 1 mm en retrait : fraise descendue sous la table et machine débranchée. Son protecteur et ses cales de côté ne sont pas dessinés ici : remets le protecteur avant de fraiser. Reculée jusqu’à 2 cm du mur, dans une encoche du fond.` },
  { id: 'perceuse', label: 'Perceuse à colonne Bosch PBD 40', bay: 2, wide: DRILL.width, blocks: [], info: 'Bosch PBD 40, 710 W, 11 kg. Fixe. Sa semelle est sa table : elle est au ras du plateau, dans une découpe juste à sa taille, 1 mm autour. Un chevron pose à plat de chaque côté, c’est la tête qui monte et descend. Boulonnée sur deux renforts en lambourde, comme ceux des plateaux : pour l’enlever, défais les boulons et lève-la. Place de la colonne et forme estimées sur photo.' },
  { id: 'raboteuse', label: 'Raboteuse Metabo DH 330', wide: PLANER.open + 2 * PLANER.gap, bay: 0, blocks: planer(), info: 'Metabo DH 330, 1800 W, 35 kg : à deux pour la sortir. Boulonnée sur un cadre de lambourdes, sans contreplaqué dessous. Le bois entre à droite et sort à gauche, 3 m jusqu’au mur. Sa table est pile au ras de l’établi, et ses rallonges d’origine, ouvertes, font la suite jusqu’aux plateaux : 84 cm. Ferme-les avant de la ranger. Elle met à l’épaisseur, elle ne redresse pas : voir la page Machines. Hauteur de sa table estimée sur photo.' },
]
/** Chariot de transfert : ses coulisses sont à la hauteur des glissières. Pas encore dans les listes de bois. */
export const cart = (l: Layout, wide: number): Block[] => {
  const [x, near, far] = [wide / 2 - 2 * THIN, 30, 610]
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
/** Trait fin sur les tables fixes, des deux côtés de la scie, dans le prolongement de son guide ; pas sur l'affleureuse ni sur la semelle de la perceuse, à la demande de l'utilisateur. */
export const GUIDE_LINE = { wide: 1.2 }
