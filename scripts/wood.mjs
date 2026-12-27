// Pièces en bois de Mural : robot qui dessine sur un mur, suspendu à deux courroies (https://github.com/nikivanov/mural, licence CC BY-NC 4.0 : pas de vente), carte MKS-DLC32.
// Les pièces imprimées en 3D sont refaites en couches de contreplaqué de 3 mm collées. Les contours viennent de `cad/slices.json` (coupes des pièces d'origine, voir `cad/slices.py`).
// Ce qui ne s'empile pas bien est debout : support du servo, guides de courroie, crémaillère et pignon.
// Repère (mm) : x droite, y = hauteur depuis le mur (le mur est en y = 0, dessous), z vers l'avant = bas du robot, côté connecteurs.
// `group` range chaque pièce pour la notice de montage (docs/montage.md) ; `scripts/export-cnc.mjs` l'enlève.
// npm run wood  →  wood/parts.json
import { readFileSync, writeFileSync } from 'node:fs'

const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
const circle = (cx, cy, r, n = 32) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n)])
const C = JSON.parse(readFileSync(new URL('./cad/slices.json', import.meta.url), 'utf8'))

const t = 3
const PEN = { x: 0, z: -42.72, ro: 10.4, ri: 8.37 } // axe et rayons du tube du stylo

const r2 = (v) => Math.round(v * 100) / 100 + 0
const round = (pts) => pts.map(([x, y]) => [r2(x), r2(y)])
const isCircle = (c) => typeof c[0] === 'number'
const points = (c) => (isCircle(c) ? circle(c[0], c[1], c[2], c[2] < 4 ? 24 : 48) : c)
const box = (pts) => {
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}
const panels = []
/** Rangement des pièces ajoutées, pour la notice : « groupe » ou « groupe:couche ». */
let group = ''
/** Ajoute une planche ; contours ramenés à (0, 0). `at(cx, cy)` : centre dans le monde, à partir du centre du contour. */
const add = (id, category, outer, holes, at, extra) => {
  const o = points(outer)
  const [x0, y0, x1, y1] = box(o)
  const move = (pts) => round(pts.map(([x, y]) => [x - x0, y - y0]))
  // serrage des crans coupé par défaut : les contours viennent de coupes ; `SNUG` pour les plaques crantées
  panels.push({ id, group, category, thickness: t, outer: move(o), holes: holes.map((h) => move(points(h))), position: at((x0 + x1) / 2, (y0 + y1) / 2).map(r2), snugDepths: [], ...extra })
}
/** Couche à plat : contour en (x, z), dessous à la hauteur y. */
const flat = (id, category, p, y, extra = {}) => add(id, category, p.outer, p.holes ?? [], (x, z) => [x, y + (extra.thickness ?? t) / 2, z], { rotation: [-90, 0, 0], ...extra })
/** Plaque debout face à l'avant : contour en (x, hauteur), de z à z + épaisseur. */
const upright = (id, category, p, z, extra = {}) => {
  const flip = (c) => (isCircle(c) ? [c[0], -c[1], c[2]] : c.map(([x, h]) => [x, -h]))
  add(id, category, flip(p.outer), (p.holes ?? []).map(flip), (x, v) => [x, -v, z + (extra.thickness ?? t) / 2], extra)
}
// Goujons, comme dans le projet CNC : lamelle de 3,4 mm de large dans des trous de 3 × 3 mm, au ras des deux faces de la pile.
// Ils gardent la catégorie de leur pile, pour bouger avec elle dans les vues 3D.
const DOWEL = 3.4
/** Trou de goujon centré en (x, y) ; `a` : angle de ses côtés (radians). */
const dowelHole = (x, y, a = 0) => [[-t / 2, -t / 2], [t / 2, -t / 2], [t / 2, t / 2], [-t / 2, t / 2]].map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)])
const drill = (p, holes) => ({ ...p, holes: [...(p.holes ?? []), ...holes] })
const dowel = (category, layers, position, rotation) => add('G', category, rect(0, 0, layers * t, DOWEL), [], () => position, { rotation })
// Crans des pièces debout, règles du projet CNC (skill `cranter-plaques`) : nombre impair, dent visée 16 mm, les bouts restent droits ; languette profonde de l'épaisseur.
// Le projet CNC raccourcit les fenêtres de 0,4 mm à la découpe (profondeurs `snugDepths`, en épaisseurs) : ici, cotes nominales.
const SNUG = { snugDepths: [1] }
/** Crans impairs entre x0 et x1 : [début, fin]. */
const teeth = (x0, x1) => {
  const n = Math.max(3, 2 * Math.round(((x1 - x0) / 16 - 1) / 2) + 1)
  const w = (x1 - x0) / n
  return Array.from({ length: (n - 1) / 2 }, (_, i) => [x0 + (2 * i + 1) * w, x0 + (2 * i + 2) * w])
}
/** Bord de (x0, y) à (x1, y) avec ses languettes qui dépassent de `d`. */
const toothed = (x0, x1, y, d, spans) => [[x0, y], ...spans.flatMap(([a, b]) => [[a, y], [a, y + d], [b, y + d], [b, y]]), [x1, y]]
const shift = (p, dx, dz) => {
  const m = (c) => (isCircle(c) ? [c[0] + dx, c[1] + dz, c[2]] : c.map(([x, z]) => [x + dx, z + dz]))
  return { outer: m(p.outer), holes: p.holes.map(m) }
}
const mirror = (p) => {
  const m = (c) => (isCircle(c) ? [-c[0], c[1], c[2]] : c.map(([x, z]) => [-x, z]))
  return { outer: m(p.outer), holes: p.holes.map(m) }
}

