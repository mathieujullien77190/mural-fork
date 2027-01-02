import * as THREE from 'three'
import { block, board, canvasTexture, createJig, fuse, inkEdges, letters, material, plywood, quality, RED, redLine, underInk, woodMaterials, strand } from '#lib/three'
import { BACK, bandScrews, BIN, BOLT, DRAWER, FOOT, LASER, LEVEL_HOLE, LOCKNUT, MILL, NUT, OUT, PANEL, POCKET, RANGE, RULER, SEPARATOR, SHELF, SOCKETS, SQUARE, STORE, TALL, TAPE, THIN, THIN_DRAWER, TRAY, VACUUM, WASHER, type Layout, type P3, type Piece, solidsOf } from './calc/layout.ts'
import { GUIDE_LINE, SAW, machines, skids, ROUTER_FOOT, type Block, type Look, type MachineId } from './calc/machines.ts'

import type { RouterTable } from './router.ts'
import { BACKER, backers, DOCK, DUCTS, PLANER_PORT, NOZZLE, nozzleOf, PLUG, isPort, PORTS, PORT_FRONT, HAND, handOf, slings, SLING, beamTies, postTies, HOLDER, holder, rearHolder, twins, HOLE, holesOf, HOSE, hoses, SLEEVE, drillHand, type Duct, type Hand } from './calc/hoses.ts'
import { crateTies, flexTie, LID_HOLES, hookUp, mouth, separatorBox, SWIRL, toVacuum, TUB, vacuumTie, WING } from './calc/separator.ts'
import { createClaw, createSwirl, createWing } from './separator.ts'
import { createDrill } from './drill.ts'
import { createPlaner } from './planer.ts'
import { createBin, createBinTape } from './bin.ts'
import { createLamp } from './lamp.ts'
import { createExtinguisher } from './extinguisher.ts'
import { createWork, follow as pulled, WORKS, type Demo, type Work } from './work.ts'
import { cleatScrews, frameScrews, holdScrews, holesIn, rackScrews, SCREW, skidScrews, stayScrews, stopScrews, storeScrews, type Screw } from './calc/screws.ts'
import { createScrews } from './screws.ts'
import { createBox, createCase, createCharger, createCut, createCutters, createGun, createLevel, createPencils, createTray, createWrenches } from './boxes.ts'
import { binAt, BINS, rackPlace, slats } from './calc/organizer.ts'
import { createSign, createToolBox } from './tools.ts'
import { createPerson, PERSON } from './person.ts'
import { createRodVise } from './rod-vise.ts'
import { clampPockets, createClampHoles, createDrillClamps } from './drill-clamps.ts'
import { createPlank, createStop, PARTS as STOP_PARTS } from '#butee/machine'
import { STOP_PLACES, stopPockets, type StopPlace } from '#butee/sizes'
import { createStopHoles } from './auto-stop.ts'
import { createOutrigger, createOutriggerHung, SLIDER } from './outrigger.ts'
import { createCutRun } from './cut-run.ts'
import { createGuide, createGuideStored } from './guide.ts'
import { createClampRack, createHungClamps } from './clamp-rack.ts'
import { HUNG } from './calc/clamp-rack.ts'
import { sampleOf } from './trips.ts'
import { createProps, createStored, createTunnel } from './props.ts'
import { VISE } from './calc/rod-vise.ts'
import { CLAMP_MAX, clampHoles, DRILL_CLAMP } from './calc/drill-clamps.ts'
import { createHandSaws } from './hand-saws.ts'
import { HANG, perch, perchScrews, risersStored, TRIALS } from './calc/props.ts'
import { HALF, JAW, OUTRIGGER } from './calc/outrigger.ts'
import { BIN_USES, toolBoxes } from './calc/tools.ts'
import { BOX, CASE, GUN, cornerOf, TRAYS } from './calc/boxes.ts'
import { power, LABELS, markOf, POWER_STRIP, tableLead } from './calc/power.ts'
import { cable, createAuto, createHub, createJunction, createOutlets, createSurface, createTie, plug } from './power.ts'
import { FROM, JIGS, poses, traits, wordsOf } from './calc/templates.ts'
import { createRange, createRuler, createSquare, createTape } from './square.ts'
import { createSaw, SAW_LEAD } from './saw.ts'
import { createLaser } from './laser.ts'
import { createMill } from './mill.ts'
import { createVacuum } from './vacuum.ts'
import { nb } from '#lib/ui'
import { box, type Chunk, rod as tieRod } from './shapes.ts'
import { createWoodRack } from './wood-rack.ts'

