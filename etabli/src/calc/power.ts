/** Multiprises, groupe de prises technique et câbles, à la demande de l'utilisateur. Tailles des fiches et photos des modèles de la page Achats, mêmes axes que `layout.ts`. */
import { lengthOf, rounded } from '#lib/hardware'
import { BACK, DRILL_CUT, LASER, layout, MILL, OUT, PANEL, ROOM, SOCKETS, START, TALL, THIN, VACUUM, type Layout, type P3 } from './layout.ts'

/** Multiprise de quatre, debout, collée sur le côté d'un poteau. `y` : son bas ; `pitch` : entre deux prises ; `shift` : elles sont plus bas que le milieu, pour laisser la place de l'interrupteur, en haut, à la demande de l'utilisateur ; `plug` : une fiche, rayon et longueur. */
export const POWER_STRIP = { count: 4, long: 230, wide: 74, deep: 37, y: 10, pitch: 41, shift: -21, plug: { radius: 18, long: 45 } }
/** Bouts de papier collés sur les deux multiprises, à la demande de l'utilisateur : ce qui est branché, de la prise du bas à celle du haut ; à gauche, puis à droite. */
export const LABELS = [['Scie', 'Lampe perceuse', 'Perceuse', 'Lampe scie'], ['Chargeur', 'Aspirateur', 'Affleureuse', 'Lampe affleureuse']] as const
/** Groupe de prises technique, en bas du même poteau : tout part de lui. */
export const HUB = { ...POWER_STRIP, long: 198, wide: 64, deep: 40, y: -850, pitch: 39, shift: 0 }
/** Rayon des câbles : gaine noire de 3G2,5, et cordons. `off` : du bois à leur milieu ; `tie` : entre deux attaches, à peu près. */
export const CABLE = { main: 4.5, lead: 4, lamp: 3, bend: 25, off: 7, tie: 300 }
/** Boîte de dérivation, contre la poutre, où le câble se partage : largeur, épaisseur. Taille supposée. */
export const JUNCTION = { size: 80, deep: 46 }

/** Haut du rond où s'enroule la rallonge de l'affleureuse, au dos de sa table, lu sur sa 3D : x depuis le milieu de sa place, hauteur, profondeur. */
export const ROUTER_REEL = { x: -180, y: -156, z: -649 }
/** Trou d'où vient la ligne, en haut à gauche de l'établi, au plafond, sur ce que dit l'utilisateur. `ceiling` : hauteur au-dessus du sol, supposée ; `down` : du plafond au trou. */
export const SUPPLY = { ceiling: 2500, down: 60 }

/** Hauteur d'une prise, comptée depuis le bas. */
export const outletY = (o: { y: number; long: number; pitch: number; shift: number; count: number }, n: number): number => o.y + o.long / 2 + o.shift + (n - (o.count - 1) / 2) * o.pitch

/** Attache blanche à clouer, à la demande de l'utilisateur : aucun serflex. `axis` : le sens du câble ; `face` : du bois vers lui ; `off` : du bois à son milieu. */
export interface Tie { at: P3; axis: number; r: number; face: P3; off?: number }
/** De combien l'aspirateur sort sans débrancher : tout entier, et de quoi l'ouvrir. */
export const VACUUM_OUT = 600
/**
 * Prise « auto », à la demande de l'utilisateur : une rallonge à une seule prise, branchée sur celle de l'aspirateur, qui part alors avec la machine. La machine y va seulement quand il le veut ; sinon elle reste sur sa multiprise.
 * Tenue sur le fond, à droite de la scie, ouverte vers le bas : la sciure n'y tombe pas. Taille de la prise supposée. `x`, `y` : son milieu, son bas ; `socket` : la prise de l'aspirateur, depuis le milieu de sa tête et le sol, lue sur sa 3D ; `buy` : longueur à acheter.
 */
