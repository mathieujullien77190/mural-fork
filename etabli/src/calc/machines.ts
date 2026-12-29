import { PANEL, THIN, TRAY, type Layout, type P3 } from './layout.ts'

/** Ce qu'on peut poser dans une place. */
export type MachineId = 'planche' | 'scie' | 'affleureuse' | 'perceuse' | 'raboteuse'
export type Look = 'bois' | 'alu' | 'fonte' | 'noir' | 'vert' | 'bleu' | 'rouge' | 'acier' | 'jaune'
/** Bloc d'une machine. `round` : cylindre le long de cet axe, dans la boîte. Repère de la place : x depuis son milieu, y et z comme l'établi. */
/** `split` : tasseau fendu en deux dans son épaisseur. */
export interface Block { from: P3; to: P3; look: Look; round?: 0 | 1 | 2; what: string; batten?: boolean; split?: boolean }
export interface Machine {
  id: MachineId
  label: string
  info: string
  /** Largeur qu'il lui faut entre les poteaux. */
  wide: number
  /** Couches de contreplaqué de son socle, deux d'habitude. Le dessous reste à la même hauteur : les réglages d'une place servent à tous. */
  layers?: number
  /** Combien en construire, si ce n'est pas une. */
  count?: number
  /** Seulement au centre : la scie et la raboteuse, pour la longueur libre de chaque côté. */
  centre?: boolean
  blocks: Block[]
}
const b = (what: string, look: Look, from: P3, to: P3, round?: Block['round']): Block => ({ what, look, from, to, round })
const floor = -TRAY.drop
/** Les deux côtés pareils : écrit pour celui de droite. */
const both = (list: Block[]): Block[] => list.flatMap((k) => [k, { ...k, from: [-k.to[0], k.from[1], k.from[2]], to: [-k.from[0], k.to[1], k.to[2]] }])

/** Hauteur de la table de la scie au-dessus de ses pieds : 3,75 pouces sur la fiche de sa jumelle américaine, la GCM12SD. À vérifier sur la sienne. */
export const SAW_BASE = 95
/** Tasseaux des caissons, demande de l'utilisateur : la structure des chevrons, en plus léger. Collés, deux vis par croisement. */
export const BATTEN = { thin: 27, tall: 40, screw: 50, long: 70 }
const { thin: T, tall: H } = BATTEN
const batten = (what: string, from: P3, to: P3): Block => ({ ...b(what, 'bois', from, to), batten: true })
/**
 * Caisson sous une machine : quatre montants, un cadre en haut et un en bas, les traverses contre le dedans des montants comme sur l'établi, et une plaque où boulonner la machine.
 * `mids` : milieu des traverses en plus sous la plaque ; elles posent sur les longerons.
 */
const crate = (name: string, top: number, half: number, back: number, front: number, mids: number[], lid: [half: number, back: number, front: number] = [half, back, front], base = floor): Block[] => {
  const y = top - PANEL
  const across = (what: string, up: number, z: number) => batten(`${name}, ${what}`, [-half, up - H, z], [half, up, z + T])
  return [
    b(`${name}, plaque`, 'bois', [-lid[0], y, lid[1]], [lid[0], top, lid[2]]),
    ...[back, front - H].flatMap((z) => both([batten(`${name}, montant`, [half - T, base, z], [half, y, z + H])])),
    ...[y - H, base + H].flatMap((up) => both([batten(`${name}, longeron`, [half - 2 * T, up - H, back], [half - T, up, front])])),
    ...[y, base + 2 * H].flatMap((up) => [back + H, front - H - T].map((z) => across('traverse', up, z))),
    ...mids.map((z) => across('traverse', y, z - T / 2)),
  ]
}
/** Support d'une tablette de côté : deux montants, un longeron par-dessus, un autre entre eux en bas, vissé au socle. */
const stand = (name: string, x: number, back: number, front: number, posts: [number, number]): Block[] =>
  both([batten(`${name}, longeron`, [x, -PANEL - H, back], [x + T, -PANEL, front]), batten(`${name}, longeron du bas`, [x, floor, posts[0] + H], [x + T, floor + H, posts[1]]), ...posts.map((z) => batten(`${name}, montant`, [x, floor, z], [x + T, -PANEL - H, z + H]))])
