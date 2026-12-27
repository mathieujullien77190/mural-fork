// Cotes des pièces du commerce, communes aux projets (mm). Aucune dépendance.

/** Écrou M3 : largeur sur plats, épaisseur. */
export const NUT = { width: 5.5, height: 2.4 } as const
/** NEMA 17 plat : carré, corps, bossage, et axe devant la face. L'axe est pris au plus long : 21 mm sur le plan du vendeur, 25 sur une autre image. */
export const NEMA17 = { size: 42.3, body: 23.3, boss: 2, shaft: 25.2, torque: 170 } as const
/** Poulie GT2 de 16 dents : avance par tour, diamètre, et place depuis le milieu des dents : bout côté mur, bout du moyeu. */
export const PULLEY = { perTurn: 32, radius: 10.14926 / 2, back: 4.5, hub: 9.5, hubRadius: 6.5 } as const
/** Carte MKS DLC32 V2.1. */
export const BOARD = { width: 90, height: 70 } as const