// Écrous M3 prisonniers : le contreplaqué ne tient pas un filetage. Logement à six pans (5,5 mm sur plats) dans une couche de 3 mm, passage de 3,4 mm dans la couche que la vis serre.
const PASS = 1.7
/** Jeu total entre l'écrou M3 et le bois, demandé pour qu'il entre facilement. Sous 0,5 mm : au-delà, un petit écrou tourne. */
const NUT_PLAY = 0.2
const NUT_R = (5.5 + NUT_PLAY) / Math.sqrt(3)
/** Logement d'écrou centré en (x, y), tourné de `a` radians (0 : deux plats perpendiculaires à y). */
const nutHole = (x, y, a = 0) => Array.from({ length: 6 }, (_, i) => [x + NUT_R * Math.cos(a + (i * Math.PI) / 3), y + NUT_R * Math.sin(a + (i * Math.PI) / 3)])
const toSegment = ([x, y], [ax, ay], [bx, by]) => {
  const [dx, dy] = [bx - ax, by - ay]
  const s = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - ax - s * dx, y - ay - s * dy)
}
/** Le même, tourné pour garder le plus de bois autour dans la pièce `p`. */
const bestNut = ([x, y], p) => {
  const near = [p.outer, ...p.holes.filter((h) => !(isCircle(h) && h[0] === x && h[1] === y))].map(points).flatMap((c) => c.map((a, i) => [a, c[(i + 1) % c.length]])).filter(([a]) => Math.hypot(a[0] - x, a[1] - y) < 60)
  const rim = (hex) => Math.min(...hex.flatMap((q, i) => [q, ...near.length ? [[(q[0] + hex[(i + 1) % 6][0]) / 2, (q[1] + hex[(i + 1) % 6][1]) / 2]] : []]).map((q) => Math.min(...near.map(([a, b]) => toSegment(q, a, b)))))
  return Array.from({ length: 12 }, (_, i) => nutHole(x, y, (i * Math.PI) / 36)).reduce((a, b) => (rim(b) > rim(a) + 1e-6 ? b : a))
}
/** Remplace les trous ronds de rayon `r` d'origine (2,09 : inserts des pièces imprimées ; 1,29 : vis prises dans le plastique). */
const reHole = (p, r, make) => ({ ...p, holes: p.holes.map((h) => (isCircle(h) && Math.abs(h[2] - r) < 0.02 ? make(h, p) : h)) })
const asNut = bestNut
const asPass = ([x, y]) => [x, y, PASS]
// couches du fond : [logement, passage] ; l'écrou monte contre la couche de passage
const FOND_NUTS = { 0: [2.09, asNut], 1: [2.09, asPass], 9: [2.09, asNut], 10: [2.09, asPass], 11: [1.29, asPass] }

