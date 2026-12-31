/** Caisse à copeaux sous la scie, à l'idée de l'utilisateur, à la place d'un bac : l'air y tourne sous le couvercle, les copeaux tombent, et l'aspirateur ne reçoit que la poussière fine. Déflecteur de type Thien, pas essayé. */
import { lengthOf, rounded } from '#lib/hardware'
import type { Run } from './power.ts'
import { DOCK, HAND, HOSE, hoses, PLUG, type Hose } from './hoses.ts'
import { BIN, PANEL, SEPARATOR, VACUUM, type Layout, type P3 } from './layout.ts'

/**
 * `gap` : du dessous du couvercle au déflecteur, la hauteur de l'anneau ; `radius` : celui de l'anneau et du déflecteur, 296 mm de diamètre, à la demande de l'utilisateur, pour ses plaques de 300 ; `plate` : épaisseur du déflecteur, deux disques de contreplaqué de 3 collés, son choix ; `slot` : largeur de la fente, courante pour ce montage, l'angle où elle commence et celui qu'elle fait, un peu moins que les 240 courants ; `bridge` : languette laissée au milieu, à l'idée de l'utilisateur, collée sous le troisième raccord du tour : elle coupe la fente en deux ; `ring` : épaisseur de l'anneau, en contreplaqué plié, à l'idée de l'utilisateur ;
 * `pipe` : trous des coudes dans le couvercle ; `inlet` : du milieu du couvercle à l'arrivée, vers le fond ; `elbow` : axe des coudes au-dessus du couvercle, leur rayon dehors, et leur bout, PVC de 50, supposés.
 */
export const SWIRL = { gap: 80, plate: 6, radius: 148, slot: { wide: 28, start: 105, angle: 210, bridge: { at: 210, wide: 40 } }, ring: 3, inlet: 105, elbow: { up: 45, radius: 28, reach: 45 }, pipe: 50, screws: 42 }
/**
 * Anneau, à l'idée de l'utilisateur : une plaque de contreplaqué de 3 percée d'un grand trou, collée sous le couvercle (`plate` : en travers, en profondeur), et le tour plié dedans, en `pieces` morceaux. `ease` : jeu du trou, sur le rayon ; `joints` : angles des raccords, comptés depuis la droite, vers le fond : le plein du déflecteur, collé dessous sans tige, prend un morceau entier et un bout des deux autres, à la demande de l'utilisateur. `tape` : largeur du scotch, dehors sur les raccords, à la demande de l'utilisateur.
 */
export const HOOP = { plate: [310, 390], pieces: 3, ease: 0.2, joints: [90, 210, 330], tape: 50 }
/** Les deux fentes du déflecteur, de part et d'autre de la languette : angles de début et de fin. */
export const SLOTS = (() => {
  const { start, angle, bridge } = SWIRL.slot
  const half = ((bridge.wide / 2 / SWIRL.radius) * 180) / Math.PI
  return [[start, bridge.at - half], [bridge.at + half, start + angle]]
})()
/** Contour du déflecteur, arc par arc : rayon, angles de début et de fin, depuis la droite, vers le fond. */
export const discArcs = (out: number): [long: number, from: number, to: number][] => {
  const inner = SWIRL.radius - SWIRL.slot.wide
  const [[a, b], [c, d]] = SLOTS
  return [[out, d, a + 360], [inner, a, b], [out, b, c], [inner, c, d]]
}
/** Longueur d'un morceau du tour, mesurée au milieu de son épaisseur, un demi-millimètre de moins pour le joint. */
export const HOOP_LONG = Math.round((2 * Math.PI * (SWIRL.radius - SWIRL.ring / 2)) / HOOP.pieces * 2) / 2 - 0.5
/** Bouts de tube PVC collés dans les coudes, à la demande de l'utilisateur : les deux tuyaux s'y débranchent, comme dans les autres manchons. `out` : ce qui dépasse du coude. */
export const STUB = { long: 60, out: 30 }
/** Mou du tuyau de l'aspirateur, pour le débrancher de la caisse, estimé. */
export const SLACK = 100
/**
 * Bac Euronorm de 60 L, parois pleines, de Tecnomat (ex-Bricoman), sous le déflecteur, petit côté devant, à la demande de l'utilisateur : rien à fabriquer, c'est lui qu'on vide. La même pression règne dedans et dehors : il ne s'écrase pas.
 * `size`, `tall`, `litres` : sa fiche. `ledge` : épaisseur du cadre, dans ses planches de 5 : c'est ce qui laisse passer le 60 L sous la scie.
 * `side` : jeu de chaque côté ; `frame` : largeur du cadre collé aux parois juste au-dessus de son bord, sans joint, à la demande de l'utilisateur : presque aucun copeau ne tombe à côté ; `front`, `back` : devant et derrière ; `over` : au-dessus de son bord, sous la traverse ; `under` : de la traverse au déflecteur ; `pull` : ce qu'il sort dans la 3D.
 */
