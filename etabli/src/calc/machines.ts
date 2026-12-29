import { PANEL, THIN, TRAY, type Layout, type P3 } from './layout.ts'

/** Ce qu'on peut poser dans une place. */
export type MachineId = 'scie' | 'affleureuse' | 'perceuse' | 'degauchisseuse'
export type Look = 'bois' | 'alu' | 'fonte' | 'noir' | 'vert' | 'bleu' | 'rouge' | 'acier' | 'jaune'
/** Bloc d'une machine. `round` : cylindre le long de cet axe, dans la boîte. Repère de la place : x depuis son milieu, y et z comme l'établi. */
export interface Block { from: P3; to: P3; look: Look; round?: 0 | 1 | 2; what: string }
export interface Machine {
  id: MachineId
  label: string
  info: string
  /** Largeur qu'il lui faut entre les poteaux. */
  wide: number
  /** Seulement au centre : son bras passe derrière les tables, là où le fond est ouvert. */
  centre?: boolean
  blocks: Block[]
}
const b = (what: string, look: Look, from: P3, to: P3, round?: Block['round']): Block => ({ what, look, from, to, round })
const floor = -TRAY.drop
/** Les deux côtés pareils : écrit pour celui de droite. */
const both = (list: Block[]): Block[] => list.flatMap((k) => [k, { ...k, from: [-k.to[0], k.from[1], k.from[2]], to: [-k.from[0], k.to[1], k.to[2]] }])