export interface Part {
  id: string
  label: string
  group: 'Tables' | 'Fond' | 'Châssis' | 'Places' | 'Machines' | 'Range-bois' | 'Mur du fond' | 'Gabarits'
  info: string
}
const M_INFO = machines()
export const PARTS: Part[] = [
  { id: 'plateaux', label: 'Plateaux', group: 'Tables', info: `Contreplaqué de ${PANEL} mm, posé sur ses traverses et vissé par-dessous. Au ras des machines, jamais plus haut : la planche buterait dessus.` },
  { id: 'bandes', label: 'Bande de la planche de devant', group: 'Tables', info: 'Contreplaqué de 15 mm, sous la planche de devant l’affleureuse, entre ses deux cales : elle la raidit, et part avec elle. Vissée sans colle. Vis de 4 × 25, têtes à fleur : jamais plus longues, elles perceraient la table.' },
  { id: 'traverses', label: 'Traverses', group: 'Tables', info: 'Chevrons sur chant, sous les plateaux, jusqu’au ras de leur bord de devant, ou contre le long renfort à fleur. Entre elles, derrière, des lambourdes debout raidissent le plateau.' },
  { id: 'fleur', label: 'Renforts à fleur', group: 'Tables', info: 'Chevrons de la même taille que les traverses, au ras du bord de devant. Un seul par table, d’un bout à l’autre, devant les traverses raccourcies : la butée automatique s’y enfile, et un serre-joint appuie dessous. À droite, deux : le chevron d’appui passe entre eux. Collés et vissés par-dessous.' },
  { id: 'niveau', label: 'Réglages de niveau', group: 'Tables', info: 'Les mêmes que sur la table de la scie : une vis M8 × 120, filetée jusqu’à la tête, qui se tourne par-dessous, avec une douille de 13, 1,25 mm par tour. Deux par traverse. Les places ont exactement le même : quatre par place, scie comprise, dans la glissière.' },
  { id: 'fond', label: 'Fond', group: 'Fond', info: 'MDF de 15 mm, plat et vertical, au bord des tables : les planches s’y calent. Vissé sur les poteaux de derrière. Il ne touche pas les tables, qui se règlent sans lui. Ouvert derrière le centre. Il n’est pas dans l’alignement du guide de la scie, qui est plus en avant.' },
  { id: 'étagère', label: 'Étagère', group: 'Fond', info: `MDF de 15 mm, profond de ${SHELF.depth} mm comme les poteaux du fond, posé sur eux et collé contre le fond. Le fond la dépasse de ${SHELF.lip / 10} cm : ce bord retient ce qui est posé, et les lampes s’y pincent. Au bout de gauche, un petit morceau collé ferme la fente ; à droite, elle reste ouverte pour la règle. ${SHELF.load} kg par mètre au plus, sans rien qui puisse tomber sur une machine.` },
  { id: 'plaque', label: 'Plaque arrière', group: 'Fond', info: `Bande de MDF debout sur le bord arrière de l’étagère, au ras du dos des poteaux ; rien derrière la scie. Les câbles des lampes sont tenus contre son dos par des attaches à clouer ; celui de la perceuse y passe sans attache. L’établi est à 1,5 cm du mur, pour les attaches. Elle dépasse le fond de ${BACK.over / 10} cm : rien ne tombe entre l’étagère et le mur, même s’il n’est pas droit.` },
  { id: 'prises', label: 'Prises', group: 'Fond', info: 'Tout à gauche, l’interrupteur général, gris foncé, bipolaire, coupe tout l’établi. Colle dessus une bande de ruban rouge pour le repérer. Avant de couper, arrête d’abord les machines. Il ne remplace ni la fiche avant de toucher une lame, ni un arrêt d’urgence. Quatre prises simples, en saillie, devant, sous le bord des plateaux, pour garder le fond lisse : une à côté de l’interrupteur, pour la CNC ou le laser, une à gauche de la scie, une à droite, au-dessus de l’aspirateur, et une tout à droite, sous la table, à la hauteur de l’arrivée du tuyau à main, sur sa planchette. Toutes regardent vers toi, vissées sur le premier renfort. Une fiche droite dépasse d’environ 3 cm devant la table : prends des fiches coudées, et débranche ce qui ne sert pas. Alimentées par le câble noir 3G2,5, raccordé par un électricien : aucun 230 V à câbler toi-même. Jamais un bloc branché dans un autre, et une seule grosse machine à la fois. Prises à la taille de leur fiche, interrupteur pas encore choisi.' },
  { id: 'boîtes', label: 'Boîtes accrochées', group: 'Fond', info: 'Support de ton étui à mèches, et des boîtes pour ta perceuse, ta visseuse, ton niveau laser et tes deux chargeurs, chacun avec une batterie, et une boîte percée qui tient le tuyau à main vers la mèche de la perceuse à colonne, en contreplaqué de 3 mm à crans, collé. Leur crochet coiffe le bord du fond, avec 1 mm de jeu : elles se posent et s’enlèvent sans outil, et glissent où tu veux. L’étui plein, la perceuse et la visseuse pèsent 1,5 à 2 kg : visse leur dos au fond. Perceuse et visseuse y sont debout sur leur batterie : enlève la mèche avant, elle pointerait vers toi. Chargeurs : rien de métallique dans la boîte, ni sciure, et charge sous tes yeux. Tailles des machines en partie estimées. Jamais sur le passage d’une planche. Plan laser dans la page Découpe.' },
  { id: 'équerre', label: 'Équerre, règle, mètre et télémètre', group: 'Fond', info: 'Rangés sur l’étagère, entre le fond et la plaque arrière. Équerre Dexter de 40 cm : lame sur le chant, talon vers le haut ; seuls les 40 cm sont sur sa fiche. Règle Dexter de 1 m en acier, tout à droite : elle dépasse de 5 cm du bout pour l’attraper ; largeur estimée sur la photo. Mètre et télémètre Dexter debout : l’épaisseur du télémètre est estimée.' },
  { id: 'extincteur', label: 'Extincteur', group: 'Fond', info: 'Poudre ABC, 2 kg, Lifebox, marqué NF. Pendu dehors, sur le côté de V15, à droite de la raboteuse rangée : tu l’attrapes sans passer devant l’établi. 36 cm de haut, 11 de diamètre, 2,9 kg. Son support n’est pas décrit sur la fiche : dessiné à titre d’exemple, vérifie qu’il est fourni. Avant de t’en servir, coupe le courant si tu peux ; feu qui grandit : sors et appelle le 18.' },
  { id: 'multiprises', label: 'Multiprises', group: 'Fond', info: 'Deux multiprises de quatre, avec interrupteur, collées face à face sur V8 et V10, de chaque côté de la scie. À gauche, la scie, la perceuse et deux lampes ; à droite, la troisième lampe, l’affleureuse et l’aspirateur. Le câble de la perceuse arrive par-dessus le fond, puis derrière, sans attache. Ceux des autres outils passent par-dessous, sans attache : ils s’enlèvent. Leur maintien reste à voir une fois tout monté. Chacune se branche dans le groupe technique, jamais l’une dans l’autre. 16 A, 3680 W au plus. Débranche la scie avant de la sortir. Taille supposée. À droite de la scie, sur le fond, la prise auto : une rallonge branchée sur l’aspirateur. Une seule machine dessus, 2100 W au plus, jamais de multiprise, et le chargeur débranché. Proposée, pas essayée.' },
  { id: 'technique', label: 'Prises techniques et câble 3G2,5', group: 'Fond', info: 'Groupe de quatre prises fixes, en bas de V8. La ligne vient du trou au plafond, en haut à gauche, passe par l’interrupteur général et arrive ici, puis repart vers les trois autres : du câble 3G2,5 à gaine noire, passé sous l’établi contre les poutres basses de derrière, puis au dos des poteaux, tenu par des attaches blanches à clouer ; les deux multiprises s’y branchent. À raccorder par un électricien, sur sa propre ligne, avec disjoncteur et différentiel 30 mA. Toutes les prises partagent cette ligne : une seule grosse machine à la fois. Trajet proposé, taille supposée.' },
  { id: 'lampes', label: 'Lampes', group: 'Fond', info: 'Trois lampes à col de cygne, une par machine, pincées en haut du fond : le col se tord pour éclairer où tu veux, et la pince à ressort s’ouvre d’une main pour la déplacer. Ses patins en caoutchouc ne marquent pas le MDF. Loin de la lame, de la mèche et de la fraise, et jamais sur le passage d’une planche. Modèle proposé dans la page Achats.' },
  { id: 'poteaux', label: 'Poteaux', group: 'Châssis', info: `Chevrons dégauchis à ${THIN} × ${TALL} mm, comme la table de la scie. Ceux du bord d’une place guident aussi la machine qu’on glisse. Ceux de derrière montent d’une seule pièce du sol jusqu’en haut du fond, et le portent.` },
  { id: 'poutres', label: 'Poutres', group: 'Châssis', info: 'Les mêmes chevrons, sur chant. En bas, un seul chevron tient toute la gauche, un autre toute la droite, et ceux du centre les relient sous la machine : devant et derrière chaque machine, rien ne gêne.' },
  { id: 'boulons', label: 'Boulons du châssis', group: 'Châssis', info: 'Boulon M8 × 100 à tête hexagonale, tout fait. Tête, écrou et rondelles noyés de 17 mm dans le bois. Deux par croisement.' },
  { id: 'pieds', label: 'Pieds réglables', group: 'Châssis', info: 'Seize pieds M10 à rotule, un par poteau : le châssis pose partout, même si le sol est en pente. Le contre-écrou, serré contre le bois, porte la charge.' },
  { id: 'coulisses', label: 'Coulisses et glissières', group: 'Places', info: 'De chaque côté d’une place, un chevron boulonné aux poteaux, la coulisse, et un autre au-dessus, la glissière, qui se règle comme les traverses des tables. Tout y pose : les cadres de la scie et de la raboteuse, et les deux lambourdes sous l’affleureuse.' },
  { id: 'cales', label: 'Cales de la planche de devant', group: 'Places', info: 'Deux bouts de chevron, boulonnés contre les traverses de chaque côté de l’affleureuse, avec les mêmes boulons que le châssis. La planche de devant est collée dessus. À déboulonner pour sortir l’affleureuse.' },
  { id: 'vis', label: 'Vis des lambourdes', group: 'Machines', info: 'Vis à bois à tête cruciforme de 5 mm, en 60 ou 100 de long, avec de la colle à bois : cadres de la scie et de la raboteuse, et renforts sous les plateaux. Sans colle : vis qui tiennent chaque machine sur l’établi, à enlever pour la sortir : celles de la scie et de la raboteuse ne sont pas dessinées, seulement leurs trous. Têtes enfoncées de 2 mm sous le bois, dans un creux. Leur place est calculée pour qu’aucune ne ressorte ni n’en touche une autre. Les boulons de la semelle de la perceuse et des pieds des machines ne sont pas dessinés : leurs trous sont à mesurer.' },
  { id: 'butée', label: 'Rails des bacs, planches du laser et de la CNC', group: 'Machines', info: 'Lambourdes de 34 × 58 collées sur les deux poutres basses : deux à plat sous chaque bac, et trois debout contre leurs pieds, celle du milieu pour les deux, avec 2 mm de jeu en tout. Frotte-les de bougie. Derrière, la même debout, en travers, collée sur les bouts des rails : elle arrête les bacs.' },
  { id: 'bacs', label: 'Bacs', group: 'Machines', info: 'Deux bacs Euronorm de 60 × 40 × 32 cm, en bas sous la deuxième table, et un bac de 20 cm de haut sous l’affleureuse, petit côté devant, sur des rails en lambourde. Ils se tirent comme des tiroirs, par leur poignée. 20 kg au plus dans chacun, sur sa fiche.' },
  { id: 'tiroirs', label: 'Tiroirs', group: 'Machines', info: `Un au-dessus de la paire de bacs, pour la visserie, et un sous la perceuse, pour clés, cutters et pinces, 11 cm de haut dedans : caisse en MDF de 15 mm, façade en contreplaqué. Ils s’ouvrent en entier, sur des coulisses à billes de 550 mm à sortie totale, vissées sur une joue de contreplaqué entre les poteaux. Sans poignée : ils se tirent par le haut de leur façade. ${DRAWER.load} kg au plus pour la visserie, ${THIN_DRAWER.load} pour les outils. Cutters lame rentrée.` },
  { id: 'casiers', label: 'Visserie du tiroir', group: 'Machines', info: 'Ouvre le tiroir pour la voir. Des boîtes en contreplaqué de 3 mm à crans, sur deux couches, leur nom gravé dans le dos. Celles du dessous sont posées sur un quadrillage de 10 × 6 cases, celles du dessus s’emboîtent sur elles. Dessous, le long et le lourd ; dessus, ce qui sert souvent. Plan laser dans la page Découpe. Pas encore essayé.' },
  { id: 'rallonge', label: 'Rallonge à butée', group: 'Machines', info: 'Cachée au départ. Serrée au bord de la table au serre-joint, elle porte une planche large qui dépasse devant, et son bout bute dessus : retournée, elle revient pile au même endroit. Elle se déplace selon la longueur voulue. La même sert à droite et à gauche de la scie. Cinq morceaux dans des chutes, voir la page Découpe. Proposée, pas essayée : bride quand même la planche.' },
  { id: 'appui-trou', label: 'Trou du chevron d’appui', group: 'Machines', info: 'Vissé à demeure sous la table de droite : il reste quand le chevron n’y est pas. Un rail de chaque côté, posé sur H5 et H6, une planche de contreplaqué dessus, une butée au fond.' },
  { id: 'niveau-long', label: 'Niveau de 1,80 m', group: 'Mur du fond', info: 'Couché au mur du fond, entre les serre-joints et l’échelle, sur deux crochets. Sa moitié gauche est derrière la table de ping-pong : tire-le par l’autre bout, vers l’établi. Section supposée.' },
  { id: 'rallonge-rangée', label: 'Rallonge à butée, rangée', group: 'Mur du fond', info: 'Pendue au mur du fond par sa fente, à deux crochets, sous les petits serre-joints. Montrée quand elle ne sert pas.' },
  { id: 'butée-auto', label: 'Butée automatique', group: 'Machines', info: 'Cachée au départ. Elle s’enfile par devant dans le renfort à fleur du bord : deux tourillons, une molette. Tu dis sa place au téléphone, et la vis sans fin amène la butée à la bonne longueur. Lame arrêtée quand elle bouge. Proposée, pas essayée. Tout le détail, et la simulation : projet Butée automatique.' },
  { id: 'trous-butée', label: 'Trous de la butée automatique', group: 'Tables', info: 'Devant, dans le renfort à fleur du bord : rien dessus. Neuf places, toutes à gauche de la scie : deux bagues et un insert M8 pour la molette, chacune.' },
  { id: 'cale-tige', label: 'Cale-tige', group: 'Machines', info: `Caché au départ. Pour couper une tige filetée ou un rond de ${VISE.min} à ${VISE.max} mm à la scie à métaux. La tige se cale dans le V, la mâchoire la serre : elle ne roule plus. Petit V jusqu’à 9 mm ; au-delà, retourne le bloc. Coupe juste à droite du bloc. Proposé, pas essayé.` },
  { id: 'brides', label: 'Brides de la perceuse', group: 'Machines', info: `Cachées au départ. Pour bloquer le bois sous la mèche sans toucher à la colonne : deux brides qui tournent et coulissent, serrées à la main, et un guide derrière. Jusqu’à ${String(Math.floor(CLAMP_MAX / 5) / 2).replace('.', ',')} cm d’épaisseur. Sous chaque talon, une chute de la même épaisseur que ton bois. Perceuse débranchée pour les poser. Enlève tout après, tiges comprises : les longues planches passent là. Proposées, pas essayées.` },
  { id: 'brides-trous', label: 'Inserts des brides de la perceuse', group: 'Tables', info: `${DRILL_CLAMP.holes.length} de chaque côté de la perceuse, 1 mm sous le dessus de la table, dans les deux chevrons qui bordent sa semelle : rien ne dépasse. Un bout de scotch dessus garde la sciure dehors.` },
  { id: 'scies-main', label: 'Scies à main', group: 'Machines', info: 'Scie à bois et scie à métaux, pendues au mur de gauche, devant le bout de l’établi, les crochets à environ 1,50 m du sol. Formes supposées. Dents couvertes par un étui ou un bout de tuyau fendu : on passe devant.' },
  { id: 'appui-rangé', label: 'Chevron d’appui, rangé', group: 'Machines', info: 'Le guide de scie est couché sur H14 et H16, sous la caisse à copeaux, son patin posé dessus. Avec ses deux rehausseurs, à cheval sur un bout de chevron sous l’extincteur, qui reste libre. Le chevron : pendu dehors, debout contre le poteau du fond à droite, enfilé sur une vis M8 par un gros trou percé dedans : la vis est bloquée dans le poteau par un écrou, rien ne retient le chevron. Pour le prendre, tire-le vers toi, tout droit. Il descend à 3 cm du sol. Montré quand le chevron n’est pas en place. Le chevron dépasse de 8 cm à droite de l’établi, les rehausseurs de 13. Proposé, pas essayé.' },
  { id: 'appui', label: 'Chevron d’appui', group: 'Machines', info: 'Caché au départ, et pendant les animations. Un chevron au milieu de la table de droite, glissé par devant seulement quand il faut : une planche de 2 m se pose dessus, à l’équerre de l’établi, quelle que soit sa largeur. Il glisse dans un long trou : H5 et H6 entaillées d’un tiers dessous, un rail de chaque côté, une planche dessus. Pousse-le jusqu’à sa butée, au fond. Il est 6 cm plus bas que la table, et les rehausseurs portent la planche : la lame passe au-dessus sans le toucher, si elle sort de 2 cm sous le bois, pas plus. Ne coupe jamais au-dessus d’un rehausseur. Le guide, en biais, et le patin sous la scie circulaire : le bord du guide est la ligne de coupe. Deux serre-joints, en biais dans les coins, bloquent la planche sur la table. Enlève-le après : il dépasse de 1 m. Calculé pour une planche de 30 kg et 10 kg au bout : ne t’appuie pas dessus, ne monte pas dessus. Proposé, pas essayé.' },
  { id: 'homme', label: 'Homme de 1,82 m', group: 'Machines', info: 'Pour l’échelle, caché au départ. Un mannequin de 1,82 m, debout devant la scie, chaussures comprises. Proportions courantes : son coude est à 1,15 m du sol, 18 cm au-dessus des tables.' },
  { id: 'outils', label: 'Outils dans leur boîte', group: 'Machines', info: 'Empilés sur l’étage sous la perceuse à colonne, sous le tiroir, leur nom écrit devant. À gauche, la visseuse AEG et la deuxième affleureuse, dans leurs mallettes en aluminium, et les deux agrafeuses dessus. À droite, la ponceuse ronde, la delta derrière elle, et la scie sabre couchée dessus, sans sa lame : sors-la d’abord. Tailles à vérifier : plusieurs sont estimées, voir la page Machines. 30 kg au plus.' },
  { id: 'laser', label: 'Découpeuse laser', group: 'Machines', info: 'Sculpfun E1 Pro 21 W, la tienne, rangée sous la table du bout, au-dessus de la CNC, poussée à gauche ; le tuyau à main s’enroule à sa droite. Pose-la sur la table pour t’en servir : dessous, son capot ne s’ouvre pas. 59 × 50 × 21 cm, tes mesures, sans le bouton ni les prises de derrière. Capot ouvert : pas mesuré. Son tuyau de fumée n’est pas dessiné : il doit aller jusque dehors, jamais dans l’aspirateur. Sur la table, elle barre le passage des longues planches. Ne la laisse jamais couper seule.' },
  { id: 'cnc', label: 'CNC à fraise', group: 'Machines', info: 'FoxAlien Masuter 4040 : 67 × 60 × 30 cm et 11,3 kg sur sa fiche, le reste d’après ses photos. Rangée tout en bas, sous le laser, au plus juste : mesure-la avec le laser. Pose-la sur la table pour t’en servir. Débranche-la avant de toucher à la fraise ; lunettes, et pas de gants près d’elle.' },
  { id: 'séparateur', label: 'Caisse à copeaux', group: 'Machines', info: 'Sous la scie, entre les tuyaux et l’aspirateur. L’air entre par le coude du fond et tourne dans l’anneau, sous le couvercle ; les copeaux tombent par la fente du déflecteur, et l’air repart par le milieu. La poussière très fine continue jusqu’à l’aspirateur : garde son filtre. Caisson en MDF de 15 collé et vissé, devant et bout en contreplaqué : un bac en plastique seul s’écraserait tuyau bouché, dedans il ne risque rien. Pour vider : aspirateur éteint, dévisse les deux papillons, enlève la plaque de devant et tire le bac, sans débrancher les tuyaux. Le caisson est vissé sur les deux poutres, il ne bouge pas : tout se nettoie par-devant. Masque FFP2. Jamais de braises, d’étincelles ni de déchets chauds du laser : la sciure prendrait feu dedans. Rien n’est essayé.' },
  { id: 'aspirateur', label: 'Aspirateur Kärcher', group: 'Machines', info: 'Kärcher WD 6 P S, 1300 W, cuve de 30 L, sous la table à droite de la scie. Il roule : pas de poutre basse devant lui. Sans sac, avec son filtre plissé, qui se décolmate au bouton. Sa prise démarre l’aspirateur avec l’outil branché dessus : 2100 W au plus. Il est branché sur la multiprise de V10 et la scie sur celle de V8 : là, il ne démarre pas tout seul. Pour qu’il parte avec la machine, mets-le sur « Auto » et branche-la dans la prise auto, à droite de la scie. Débranche la rallonge devant lui avant de le sortir. Tailles de sa fiche, forme d’après photos.' },
  { id: 'tuyaux', label: 'Tuyaux des copeaux', group: 'Machines', info: 'Tuyaux souples à demeure : un sur la scie, un sur l’affleureuse, et deux arrivées devant, sous l’établi, pour un tuyau à main avec un embout fin : une à gauche, à droite du laser, une à droite, sous la table du bout. Chacune est un manchon rigide, un bout de tube PVC collé dans une planchette vissée à la poutre : elle ne bouge pas quand tu branches. Aucun trou dans le fond, sauf celui de l’affleureuse. Leurs bouts sont tenus devant par une planche percée de quatre trous, vissée au-dessus de l’aspirateur : branche le flexible de la caisse à copeaux sur un seul à la fois, avec un manchon. Débranche le tuyau avant de sortir la machine. Laisse assez de mou à celui de la scie : sa tête bouge et tourne. Diamètres supposés, 35 mm dedans.' },
  ...M_INFO.map((m): Part => ({ id: m.id, label: m.label, group: 'Machines', info: m.info })),
  { id: 'range-châssis', label: 'Châssis du range-bois', group: 'Range-bois', info: 'Contre le mur d’en face, face à l’établi. Distance entre les deux murs mesurée rapidement : à refaire avant de couper. Chevrons à 58 × 64 et boulons noyés, comme l’établi. À FIXER AU MUR par ses trois lisses avant de charger. Ne grimpe jamais dessus, ne te pends pas aux bras.' },
  { id: 'range-casiers', label: 'Casiers et planchers du range-bois', group: 'Range-bois', info: 'MDF de 15 mm et lambourdes à 34 × 58. Derrière, un plancher plat d’un bout à l’autre pour glisser les plaques de plâtre ; devant, un pour les panneaux et trois casiers pour les chutes. Vis noyées. Le MDF craint l’eau : jamais au sol.' },
  { id: 'range-boulons', label: 'Boulons du range-bois', group: 'Range-bois', info: 'M8 × 100, les mêmes que ceux du châssis, noyés de 17 mm. Deux par croisement, en diagonale ; un seul pour les poteaux du milieu.' },
  { id: 'range-pieds', label: 'Pieds du range-bois', group: 'Range-bois', info: 'Les mêmes pieds M10 que l’établi, un par poteau, à mi-course. Règle-les d’abord, puis seulement serre les fixations au mur.' },
  { id: 'range-mur', label: 'Fixations au mur du range-bois', group: 'Range-bois', info: 'OBLIGATOIRES avant de charger : sans elles, il bascule. Trois par morceau de lisse. Vis et chevilles se choisissent une fois le mur connu : le dessin montre seulement leur place.' },
  { id: 'râtelier', label: 'Râtelier à serre-joints', group: 'Mur du fond', info: 'Contre le mur du fond, sous l’échelle, à côté de la table de ping-pong. Un chevron fixé au mur et deux épaisseurs de contreplaqué de 3 mm collées, à douze fentes de 12 mm : six petits serre-joints, deux de 50, deux de 80, deux de 100. La barre entre dans la fente, la mâchoire fixe se pose dessus, vers le mur. Dessous, une tablette où pincer les petites presses. Pas essayé : mesure tes barres avant de couper les fentes. Ne t’y accroche pas.' },
  { id: 'ping-pong', label: 'Table de ping-pong', group: 'Mur du fond', info: 'La tienne, pliée, contre le mur du fond. Modèle inconnu : 70 cm au plus large, en bas, ta mesure ; longueur et hauteur supposées, 160 cm, à mesurer pliée. Entre le range-bois et le mur : tire-la dans l’allée, puis roule-la vers la porte. Freins serrés et sécurité de pliage en place.' },
  { id: 'échelle', label: 'Échelle', group: 'Mur du fond', info: 'La tienne : deux morceaux de 2,60 m, l’un dans l’autre, accrochés au mur du fond, derrière la ping-pong. Deux crochets solides et une sangle. Largeur du pied, épaisseur et poids supposés.' },
  { id: 'range-bois', label: 'Bois d’exemple', group: 'Range-bois', info: 'Seulement pour voir ce que ça donne : ni compté, ni à acheter. Les bouts qui dépassent sont à signaler, à hauteur de tête.' },
  { id: 'gabarits', label: 'Gabarits de perçage', group: 'Gabarits', info: 'Contreplaqué de 3 mm, au laser. Le critérium passe dans les croix et marque les trous des boulons et des réglages, des deux côtés. Avec un fond, il bute au bout du chevron ; fermé sur quatre côtés, il coulisse jusqu’à un trait. Les repères gravés dessus disent sur quels chevrons il sert. Plans et cotes : page Gabarits. Pas encore essayés.' },
  { id: 'traits', label: 'Traits de pose', group: 'Gabarits', info: 'Trait à tracer sur le chevron, à l’équerre, là où le gabarit ne bute pas. Sa distance est écrite à côté, en mm, et la flèche montre le bout d’où mesurer. Le gabarit se pose après le trait, du côté opposé au bout mesuré.' },
]
export interface Unit {
  key: string
  label: string
  /** Sa propre fiche, à la place de celle de la machine. */
  info?: string
}
const paint = (color: number, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
/** MDF du fond. */
const fibre = underInk(paint(0xb58f63, 0.9))
const LOOKS: Record<Exclude<Look, 'bois'>, THREE.Material> = { alu: paint(0xc9cdd1, 0.45, 0.5), fonte: paint(0x8b9197, 0.5, 0.5), noir: paint(0x26282b), vert: paint(0x1f5f43), bleu: paint(0x2f5d8a), rouge: paint(0xc02a1d), acier: paint(0xb4b9be, 0.35, 0.8), jaune: paint(0xe0a81c) }

/** Distance écrite à côté d'un trait de pose. */
const LABEL = { long: 56, high: 28 }

/** Planche de contreplaqué, à plat ou debout : ses couches ne se voient que sur son chant. */
const sheet = (from: P3, to: P3, mdf = false, holes: number[][] = []) => {
  const [w, h, d] = to.map((v, i) => v - from[i])
  const thin = Math.min(w, h, d)
  if (h === thin && !mdf) return board(from, to)
  if (h === thin) {
    const flat = new THREE.Shape([[0, 0], [w, 0], [w, d], [0, d]].map(([x, y]) => new THREE.Vector2(x, y)))
    // trous ronds : x, z et diamètre
    for (const [x, z, size] of holes) flat.holes.push(new THREE.Path().absarc(x - from[0], to[2] - z, size / 2, 0, 2 * Math.PI, true))
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(flat, { depth: thin, bevelEnabled: false, curveSegments: 24 }), fibre)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(from[0], from[1], to[2])
    inkEdges(mesh, flat, thin, 24)
    return mesh
  }
  const wide = w === thin ? d : w
  const shape = new THREE.Shape()
  shape.moveTo(0, 0).lineTo(wide, 0).lineTo(wide, h)
  shape.lineTo(0, h).closePath()
  // trous ronds d'une planche debout, de face : x, y et diamètre
  if (d === thin) for (const [x, y, size] of holes) shape.holes.push(new THREE.Path().absarc(x - from[0], y - from[1], size / 2, 0, 2 * Math.PI, true))
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thin, bevelEnabled: false, curveSegments: 24 }), mdf ? fibre : plywood())
  if (w === thin) mesh.rotation.y = Math.PI / 2
  mesh.position.set(from[0], from[1], w === thin ? to[2] : from[2])
  inkEdges(mesh, shape, thin, 24)
  return mesh
}
/** Trous des réglages de niveau dans un chevron : à travers la poutre, ou par-dessous, pour l'insert. */
const levelHoles = (l: Layout, p: Piece) =>
  l.bolts.filter((b) => b.use === 'Niveau' && b.through.includes(p)).map((b) => {
    const beam = Math.abs(p.from[1] - b.at[1]) < 1
    return { at: [b.at[0], p.from[1], b.at[2]] as P3, axis: 1 as const, out: -1, depth: LEVEL_HOLE.deep, radius: (beam ? LEVEL_HOLE.beam : LEVEL_HOLE.insert) / 2, through: beam }
  })