export const TUB = { size: { wide: BIN.wide, foot: BIN.foot, long: BIN.long }, tall: BIN.high, litres: 60, side: 2, frame: 40, ledge: 5, front: 2, back: 3, over: 2, under: 8, pull: 640 }
/** Fixation de la plaque de devant, à l'idée de l'utilisateur : deux vis papillon à travers elle, dans des écrous à griffes enfoncés au marteau derrière la traverse. `apart` : du milieu à chaque vis ; `long` : la vis, sous sa tête ; `bore`, `nut` : trous de la plaque et de la traverse ; `head` : ce que dépassent les ailes, estimé. */
export const WING = { apart: 140, size: 6, long: 30, bore: 7, nut: 8, head: 17 }
/** `ply` : en contreplaqué de 15, dans une chute, à la demande de l'utilisateur ; sinon en MDF. */
export interface Slab { what: string; from: P3; to: P3; ply?: boolean }
/** La caisse : trois parois et une traverse devant, un fond entre elles, un couvercle collé dessus, sans renfort, à la demande de l'utilisateur, une plaque sur tout le devant et le bac dedans. La plaque tient par deux vis papillon en haut (`WING`). */
export const separatorBox = (l: Layout) => {
  const { from, to } = l.separator
  const [x0, y0, z0] = from
  const [x1, y1, z1] = to
  const under = y1 - PANEL
  const slab = (what: string, a: P3, b: P3): Slab => ({ what: `Caisse à copeaux, ${what}`, from: a, to: b })
  const x = (x0 + x1) / 2
  const z = (z0 + z1) / 2
  const floor = under - SWIRL.gap - SWIRL.plate
  const rim = floor - TUB.under
  const walls = [
    slab('côté', [x0, y0, z0], [x0 + PANEL, under, z1]),
    slab('côté', [x1 - PANEL, y0, z0], [x1, under, z1]),
    // dans une chute de contreplaqué : en MDF, il demanderait un panneau de plus
    { ...slab('bout', [x0 + PANEL, y0, z0], [x1 - PANEL, under, z0 + PANEL]), ply: true },
    { ...slab('traverse de devant', [x0 + PANEL, rim, z1 - PANEL], [x1 - PANEL, under, z1]), ply: true },
    slab('fond', [x0 + PANEL, y0, z0 + PANEL], [x1 - PANEL, y0 + PANEL, z1]),
  ]
  const door: Slab = { ...slab('plaque de devant', [x0, y0, z1], [x1, y1, z1 + PANEL]), ply: true }
  const bin = { from: [x - TUB.size.wide / 2, y0 + PANEL, z1 - TUB.front - TUB.size.long] as P3, to: [x + TUB.size.wide / 2, y0 + PANEL + TUB.tall, z1 - TUB.front] as P3 }
  const [f0, f1, g0, g1, w] = [x0 + PANEL, x1 - PANEL, z0 + PANEL, z1 - PANEL, TUB.frame]
  const ledge = (a: number, b: number, m: number, n: number): Slab => ({ ...slab('cadre au-dessus du bac', [a, rim, m], [b, rim + TUB.ledge, n]), ply: true })
  const frame = [ledge(f0, f0 + w, g0, g1), ledge(f1 - w, f1, g0, g1), ledge(f0 + w, f1 - w, g0, g0 + w), ledge(f0 + w, f1 - w, g1 - w, g1)]
  return {
    /** Vis papillon : leur axe, en travers et en hauteur. */
    wings: [-1, 1].map((k): [number, number] => [x + k * WING.apart, (rim + under) / 2]),
    walls, lid: slab('couvercle', [x0, under, z0], to), door, bin, frame,
    /** Dessous du couvercle, dessous du déflecteur, et le milieu des deux. */
    under, floor, middle: [x, z] as const,
    /** Copeaux que tient le bac, à ras bord (L), sur sa fiche. */
    room: TUB.litres,
  }
}
/** Trous ronds du couvercle, depuis le milieu (à droite, vers soi) : les deux coudes. */
export const LID_HOLES = [[0, 0, SWIRL.pipe], [0, -SWIRL.inlet, SWIRL.pipe]]
const turnBy = (deg: number) => (deg * Math.PI) / 180
/** Morceaux en contreplaqué de 3 mm, au format du projet CNC : la plaque percée, les deux disques du déflecteur, le second tourné d'un quart de tour pour croiser le fil, et le tour ; contours à plat, u à droite, v vers soi, places dans le monde, sens du fil imposé pour le tour et les disques. */
export const swirlPanels = () => {
  const { radius, ring, gap, plate } = SWIRL
  type Dot = [number, number]
  const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0
  const arc = (long: number, from: number, to: number): Dot[] => {
    const n = Math.ceil(Math.abs(to - from) / 3)
    return Array.from({ length: n + 1 }, (_, i) => { const a = turnBy(from + ((to - from) * i) / n); return [r3(long * Math.cos(a)), r3(-long * Math.sin(a))] })
  }
  const ringOf = (long: number): Dot[] => arc(long, 0, 360).slice(0, -1)
  const rect = (w: number, h: number): Dot[] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
  const solid = discArcs(radius).flatMap(([long, a, b]) => arc(long, a, b))
  const mid = [0, 1].map((k) => { const list = solid.map((p) => p[k]); return (Math.min(...list) + Math.max(...list)) / 2 })
  // le deuxième disque est dessiné tourné d'un quart de tour, et remis droit en 3D
  const turned = ([u, v]: Dot): Dot => [v, r3(-u)]
  const base = { category: 'Caisse à copeaux', thickness: ring, snugDepths: [] as number[], rotate: 'none' as const }
  return [
    { ...base, id: 'P', outer: rect(HOOP.plate[1], HOOP.plate[0]), holes: [ringOf(radius + HOOP.ease)], position: [0, gap + plate - ring / 2, 0], rotation: [-90, 0, 90] },
    { ...base, id: 'D', outer: solid, position: [r3(mid[0]), ring * 1.5, r3(mid[1])], rotation: [-90, 0, 0] },
    { ...base, id: 'D', outer: solid.map(turned), position: [r3(mid[0]), ring / 2, r3(mid[1])], rotation: [-90, 0, -90] },
    // le tour, à plat dans l'appli : elle ne plie pas le bois
    ...Array.from({ length: HOOP.pieces }, (_, n) => ({ ...base, id: 'T', outer: rect(HOOP_LONG, gap), position: [0, gap / 2, 220 + 20 * n] })),
  ]
}
/** À couper dans le MDF : côtés, fond et couvercle ; `ply` : dans le contreplaqué de 15, le bout, la plaque de devant et sa traverse. Le cadre et le déflecteur sortent de ses plaques à lui. */
export const separatorParts = (l: Layout, ply = false) => {
  const { walls, lid, door } = separatorBox(l)
  return [...[...walls, lid, door].filter((k) => Boolean(k.ply) === ply).map(({ what, from, to }) => {
    const [, wide, long] = to.map((v, i) => Math.round(v - from[i])).sort((a, b) => a - b)
    return { name: what, long, wide }
  })]
}
/** Bouche de chaque manchon, au bout de son coude, sur le couvercle, tournée vers la droite : l'arrivée au fond, le départ au milieu. */
export const mouth = (l: Layout, back: number): P3 => {
  const { middle: [x, z] } = separatorBox(l)
  return [x + SWIRL.elbow.reach + STUB.out, l.separator.to[1] + SWIRL.elbow.up, z - back]
}
/** Le tuyau, au sortir de son embout. */
const leave = ([x, y, z]: P3): P3 => [x + PLUG.out, y, z]
/** Ils descendent entre la caisse et la coulisse, puis passent sous elle et ses tiges. */
export const DROP = SEPARATOR.shift + SEPARATOR.wide / 2 + HOSE.radius + 4
/** Le flexible, là où il monte derrière V9, au milieu du poteau, contre lui, à la demande de l'utilisateur ; `over` : là où il repart vers les manchons ; `low` : là où il revient devant, sous la planche percée, plus bas que la poignée de l'aspirateur, qu'il enjambe d'environ 1,5 cm ; `tie` : son serflex, au-dessus de C2 ; `free` : sa longueur après lui, la même pour les quatre manchons, à la demande de l'utilisateur : assez pour celui de l'affleureuse, le plus loin ; sur les autres, le reste fait une boucle vers le fond. */
export const POST = { x: 452, z: -84 - HOSE.radius - 2, over: -254, low: -280, tie: -296, free: 700 }
/** Ce qui reste du flexible après son serflex (mm). */
export const freeOf = (way: P3[]): number => {
  const from = way.findIndex((p) => Math.abs(p[0] - POST.x) < 1 && p[1] >= POST.tie)
  return way.slice(from + 1).reduce((n, p, i) => n + Math.hypot(...p.map((v, k) => v - way[from + i][k])), 0)
}
/** Du tuyau choisi à la caisse, le flexible de l'aspirateur : par-dessus lui, sans dépasser du bord des tables. Virages supposés. */
export const hookUp = (l: Layout, to: Hose): P3[] => {
  const [x, y] = to.end
  const start = leave(mouth(l, SWIRL.inlet))
  const [over, deep, front] = [POST.over, start[2], -HOSE.pipe - 1]
  // celui de l'affleureuse passe devant la poignée de l'aspirateur : il reste bas, sous la planche percée ; les autres l'enjambent
  const high = x > l.vacuum + 105 ? POST.low : over
  const run = (back: number) => rounded([start, [DROP, start[1], deep], [DROP, -405, deep], [POST.x, -405, deep], [POST.x, -405, POST.z], [POST.x, over, POST.z], [POST.x, over, POST.z - back], [x, high, POST.z - back], [x, POST.low, front], [x, y, front], [x, y, PLUG.out - DOCK.front]], HOSE.tight, 8) as P3[]
  // la boucle vers le fond prend juste ce qu'il y a de trop
  let [least, most] = [1, 400]
  for (let i = 0; i < 24; i++) {
    const half = (least + most) / 2
    if (freeOf(run(half)) < POST.free) least = half
    else most = half
  }
  return run(least)
}
/** Milieu du tuyau de l'aspirateur, entre V9 et lui. */
const SLOT = 504
/** Serflex qui le tient contre V9, à la demande de l'utilisateur : autour du poteau et du tuyau, là où il descend devant. */
export const vacuumTie = (l: Layout) => {
  const post = l.pieces.find((p) => p.mark === 'V9')!
  const [y, r, z] = [-540, HOSE.radius + 1.5, -HOSE.radius - 1]
  const [x0, z0, z1] = [post.from[0] - 1.2, post.from[2] - 1.2, post.to[2] + 1.2]
  const round = [100, 70, 40, 10, -20, -45].map((a): P3 => [SLOT + r * Math.cos((a * Math.PI) / 180), y, z + r * Math.sin((a * Math.PI) / 180)])
  const way: P3[] = [[x0, y, z0], [x0, y, z1], ...round, [post.to[0] + 2, y, z0], [x0, y, z0]]
  return { mark: 'V9', post, way }
}
/** Serflex qui tient le flexible contre le dos de V9, à la demande de l'utilisateur. */
export const flexTie = (l: Layout) => {
  const post = l.pieces.find((p) => p.mark === 'V9')!
  const [y, r, x0, x1, z1] = [POST.tie, HOSE.radius + 1.5, post.from[0] - 1.2, post.to[0] + 1.2, post.to[2] + 1.2]
  const round = [0, -30, -60, -90, -120, -150, -180].map((a): P3 => [POST.x + r * Math.cos((a * Math.PI) / 180), y, POST.z + r * Math.sin((a * Math.PI) / 180)])
  return { mark: 'V9', post, way: [[x0, y, z1], [x1, y, z1], [x1, y, post.from[2]], ...round, [x0, y, post.from[2]], [x0, y, z1]] as P3[] }
}
/** De la caisse à la prise de l'aspirateur, un bout du tuyau des copeaux : entre le poteau et lui, puis devant. */
export const toVacuum = (l: Layout): P3[] => {
  const start = leave(mouth(l, 0))
  const port: P3 = [l.vacuum, l.ground(l.vacuum) + 350, -VACUUM.front - VACUUM.depth / 2 + 162]
  const [low, slot, front] = [-450, SLOT, -HOSE.radius - 1]
  return rounded([start, [DROP, start[1], start[2]], [DROP, low, start[2]], [slot, low, start[2]], [slot, low, front], [slot, port[1], front], [port[0], port[1], front], port], HOSE.tight, 8) as P3[]
}
/** Serflex sous C7 et C2, à la demande de l'utilisateur : un par tuyau de la caisse, autour des deux chevrons et du tuyau. Il passe dessous, monte d'un côté devant lui, de l'autre derrière, et se ferme en biais dans le jour, sous la glissière. */
export const crateTies = (l: Layout) => {
  const [inner, outer] = ['C7', 'C2'].map((mark) => l.pieces.find((p) => p.mark === mark)!)
  const [left, right, top] = [inner.from[0] - 2, outer.to[0] + 2, outer.to[1] + 2]
  const middle = (left + right) / 2
  return ([['flexible', hookUp(l, hoses(l).saw)], ['aspirateur', toVacuum(l)]] as const).map(([id, hose]) => {
    const [, y, z] = hose.reduce((p, q) => (q[1] < outer.from[1] && Math.abs(q[0] - middle) < Math.abs(p[0] - middle) ? q : p))
    const side = HOSE.radius + 3
    const way: P3[] = [[middle, y - side, z], [left + 20, y - side + 4, z + side - 8], [left, y, z + side], [left, top, z + side], [right, top, z - side], [right, y, z - side], [right - 20, y - side + 4, z - side + 8], [middle, y - side, z]]
    return { id, hose, way }
  })
}
/** Rouleau du tuyau de 35, et flexible livré avec l'aspirateur, le plus court des deux versions (mm). */
export const HOSE_ROLL = 20000
export const HOSE_GIVEN = 2200
/** À la coupe : 5 cm de marge, puis arrondi aux 10 cm du dessus. */
const cutAt = (long: number) => Math.ceil((long + 50) / 100) * 100
/** Morceaux à couper dans le rouleau. Celui du centre sert à la scie et à la dégauchisseuse : le plus long des deux trajets. */
export const hoseCuts = (l: Layout): Run[] => {
  const [cut, planed] = [hoses(l), hoses(l, 0, true)]
  const list: [string, number, number][] = [
    ['Scie et dégauchisseuse → planche aux manchons', Math.max(cut.saw.long, planed.saw.long), 0],
    ['Affleureuse → planche aux manchons', cut.router.long, 0],
    ['Arrivée de gauche → planche aux manchons', cut.left.long, 0],
    ['Arrivée de droite → planche aux manchons', cut.right.long, 0],
    ['Caisse à copeaux → aspirateur', lengthOf(toVacuum(l)), SLACK],
  ]
  return [
    ...list.map(([name, drawn, slack], i) => ({ mark: `T${i + 1}`, name, drawn: Math.round(drawn), length: cutAt(drawn + slack) })),
    { mark: 'T6', name: 'Tuyau à main', drawn: HAND, length: HAND },
  ]
}
/** Le flexible, de la caisse aux manchons : la même longueur pour les quatre. */
export const flexCut = (l: Layout): Run => {
  const drawn = Math.round(lengthOf(hookUp(l, hoses(l).saw)))
  return { mark: 'F', name: 'Caisse à copeaux → un des quatre manchons', drawn, length: cutAt(drawn - 50) }
}
