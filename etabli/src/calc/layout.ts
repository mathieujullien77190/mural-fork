import { BENCH } from '#affleureuse/sizes'
/** Source des cotes. Repère (mm) : x droite, y haut, z vers soi. Origine : milieu de la place du centre, au ras des tables, au bord de devant. */
export type P3 = [x: number, y: number, z: number]
export interface Piece {
  /** Repère écrit sur le chevron, comme sur la table pour la scie : V debout, H couché, P sous un plateau, C coulisse, K cale. Vide pour du contreplaqué. */
  mark: string
  part: 'poteaux' | 'poutres' | 'coulisses' | 'traverses' | 'plateaux' | 'fond' | 'cales' | 'bandes'
  /** Même nom : même pièce. */
  name: string
  from: P3
  to: P3
  /** Encoche dans le bas d'un fond, d'un x à l'autre, jusqu'à la hauteur `up`. */
  bite?: { from: number; to: number; up: number }
  /** Entaille dans le dessus d'une poutre, d'un x à l'autre, ou d'un z à l'autre (`axis` 2), jusqu'à la hauteur `down`. */
  notch?: { from: number; to: number; down: number; axis?: 2 }
  /** Plateau : fenêtre de la perceuse, de `back` à `front`, du bois tout autour. */
  hole?: { from: number; to: number; back: number; front: number }
}
/** Les quatre vis d'une bande : x et z. */
export const bandScrews = (p: Piece): [number, number][] => [p.from[0] + BAND.edge, p.to[0] - BAND.edge].flatMap((x) => [p.from[2] + BAND.edge, p.to[2] - BAND.edge].map((z): [number, number] => [x, z]))
/** Ce qui reste d'une pièce autour de son encoche : une boîte, ou trois. */
export const solidsOf = (p: Piece): Piece[] => {
  if (p.hole) {
    const { from, to, back, front } = p.hole
    return [
      { ...p, to: [from, p.to[1], p.to[2]] },
      { ...p, from: [to, p.from[1], p.from[2]] },
      { ...p, from: [from, p.from[1], front], to: [to, p.to[1], p.to[2]] },
      { ...p, from: [from, p.from[1], p.from[2]], to: [to, p.to[1], back] },
    ]
  }
  if (p.notch) {
    const { from, to, down, axis = 0 } = p.notch
    const at = (v: P3, n: number) => v.map((w, i) => (i === axis ? n : w)) as P3
    return [{ ...p, to: at(p.to, from) }, { ...p, from: at(p.from, to) }, { ...p, from: at(p.from, from), to: at([p.to[0], down, p.to[2]], to) }]
  }
  if (!p.bite) return [p]
  const { from, to, up } = p.bite
  return [{ ...p, to: [from, p.to[1], p.to[2]] }, { ...p, from: [to, p.from[1], p.from[2]] }, { ...p, from: [from, up, p.from[2]], to: [to, p.to[1], p.to[2]] }]
}
const FAMILY: Record<Piece['part'], string> = { poteaux: 'V', poutres: 'H', coulisses: 'C', traverses: 'P', plateaux: '', fond: '', cales: 'K', bandes: '' }
export interface Bolt {
  use: 'Châssis' | 'Niveau'
  length: number
  /** Sous la tête, puis vers le bout. */
  at: P3
  dir: P3
  /** Du dessous de la tête à l'écrou ; pour un réglage, au bois qui est taraudé. */
  grip: number
  /** Ce qui dépasse avant `at`. */
  over: number
  /** Profondeur du logement de l'écrou, à chaque bout ; 0 : posé sur le bois. */
  sunk: number
  through: [Piece, Piece]
}
export interface Settings {
  /** Du sol au plateau : la hauteur de la scie à onglet de l'utilisateur, sur son pied. */
  height: number
  /** Profondeur des plateaux. */
  depth: number
  /** Largeur de la place du centre. */
  bay: number
}
/** Tout est fixe, sans curseur, à la demande de l'utilisateur : hauteur de 97 (pieds à mi-course, avant la pente du sol), profondeur de 60, place du centre de 72. Place : sa scie fait 70 cm de large, avec 1 cm de chaque côté. */
/** Jour entre les plateaux, profonds de 600, et le fond, à la demande de l'utilisateur : sans lui, un plateau incliné appuie sur le fond. `depth` va du bord devant à la face du fond, jour compris. */
export const BACK_GAP = 2
/**
 * Sol du garage, mesuré au laser par l'utilisateur le 31 décembre 2026 : du mur de gauche, et du trait au sol, en mm. Il descend vers la droite, vers la porte du garage. Mesuré à environ 50 cm du mur ; il garde ces chiffres : le réglage des pieds suffira.
 * À 3650, il a lu 92 : un trou, ignoré à sa demande. Le dernier point, au bout de droite, n'est pas mesuré : prolongé à la pente moyenne.
 * Les tables restent de niveau : ce sont les poteaux qui changent de longueur, à sa demande. `lower` : ce que l'établi descend du côté haut, pour que H8 arrive pile au bas de V1, à sa demande.
 */
export const SOIL = { at: [[120, 50], [1005, 60], [1780, 70], [2850, 80], [4180, 88], [4880, 93], [5550, 99]], lower: 35 }
export const START: Settings = { height: 970, depth: 600 + BACK_GAP, bay: 846 }

/** Du milieu de la place du centre au mur, à gauche, puis au bout de droite, demandes de l'utilisateur : la sortie de la raboteuse a 3 m. `gap` : vide contre le mur, dont `trim`, ce que la table du bout a perdu, à sa demande : il n'y reste que la place des bacs et de leurs guides. */
export const ROOM = { wall: 3200, right: 2379, gap: 91, trim: 81 }
/** Deuxième place, celle où l'affleureuse reste montée, à sa demande : juste sa largeur, vis comprises (`ROUTER.arms`), et 5 mm de chaque côté (`play`), à sa demande ; et la table au bout, à droite, celle du tiroir de droite, élargie d'autant à sa demande. */
export const SECOND = { bay: 640, play: 5, table: 610 + 2 * 58 }
/** Du dos des poteaux au mur, à la demande de l'utilisateur : les câbles y passent, et une attache à clouer fait 14 mm d'épaisseur (`TIE_DEEP`), lu sur son dessin. */
export const WALL_GAP = 15
export const TIE_DEEP = 14
/** L'affleureuse s'arrête à tant du dos des poteaux : c'est elle qui fixe l'alignement de sa butée, pas le mur. */
export const ROUTER_GAP = 10
/** Encoche dans le bas du fond, derrière l'affleureuse, pour la reculer jusqu'au mur, à la demande de l'utilisateur : d'un poteau à l'autre, jusqu'à tant au-dessus des tables. */
export const ROUTER_BITE = 10
/** Entre les poteaux du milieu, à gauche : la perceuse à colonne y est fixe, à sa demande. */
export const THIRD = { bay: 720 }
/** Plateau de gauche, à sa demande : deux planches, la première entière (`board`), avec une découpe juste à la taille de la semelle de la perceuse, mesurée par lui : 330 × 350 × 30. `gap` : jour autour ; `back` : derrière de la semelle, avancée de 3 cm à sa demande, avec 6 cm de plateau derrière elle ; pas plus, sinon la colonne barre la planche large qui sort de la dégauchisseuse. */
export const DRILL_CUT = { board: 1600, width: 330, depth: 350, base: 30, back: -535, gap: 1 }