/** Cylindre le long de y, de `y` à `y + h`. */
const rod = (r: number, h: number, y: number, sides = quality.small ? 8 : 16) => new THREE.CylinderGeometry(r, r, h, sides).translate(0, y + h / 2, 0)
const HEX = 6.5 / Math.cos(Math.PI / 6)
const pocketsOf = (l: Layout, p: Piece) =>
  l.bolts.filter((b) => b.sunk && b.through.includes(p)).map((b) => {
    const axis = b.dir.findIndex((v) => v) as 0 | 1 | 2
    const first = b.through[0] === p
    return { at: b.at.map((v, k) => v + b.dir[k] * (first ? -b.sunk : b.grip + b.sunk)) as P3, axis, out: first ? -b.dir[axis] : b.dir[axis], depth: b.sunk, radius: POCKET.radius }
  })

/** Machine choisie dans chaque place ; `null` : vide. */
export type Choice = [centre: MachineId | null, droite: MachineId | null, gauche: MachineId | null]
/** Tout l'établi, pour des tailles et des machines données. `router` : la vraie table d'affleureuse. */
export const createMachine = (l: Layout, choice: Choice, router: RouterTable | null) => {
  const pine = underInk(woodMaterials().face)
  const steel = material('acier')
  const group = new THREE.Group()
  /** Ce qui glisse, place par place : cadre et machine. */
  const drawers = l.bays.map(() => new THREE.Group())
  group.add(...drawers)
  const meshes: THREE.Mesh[] = []
  const put = (part: string, key: string, label: string, o: THREE.Object3D, parent: THREE.Object3D = group, info?: string) => {
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return
      c.castShadow = c.receiveShadow = true
      Object.assign(c.userData, { part: PARTS.find((p) => p.id === part), unit: { key, label, info } satisfies Unit })
      meshes.push(c)
    })
    parent.add(o)
  }
  /** La rallonge à butée, à droite de la scie : la même glisse à gauche. */
  const arm = new THREE.Group()
  // ---- bois ----
  const held = stayScrews(l)
  l.pieces.forEach((p, i) => {
    if (p.name === 'Plaque arrière') return put('plaque', `plaque-${i}`, `Plaque arrière : ${Math.round(p.to[0] - p.from[0])} × ${p.to[1] - p.from[1]} mm`, sheet(p.from, p.to, true))
    if (p.name === 'Bout de l’étagère') return put('étagère', `étagère-${i}`, `Bout de l’étagère : ${p.to[2] - p.from[2]} × ${p.to[1] - p.from[1]} mm, collé`, sheet(p.from, p.to, true))
    if (p.name === 'Étagère') return put('étagère', `étagère-${i}`, `Étagère : ${Math.round(p.to[0] - p.from[0])} × ${SHELF.depth} mm`, sheet(p.from, p.to, true))
    const size = p.to.map((v, a) => v - p.from[a])
    const o = new THREE.Group()
    if (p.name === 'Fond') {
      const [w, h] = size
      const cut = p.bite && [p.bite.from - p.from[0], p.bite.to - p.from[0], p.bite.up - p.from[1]]
      const shape = new THREE.Shape([[0, 0], ...(cut ? [[cut[0], 0], [cut[0], cut[2]], [cut[1], cut[2]], [cut[1], 0]] : []), [w, 0], [w, h], [0, h]].map(([x, y]) => new THREE.Vector2(x, y)))
      // les trous des tuyaux
      for (const q of holesOf(l).filter((h) => h.x > p.from[0] && h.x < p.to[0])) shape.holes.push(new THREE.Path().absarc(q.x - p.from[0], q.y - p.from[1], HOLE.radius, 0, 2 * Math.PI, true) as THREE.Path)
      const sheet = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: size[2], bevelEnabled: false }), fibre)
      sheet.position.set(...p.from)
      inkEdges(sheet, shape, size[2], 12)
      o.add(sheet)
    } else if (p.hole) {
      // la planche percée à la taille de la perceuse
      const { from, to, back, front } = p.hole
      const shape = new THREE.Shape([[p.from[0], p.from[2]], [p.to[0], p.from[2]], [p.to[0], p.to[2]], [p.from[0], p.to[2]]].map(([x, z]) => new THREE.Vector2(x, -z)))
      shape.holes.push(new THREE.Path([[from, back], [from, front], [to, front], [to, back]].map(([x, z]) => new THREE.Vector2(x, -z))))
      // les inserts des brides, à sa droite et à sa gauche
      for (const [x, z] of clampHoles(l)) shape.holes.push(new THREE.Path().absarc(x, -z, DRILL_CLAMP.insert, 0, 2 * Math.PI, true) as THREE.Path)
      const top = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: size[1], bevelEnabled: false }), plywood())
      top.rotation.x = -Math.PI / 2
      top.position.y = p.from[1]
      inkEdges(top, shape, size[1], 12)
      o.add(top)
    } else if (!p.mark) {
      o.add(board(p.from, p.to))
      if (p.part === 'bandes') o.add(...bandScrews(p).map(([x, z]) => tieRod(paint(0x8d9297, 0.4, 0.7), 4, [x, p.from[1] - 0.05, z], [x, p.from[1] + 2, z])))
    }
    else {
      const near = l.crossings.filter((c) => c.beam === p || c.post === p).map((c) => (c.beam === p ? c.post : c.beam))
      const pockets = [...pocketsOf(l, p), ...levelHoles(l, p), ...clampPockets(l, p), ...holesIn(p, held), ...l.pierced.filter((q) => q.stay === p).map((q) => ({ at: [q.x, SOCKETS.lane, p.to[2]] as P3, axis: 2 as const, out: 1 as const, depth: p.to[2] - p.from[2], radius: SOCKETS.hole, through: true })), ...(p.to[2] === 0 && /^(fleur|traverses)$/.test(p.part) ? stopPockets().filter(({ at }) => at[0] > p.from[0] && at[0] < p.to[0]) : [])]
      if (p.notch) {
        // entaillée : ses trois morceaux, sous les arêtes d'une seule pièce
        const { from, to, down, axis = 0 } = p.notch
        for (const q of solidsOf(p)) {
          const part = block(q.from, q.to, pine, null, pockets.filter(({ at }) => at[axis] > q.from[axis] && at[axis] < q.to[axis]))
          part.clear()
          o.add(part)
        }
        const whole = block(p.from, p.to, pine, axis ? null : { at: [(from + to) / 2], width: to - from, depth: p.to[1] - down })
        const lines = new THREE.Group()
        lines.position.copy(whole.position)
        lines.add(...whole.children)
        o.add(lines)
      } else o.add(block(p.from, p.to, pine, null, pockets))
      const names = letters(p, near)
      for (const m of names) {
        m.userData.name = true
        m.visible = false
      }
      o.add(...names)
    }
    put(p.part, `bois-${i}`, p.mark ? `${p.mark} · ${p.name} : ${THIN} × ${TALL}, ${Math.round(Math.max(...size))} mm` : `${p.name} : ${[...size].sort((a, b) => b - a).slice(0, 2).map(Math.round).join(' × ')} mm`, o)
  })
  // ---- boulons du châssis, une forme par épaisseur serrée ; tiges des réglages ----
  const shapes = new Map<string, THREE.BufferGeometry>()
  l.bolts.forEach((b, i) => {
    let g = shapes.get(b.use + b.grip)
    if (!g) {
      const list = [rod(4, b.length, -b.over), rod(8.4, WASHER, -WASHER), rod(HEX, BOLT.head, -WASHER - BOLT.head, 6)]
      if (b.sunk) list.push(rod(8.4, WASHER, b.grip), rod(HEX, NUT, b.grip + WASHER, 6))
      else list.push(rod(8.4, WASHER, TALL), rod(HEX, LOCKNUT, TALL + WASHER, 6), rod(8.4, WASHER, b.grip - WASHER), rod(HEX, NUT, b.grip - WASHER - NUT, 6))
      const merged = new THREE.Group()
      merged.add(...list.map((q) => new THREE.Mesh(q, steel)))
      fuse(merged)
      shapes.set(b.use + b.grip, (g = (merged.children[0] as THREE.Mesh).geometry))
    }
    const mesh = new THREE.Mesh(g, steel)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...b.dir))
    mesh.position.set(...b.at)
    put(b.sunk ? 'boulons' : 'niveau', `tige-${i}`, b.sunk ? `Châssis : boulon M8 × ${b.length}, tête hexagonale` : `Réglage de niveau : vis M8 × ${b.length}, filetée jusqu’à la tête`, mesh)
  })
  const foot = new THREE.Group()
  foot.add(...[rod(5, 60, 23), new THREE.CylinderGeometry(9, 19, 19, 20).translate(0, 9.5, 0), rod(9.5, 8, 24, 6), rod(9.5, 8, FOOT - 8, 6)].map((g) => new THREE.Mesh(g, steel)))
  fuse(foot)
  l.posts.forEach((p, i) => {
    const o = new THREE.Mesh((foot.children[0] as THREE.Mesh).geometry, steel)
    o.position.set((p.from[0] + p.to[0]) / 2, p.from[1] - FOOT, (p.from[2] + p.to[2]) / 2)
    put('pieds', `pied-${i}`, 'Pied réglable M10', o)
  })
  group.add(createWoodRack(l, pine, fibre, steel, (foot.children[0] as THREE.Mesh).geometry, put))
  group.add(createClampRack(l, pine, steel, put))
  // six pour le chevron d'appui : rangés ou serrés, jamais les deux ; les autres y restent
  createHungClamps(l).forEach((o, i) => put(i < 6 ? 'appui-rangé' : 'râtelier', `râtelier-serre-joint-${i}`, HUNG[i] ? `Exemple : serre-joint de ${HUNG[i]}, rangé` : 'Exemple : petit serre-joint, rangé', o, group, 'Pour voir : sa forme et la longueur de sa barre sont estimées.'))

  // ---- prises et interrupteur général : en saillie, devant, sous le bord des plateaux ----
  l.outlets.forEach(({ x, main, from, to }, i) => {
    const o = createSurface(main)
    o.position.set(x, (from[1] + to[1]) / 2, to[2])
    put('prises', main ? 'interrupteur' : `prises-${i}`, main ? 'Interrupteur général : coupe tout l’établi' : 'Prise simple, en saillie', o)
  })

  const extinguisher = createExtinguisher()
  extinguisher.position.set(...l.extinguisher)
  put('extincteur', 'extincteur', 'Extincteur à poudre de 2 kg', extinguisher)

  l.lamps.forEach((q, i) => {
    const o = createLamp(q.to)
    o.position.set(q.x, BACK.height - BACK.below, -l.settings.depth)
    put('lampes', `lampe-${i}`, 'Lampe à col de cygne', o)
  })

  for (const t of TRAYS) {
    const o = createTray(t)
    o.position.set(...cornerOf(t, l.settings.depth))
    put('boîtes', `boîte-${t.id}`, `${t.label} : ${t.wide} × ${t.deep} × ${t.high} mm`, o)
  }

  const bits = createCase()
  const nest = cornerOf(TRAYS[0], l.settings.depth)
  bits.position.set(nest[0] + BOX.wall + CASE.play, nest[1] + BOX.wall, nest[2] + BOX.wall + CASE.play)
  put('boîtes', 'mèches', `Étui à mèches, de 2 à 10 mm : ${CASE.wide} × ${CASE.deep} × ${CASE.high} mm`, bits)
  for (const [kind, id, name] of [['driver', 'visseuse', 'Visseuse à chocs DeWalt DCF840'], ['drill', 'perceuse', 'Perceuse à percussion DeWalt DCD778']] as const) {
    const t = TRAYS.find((q) => q.id === id)!
    const o = createGun(kind)
    const [x, y, z] = cornerOf(t, l.settings.depth)
    o.position.set(x + t.wide / 2, y + BOX.wall, z + BOX.wall + GUN.play - GUN.back)
    put('boîtes', id, `${name}, avec sa batterie`, o)
  }
  for (const [id, label, make] of [['niveau', 'Niveau laser Dexter à croix verte', createLevel], ['chargeur-1', 'Chargeur DeWalt et sa batterie', createCharger], ['chargeur-2', 'Chargeur DeWalt et sa batterie', createCharger]] as const) {
    const t = TRAYS.find((q) => q.id === id)!
    const [x, y, z] = cornerOf(t, l.settings.depth)
    const o = make()
    o.position.set(x + t.wide / 2, y + BOX.wall, z + BOX.wall + 1)
    put('boîtes', id, label, o)
  }
  {
    const t = TRAYS.find((q) => q.id === 'crayons')!
    const [x, y, z] = cornerOf(t, l.settings.depth)
    const [knives, pencils] = [createCutters(), createPencils(t.high)]
    knives.position.set(x + BOX.wall, y + BOX.wall, z + BOX.wall)
    pencils.position.set(x, y, z)
    put('boîtes', 'cutters', 'Trois cutters, lame rentrée', knives)
    put('boîtes', 'crayons', 'Crayons', pencils)
  }
  for (const { tool, from } of toolBoxes(l)) {
    const o = createToolBox(tool)
    o.position.set(...from)
    put('outils', `outil-${tool.id}`, `${tool.name}, ${tool.text} : ${tool.size[0]} × ${tool.size[2]} × ${tool.size[1]} mm`, o)
  }
  const square = createSquare()
  fuse(square)
  const shelf = l.pieces.find((p) => p.name === 'Étagère')!
  const plate = l.pieces.find((p) => p.name === 'Plaque arrière')!
  square.position.set(SQUARE.x, shelf.to[1], (plate.to[2] - l.settings.depth - PANEL) / 2)
  put('équerre', 'équerre', 'Équerre Dexter de 40 cm', square)
  const ruler = createRuler()
  // contre le dos du fond, et elle dépasse à droite
  ruler.position.set(l.right + RULER.over - RULER.long, shelf.to[1], -l.settings.depth - PANEL - 8)
  for (const [key, label, o] of [['règle', 'Règle Dexter de 1 m', ruler], ['mètre', 'Mètre ruban Dexter de 5 m', createTape()], ['télémètre', 'Télémètre laser Dexter de 20 m', createRange()]] as const) {
    if (o !== ruler) o.position.set(key === 'mètre' ? TAPE.x : RANGE.x, shelf.to[1], (plate.to[2] - l.settings.depth - PANEL) / 2)
    fuse(o)
    put('équerre', key, label, o)
  }

  // ---- multiprises, groupe technique et câbles ; le câble de la scie est avec elle ----
  {
    const { strips, hub, auto, z, cords, junctions, ties } = power(l)
    strips.forEach(({ x, dir }, i) => {
      const o = createOutlets(POWER_STRIP, dir, false, LABELS[i])
      o.position.set(x, 0, z)
      put('multiprises', `multiprise-${i}`, `Multiprise de ${POWER_STRIP.count}, sur ${i ? 'V10' : 'V8'}`, o)
    })
    const low = createHub()
    low.position.set(hub.x, 0, z)
    put('technique', 'technique', 'Groupe de prises technique', low)
    const socket = createAuto()
    socket.position.set((auto.from[0] + auto.to[0]) / 2, auto.from[1], auto.from[2])
    put('multiprises', 'prise-auto', 'Prise auto : branche la machine ici, l’aspirateur part avec elle', socket)
    const end = new THREE.Group().add(...plug(0, 0, 0, 1))
    end.rotation.y = -Math.PI / 2
    end.position.set(...auto.inlet)
    put('multiprises', 'prise-auto-fiche', 'Prise auto : sa fiche, dans la prise de l’aspirateur', end)
    const loose = (list: THREE.Object3D[]) => new THREE.Group().add(...list)
    cords.forEach((c, i) => {
      const parts: THREE.Object3D[] = [cable(c.way, c.kind)]
      if (c.plug) parts.push(...plug(c.plug.x, c.plug.y, z, c.plug.dir))
      put(c.kind === 'main' ? 'technique' : c.kind === 'lead' ? 'multiprises' : 'lampes', `câble-${i}`, `${c.label}${c.kind === 'main' ? ` (${markOf(c.label)})` : ''} : ${(c.long / 1000).toFixed(1).replace('.', ',')} m`, loose(parts))
    })
    junctions.forEach((j, i) => put('technique', `dérivation-${i}`, 'Boîte de dérivation', createJunction(j)))
    const held = loose(ties.flatMap(createTie))
    fuse(held)
    put('technique', 'attaches', `Attaches à clouer : ${ties.length}`, held)
  }

  put('vis', 'vis-renforts', `Vis à bois des renforts, avec de la colle : ${held.length}`, createScrews(held))
  l.stays.forEach((r, i) => put('traverses', `renfort-${i}`, `${r.what} : lambourde de ${Math.round(r.to[0] - r.from[0])} mm`, block(r.from, r.to, pine)))
  createTunnel(l, pine).forEach(({ what, object }, i) => put('appui-trou', `appui-trou-${i}`, what, object))
  const stored = createStored(l, pine, steel)
  put('appui-rangé', 'appui-rangé', 'A1 · Chevron d’appui, rangé', stored.beam)
  put('boulons', 'appui-vis', `Rangement du chevron d’appui : vis M8 × ${HANG.long}, filetée jusqu’à la tête`, stored.screw)
  risersStored(l).forEach((p, i) => put('appui-rangé', `appui-rangé-${i}`, `${p.name}, rangé`, block(p.from, p.to, pine)))
  const parked = createOutriggerHung(l, pine)
  put('rallonge-rangée', 'rallonge-rangée', 'Rallonge à butée, rangée', parked.tool)
  put('range-mur', 'rallonge-crochets', 'Rallonge à butée : deux crochets, fixation au mur à choisir selon le mur', parked.hooks)
  createStopHoles(steel).forEach(({ what, object }, i) => put('trous-butée', `trous-butée-${i}`, what, object))
  // la vraie butée, celle de son projet, sans ses câbles
  const auto = createStop(router?.take ?? null)
  const plank = createPlank()
  const [autoStop, autoArm] = [new THREE.Group(), new THREE.Group()]
  autoStop.add(autoArm)
  group.add(autoStop)
  auto.chunks.filter((c) => c.part !== 'cables').forEach(({ part, what, home, object }, i) => {
    // des dizaines de vis : d'un seul tenant, pour que la vue reste fluide
    if (part === 'visserie' || part === 'rail') fuse(object)
    put('butée-auto', `butée-auto-${i}`, what, object, { tool: autoStop, arm: autoArm, lock: autoStop }[home], STOP_PARTS.find((p) => p.id === part)?.info)
  })
  put('butée-auto', 'butée-auto-planche', 'Exemple : planche 140 × 27 contre la butée', new THREE.Group().add(plank.mesh))
  const setStop = (s: StopPlace, u: number) => {
    autoStop.position.x = s.x
    autoArm.position.x = u
    auto.turn(u)
    plank.fit(s, u)
  }
  setStop(STOP_PLACES[0], 0)
  createRodVise(pine, fibre, steel).forEach(({ what, object }, i) => put('cale-tige', `cale-tige-${i}`, what, object))
  put('brides-trous', 'brides-trous', `Inserts M8 des brides : ${2 * DRILL_CLAMP.holes.length}`, createClampHoles(l, steel))
  createDrillClamps(pine, fibre, steel).forEach(({ what, object }, i) => {
    object.position.x = l.bays[2].x
    put('brides', `brides-${i}`, what, object)
  })
  createHandSaws().forEach(({ what, object }) => put('scies-main', what, what, object))
  const shelved = createGuideStored(l, fibre, steel)
  put('appui-rangé', 'guide-rangé', 'Guide de scie, rangé', shelved.guide)
  put('appui-rangé', 'patin-rangé', 'Patin de la scie, rangé', shelved.sled)
  const support = perch(l)
  put('poutres', 'appui-support', `${support.mark} · ${support.name} : ${Math.round(support.to[0] - support.from[0])} mm`, new THREE.Group().add(...support.solids.map((q) => block(q.from, q.to, pine))))
  put('vis', 'appui-support-vis', `Vis à bois du support des rehausseurs, avec de la colle : ${perchScrews(l).length}`, createScrews(perchScrews(l)))
  /** La coupe d'exemple choisie : la planche, ses rehausseurs, le guide et les serre-joints se remettent en place. */
  let example: THREE.Object3D[] = []
  let sawing: (t: number | null) => void = () => {}
  /** La planche posée sur le chevron d'appui vient du range-bois : elle n'y est plus. */
  let taken = ''
  const tryCut = (n: number) => {
    for (const o of example) {
      o.traverse((c) => {
        if (!(c instanceof THREE.Mesh)) return
        c.geometry.dispose()
        meshes.splice(meshes.indexOf(c), 1)
      })
      group.remove(o)
    }
    const samples = [...createProps(l, pine, TRIALS[n]), ...createGuide(l, fibre, steel, TRIALS[n])]
    const run = createCutRun(l, samples, TRIALS[n])
    sawing = run.pose
    const support = [...samples, ...run.chunks]
    support.forEach(({ what, object, info }, i) => put('appui', `appui-${i}`, what, object, group, info))
    example = support.map((s) => s.object)
    taken = `range-exemple-${sampleOf(l, TRIALS[n].wide)}`
  }
  tryCut(0)
  l.rails.forEach((r, i) => put('butée', `rail-${i}`, `${r.what} : lambourde de ${Math.round(Math.max(r.to[0] - r.from[0], r.to[2] - r.from[2]))} mm`, block(r.from, r.to, pine)))
  const bins = l.bins.map(({ at, high }, i) => {
    const o = createBin(high)
    o.position.set(...at)
    const use = BIN_USES[i]
    if (use) {
      const sign = createSign(use.name, 200, 44)
      sign.position.set(0, (10 + high * 0.44) / 2, BIN.long / 2 - 9.5)
      o.add(sign)
    }
    put('bacs', `bac-${i}`, `${use ? `${use.name} : ${use.what}` : 'Vide'}. Bac Euronorm ${high === BIN.high ? 60 : 40} L : ${BIN.long} × ${BIN.wide} × ${high} mm`, o)
    if (!i) {
      const keys = createWrenches()
      keys.position.set(0, 10, 0)
      put('bacs', 'clés-plates', 'Clés plates Kenston, 6 à 22 mm', keys, o)
    }
    return { o, z: at[2] }
  })
  // ---- caisse à copeaux : la plaque s'enlève, le bac se tire devant ; le couvercle se lève une fois la caisse sortie ----
  const [crate, cover, tray, flap] = [new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()]
  crate.add(cover, tray, flap)
  group.add(crate)
  {
    const { walls, lid, door, bin, frame, middle, wings } = separatorBox(l)
    const size = ({ from, to }: { from: P3; to: P3 }) => to.map((v, i) => Math.round(v - from[i])).sort((a, b) => b - a).slice(0, 2).join(' × ')
    const holesOf = (k: { what: string }) => (k === lid ? LID_HOLES.map(([x, z, size]) => [middle[0] + x, middle[1] + z, size]) : k === door ? wings.map(([x, y]) => [x, y, WING.bore]) : k.what.endsWith('traverse de devant') ? wings.map(([x, y]) => [x, y, WING.nut]) : [])
    ;[...walls, lid, door, ...frame].forEach((k, i) => put('séparateur', `caisse-${i}`, `${k.what} : ${size(k)} mm`, sheet(k.from, k.to, !k.ply, holesOf(k)), k === lid ? cover : k === door ? flap : crate))
    // son nom, sur la plaque, comme sur les bacs, à la demande de l'utilisateur
    const sign = createSign('Copeaux', 240, 53)
    sign.position.set(middle[0], (door.from[1] + door.to[1]) / 2 - 20, door.to[2] + 0.5)
    put('séparateur', 'caisse-nom', 'Étiquette « Copeaux », sur la plaque de devant', sign, flap)
    wings.forEach(([x, y], i) => {
      const [wing, claw] = [createWing(), createClaw()]
      wing.position.set(x, y, door.to[2])
      claw.position.set(x, y, door.from[2] - PANEL)
      put('séparateur', `caisse-papillon-${i}`, `Vis papillon M${WING.size} × ${WING.long}, avec rondelle : elle tient la plaque de devant`, wing, flap)
      put('séparateur', `caisse-griffes-${i}`, `Écrou à griffes M${WING.size}, enfoncé au marteau par l’intérieur, derrière la traverse`, claw, crate)
    })
    const low = createBin(TUB.tall, TUB.size)
    low.position.set((bin.from[0] + bin.to[0]) / 2, bin.from[1], (bin.from[2] + bin.to[2]) / 2)
    put('séparateur', 'caisse-bac', `Bac à copeaux, Euronorm ${TUB.litres} L, parois pleines : ${TUB.size.long} × ${TUB.size.wide} × ${TUB.tall} mm`, low, tray)
    const stuck = createBinTape(TUB.tall, TUB.size)
    stuck.position.copy(low.position)
    put('séparateur', 'caisse-bac-scotch', 'Scotch, dehors, sur les deux poignées du bac : les copeaux n’en sortent pas', stuck, tray)
    for (const { key, label, object } of createSwirl(l)) put('séparateur', `caisse-${key}`, label, object, cover)
  }

  const [laser, mill]: THREE.Object3D[][] = [[], []]
  for (const { what, object } of createLaser()) {
    object.position.set(l.laser.x, l.laser.shelf.to[1], -LASER.front - LASER.depth / 2)
    put('laser', `laser-${what}`, what, object)
    laser.push(object)
  }
  for (const { what, object } of createMill()) {
    object.position.set(l.mill.x, l.mill.shelf.to[1], -MILL.front - MILL.depth / 2)
    put('cnc', `cnc-${what}`, what, object)
    mill.push(object)
  }
  // leur cordon, montré quand la machine est sur la table
  const leads = ([['Laser', 'laser'], ['CNC', 'cnc']] as const).map(([name, id]) => {
    const all = new THREE.Group()
    group.add(all)
    const way = tableLead(l, id)
    const o = new THREE.Group()
    const end = new THREE.Group()
    end.add(...plug(0, 0, 0, 1))
    end.rotation.y = -Math.PI / 2
    end.position.set(way[0][0], way[0][1], way[0][2] - POWER_STRIP.plug.long)
    o.add(cable(way, 'lead'), end)
    put('prises', `cordon-${name}`, `${name} : cordon, dans la prise du bout de gauche`, o, all)
    return all
  })
  for (const { what, from, to } of [l.laser.shelf, l.mill.shelf, l.rack.shelf]) put('butée', what, `${what}, en MDF : ${Math.round(to[0] - from[0])} × ${Math.round(to[2] - from[2])} mm`, sheet(from, to, true))
  const { lip } = l.rack
  put('butée', 'baguette', `${lip.what} : ${lip.to[1] - lip.from[1]} mm de haut, collée`, sheet(lip.from, lip.to, true))
  for (const { what, object } of createVacuum()) {
    object.position.set(l.vacuum, l.ground(l.vacuum), -VACUUM.front - VACUUM.depth / 2)
    object.rotation.z = Math.atan((l.ground(l.vacuum + 150) - l.ground(l.vacuum - 150)) / 300)
    put('aspirateur', `aspirateur-${what}`, what, object)
  }

  // ---- gabarits de perçage, posés sur la table de droite, et leurs traits sur les chevrons, à la demande de l'utilisateur ; cachés au départ ----
  const spot2 = { x: 0, z: 0 }
  const count = new Map<string, number>()
  for (const p of poses(l)) count.set(p.jig.name, (count.get(p.jig.name) ?? 0) + 1)
  JIGS.forEach((j) => {
    const { object, rise } = createJig(j, wordsOf(j))
    if (spot2.x + j.length > 660) Object.assign(spot2, { x: 0, z: spot2.z - 105 })
    object.position.set(l.right - 690 + spot2.x, rise, -30 + spot2.z)
    spot2.x += j.length + 26
    put('gabarits', `gabarit-${j.name}`, `Gabarit ${j.name}, ${j.middle ? 'contre un trait' : 'en butée'} : ${count.get(j.name)} poses`, object)
  })
  // la boîte ne se voit pas : elle sert au clic et à « Voir »
  const clear = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false })
  /** Distance d'un trait, en mm, écrite sur les quatre faces entre lui et le bout d'où elle se mesure, que montre la flèche : à la demande de l'utilisateur. */
  const inks = new Map<string, THREE.Material>()
  const distances = (edge: number, axis: 0 | 1 | 2, half: P3): THREE.Mesh[] => {
    const up = new THREE.Vector3(0, 1, 0)
    // vers le bout mesuré : la gauche, le haut, ou le devant
    const start = new THREE.Vector3().setComponent(axis, axis ? 1 : -1)
    return ([0, 1, 2] as const).filter((k) => k !== axis).flatMap((k) => [-1, 1].map((dir) => {
      const face = new THREE.Vector3().setComponent(k, dir)
      const right = k === 1 ? start.clone().negate() : new THREE.Vector3().crossVectors(up, face)
      const arrow = axis === 1 ? '↑' : right.dot(start) > 0 ? '→' : '←'
      const text = nb(edge, Number.isInteger(edge) ? 0 : Number.isInteger(edge * 10) ? 1 : 2)
      const words = arrow === '→' ? `${text} ${arrow}` : `${arrow} ${text}`
      if (!inks.has(words)) {
        const map = canvasTexture(256, 128, (c) => {
          c.fillStyle = '#c02a1d'
          c.font = '600 62px system-ui, sans-serif'
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          c.fillText(words, 128, 66, 248)
        })
        inks.set(words, new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }))
      }
      const label = new THREE.Mesh(new THREE.PlaneGeometry(LABEL.long, LABEL.high), inks.get(words))
      label.name = 'distance'
      // un trait près du bout : écrit plus petit, pour tenir entre les deux
      const small = axis === 1 ? 1 : Math.min(1, (edge - 4) / LABEL.long)
      label.scale.setScalar(small)
      label.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, new THREE.Vector3().crossVectors(face, right), face))
      label.position.copy(face).multiplyScalar(half[k] + 0.3).addScaledVector(start, ((axis === 1 ? LABEL.high : LABEL.long) * small) / 2 + 2)
      return label
    }))
  }
  traits(l).forEach(({ piece, axis, edge, at, jigs }, i) => {
    const [a, b] = [piece.from.map((v) => v - 0.6) as P3, piece.to.map((v) => v + 0.6) as P3]
    ;[a[axis], b[axis]] = [at - 1, at + 1]
    const o = box(clear, a, b)
    o.add(redLine(a, b, axis), ...distances(edge, axis, a.map((v, k) => (b[k] - v) / 2) as P3))
    put('traits', `pose-${i}`, `${piece.mark} · Trait à ${nb(edge, Number.isInteger(edge) ? 0 : 1)} mm ${FROM[axis]}, pour ${jigs.join(' et ')}`, o)
  })

  // ---- trait d'alignement : son bord de derrière est pile dans le prolongement du guide de la scie, à la demande de l'utilisateur ----
  // aussi fin qu'une arête, à sa demande ; la boîte ne se voit pas, elle sert au survol
  const mark = (a: number, b: number) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.3, GUIDE_LINE.wide), clear)
    const back = -GUIDE_LINE.wide / 2
    line.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3((a - b) / 2, 0.2, back), new THREE.Vector3((b - a) / 2, 0.2, back)]), RED))
    line.position.set((a + b) / 2, 0.2, SAW.fence + GUIDE_LINE.wide / 2)
    return line
  }
  // sur le bois seulement : il s'arrête de chaque côté de la semelle de la perceuse, à sa demande
  const runs = l.pieces.filter((p) => p.part === 'plateaux').flatMap((p) => (p.hole ? [[p.from[0], p.hole.from], [p.hole.to, p.to[0]]] : [[p.from[0], p.to[0]]]))
  runs.forEach(([a, b], i) => put('plateaux', `trait-${i}`, 'Trait : dans le prolongement du guide de la scie', mark(a, b)))

  // ---- tuyaux des copeaux : chacun avec le bout du flexible de l'aspirateur, montré sur l'un ou sur l'autre ----
  const soft = paint(0x3b4046, 0.7)
  const tubeOf = (way: P3[], r: number) => strand(way, r, 14)
  const hollow = new THREE.MeshBasicMaterial({ color: 0x0b0c0d, side: THREE.DoubleSide })
  /** Pose un disque au bout d'un tuyau, tourné comme lui : `at` le bout, `from` le point d'avant. */
  const shut = (disc: THREE.Object3D, at: P3, from: P3) => {
    const out = new THREE.Vector3(...at).sub(new THREE.Vector3(...from)).normalize()
    disc.position.set(...at).addScaledVector(out, 0.3)
    disc.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), out)
  }
  /** Un tuyau, ses deux bouts fermés en noir : ouvert, on verrait à travers. */
  const pipe = (way: P3[], r: number, matter: THREE.Material) => {
    const o = new THREE.Group()
    const tube = new THREE.Mesh(tubeOf(way, r), matter)
    const caps = [0, 1].map(() => new THREE.Mesh(new THREE.CircleGeometry(r, quality.small ? 8 : 14), hollow))
    const follow = (w: P3[]) => {
      shut(caps[0], w[0], w[1])
      shut(caps[1], w[w.length - 1], w[w.length - 2])
    }
    follow(way)
    o.add(tube, ...caps)
    return { o, tube, follow }
  }
  /** Bout de tube PVC, collé dans une planche : son milieu, du bord des tables à son bout, sa longueur. */
  const pvc = paint(0xb9bec2, 0.5)
  pvc.side = THREE.DoubleSide
  const sleeve = (x: number, y: number, front: number, long: number) => {
    const { radius, inside } = SLEEVE
    const o = new THREE.Mesh(new THREE.LatheGeometry([[inside, 0], [radius, 0], [radius, long], [inside, long], [inside, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 32).rotateX(-Math.PI / 2), pvc)
    o.position.set(x, y, -front)
    return o
  }
  holder(l).holes.forEach((q, i) => put('tuyaux', `manchon-aspirateur-${i}`, `Manchon rigide au-dessus de l’aspirateur : tube PVC de 50, ${DOCK.long / 10} cm`, sleeve(q.x, q.y, DOCK.front, DOCK.long)))
  // les deux planches percées qui les tiennent, en deux couches : celle de derrière porte aussi les creux des vis
  const behind = rearHolder(l)
  put('tuyaux', 'traverse-tuyaux', `${behind.beam.what} : lambourde de ${Math.round(behind.beam.to[0] - behind.beam.from[0])} mm`, block(behind.beam.from, behind.beam.to, pine, null, holesIn(behind.beam, behind.pins)))
  put('vis', 'vis-traverse-tuyaux', `Vis à bois de la traverse des tuyaux : ${behind.pins.length}`, createScrews(behind.pins))
  const seconds = twins(l)
  seconds.forEach(({ screws }, i) => put('vis', `vis-plaque-manchons-${i}`, `Vis à bois de la planche des tuyaux, deuxième : ${screws.length}`, createScrews(screws)))
  const plates = [{ ...holder(l), kind: 'contre le dos de la poutre' }, { ...behind, kind: 'derrière' }, ...seconds.map((t) => ({ ...t, kind: 'deuxième' }))]
  for (const [n, h] of plates.entries()) {
    const [w, tall, deep] = h.to.map((v, i) => v - h.from[i])
    const o = new THREE.Group()
    for (const [back, thick, sunk] of n > 1 ? [[0, deep - SCREW.sunk, false], [deep - SCREW.sunk, SCREW.sunk, true]] as const : [[SCREW.sunk, deep - SCREW.sunk, false], [0, SCREW.sunk, true]] as const) {
      const shape = new THREE.Shape([[0, 0], [w, 0], [w, tall], [0, tall]].map(([x, y]) => new THREE.Vector2(x, y)))
      const round = (x: number, y: number, r: number) => shape.holes.push(new THREE.Path().absarc(x - h.from[0], y - h.from[1], r, 0, 2 * Math.PI, true) as THREE.Path)
      for (const q of h.holes) round(q.x, q.y, n === 1 ? HOLDER.hole : SLEEVE.radius)
      if (!sunk) {
        const edges = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), plywood())
        inkEdges(edges, shape, deep, 12, new THREE.Matrix4().makeTranslation(0, 0, -back))
        edges.position.set(h.from[0], h.from[1], h.from[2] + back)
        o.add(edges)
        continue
      }
      for (const s of h.screws) round(s.at[0], s.at[1], SCREW.hole)
      const face = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), plywood())
      face.position.set(h.from[0], h.from[1], h.from[2] + back)
      o.add(face)
    }
    // au marqueur, sur la plaque de devant, au-dessus de chaque bout
    if (n === 2) for (const q of holder(l).holes) {
      const map = canvasTexture(256, 128, (c) => {
        c.fillStyle = '#14202c'
        c.font = '700 44px system-ui, sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        q.name.forEach((t, i) => c.fillText(t, 128, 64 + (i - (q.name.length - 1) / 2) * 50))
      })
      const ink = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
      ink.position.set(q.x, (h.beam.from[1] + h.beam.to[1]) / 2, h.to[2] + 0.2)
      o.add(ink)
    }
    put('tuyaux', `planche-tuyaux-${n}`, `Planche percée des tuyaux, ${h.kind} : ${Math.round(w)} × ${Math.round(tall)} mm`, o)
    if (n < 2) put('vis', `vis-planche-tuyaux-${n}`, `Vis à bois de la planche des tuyaux, ${h.kind} : ${h.screws.length}`, createScrews(h.screws))
  }
  /** Embout mâle dans un manchon dont la bouche est à `front` du bord, et le ruban qui remplit le jeu. */
  const paper = paint(0xe8dfb8, 0.9)
  const male = (x: number, y: number, front: number) => {
    const o = new THREE.Group()
    const ring = (inside: number, radius: number, from: number, long: number, m: THREE.Material) => {
      const q = new THREE.Mesh(new THREE.LatheGeometry([[inside, 0], [radius, 0], [radius, long], [inside, long], [inside, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 32).rotateX(-Math.PI / 2), m)
      q.position.set(x, y, from)
      o.add(q)
    }
    ring(PLUG.inside, PLUG.radius, PLUG.out - front, PLUG.long, LOOKS.noir)
    ring(PLUG.radius, SLEEVE.inside, -2 - front, PLUG.long - PLUG.out - 2, paper)
    return o
  }
  const FIT = `Embout de ${2 * PLUG.radius} mm dans le tube de ${2 * SLEEVE.inside} : ${SLEEVE.inside - PLUG.radius} mm de ruban tout autour, enfoncé de ${(PLUG.long - PLUG.out) / 10} cm`
  /** Le tuyau à main dans sa boîte, l'embout vers la mèche. */
  const atDrill = new THREE.Group()
  group.add(atDrill)
  /** Réduction au bout du tuyau de la raboteuse : elle suit sa tête. */
  let reducer: THREE.Object3D | null = null
  const ducts = DUCTS.map((id) => {
    // `hand` : le tuyau à main et son embout, montrés par leur bouton
    const [duct, link, hand] = [new THREE.Group(), new THREE.Group(), new THREE.Group()]
    const hose = hoses(l, 0, choice[0] === 'raboteuse')[id]
    const main = pipe(hose.way, HOSE.radius, soft)
    put('tuyaux', `tuyau-${id}`, `${hose.label} (T${DUCTS.indexOf(id) + 1}) : ${(hose.long / 1000).toFixed(1).replace('.', ',')} m`, main.o, duct)
    put('tuyaux', `flexible-${id}`, 'Flexible de l’aspirateur (F), branché entre ce tuyau et la caisse à copeaux', pipe(hookUp(l, hose), HOSE.pipe, paint(0x9aa1a7, 0.6)).o, link)
    put('tuyaux', `prise-aspirateur-${id}`, FIT, male(hose.end[0], hose.end[1], DOCK.front), link)
    for (const { mark, way } of postTies(l).filter((q) => q.duct === id)) {
      const tie = new THREE.Group()
      way.slice(1).forEach((p, i) => tie.add(tieRod(LOOKS.noir, 1, way[i], p)))
      put('tuyaux', `serflex-${mark}`, `Serflex qui tient le tuyau contre ${mark}`, tie, duct)
    }
    if (id === 'saw' && choice[0] === 'raboteuse') {
      const { inside, cone, at } = PLANER_PORT
      const o = new THREE.Mesh(new THREE.CylinderGeometry(HOSE.radius + 2, inside, cone + 8, 28).rotateZ(Math.PI / 2), soft)
      o.position.set(at[0] - cone / 2 - 2, at[1], at[2])
      reducer = o
      put('tuyaux', 'reduction', 'Réduction : de la sortie de la dégauchisseuse, 64 mm dedans, au tuyau', o, duct)
    }
    if (isPort(id)) {
      const way = handOf(id)
      const grey = paint(0x9aa1a7, 0.6)
      put('tuyaux', `main-${id}`, `Tuyau à main de ${HAND / 1000} m, à brancher sur l’arrivée de gauche ou de droite`, pipe(way, HOSE.radius, grey).o, hand)
      put('tuyaux', `prise-${id}`, FIT, male(PORTS[id].x, PORTS[id].y, PORT_FRONT), hand)
      // la planchette percée, vissée contre le dos de la poutre
      const plate = backers(l).find((k) => k.x === PORTS[id].x)!
      const board = new THREE.Shape([[0, 0], [BACKER.wide, 0], [BACKER.wide, BACKER.high], [0, BACKER.high]].map(([a, b]) => new THREE.Vector2(a, b)))
      board.holes.push(new THREE.Path().absarc(BACKER.wide / 2, plate.y - plate.from[1], SLEEVE.radius, 0, 2 * Math.PI, true) as THREE.Path)
      const small = new THREE.Mesh(new THREE.ExtrudeGeometry(board, { depth: PANEL, bevelEnabled: false }), plywood())
      small.position.set(...plate.from)
      put('tuyaux', `planchette-${id}`, `Planchette d’une arrivée : ${BACKER.wide} × ${BACKER.high} mm`, small, duct)
      put('tuyaux', `manchon-${id}`, `Manchon rigide d’une arrivée : tube PVC de 50, ${SLEEVE.long / 10} cm`, sleeve(plate.x, plate.y, PORT_FRONT, SLEEVE.long), duct)
      // boucles de serflex, lâches, autour de la poutre et du tuyau
      const loops = slings(l).filter((s) => s.id === id)
      const straps = new THREE.Group()
      const t = SLING.thick
      for (const { from: [x0, y0, z0], to: [x1, y1, z1] } of loops) straps.add(
        box(LOOKS.noir, [x0, y0 - t, z0 - t], [x1, y0, z1 + t]), box(LOOKS.noir, [x0, y1, z0 - t], [x1, y1 + t, z1 + t]),
        box(LOOKS.noir, [x0, y0, z0 - t], [x1, y1, z0]), box(LOOKS.noir, [x0, y0, z1], [x1, y1, z1 + t]))
      put('tuyaux', `serflex-${id}`, `Serflex lâches, qui pendent le tuyau : ${loops.length}`, straps, duct)
      const strap = beamTies(l).find((s) => s.id === id)!
      const tight = new THREE.Group()
      strap.way.slice(1).forEach((p, i) => tight.add(tieRod(LOOKS.noir, 1.8, strap.way[i], p)))
      put('tuyaux', `serflex-poutre-${id}`, `Serflex qui tient le tuyau contre ${strap.beam.mark}`, tight, duct)
      // le suceur : rond côté tuyau, puis de plus en plus plat jusqu'à sa fente, noire
      const nozzleAt = ({ from, to }: { from: P3; to: P3 }): THREE.Group => {
        const tip = new THREE.CylinderGeometry(1, 1, NOZZLE.long, 28, 24, true).rotateX(Math.PI / 2).translate(0, 0, NOZZLE.long / 2)
        const spot = tip.attributes.position
        const wide = HOSE.pipe + 2
        for (let i = 0; i < spot.count; i++) {
          const t = Math.max(0, (spot.getZ(i) - NOZZLE.sleeve) / (NOZZLE.long - NOZZLE.sleeve))
          spot.setXY(i, spot.getX(i) * THREE.MathUtils.lerp(wide, NOZZLE.mouth[0] / 2, t), spot.getY(i) * THREE.MathUtils.lerp(wide, NOZZLE.mouth[1] / 2, Math.min(1, t * 1.6)))
        }
        tip.computeVertexNormals()
        const slit = new THREE.Mesh(new THREE.CircleGeometry(1, 28).scale(NOZZLE.mouth[0] / 2, NOZZLE.mouth[1] / 2, 1), hollow)
        slit.position.z = NOZZLE.long - 0.5
        const nozzle = new THREE.Group()
        nozzle.add(new THREE.Mesh(tip, soft), slit)
        nozzle.position.set(...from)
        nozzle.up.set(0, 1, 0)
        nozzle.lookAt(...to)
        return nozzle
      }
      put('tuyaux', `embout-${id}`, `Embout fin de ${NOZZLE.long / 10} cm, pour les coins`, nozzleAt(nozzleOf(id)), hand)
      if (id === 'left') {
        const held = drillHand(l)
        put('tuyaux', 'main-perceuse', `Tuyau à main de ${HAND / 1000} m, tenu dans sa boîte, vers la mèche`, pipe(held.way, HOSE.radius, grey).o, atDrill)
        put('tuyaux', 'prise-perceuse', FIT, male(PORTS.left.x, PORTS.left.y, PORT_FRONT), atDrill)
        put('tuyaux', 'embout-perceuse', `Embout fin de ${NOZZLE.long / 10} cm, vers la mèche`, nozzleAt(held), atDrill)
      }
    }
    group.add(duct, link, hand)
    return { id, duct, link, hand, main, way: hose.way }
  })
  const drain = new THREE.Group()
  group.add(drain)
  /** Embout dans le manchon d'un coude de la caisse, tourné vers la droite. */
  const atCrate = (back: number) => {
    const o = male(0, 0, 0)
    o.rotation.y = Math.PI / 2
    o.position.set(...mouth(l, back))
    return o
  }
  put('tuyaux', 'prise-caisse', FIT, atCrate(0), drain)
  const inlet = new THREE.Group()
  group.add(inlet)
  put('tuyaux', 'prise-caisse-arrivée', FIT, atCrate(SWIRL.inlet), inlet)
  put('tuyaux', 'tuyau-caisse', 'Tuyau de la caisse à copeaux à l’aspirateur (T5)', pipe(toVacuum(l), HOSE.radius, soft).o, drain)
  for (const { mark, way, what, where } of [{ ...vacuumTie(l), what: 'tuyau de l’aspirateur', where: drain }, { ...flexTie(l), what: 'flexible', where: group }]) {
    const tie = new THREE.Group()
    way.slice(1).forEach((p, i) => tie.add(tieRod(LOOKS.noir, 1, way[i], p)))
    put('tuyaux', `serflex-${mark}-${what}`, `Serflex qui tient le ${what} contre ${mark}`, tie, where)
  }
  for (const { id, way } of crateTies(l)) {
    const tie = new THREE.Group()
    way.slice(1).forEach((p, i) => tie.add(tieRod(LOOKS.noir, 1, way[i], p)))
    put('tuyaux', `serflex-centre-${id}`, id === 'aspirateur' ? 'Serflex qui tient le tuyau de l’aspirateur sous C7 et C2' : 'Serflex lâche, qui tient le flexible sous C7 et C2', tie, group)
  }
  let aimed = 0
  let drawn: Duct = 'saw'
  let shown: Hand = false
  /** Là, sa machine en place et immobile ? Sinon le tuyau est débranché. */
  const joined = [choice[0] === 'scie' || choice[0] === 'raboteuse', choice[1] === 'affleureuse', true, true]
  const connect = (still: boolean[], plugged = true) => {
    drain.visible = plugged
    inlet.visible = plugged && ducts.some(({ id }, i) => id === drawn && joined[i] && still[i])
    ducts.forEach(({ id, duct, link, hand }, i) => {
      duct.visible = joined[i] && still[i]
      link.visible = duct.visible && drawn === id && plugged
      hand.visible = duct.visible && drawn === id && shown === 'table'
    })
    atDrill.visible = drawn === 'left' && shown === 'drill'
  }
  connect([true, true, true, true])

  // ---- places et machines ----
  const solid = (k: Block, screws: Screw[] = []): THREE.Object3D => {
    if (k.look === 'bois') return k.to[1] - k.from[1] < 40 && !k.batten ? board(k.from, k.to) : block(k.from, k.to, pine, null, k.batten ? holesIn(k, screws) : [])
    const size = k.to.map((v, i) => v - k.from[i]) as P3
    let g: THREE.BufferGeometry
    if (k.round === undefined) g = new THREE.BoxGeometry(...size)
    else {
      const [u, v] = [0, 1, 2].filter((a) => a !== k.round)
      g = new THREE.CylinderGeometry(size[u] / 2, size[u] / 2, size[k.round], quality.small ? 20 : 40)
      if (k.round === 0) g.rotateZ(Math.PI / 2)
      if (k.round === 2) g.rotateX(Math.PI / 2)
      const s: P3 = [1, 1, 1]
      s[v] = size[v] / size[u]
      g.scale(...s)
    }
    const mesh = new THREE.Mesh(g, LOOKS[k.look])
    mesh.position.set(...(k.to.map((v, i) => (v + k.from[i]) / 2) as P3))
    return mesh
  }
  // ---- tiroirs : la caisse sort en entier, la partie du milieu des coulisses de moitié ----
  const pulls = l.chests.map((c, i) => {
    const [half, whole] = [new THREE.Group(), new THREE.Group()]
    group.add(half, whole)
    c.cheeks.forEach((k, n) => put('tiroirs', `tiroir-${i}-joue-${n}`, k.what, sheet(k.from, k.to)))
    c.slides.forEach((pair, n) => pair.forEach((k, side) => put('tiroirs', `tiroir-${i}-coulisse-${side}`, k.what, solid({ ...k, look: n % 2 ? 'alu' : 'noir' }), [group, half, whole][n])))
    c.box.forEach((k, n) => put('tiroirs', `tiroir-${i}-${n}`, `${k.what} : ${k.to.map((v, a) => Math.floor(v - k.from[a] + 1e-6)).sort((a, b) => b - a).slice(0, 2).join(' × ')} mm`, sheet(k.from, k.to, k.mdf), whole))
    return { half, whole }
  })
  // ---- boîtes du tiroir : elles s'ouvrent avec lui ----
  {
    const { drawer, at } = rackPlace(l)
    const net = createCut(slats())
    net.position.set(...at)
    put('casiers', 'quadrillage', 'Quadrillage du tiroir', net, pulls[drawer].whole)
    for (const b of BINS) {
      const o = createBox(b)
      o.position.set(...(binAt(b).map((v, k) => v + at[k]) as P3))
      put('casiers', `casier-${b.id}`, `${b.name} : ${b.what}`, o, pulls[drawer].whole)
    }
  }
  {
    for (const { what, object } of createOutrigger(pine)) put('rallonge', `rallonge-${what}`, what, object, arm)
    group.add(arm)
  }
  {
    const man = createPerson()
    man.position.set(0, l.ground(0), PERSON.front)
    put('homme', 'homme', `Homme de ${(PERSON.high / 1000).toFixed(2).replace('.', ',')} m`, man)
  }
  const all = machines()
  ;[...l.laser.cleats, l.laser.rear].forEach((k, i) => put('butée', `appui-${i}`, `${k.what} : lambourde de ${Math.round(Math.max(k.to[2] - k.from[2], k.to[0] - k.from[0]))} mm`, solid({ ...k, look: 'bois', batten: true }, [...cleatScrews(l), ...rackScrews(l)])))
  put('vis', 'vis-appuis', `Vis à bois des appuis de côté, dans les poteaux : ${cleatScrews(l).length}`, createScrews(cleatScrews(l)))
  put('vis', 'vis-étage', `Vis à bois du renfort de derrière, sur la planche du laser : ${rackScrews(l).length}`, createScrews(rackScrews(l)))
  skids().forEach((k, i) => put('coulisses', `patin-${i}`, `${k.what}, à demeure`, solid(k, skidScrews())))
  put('vis', 'vis-patins', `Vis à bois des patins du centre : ${skidScrews().length}`, createScrews(skidScrews()))
  l.store.guides.forEach((k, i) => put('coulisses', `rangement-${i}`, `${k.what}, ${i ? 'à droite' : 'à gauche'}`, solid({ ...k, look: 'bois', batten: true }, storeScrews(l))))
  l.store.stops.forEach((k, i) => put('coulisses', `rangement-butée-${i}`, `${k.what}, ${i ? 'à droite' : 'à gauche'}`, solid({ ...k, look: 'bois', batten: true }, stopScrews(l))))
  put('vis', 'vis-butées', `Vis à bois des butées de la raboteuse rangée : ${stopScrews(l).length}`, createScrews(stopScrews(l)))
  put('vis', 'vis-rangement', `Vis à bois des glissières de la raboteuse rangée : ${storeScrews(l).length}`, createScrews(storeScrews(l)))
  // ---- raboteuse rangée tout à droite, sur son cadre, tournée d'un quart de tour, tant qu'elle n'est pas au centre ----
  const spot = new THREE.Group()
  group.add(spot)
  if (choice[0] !== 'raboteuse') {
    spot.rotation.y = -Math.PI / 2
    spot.position.set(l.store.x + STORE.shift, l.store.y + TRAY.centre, STORE.z)
    for (const { what, object } of createPlaner(true)) if (!/(câble|manivelle)$/.test(what)) put('raboteuse', `rangée-${what}`, `${what}, rangée`, object, spot)
    const screws = [...frameScrews('raboteuse').screws]
    all.find((q) => q.id === 'raboteuse')!.blocks.forEach((k, i) => put('raboteuse', `rangée-bois-${i}`, `${k.what}, rangé`, solid(k, screws), spot))
  }
  /** Les machines en place, prêtes à travailler ; `lead` : le câble de la scie, que sa tête emmène. */
  const demos = new Map<Work, { demo: Demo; lead: THREE.Mesh | null }>()
  l.bays.forEach((bay, i) => {
    const moving = drawers[i]
    moving.position.x = bay.x
    const m = all.find((q) => q.id === choice[i])
    if (!m) return
    const detailed: Partial<Record<MachineId, () => Chunk[]>> = { scie: createSaw, perceuse: createDrill, raboteuse: createPlaner }
    const chunks = detailed[m.id]?.() ?? []
    for (const { what, object } of chunks) put(m.id, `${m.id}-${i}-${what}`, what, object, moving)
    for (const [work, { machine }] of Object.entries(WORKS) as [Work, (typeof WORKS)[Work]][]) {
      if (machine !== m.id) continue
      const demo = createWork(work, chunks, pine)
      demo.group.visible = false
      demo.group.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true
      })
      moving.add(demo.group)
      const lead = machine === 'scie' ? (chunks.find((c) => c.what.endsWith('câble'))!.object.children[0] as THREE.Mesh) : null
      demos.set(work, { demo, lead })
    }
    if (m.id === 'affleureuse' && router) {
      const part = PARTS.find((p) => p.id === m.id)
      for (const { mesh, key, label, info } of router.meshes) {
        Object.assign(mesh.userData, { part, unit: { key, label, info } satisfies Unit })
        meshes.push(mesh)
      }
      moving.add(router.group)
    }
    const [glued, keep] = [frameScrews(m.id).screws, holdScrews(m.id)]
    const screws = [...glued, ...keep]
    const names = [...new Set(m.blocks.map((k) => k.what))].filter((what) => what !== ROUTER_FOOT)
    for (const what of names) {
      const o = new THREE.Group()
      o.add(...m.blocks.filter((k) => k.what === what).map((k) => solid(k, screws)))
      put(m.id, `${m.id}-${i}-${what}`, what, o, moving)
    }
    // celles qui retiennent la scie et la raboteuse ne sont pas dessinées, à la demande de l'utilisateur : elles partaient avec le cadre
    for (const [key, label, list] of [['cadre', 'Vis à bois du cadre, avec de la colle', glued], ['tenue', 'Vis qui tiennent la machine sur l’établi, à enlever pour la sortir', m.id === 'affleureuse' ? keep : []]] as const)
      if (list.length) put('vis', `vis-${key}-${m.id}`, `${label} : ${list.length}`, createScrews([...list]), moving)
  })

  let working: Work | null = null
  let held0: P3 = [0, 0, 0]
  /** Le tuyau du centre, sa réduction et le câble de la scie suivent la tête. */
  const pull = (by: P3, lead: THREE.Mesh | null) => {
    if (by.every((v, k) => Math.abs(v - held0[k]) < 0.05)) return
    held0 = by
    const { main, way } = ducts[0]
    const bent = pulled(way, by, 450)
    main.tube.geometry.dispose()
    main.tube.geometry = tubeOf(bent, HOSE.radius)
    main.follow(bent)
    if (reducer) reducer.position.y = PLANER_PORT.at[1] + by[1]
    if (!lead) return
    lead.geometry.dispose()
    lead.geometry = cable(pulled(SAW_LEAD, by, 330), 'lead').geometry
  }
  const shownBy = (o: THREE.Object3D | null): boolean => !o || (o.visible && shownBy(o.parent))
  const meshesOf = (id: string) => meshes.filter((m) => (m.userData.part as Part).id === id && shownBy(m.parent))
  return {
    group,
    meshes,
    meshesOf,
    /** Où est chaque morceau d'une pièce. */
    locate: (id: string) => {
      const boxes = new Map<string, THREE.Box3>()
      group.updateMatrixWorld(true)
      for (const m of meshesOf(id)) {
        const { key } = m.userData.unit as Unit
        boxes.set(key, (boxes.get(key) ?? new THREE.Box3()).expandByObject(m))
      }
      return M_INFO.some((m) => m.id === id) ? (boxes.size ? [[...boxes.values()].reduce((a, b) => a.union(b))] : []).flat() : [...boxes.values()]
    },
    /** Le laser et la CNC : rangés sous la table du bout, ou posés dessus. */
    stow: (on: { laser: boolean; mill: boolean }) => {
      for (const o of laser) o.position.set(on.laser ? l.laser.x : l.mill.x + OUT, on.laser ? l.laser.shelf.to[1] : 0, o.position.z)
      leads.forEach((g, i) => (g.visible = i ? !on.mill : !on.laser))
      for (const o of mill) {
        o.position.x = l.mill.x + (on.mill ? 0 : OUT)
        o.position.y = on.mill ? l.mill.shelf.to[1] : 0
        o.position.z = (on.mill ? -MILL.front : 0) - MILL.depth / 2
      }
    },
    /** `names` : montre aussi les repères écrits sur les chevrons, cachés au départ, à la demande de l'utilisateur. */
    tryCut,
    /** La scie circulaire et tout ce qui va avec, à l'heure `t` de la coupe ; `null` : chacun à sa place. */
    sawCut: (t: number | null) => sawing(t),
    hide: (parts: Set<string>, units: Set<string>, names = false) => {
      // un petit serre-joint pour la rallonge, deux pour le cale-tige : pris au râtelier, à la demande de l'utilisateur
      const busy = new Set([...(parts.has('rallonge') ? [] : [5]), ...(parts.has('cale-tige') ? [] : [3, 4])].map((n) => `râtelier-serre-joint-${n}`))
      for (const m of meshes) m.visible = !parts.has((m.userData.part as Part).id) && !units.has((m.userData.unit as Unit).key) && (names || !m.userData.name) && (m.userData.unit.key !== taken || parts.has('appui')) && !busy.has((m.userData.unit as Unit).key)
    },
    /** Tout ce qui glisse. `swap` : chaque place, 1 sortie pour être changée ; `bin` : les bacs, tirés jusqu'où ils tiennent encore ; `drawer` : les tiroirs, ouverts en entier ; `tub` : le bac à copeaux, tiré ; `open` : la caisse à copeaux, sortie, posée par terre, puis son couvercle levé. */
    slide: (swap: readonly number[] = [0, 0, 0], bin = 0, drawer = 0, store = 0, tub = 0, open = 0) => {
      // la raboteuse rangée sort droit devant, en entier
      spot.position.z = STORE.z + store * STORE.pull
      for (const { half, whole } of pulls) {
        half.position.z = (drawer * DRAWER.slide.long) / 2
        whole.position.z = drawer * DRAWER.slide.long
      }
      for (const { o, z } of bins) o.position.z = z + bin * BIN.out
      const [away, up] = [Math.min(1, open * 2), Math.max(0, open * 2 - 1)]
      const { from, to } = l.separator
      crate.position.z = away * 760
      crate.position.y = up * (Math.max(l.ground(from[0]), l.ground(to[0])) - from[1])
      // pour voir dedans seulement : en vrai, le couvercle est collé
      cover.position.y = up * 330
      // la plaque avance, puis s'écarte à droite
      flap.position.set(Math.min(1, Math.max(0, tub * 6 - 1)) * 520, 0, Math.min(1, tub * 6) * 90)
      tray.position.z = Math.max(0, tub * 1.5 - 0.5) * TUB.pull
      drawers.forEach((d, i) => {
        d.position.z = swap[i] * 900
      })
      connect([swap[0] === 0, swap[1] === 0, true, true, true], open === 0)
    },
    /** De quel côté de la scie est la rallonge à butée. */
    /** Butée automatique : à quelle place, et où est son bras. */
    stop: setStop,
    arm: (left: boolean) => { 
      arm.position.x = left ? -2 * (OUTRIGGER.at + HALF) : 0
      arm.getObjectByName(SLIDER)!.position.y = left ? JAW.left - JAW.right : 0
    },
    /** Met une machine au travail, à l'heure `t` de son animation ; `null` : toutes au repos. Rien si elle n'est pas en place. */
    work: (what: Work | null, t = 0) => {
      const old = working && demos.get(working)
      if (old && working !== what) {
        old.demo.group.visible = false
        old.demo.rest()
        pull([0, 0, 0], old.lead)
      }
      const now = what && demos.get(what)
      working = now ? what : null
      if (!now) return
      now.demo.group.visible = true
      pull(now.demo.at(t), now.lead)
    },
    /** Le bois d'une animation, pour les contrôles. */
    stock: (what: Work) => demos.get(what)?.demo.wood ?? [],
    /** `guide` : la butée de l'affleureuse, que son tuyau suit ; `on` : le tuyau où l'aspirateur est branché ; `hand` : le tuyau à main montré sur sa prise. À appeler avant `slide`. */
    suck: (guide: number, on: Duct, hand: Hand) => {
      drawn = on
      shown = hand
      if (guide === aimed) return
      aimed = guide
      const { tube, follow } = ducts[1].main
      const { way } = hoses(l, guide).router
      tube.geometry.dispose()
      tube.geometry = tubeOf(way, HOSE.radius)
      follow(way)
    },
    dispose: () => {
      // elle resservira
      router?.group.removeFromParent()
      group.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose()
      })
    },
  }
}