// ---- fond (12 couches) et capot (10 couches de parois et la face), posé sur la première couche du fond ----
// siège du servo (couches 0 à 2) : deux goujons, sa place règle l'engrenage
const SEAT = [[14.4, -24.32], [36, -24.32]]
const underSeat = (p) => {
  const [x0, z0, x1, z1] = box(points(p.outer))
  return x0 < 12 && x1 > 38 && z0 < -27 && z1 > -21 && !(z1 < 0 && x1 > 60)
}
// pièces debout sur la semelle : leurs languettes la traversent, au ras du côté mur
const SERVO_TEETH = teeth(13.4, 40.5) // les deux plaques du servo, dans la même fenêtre
const SLOTS = [...SERVO_TEETH.map(([a, b]) => rect(a, -34.8, b - a, 2 * t))]
// la paroi de la couche 2 (congé d'origine : 3,5 mm) prend la forme de celle du dessus : même pièce à découper
const wallAt = (k) => C.fond[k].findIndex((p) => !isCircle(p.outer) && box(p.outer)[2] - box(p.outer)[0] > 150)
C.fond[2][wallAt(2)] = C.fond[3][wallAt(3)]
/** Partie d'un contour du côté x < a (sens 1) ou x > a (sens -1). */
const clipX = (o, a, s) => o.flatMap((q, i) => {
  const n = o[(i + 1) % o.length]
  const [d, e] = [s * (a - q[0]), s * (a - n[0])]
  return [...(d >= 0 ? [q] : []), ...(d * e < 0 ? [[a, q[1] + ((n[1] - q[1]) * d) / (d - e)]] : [])]
})
// passage de 6 × 6 mm dans la paroi arrière (couches 4 et 5), en face de l'axe du pignon : le tournevis de sa vis entre par là
const DRIVER = [24.65, 30.65]
for (const k of [4, 5]) {
  const i = wallAt(k)
  const wall = C.fond[k][i]
  C.fond[k].splice(i, 1, { ...wall, outer: clipX(wall.outer, DRIVER[0], 1) }, { ...wall, outer: clipX(wall.outer, DRIVER[1], -1) })
}
// la couche 11 d'origine disparaît : son cadre est pris dans la plaque des moteurs, son arc devant le tube dans la face du capot
C.fond.slice(0, 11).forEach((ps, k) => {
  group = `fond:${k}`
  ps.forEach((p) => {
    const n = FOND_NUTS[k] ? reHole(p, ...FOND_NUTS[k]) : p
    const m = k === 10 ? reHole(n, 1.29, asNut) : n // vis de butée
    const q = k < 3 && underSeat(p) ? drill(m, SEAT.map(([x, z]) => dowelHole(x, z))) : m
    if (k) flat('F', 'Fond', q, k * t)
    else flat('F', 'Fond', drill(q, SLOTS), 0, { snugDepths: [1, 2] })
  })
})
group = 'fond-goujons'
for (const [x, z] of SEAT) dowel('Fond', 3, [x, 1.5 * t, z], [0, 0, 90])
// Écran posé sur la face, pour que ses fiches Dupont droites (14 mm) passent au-dessus des condensateurs de la carte : la face garde un rebord sous le circuit et s'ouvre pour les fiches.
const SCREEN_X = 1.15 // vis de l'écran, au milieu du cadre
const SCREEN_Z = [0.16, 18.62]
const screenPass = SCREEN_Z.map((z) => [SCREEN_X, z, PASS])
// deux petites encoches vers x = 5 : une nappe dépasse sous le circuit
const plugHole = [[-17.7, 4.2], [4, 4.2], [4, 3.4], [7, 3.4], [7, 4.2], [13.4, 4.2], [13.4, 14.6], [7, 14.6], [7, 15.4], [4, 15.4], [4, 14.6], [-17.7, 14.6]]
const face = (p) => ({ ...p, holes: [...p.holes.filter((h) => isCircle(h) && Math.abs(h[0] - 2.65) > 0.1).map((h) => (Math.hypot(h[0], h[1] + 25.57) < 0.1 ? [h[0], h[1], PASS] : h)), ...screenPass, plugHole] })
// crochet du câble d'alimentation, découpé dans les couches 7 à 10 : le câble entre par la droite et reste pincé au fond
const CABLE = { x: 8, z: 73.7, r: 1.7, mouth: 3 } // câble de 3,6 mm ; entrée plus étroite que le fond
const HOOK = (() => {
  const lip = 72 + CABLE.mouth
  const a = Math.asin((lip - CABLE.z) / CABLE.r)
  const back = Array.from({ length: 17 }, (_, i) => a + ((1.5 * Math.PI - a) * i) / 16).map((b) => [CABLE.r * Math.cos(b), CABLE.z + CABLE.r * Math.sin(b)])
  return [[-8, 72], [-8, 78.4], [-7, 79.4], [6, 79.4], [7, 78.4], [7, lip + 1], [6, lip], ...back].map(([x, z]) => [CABLE.x + x, z])
})()
/** Paroi côté prises sans les logements d'inserts d'origine, avec le crochet sur son bord extérieur. */
const hooked = (p) => {
  const o = p.outer.filter(([x, z]) => !(z > 64 && Math.abs(x) < 9))
  const i = o.findIndex(([x, z], n) => z > 71.9 && o[(n + 1) % o.length][1] > 71.9 && x * o[(n + 1) % o.length][0] < 0)
  if (i < 0) throw new Error('bord du capot introuvable')
  return { ...p, outer: [...o.slice(0, i + 1), ...(o[i][0] < 0 ? HOOK : [...HOOK].reverse()), ...o.slice(i + 1)] }
}
// couches 0 à 5 : la paroi continue devant les prises, à la place de la façade d'origine. Elle ne laisse qu'un passage pour POWER et USB,
// et une encoche pour la carte SD (couches 0 à 2) ; tout est ouvert vers le bas, le capot descend par-dessus les prises.
const PORTS = { sockets: [-30.25, 0], sd: [8.8, 24.8] }
const faced = (p, k) => {
  const [from, to] = [p.outer.some(([x]) => x > 0) ? 30.5 : -35.9, p.outer.some(([x]) => x > 0) ? (k < 3 ? PORTS.sd[1] : PORTS.sockets[1]) : PORTS.sockets[0]]
  const end = p.outer.filter(([x, z]) => z > 68.9 && Math.abs(x - from) < 0.2)
  if (end.length !== 2) throw new Error(`bout de paroi introuvable, couche ${k}`)
  return { ...p, outer: p.outer.map((q) => (end.includes(q) ? [to, q[1]] : q)) }
}
/** Face du capot avec l'arc qui guide le tube, collé au fond à l'origine. */
const guided = (p) => {
  const arc = C.fond[11].find((q) => box(q.outer)[2] - box(q.outer)[0] < 30).outer
  const inner = arc.slice(arc.findIndex(([x, z]) => x === 9.71 && z < -38), arc.findIndex(([x, z]) => x === -9.71 && z < -38) + 1)
  const isArc = ([x, z]) => z < -29 && Math.abs(x) < 12.6
  const o = p.outer
  const first = o.findIndex((q, i) => isArc(q) && !isArc(o[(i + o.length - 1) % o.length]))
  const rest = [...o.slice(first), ...o.slice(0, first)].filter((q) => !isArc(q))
  const right = [[12.5, -38.72], ...inner, [-12.5, -38.72]]
  return { ...p, outer: [...rest, ...(rest.at(-1)[0] > 0 ? right : right.reverse())] }
}
C.capot.forEach((ps, k) => {
  group = `capot:${k}`
  // la couche 8 d'origine est coupée en trois pour les vis du serre-câble : la 7 la remplace
  for (const p of k === 8 ? C.capot[7] : ps) flat('C', 'Capot', k === 10 ? guided(hooked(face(p))) : k > 6 ? hooked(p) : k < 6 ? faced(p, k) : p, t + k * t)
  if (k < 3) flat('C', 'Capot', { outer: rect(PORTS.sockets[1], 68.98, PORTS.sd[0] - PORTS.sockets[1], 3) }, t + k * t)
})
// collés à la face : dessous, la plaque des écrous ; dessus, le cadre où se loge le circuit de l'écran (38,3 × 12,1). Puis la bride, vissée par-dessus
group = 'ecran-ecrous'
flat('E', 'Capot', { outer: rect(-12, -5.5, 26.3, 9.2), holes: [nutHole(SCREEN_X, SCREEN_Z[0])] }, 10 * t)
flat('E', 'Capot', { outer: rect(-12, 15.1, 26.3, 9.2), holes: [nutHole(SCREEN_X, SCREEN_Z[1])] }, 10 * t)
const frame = rect(-23.5, -6, 49.3, 31)
group = 'ecran-cadre'
flat('E', 'Capot', { outer: frame, holes: [rect(-17.95, 3.38, 38.3, 12.1), ...screenPass] }, 12 * t)
group = 'ecran-bride'
flat('E', 'Capot', { outer: frame, holes: [rect(-13.4, 5.4, 26.8, 8), ...screenPass] }, 13 * t)