/** Lampes à col de cygne et pince à ressort, demande de l'utilisateur : une par machine, pincées en haut du fond. Jamais un étau de bureau : sa vis est dans l'axe du mât, qui partirait à plat sur un panneau debout. `neck` : longueur du col, sur sa fiche ; `rise`, `reach` : jusqu'où il monte et avance, sur le dessin ; `ring` : rayon de la tête ; `clamp` : ce que les mors descendent ; `front` : ce que la pince dépasse devant ; `cable` : de la pince à l'adaptateur. Tête et pince estimées sur photo. */
export const LAMP = { neck: 700, rise: 430, reach: 340, ring: 52, clamp: 35, front: 30, cable: 1500 }

/**
 * Son laser, Sculpfun E1 Pro 21 W, fermé : rangé sous la table du bout, au-dessus de la CNC, poussé à gauche pour laisser à sa droite la place du tuyau à main enroulé, ou posé dessus, à sa demande. Tailles mesurées par l'utilisateur, sans le bouton du côté ni les prises de derrière ; hauteur : 21 cm mesurés, 21,5 gardés à sa demande.
 * `front` : du bord des tables à lui ; `side` : du poteau de gauche à lui, rangé, 1 cm à droite de la poutre haute de côté, qui descend plus bas que son capot ; `kg` : poids de la fiche, carton compris.
 */
export const LASER = { width: 590, depth: 500, height: 215, front: 20, side: 68, kg: 18 }
/** Sa CNC à fraise, FoxAlien Masuter 4040, rangée tout en bas, sous le laser, à sa demande : sans boîte autour, elle est plus facile à sortir de là. Tailles et poids de la fiche du vendeur. `front` : du bord des tables à elle, rangée ; posée dessus, elle est au ras du bord et à 2 mm du fond, sans dépasser, à sa demande ; `gap` : d'elle à la planche du laser. */
export const MILL = { width: 670, depth: 600, height: 300, front: 20, gap: 12, kg: 11.3 }

/** Raboteuse rangée à droite, quand la scie est au centre, sur son cadre tourné d'un quart de tour, à sa demande. `z` : son milieu ; `half` : la moitié de ce qu'elle prend d'avant en arrière, elle dépasse donc un peu devant, accepté ; `guide` : épaisseur des deux lambourdes qui la guident, rabotées : elles touchent son cadre, sans jeu, à sa demande ; `shift` : de l'arrière de son cadre au milieu ; `screws` : leurs vis, depuis le devant ; `pull` : ce dont elle avance pour sortir en entier, dans la vue ; `top` : dessus des poutres basses où elle pose, le plus haut possible, à sa demande : son capot passe 1 cm sous les poutres hautes de côté, manivelle démontée ou retournée, pas comptée, à sa demande. */
export const STORE = { z: -312, half: 321, top: -856, guide: 32.5, shift: -292.5, screws: [110, 300, 540], pull: 700 }

/** Aspirateur Kärcher WD 6 P S ou WD 7, sous la table à droite de la scie, à la demande de l'utilisateur : tailles de la fiche Kärcher, posé au sol sur ses roulettes. `front` : du bord des tables à lui. */
export const VACUUM = { width: 382, depth: 418, height: 693, front: 40, watts: 1300 }

/**
 * Deux bacs Euronorm de 60 L, choisis par l'utilisateur, en bas, sous la deuxième table de gauche, et un plus bas (`low`, 40 L) sous l'affleureuse, entre les coulisses, où les poutres basses passent trop haut pour un grand : côte à côte, petit côté devant. `front` : du bord des tables à eux ; `foot` : largeur du bas, là où il touche ses guides, plus étroit que le rebord : **estimée**, absente de la fiche. `gap` : entre les deux rebords ; entre les pieds, il reste la place d'un seul guide de 34, à sa demande ;
 * `out` : ce qu'il sort en restant posé, un peu moins de la moitié ; `load` : ce que chacun porte au plus, sur sa fiche (kg).
 */
export const BIN = { long: 600, wide: 400, foot: 376, high: 320, low: 200, front: 15, gap: 12, out: 270, load: 20 }
/**
 * Caisse à copeaux sous la scie, à l'idée de l'utilisateur, à la place du bac de peinture : MDF de 15, posée et vissée sur les deux poutres du centre, sans rail ni guide, à la demande de l'utilisateur : elle ne bouge plus. `front` : du bord des tables à elle, sans sa plaque ni ses vis papillon, qui ne dépassent pas ; `shift` : décalage, négatif à gauche : pour un bac plus large, il garde à droite la place de tirer les deux tuyaux ; `load` : caisse et copeaux (kg), estimé. À la taille du bac Euronorm de 60 L (`TUB.size`), glissé dedans par-devant, à la demande de l'utilisateur.
 */
export const SEPARATOR = { wide: 434, shift: -15, deep: 620, high: 446, front: 34, load: 45 }
/** Profondeur des planches de MDF sous les tables, ronde à la demande de l'utilisateur : une coupe de moins. */
export const DECK = 600
/** Un étage en MDF sous la perceuse, pour ses outils dans leur boîte, empilées (`tools.ts`), et un tiroir au-dessus, à la demande de l'utilisateur. `load` : ce que l'étage porte, supposé ; `lip` : hauteur de la baguette de MDF collée au bord de derrière, à sa demande, pour que rien ne tombe. */
export const RACK = { load: 30, lip: 20 }

/**
 * Un tiroir au-dessus de chaque paire de bacs, et un sous la table de droite, au-dessus de son bac, sans poignée comme les autres, à la demande de l'utilisateur ; chacun s'ouvre en entier : coulisses à billes à sortie totale, une paire par tiroir. Tout en contreplaqué de 15.
 * Une seule épaisseur devant, à sa demande : la façade ferme la caisse.
 * `slide` : la coulisse, cotes de sa fiche ; `y` : du sol au bas de la façade ; `face` : sa hauteur ; `mid` : du bas de la caisse au milieu des coulisses ; `cheek` : hauteur des joues, juste sous les poutres de côté, qui laissent libres, dessous, les écrous des coulisses de la place ; `side` : hauteur de la caisse ; `lift` : son bas au-dessus de celui de la façade ;
 * `gap` : jour entre la façade et chaque poteau : elle est entre eux, à fleur de leur devant, à sa demande ; `load` : charge conseillée (kg), sous les 45 annoncés pour la paire, tiroir compris.
 */
export const DRAWER = { slide: { long: 550, high: 45, thick: 12.7 }, y: 580, face: 155, cheek: 47, side: 140, mid: 118.5, lift: 15, rib: { thick: 10, wide: 40 }, gap: 2, load: 30 }
/** Tiroir à outils sous la perceuse, à la demande de l'utilisateur, pour clés, cutters et pinces : il monte jusque sous la poutre de niveau, à sa demande, depuis que l'arrivée de tuyau n'y passe plus. Coulisses à la hauteur de celles de l'autre. */
export const THIN_DRAWER = { y: 635, face: 155, side: 137, mid: 63.5, load: 15 }

/**
 * Lambourdes de sapin de 38 × 63 dégauchies, choix de l'utilisateur, pour tout ce qui était en tasseau : caissons des machines, rails, guides et butées des bacs. Collées, deux vis par croisement :
 * `screw` à plat, `long` à travers la largeur.
 */