/**
 * Bosch GCM 12 GDL (0601B23600) : lame de 305, 2000 W. 70 cm de large, rallonges rentrées, et 80 de profondeur : mesurés par l'utilisateur. `fence` : la face de son guide ; il lui faut 34 cm
 * devant pour sa plus large coupe. `top` : du plateau au haut de la poignée, tête levée ; 740 mm en tout sur la fiche. Sa forme est dans `src/saw.ts`.
 */
export const SAW = { width: 700, depth: 800, front: 205, fence: -245, blade: 305, top: 740 - SAW_BASE, watts: 2000 }
const saw = (): Block[] => crate('Caisson de la scie', -SAW_BASE, 300, -565, -20, [-330, -130])
/** Table d'affleureuse : encombrement du projet `affleureuse/`. Ses planches sont copiées dans `src/router-plates.ts`. `shift` : devant de sa table au bord des plateaux ; `fence` : butée reculée à fond. */
export const ROUTER = { half: 298, arms: 311.5, shift: -200, fence: -140, height: 398 }
const router = (): Block[] => {
  const z = (v: number) => v + ROUTER.shift
  return [
    b('Affleureuse, moteur', 'vert', [-33, -202, z(-33)], [33, -57, z(33)], 1),
    ...both([b('Affleureuse, pied', 'noir', [223, -398, z(115)], [263, -340, z(155)], 1), b('Affleureuse, pied', 'noir', [223, -398, z(-320)], [263, -340, z(-280)], 1)]),
    // le vide de chaque côté, bouché pour que le bois ne s'y accroche pas
    ...both([b('Languette', 'bois', [319, -PANEL, -560], [350, 0, -10])]),
    ...stand('Languette', 323, -550, -30, [-550, -300]),
  ]
}
/**
 * Perceuse à colonne Bosch PBD 40 : semelle de 330 × 350 × 30, 650 de haut, course de 90, sur sa fiche. Sa semelle est sa table : c'est elle qui vient au ras de l'établi, la tête monte et descend.
 * `back` : derrière de la semelle ; `column` : milieu de la colonne ; `chuck` : bas du mandrin, tête remontée. Ces trois-là, et la forme, sont estimés sur photo. Dessin : `src/drill.ts`.
 */
