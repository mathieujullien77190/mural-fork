// Cotes des pièces du commerce, communes aux projets (mm). Aucune dépendance.

/** Écrou M3 : largeur sur plats, épaisseur. */
export const NUT = { width: 5.5, height: 2.4 } as const
/** NEMA 17 plat : carré, corps, bossage, et axe devant la face. L'axe est pris au plus long : 21 mm sur le plan du vendeur, 25 sur une autre image. */
export const NEMA17 = { size: 42.3, body: 23.3, boss: 2, shaft: 25.2, torque: 170 } as const
/** Poulie GT2 de 16 dents : avance par tour, diamètre, et place depuis le milieu des dents : bout côté mur, bout du moyeu. */
export const PULLEY = { perTurn: 32, radius: 10.14926 / 2, back: 4.5, hub: 9.5, hubRadius: 6.5 } as const
/** Patin long MGN12H. `height` : du bois au dessus du patin. */
export const BLOCK = { width: 27, length: 45.4, body: 10, height: 13, holes: 10 } as const
/** Palier KFL08, cotes de l'annonce. `base` : épaisseur de ses oreilles. */
export const BEARING = { length: 48, width: 27, depth: 12, base: 4, holes: 18 } as const
/** Accouplement de 5 à 8 mm. */
export const COUPLER = { radius: 9.5, length: 25 } as const
/** Écrou anti-jeu de la vis T8 : bride, entraxe de ses deux trous M3, longueur monté sur la vis. */
export const NUT8 = { length: 24, width: 10.5, flange: 3.5, holes: 8.75, radius: 5.2, total: 22 } as const
/** Carte MKS DLC32 V2.1. */
export const BOARD = { width: 90, height: 70 } as const
/**
 * Prises de la carte, relevées sur sa CAO : [x, y] depuis son milieu (mm, y vers le bas). Moteurs : 2B, 2A, 1A, 1B de gauche à droite.
 * `contacts` : la broche du signal, puis la masse juste au-dessus. `servo` : TTL S, puis 5 V et masse de la prise Probe. Jamais TTL V : 12/24 V.
 */
export const SOCKETS = {
  motors: { X: -34.25, Y1: -20.7, Z: 6.4, y: -30.7, step: 2.5 },
  contacts: { Z: 28.95, Y: 35.2, X: 41.45, signal: -18.9, ground: -21.4 },
  servo: [[28.65, -29.6], [22.7, -23.9], [22.7, -21.4]],
  probe: { x: 22.7, signal: -18.9, ground: -21.4 },
  power: [-25.3, 37.2],
} as const
export * from './wiring.ts'
export { bundle, lengthOf, rounded, type Bundle } from './bundle.ts'
/** Scie à onglet Bosch GCM 12 GDL de l'utilisateur. `base` : de ses pieds à son plateau ; `reach` : de la face de son guide au bout de sa poignée d'onglet ; `top` : du plateau au haut de la poignée, tête levée. */
export const MITRE_SAW = { width: 700, depth: 800, reach: 450, blade: 305, base: 95, top: 740 - 95 } as const