/** Hauteur de la table de la scie au-dessus de ce qui la porte : estimée, à mesurer. */
export const SAW_BASE = 110
/** Caisson de la scie : ouvert devant, il sert de rangement. */
const crate = (deep: number): Block[] => {
  const top = -SAW_BASE
  return [
    b('Caisson de la scie, dessus', 'bois', [-300, top - PANEL, -deep + 70], [300, top, -20]),
    ...both([b('Caisson de la scie, côté', 'bois', [300 - PANEL, floor, -deep + 70], [300, top - PANEL, -20])]),
    b('Caisson de la scie, fond', 'bois', [-300 + PANEL, floor, -deep + 70], [300 - PANEL, top - PANEL, -deep + 70 + PANEL]),
    b('Caisson de la scie, montant du milieu', 'bois', [-PANEL / 2, floor, -deep + 70 + PANEL], [PANEL / 2, top - PANEL, -20]),
  ]
}
/** Scie à onglet radiale : 70 cm de large et 80 de profondeur, bras compris, mesurés par l'utilisateur. Le reste de la forme est estimé. */
export const SAW = { width: 700, depth: 800, front: 10, fence: -300 }
const saw = (deep: number): Block[] => {
  const back = SAW.front - SAW.depth
  return [
    ...crate(deep),
    b('Scie, socle', 'noir', [-330, -SAW_BASE, -430], [330, -14, -60]),
    ...both([b('Scie, table', 'alu', [152, -14, -440], [SAW.width / 2, 0, -90])]),
    b('Scie, plateau tournant', 'alu', [-150, -14, -450], [150, 0, -150], 1),
    b('Scie, bras de l’onglet', 'alu', [-45, -14, -152], [45, 0, SAW.front]),
    ...both([b('Scie, guide', 'alu', [45, 0, SAW.fence - 14], [330, 85, SAW.fence])]),
    b('Scie, colonne', 'noir', [-55, -14, -520], [55, 300, -455]),
    b('Scie, bras qui se déplie', 'alu', [-30, 180, back], [30, 230, -520]),
    b('Scie, bras qui se déplie', 'alu', [-30, 240, back], [30, 290, -300]),
    b('Scie, articulation', 'noir', [-34, 170, back], [34, 300, back + 40]),
    b('Scie, protecteur', 'vert', [-22, 165, -330], [22, 330, -70]),
    b('Scie, lame', 'acier', [-1.5, 108, -327], [1.5, 362, -73], 0),
    b('Scie, moteur', 'vert', [22, 190, -260], [190, 290, -160], 0),
    b('Scie, poignée', 'noir', [-20, 300, -90], [20, 330, -5]),
  ]
}
/** Table d'affleureuse : cotes du projet `affleureuse/`, au 29 décembre 2026, recopiées ici. Devant de sa table au ras des plateaux. */
export const ROUTER = { half: 298, arms: 311.5, front: 200, back: -375, height: 398 }
const router = (): Block[] => {
  const z = (v: number) => v - ROUTER.front
  const fence = z(-140) // butée reculée à fond : ce qu'elle laisse libre devant
  return [
    b('Affleureuse, plateau', 'bois', [-298, -20, z(-350)], [298, 0, z(200)]),
    ...both([b('Affleureuse, côté', 'bois', [268, -350, z(-345)], [288, -20, z(180)])]),
    b('Affleureuse, dos', 'bois', [-268, -350, z(-345)], [268, -20, z(-325)]),
    b('Affleureuse, bandeau', 'bois', [-268, -128, z(160)], [268, -20, z(180)]),
    b('Affleureuse, niche de la carte', 'bois', [-80, -260, z(-325)], [220, -40, z(-215)]),
    b('Affleureuse, enrouleur', 'noir', [-252, -262, z(-375)], [-108, -118, z(-345)]),
    b('Affleureuse, moteur', 'vert', [-33, -235, z(-33)], [33, -57, z(33)], 1),
    b('Affleureuse, chariot', 'bois', [-80, -234, z(-60)], [80, -92, z(-50)]),
    b('Affleureuse, arrêt d’urgence', 'rouge', [205, -150, z(180)], [245, -110, z(200)], 2),
    ...both([b('Affleureuse, pied', 'noir', [223, -398, z(115)], [263, -350, z(155)], 1), b('Affleureuse, pied', 'noir', [223, -398, z(-320)], [263, -350, z(-280)], 1)]),
    ...both([b('Affleureuse, butée', 'bois', [40, 1, fence - 95], [311, 21, fence]), b('Affleureuse, face de la butée', 'bois', [30, 21, fence - 10], [311, 90, fence])]),
    b('Affleureuse, carter', 'bois', [-98, 21, fence - 95], [98, 80, fence - 10]),
    ...both([b('Affleureuse, bras de la butée', 'bois', [301.5, -160, fence - 95], [ROUTER.arms, 1, fence - 5])]),
    b('Affleureuse, téléphone', 'noir', [-86, 81, fence - 100], [86, 90, fence - 20]),
    // le vide de chaque côté, bouché 2 mm plus bas pour ne jamais accrocher le bois
    ...both([b('Languette', 'bois', [319, -2 - PANEL, -560], [357, -2, -10]), b('Languette, support', 'bois', [330, floor, -530], [345, -2 - PANEL, -170])]),
  ]
}
/** Perceuse à colonne : toute la forme est estimée. Sa plaque se règle au ras des tables. */
const drill = (): Block[] => [
  b('Perceuse, socle', 'fonte', [-130, floor, -530], [130, floor + 40, -110]),
  b('Perceuse, colonne', 'acier', [-32, floor + 40, -500], [32, 520, -436], 1),
  b('Perceuse, plaque', 'fonte', [-130, -28, -400], [130, 0, -140]),
  b('Perceuse, bras de la plaque', 'fonte', [-50, -90, -510], [50, -28, -330]),
  b('Perceuse, tête', 'bleu', [-95, 270, -530], [95, 480, -150]),
  b('Perceuse, broche', 'acier', [-20, 190, -290], [20, 270, -250], 1),
  b('Perceuse, mandrin', 'noir', [-24, 130, -294], [24, 190, -246], 1),
  b('Perceuse, mèche', 'acier', [-4, 40, -274], [4, 130, -266], 1),
  b('Perceuse, levier', 'noir', [95, 300, -280], [230, 316, -264], 0),
  b('Perceuse, carter des courroies', 'noir', [-110, 480, -560], [110, 560, -130]),
  ...both([b('Table de la perceuse', 'bois', [134, -PANEL, -580], [356, 0, -10]), b('Table de la perceuse, montant', 'bois', [160, floor, -520], [175, -PANEL, -40]), b('Table de la perceuse, montant', 'bois', [330, floor, -520], [345, -PANEL, -170])]),
]
/** Dégauchisseuse : longueur et forme estimées, à mesurer. Ses tables dépassent les plateaux de 3 mm : l'établi soutient la planche, il ne la soulève jamais. */
export const JOINTER = { long: 1000, wide: 260, above: 3 }
const jointer = (): Block[] => {
  const [half, up] = [JOINTER.long / 2, JOINTER.above]
  const [back, front] = [-410, -410 + JOINTER.wide]
  return [
    b('Dégauchisseuse, corps', 'vert', [-250, floor, back - 30], [250, -35, front + 30]),
    b('Dégauchisseuse, table de sortie', 'fonte', [-half, -35, back], [-52, up, front]),
    b('Dégauchisseuse, table d’entrée', 'fonte', [52, -35, back], [half, up - 2, front]),
    b('Dégauchisseuse, porte-fers', 'acier', [-46, -92 + up, back + 5], [46, up, front - 5], 2),
    b('Dégauchisseuse, protecteur', 'rouge', [-60, up + 6, back + 20], [60, up + 18, front + 60]),
    b('Dégauchisseuse, guide', 'alu', [-300, up + 1, back - 25], [300, up + 110, back - 5]),
  ]
}
export const machines = (deep: number): Machine[] => [
  { id: 'scie', label: 'Scie à onglet radiale', centre: true, wide: SAW.width + 10, blocks: saw(deep), info: 'Sans son pied, vissée sur un caisson, rallonges pliées. Largeur et profondeur d’après tes mesures : 70 et 80 cm. Le bras dépasse derrière une table de 60 : elle ne va qu’au centre, où le fond est ouvert. Le reste de la forme, et la hauteur de sa table au-dessus du caisson, sont estimés.' },
  { id: 'affleureuse', label: 'Table d’affleureuse', wide: 2 * ROUTER.arms + 10, blocks: router(), info: 'Aux cotes de son projet, en plus simple. Elle fait 398 mm de haut : elle se pose sur le socle sans rien d’autre, et ses pieds règlent le niveau. Butée dessinée reculée à fond : il reste 34 cm libres devant pour passer du bois.' },
  { id: 'perceuse', label: 'Perceuse à colonne', wide: 340, blocks: drill(), info: 'Forme entièrement estimée. Règle sa plaque au ras des tables. Une petite table en deux moitiés bouche le vide autour. Boulonnée sur son socle : elle est lourde du haut.' },
  { id: 'degauchisseuse', label: 'Dégauchisseuse', wide: JOINTER.long + 20, blocks: jointer(), info: 'Longueur et forme estimées : à mesurer. Entrée à droite, côté garage ; sortie à gauche, 3 m jusqu’au mur. Vérifie que la tienne sort le bois dans ce sens. Elle dépasse les tables de 3 mm : l’établi soutient la planche, il ne la soulève jamais.' },
]
/** Le socle d'une place, avec son taquet et ses molettes. */
export const tray = (l: Layout, bay: { wide: number }): { sheets: [P3, P3][]; stops: [P3, P3][]; knobs: P3[] } => {
  const half = bay.wide / 2
  const back = l.rows.derrière + TRAY.stop
  return {
    sheets: [0, 1].map((i) => [[-half + TRAY.play, l.rest + i * PANEL, back], [half - TRAY.play, l.rest + (i + 1) * PANEL, -TRAY.front]]),
    stops: [-1, 1].map((k) => [[Math.min(k * half, k * (half - THIN)), l.rest, l.rows.derrière], [Math.max(k * half, k * (half - THIN)), l.rest + TRAY.thick, back]]),
    knobs: [-1, 1].map((k) => [k * (half - THIN / 2), l.rest + TRAY.thick, -TRAY.knob]),
  }
}
/** Chariot de transfert : ses coulisses sont à la hauteur de celles de l'établi. Pas encore dans les listes de bois. */
export const cart = (l: Layout, wide: number): Block[] => {
  const [x, near, far] = [wide / 2 - THIN, 30, 610]
  const base = l.floor + 110
  return [
    ...both([b('Chariot, coulisse', 'bois', [x - THIN, l.rest - 64, near], [x, l.rest, far]), ...[near + 10, far - 74].flatMap((z) => [
      b('Chariot, pied', 'bois', [x - THIN, base, z], [x, l.rest - 64, z + 64]),
      b('Chariot, roulette à frein', 'noir', [x - THIN + 14, l.floor, z - 5], [x - 14, l.floor + 90, z + 69], 0),
    ])]),
    b('Chariot, tablette', 'bois', [-x, base - 20, near], [x, base, far]),
  ]
}
/** Ce qui manque à une machine pour tenir dans une place ; 0 : elle rentre. */
export const missing = (m: Machine, wide: number) => Math.max(0, m.wide - wide)