// ---- support du servo : deux plaques debout collées l'une à l'autre et contre le siège (couches 2 et 3 du fond) ; vis du servo à 15,5 mm du mur ----
group = 'servo'
const SERVO = [[8.39, 15.5, 0.8], [36.14, 15.5, 0.8]]
const SERVO_DOWELS = [[17, 6], [37, 6]]
const servoHoles = SERVO_DOWELS.map(([x, h]) => dowelHole(x, h))
upright('S', 'Servo', { outer: [...toothed(6, 40.5, 3, -t, SERVO_TEETH), [40.5, 21], [33.6, 21], [33.6, 9], [10.8, 9], [10.8, 21], [6, 21]], holes: [...SERVO, ...servoHoles] }, -31.8)
upright('S', 'Servo', { outer: [...toothed(13.4, 40.5, 3, -t, SERVO_TEETH), [40.5, 21], [33.6, 21], [33.6, 9], [13.4, 9]], holes: [SERVO[1], ...servoHoles] }, -34.8)
for (const [x, h] of SERVO_DOWELS) dowel('Servo', 2, [x, h, -31.8], [90, 90, 90])

// ---- porte-moteurs : plaque vissée sur le fond (au ras du haut), colonnes de 18 mm ; le droit est le miroir du gauche ----
const X0 = -73.92
const X1 = -51.32
const guide = { outer: [[X0, 36], [-68.82, 36], [-68.82, 33], [-58.82, 33], [-58.82, 36], [X1, 36], ...toothed(X0, X1, 45, t, teeth(X0, X1)).reverse()], holes: [] }
/** Chapeau des guides : encoches au droit de leurs languettes. */
const GUIDE_TEETH = teeth(X0, X1)
const cap = { outer: [...toothed(X0, X1, -41.92, t, GUIDE_TEETH), ...toothed(X0, X1, -32.92, -t, GUIDE_TEETH).reverse()], holes: [] }
// Dans le robot d'origine, un cadre collé (couche 11 du fond) entoure deux plaques vissées, dans la même couche. Ici, une seule plaque vissée :
// l'entraxe des moteurs est découpé, et elle se démonte d'un bloc. Elle passe par-dessus le tube : fentes pour ses oreilles, encoche pour son bossage.
const BOSS = { half: 6.6, z: -58.3 } // bossage du tube : 6 × 14,9 mm depuis son axe
const motorPlate = () => {
  const frame = C.fond[11].find((p) => box(p.outer)[2] - box(p.outer)[0] > 150)
  const [half] = C.moteur.plaque
  const at = (o, x, z) => {
    const i = o.findIndex((q) => Math.abs(q[0] - x) < 0.02 && Math.abs(q[1] - z) < 0.02)
    if (i < 0) throw new Error(`point introuvable : ${x}, ${z}`)
    return i
  }
  const f = frame.outer
  // tour extérieur du cadre, du bas droit au bas gauche
  const around = [...f.slice(at(f, 61, -13.47)), ...f.slice(0, at(f, -61, -13.47) + 1)]
  // bord intérieur gauche : bas de la plaque du moteur, puis fente de l'oreille
  const m = half.outer
  const left = [[-61, -16.57], ...m.slice(at(m, -17.6, -16.57), at(m, -12.61, -21.16) + 1), [-12.61, PEN.z + 4], [-15, PEN.z + 4], [-15, PEN.z - 4]]
  const arcBack = f.slice(at(f, -9.71, -46.72), at(f, 9.71, -46.72) + 1).filter(([x]) => x < -BOSS.half)
  const inner = [...left, ...arcBack, [-BOSS.half, PEN.z - Math.sqrt(10.5 ** 2 - BOSS.half ** 2)], [-BOSS.half, BOSS.z]]
  const outer = [...around, ...inner, ...inner.map(([x, z]) => [-x, z]).reverse()]
  const bearing = reHole(half, 1.29, asNut) // écrou du roulement, glissé par-dessous
  return { outer, holes: [...bearing.holes, ...mirror(bearing).holes, ...reHole(frame, 1.29, asPass).holes] }
}
group = 'plaque'
flat('M', 'Porte-moteur', motorPlate(), 33, SNUG)
for (const side of [(p) => p, mirror]) {
  const name = side === mirror ? 'moteur-droit' : 'moteur-gauche'
  group = `${name}:1`
  C.moteur.rondelle.forEach((p) => flat('M', 'Porte-moteur', side(reHole(p, 1.29, asPass)), 36)) // appui du roulement 623ZZ
  C.moteur.couches.forEach((ps, k) => {
    group = `${name}:${k + 1}`
    ps.forEach((p) => flat('M', 'Porte-moteur', side(p), 36 + k * t))
  })
  group = `${name}-guide`
  for (const z of [-41.92, -35.92]) upright('M', 'Porte-moteur', side(guide), z)
  flat('M', 'Porte-moteur', side(cap), 45, SNUG)
}

