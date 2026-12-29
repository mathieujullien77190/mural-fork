import * as THREE from 'three'
import { block, board, canvasTexture, createJig, fuse, inkEdges, letters, material, plywood, quality, redLine, underInk, woodMaterials, strand } from '#lib/three'
import { BACK, BIN, BOLT, DRAWER, FOOT, LASER, LOCKNUT, MILL, NUT, OUT, PANEL, POCKET, RANGE, RULER, SHELF, SOCKETS, SQUARE, STORE, TALL, TAPE, THIN, TRAY, VACUUM, WASHER, type Layout, type P3, type Piece } from './calc/layout.ts'
import { GUIDE_LINE, SAW, machines, skids, ROUTER_FOOT, type Block, type Look, type MachineId } from './calc/machines.ts'

import type { RouterTable } from './router.ts'
import { BACKER, backers, DUCTS, PLANER_PORT, NOZZLE, nozzleOf, isPort, PORTS, handOf, HOLDER, holder, rearHolder, HOLE, holesOf, HOSE, hookUp, hoses, type Duct } from './calc/hoses.ts'
import { createDrill } from './drill.ts'
import { createPlaner } from './planer.ts'
import { createBin } from './bin.ts'
import { createLamp } from './lamp.ts'
import { cleatScrews, frameScrews, holdScrews, holesIn, rackScrews, SCREW, skidScrews, stayScrews, stopScrews, storeScrews, type Screw } from './calc/screws.ts'
import { createScrews } from './screws.ts'
import { createBox, createCase, createCharger, createCut, createCutters, createGun, createLevel, createPencils, createTray, createWrenches } from './boxes.ts'
import { binAt, BINS, rackPlace, slats } from './calc/organizer.ts'
import { createSign, createToolBox } from './tools.ts'
import { createPerson, PERSON } from './person.ts'
import { BIN_USES, IN_BIN, toolBoxes } from './calc/tools.ts'
import { BOX, CASE, GUN, cornerOf, TRAYS } from './calc/boxes.ts'
import { power, POWER_STRIP, tableLeads } from './calc/power.ts'
import { cable, createHub, createJunction, createOutlets, createTie, plug } from './power.ts'
import { FROM, JIGS, poses, traits, wordsOf } from './calc/templates.ts'
import { createRange, createRuler, createSquare, createTape } from './square.ts'
import { createSaw } from './saw.ts'
import { createLaser } from './laser.ts'
import { createMill } from './mill.ts'
import { createVacuum } from './vacuum.ts'
import { nb } from '#lib/ui'
import { box, type Chunk } from './shapes.ts'