export const BATTEN = { thin: 34, tall: 58, raw: [38, 63], screw: 60, long: 100 }

/**
 * Renforts sous les plateaux, demande de l'utilisateur : trois lambourdes debout entre deux traverses, en travers, collées sous le contreplaqué. `rows` : leur milieu, depuis le devant ;
 * `shift` : une rangée sur deux décalée, pour pouvoir visser à travers la traverse dans leur bout ; `drill` : la dernière rangée, de chaque côté de la perceuse, pour laisser passer la vis de son renfort.
 */
/** Les deux renforts qui portent la perceuse : les mêmes que sous les plateaux, mais couchés, à sa demande, pour ne pas dépasser sous les traverses ; 15 mm plus bas, pour que sa semelle arrive au ras. */
export const DRILL_BED = 'Renfort sous la perceuse'
/** Chevron d'appui, `src/calc/props.ts`. `back`, `out` : du bout de derrière au bout de devant, le bord des tables à 0 ; `hold` : ce qui appuie sous la planche du dessus, derrière ; `sink` : ce qu'il entre dans les poutres de niveau, un tiers de leur hauteur, à la demande de l'utilisateur ; `play` : le jeu à gauche, à droite et dessus, à sa demande ; `perch` : le milieu du support où ils se rangent ; `bar` : la largeur des rehausseurs, à la demande de l'utilisateur ; `risers` : leurs milieux ; `beside` : du milieu du chevron à celui de la traverse de chaque côté, à la place d'une seule au milieu. */
export const PROP = { back: -583, out: 1000, hold: 40, sink: 21, play: 0.5, bar: 600, risers: [600, 960], beside: 94, perch: -310 }
export const STAY = { rows: [85, 280, 490], shift: 45, drill: 450 }

/** Contreplaqué des plateaux et chevrons dégauchis : les mêmes que la table pour la scie, à la demande de l'utilisateur. */
export const PANEL = 15
export const [THIN, TALL] = [58, 64]
/** Hauteur d'un pied, à mi-course, demande de l'utilisateur : ceux proposés (83 mm en tout, contre-écrou compris) vont d'environ 42 à 60 mm, donc 9 mm de chaque côté. */
export const FOOT_RANGE = [42, 60]
export const FOOT = (FOOT_RANGE[0] + FOOT_RANGE[1]) / 2
/** Entre poutre et traverse : la place de l'écrou frein et du contre-écrou, et la course du réglage. */
export const PLAY = 25
export const LOCKNUT = 8
/** Boulons du châssis tout faits, à la demande de l'utilisateur, au lieu de tiges à couper : M8 × 100, tête hexagonale (DIN 931), dont le bout seul est fileté. `head` : hauteur de tête. Le logement, plus profond, permet une seule longueur pour les deux épaisseurs de croisement. */
export const BOLT = { length: 100, head: 5.3, thread: 22 }
export const POCKET = { radius: 10, depth: 17 }
/** Cales de la planche devant l'affleureuse : un bout de chevron, tenu contre la traverse voisine par deux boulons, les mêmes que ceux du châssis, à la demande de l'utilisateur. `long` : longueur de la cale ; `at` : les boulons, du bord des tables. */
/** Bande de contreplaqué sous le bord de devant des plateaux, tout du long, entre les traverses, à la demande de l'utilisateur : les serre-joints appuient dessus, pas sur le plateau. Vissée sans colle, pour la changer, têtes à fleur. `screw` : jamais plus longue, elle percerait la table ; `edge` : des bords à ses vis. */
export const BAND = { deep: 64, screw: 25, edge: 15 }
export const WEDGE = { long: 80, at: [-20, -60] }
/** Trous des réglages de niveau : à travers la poutre, puis sous la traverse ou la glissière, pour l'insert et le bout de la tige. `insert` : diamètre estimé, selon la notice de l'insert reçu. */
export const LEVEL_HOLE = { beam: 8.5, insert: 10, deep: 38 }
/** Creux de la clé au début d'un insert, sans filet : estimé, à mesurer sur ceux reçus. */
export const KEY = 10
/** Vis de réglage toute faite, à la demande de l'utilisateur, au lieu d'une tige à couper : M8 × 120, tête hexagonale, filetée jusqu'à la tête (DIN 933) ; une DIN 931, filetée au bout seulement, n'irait pas : l'écrou frein est au milieu. */
export const LEVEL_ROD = 120
export const NUT = 6.8
export const WASHER = 1.6
/** Prise mini dans un filet. */
export const BITE = 8
/** Les deux trous d'un croisement, depuis son centre : de côté, puis vers le haut. */
export const PAIR: Record<'largeur' | 'profondeur', [side: number, up: number][]> = { largeur: [[-15, 0], [15, 0]], profondeur: [[0, -18], [0, 18]] }
/** Ses deux boulons sont côte à côte : du côté haut du sol, la tige du pied monte dans le poteau, entre eux. */
export const LOW_SIDE = 'Poutre basse de côté'
/** Retrait des poteaux devant, pour les pieds et les serre-joints. Derrière, ils sont hors des tables et montent d'un seul tenant jusqu'en haut du fond, à la demande de l'utilisateur : le fond se pose contre eux. */
const INSET = { front: 20, back: -PANEL - TALL }
/** Réglages de derrière : décalés vers soi dans leur poutre, pour rester loin du bout de la traverse sans toucher le logement d'un écrou. */
const LEVEL_SHIFT = 8
/**
 * Fond plat et vertical derrière les tables, demande de l'utilisateur : les planches s'y calent, les prises sont dessus. `below` : sous le ras des tables, pour ne laisser aucun jour quand
 * elles se règlent. Rien ne dépasse derrière les poteaux, à sa demande : l'étagère est dessus, et une bande debout sur son bord arrière, de chaque côté du centre, dépasse le fond de `over`, parce que son mur n'est pas droit . Ouvert derrière la place du centre.
 */
export const BACK = { height: 398, below: 60, over: 40 }
/** Fond en MDF, choix de l'utilisateur : un panneau de son magasin refendu en deux bandes, avec une lame de 3 mm. Même épaisseur que le contreplaqué. */
export const MDF = { length: 1600, width: 800, price: 23.99 }
/** Trait de scie dans les panneaux, donné par l'utilisateur. */
export const KERF = 3
/**
 * Étagère derrière le haut du fond, demande de l'utilisateur : posée sur les poteaux, raccourcis pour elle. `lip` : ce que le fond dépasse au-dessus d'elle, le bord où se pincent les lampes ;
 * `piece` : longueur de ses morceaux au plus, à sa demande ; ses joints tombent au milieu d'un poteau, ceux de sa bande arrière ailleurs. `depth` : sa profondeur, celle des poteaux, jamais plus, à sa demande ; `load` : charge conseillée (kg par mètre).
 */
export const SHELF = { lip: 55, depth: TALL, load: 10, piece: 1600 }
/**
 * Équerre Dexter de 40 cm, choix de l'utilisateur, rangée sur l'étagère, entre le fond et la plaque arrière : lame sur le chant, talon vers le haut. La fiche ne donne que les 40 cm ; le reste est estimé sur sa photo.
 * `x` : son bout gauche sur l'établi ; `wide` : largeur de la lame et du talon ; `heel` : longueur du talon ; `thick` : son épaisseur ; `blade` : celle de la lame.
 */
