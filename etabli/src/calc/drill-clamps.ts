import { BATTEN, DRILL_CUT, PANEL, type Layout, type P3 } from './layout.ts'
import { DRILL } from './machines.ts'

/**
 * Brides et guide de la perceuse à colonne, à la demande de l'utilisateur : le blocage d'origine, sur la colonne, n'est pas pratique. Proposé, pas essayé. Repère de la perceuse : x depuis son milieu.
 * Pas de rail en T : le plateau ne fait que 15 mm. À la place, des inserts M8 noyés dans la table, vissés dans les deux traverses qui bordent la semelle, et une tige filetée dedans.
 * `holes` : les inserts, de chaque côté, à `side` du milieu, décalés du milieu des traverses pour éviter le joint des planches ; le premier est celui du guide, les autres ceux des brides. `sunk` : ce qu'ils sont sous le dessus du plateau, à la demande de l'utilisateur, pour ne gêner aucune planche ; `deep` : leur trou, depuis le dessus ; `insert` : son rayon.
 * `arm` : la bride, un bout de lambourde à plat ; `slot` : sa fente, comptée depuis son nez ; `heel` : la cale sous son talon ; `rod` : la tige, dont `grip` dans l'insert ; `nut`, `star` : hauteur et rayon de la molette, à la demande de l'utilisateur, percée de part en part pour que la tige ressorte.
 * `guide` : sa longueur ; `ear`, `wide` : ses deux pattes, derrière ; `run` : leur fente, comptée depuis le dos du guide ; `face` : de la mèche au guide, sur le dessin ; `near`, `far` : les extrêmes.
 * `stud` : l'insert pris par les brides dans l'exemple ; `nose` : où elles appuient ; `plank` : la planche d'exemple.
 */
export const DRILL_CLAMP = {
  side: 183, holes: [-470, -330, -250, -170, -90], deep: 25, sunk: 1, insert: 6,
  arm: 245, slot: [90, 170], hole: 9, heel: 45, rod: 150, grip: 20, nut: 17.3, star: 19,
  guide: 426, ear: 85, wide: 60, run: [18, 70], face: 45, near: 8, far: 52,
  stud: -170, nose: [72, -288], plank: { from: -340, to: 250, wide: 140, thick: 27 },
}
/** Axe de la mèche, en z. */
export const DRILL_AXIS = DRILL.column + DRILL.reach
/** Bois le plus haut que les brides serrent. */
export const CLAMP_MAX = DRILL_CLAMP.rod - DRILL_CLAMP.grip - DRILL_CLAMP.sunk - BATTEN.thin - 1.6 - DRILL_CLAMP.nut
/** Inserts : x et z, dans le repère de l'établi. */
export const clampHoles = (l: Layout): [number, number][] => [-1, 1].flatMap((k) => DRILL_CLAMP.holes.map((z): [number, number] => [l.bays[2].x + k * DRILL_CLAMP.side, z]))
/** Le guide, sa face à `away` derrière la mèche : la plaque entière, puis la lambourde debout dessus. */
export const clampGuide = (away = DRILL_CLAMP.face) => {
  const { guide, ear } = DRILL_CLAMP
  const face = DRILL_AXIS - away
  return {
    face,
    plate: { from: [-guide / 2, 0, face - BATTEN.thin - ear] as P3, to: [guide / 2, PANEL, face] as P3 },
    fence: { from: [-guide / 2, PANEL, face - BATTEN.thin] as P3, to: [guide / 2, PANEL + BATTEN.tall, face] as P3 },
  }
}
/** À couper : lambourdes, et la plaque du guide en MDF. */
export const clampBattens = () => {
  const arm = { what: 'Bride de perceuse', from: [0, 0, 0] as P3, to: [DRILL_CLAMP.arm, BATTEN.thin, BATTEN.tall] as P3 }
  return [arm, { ...arm }, { what: 'Guide de perceuse', ...clampGuide().fence }]
}
export const clampBoards = () => [{ name: 'Guide de perceuse, plaque', long: DRILL_CLAMP.guide, wide: BATTEN.thin + DRILL_CLAMP.ear }]
/** La découpe du plateau, en demi-largeur : les inserts restent dehors. */
export const WINDOW = DRILL_CUT.width / 2 + DRILL_CUT.gap
