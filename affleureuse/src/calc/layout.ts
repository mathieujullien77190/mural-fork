// Cotes de la table (mm). Repère : x droite, y vers le haut, z vers soi. Origine : l'axe de la fraise, au ras du plateau.
// Les planches (plates.ts) sont écrites fraise au ras de la table (hauteur 0) et face de la butée sur l'axe (butée 0).

/** Affleureuse Metabo FM 500-6. Seuls la pince, la vitesse, la puissance et le poids viennent de sa fiche : le reste est ESTIMÉ sur photo, à mesurer. */
export const ROUTER = {
  /** Corps là où sa semelle se serre : diamètre du trou du collier. */
  grip: 65,
  gripLength: 75,
  /** Haut du corps, plus large, et longueur totale sans le câble. */
  body: 76,
  length: 163,
  /** Du corps au bout de l'écrou de la pince. */
  collet: 22,
  colletNut: 17,
  shank: 6,
  mass: 1.3,
  rpm: 32000,
  watts: 500,
} as const
/** Longueur de fraise sortie de la pince, sur le dessin. */
export const STICK = 38

/** Épaisseur du contreplaqué : la même partout, choix de l'utilisateur. Plateau en deux couches, collier en quatre. */
export const PLY = 10
export const TABLE = { half: 298, back: -350, front: 200, top: PLY, thick: 2 * PLY, floor: -350 } as const
/** Dehors des côtés (x), du bandeau et de la traverse (z) ; dedans : une épaisseur de moins. */
export const CASE = { side: 288, front: 180 } as const
/** Anneau autour de la fraise : rayon du logement, de l'anneau, de son trou, et du passage sous lui. */
export const INSERT = { seat: 48, disc: 48, hole: 16, through: 38.5, screws: 43 } as const

/** Rail MGN12 et son patin long (MGN12H). `height` : du bois au dessus du patin. */
export const RAIL = { width: 12, height: 8, pitch: 25, end: 12.5 } as const
export const BLOCK = { width: 27, length: 45.4, body: 10, height: 13, holes: 10 } as const
/** Vis trapézoïdale T8 à un filet. `offset` : de son axe à la face du bois qui porte les patins. */
export const SCREW = { radius: 4, lead: 2, length: 250, offset: 14 } as const
/** Palier KFL08. */
export const BEARING = { length: 48, width: 27, depth: 13, holes: 18 } as const
export const COUPLER = { radius: 9.5, length: 25 } as const
/** Écrou anti-jeu : bride, entraxe de ses deux trous M3, longueur monté sur la vis. */
export const NUT8 = { length: 24, width: 10.5, flange: 3.5, holes: 8.75, radius: 5.2, total: 22 } as const
/** Contact du commerce, sur son circuit : hauteur de la lame, entraxe. */
export const SWITCH = { high: 14, holes: 10.25 } as const

/** Hauteur de fraise : course réglable, prise d'origine, position pour changer de fraise (anneau retiré). */
export const LIFT = {
  min: -5,
  max: 55,
  home: -6,
  work: 40,
  rail: { x: 50, top: -38, length: 200 },
  blocks: [-131, -201],
  /** Axe de la vis (z), et ses deux tablettes. */
  z: -74,
  screwBottom: -273,
  bearing: -245,
  motor: -297,
} as const
/** Butée : distance de sa face à l'axe de la fraise. Négative : la fraise rentre en partie dedans. */
export const FENCE = {
  min: -10,
  max: 140,
  home: 141.5,
  /** Reculée d'au moins ça pour changer de fraise : sinon le protecteur est sur son chemin. */
  clear: 90,
  rail: { y: -60, back: -270, length: 300 },
  blocks: [-32, -92],
  /** Axe des vis. */
  x: 287,
  y: -100,
  screwBack: -250,
  bearing: -224,
  motor: -276,
  /** Ouverture de la face devant la fraise : petite, pour bien tenir la planche et aspirer fort. Limite la fraise et la hauteur de coupe quand la fraise entre dans la butée (`solve`). */
  opening: { half: 16, height: 26 },
} as const
/** Téléphone posé à plat sur le carter d'aspiration : Crosscall Core-M6, cotes des revendeurs. Le Stellar-M6 est plus petit (165,8 × 78 × 12,3) et y entre aussi. */
export const PHONE = { length: 172.8, width: 81.5, thick: 13.9, play: 1, felt: 2 } as const
/** Boîte de la carte, derrière la table. */
export const BOARD_AT = { y: -190, z: -355 } as const