export const SQUARE = { x: 560, long: 400, wide: 36, heel: 150, thick: 14, blade: 1 }
/** Règle Dexter de 1 m en acier, son choix, rangée pareil, tout à droite, demande de l'utilisateur : `over`, ce qui dépasse du bout de l'établi, pour l'attraper. Largeur estimée sur la photo (son emballage fait 4 cm), épaisseur d'après son poids. */
export const RULER = { long: 1000, wide: 32, thick: 1, over: 50 }
/** Ses choix chez Leroy Merlin, debout dans la même fente, à sa demande. `x` : leur milieu. Mètre Dexter de 5 m : taille de son emballage. Télémètre Dexter de 20 m : hauteur et largeur de sa fiche, épaisseur estimée sur la photo. */
export const TAPE = { x: -825, long: 70, high: 70, thick: 40 }
export const RANGE = { x: -750, long: 43, high: 111, thick: 27 }
/** Haut des poteaux du fond, dessous de l'étagère. */
export const BACK_POST = BACK.height - BACK.below - SHELF.lip - PANEL
/**
 * Prises et interrupteur général, en saillie, devant, sous le bord des plateaux, à la demande de l'utilisateur : le fond reste lisse. Tous regardent vers l'avant, le dos vissé sur le premier renfort. Taille de la prise Lexman Surface, sur sa fiche.
 * `size` et `deep` : une boîte ; `gap` : entre deux boîtes côte à côte ; `lane` : hauteur du câble dans son trou, au milieu du renfort (`hole`, son rayon) ; `under` : sous les autres renforts, à sa demande ; `side`, `high` : le milieu de celle de droite, sur sa planchette, à la hauteur de l'arrivée de tuyau d'à côté, à sa demande ; `low` : son câble, contre le dessous des poutres de niveau.
 */
export const SOCKETS = { size: 70, deep: 39, gap: 10, lane: -44, hole: 8, under: -80, side: 2212, high: -194, low: -175 }
/** Interrupteur général, bipolaire, en saillie comme les prises, à la demande de l'utilisateur : Schneider Mureva Styl MUR35033, taille de sa fiche technique. */
export const MASTER = { size: 76, deep: 64 }
/** Extincteur, à la demande de l'utilisateur, à droite de la raboteuse rangée : pendu dehors, sur le côté de V15. Lifebox à poudre de 2 kg, hauteur, diamètre et poids de sa fiche ; `top` : sa poignée, sous les tables ; `gap` : son support, pas décrit sur la fiche, supposé. */
export const EXTINGUISHER = { high: 360, radius: 55, top: -230, gap: 12, kg: 2.9 }
/** Le laser ou la CNC, posé sur la table : décalé vers la droite, pour laisser la place de la fiche. */
export const OUT = 200

/**
 * Dessous d'une machine : rien en contreplaqué, à la demande de l'utilisateur. `thick` : épaisseur des traverses sous l'affleureuse, posées sur les glissières. `drop` : du dessus des tables au dessus de ces traverses, la hauteur de la table d'affleureuse. `play` : de chaque côté, jusqu'aux poteaux, à la demande de l'utilisateur. `level` : réglages de la glissière, du bord de devant et de celui de derrière des tables. `screws` : ses vis à bois, à tête noyée, deux par côté, du bord de devant ; pas de
 * grosse vis ni de molette, à la demande de l'utilisateur. Elles seules retiennent le cadre.
 * `double` : boulons de la deuxième coulisse du centre, contre la première, trois à la demande de l'utilisateur, pour qu'elle ne bouge pas, ceux des bouts à 90 mm du bout, pour que le gabarit y bute : la place s'ouvre à la largeur des rallonges de la raboteuse, et les cadres restent étroits ; `centre` : du dessus des tables à celui des glissières du centre, plus hautes, à sa demande : sous la scie et la raboteuse, deux lambourdes l'une sur l'autre, pas plus.
 */
export const TRAY = { thick: 2 * PANEL, centre: 211, drop: -BENCH, play: 10, double: [-110, -350, -591], screws: [100, 300, 440], level: { front: 175, back: 100 } }

