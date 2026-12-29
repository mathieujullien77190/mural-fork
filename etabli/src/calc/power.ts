/** Multiprises, groupe de prises technique et câbles, à la demande de l'utilisateur. Tailles supposées, mêmes axes que `layout.ts`. */
import { lengthOf, rounded } from '#lib/hardware'
import { BACK, SOCKETS, TALL, type Layout, type P3 } from './layout.ts'

/** Multiprise de quatre, debout, collée sur le côté d'un poteau. `y` : son bas ; `pitch` : entre deux prises ; `plug` : une fiche, rayon et longueur. */
export const POWER_STRIP = { count: 4, long: 240, wide: 52, deep: 38, y: 14, pitch: 50, plug: { radius: 18, long: 45 } }
/** Groupe de prises technique, en bas du même poteau : tout part de lui. */
export const HUB = { ...POWER_STRIP, wide: 60, deep: 45, y: -850 }
/** Rayon des câbles : gaine noire de 3G2,5, et cordons. `off` : du bois à leur milieu ; `tie` : entre deux serflex, à peu près. */
export const CABLE = { main: 5.5, lead: 4, lamp: 3, bend: 25, off: 7, tie: 300 }
/** Boîte de dérivation, contre la poutre, où le câble se partage : largeur, épaisseur. Taille supposée. */
export const JUNCTION = { size: 56, deep: 32 }

/** Hauteur d'une prise, comptée depuis le bas. */
export const outletY = (o: { y: number; long: number; pitch: number; count: number }, n: number): number => o.y + o.long / 2 + (n - (o.count - 1) / 2) * o.pitch

