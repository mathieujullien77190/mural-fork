/** Multiprises, groupe de prises technique et câbles, à la demande de l'utilisateur. Tailles des fiches et photos des modèles de la page Achats, mêmes axes que `layout.ts`. */
import { lengthOf, rounded } from '#lib/hardware'
import { BACK, layout, PANEL, ROOM, SOCKETS, START, TALL, THIN, VACUUM, type Layout, type P3 } from './layout.ts'

/** Multiprise de quatre, debout, collée sur le côté d'un poteau. `y` : son bas ; `pitch` : entre deux prises ; `shift` : elles sont plus bas que le milieu, pour laisser la place de l'interrupteur, en haut, à la demande de l'utilisateur ; `plug` : une fiche, rayon et longueur. */
export const POWER_STRIP = { count: 4, long: 230, wide: 74, deep: 37, y: 10, pitch: 41, shift: -21, plug: { radius: 18, long: 45 } }
/** Groupe de prises technique, en bas du même poteau : tout part de lui. */
export const HUB = { ...POWER_STRIP, long: 198, wide: 64, deep: 40, y: -850, pitch: 39, shift: 0 }
/** Rayon des câbles : gaine noire de 3G2,5, et cordons. `off` : du bois à leur milieu ; `tie` : entre deux serflex, à peu près. */
export const CABLE = { main: 5.5, lead: 4, lamp: 3, bend: 25, off: 7, tie: 300 }
/** Trous d'un serflex dans la plaque arrière : du câble à leur milieu, et leur diamètre. */
export const TIE_HOLES = { up: 7, wide: 5 }
/** Boîte de dérivation, contre la poutre, où le câble se partage : largeur, épaisseur. Taille supposée. */
export const JUNCTION = { size: 80, deep: 46 }

/** Haut du rond où s'enroule la rallonge de l'affleureuse, au dos de sa table, lu sur sa 3D : x depuis le milieu de sa place, hauteur, profondeur. */
export const ROUTER_REEL = { x: -180, y: -156, z: -649 }
/** Trou d'où vient la ligne, en haut à gauche de l'établi, au plafond, sur ce que dit l'utilisateur. `ceiling` : hauteur au-dessus du sol, supposée ; `down` : du plafond au trou. */
export const SUPPLY = { ceiling: 2500, down: 60 }

/** Hauteur d'une prise, comptée depuis le bas. */
export const outletY = (o: { y: number; long: number; pitch: number; shift: number; count: number }, n: number): number => o.y + o.long / 2 + o.shift + (n - (o.count - 1) / 2) * o.pitch