export const layout = (s: Settings) => {
  const pieces: Piece[] = []
  const bolts: Bolt[] = []
  const counts = new Map<string, number>()
  const add = (part: Piece['part'], name: string, from: P3, to: P3): Piece => {
    const family = FAMILY[part]
    const n = (counts.get(family) ?? 0) + 1
    counts.set(family, n)
    const p: Piece = { mark: family && `${family}${n}`, part, name, from, to }
    pieces.push(p)
    return p
  }
  const floor = -s.height
  const top = -PANEL - TALL - PLAY // dessus des poteaux et des poutres de niveau
  const half = s.bay / 2
  const [left, right] = [-ROOM.wall + ROOM.gap, ROOM.right]
  const second: [number, number] = [right - SECOND.table - SECOND.bay, right - SECOND.table]
  const mid = (left - ROOM.trim - half) / 2
  const third: [number, number] = [mid - THIRD.bay / 2, mid + THIRD.bay / 2]
  /** Le sol à cet endroit, en pente ; `floor`, lui, est à plat, et ne sert qu'à placer les poutres et les tiroirs. */
  const ground = (x: number): number => {
    const { at, lower } = SOIL
    const d = Math.min(at[at.length - 1][0], Math.max(at[0][0], x + ROOM.wall))
    const n = Math.max(1, at.findIndex(([a]) => a >= d))
    const [[a, low], [b, high]] = [at[n - 1], at[n]]
    return -(s.height - lower) - (low + ((high - low) * (d - a)) / (b - a) - at[0][1])
  }
  const Z = { devant: -INSET.front - TALL, derrière: -s.depth + INSET.back }
  type Row = keyof typeof Z

  /** Poteaux, deux par deux. `side` : le côté où se posent les poutres en profondeur ; `bay` : le côté d'une place, où se pose une coulisse. */
  interface Column { x: number; posts: Record<Row, Piece>; side: 1 | -1; bay: 1 | -1 | 0 }
  const column = (x: number, side: 1 | -1, bay: Column['bay'] = 0): Column => {
    const post = (name: string, z: number, up: number) => add('poteaux', name, [x, Math.round(ground(x + THIN / 2)) + FOOT, z], [x + THIN, up, z + TALL])
    return { x, posts: { devant: post('Poteau de devant', Z.devant, top), derrière: post('Poteau du fond', Z.derrière, BACK_POST) }, side, bay }
  }
  const far = [column(left, 1), column(third[0] - THIN, -1)]
  const close = [column(third[1], 1), column(-half - THIN, -1, 1)]
  const middle = [column(half, 1, -1), column(second[0] - THIN, -1, 1)]
  const end = [column(second[1], 1, -1), column(right - THIN, -1)]
  const wings = [
    { name: 'gauche', cols: [...far, ...close], from: left, to: -half },
    { name: 'milieu', cols: middle, from: half, to: second[0] },
    { name: 'droite', cols: end, from: second[1], to: right },
  ]

  const crossings: { beam: Piece; post: Piece }[] = []
  const bolt = (beam: Piece, post: Piece) => {
    const axis = beam.to[0] - beam.from[0] > beam.to[2] - beam.from[2] ? 2 : 0
    const across = axis === 2 ? 0 : 2
    crossings.push({ beam, post })
    const outer = beam.from[axis] >= post.to[axis] ? 1 : -1
    for (const [side, up] of PAIR[axis === 2 || beam.name === LOW_SIDE ? 'largeur' : 'profondeur']) {
      const at: P3 = [0, (beam.from[1] + beam.to[1]) / 2 + up, 0]
      at[axis] = (outer > 0 ? beam.to[axis] : beam.from[axis]) - outer * POCKET.depth
      at[across] = (post.from[across] + post.to[across]) / 2 + side
      const dir: P3 = [0, 0, 0]
      dir[axis] = -outer
      const grip = THIN + post.to[axis] - post.from[axis] - 2 * POCKET.depth
      bolts.push({ use: 'Châssis', length: BOLT.length, grip, over: WASHER, sunk: POCKET.depth, at, dir, through: [beam, post] })
    }
  }
  /** Poutre de gauche à droite, en dedans d'un rang de poteaux. */
  const beamX = (name: string, y: number, row: Row, cols: Column[]) => {
    const z = row === 'devant' ? Z.devant - THIN : Z.derrière + TALL
    const b = add('poutres', name, [cols[0].x, y - TALL, z], [cols[cols.length - 1].x + THIN, y, z + THIN])
    for (const c of cols) bolt(b, c.posts[row])
    return b
  }
  /** Chevron d'avant en arrière, contre une face de deux poteaux. */
  const beamZ = (part: 'poutres' | 'coulisses', name: string, y: number, c: Column, side: number) => {
    const x = side > 0 ? c.x + THIN : c.x - THIN
    const b = add(part, name, [x, y - TALL, Z.derrière], [x + THIN, y, Z.devant + TALL])
    for (const p of Object.values(c.posts)) bolt(b, p)
    return b
  }
  const low = floor + 150
  const level = wings.map((w) => (['devant', 'derrière'] as const).map((row) => beamX('Poutre de niveau', top, row, w.cols)))
  for (const w of wings) {
    for (const c of w.cols) {
      beamZ('poutres', 'Poutre haute de côté', top - TALL, c, c.side)
      // de chaque côté de l'aspirateur, elles passent du côté de la place : il lui faut toute la largeur entre les poteaux
      beamZ('poutres', LOW_SIDE, w.cols === end ? STORE.top : low, c, w.cols === middle ? -c.side : c.side)
    }
  }
  // en bas, sous les cadres : un seul chevron d'un bout à l'autre à gauche, un autre à droite, à la demande de l'utilisateur ; ils tiennent dans une barre de 3 m. Celui de droite et celui du centre passent plus haut
  for (const row of ['devant', 'derrière'] as const) {
    beamX('Poutre basse de gauche', low + TALL, row, [...far, ...close])
    beamX('Poutre de liaison du centre', low + 2 * TALL, row, [close[1], middle[0]])
    beamX('Poutre basse de droite', low + 2 * TALL, row, [middle[1], end[0]])
  }
  // rien devant l'aspirateur : il roule dessous
  beamX('Poutre basse du milieu', low + TALL, 'derrière', middle)
  // tout à droite, la raboteuse rangée sur son cadre : rien devant, et derrière une poutre au-dessus d'elle
  beamX('Poutre du fond, à droite', -551, 'derrière', end)
  /** Dessus des glissières, dessous des cadres : celui de l'affleureuse, et celui du centre. */
  const slide = -TRAY.drop - TRAY.thick
  const slideOf = (c: Column) => (c === close[1] || c === middle[0] ? -TRAY.centre : slide)
  for (const w of wings) for (const c of w.cols) if (c.bay) beamZ('coulisses', 'Coulisse', slideOf(c) - TALL - PLAY, c, c.bay)

  // ---- plateaux, traverses, points de niveau ----
  // places : le même réglage que les tables, scie comprise. Une glissière au-dessus de chaque coulisse, comme une traverse sur sa poutre
  for (const c of wings.flatMap((w) => w.cols)) {
    if (!c.bay) continue
    const outer = pieces.find((p) => p.name === 'Coulisse' && Math.abs((p.from[0] + p.to[0] - 2 * c.x - THIN) / 2 - c.bay * THIN) < 1)!
    const centre = c === close[1] || c === middle[0]
    let beam = outer
    if (centre) {
      const face = c.bay > 0 ? outer.to[0] : outer.from[0]
      beam = add('coulisses', 'Coulisse, deuxième', [Math.min(face, face + c.bay * THIN), outer.from[1], outer.from[2]], [Math.max(face, face + c.bay * THIN), outer.to[1], outer.to[2]])
      crossings.push({ beam, post: outer })
      for (const z of TRAY.double) bolts.push({ use: 'Châssis', length: BOLT.length, grip: 2 * THIN - 2 * POCKET.depth, over: WASHER, sunk: POCKET.depth, at: [face + c.bay * (THIN - POCKET.depth), (outer.from[1] + outer.to[1]) / 2, z], dir: [-c.bay, 0, 0], through: [beam, outer] })
    }
    const edge = (c.bay > 0 ? beam.from[0] : beam.to[0]) + c.bay * TRAY.play
    // sous l'affleureuse, reculée jusqu'au mur, elles vont plus loin que les tables
    const behind = c === middle[1] || c === end[0] ? Z.derrière + 15 : -s.depth + BACK_GAP + 2
    const g = add('coulisses', 'Glissière', [Math.min(edge, edge + c.bay * THIN), slideOf(c) - TALL, behind], [Math.max(edge, edge + c.bay * THIN), slideOf(c), -10])
    for (const z of [-TRAY.level.front, -s.depth + BACK_GAP + TRAY.level.back]) bolts.push({ use: 'Niveau', length: LEVEL_ROD, grip: TALL + PLAY, over: WASHER, sunk: 0, at: [edge + (c.bay * THIN) / 2, beam.from[1], z], dir: [0, 1, 0], through: [g, beam] })
  }
  /** Milieu du chevron d'appui : celui de la table de droite. */
  const prop = (end[0].x + end[1].x + THIN) / 2
  // le support des rehausseurs, emboîté à mi-bois dans la poutre basse de droite, à la demande de l'utilisateur
  for (const p of pieces) if (p.name === 'Poutre basse de côté' && Math.abs(p.to[0] - (right - THIN)) < 0.1) p.notch = { from: PROP.perch - THIN / 2, to: PROP.perch + THIN / 2, down: p.to[1] - TALL / 2, axis: 2 }
  for (const p of pieces) if (p.name === 'Poutre de niveau' && p.from[0] < prop && p.to[0] > prop) p.notch = { from: prop - THIN / 2 - PROP.play, to: prop + THIN / 2 + PROP.play, down: p.to[1] - PROP.sink }
  const stays: { what: string; from: P3; to: P3 }[] = []
  const [cut, joint] = [DRILL_CUT.width / 2 + DRILL_CUT.gap, left + DRILL_CUT.board]
  /** Milieu de la perceuse. */
  const drillX = joint - THIN / 2 - cut
  wings.forEach((w, i) => {
    const mids = w.cols.map((c) => c.x + THIN / 2)
    // une traverse sur chaque file de poteaux, une entre deux
    const at = mids.flatMap((x, k) => {
      const next = mids[k + 1]
      // de chaque côté de la perceuse ; celle de droite est aussi sous le joint des deux planches, à sa demande
      if (w.cols[k] === far[1]) return [x, drillX - cut - THIN / 2, joint]
      // rien sur la file suivante, à 12 cm de celle du joint, à sa demande : la prochaine est au milieu de ce qui reste
      if (w.cols[k] === close[0]) return [(joint + next) / 2]
      if (next === undefined) return [x]
      // à droite : deux traverses, le chevron d'appui glisse entre elles
      if (w.cols === end) return [x, (x + next) / 2 - PROP.beside, (x + next) / 2 + PROP.beside]
      return next - x > 380 ? [x, (x + next) / 2] : [x]
    })
    for (const x of at) {
      // au ras du bord de devant du plateau, à la demande de l'utilisateur
      const t = add('traverses', 'Traverse', [x - THIN / 2, -PANEL - TALL, -s.depth + BACK_GAP + 2], [x + THIN / 2, -PANEL, 0])
      for (const b of level[i]) bolts.push({ use: 'Niveau', length: LEVEL_ROD, grip: TALL + PLAY, over: WASHER, sunk: 0, at: [x, b.from[1], (b.from[2] + b.to[2]) / 2 + (b === level[i][1] ? LEVEL_SHIFT : 0)], dir: [0, 1, 0], through: [t, b] })
    }
    at.slice(1).forEach((x, k) => add('bandes', 'Bande sous le plateau', [at[k] + THIN / 2, -2 * PANEL, -BAND.deep], [x - THIN / 2, -PANEL, 0]))
    // la petite table du milieu (H5, H6) s'en passe, à la demande de l'utilisateur : ses traverses sont à 21 cm ; un seul, court, porte la prise à droite de la scie
    if (w.cols === middle) stays.push({ what: 'Plateau, renfort', from: [at[0] + THIN / 2, -PANEL - BATTEN.tall, -STAY.rows[0] - BATTEN.thin / 2], to: [at[1] - THIN / 2, -PANEL, -STAY.rows[0] + BATTEN.thin / 2] })
    if (w.cols !== middle) at.slice(1).forEach((x, k) => {
      if (x - at[k] - THIN < 150) return
      const drill = at[k] < drillX && x > drillX
      // elle se boulonne sur deux renforts, d'une traverse à l'autre
      if (drill) for (const z of [DRILL_CUT.back + 38, DRILL_CUT.back + DRILL_CUT.depth - 28]) stays.push({ what: DRILL_BED, from: [at[k] + THIN / 2, -DRILL_CUT.base - BATTEN.thin, z - BATTEN.tall / 2], to: [x - THIN / 2, -DRILL_CUT.base, z + BATTEN.tall / 2] })
      const beside = Math.abs(at[k] - (drillX + cut + THIN / 2)) < 1 || Math.abs(x - (drillX - cut - THIN / 2)) < 1
      for (const row of drill ? STAY.rows.slice(0, 1) : beside ? [...STAY.rows.slice(0, 2), STAY.drill] : STAY.rows) {
        // à droite, c'est la première travée qui est décalée : les boulons de la cale passent devant
        const z = -row - (w.cols === end ? Number(!k) : k % 2) * STAY.shift
        stays.push({ what: 'Plateau, renfort', from: [at[k] + THIN / 2, -PANEL - BATTEN.tall, z - BATTEN.thin / 2], to: [x - THIN / 2, -PANEL, z + BATTEN.thin / 2] })
      }
    })
    if (i) add('plateaux', `Plateau ${w.name}`, [w.from, -PANEL, -s.depth + BACK_GAP], [w.to, 0, 0])
    else {
      add('plateaux', 'Plateau gauche', [w.from, -PANEL, -s.depth + BACK_GAP], [joint, 0, 0]).hole = { from: drillX - cut, to: drillX + cut, back: DRILL_CUT.back - DRILL_CUT.gap, front: DRILL_CUT.back + DRILL_CUT.depth + DRILL_CUT.gap }
      add('plateaux', 'Plateau gauche', [joint, -PANEL, -s.depth + BACK_GAP], [w.to, 0, 0])
    }
  })
  // ---- cales de la planche devant l'affleureuse, contre les traverses de chaque côté ----
  for (const k of [-1, 1]) {
    const face = k < 0 ? second[0] : second[1]
    const cale = add('cales', 'Cale de la planche de devant', [Math.min(face, face - k * THIN), -PANEL - TALL, -WEDGE.long], [Math.max(face, face - k * THIN), -PANEL, 0])
    const beam = pieces.find((p) => p.name === 'Traverse' && Math.abs((k < 0 ? p.to[0] : p.from[0]) - face) < 0.01)!
    const grip = 2 * THIN - 2 * POCKET.depth
    crossings.push({ beam: cale, post: beam })
    for (const z of WEDGE.at) bolts.push({ use: 'Châssis', length: BOLT.length, grip, over: WASHER, sunk: POCKET.depth, at: [face - k * (THIN - POCKET.depth), -PANEL - TALL / 2, z], dir: [k, 0, 0], through: [cale, beam] })
  }
  // la même bande sous la planche devant l'affleureuse, entre ses deux cales, à la demande de l'utilisateur : elle part avec la planche
  add('bandes', 'Bande sous le plateau', [second[0] + THIN, -2 * PANEL, -BAND.deep], [second[1] - THIN, -PANEL, 0])
  // ---- fond : des morceaux les plus longs possible dans un panneau de 1600, joints au milieu d'un poteau ----
  const face = -s.depth // son devant, `BACK_GAP` derrière les plateaux
  const spans: [number, number][] = []
  for (const [cols, from, to] of [[[...far, ...close], left, -half], [[...middle, ...end], half, right]] as const) {
    const mids = cols.map((c) => c.x + THIN / 2)
    mids.slice(1).forEach((x, i) => {
      const [a, b] = [i ? mids[i] : from, i === mids.length - 2 ? to : x]
      spans.push([a, b])
    })
  }
  /** Autant de travées par morceau qu'il en tient dans `most`. */
  const join = (most: number, fromRight = false) => {
    const out: [number, number][] = []
    if (fromRight) {
      for (const [a, b] of [...spans].reverse()) {
        const last = out[0]
        if (last && Math.abs(last[0] - b) < 0.01 && last[1] - a <= most) last[0] = a
        else out.unshift([a, b])
      }
      return out
    }
    for (const [a, b] of spans) {
      const last = out.at(-1)
      if (last && Math.abs(last[1] - a) < 0.01 && b - last[0] <= most) last[1] = b
      else out.push([a, b])
    }
    return out
  }
  for (const [a, b] of join(MDF.length)) {
    const p = add('fond', 'Fond', [a, -BACK.below, face - PANEL], [b, BACK.height - BACK.below, face])
    if (a < second[0] && b > second[1]) p.bite = { from: second[0], to: second[1], up: ROUTER_BITE }
  }
  // de chaque côté du centre, rien derrière la scie, à sa demande. L'étagère : autant de travées par morceau qu'il en tient dans un panneau, comptées depuis la droite pour décaler ses joints de ceux du fond
  for (const [a, b] of join(SHELF.piece, true)) add('fond', 'Étagère', [a, BACK_POST, Z.derrière], [b, BACK_POST + PANEL, face - PANEL])
  // sa bande : des morceaux de 160 cm, le court à gauche
  const strips = [[left, -half], [half, right]].flatMap(([a, b]) => {
    const cuts = [a]
    for (let x = a + ((b - a) % SHELF.piece); x < b - 1; x += SHELF.piece) cuts.push(x)
    return [...cuts, b].slice(1).map((to, i) => [cuts[i], to])
  })
  for (const [a, b] of strips) add('fond', 'Plaque arrière', [a, BACK_POST + PANEL, Z.derrière], [b, BACK.height - BACK.below + BACK.over, Z.derrière + PANEL])
  // au bout gauche de l'établi, un petit morceau ferme la fente entre le fond et cette bande ; à droite elle reste ouverte, pour la règle, à la demande de l'utilisateur
  for (const x of [left]) add('fond', 'Bout de l’étagère', [x, BACK_POST + PANEL, Z.derrière + PANEL], [x + PANEL, BACK.height - BACK.below, face - PANEL])
  /** Descendues sous la bande, à la demande de l'utilisateur. Prises : contre une traverse (P1, P7, P9), le dos sur le premier renfort. L'interrupteur général tout à gauche, puis une seule prise de ce côté, à la demande de l'utilisateur. */
  const half1 = SOCKETS.size / 2
  // celle de la petite table, au-dessus de l'aspirateur : à droite de son renfort, contre P9, à la demande de l'utilisateur
  const p9 = stays.find((k) => Math.abs(k.from[0] - half - THIN) < 1)!.to[0]
  const outlets = [left + THIN + MASTER.size / 2, left + THIN + MASTER.size + SOCKETS.gap + half1, -half - THIN - half1, p9 - half1].map((x, i) => {
    const stay = stays.filter((k) => x > k.from[0] && x < k.to[0]).sort((p, q) => q.to[2] - p.to[2])[0]
    const z = stay.to[2]
    const { size, deep } = i ? SOCKETS : MASTER
    return { x, stay, main: !i, from: [x - size / 2, -2 * PANEL - size, z] as P3, to: [x + size / 2, -2 * PANEL, z + deep] as P3 }
  })
  /** Celle de droite, à la demande de l'utilisateur : plus bas et en retrait, à la hauteur de l'arrivée de tuyau, sur une planchette en MDF, contre le devant de la poutre de niveau. */
  const h5 = pieces.find((p) => p.name === 'Poutre de niveau' && p.from[0] < SOCKETS.side && p.to[0] > SOCKETS.side && p.to[2] > -200)!
  const socketPlate = { what: 'Planchette de la prise de droite', from: [SOCKETS.side - 45, h5.to[1] - 127, h5.to[2]] as P3, to: [SOCKETS.side + 45, h5.to[1], h5.to[2] + PANEL] as P3 }
  outlets.push({ x: SOCKETS.side, stay: socketPlate, main: false, from: [SOCKETS.side - half1, SOCKETS.high - half1, socketPlate.to[2]], to: [SOCKETS.side + half1, SOCKETS.high + half1, socketPlate.to[2] + SOCKETS.deep] })
  /** Trous dans ces renforts : un par câble ; deux derrière l'interrupteur ; la prise de gauche est reliée à lui par le côté ; celle de droite a sa planchette. */
  const pierced = outlets.filter((q, i) => i !== 1 && q.stay !== socketPlate).flatMap((o) => (o.main ? [-14, 14] : [0]).map((d) => ({ x: o.x + d, stay: o.stay })))
  /** Extincteur : le milieu de son dessous. */
  const extinguisher: P3 = [right + EXTINGUISHER.gap + EXTINGUISHER.radius, EXTINGUISHER.top - EXTINGUISHER.high, Z.devant + TALL / 2]
  /** Lampes : où elles sont pincées, et vers où leur col part. */
  const lamps = [{ x: mid - 230, to: [0.35, 1] }, { x: -half - 233, to: [0.8, 0.75] }, { x: (second[0] + second[1]) / 2 - 120, to: [0.2, 1] }]
  /** Les places, centre, droite, gauche : leur milieu et leur largeur. */
  const bays = [{ x: 0, wide: s.bay }, { x: (second[0] + second[1]) / 2, wide: SECOND.bay }, { x: drillX, wide: DRILL_CUT.width }]
  // ---- bacs : deux sous la deuxième table de gauche. Ils glissent comme des tiroirs, à la demande de l'utilisateur, sur des lambourdes posées sur les deux poutres basses, sans planche dessous ----
  const stop = -BIN.front - BIN.long
  const under = (x: number, beam: number, high = BIN.low) => ({ a: x - BIN.foot / 2 - 1 - flat, b: x + BIN.foot / 2 + 1 + flat, sides: [0], high, shelf: beam })
  const pitch = BIN.wide + BIN.gap
  const { thin: flat, tall } = BATTEN
  const racks = [
    { a: close[0].x + THIN + 5, b: close[1].x - 5, sides: [-1, 1], high: BIN.high, shelf: low + TALL },
    // à droite, la poutre basse passe plus haut
    under((second[0] + second[1]) / 2, low + 2 * TALL),
  ].map(({ a, b, sides, high, shelf }) => {
    const x0 = (a + b) / 2
    // un bac seul est au milieu ; ses guides touchent son pied des deux côtés
    const guides = sides.length > 1 ? [-1, 0, 1].map((k) => k * (pitch / 2 + BIN.foot / 2 + 1 + flat / 2)) : [-1, 1].map((k) => k * (BIN.foot / 2 + 1 + flat / 2))
    const bar = (what: string, x: number, wide: number, high: number, back: number) => ({ what, from: [x - wide / 2, shelf, back] as P3, to: [x + wide / 2, shelf + high, -20] as P3 })
    return {
      /** Sous chaque bac, deux lambourdes à plat, un par bord ; de chaque côté de son pied, une lambourde debout qui le guide, 1 mm de jeu : 2 en tout, à la demande de l'utilisateur. Celui du milieu sert aux deux.
       * Derrière, la même debout, en travers, collée sur les bouts des rails, qui dépassent pour lui : il arrête les bacs. Sous l'affleureuse, elle s'arrête à son rail de gauche, pour laisser descendre le tuyau des copeaux. */
      rails: [
        ...sides.flatMap((k) => [-1, 1].map((n) => bar('Rail d’un bac', x0 + (k * pitch) / 2 + n * (BIN.foot / 2 - tall / 2 - 2), tall, flat, stop - flat))),
        ...guides.map((x) => bar('Guide des bacs', x0 + x, flat, tall, stop)),
        { what: 'Butée des bacs', from: [a + (Math.abs(x0 - bays[1].x) < 1 ? flat + 3 : 0), shelf + flat, stop - flat] as P3, to: [b, shelf + flat + tall, stop] as P3 },
      ],
      /** Dessous de chaque bac, au milieu. */
      bins: sides.map((k) => ({ at: [x0 + (k * pitch) / 2, shelf + flat, stop + BIN.long / 2] as P3, high })),
    }
  })
  // ---- sous la table du bout : la CNC, sur une planche collée sur les deux poutres basses ----
  const [inside, outside] = [far[0].x + THIN + 2, far[1].x - 2]
  const mill = { x: (inside + outside) / 2, shelf: { what: 'Planche de la CNC', from: [inside, low + TALL, -20 - DECK] as P3, to: [outside, low + TALL + PANEL, -20] as P3 } }
  // au-dessus d'elle, celle du laser, sur deux lambourdes debout vissées aux poteaux
  const shelf = mill.shelf.to[1] + MILL.height + MILL.gap
  const cleat = (x: number) => ({ what: 'Appui de la planche du laser', from: [x, shelf - tall, Z.derrière] as P3, to: [x + flat, shelf, Z.devant + TALL] as P3 })
  const laserX = far[0].x + THIN + LASER.side + LASER.width / 2
  const laser = {
    x: laserX,
    shelf: { what: 'Planche du laser', from: [inside, shelf, -20 - DECK] as P3, to: [outside, shelf + PANEL, -20] as P3 },
    cleats: [cleat(far[0].x + THIN), cleat(far[1].x - flat)],
    // debout sur son bord de derrière, collée et vissée : dessous, elle toucherait la CNC, aussi profonde que la planche
    rear: { what: 'Renfort de derrière, sur la planche du laser', from: [inside, shelf + PANEL, Z.derrière + TALL] as P3, to: [outside, shelf + PANEL + tall, Z.derrière + TALL + flat] as P3 },
    /** Place du tuyau à main enroulé, à sa droite. */
    side: [laserX + LASER.width / 2, outside] as [number, number],
  }
  // ---- sous la perceuse : un étage en MDF, collé sur les deux poutres basses ; au-dessus, le tiroir à outils ----
  const [leftPost, away] = [far[1].x + THIN, close[0].x]
  const rack = {
    shelf: { what: 'Étage sous la perceuse', from: [leftPost + 2, low + TALL, -20 - DECK] as P3, to: [away - 2, low + TALL + PANEL, -20] as P3 },
    lip: { what: 'Baguette de l’étage, sous la perceuse', from: [leftPost + 2, low + TALL + PANEL, -20 - DECK] as P3, to: [away - 2, low + TALL + PANEL + RACK.lip, -20 - DECK + PANEL] as P3 },
  }
  // ---- caisse à copeaux, sous la scie, sur les deux poutres du centre ----
  const bed = low + 2 * TALL
  const rest = -SEPARATOR.front - SEPARATOR.deep
  const separator = {
    from: [SEPARATOR.shift - SEPARATOR.wide / 2, bed, rest] as P3,
    to: [SEPARATOR.shift + SEPARATOR.wide / 2, bed + SEPARATOR.high, -SEPARATOR.front] as P3,
  }
  const rails = racks.flatMap((r) => r.rails)
  const bins = racks.flatMap((r) => r.bins)
  // ---- raboteuse rangée : son cadre, tourné d'un quart de tour, pose droit sur les deux poutres basses de côté ; dessus, contre les poteaux, une lambourde de chaque côté le guide, à la demande de l'utilisateur ----
  const lows = pieces.filter((p) => p.name === LOW_SIDE).slice(-2)
  const store = {
    x: (end[0].x + THIN + end[1].x) / 2, y: STORE.top,
    // elles s'arrêtent avant le tuyau de la prise de droite
    guides: lows.map((beam, i) => {
      const x = i ? beam.to[0] - STORE.guide : beam.from[0]
      return { what: 'Glissière de la raboteuse rangée', from: [x, STORE.top, Z.derrière + 85] as P3, to: [x + STORE.guide, STORE.top + BATTEN.tall, -20] as P3 }
    }),
    // elles l'arrêtent au fond, à la demande de l'utilisateur : une contre chaque poteau du fond, et rien au milieu, où passe le tuyau de la prise de droite
    stops: lows.map((beam, i) => {
      const [x, back] = [i ? beam.to[0] - BATTEN.tall : beam.from[0], STORE.z - STORE.half]
      return { what: 'Butée de la raboteuse rangée', from: [x, STORE.top, back - BATTEN.thin] as P3, to: [x + BATTEN.tall, STORE.top + BATTEN.tall, back] as P3 }
    }),
  }
  // ---- tiroirs : une joue vissée sur les deux poteaux de chaque côté, la coulisse dessus, puis la caisse ----
  type Slab = { what: string; from: P3; to: P3; mdf?: boolean; batten?: boolean }
  // celui des outils, sous la perceuse, puis celui de la visserie : toujours le dernier (`rackPlace`)
  const chests = [{ cols: [far[1], close[0]], size: THIN_DRAWER }, { cols: close, size: DRAWER }].map(({ cols, size }) => {
    const { y: y0, face, side, mid: axis } = size
    const [a, b] = [cols[0].x + THIN, cols[1].x] // faces des poteaux
    const [front, bottom] = [Z.devant + TALL - PANEL, floor + y0 + DRAWER.lift]
    const y = bottom + axis // milieu des coulisses
    const { long, high, thick } = DRAWER.slide
    const [inner, outer] = [a + PANEL + thick, b - PANEL - thick]
    const back = front - long
    const slab = (what: string, from: P3, to: P3): Slab => ({ what, from, to })
    const pair = (what: string, x: (k: 0 | 1) => [number, number], h: number, z: [number, number]) => ([0, 1] as const).map((k) => slab(what, [x(k)[0], y - h / 2, z[0]], [x(k)[1], y + h / 2, z[1]]))
    const third = thick / 3
    // renforts sous le dessous, remonté de leur épaisseur, à la demande de l'utilisateur : cinq, un d'un bout à l'autre de chaque côté, et trois en travers entre eux
    const { thick: under, wide: rib } = DRAWER.rib
    const ribs: Slab[] = [
      ...[inner + PANEL, outer - PANEL - rib].map((x) => slab('Tiroir, renfort de côté', [x, bottom, back + PANEL], [x + rib, bottom + under, front])),
      ...[back + PANEL, (back + PANEL + front - rib) / 2, front - rib].map((z) => slab('Tiroir, renfort en travers', [inner + PANEL + rib, bottom, z], [outer - PANEL - rib, bottom + under, z + rib])),
    ]
    const main: Slab[] = [
      ...[inner, outer - PANEL].map((x) => slab('Tiroir, côté', [x, bottom, back], [x + PANEL, bottom + side, front])),
      slab('Tiroir, bout', [inner + PANEL, bottom, back], [outer - PANEL, bottom + side, back + PANEL]),
      slab('Tiroir, dessous', [inner + PANEL, bottom + under, back + PANEL], [outer - PANEL, bottom + under + PANEL, front]),
    ]
    const door = slab('Tiroir, façade', [a + DRAWER.gap, floor + y0, front], [b - DRAWER.gap, floor + y0 + face, front + PANEL])
    return {
      load: size.load,
      cheeks: pair('Tiroir, joue de coulisse', (k) => (k ? [b - PANEL, b] : [a, a + PANEL]), DRAWER.cheek, [Z.derrière, front]),
      /** Les trois parties d'une coulisse : fixe, du milieu, et celle du tiroir. */
      slides: ([0, 1, 2] as const).map((n) => pair('Coulisse à billes', (k) => (k ? [b - PANEL - (n + 1) * third, b - PANEL - n * third] : [a + PANEL + n * third, a + PANEL + (n + 1) * third]), high - 8 * n, [back, front])),
      /** Caisse et renforts en MDF, façade en contreplaqué : choix de l'utilisateur. */
      box: [...main.map((k): Slab => ({ ...k, mdf: true })), ...ribs.map((k): Slab => ({ ...k, mdf: true, batten: true })), door],
    }
  })
  const vacuum = (half + second[0]) / 2
  return { settings: s, joint, stays, prop, vacuum, chests, racks, separator, laser, rack, store, mill, bins, rails, pieces, bolts, crossings, floor, ground, left, right, bays, outlets, socketPlate, pierced, extinguisher, lamps, spans, slide, posts: pieces.filter((p) => p.part === 'poteaux'), rows: Z }
}
export type Layout = ReturnType<typeof layout>