// ---- stylo : 17 anneaux, les 11 du haut avec deux oreilles pour les goujons (ceux du bas : la crémaillère tient les pattes) ; pattes pour la crémaillère (anneaux 1, 3, 5), vis de serrage M3 et son écrou dans un bossage (anneaux 14, 15, 16) ----
const { ro, ri } = PEN
/** Arc de rayon r de l'angle a0 à a1 (radians), bouts compris. */
const arc = (r, a0, a1, n = 44) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(a0 + ((a1 - a0) * i) / n), r * Math.sin(a0 + ((a1 - a0) * i) / n)])
const TAU = 2 * Math.PI
const tabA = Math.asin(t / ro)
const TAB = 13.42 // bout des pattes = talon de la crémaillère
const withTab = [...arc(ro, tabA, TAU - tabA), [TAB, -t], [TAB, t]]
// bossage vers -z (haut du robot) : angle -90° ; écrou M3 : 5,5 sur plats, 2,4 d'épaisseur, plus le jeu
const [BW, BL, NUT0, NUT, NUTW, SCREW] = [6, 14.9, 9.4 - NUT_PLAY / 2, 2.4 + NUT_PLAY, (5.5 + NUT_PLAY) / 2, 1.5]
const bossA = Math.asin(BW / ro)
const boss = () => [...eared(-TAU / 4 + bossA, (3 * TAU) / 4 - bossA), [-BW, -BL], [BW, -BL]]
const slotA = Math.asin(SCREW / ri)
// oreilles à gauche et à droite : trou de goujon avec 1,5 mm de bois autour
const EAR = 3
const EAR_X = ri + 1.5 + t / 2
const earA = Math.asin(EAR / ro)
const earEnd = EAR_X + t / 2 + 1.5
/** Tour de l'anneau de a0 (entre -90° et 0) à a1 (entre 180° et 270°), avec ses deux oreilles. */
const eared = (a0, a1) => [...arc(ro, a0, -earA), [earEnd, -EAR], [earEnd, EAR], ...arc(ro, earA, TAU / 2 - earA), [-earEnd, EAR], [-earEnd, -EAR], ...arc(ro, TAU / 2 + earA, a1)]
const half = [[SCREW, -NUT0], [NUTW, -NUT0], [NUTW, -NUT0 - NUT], [SCREW, -NUT0 - NUT], [SCREW, -BL], [BW, -BL]]
const split = [...arc(ri, (3 * TAU) / 4 - slotA, -TAU / 4 + slotA), ...half, ...eared(-TAU / 4 + bossA, (3 * TAU) / 4 - bossA), ...half.map(([x, z]) => [-x, z]).reverse()]
const atPen = (pts) => pts.map(([x, z]) => [x + PEN.x, z + PEN.z])
const bore = [PEN.x, PEN.z, ri]
const EARS = 6 // premier anneau à oreilles
const earHoles = [-1, 1].map((s) => dowelHole(PEN.x + s * EAR_X, PEN.z))
for (let k = 0; k < 17; k++) {
  const p =
    k === 14 ? { outer: atPen(split) }
    : k === 13 || k === 15 ? { outer: atPen(boss()), holes: [bore, atPen(rect(-NUTW, -NUT0 - NUT, 2 * NUTW, NUT))] }
    : k < 6 && k % 2 === 0 ? { outer: atPen(withTab), holes: [bore] }
    : k >= EARS ? { outer: atPen(eared(-TAU / 4, (3 * TAU) / 4).slice(0, -1)), holes: [bore] }
    : { outer: [PEN.x, PEN.z, ro], holes: [bore] }
  group = `stylo:${k}`
  flat('T', 'Stylo', k >= EARS ? drill(p, earHoles) : p, t + k * t)
}
// deux goujons bout à bout par côté, joints décalés : 5 + 6 couches à gauche, 6 + 5 à droite
group = 'stylo-goujons'
for (const [s, n] of [[-1, 5], [1, 6]]) for (const [from, layers] of [[EARS, n], [EARS + n, 11 - n]]) dowel('Stylo', layers, [PEN.x + s * EAR_X, t + (from + layers / 2) * t, PEN.z], [0, 90, 90])
group = 'cremaillere'
for (const z of [-t, 0]) C.cremaillere.forEach((p) => upright('R', 'Stylo', p, PEN.z + z))
// pignon : tête de vis, vis, puis moyeu lisse côté servo (empreinte de l'axe cannelé)
group = 'pignon'
const AXIS = [27.65, 15.5]
// deux goujons opposés, sur l'axe d'une dent : les dents tombent en face, même pièce retournée
const TOOTH = (-3.75 * Math.PI) / 180
const GEAR_DOWELS = [TOOTH, TOOTH + Math.PI].map((a) => [AXIS[0] + 5.4 * Math.cos(a), AXIS[1] + 5.4 * Math.sin(a)])
const gearHoles = GEAR_DOWELS.map(([x, h]) => dowelHole(x, h, TOOTH))
C.pignon.forEach((p) => {
  upright('P', 'Pignon', { ...p, holes: [[...AXIS, 2.35], ...gearHoles] }, PEN.z - t)
  upright('P', 'Pignon', { ...p, holes: [[...AXIS, 1.25], ...gearHoles] }, PEN.z)
})
upright('P', 'Pignon', { outer: [...AXIS, 8.5], holes: [[...AXIS, 2.4], ...gearHoles] }, PEN.z + t)
for (const [x, h] of GEAR_DOWELS) dowel('Pignon', 3, [x, h, PEN.z + t / 2], [90, (TOOTH * 180) / Math.PI + 90, 90])

// ---- à côté du robot : cale de réglage des poulies et boucles au bout des courroies ----
group = 'cale'
C.cale.forEach((p) => flat('L', 'Accessoires', shift(p, 85, 50), 0))
for (const [side, x] of [['gauche', -85], ['droite', 85]]) {
  group = `boucle-${side}`
  C['boucle-' + side].base.forEach((p) => flat('B', 'Accessoires', shift(p, x, 15), 0))
  for (const k of [1, 2]) C['boucle-' + side].bloc.forEach((p) => flat('B', 'Accessoires', shift(p, x, 15), k * t))
}

writeFileSync(new URL('../wood/parts.json', import.meta.url), JSON.stringify(panels))
console.log(panels.length, 'pièces en bois → wood/parts.json')
