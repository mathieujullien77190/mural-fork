/**
 * Implantation de la découpeuse laser (mm). Source des cotes : la 3D, les coupes, les câbles, les efforts et les contrôles en sortent.
 * Repère : x droite (longueur), y haut, z vers soi. Origine : milieu de la machine, au ras des lames qui portent le bois.
 */
export type Vec = [x: number, y: number, z: number]
/** Boîte : coin bas, coin haut. */
export type Box = [min: Vec, max: Vec]

/** Bois : la plus grande plaque prévue et la plus forte épaisseur. */
export const WOOD = { length: 1600, width: 800, thick: 15 } as const
/** Zone que le laser atteint. */
export const AREA = { x: [-773, 887], z: [-425, 425] } as const

/** Profilé 40 × 80 de la structure, et rail à billes posé dessus. `top` : dessus du profilé ; `z` : axe de chaque rail. */
export const SIDE = { length: 2000, z: 540, top: 12, width: 40, height: 80 } as const
/** Rail HGR15 et chariot HGH15CA, cotes Hiwin : largeur, hauteur, pas et bord des trous ; chariot : largeur, longueur, dessus au-dessus du profilé, dessous, trous au carré de 26. */
export const HGR = { width: 15, height: 15, pitch: 60, end: 40, length: 2000, block: { width: 34, length: 61.4, top: 28, gap: 4.3, holes: 26 } } as const
/** Rail MGN12 et chariot MGN12H : mêmes cotes que la table d'affleureuse. */
export const MGN = { width: 12, height: 8, pitch: 25, end: 12.5, length: 1000, block: { width: 27, length: 45.4, top: 13, gap: 3, holes: 20 } } as const
/** Chariot d'un bout de la poutre : plaque d'alu de 10 mm sur deux chariots à billes. x depuis l'axe de la poutre. */
export const PLATE = { thick: 10, half: 90, z: [470, 572], blocks: [-50, 50] } as const
export const PLATE_BOTTOM = SIDE.top + HGR.block.top
/** Poutre 40 × 80 debout. */
export const BEAM = { bottom: PLATE_BOTTOM + PLATE.thick, height: 80, half: 20, length: 1140 } as const
export const BEAM_TOP = BEAM.bottom + BEAM.height
/** Courses : milieu de la poutre, puis axe du laser le long de la poutre. */
export const TRAVEL = { x: [-865, 795], z: [-425, 425] } as const

/** Moteur NEMA 17 long, STEPPERONLINE 17HS19-2004S1 : carré, corps, bossage, axe, trous, couple tenu (N·mm) sous `amps`. */
export const MOTOR = { size: 42.3, body: 48, boss: 22, bossHeight: 2, shaft: 24, holes: 31, torque: 590, amps: 2, mass: 0.39 } as const
/** Poulie GT2 de 20 dents, courroie de 10 mm : rayon de la ligne moyenne, flasque, moyeu. */
export const PULLEY = { teeth: 20, perTurn: 40, radius: 20 / Math.PI, flange: 8, belt: 10 } as const
/** Poulie de renvoi lisse, courroie de 10 mm, axe de 5 mm : rayon où passe la courroie, flasque, hauteur. */
export const IDLER = { radius: 6.1, flange: 8, high: 12 } as const
/** Moteurs de la poutre : sur les plaques, derrière la poutre. Leur courroie est fixe : ils y grimpent. `spread` et `off` : les deux renvois, depuis l'axe. */
export const DRIVE = { x: -60, z: 497, spread: 22, off: 12, belt: 30 } as const
/** Ligne droite de la courroie des rails. */
export const BELT_Z = DRIVE.z + DRIVE.off + IDLER.radius + 0.7
/** Courroie de la tête : une boucle au-dessus de la poutre. `wing` : dessous et dessus de la cornière du moteur. */
export const HEAD_DRIVE = { z: 545, belt: 140, wing: [150, 156], from: 500, thick: 6 } as const

/** Tête : plaque d'alu sur quatre petits chariots. */
export const HEAD = { x: [33, 41], y: [56, 146], half: 55, rails: [70, 110], blocks: [-28, 28] } as const
/** Plaque du module, qui monte et descend sur quatre molettes : distance fixe entre le laser et le bois. */
export const MOUNT = { thick: 6, half: 55, below: 10, height: 128, knobs: [[-47, 75], [47, 75], [-47, 125], [47, 125]], slot: 26, slots: [17, 67] } as const
/** Module Laser Tree K60. Poids et distance annoncés ; taille ESTIMÉE sur photo, à mesurer. `focus` : du dessous du module au dessus du bois. */
export const MODULE = { width: 76, depth: 90, height: 163, focus: 40, mass: 1.263, optical: 60, volts: 24, amps: 10 } as const
/** Axe du laser, depuis celui de la poutre. */
export const LASER_X = HEAD.x[1] + MOUNT.thick + MODULE.depth / 2