/** Serflex : autour d'une poutre et du câble (`beam`), par deux trous à travers une planche de cette épaisseur (`plate`), à la demande de l'utilisateur, ou sur une embase vissée. `axis` : le sens du câble ; `face` : du bois vers lui. */
export interface Tie { at: P3; axis: number; r: number; plate?: number; face: P3; beam?: { from: P3; to: P3 } }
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
  l.lamps.forEach(({ x }, i) => {
    const s = strips[x < 0 ? 0 : 1]
    /** La plus loin passe dessous et s'arrête plus bas : rien ne se croise. */
    const k = x < 0 ? 1 - i : 0
    const y = outletY(POWER_STRIP, 3 - k)
    const [end, lane] = [tip(POWER_STRIP, s), top - 8 - 28 * k]
    const down = end + s.dir * (36 - 24 * k)
    const slot = l.rows.derrière - CABLE.lamp
    const over = top + BACK.over + 22
    add('Câble de lampe', 'lamp', [[x, top + 4, -l.settings.depth - PANEL - 6], [x, over, -l.settings.depth - PANEL - 10], [x, over, slot], [x, lane, slot], [down, lane, slot], [down, y, slot], [down, y, z], [end, y, z]], { x: s.x + s.dir * POWER_STRIP.deep, y, dir: s.dir, into: 'strip' })
    // sur le dos de la plaque arrière, au-dessus de l'étagère
    const run = Math.abs(s.x - x)
    const n = Math.max(1, Math.floor(run / CABLE.tie))
    // décalées d'une lampe à l'autre : leurs trous ne se touchent pas
    for (let t = 0; t < n; t++) ties.push({ at: [x + ((s.x - x) * (t + 0.5)) / n - (k ? 0 : s.dir * -70), lane, slot], axis: 0, r: CABLE.lamp, plate: PANEL, face: rear })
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
  const high = SOCKETS.y + SOCKETS.high / 2
  /** Au dos d'un poteau, jusqu'au bloc voisin, à la demande de l'utilisateur ; il entre par derrière. */
  const climb = (px: number, y: number, x: number): P3[] => [[px, y, cord], [px, high, cord], [x, high, cord], [x, high, -l.settings.depth - SOCKETS.inset - SOCKETS.deep]]
  // ---- perceuse et affleureuse : sous les tables, sans serflex, à la demande de l'utilisateur : il doit pouvoir les enlever. Pas de fixation dessinée : il verra une fois tout monté ----
  const [way, over] = [-608, -241]
  {
    const x = l.bays[2].x + 40
    const [y, end] = [outletY(POWER_STRIP, 1), tip(POWER_STRIP, strips[0])]
    // derrière la semelle, puis devant la poutre de niveau ; il passe ensuite sous les joues du tiroir, puis remonte devant V8, au-dessus de la coulisse du centre
    const [first, last] = l.chests[0].cheeks
    const below = last.from[1] - 8
    const dip: P3[] = [[first.from[0] - THIN / 2, over, way], [first.from[0] - THIN / 2, below, way], [last.to[0] + THIN / 2, below, way], [last.to[0] + THIN / 2, over, way]]
    add('Câble de la perceuse', 'lead', [[x, 440, -545], [x, 440, -581], [x, -80, -581], [x, -80, -546], [x, over, -546], [x + 60, over, way], ...dip, [end + 37, over, way], [end + 37, over, z + 27], [end + 37, y, z + 27], [end + 37, y, z], [end, y, z]], { x: left + POWER_STRIP.deep, y, dir: 1, into: 'strip' })
  }
  // l'affleureuse sur la multiprise de droite, à la demande de l'utilisateur ; elle en a déjà une dans son caisson : garder l'avertissement
  {
    const { x, y: reel, z: deep } = ROUTER_REEL
    const [from, y, end] = [l.bays[1].x + x, outletY(POWER_STRIP, 2), tip(POWER_STRIP, strips[1])]
    add('Rallonge de l’affleureuse', 'lead', [[from, reel, deep], [from - 90, reel, deep], [from - 90, over, deep], [from - 90, over, way], [end - 37, over, way], [end - 37, over, z + 27], [end - 37, y, z + 27], [end - 37, y, z], [end, y, z]], { x: right - POWER_STRIP.deep, y, dir: -1, into: 'strip' })
  }
  // l'aspirateur aussi, à sa demande : libre, puisqu'il sort en roulant
  {
    const [x, y, end, low] = [l.vacuum, outletY(POWER_STRIP, 1), tip(POWER_STRIP, strips[1]), over - 21]
    const behind = -VACUUM.front - VACUUM.depth - 6
    add('Câble de l’aspirateur', 'lead', [[x, -420, behind], [x, -420, way], [x, low, way], [end - 24, low, way], [end - 24, low, z + 13], [end - 24, y, z + 13], [end - 24, y, z], [end, y, z]], { x: right - POWER_STRIP.deep, y, dir: -1, into: 'strip' })
  }
  /** Du devant d'une poutre au dos du poteau : dessous la poutre, en `beside`, à côté de ce qui est boulonné au poteau. */
  const rise = (p: { from: P3; to: P3 }, beside: number, px: number, x: number): P3[] => [[beside, under(p), lane], [beside, under(p), cord], ...climb(px, under(p), x)]
  const [v2, v16, side2, side16] = ['V2', 'V16', 'H8', 'H22'].map(beam)
  const middle = (p: { from: P3; to: P3 }) => (p.from[0] + p.to[0]) / 2
  const out = (x: number, y: number): P3[] => [[x, HUB.y, z], [x, y, z], [x, y, lane]]
  const [l1, l2, r1, r2, twin] = l.sockets
  const low = HUB.y - 20
  const [drop, hole] = [CABLE.off - ROOM.wall, l.ground(v2.from[0]) + SUPPLY.ceiling - SUPPLY.down]
  // l'interrupteur général d'abord, à la demande de l'utilisateur : tout l'établi est derrière lui
  const [cut, into] = [l.cutoff, -l.settings.depth - SOCKETS.inset - SOCKETS.deep]
  add('Câble 3G2,5, arrivée du plafond', 'main', [[drop, hole, cord - 70], [drop, hole, cord], [drop, high + 16, cord], [cut + 20, high + 16, cord], [cut + 20, high + 16, into]])
  add('Câble 3G2,5, de l’interrupteur aux prises de gauche', 'main', [[cut + 10, high - 14, into], [cut + 10, high - 14, cord], [l1, high - 14, cord], [l1, high - 14, into]])
  add('Câble 3G2,5, entre les deux prises de gauche', 'main', [[l1 + 14, high + 10, into], [l1 + 14, high + 10, cord], [twin, high + 10, cord], [twin, high + 10, into]])
  // dans le coin, fixé au mur de gauche, à la demande de l'utilisateur ; à hauteur des prises, il passe derrière V2
  for (let y = high + 70; y < hole - 60; y += CABLE.tie) ties.push({ at: [drop, y, cord], axis: 1, r: CABLE.main, face: [1, 0, 0] })
  const [near2, near16] = [side2.to[0] + 32, side16.from[0] - 32]
  add('Câble 3G2,5, bout de gauche', 'main', [...out(left + 8, low), [left + 8, mid(bl), lane], [near2, mid(bl), lane], ...rise(bl, near2, middle(v2), cut)])
  add('Câble 3G2,5, milieu gauche', 'main', [[left + 22, HUB.y, z - 16], [left + 22, HUB.y - 12, z - 16], [left + 22, HUB.y - 12, cord], ...climb(v8.from[0] + 10, HUB.y - 12, l2)])
  /** Tout à droite, il monte contre la poutre du fond, au-dessus de la raboteuse rangée. */
  const be = l.pieces.find((p) => p.name === 'Poutre du fond, à droite')!
  const turn = be.from[0] - 30
  const [step, next] = [(bv.from[0] + bc.to[0]) / 2, (br.from[0] + bv.to[0]) / 2]
  add('Câble 3G2,5, bout de droite', 'main', [...out(left + 36, low), [left + 36, mid(bc), lane], [step, mid(bc), lane], [step, mid(bv), lane], [next, mid(bv), lane], [next, mid(br), lane], [turn, mid(br), lane], [turn, mid(be), lane], [near16, mid(be), lane], ...rise(be, near16, middle(v16), r2)])
  /** Boîte de dérivation près de V10 : là, le câble de droite se partage. */
  const split = v10.to[0] + 52
  add('Câble 3G2,5, milieu droite', 'main', [[split, mid(bv) - JUNCTION.size / 2, lane], ...rise(bv, split, v10.to[0] - 10, r1)])
  const junctions = [{ from: [split - JUNCTION.size / 2, mid(bv) - JUNCTION.size / 2, bv.to[2]] as P3, to: [split + JUNCTION.size / 2, mid(bv) + JUNCTION.size / 2, bv.to[2] + JUNCTION.deep] as P3 }]
  // serflex autour des poutres, là où rien n'est posé dessus ni ne passe dessous ; sous une planche, sur une embase vissée devant
  const runs: [typeof bl, number, number][] = [[bl, near2 + 40, left - 90], [bc, left + 80, step - 40], [bv, step + 40, next - 30], [br, next + 40, turn - 40], [be, be.from[0] + 110, near16 - 40]]
  for (const [p, a, b] of runs) {
    const n = Math.round((b - a) / CABLE.tie)
    for (let k = 0; k <= n; k++) {
      const free = (x: number) => x > a - 1 && x < b + 1 && ![...l.rails, ...l.pieces.filter((q) => q !== p), ...junctions].some((q) => x + 5 > q.from[0] && x - 5 < q.to[0] && q.to[1] > p.from[1] - 3 && q.from[1] < p.to[1] + 3 && q.to[2] > p.from[2] - 3 && q.from[2] < p.to[2] + 15)
      const wish = a + ((b - a) * k) / n
      if ([l.laser.shelf].some((q) => wish > q.from[0] - 10 && wish < q.to[0] + 10)) {
        ties.push({ at: [wish, mid(p), lane], axis: 0, r: CABLE.main, face: [0, 0, 1] })
        continue
      }
      const x = [0, 15, -15, 30, -30, 45, -45, 60, -60, 80, -80].map((d) => wish + d).find(free)
      if (x !== undefined) ties.push({ at: [x, mid(p), lane], axis: 0, r: CABLE.main, face: [0, 0, 1], beam: { from: [x, p.from[1], p.from[2]], to: [x, p.to[1], p.to[2]] } })
    }
  }
  // et sur embase, au dos des poteaux
  for (const x of [middle(v2), v8.from[0] + 10, v10.to[0] - 10, middle(v16)]) for (const y of [-700, -480, -260, -40, 180]) ties.push({ at: [x, y, cord], axis: 1, r: CABLE.main, face: rear })
  return { strips, hub, z, plugs, cords, junctions, ties }
}
/** Cordons du laser et de la CNC, sur la table du bout : dans les deux prises de gauche, à la demande de l'utilisateur ; la CNC en prend deux. Leur entrée dans la machine, à gauche, est supposée. `edge` : son côté gauche. */
export const tableLeads = (l: Layout, edge: number, count: 1 | 2): P3[][] => {
  const [a, , , , b] = l.sockets
  const [y, tip] = [SOCKETS.y + SOCKETS.high / 2, -l.settings.depth - SOCKETS.inset + POWER_STRIP.plug.long]
  const flat = CABLE.lead + 1
  const one: P3[] = [[a, y, tip], [a, y, tip + 32], [a, flat, tip + 32], [a, flat, -300], [edge + 20, flat, -300]]
  const two: P3[] = [[b, y, tip], [b, y, tip + 32], [b + 26, y, tip + 32], [b + 26, flat, tip + 32], [b + 26, flat, -420], [edge + 20, flat, -420]]
  return [one, two].slice(0, count).map((way) => rounded(way, CABLE.bend, 6) as P3[])
}
/** Mètres à acheter : les longueurs de 3G2,5 dessinées, et 20 cm à chaque bout pour raccorder ; sans les deux bouts courts entre l'interrupteur et les prises de gauche, pris dans une chute : sinon le rouleau de 15 m manque de peu. */
export const mainLength = (l: Layout): number => Math.ceil((power(l).cords.filter((c) => c.kind === 'main' && !c.label.includes('prises de gauche')).reduce((n, c) => n + c.long + 400, 0)) / 1000)
/** Bout de la fiche de la machine du centre, scie ou dégauchisseuse : la prise du bas de la multiprise de V8. */
export const CENTRE_PLUG: P3 = [POWER_STRIP.deep + POWER_STRIP.plug.long - START.bay / 2, outletY(POWER_STRIP, 0), layout(START).rows.derrière + TALL / 2]