/** Serflex : autour d'une poutre et du câble (`beam`), ou sur une embase vissée. `axis` : le sens du câble ; `face` : du bois vers lui. */
export interface Tie { at: P3; axis: number; r: number; face: P3; beam?: { from: P3; to: P3 } }
export interface Cord { label: string; kind: 'main' | 'lead' | 'lamp'; lamp?: number; way: P3[]; long: number }
export const power = (l: Layout) => {
  const [v8, v10] = ['V8', 'V10'].map((mark) => l.pieces.find((p) => p.mark === mark)!)
  const [left, right] = [v8.to[0], v10.from[0]]
  const z = l.rows.derrière + TALL / 2
  const cord = l.rows.derrière - CABLE.off
  /** `x` : la face du poteau ; `dir` : vers où regardent les prises. */
  const strips = [{ x: left, dir: 1, post: v8 }, { x: right, dir: -1, post: v10 }]
  const hub = { x: left, dir: 1, post: v8 }
  const tip = (o: { deep: number }, s: { x: number; dir: number }) => s.x + s.dir * (o.deep + POWER_STRIP.plug.long)
  const cords: Cord[] = []
  const ties: Tie[] = []
  const rear: P3 = [0, 0, -1]
  const add = (label: string, kind: Cord['kind'], way: P3[], lamp?: number) => {
    const round = rounded(way, CABLE.bend, 6) as P3[]
    cords.push({ label, kind, way: round, long: lengthOf(round), ...(lamp === undefined ? {} : { lamp }) })
  }
  /** Fiches : dans quelle multiprise, ou dans le groupe, et à quelle hauteur. Celle de la scie est dessinée avec elle (`saw.ts`). */
  const plugs: { x: number; y: number; dir: number; into: 'strip' | 'hub'; lamp?: number }[] = []
  // ---- lampes : par-dessus la plaque arrière, puis derrière les poteaux ; chacune de son côté, rien ne passe derrière la scie ----
  const top = BACK.height - BACK.below
  l.lamps.forEach(({ x }, i) => {
    const s = strips[x < 0 ? 0 : 1]
    const y = outletY(POWER_STRIP, 3 - (x < 0 ? i : 0))
    const [end, lane] = [tip(POWER_STRIP, s), top - 8 - 12 * (x < 0 ? i : 0)]
    const down = s.x - s.dir * (18 + 12 * (x < 0 ? i : 0))
    const over = top + BACK.over + 8
    plugs.push({ x: s.x + s.dir * POWER_STRIP.deep, y, dir: s.dir, into: 'strip', lamp: i })
    add('Câble de lampe', 'lamp', [[x, top + 4, l.rows.derrière + 30], [x, over, l.rows.derrière + 26], [x, over, cord], [x, lane, cord], [down, lane, cord], [down, y, cord], [end + s.dir * 24, y, cord], [end + s.dir * 24, y, z], [end, y, z]], i)
    // sur le dos de la plaque arrière, au-dessus de l'étagère
    const run = Math.abs(down - x)
    const n = Math.max(1, Math.floor(run / CABLE.tie))
    for (let k = 0; k < n; k++) ties.push({ at: [x + ((down - x) * (k + 0.5)) / n, lane, cord], axis: 0, r: CABLE.lamp, face: rear })
  })
  const beam = (mark: string) => l.pieces.find((p) => p.mark === mark)!
  const [bl, bc, br, bv] = ['H28', 'H29', 'H30', 'H31'].map(beam)
  // ---- cordons des multiprises, jusqu'au groupe : derrière leur poteau, puis pour la droite derrière la poutre du centre ----
  strips.forEach((s, i) => {
    const [x, y] = [s.x + (s.dir * POWER_STRIP.deep) / 2, outletY(HUB, 3 - i)]
    const end = tip(HUB, hub)
    plugs.push({ x: hub.x + HUB.deep, y, dir: 1, into: 'hub' })
    const [low, behind, mid] = [-640, bc.from[2] - CABLE.off, (bc.from[1] + bc.to[1]) / 2]
    const start: P3[] = [[x, POWER_STRIP.y, z], [x, POWER_STRIP.y - 26, z], [x, POWER_STRIP.y - 26, cord]]
    add(`Cordon de la multiprise, ${i ? 'droite' : 'gauche'}`, 'lead', i
      ? [...start, [x, low, cord], [x, low, behind], [x, mid, behind], [end + 60, mid, behind], [end + 60, y, z], [end, y, z]]
      : [...start, [x, y, cord], [end + 28, y, cord], [end + 28, y, z], [end, y, z]])
    for (const h of [-120, -300, -460]) ties.push({ at: [x, h, cord], axis: 1, r: CABLE.lead, face: rear })
    if (i) for (const u of [230, 0, -130]) ties.push({ at: [u, mid, behind], axis: 0, r: CABLE.lead, face: rear })
  })
  // ---- 3G2,5 : l'arrivée au mur, puis un départ de chaque côté, sous l'établi, contre le devant des poutres basses de derrière, à la demande de l'utilisateur ----
  const lane = bl.to[2] + CABLE.off
  const mid = (p: { from: P3; to: P3 }) => (p.from[1] + p.to[1]) / 2
  const under = (p: { from: P3 }) => p.from[1] - 20
  /** Derrière la butée des bacs, qui dépasse des poutres. */
  const past = Math.min(...l.rails.map((r) => r.from[2])) - CABLE.off
  /** Du devant d'une poutre à un bloc : dessous la poutre, derrière la butée des bacs, puis tout droit derrière le fond. */
  const rise = (p: { from: P3; to: P3 }, x: number): P3[] => [[x, under(p), lane], [x, under(p), past], [x, -600, past], [x, -540, p.from[2] - CABLE.off], [x, SOCKETS.y, p.from[2] - CABLE.off]]
  const out = (x: number, y: number): P3[] => [[x, HUB.y, z], [x, y, z], [x, y, lane]]
  const [l1, l2, r1, r2] = l.sockets
  const low = HUB.y - 20
  add('Câble 3G2,5, arrivée', 'main', [[left + 22, HUB.y, z], [left + 22, HUB.y - 30, z], [left + 22, HUB.y - 30, l.rows.derrière - 80]])
  add('Câble 3G2,5, à gauche', 'main', [...out(left + 8, low), [left + 8, mid(bl), lane], [l1, mid(bl), lane], ...rise(bl, l1)])
  const [step, next] = [(bv.from[0] + bc.to[0]) / 2, (br.from[0] + bv.to[0]) / 2]
  add('Câble 3G2,5, à droite', 'main', [...out(left + 36, low), [left + 36, mid(bc), lane], [step, mid(bc), lane], [step, mid(bv), lane], [next, mid(bv), lane], [next, mid(br), lane], [r2, mid(br), lane], ...rise(br, r2)])
  /** Boîtes de dérivation des deux blocs du milieu : là, le câble se partage. */
  const junctions = [[bl, l2] as const, [bv, r1] as const].map(([p, x]) => {
    add('Câble 3G2,5, montée', 'main', [[x, mid(p) - JUNCTION.size / 2, lane], ...rise(p, x)])
    return { from: [x - JUNCTION.size / 2, mid(p) - JUNCTION.size / 2, p.to[2]] as P3, to: [x + JUNCTION.size / 2, mid(p) + JUNCTION.size / 2, p.to[2] + JUNCTION.deep] as P3 }
  })
  // serflex autour des poutres, là où rien n'est posé dessus ni ne passe dessous
  const runs: [typeof bl, number, number][] = [[bl, l1 + 60, left - 90], [bc, left + 80, step - 40], [bv, step + 40, next - 30], [br, next + 40, r2 - 60]]
  for (const [p, a, b] of runs) {
    const n = Math.round((b - a) / CABLE.tie)
    for (let k = 0; k <= n; k++) {
      const free = (x: number) => x > a - 1 && x < b + 1 && ![...l.rails, ...l.pieces.filter((q) => q !== p), ...junctions].some((q) => x + 5 > q.from[0] && x - 5 < q.to[0] && q.to[1] > p.from[1] - 3 && q.from[1] < p.to[1] + 3 && q.to[2] > p.from[2] - 3 && q.from[2] < p.to[2] + 15)
      const wish = a + ((b - a) * k) / n
      const x = [0, 15, -15, 30, -30, 45, -45, 60, -60, 80, -80].map((d) => wish + d).find(free)
      if (x !== undefined) ties.push({ at: [x, mid(p), lane], axis: 0, r: CABLE.main, face: [0, 0, 1], beam: { from: [x, p.from[1], p.from[2]], to: [x, p.to[1], p.to[2]] } })
    }
  }
  // et sur embase le long des montées : dos de la poutre haute, puis dos du fond
  for (const x of l.sockets) for (const y of [-136, 90]) ties.push({ at: [x, y, bl.from[2] - CABLE.off], axis: 1, r: CABLE.main, face: rear })
  return { strips, hub, z, plugs, cords, junctions, ties }
}
/** Mètres à acheter : les trois longueurs de 3G2,5 dessinées, et 20 cm à chaque bout pour raccorder. */
export const mainLength = (l: Layout): number => Math.ceil((power(l).cords.filter((c) => c.kind === 'main').reduce((n, c) => n + c.long, 0) + 10 * 200) / 1000)
