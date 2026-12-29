// Cotes de la table (mm). Repère : x droite, y vers le haut, z vers soi. Origine : l'axe de la fraise, au ras du plateau.
// Les planches (plates.ts) sont écrites fraise au ras de la table (hauteur 0) et face de la butée sur l'axe (butée 0).

/**
 * Affleureuse Metabo FM 500-6. De sa notice et de sa plaque : pince, clés, vitesse, puissance, poids, plus grosse fraise.
 * `grip` et `gripLength` : mesurés par l'utilisateur, 205 mm de tour au papier et 82 mm de haut. `body`, `green`, `length`, `straight` : calculés sur sa photo couchée le long d'une règle, perspective corrigée, contrôlés par la règle gravée sur le corps : à 3 mm près, 5 pour la longueur. `collet`, `keys` et `hub` : lus sur deux photos, à 3 mm près (il a compté 30 et 16).
 */
export const ROUTER = {
  /** Corps vert là où sa semelle se serre : diamètre, et hauteur libre. */
  grip: 65.3,
  gripLength: 82,
  /** Tête, plus large, carrée aux coins ronds ; sa partie verte, puis longueur totale sans le câble. */
  body: 81,
  green: 144,
  length: 178,
  /** Du bord au début de l'épaulement ; de `gripLength` jusque-là, une bande à peine plus mince. */
  straight: 97,
  /** Du corps au bout de l'écrou de la pince ; écrou (clé de 19) et axe (clé de 13). */
  collet: 31,
  colletNut: 19,
  /** Partie noire à découvrir pour les clés : du bout gris de la pince au bas du filetage, écrou compris. */
  keys: 20,
  /** Moyeu vert, plus haut que le bord du corps, et sa rondelle : hauteur au-dessus de ce bord, rayon. */
  hub: { rise: 8, radius: 20 },
  spindle: 13,
  /** Câble : il sort en retrait de l'axe, l'interrupteur est de l'autre côté, devant. */
  cordBack: 18,
  /** Plus grosse fraise permise, « Dmax » de sa plaque. */
  maxBit: 25,
  shank: 6,
  mass: 1.3,
  rpm: 32000,
  watts: 500,
} as const
/**
 * Trou du collier et sa fente. Un peu plus grand que le corps, à la demande de l'utilisateur : le serrage rattrape l'écart.
 * Fente fermée, le trou perd fente ÷ π : il tient un corps de 64,4 à 66 mm.
 */
export const COLLAR_HOLE = { diameter: 66, slit: 5 } as const
/** Longueur de fraise sortie de la pince, sur le dessin. */
export const STICK = 38
/** Longueurs sorties que la course accepte. */
export const STICKS = { least: 20, most: 60 } as const

/** Épaisseur du contreplaqué : la même partout, choix de l'utilisateur. Plateau en deux couches, collier en quatre. `plywood` : l'épaisseur mesurée, donnée en option à l'export et aux contrôles ; le site reste à 10. */
export const PLY = (globalThis as { plywood?: number }).plywood ?? 10
export const TABLE = { half: 298, back: -350, front: 200, top: PLY, thick: 2 * PLY, floor: -350 } as const
/** Quatre pieds réglables M8 : `rise`, du bas du caisson à l'établi ; tige, socle et caoutchouc aux cotes de l'annonce. Milieux (x, puis z devant et derrière). `up` : cales remontées d'autant, à la demande de l'utilisateur ; `tenon` : leur largeur encastrée dans la couche de dedans du cadre. */
export const FEET = { rise: 38, least: 31, most: 45, up: 10, tenon: 30, base: 26, radius: 20, total: 85, block: 50, x: 243, z: [135, -300] } as const
/** Dessus de l'établi. */
export const BENCH = TABLE.floor - FEET.rise
/** Dehors des côtés (x), du bandeau et de la traverse (z) ; dedans : une épaisseur de moins. */
export const CASE = { side: 288, front: 180 } as const
/** Anneau autour de la fraise, posé en force, sans vis : rayon du logement, de l'anneau, de son trou, et du passage sous lui. */
export const INSERT = { seat: 48, disc: 48, hole: 16, through: 38.5 } as const