/** Lames d'acier posées debout dans deux peignes de bois. */
export const SLAT = { thick: 2, height: 25, length: 1038, pitch: 50, from: -850, count: 36 } as const
export const COMB = { thick: 10, height: 45, top: 6, piece: 380, count: 5 } as const

/** Capot : dessus des barres du haut, tôle, angle ouvert (degrés), charnière. */
export const LID = { top: 340, sheet: 1.5, open: 65, bar: 20, hinge: -580 } as const
/** Parois : dedans de la tôle de devant et de derrière, et haut de celle de devant. */
export const WALL = { z: 580, x: 1000, front: 36, thick: 1.5 } as const
/** Bac de tôle d'acier sous les lames, posé sur le cadre. */
export const TRAY = { top: -149, thick: 1 } as const
/** Sol, étagère. */
export const FLOOR = -860
export const SHELF = { top: -635, thick: 15, x: [90, 1000], z: [-515, 515] } as const

/** Vérins du capot : bas sur la barre du bout, haut sur le côté du capot, à `along` de la charnière. */
export const STRUT = { x: 968, foot: [40, -160], along: 180, radius: 9, rod: 4, open: 600, stroke: 250, force: 400 } as const

/** Charnière du capot [y, z], et place d'un bout de vérin, capot ouvert de `angle` degrés. */
export const PIVOT = [LID.top + 4, LID.hinge - 2] as const
export const strutHead = (angle: number): [y: number, z: number] => {
  const a = (angle * Math.PI) / 180
  const [y, z] = [10, STRUT.along]
  return [PIVOT[0] + y * Math.cos(a) + z * Math.sin(a), PIVOT[1] + z * Math.cos(a) - y * Math.sin(a)]
}

/** Chaînes porte-câbles, 18 × 50 mm dedans : dehors, pas d'un maillon, rayon au milieu. */
export const CHAIN = { height: 23, width: 63, pitch: 40, radius: 38 } as const
/** Celle de la poutre, contre le fond. `shelf` : dessus de sa tablette ; `fixed` : bout fixe ; `end` : bout mobile depuis la poutre ; `run` : brins sans la boucle. */
export const CHAIN_X = { shelf: 224, z: -527.5, fixed: -95, end: -60, run: 860 } as const
/** Celle de la tête, derrière la poutre. Bout fixe et bout mobile (depuis la tête), le long de z. */
export const CHAIN_Z = { shelf: 134, x: -52.5, fixed: 0, end: 0, run: 460 } as const

/** Contacts de fin de course : lame enfoncée, elle est à cette hauteur au-dessus du dos. */
export const PRESSED = 11.6
/** Conduit de fumée de 150 mm : trou dans le bac. */
export const DUCT = { radius: 75, x: -560, z: -250 } as const
/** Boîte de l'électronique, sur l'étagère, ouverte derrière sa vitre. */
export const CASE = { x: [600, 960], y: [SHELF.top, SHELF.top + 250], z: [340, 505], wall: 10 } as const