export const AUTO = { x: 470, y: 230, high: 70, radius: 22, socket: { x: -60, y: 525, z: 163 }, buy: 3000 }
/** Fiche au bout d'un cordon : la face de sa prise en `x`, vers où elle regarde. */
export interface Plug { x: number; y: number; dir: number; into: 'strip' | 'hub' }
export interface Cord { label: string; kind: 'main' | 'lead' | 'lamp'; plug?: Plug; way: P3[]; long: number }
export const power = (l: Layout) => {
  const [v8, v10] = ['V8', 'V10'].map((mark) => l.pieces.find((p) => p.mark === mark)!)
  const [left, right] = [v8.to[0], v10.from[0]]
  const z = l.rows.derrière + TALL / 2
  const cord = l.rows.derrière - CABLE.off
  /** `x` : la face du poteau ; `dir` : vers où regardent les prises. */
  const strips = [{ x: left, dir: 1, post: v8 }, { x: right, dir: -1, post: v10 }]
  const hub = { x: left, dir: 1, post: v8 }
  const tip = (o: { deep: number }, s: { x: number; dir: number }) => s.x + s.dir * (o.deep + POWER_STRIP.plug.long)
  const plugs: Plug[] = []
  const cords: Cord[] = []
  const ties: Tie[] = []
  const rear: P3 = [0, 0, -1]
  const add = (label: string, kind: Cord['kind'], way: P3[], plug?: Plug) => {
    if (plug) plugs.push(plug)
    const round = rounded(way, CABLE.bend, 6) as P3[]
    cords.push({ label, kind, way: round, long: lengthOf(round), ...(plug ? { plug } : {}) })
  }
  /** Fiches : dans quelle multiprise, ou dans le groupe, et à quelle hauteur. Celle de la scie est dessinée avec elle (`saw.ts`). */
  // ---- lampes : par-dessus la plaque arrière, puis contre son dos, jusqu'à la place de la scie, où ils descendent : jamais derrière un poteau ; chacune de son côté, rien ne passe derrière la scie ----
  const top = BACK.height - BACK.below
  const LANES = [8, 36, 62]
  l.lamps.forEach(({ x }, i) => {
    const s = strips[x < 0 ? 0 : 1]
    /** La plus loin passe dessous et s'arrête plus bas, celui de la perceuse entre les deux : rien ne se croise. */
    const k = x < 0 ? 2 * (1 - i) : 0
    const y = outletY(POWER_STRIP, 3 - k)
    const [end, lane] = [tip(POWER_STRIP, s), top - LANES[k]]
    const down = end + s.dir * (36 - 24 * k)
    /** Le plus près descend derrière les fiches, et ressort à côté d'elles. */
    const aside = Math.max(14, 36 - 24 * k)
    const slot = l.rows.derrière - CABLE.lamp
    const over = top + BACK.over + 22
    add('Câble de lampe', 'lamp', [[x, top + 4, -l.settings.depth - PANEL - 6], [x, over, -l.settings.depth - PANEL - 10], [x, over, slot], [x, lane, slot], [down, lane, slot], [down, y, slot], ...(k > 1 ? [[end + s.dir * aside, y, slot] as P3] : []), [end + s.dir * aside, y, z], [end, y, z]], { x: s.x + s.dir * POWER_STRIP.deep, y, dir: s.dir, into: 'strip' })
    // sur le dos de la plaque arrière, au-dessus de l'étagère
    const run = Math.abs(s.x - x)
    const n = Math.max(1, Math.floor(run / CABLE.tie))
    // décalées d'une lampe à l'autre
    for (let t = 0; t < n; t++) ties.push({ at: [x + ((s.x - x) * (t + 0.5)) / n - (k ? 0 : s.dir * -70), lane, slot], axis: 0, r: CABLE.lamp, face: rear, off: CABLE.lamp })
  })
  const beam = (mark: string) => l.pieces.find((p) => p.mark === mark)!
  const [bl, bc, br, bv] = ['H26', 'H27', 'H28', 'H29'].map(beam)
  // ---- cordons des multiprises, jusqu'au groupe : derrière leur poteau, puis pour la droite derrière la poutre du centre ----
  strips.forEach((s, i) => {
    const [x, y] = [s.x + (s.dir * POWER_STRIP.deep) / 2, outletY(HUB, 3 - i)]
    const end = tip(HUB, hub)
    const plug: Plug = { x: hub.x + HUB.deep, y, dir: 1, into: 'hub' }
    const [low, behind, mid] = [-640, bc.from[2] - CABLE.off, (bc.from[1] + bc.to[1]) / 2]
    /** Au dos du poteau, près de son bord. */
    const px = s.x - s.dir * 14
    const start: P3[] = [[x, POWER_STRIP.y, z], [x, POWER_STRIP.y - 26, z], [x, POWER_STRIP.y - 26, cord], [px, POWER_STRIP.y - 26, cord]]
    add(`Cordon de la multiprise, ${i ? 'droite' : 'gauche'}`, 'lead', i
      ? [...start, [px, low, cord], [x, low, cord], [x, low, behind], [x, mid, behind], [end + 60, mid, behind], [end + 60, y, z], [end, y, z]]
      : [...start, [px, y, cord], [end + 28, y, cord], [end + 28, y, z], [end, y, z]], plug)
    for (const h of [-120, -300, -460]) ties.push({ at: [px, h, cord], axis: 1, r: CABLE.lead, face: rear })
    if (i) for (const u of [230, 0, -130]) ties.push({ at: [u, mid, behind], axis: 0, r: CABLE.lead, face: rear })
  })
  // ---- 3G2,5 : du trou du plafond au bloc de gauche, puis au groupe ; de là, un départ de chaque côté, sous l'établi, contre le devant des poutres basses de derrière, à la demande de l'utilisateur ----
  const lane = bl.to[2] + CABLE.off
  const mid = (p: { from: P3; to: P3 }) => (p.from[1] + p.to[1]) / 2
  const under = (p: { from: P3 }) => p.from[1] - 20
  /** Au dos d'un poteau, puis vers l'avant, sous le plateau : sous les renforts, sauf le premier, qu'il traverse, à la demande de l'utilisateur, jusque dans la boîte vissée devant. */
  const climb = (px: number, y: number, x: number): P3[] => {
    const { under, lane: hole } = SOCKETS
    const { stay } = l.pierced.find((q) => Math.abs(q.x - x) < 1)!
    // à droite de la scie, aucun autre renfort : il est fixé sur le côté de la traverse P9, celle de la prise, à la demande de l'utilisateur
    const p9 = l.pieces.find((p) => p.mark === 'P9')!
    if (x < p9.from[0] && x > p9.from[0] - SOCKETS.size) {
      const [side, along] = [p9.from[0] - CABLE.off, (p9.from[1] + p9.to[1]) / 2]
      for (const h of [-490, -320, -160]) ties.push({ at: [side, along, h], axis: 2, r: CABLE.main, face: [-1, 0, 0] })
      return [[px, y, cord], [px, under, cord], [side, under, cord], [side, under, -555], [side, along, -520], [side, along, stay.from[2] - 45], [x, hole, stay.from[2] - 12], [x, hole, stay.to[2] + 4]]
    }
    for (const k of l.stays) if (k !== stay && x > k.from[0] && x < k.to[0]) ties.push({ at: [x, under, (k.from[2] + k.to[2]) / 2], axis: 2, r: CABLE.main, face: [0, -1, 0] })
    return [[px, y, cord], [px, under, cord], [x, under, cord], [x, under, stay.from[2] - 70], [x, hole, stay.from[2] - 18], [x, hole, stay.to[2] + 4]]
  }
  // ---- affleureuse : sous les tables, sans attache, à la demande de l'utilisateur : il doit pouvoir l'enlever. Pas de fixation dessinée : il verra une fois tout monté ----
  const [way, over] = [-608, -241]
  // la perceuse, fixe : par-dessus le fond, puis derrière, comme les lampes, entre leurs deux câbles, sans attache, à la demande de l'utilisateur
  {
    const x = l.bays[2].x + 40
    const [y, end, lane] = [outletY(POWER_STRIP, 2), tip(POWER_STRIP, strips[0]), top - LANES[1]]
    const slot = l.rows.derrière - CABLE.lead
    add('Câble de la perceuse', 'lead', [[x, 440, DRILL_CUT.back + 20], [x, 440, slot], [x, lane, slot], [end + 12, lane, slot], [end + 12, y, slot], [end + 12, y, z], [end, y, z]], { x: left + POWER_STRIP.deep, y, dir: 1, into: 'strip' })
  }
  // l'affleureuse sur la multiprise de droite, à la demande de l'utilisateur ; elle en a déjà une dans son caisson : garder l'avertissement
  {
    const { x, y: reel, z: deep } = ROUTER_REEL
    const [from, y, end] = [l.bays[1].x + x, outletY(POWER_STRIP, 2), tip(POWER_STRIP, strips[1])]
    // elle descend dans le jour entre le carter et V12, sans traverser son coin
    add('Rallonge de l’affleureuse', 'lead', [[from, reel, deep], [from - 124, reel, deep], [from - 124, over, deep], [from - 124, over, way], [end - 37, over, way], [end - 37, over, z + 27], [end - 37, y, z + 27], [end - 37, y, z], [end, y, z]], { x: right - POWER_STRIP.deep, y, dir: -1, into: 'strip' })
  }
  // celui de l'aspirateur, à sa demande : une boucle libre derrière lui, pour le sortir (`VACUUM_OUT`), puis des attaches blanches le long de la poutre de niveau, jusqu'à la multiprise
  {
    const [x, y, end] = [l.vacuum, outletY(POWER_STRIP, 1), tip(POWER_STRIP, strips[1])]
    const h4 = beam('H4')
    const [high, front, turn, back] = [(h4.from[1] + h4.to[1]) / 2, h4.to[2] + CABLE.off, x + 162, h4.from[2] + 9]
    // il sort du dos de la tête, ronde, plus en retrait que l'embase
    const behind = -VACUUM.front - VACUUM.depth - 16
    add('Câble de l’aspirateur', 'lead', [[x, -490, -VACUUM.front - VACUUM.depth / 2 - 130], [x, -490, behind], [x, -660, behind], [turn, -660, behind], [turn, high, behind], [turn, high, front], [404, high, front], [404, high, back], [end - 24, high, back], [end - 24, high, z + 13], [end - 24, y, z + 13], [end - 24, y, z], [end, y, z]], { x: right - POWER_STRIP.deep, y, dir: -1, into: 'strip' })
    for (const at of [turn - 30, 640, 440]) ties.push({ at: [at, high, front], axis: 0, r: CABLE.lead, face: [0, 0, 1] })
  }
  // la rallonge de la prise auto : devant l'aspirateur, le long de V9, au fond devant V10, puis contre le bord du fond, en retrait de sa face, jusqu'au-dessus de sa prise
  const inlet: P3 = [l.vacuum + AUTO.socket.x, l.ground(l.vacuum) + AUTO.socket.y, -VACUUM.front - VACUUM.depth / 2 + AUTO.socket.z]
  const front = -l.settings.depth
  const auto = { inlet, from: [AUTO.x - AUTO.radius, AUTO.y, front] as P3, to: [AUTO.x + AUTO.radius, AUTO.y + AUTO.high, front + 2 * AUTO.radius] as P3 }
  {
    const [side, edge, y, low, cross] = [v10.to[0] + 9, v10.from[0] - 9, inlet[1], -580, -270]
    const [near, far, slot, loop] = [inlet[2] + POWER_STRIP.plug.long, v10.to[2] + CABLE.off, front - 5, AUTO.y + AUTO.high + 24]
    const face = front + AUTO.radius
    add('Câble de la prise auto', 'lead', [[inlet[0], y, near], [inlet[0], y, near + 12], [inlet[0], low, near + 12], [560, low, -55], [side, low, -55], [side, low, -540], [side, cross, -540], [side, cross, far], [edge, cross, far], [edge, cross, -588], [edge, -95, -588], [edge, -45, slot], [edge, loop, slot], [edge, loop, face], [AUTO.x, loop, face], [AUTO.x, AUTO.y + AUTO.high, face]])
    ties.push({ at: [side, low, -62], axis: 2, r: CABLE.lead, face: [1, 0, 0], off: 9 }, { at: [(v10.from[0] + v10.to[0]) / 2, cross, far], axis: 0, r: CABLE.lead, face: [0, 0, 1] }, { at: [edge, 265, slot], axis: 1, r: CABLE.lead, face: [-1, 0, 0], off: 9 })
  }
  /** Du devant d'une poutre au dos du poteau : dessous la poutre, en `beside`, à côté de ce qui est boulonné au poteau. */
  const rise = (p: { from: P3; to: P3 }, beside: number, px: number, x: number): P3[] => [[beside, under(p), lane], [beside, under(p), cord], ...climb(px, under(p), x)]
  const [v2, v16, side2, side16] = ['V2', 'V16', 'H8', 'H22'].map(beam)
  const middle = (p: { from: P3; to: P3 }) => (p.from[0] + p.to[0]) / 2
  const out = (x: number, y: number): P3[] => [[x, HUB.y, z], [x, y, z], [x, y, lane]]
  const [main, l1, l2, r1, r2] = l.outlets
  const low = HUB.y - 20
  const [drop, hole] = [CABLE.off - ROOM.wall, l.ground(v2.from[0]) + SUPPLY.ceiling - SUPPLY.down]
  // l'interrupteur général d'abord, à la demande de l'utilisateur : tout l'établi est derrière lui
  const [cut, feed] = [main.x - 14, main.x + 14]
  const across = SOCKETS.under + 26
  add('Câble 3G2,5, arrivée du plafond', 'main', [[drop, hole, cord - 70], [drop, hole, cord], [drop, across, cord], ...climb(feed, across, feed)])
  add('Câble 3G2,5, de l’interrupteur à la prise de gauche', 'main', [[main.to[0] - 5, SOCKETS.lane, l1.to[2] - 20], [l1.from[0] + 5, SOCKETS.lane, l1.to[2] - 20]])
  // dans le coin, fixé au mur de gauche, à la demande de l'utilisateur ; il passe derrière V2, sous le plateau
  for (let y = 20; y < hole - 60; y += CABLE.tie) ties.push({ at: [drop, y, cord], axis: 1, r: CABLE.main, face: [1, 0, 0] })
  const [near2, near16] = [side2.to[0] + 32, side16.from[0] - 32]
  add('Câble 3G2,5, bout de gauche', 'main', [...out(left + 8, low), [left + 8, mid(bl), lane], [near2, mid(bl), lane], ...rise(bl, near2, middle(v2), cut)])
  add('Câble 3G2,5, milieu gauche', 'main', [[left + 22, HUB.y, z - 16], [left + 22, HUB.y - 12, z - 16], [left + 22, HUB.y - 12, cord], ...climb(v8.from[0] + 10, HUB.y - 12, l2.x)])
  /** Tout à droite, il monte contre la poutre du fond, au-dessus de la raboteuse rangée, puis passe sous les poutres de niveau, comme le tuyau d'à côté. */
  const be = l.pieces.find((p) => p.name === 'Poutre du fond, à droite')!
  const turn = be.from[0] - 30
  const [step, next] = [(bv.from[0] + bc.to[0]) / 2, (br.from[0] + bv.to[0]) / 2]
  add('Câble 3G2,5, bout de droite', 'main', [...out(left + 36, low), [left + 36, mid(bc), lane], [step, mid(bc), lane], [step, mid(bv), lane], [next, mid(bv), lane], [next, mid(br), lane], [turn, mid(br), lane], [turn, mid(be), lane], [near16, mid(be), lane], [near16, under(be), lane], [near16, under(be), cord], [middle(v16), under(be), cord], [middle(v16), SOCKETS.low, cord], [r2.x, SOCKETS.low, cord], [r2.x, SOCKETS.low, r2.to[2] - 20]])
  // sous les deux poutres de niveau de droite
  for (const p of l.pieces.filter((q) => q.name === 'Poutre de niveau' && q.from[0] < r2.x && q.to[0] > r2.x)) ties.push({ at: [r2.x, SOCKETS.low, (p.from[2] + p.to[2]) / 2], axis: 2, r: CABLE.main, face: [0, -1, 0] })
  /** Boîte de dérivation près de V10 : là, le câble de droite se partage. */
  const split = v10.to[0] + 52
  add('Câble 3G2,5, milieu droite', 'main', [[split, mid(bv) - JUNCTION.size / 2, lane], ...rise(bv, split, v10.to[0] - 10, r1.x)])
  const junctions = [{ from: [split - JUNCTION.size / 2, mid(bv) - JUNCTION.size / 2, bv.to[2]] as P3, to: [split + JUNCTION.size / 2, mid(bv) + JUNCTION.size / 2, bv.to[2] + JUNCTION.deep] as P3 }]
  // attaches le long des poutres, contre leur devant
  const runs: [typeof bl, number, number][] = [[bl, near2 + 40, left - 90], [bc, left + 80, step - 40], [bv, step + 40, next - 30], [br, next + 40, turn - 40], [be, be.from[0] + 110, near16 - 40]]
  for (const [p, a, b] of runs) {
    const n = Math.round((b - a) / CABLE.tie)
    for (let k = 0; k <= n; k++) {
      const wish = a + ((b - a) * k) / n
      if (!junctions.some((q) => wish > q.from[0] - 10 && wish < q.to[0] + 10)) ties.push({ at: [wish, mid(p), lane], axis: 0, r: CABLE.main, face: [0, 0, 1] })
    }
  }
  // et au dos des poteaux
  for (const [x, top] of [[middle(v2), 0], [v8.from[0] + 10, 0], [v10.to[0] - 10, 0], [middle(v16), SOCKETS.low - 20]]) for (const y of [-700, -480, -260, -130].filter((h) => h < top)) ties.push({ at: [x, y, cord], axis: 1, r: CABLE.main, face: rear })
  return { strips, hub, auto, z, plugs, cords, junctions, ties }
}
/** Cordon du laser ou de la CNC, sur la table du bout : un seul chacun, dans la prise de gauche, à la demande de l'utilisateur. Il sort derrière la machine, à sa demande, longe son côté gauche et remonte par-dessus le bord. Place exacte de son entrée supposée : au dos du laser ; dans la carte de commande de la CNC, entre elle et son cadre. */
export const tableLead = (l: Layout, machine: 'laser' | 'cnc'): P3[] => {
  const { x: a, from, to } = l.outlets[1]
  const [y, tip] = [(from[1] + to[1]) / 2, to[2] + POWER_STRIP.plug.long]
  const flat = CABLE.lead + 1
  const middle = l.mill.x + OUT
  const back = -LASER.front - LASER.depth
  const end: P3[] = machine === 'laser'
    ? [[a, flat, back - 32], [middle - LASER.width / 2 + 90, flat, back - 32], [middle - LASER.width / 2 + 90, 60, back - 32], [middle - LASER.width / 2 + 90, 60, back + 2]]
    : [[a, flat, 10 - MILL.depth], [middle - 260, flat, 10 - MILL.depth], [middle - 215, 60, 10 - MILL.depth], [middle - 154, 60, 10 - MILL.depth]]
  const way: P3[] = [[a, y, tip], [a, y, tip + 32], [a, flat, tip + 32], ...end]
  return rounded(way, CABLE.bend, 6) as P3[]
}
/** Un morceau à couper : `mark`, son numéro, le même dans la page des coupes et au survol en 3D ; `drawn` : sa longueur dessinée ; `length` : à couper. */
export interface Run { mark: string; name: string; drawn: number; length: number }
/** Morceaux de 3G2,5 : la longueur dessinée, 20 cm à chaque bout pour raccorder, arrondie aux 10 cm du dessus. Celui de droite est coupé en deux dans la boîte de dérivation. */
export const mainCuts = (l: Layout): Run[] => {
  const { cords, junctions: [box] } = power(l)
  const long = (part: string) => cords.find((c) => c.kind === 'main' && c.label.includes(part))!.long
  const { way } = cords.find((c) => c.label.includes('bout de droite'))!
  const at = way.findIndex((p) => p[0] >= (box.from[0] + box.to[0]) / 2)
  const near = way.slice(1, at + 1).reduce((n, p, i) => n + Math.hypot(...p.map((v, k) => v - way[i][k])), 0)
  const list: [string, number][] = [
    ['Trou du plafond → interrupteur général', long('plafond')],
    ['Interrupteur général → prise de gauche', long('de l’interrupteur')],
    ['Interrupteur général → groupe, en bas de V8', long('bout de gauche')],
    ['Groupe → prise à gauche de la scie', long('milieu gauche')],
    ['Groupe → boîte de dérivation, vers V10', near],
    ['Boîte de dérivation → prise tout à droite', long('bout de droite') - near],
    ['Boîte de dérivation → prise à droite de la scie', long('milieu droite')],
  ]
  return list.map(([name, drawn], i) => ({ mark: `C${i + 1}`, name, drawn: Math.round(drawn), length: Math.ceil((drawn + 400) / 100) * 100 }))
}
/** Numéros des morceaux d'un câble dessiné. */
export const markOf = (label: string): string => ([['plafond', 'C1'], ['de l’interrupteur', 'C2'], ['bout de gauche', 'C3'], ['milieu gauche', 'C4'], ['bout de droite', 'C5 et C6'], ['milieu droite', 'C7']].find(([part]) => label.includes(part)) ?? ['', ''])[1]
/** Mètres de 3G2,5 à acheter. */
export const mainLength = (l: Layout): number => Math.ceil(mainCuts(l).reduce((n, c) => n + c.length, 0) / 1000)
/** Bout de la fiche de la machine du centre, scie ou dégauchisseuse : la prise du bas de la multiprise de V8. */
export const CENTRE_PLUG: P3 = [POWER_STRIP.deep + POWER_STRIP.plug.long - START.bay / 2, outletY(POWER_STRIP, 0), layout(START).rows.derrière + TALL / 2]