/**
 * Pour les zéros : plaque de métal collée et vissée sous le protecteur, à l'idée de l'utilisateur, jamais pliée ; et foret à métal monté à l'envers, sa queue lisse en haut, à la place de la fraise, son choix, pour régler la butée (diamètre `pin`).
 * `half` : demi-largeur, toute celle de la tablette et de la plaque vendue ; `back` et `edge` : ses deux bords, comptés du devant de la butée. Elle dépasse de la tablette de `out`, à la demande de l'utilisateur : le métal touche la tige, jamais le bois.
 */
export const GAUGE = { plate: 3, half: 75, back: 0, edge: 63, out: 3, pin: 6 } as const

/** Rail MGN12 et son patin long (MGN12H). `height` : du bois au dessus du patin. */
export const RAIL = { width: 12, height: 8, pitch: 25, end: 12.5 } as const
export const BLOCK = { width: 27, length: 45.4, body: 10, height: 13, holes: 10 } as const
/** Vis trapézoïdale T8 à un filet. `offset` : de son axe à la face du bois qui porte les patins. */
export const SCREW = { radius: 4, lead: 2, length: 250, offset: 14 } as const
/** Palier KFL08, cotes de l'annonce. `base` : épaisseur de ses oreilles. */
export const BEARING = { length: 48, width: 27, depth: 12, base: 4, holes: 18 } as const
export const COUPLER = { radius: 9.5, length: 25 } as const
/** Écrou anti-jeu : bride, entraxe de ses deux trous M3, longueur monté sur la vis. */
export const NUT8 = { length: 24, width: 10.5, flange: 3.5, holes: 8.75, radius: 5.2, total: 22 } as const
/** Contact du commerce, sur son circuit : hauteur de la lame, entraxe. */
export const SWITCH = { high: 14, holes: 10.05 } as const

/**
 * Hauteur de fraise : course réglable, prise d'origine, position pour changer de fraise (anneau retiré).
 * Plus longue que le besoin, à la demande de l'utilisateur : la fraise peut dépasser de 20 à 60 mm de sa pince (`STICKS`), et les cotes de l'affleureuse ne sont pas toutes mesurées.
 */
export const LIFT = {
  min: -30,
  max: 65,
  home: -31,
  work: 40,
  /** Anneau en place : plus haut, le moyeu de l'affleureuse, plus large que son trou, le pousserait dehors. */
  ring: 45,
  rail: { x: 50, top: -38, length: 300 },
  blocks: [-141, -211],
  /** Bas de la plaque du chariot : c'est lui qui appuie sur le contact. */
  foot: -234,
  /** Axe de la vis (z), et ses deux tablettes. */
  z: -74,
  screwBottom: -273,
  bearing: -245,
  motor: -297,
} as const
/** Butée : distance de sa face à l'axe de la fraise. Négative : la fraise rentre en partie dedans. */
export const FENCE = {
  /** Demande de l'utilisateur, pour les grosses fraises. */
  min: -20,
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
/** Téléphone posé à plat sur le carter d'aspiration : Crosscall Core-M6, cotes des revendeurs. Cadre à sa taille exacte, sans jeu ni feutrine, à la demande de l'utilisateur. */
export const PHONE = { length: 172.8, width: 81.5, thick: 13.9 } as const
/** Partie allumée de son écran, estimée. */
export const SCREEN = { width: PHONE.length - 26, height: PHONE.width - 12 } as const
/**
 * Niche dans le dos du caisson, fermée par un couvercle au ras : la carte à gauche, le 230 V à droite. Ses parois en `left` et `wall` (x) sont les deux grandes joues, qui portent aussi le module de la hauteur : les garder à égale distance de l'axe.
 * Mesures dedans ; `back` : face du fond, qui porte la carte et la multiprise ; `deep` : bout des parois ; `lip` : feuillure où se pose le couvercle.
 */
export const NICHE = { left: -70, wall: 70, right: 210, low: -250, high: -50, back: -235, deep: -215, lip: 12 } as const
/** Carte : sur des entretoises de 10 mm, composants vers l'arrière. */
export const BOARD_AT = { y: -190, z: NICHE.back - 10 } as const