/** Un profilé : section, axe, milieu, longueur. `upright` : le grand côté est debout (vertical). */
export interface Bar {
  label: string
  part: string
  size: '40x80' | '40x40' | '20x40' | '20x20'
  axis: 0 | 1 | 2
  at: Vec
  length: number
  group: 'fixe' | 'poutre' | 'capot'
}
const [W, S] = [WALL.z, SIDE.z]
const mid = (a: number, b: number) => (a + b) / 2
export const BARS: Bar[] = [
  ...[S, -S].map((z): Bar => ({ label: z > 0 ? 'Longeron avant' : 'Longeron arrière', part: 'cadre', size: '40x80', axis: 0, at: [0, SIDE.top - 40, z], length: SIDE.length, group: 'fixe' })),
  ...[-980, 980].map((x): Bar => ({ label: x > 0 ? 'Traverse droite' : 'Traverse gauche', part: 'cadre', size: '40x80', axis: 2, at: [x, SIDE.top - 40, 0], length: 2 * S - 40, group: 'fixe' })),
  ...[-980, 980].flatMap((x) => [S, -S].map((z): Bar => ({ label: 'Pied', part: 'pieds', size: '40x40', axis: 1, at: [x, mid(-68, FLOOR + 30), z], length: -68 - FLOOR - 30, group: 'fixe' }))),
  // deux ceintures, dehors des pieds : le bac repose sur celle du haut, l'étagère sur celle du bas
  ...[-170, SHELF.top - SHELF.thick - 20].flatMap((y): Bar[] => [
    ...[W - 10, 10 - W].map((z): Bar => ({ label: 'Ceinture, longueur', part: 'pieds', size: '20x40', axis: 0, at: [0, y, z], length: 2000, group: 'fixe' })),
    ...[-990, 990].map((x): Bar => ({ label: 'Ceinture, largeur', part: 'pieds', size: '20x40', axis: 2, at: [x, y, 0], length: 2 * S - 40, group: 'fixe' })),
  ]),
  ...[-400, 50, 500].map((x): Bar => ({ label: 'Barre sous le bac', part: 'pieds', size: '20x20', axis: 2, at: [x, -160, 0], length: 2 * W - 40, group: 'fixe' })),
  ...[100, 540].map((x): Bar => ({ label: 'Barre sous l’étagère', part: 'pieds', size: '20x20', axis: 2, at: [x, SHELF.top - SHELF.thick - 10, 0], length: 2 * W - 40, group: 'fixe' })),
  // montants du caisson, contre les longerons
  ...[-990, 990].flatMap((x) => [1, -1].map((k): Bar => ({ label: 'Montant du caisson', part: 'caisson', size: '20x20', axis: 1, at: [x, mid(-150, LID.top), k * (W - 10)], length: LID.top + 150, group: 'fixe' }))),
  // au milieu, derrière la tôle : dedans, la poutre et son moteur passent
  ...[-500, 0, 500].map((x): Bar => ({ label: 'Montant arrière', part: 'caisson', size: '20x20', axis: 1, at: [x, mid(-190, LID.top), -W - WALL.thick - 10], length: LID.top + 190, group: 'fixe' })),
  // courts, dedans : ils tiennent la tablette de la grande chaîne
  ...[0, 350, 700].map((x): Bar => ({ label: 'Support de la tablette', part: 'caisson', size: '20x20', axis: 1, at: [x, mid(230, LID.top - 20), 10 - W], length: LID.top - 250, group: 'fixe' })),
  ...[-330, 330].map((x): Bar => ({ label: 'Montant avant', part: 'caisson', size: '20x20', axis: 1, at: [x, mid(TRAY.top, WALL.front - 20), W - 10], length: WALL.front - 20 - TRAY.top, group: 'fixe' })),
  { label: 'Barre avant', part: 'caisson', size: '20x20', axis: 0, at: [0, WALL.front - 10, W - 10], length: 1960, group: 'fixe' },
  { label: 'Barre arrière, sous le capot', part: 'caisson', size: '20x20', axis: 0, at: [0, LID.top - 10, 10 - W], length: 1960, group: 'fixe' },
  ...[-990, 990].flatMap((x): Bar[] => [
    { label: 'Barre du bout, en haut', part: 'caisson', size: '20x20', axis: 2, at: [x, LID.top - 10, 0], length: 2 * W - 40, group: 'fixe' },
    { label: 'Barre du vérin', part: 'caisson', size: '20x20', axis: 2, at: [x, STRUT.foot[0], 0], length: 2 * W - 40, group: 'fixe' },
  ]),
  { label: 'Poutre', part: 'poutre', size: '40x80', axis: 2, at: [0, BEAM.bottom + 40, 0], length: BEAM.length, group: 'poutre' },
  // capot fermé : cadre du dessus, retour de devant
  ...[LID.hinge + 10, W + 14].map((z): Bar => ({ label: 'Capot, longueur', part: 'capot', size: '20x20', axis: 0, at: [0, LID.top + 14, z], length: 2004, group: 'capot' })),
  ...[-992, -330, 330, 992].map((x): Bar => ({ label: 'Capot, travers', part: 'capot', size: '20x20', axis: 2, at: [x, LID.top + 14, 12], length: 2 * W - 16, group: 'capot' })),
  ...[-992, -330, 330, 992].map((x): Bar => ({ label: 'Capot, retour', part: 'capot', size: '20x20', axis: 1, at: [x, mid(WALL.front + 26, LID.top + 4), W + 14], length: LID.top - WALL.front - 22, group: 'capot' })),
  { label: 'Capot, bas du retour', part: 'capot', size: '20x20', axis: 0, at: [0, WALL.front + 16, W + 14], length: 2004, group: 'capot' },
]
/** Place de la poutre et de la tête pour viser un point du bois. */
export const aimAt = (x: number, z: number) => ({ beam: x - LASER_X, head: z })
/** Hauteur du dessous du module pour un bois donné. */
export const moduleBottom = (thick: number) => thick + MODULE.focus