export const DRILL = { width: 330, depth: 350, base: 30, height: 650, back: -565, column: -522, reach: 130, chuck: 215 }
const drill = (): Block[] => {
  const [half, front] = [DRILL.width / 2 + 2, DRILL.back + DRILL.depth + 3]
  return [
    ...crate('Caisson de la perceuse', -DRILL.base, 180, DRILL.back + 2, front - 5, [DRILL.back + DRILL.depth / 2]),
    // la table autour de la semelle, au même niveau : un chevron pose partout
    ...both([b('Table de la perceuse', 'bois', [half, -PANEL, -590], [350, 0, -10])]),
    b('Table de la perceuse, devant', 'bois', [-half, -PANEL, front], [half, 0, -10]),
    ...stand('Table de la perceuse', 184, -550, -30, [-550, -300]),
    ...stand('Table de la perceuse', 323, -550, -30, [-550, -300]),
    batten('Table de la perceuse, traverse', [-184, -PANEL - H, -70], [184, -PANEL, -70 + T]),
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
  ...stand('Tablette de la raboteuse', 323, -550, -30, [-550, -300]),
]
/**
 * Planche pleine d'une place vide, demande de l'utilisateur : pile la taille du trou entre les tables, 1 mm de chaque côté pour glisser. Son caisson a la largeur du socle, à 1 cm des poteaux.
 * Il glisse sur le socle : ses deux longerons du bas longent chacun un tasseau, par le dedans, jusqu'à un troisième au fond, à sa demande. Ils sont fendus en deux dans l'épaisseur (`GUIDE`) et collés
 * en dernier. Son socle n'a qu'une couche de 15, à sa demande : il ne porte presque rien.
 */
const GUIDE = 12
const plank = (): Block[] => {
  const [back, front, x, base] = [-567, -10, 350 - 2 * T - 1, floor - PANEL]
  const thin = (what: string, from: P3, to: P3): Block => ({ ...batten(what, from, to), split: true })
  return [
    ...crate('Planche', 0, 350, back + GUIDE, front, [-200, -380], [359, -600, 0], base),
    ...both([thin('Planche, guide collé', [x - H, base, back + GUIDE], [x, base + GUIDE, front])]),
    thin('Planche, butée collée au fond', [-350, base, back], [350, base + H, back + GUIDE]),
  ]
}
export const machines = (): Machine[] => [
  { id: 'planche', label: 'Planche pleine', count: 2, layers: 1, wide: 718, blocks: plank(), info: 'Contreplaqué de 15 mm au ras des tables, pile à la taille du trou, sur un caisson en tasseaux, pour une place sans machine. La caisse glisse sur le socle : deux petits tasseaux la guident par le dedans, jusqu’à un troisième au fond, collés tout à la fin. Une vis de chaque côté, devant, l’empêche de ressortir. Son niveau et son inclinaison se règlent par-dessous. Deux à construire : une à gauche, une à droite.' },
  { id: 'scie', label: 'Scie à onglet Bosch GCM 12 GDL', centre: true, wide: SAW.width + 10, blocks: saw(), info: 'Bosch GCM 12 GDL, lame de 305 mm, 2000 W, 29 à 32 kg selon les fiches. Sans son pied, vissée sur un caisson, rallonges rentrées. 70 × 80 cm d’après tes mesures ; formes dessinées d’après photos. Bras plié et tête levée : elle s’arrête juste avant le fond, et sa poignée d’onglet dépasse devant de 20 cm.' },
  { id: 'affleureuse', label: 'Table d’affleureuse', wide: 2 * ROUTER.arms + 10, blocks: router(), info: 'Les planches de son projet, sans l’électronique, les moteurs, les fraises ni le rangement. Elle fait 398 mm de haut : elle se pose sur le socle sans rien d’autre, et ses pieds règlent le niveau. Butée dessinée reculée à fond : il reste 34 cm libres devant pour passer du bois.' },
  { id: 'perceuse', label: 'Perceuse à colonne Bosch PBD 40', wide: 700, blocks: drill(), info: 'Bosch PBD 40, 710 W, 11 kg. Sa semelle est sa table : son caisson la met au ras de l’établi, et une table de contreplaqué la prolonge tout autour. Un chevron pose à plat de chaque côté, c’est la tête qui monte et descend. Boulonnée à son caisson. Place de la colonne et forme estimées sur photo.' },
  { id: 'raboteuse', label: 'Raboteuse Metabo DH 330', wide: 700, centre: true, blocks: planer(), info: 'Metabo DH 330, 1800 W, 35 kg : à deux pour la sortir. Le bois entre à droite et sort à gauche, 3 m jusqu’au mur. Sans ses rallonges, sa table est pile au ras de l’établi : deux tablettes de contreplaqué font la suite jusqu’aux plateaux. Elle met à l’épaisseur, elle ne redresse pas : voir la page Machines. Hauteur de sa table estimée sur photo.' },
]
/** Le socle d'une place, avec ses vis. */
export const tray = (l: Layout, bay: { wide: number }, layers = 2): { sheets: [P3, P3][]; clamps: P3[] } => {
  const half = bay.wide / 2
  const back = l.rows.derrière + TRAY.back
  const under = l.rest + TRAY.gap
  return {
    sheets: Array.from({ length: layers }, (_, i) => [[-half + TRAY.play, under + i * PANEL, back], [half - TRAY.play, under + (i + 1) * PANEL, -TRAY.front]]),
    clamps: [-1, 1].map((k) => [k * (half - 25), under + layers * PANEL, -TRAY.clamp]),
  }
}
/** Chariot de transfert : ses coulisses sont à la hauteur du dessous des socles. Pas encore dans les listes de bois. */
export const cart = (l: Layout, wide: number): Block[] => {
  const [x, near, far] = [wide / 2 - THIN, 30, 610]
  const base = l.floor + 110
  const rest = l.rest + TRAY.gap
  return [
    ...both([b('Chariot, coulisse', 'bois', [x - THIN, rest - 64, near], [x, rest, far]), ...[near + 10, far - 74].flatMap((z) => [
      b('Chariot, pied', 'bois', [x - THIN, base, z], [x, rest - 64, z + 64]),
      b('Chariot, roulette à frein', 'noir', [x - THIN + 14, l.floor, z - 5], [x - 14, l.floor + 90, z + 69], 0),
    ])]),
    b('Chariot, tablette', 'bois', [-x, base - 20, near], [x, base, far]),
  ]
}