export interface Part {
  id: string
  label: string
  group: 'Tables' | 'Fond' | 'Châssis' | 'Places' | 'Machines' | 'Gabarits'
  info: string
}
const M_INFO = machines()
export const PARTS: Part[] = [
  { id: 'plateaux', label: 'Plateaux', group: 'Tables', info: `Contreplaqué de ${PANEL} mm, posé sur ses traverses et vissé par-dessous. Au ras des machines, jamais plus haut : la planche buterait dessus.` },
  { id: 'traverses', label: 'Traverses', group: 'Tables', info: 'Chevrons sur chant, sous les plateaux.' },
  { id: 'niveau', label: 'Réglages de niveau', group: 'Tables', info: 'Les mêmes que sur la table de la scie : une tige filetée M8 qui se tourne par-dessous, à la visseuse, 1,25 mm par tour. Deux par traverse. Les places ont exactement le même : quatre par place, scie comprise, dans la glissière.' },
  { id: 'fond', label: 'Fond', group: 'Fond', info: 'MDF de 15 mm, plat et vertical, au bord des tables : les planches s’y calent. Vissé sur les poteaux de derrière. Il ne touche pas les tables, qui se règlent sans lui. Ouvert derrière le centre. Il n’est pas dans l’alignement du guide de la scie, qui est plus en avant.' },
  { id: 'étagère', label: 'Étagère', group: 'Fond', info: `MDF de 15 mm, profond de ${SHELF.depth} mm comme les poteaux du fond, posé sur eux et collé contre le fond. Le fond la dépasse de ${SHELF.lip / 10} cm : ce bord retient ce qui est posé, et les lampes s’y pincent. Aux deux bouts de l’établi, un petit morceau collé ferme la fente. ${SHELF.load} kg par mètre au plus, sans rien qui puisse tomber sur une machine.` },
  { id: 'plaque', label: 'Plaque arrière', group: 'Fond', info: `Bande de MDF debout sur le bord arrière de l’étagère, au ras du dos des poteaux ; rien derrière la scie. Les câbles des lampes sont tenus contre son dos : l’établi reste à 1 cm du mur. Elle dépasse le fond de ${BACK.over / 10} cm : rien ne tombe entre l’étagère et le mur, même s’il n’est pas droit.` },
  { id: 'prises', label: 'Prises', group: 'Fond', info: 'Tout à gauche, l’interrupteur général, rouge, coupe tout l’établi : arrête d’abord les machines. Il ne remplace ni la fiche avant de toucher une lame, ni un arrêt d’urgence. À sa droite et plus loin, cinq prises simples : deux au bout de gauche, pour la CNC ou le laser, une à l’autre bout, et une de chaque côté du centre. Elles sont rentrées de 1 cm, pour ne pas gêner : le corps est derrière, dans l’épaisseur des poteaux. Alimentées par le câble noir 3G2,5, raccordé par un électricien : aucun 230 V à câbler toi-même. Jamais un bloc branché dans un autre, et une seule grosse machine à la fois. Taille supposée.' },
  { id: 'boîtes', label: 'Boîtes accrochées', group: 'Fond', info: 'Support de ton étui à mèches, et des boîtes pour ta perceuse, ta visseuse, ton niveau laser et tes deux chargeurs, chacun avec une batterie, en contreplaqué de 3 mm à crans, collé. Leur crochet coiffe le bord du fond, avec 1 mm de jeu : elles se posent et s’enlèvent sans outil, et glissent où tu veux. L’étui plein, la perceuse et la visseuse pèsent 1,5 à 2 kg : visse leur dos au fond. Perceuse et visseuse y sont debout sur leur batterie : enlève la mèche avant, elle pointerait vers toi. Chargeurs : rien de métallique dans la boîte, ni sciure, et charge sous tes yeux. Tailles des machines en partie estimées. Jamais sur le passage d’une planche. Plan laser dans la page Découpe.' },
  { id: 'équerre', label: 'Équerre, règle, mètre et télémètre', group: 'Fond', info: 'Rangés sur l’étagère, entre le fond et la plaque arrière. Équerre Dexter de 40 cm : lame sur le chant, talon vers le haut ; seuls les 40 cm sont sur sa fiche. Règle Dexter de 1 m en acier, tout à droite : elle dépasse de 5 cm du bout pour l’attraper ; largeur estimée sur la photo. Mètre et télémètre Dexter debout : l’épaisseur du télémètre est estimée.' },
  { id: 'multiprises', label: 'Multiprises', group: 'Fond', info: 'Deux multiprises de quatre, avec interrupteur, collées face à face sur V8 et V10, de chaque côté de la scie. À gauche, la scie, la perceuse et deux lampes ; à droite, la troisième lampe, l’affleureuse et l’aspirateur. Les câbles des outils passent par-dessous, sans serflex : ils s’enlèvent. Leur maintien reste à voir une fois tout monté. Chacune se branche dans le groupe technique, jamais l’une dans l’autre. 16 A, 3680 W au plus. Débranche la scie avant de la sortir. Taille supposée.' },
  { id: 'technique', label: 'Prises techniques et câble 3G2,5', group: 'Fond', info: 'Groupe de quatre prises fixes, en bas de V8. La ligne vient du trou au plafond, en haut à gauche, passe par l’interrupteur général et arrive ici, puis repart vers les trois autres : du câble 3G2,5 à gaine noire, passé sous l’établi contre les poutres basses de derrière, puis au dos des poteaux, tenu par des serflex ; les deux multiprises s’y branchent. À raccorder par un électricien, sur sa propre ligne, avec disjoncteur et différentiel 30 mA. Toutes les prises partagent cette ligne : une seule grosse machine à la fois. Trajet proposé, taille supposée.' },
  { id: 'lampes', label: 'Lampes', group: 'Fond', info: 'Trois lampes à col de cygne, une par machine, pincées en haut du fond : le col se tord pour éclairer où tu veux, et la pince se desserre par-devant pour la déplacer. Loin de la lame, de la mèche et de la fraise, et jamais sur le passage d’une planche. Modèle proposé dans la page Achats.' },
  { id: 'poteaux', label: 'Poteaux', group: 'Châssis', info: `Chevrons dégauchis à ${THIN} × ${TALL} mm, comme la table de la scie. Ceux du bord d’une place guident aussi la machine qu’on glisse. Ceux de derrière montent d’une seule pièce du sol jusqu’en haut du fond, et le portent.` },
  { id: 'poutres', label: 'Poutres', group: 'Châssis', info: 'Les mêmes chevrons, sur chant. En bas, un seul chevron tient toute la gauche, un autre toute la droite, et ceux du centre les relient sous la machine : devant et derrière chaque machine, rien ne gêne.' },
  { id: 'boulons', label: 'Boulons du châssis', group: 'Châssis', info: 'Boulon M8 × 100 à tête hexagonale, tout fait. Tête, écrou et rondelles noyés de 17 mm dans le bois. Deux par croisement.' },
  { id: 'pieds', label: 'Pieds réglables', group: 'Châssis', info: 'Seize pieds M10 à rotule, un par poteau : le châssis pose partout, même si le sol est en pente. Le contre-écrou, serré contre le bois, porte la charge.' },
  { id: 'coulisses', label: 'Coulisses et glissières', group: 'Places', info: 'De chaque côté d’une place, un chevron boulonné aux poteaux, la coulisse, et un autre au-dessus, la glissière, qui se règle comme les traverses des tables. Tout y pose : les cadres de la scie et de la raboteuse, et les deux lambourdes sous l’affleureuse.' },
  { id: 'cales', label: 'Cales de la planche de devant', group: 'Places', info: 'Deux bouts de chevron, boulonnés contre les traverses de chaque côté de l’affleureuse, avec les mêmes boulons que le châssis. La planche de devant est collée dessus. À déboulonner pour sortir l’affleureuse.' },
  { id: 'vis', label: 'Vis des lambourdes', group: 'Machines', info: 'Vis à bois à tête cruciforme de 5 mm, en 60 ou 100 de long, avec de la colle à bois : cadres de la scie et de la raboteuse, et renforts sous les plateaux. Sans colle : vis qui tiennent chaque machine sur l’établi, à enlever pour la sortir : celles de la scie et de la raboteuse ne sont pas dessinées, seulement leurs trous. Têtes enfoncées de 2 mm sous le bois, dans un creux. Leur place est calculée pour qu’aucune ne ressorte ni n’en touche une autre. Les boulons de la semelle de la perceuse et des pieds des machines ne sont pas dessinés : leurs trous sont à mesurer.' },
  { id: 'butée', label: 'Rails des bacs, planches du laser, de la CNC et de la caisse', group: 'Machines', info: 'Lambourdes de 34 × 58 collées sur les deux poutres basses : deux à plat sous chaque bac, et trois debout contre leurs pieds, celle du milieu pour les deux, avec 2 mm de jeu en tout. Frotte-les de bougie. Derrière, la même debout, en travers, collée sur les bouts des rails : elle arrête les bacs.' },
  { id: 'bacs', label: 'Bacs', group: 'Machines', info: 'Trois bacs Euronorm de 60 × 40 × 32 cm, deux en bas sous la deuxième table et un sous la scie, et un bac de 20 cm de haut sous l’affleureuse, petit côté devant, sur des rails en lambourde. Ils se tirent comme des tiroirs, par leur poignée. 20 kg au plus dans chacun, sur sa fiche.' },
  { id: 'tiroirs', label: 'Tiroirs', group: 'Machines', info: `Un seul, au-dessus de la paire de bacs : caisse en MDF de 15 mm, façade en contreplaqué. Il s’ouvre en entier, sur des coulisses à billes de 550 mm à sortie totale, vissées sur une joue de contreplaqué entre les poteaux. Sans poignée : il se tire par le haut de sa façade. ${DRAWER.load} kg au plus dedans.` },
  { id: 'casiers', label: 'Visserie du tiroir', group: 'Machines', info: 'Ouvre le tiroir pour la voir. Des boîtes en contreplaqué de 3 mm à crans, sur deux couches, leur nom gravé dans le dos. Celles du dessous sont posées sur un quadrillage de 10 × 6 cases, celles du dessus s’emboîtent sur elles. Dessous, le long et le lourd ; dessus, ce qui sert souvent. Plan laser dans la page Découpe. Pas encore essayé.' },
  { id: 'homme', label: 'Homme de 1,82 m', group: 'Machines', info: 'Pour l’échelle, caché au départ. Un mannequin de 1,82 m, debout devant la scie, chaussures comprises. Proportions courantes : son coude est à 1,15 m du sol, 18 cm au-dessus des tables.' },
  { id: 'outils', label: 'Outils dans leur boîte', group: 'Machines', info: 'Sur les deux étages sous la perceuse à colonne, leur nom écrit devant. En bas, la deuxième affleureuse dans sa mallette en aluminium, les deux agrafeuses posées dessus, et la scie sabre, sans sa lame. En haut, la visseuse AEG dans sa mallette, avec son chargeur, et la ponceuse ronde. La ponceuse delta est dans le bac sous la scie. Tailles à vérifier : plusieurs sont estimées, voir la page Mes outils. 20 kg au plus par étage.' },
  { id: 'laser', label: 'Découpeuse laser', group: 'Machines', info: 'Sculpfun E1 Pro 21 W, la tienne, rangée sous la table du bout, à la place de deux bacs. Pose-la sur la table pour t’en servir : dessous, son capot ne s’ouvre pas. Taille estimée d’après les photos : mesure-la, capot ouvert compris. Son tuyau de fumée n’est pas dessiné : il doit aller jusque dehors, jamais dans l’aspirateur. Sur la table, elle barre le passage des longues planches. Ne la laisse jamais couper seule.' },
  { id: 'cnc', label: 'CNC à fraise', group: 'Machines', info: 'FoxAlien Masuter 4040 : 67 × 60 × 30 cm et 11,3 kg sur sa fiche, le reste d’après ses photos. Rangée au-dessus du laser, à la place du tiroir, au plus juste : mesure-la avec le laser. Pose-la sur la table pour t’en servir. Débranche-la avant de toucher à la fraise ; lunettes, et pas de gants près d’elle.' },
  { id: 'aspirateur', label: 'Aspirateur Kärcher', group: 'Machines', info: 'Kärcher WD 6 P S, 1300 W, cuve de 30 L, sous la table à droite de la scie. Il roule : pas de poutre basse devant lui. Sans sac, avec son filtre plissé, qui se décolmate au bouton. Sa prise démarre l’aspirateur avec l’outil branché dessus : 2100 W au plus. Il est branché sur la multiprise de V10 et la scie sur celle de V8 : là, il ne démarre pas tout seul. Tailles de sa fiche, forme d’après photos.' },
  { id: 'tuyaux', label: 'Tuyaux des copeaux', group: 'Machines', info: 'Tuyaux souples à demeure : un sur la scie, un sur l’affleureuse, et trois prises rondes dans le fond, tout à gauche, derrière la perceuse et à droite de l’affleureuse, pour un tuyau à main avec un embout fin. Les deux de gauche partagent un tuyau, par un raccord en Y : bouche celui qui ne sert pas. Leurs bouts sont tenus devant par une planche percée de quatre trous, vissée au-dessus de l’aspirateur : branche son flexible sur un seul à la fois, avec un manchon. Débranche le tuyau avant de sortir la machine. Laisse assez de mou à celui de la scie : sa tête bouge et tourne. Diamètres supposés, 35 mm dedans.' },
  ...M_INFO.map((m): Part => ({ id: m.id, label: m.label, group: 'Machines', info: m.info })),
  { id: 'gabarits', label: 'Gabarits de perçage', group: 'Gabarits', info: 'Contreplaqué de 3 mm, au laser. Le critérium passe dans les croix et marque les trous des boulons et des réglages, des deux côtés. Avec un fond, il bute au bout du chevron ; fermé sur quatre côtés, il coulisse jusqu’à un trait. Les repères gravés dessus disent sur quels chevrons il sert. Plans et cotes : page Gabarits. Pas encore essayés.' },
  { id: 'traits', label: 'Traits de pose', group: 'Gabarits', info: 'Trait à tracer sur le chevron, à l’équerre, là où le gabarit ne bute pas. Il se pose après le trait, du côté opposé au bout mesuré.' },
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

/** Planche de contreplaqué, à plat ou debout : ses couches ne se voient que sur son chant. */
const sheet = (from: P3, to: P3, mdf = false) => {
  const [w, h, d] = to.map((v, i) => v - from[i])
  const thin = Math.min(w, h, d)
  if (h === thin && !mdf) return board(from, to)
  if (h === thin) {
    const flat = new THREE.Shape([[0, 0], [w, 0], [w, d], [0, d]].map(([x, y]) => new THREE.Vector2(x, y)))
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(flat, { depth: thin, bevelEnabled: false }), fibre)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(from[0], from[1], to[2])
    inkEdges(mesh, flat, thin, 1)
    return mesh
  }
  const wide = w === thin ? d : w
  const shape = new THREE.Shape()
  shape.moveTo(0, 0).lineTo(wide, 0).lineTo(wide, h)
  shape.lineTo(0, h).closePath()
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thin, bevelEnabled: false }), mdf ? fibre : plywood(Math.round(thin)))
  if (w === thin) mesh.rotation.y = Math.PI / 2
  mesh.position.set(from[0], from[1], w === thin ? to[2] : from[2])
  inkEdges(mesh, shape, thin, 1)
  return mesh
}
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
  const put = (part: string, key: string, label: string, o: THREE.Object3D, parent: THREE.Object3D = group) => {
    o.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return
      c.castShadow = c.receiveShadow = true
      Object.assign(c.userData, { part: PARTS.find((p) => p.id === part), unit: { key, label } satisfies Unit })
      meshes.push(c)
    })
    parent.add(o)
  }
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
      for (const x of [l.cutoff, ...l.sockets].filter((v) => v > p.from[0] && v < p.to[0])) {
        const [a, b] = [x - SOCKETS.long / 2 - p.from[0], SOCKETS.y - p.from[1]]
        shape.holes.push(new THREE.Path([[a, b], [a + SOCKETS.long, b], [a + SOCKETS.long, b + SOCKETS.high], [a, b + SOCKETS.high]].map(([u, v]) => new THREE.Vector2(u, v))))
      }
      // les trous des tuyaux
      for (const q of holesOf(l).filter((h) => h.x > p.from[0] && h.x < p.to[0])) shape.holes.push(new THREE.Path().absarc(q.x - p.from[0], q.y - p.from[1], HOLE.radius, 0, 2 * Math.PI, true) as THREE.Path)
      const sheet = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: size[2], bevelEnabled: false }), fibre)
      sheet.position.set(...p.from)
      inkEdges(sheet, shape, size[2], 1)
      o.add(sheet)
    } else if (p.hole) {
      // la planche entaillée à la taille de la perceuse
      const { from, to, front } = p.hole
      const shape = new THREE.Shape([[p.from[0], p.from[2]], [from, p.from[2]], [from, front], [to, front], [to, p.from[2]], [p.to[0], p.from[2]], [p.to[0], p.to[2]], [p.from[0], p.to[2]]].map(([x, z]) => new THREE.Vector2(x, -z)))
      const top = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: size[1], bevelEnabled: false }), plywood(size[1]))
      top.rotation.x = -Math.PI / 2
      top.position.y = p.from[1]
      inkEdges(top, shape, size[1], 1)
      o.add(top)
    } else if (!p.mark) o.add(board(p.from, p.to))
    else {
      const near = l.crossings.filter((c) => c.beam === p || c.post === p).map((c) => (c.beam === p ? c.post : c.beam))
      o.add(block(p.from, p.to, pine, null, [...pocketsOf(l, p), ...holesIn(p, held)]), ...letters(p, near))
    }
    put(p.part, `bois-${i}`, p.mark ? `${p.mark} · ${p.name} : ${THIN} × ${TALL}, ${Math.round(Math.max(...size))} mm` : `${p.name} : ${[...size].sort((a, b) => b - a).slice(0, 2).map(Math.round).join(' × ')} mm`, o)
  })
  // ---- boulons du châssis, une forme par épaisseur serrée ; tiges des réglages ----
  const shapes = new Map<string, THREE.BufferGeometry>()
  l.bolts.forEach((b, i) => {
    let g = shapes.get(b.use + b.grip)
    if (!g) {
      const list = [rod(4, b.length, -b.over), rod(8.4, WASHER, -WASHER), b.sunk ? rod(HEX, BOLT.head, -WASHER - BOLT.head, 6) : rod(HEX, NUT, -WASHER - NUT, 6)]
      if (b.sunk) list.push(rod(8.4, WASHER, b.grip), rod(HEX, NUT, b.grip + WASHER, 6))
      else list.push(rod(HEX, NUT, -WASHER - 2 * NUT, 6), rod(8.4, WASHER, TALL), rod(HEX, LOCKNUT, TALL + WASHER, 6), rod(8.4, WASHER, b.grip - WASHER), rod(HEX, NUT, b.grip - WASHER - NUT, 6))
      const merged = new THREE.Group()
      merged.add(...list.map((q) => new THREE.Mesh(q, steel)))
      fuse(merged)
      shapes.set(b.use + b.grip, (g = (merged.children[0] as THREE.Mesh).geometry))
    }
    const mesh = new THREE.Mesh(g, steel)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...b.dir))
    mesh.position.set(...b.at)
    put(b.sunk ? 'boulons' : 'niveau', `tige-${i}`, b.sunk ? `Châssis : boulon M8 × ${b.length}, tête hexagonale` : `Réglage de niveau : tige filetée M8, ${b.length} mm`, mesh)
  })
  const foot = new THREE.Group()
  foot.add(...[rod(5, 60, 23), new THREE.CylinderGeometry(9, 19, 19, 20).translate(0, 9.5, 0), rod(9.5, 8, 24, 6), rod(9.5, 8, FOOT - 8, 6)].map((g) => new THREE.Mesh(g, steel)))
  fuse(foot)
  l.posts.forEach((p, i) => {
    const o = new THREE.Mesh((foot.children[0] as THREE.Mesh).geometry, steel)
    o.position.set((p.from[0] + p.to[0]) / 2, p.from[1] - FOOT, (p.from[2] + p.to[2]) / 2)
    put('pieds', `pied-${i}`, 'Pied réglable M10', o)
  })

  // ---- prises : un peu rentrées, corps derrière le fond ----
  l.sockets.forEach((x, i) => {
    const o = new THREE.Group()
    const add = (g: THREE.BufferGeometry, m: THREE.Material, dx: number, z: number) => {
      const q = new THREE.Mesh(g, m)
      q.position.set(dx, 0, z)
      o.add(q)
    }
    add(new THREE.BoxGeometry(SOCKETS.long - 1, SOCKETS.high - 1, SOCKETS.deep - 1), LOOKS.noir, 0, -SOCKETS.deep / 2 - 0.5)
    const disc = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, quality.small ? 16 : 32).rotateX(Math.PI / 2)
    for (let n = 0; n < SOCKETS.count; n++) {
      const at = (n - (SOCKETS.count - 1) / 2) * 54
      add(disc(21, 0.8), LOOKS.alu, at, -0.7)
      for (const k of [-9.5, 9.5]) add(disc(2.6, 0.5), LOOKS.noir, at + k, -0.25)
    }
    o.position.set(x, SOCKETS.y + SOCKETS.high / 2, -l.settings.depth - SOCKETS.inset)
    put('prises', `prises-${i}`, 'Prise simple', o)
  })

  // interrupteur général : allumé, enfoncé en haut
  {
    const [w, h, d] = [SOCKETS.long - 1, SOCKETS.high - 1, SOCKETS.deep - 1]
    const key = box(LOOKS.rouge, [-17, -21, -3], [17, 21, 3])
    key.rotation.x = 0.12
    const o = new THREE.Group().add(box(LOOKS.alu, [-w / 2, -h / 2, -d - 0.5], [w / 2, h / 2, -0.5]), key)
    o.position.set(l.cutoff, SOCKETS.y + SOCKETS.high / 2, -l.settings.depth - SOCKETS.inset)
    put('prises', 'interrupteur', 'Interrupteur général : coupe tout l’établi', o)
  }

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
    const { strips, hub, z, cords, junctions, ties } = power(l)
    strips.forEach(({ x, dir }, i) => {
      const o = createOutlets(POWER_STRIP, dir, false)
      o.position.set(x, 0, z)
      put('multiprises', `multiprise-${i}`, `Multiprise de ${POWER_STRIP.count}, sur ${i ? 'V10' : 'V8'}`, o)
    })
    const low = createHub()
    low.position.set(hub.x, 0, z)
    put('technique', 'technique', 'Groupe de prises technique', low)
    const loose = (list: THREE.Object3D[]) => new THREE.Group().add(...list)
    cords.forEach((c, i) => {
      const parts: THREE.Object3D[] = [cable(c.way, c.kind)]
      if (c.plug) parts.push(...plug(c.plug.x, c.plug.y, z, c.plug.dir))
      put(c.kind === 'main' ? 'technique' : c.kind === 'lead' ? 'multiprises' : 'lampes', `câble-${i}`, `${c.label} : ${(c.long / 1000).toFixed(1).replace('.', ',')} m`, loose(parts))
    })
    junctions.forEach((j, i) => put('technique', `dérivation-${i}`, 'Boîte de dérivation', createJunction(j)))
    const held = loose(ties.flatMap(createTie))
    fuse(held)
    put('technique', 'serflex', `Serflex : ${ties.length}`, held)
  }

  put('vis', 'vis-renforts', `Vis à bois des renforts, avec de la colle : ${held.length}`, createScrews(held))
  l.stays.forEach((r, i) => put('traverses', `renfort-${i}`, `${r.what} : lambourde de ${Math.round(r.to[0] - r.from[0])} mm`, block(r.from, r.to, pine)))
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
    if (i === 2) {
      const crate = createToolBox(IN_BIN)
      crate.position.set(-IN_BIN.size[0] / 2, 10, -IN_BIN.size[2] / 2)
      put('bacs', 'ponceuse-delta', `${IN_BIN.name}, ${IN_BIN.text}, dans sa boîte`, crate, o)
    }
    return { o, z: at[2] }
  })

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
  // leurs cordons, montrés quand la machine est sur la table
  const leads = ([['Laser', LASER.width, 1], ['CNC', MILL.width, 2]] as const).map(([name, wide, count]) => {
    const all = new THREE.Group()
    group.add(all)
    tableLeads(l, l.laser.x + OUT - wide / 2, count).forEach((way, i) => {
      const o = new THREE.Group()
      const end = new THREE.Group()
      end.add(...plug(0, 0, 0, 1))
      end.rotation.y = -Math.PI / 2
      end.position.set(way[0][0], way[0][1], way[0][2] - POWER_STRIP.plug.long)
      o.add(cable(way, 'lead'), end)
      put('prises', `cordon-${name}-${i}`, `${name} : cordon${count > 1 ? ` ${i + 1} sur ${count}` : ''}, dans une prise du bout de gauche`, o, all)
    })
    return all
  })
  for (const { what, from, to } of [l.laser.shelf, l.mill.shelf, ...l.rack.shelves]) put('butée', what, `${what}, en MDF : ${Math.round(to[0] - from[0])} × ${Math.round(to[2] - from[2])} mm`, sheet(from, to, true))
  l.rack.lips.forEach((k, i) => put('butée', `baguette-${i}`, `${k.what} : ${k.to[1] - k.from[1]} mm de haut, collée`, sheet(k.from, k.to, true)))
  for (const { what, object } of createVacuum()) {
    object.position.set(l.vacuum, l.ground(l.vacuum), -VACUUM.front - VACUUM.depth / 2)
    object.rotation.z = Math.atan(l.ground(1) - l.ground(0))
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
  traits(l).forEach(({ piece, axis, edge, at, jigs }, i) => {
    const [a, b] = [piece.from.map((v) => v - 0.6) as P3, piece.to.map((v) => v + 0.6) as P3]
    ;[a[axis], b[axis]] = [at - 1, at + 1]
    const o = box(clear, a, b)
    o.add(redLine(a, b, axis))
    put('traits', `pose-${i}`, `${piece.mark} · Trait à ${nb(edge, Number.isInteger(edge) ? 0 : 1)} mm ${FROM[axis]}, pour ${jigs.join(' et ')}`, o)
  })

  // ---- trait d'alignement : son bord de derrière est pile dans le prolongement du guide de la scie, à la demande de l'utilisateur ----
  const pencil = paint(0xb3261e, 0.8)
  const mark = (a: number, b: number) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.3, GUIDE_LINE.wide), pencil)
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
  // les deux planches percées qui les tiennent, en deux couches : celle de derrière porte aussi les creux des vis
  const behind = rearHolder(l)
  put('tuyaux', 'traverse-tuyaux', `${behind.beam.what} : lambourde de ${Math.round(behind.beam.to[0] - behind.beam.from[0])} mm`, block(behind.beam.from, behind.beam.to, pine, null, holesIn(behind.beam, behind.pins)))
  put('vis', 'vis-traverse-tuyaux', `Vis à bois de la traverse des tuyaux : ${behind.pins.length}`, createScrews(behind.pins))
  for (const [n, h] of [holder(l), behind].entries()) {
    const [w, tall, deep] = h.to.map((v, i) => v - h.from[i])
    const o = new THREE.Group()
    for (const [back, thick, sunk] of [[SCREW.sunk, deep - SCREW.sunk, false], [0, SCREW.sunk, true]] as const) {
      const shape = new THREE.Shape([[0, 0], [w, 0], [w, tall], [0, tall]].map(([x, y]) => new THREE.Vector2(x, y)))
      const round = (x: number, y: number, r: number) => shape.holes.push(new THREE.Path().absarc(x - h.from[0], y - h.from[1], r, 0, 2 * Math.PI, true) as THREE.Path)
      for (const q of h.holes) round(q.x, q.y, HOLDER.hole)
      if (!sunk) {
        const edges = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), plywood(deep))
        inkEdges(edges, shape, deep, 1)
        edges.position.set(h.from[0], h.from[1], h.from[2] + back)
        o.add(edges)
        continue
      }
      for (const s of h.screws) round(s.at[0], s.at[1], SCREW.hole)
      const face = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), plywood(deep))
      face.position.set(h.from[0], h.from[1], h.from[2] + back)
      o.add(face)
    }
    // au marqueur, sur la poutre, au-dessus de chaque bout
    if (!n) for (const q of h.holes) {
      const map = canvasTexture(256, 128, (c) => {
        c.fillStyle = '#14202c'
        c.font = '700 44px system-ui, sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        q.name.forEach((t, i) => c.fillText(t, 128, 64 + (i - (q.name.length - 1) / 2) * 50))
      })
      const ink = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
      ink.position.set(q.x, (h.beam.from[1] + h.beam.to[1]) / 2, h.beam.to[2] + 0.2)
      o.add(ink)
    }
    put('tuyaux', `planche-tuyaux-${n}`, `Planche percée des tuyaux, ${n ? 'derrière' : 'devant'} : ${Math.round(w)} × ${Math.round(tall)} mm`, o)
    put('vis', `vis-planche-tuyaux-${n}`, `Vis à bois de la planche des tuyaux, ${n ? 'derrière' : 'devant'} : ${h.screws.length}`, createScrews(h.screws))
  }
  const ducts = DUCTS.map((id) => {
    // `hand` : le tuyau à main et son embout, montrés par leur bouton
    const [duct, link, hand] = [new THREE.Group(), new THREE.Group(), new THREE.Group()]
    const hose = hoses(l, 0, choice[0] === 'raboteuse')[id]
    const main = pipe(hose.way, HOSE.radius, soft)
    put('tuyaux', `tuyau-${id}`, `${hose.label} : ${(hose.long / 1000).toFixed(1).replace('.', ',')} m`, main.o, duct)
    put('tuyaux', `flexible-${id}`, 'Flexible de l’aspirateur, branché', pipe(hookUp(l, hose), HOSE.pipe, paint(0x9aa1a7, 0.6)).o, link)
    if (id === 'saw' && choice[0] === 'raboteuse') {
      const { inside, cone, at } = PLANER_PORT
      const o = new THREE.Mesh(new THREE.CylinderGeometry(HOSE.radius + 2, inside, cone + 8, 28).rotateZ(Math.PI / 2), soft)
      o.position.set(at[0] - cone / 2 - 2, at[1], at[2])
      put('tuyaux', 'reduction', 'Réduction : de la sortie de la dégauchisseuse, 64 mm dedans, au tuyau', o, duct)
    }
    if (isPort(id)) {
      const way = handOf(l, id)
      const grey = paint(0x9aa1a7, 0.6)
      put('tuyaux', `main-${id}`, 'Tuyau à main, à brancher sur une des trois prises du fond', pipe(way, HOSE.pipe, grey).o, hand)
      // la planchette, collée et vissée derrière le fond
      const plate = backers().find((k) => k.x === PORTS[id].x)!
      const board = new THREE.Shape([[-BACKER.half[0], -BACKER.half[1]], [BACKER.half[0], -BACKER.half[1]], [BACKER.half[0], BACKER.half[1]], [-BACKER.half[0], BACKER.half[1]]].map(([a, b]) => new THREE.Vector2(a, b)))
      board.holes.push(new THREE.Path().absarc(0, 0, HOLE.radius, 0, 2 * Math.PI, true) as THREE.Path)
      const small = new THREE.Mesh(new THREE.ExtrudeGeometry(board, { depth: PANEL, bevelEnabled: false }), plywood(PANEL))
      small.position.set(plate.x, plate.y, plate.from[2])
      put('tuyaux', `planchette-${id}`, `Planchette de la sortie : ${2 * BACKER.half[0]} × ${2 * BACKER.half[1]} mm, derrière le fond`, small, duct)
      if (id === 'drill') {
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, 110, 20).rotateZ(Math.PI / 2), soft)
        sleeve.position.set(...hose.way[hose.way.length - 1])
        put('tuyaux', 'raccord-y', 'Raccord en Y : perceuse et bout de gauche sur le même tuyau', sleeve, duct)
      }
      // le suceur : rond côté tuyau, puis de plus en plus plat jusqu'à sa fente, noire
      const { from, to } = nozzleOf(l, id)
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
      put('tuyaux', `embout-${id}`, `Embout fin de ${NOZZLE.long / 10} cm, pour les coins`, nozzle, hand)
    }
    group.add(duct, link, hand)
    return { id, duct, link, hand, main }
  })
  let aimed = 0
  let drawn: Duct = 'saw'
  let shown = false
  /** Là, sa machine en place et immobile ? Sinon le tuyau est débranché. */
  const joined = [choice[0] === 'scie' || choice[0] === 'raboteuse', choice[1] === 'affleureuse', true, true, true]
  const connect = (still: boolean[]) => ducts.forEach(({ id, duct, link, hand }, i) => {
    duct.visible = joined[i] && still[i]
    link.visible = duct.visible && drawn === id
    hand.visible = link.visible && shown
  })
  connect([true, true, true, true, true])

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
    const man = createPerson()
    man.position.set(0, l.ground(0), PERSON.front)
    put('homme', 'homme', `Homme de ${(PERSON.high / 1000).toFixed(2).replace('.', ',')} m`, man)
  }
  const all = machines()
  ;[...l.mill.cleats, ...l.rack.cleats, l.rack.rear, l.mill.rear].forEach((k, i) => put('butée', `appui-${i}`, `${k.what} : lambourde de ${Math.round(Math.max(k.to[2] - k.from[2], k.to[0] - k.from[0]))} mm`, solid({ ...k, look: 'bois', batten: true }, [...cleatScrews(l), ...rackScrews(l)])))
  put('vis', 'vis-appuis', `Vis à bois des appuis de côté, dans les poteaux : ${cleatScrews(l).length}`, createScrews(cleatScrews(l)))
  put('vis', 'vis-étage', `Vis à bois des appuis de derrière, sous la CNC et la perceuse : ${rackScrews(l).length}`, createScrews(rackScrews(l)))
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
  l.bays.forEach((bay, i) => {
    const moving = drawers[i]
    moving.position.x = bay.x
    const m = all.find((q) => q.id === choice[i])
    if (!m) return
    const detailed: Partial<Record<MachineId, () => Chunk[]>> = { scie: createSaw, perceuse: createDrill, raboteuse: createPlaner }
    for (const { what, object } of detailed[m.id]?.() ?? []) put(m.id, `${m.id}-${i}-${what}`, what, object, moving)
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
      for (const o of laser) o.position.set(l.laser.x + (on.laser ? 0 : OUT), on.laser ? l.laser.shelf.to[1] : 0, o.position.z)
      leads.forEach((g, i) => (g.visible = i ? !on.mill : !on.laser))
      for (const o of mill) {
        o.position.x = l.mill.x + (on.mill ? 0 : OUT)
        o.position.y = on.mill ? l.mill.shelf.to[1] : 0
        o.position.z = (on.mill ? -MILL.front : 0) - MILL.depth / 2
      }
    },
    hide: (parts: Set<string>, units: Set<string>) => {
      for (const m of meshes) m.visible = !parts.has((m.userData.part as Part).id) && !units.has((m.userData.unit as Unit).key)
    },
    /** Tout ce qui glisse. `swap` : chaque place, 1 sortie pour être changée ; `bin` : les bacs, tirés jusqu'où ils tiennent encore ; `drawer` : les tiroirs, ouverts en entier. */
    slide: (swap: readonly number[] = [0, 0, 0], bin = 0, drawer = 0, store = 0) => {
      // la raboteuse rangée sort droit devant, en entier
      spot.position.z = STORE.z + store * STORE.pull
      for (const { half, whole } of pulls) {
        half.position.z = (drawer * DRAWER.slide.long) / 2
        whole.position.z = drawer * DRAWER.slide.long
      }
      for (const { o, z } of bins) o.position.z = z + bin * BIN.out
      drawers.forEach((d, i) => {
        d.position.z = swap[i] * 900
      })
      connect([swap[0] === 0, swap[1] === 0, true, true, true])
    },
    /** `guide` : la butée de l'affleureuse, que son tuyau suit ; `on` : le tuyau où l'aspirateur est branché ; `hand` : le tuyau à main montré sur sa prise. À appeler avant `slide`. */
    suck: (guide: number, on: Duct, hand: boolean) => {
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
