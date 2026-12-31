// npm run check:portique : implantation, coupes, efforts, trajet, G-code, réglages de FluidNC et textes.
import { readFileSync } from 'node:fs'
import { BOARD, PULLEY } from '#lib/hardware'
import { forces } from '../src/calc/forces.ts'
import { toMachine, writeGcode } from '../src/calc/gcode.ts'
import { BAR, BARS, beltCuts, BOARD_X, CARRIAGE, changeY, cordLength, cutPlan, EYE, SPRING, fitDrawing, HEAD_SUNK, HOLDER, HOLE, JOINER, joinerCount, jointsOf, layout, LEAD, leadLength, lengths, MIN_WALL, SIDE, START, MOTOR, orderOf, OUTLET, PEN, PEN_PLATE, SHEAVE, wallHoles, WEIGHT, weightTop, WHEEL, Z } from '../src/calc/layout.ts'
import { pathAt } from '#lib/path'
import { buildPath, durations, MACHINE } from '../src/calc/motion.ts'
import { choosePens, COLORS, nearest } from '../src/calc/colors.ts'
import { GRIP, screwLots, screwTable } from '../src/calc/screws.ts'
import { Worker } from 'node:worker_threads'
// donne aussi le faux canevas qu'attend machine.ts
import './collisions.mjs'

const { COLLAR, GUIDE, IDLER, PINION, RACK_BACK, SLIDE } = await import('../src/machine.ts') // après collisions.mjs, qui prépare le faux canevas

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
let bad = 0
const check = (label, ok, detail = '') => {
  if (!ok) bad++
  console.log(`${ok ? 'ok   ' : 'ECHEC'} ${label}${detail ? ` : ${detail}` : ''}`)
}
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e
const fr = (v) => v.toLocaleString('fr-FR', { minimumFractionDigits: 2 })

// ---- 1. implantation, sur plusieurs murs ----
for (const [w, h] of [[START.width, START.height], [3000, 2800], [MIN_WALL.width, MIN_WALL.height], [4500, 2500], [10000, 5000]]) {
  const l = layout(w, h)
  const a = l.area
  const t = l.travel
  const [first, last] = [t.x, t.x + t.width]
  const half = CARRIAGE.width / 2
  const onRail = first - half >= l.rail.x + 40 && last + half <= l.rail.x + l.rail.length - 40
  const motors = t.y - PEN_PLATE.height / 2 > l.rail.top + MOTOR.size / 2 && t.y + t.height + PEN_PLATE.height / 2 < l.rail.bottom - MOTOR.size / 2
  const heavy = weightTop(l, t.y + t.height) > 70 && weightTop(l, t.y) + WEIGHT.length < h
  const inside = a.width > 0 && a.height > 0 && a.x > 0 && last + HOLDER.x + HOLDER.reach < l.rail.x + l.rail.length && first - 106 > 0 && last + BOARD_X + BOARD.width / 2 < w
  // sur toute la course, le poids reste sous la pièce ronde et entre les deux bras de son fil
  const [up, low] = [weightTop(l, t.y + t.height), weightTop(l, t.y) + WEIGHT.length]
  check('  contrepoids : guidé de haut en bas, jamais dans la pièce ronde', up - EYE.neck - EYE.inner - 2 * EYE.wire > SHEAVE.y + SHEAVE.flange && up > l.rail.top + LEAD.top + 5 && low < l.rail.bottom + LEAD.bottom - 5, `cordelette de ${cordLength(l)} mm, fil de ${leadLength(l)} mm`)
  // le feutre atteint les quatre coins de la zone annoncée
  const reach = [a.x, a.x + a.width].every((x) => x - HOLDER.x >= first && x - HOLDER.x <= last) && [a.y, a.y + a.height].every((y) => y >= t.y && y <= t.y + t.height)
  check(`mur de ${w / 10} × ${h / 10} cm : rien ne se touche en bout de course`, onRail && motors && heavy && inside && reach, `zone ${a.width} × ${a.height} mm`)
  for (const bar of BARS) {
    const b = layout(w, h, bar)
    const plan = cutPlan(b)
    const cut = lengths(b)
    const sum = (list) => list.reduce((n, v) => n + v, 0)
    const right = near(sum(cut.top), l.rail.length) && near(sum(cut.bottom), l.rail.length) && near(sum(cut.mast), l.mast.length) && near(sum(plan.flat()), 2 * l.rail.length + 3 * l.mast.length)
    // les roues d'un chariot sont à 110 mm l'une de l'autre
    const apart = jointsOf(cut.top).every((t) => jointsOf(cut.bottom).every((u) => Math.abs(t - u) > 122))
    const holes = [...cut.top, ...cut.bottom].every((v) => wallHoles(v).every(({ at }, i, all) => at - 6 > JOINER.length / 2 && v - at - 6 > JOINER.length / 2 && (!i || (at - all[i - 1].at <= HOLE.every + 1 && at > all[i - 1].at + 12))))
    check(`  barres de ${bar / 10} cm : coupes justes, joints décalés, trous hors des raccords`, right && apart && holes && plan.every((p) => sum(p) <= bar), `${plan.length} barres, ${joinerCount(b)} raccords`)
  }
}
const layers = [Z.rail, Z.beltX, Z.plateX, Z.mast, Z.beltY, Z.platePen]
check('couches, du mur vers soi, sans se traverser', layers.every(([a, b], i) => a < b && (!i || a >= layers[i - 1][1])))
check('axes des moteurs : ils ne touchent ni le rail ni le montant', MOTOR.front - MOTOR.shaft > Z.rail[1] && MOTOR.front - MOTOR.shaft <= Z.beltX[0] && MOTOR.frontPen - MOTOR.shaft < Z.beltY[0] && MOTOR.frontPen - MOTOR.boss >= Z.beltY[0] + 3 + PULLEY.hub && MOTOR.front - MOTOR.boss >= Z.beltX[0] + 3 + PULLEY.hub && Z.beltX[0] + 3 - PULLEY.back > Z.rail[1] && MOTOR.front + MOTOR.body < Z.platePen[0])
{
  const l = layout(3000, 2800)
  const under = l.belt.bottom - 2.5 - (l.mast.y + l.mast.length)
  check('axe du moteur du feutre sous le bout du montant', under > 5, `${under} mm`)
  check('roues : elles restent entre le mur et la plaque', (Z.rail[0] + Z.rail[1]) / 2 - WHEEL.width / 2 > 0)
}

// une machine par processus léger : les quatre en même temps
const machines = [[3000, 2800, 1000], [START.width, START.height, START.bar], [3000, 2800, BAR], [MIN_WALL.width, MIN_WALL.height, 500]]
const results = await Promise.all(machines.map((size) => new Promise((resolve, reject) => {
  const worker = new Worker(new URL('./collisions.mjs', import.meta.url), { workerData: { collisions: size } })
  worker.once('message', resolve).once('error', reject).once('exit', (code) => reject(new Error(`contrôle 3D arrêté : ${code}`)))
})))
for (const [i, [w, h, bar]] of machines.entries()) {
  const { collisions, outside } = results[i]
  check(`machine 3D, mur de ${w / 10} × ${h / 10} cm, barres de ${bar / 10} cm : aucune pièce ne se traverse, rien hors du mur`, !collisions.length && !outside.length, [...collisions, ...outside].join(' ; '))
}

// ---- 2. efforts ----
const l = layout(START.width, START.height, START.bar)
const f = forces(l)
// celui du feutre fait aussi glisser la cordelette : on lui laisse un quart de marge
check('moteurs : assez de force en mouvement', f.effortX < 0.5 && f.effortY < 0.75, `${Math.round(f.effortX * 100)} % et ${Math.round(f.effortY * 100)} %`)
check('poids : la vis la plus chargée et le rail tiennent', f.stress < 235 && f.dip < 0.2, `${f.screw.toFixed(1)} kg et ${Math.round(f.stress)} N/mm² sur une vis, rail courbé de ${f.dip.toFixed(2)} mm`)
check('montant assez raide', f.sag < 2 && f.sway < 2, `${f.sag.toFixed(1)} mm à l'appui, ${f.sway.toFixed(1)} mm au démarrage`)

{
  // de la prise au chariot le plus loin : câble de 2 m et rallonge de 3 m
  const cable = l.wall.width + OUTLET.x - (l.travel.x + BOARD_X) + OUTLET.height + 250
  check('câble d’alimentation : 5 m suffisent', cable < 4700, `${(cable / 1000).toFixed(2)} m au plus loin`)
}

// ---- 3. trajet ----
const a = MACHINE.acceleration
check('durée : 1 m en ligne droite', near(durations([[0, 0], [1000, 0]], 100)[0], 1000 / 100 + 100 / a), 'accélération et freinage compris')
check('durée : trait trop court pour la pleine vitesse', near(durations([[0, 0], [10, 0]], 100)[0], 2 * Math.sqrt(10 / a)))
const split = durations([[0, 0], [300, 0], [1000, 0]], 100).reduce((n, v) => n + v, 0)
check('durée : un point au milieu d’une droite ne ralentit pas', near(split, 10.2), `${split.toFixed(2)} s`)
const corner = durations([[0, 0], [500, 0], [500, 500]], 100).reduce((n, v) => n + v, 0)
check('durée : un angle droit ralentit', corner > 10.3 && corner < 10.4, `${corner.toFixed(2)} s`)
const square = [[500, 500], [700, 500], [700, 700], [500, 700], [500, 500]]
const home = [l.travel.x, l.travel.y]
const trip = buildPath([square, [[600, 600], [650, 600]]], [0, 2], home, changeY(l))
check('trajet : longueur tracée et retour au départ', near(trip.ink, 850) && trip.x.at(-1) === home[0] && trip.y.at(-1) === home[1], `${trip.time.at(-1).toFixed(0)} s`)
check('trajet : le temps avance toujours', trip.time.every((t, i) => !i || t > trip.time[i - 1]))
const mid = pathAt(trip, trip.time[trip.down.indexOf(true)] + 1)
check('trajet : feutre posé sur le dessin', mid.down && mid.x + HOLDER.x >= 500 && mid.x + HOLDER.x <= 700 && mid.y >= 500 && mid.y <= 700)
{
  const wait = trip.time.findIndex((t, i) => i && t - trip.time[i - 1] >= MACHINE.changeTime)
  check('trajet : le chariot attend à portée de main à chaque couleur', trip.y[wait] === changeY(l) && !trip.down[wait] && trip.pen[wait] === 0 && trip.pen[wait + 1] === 2)
}

// ---- 4. G-code : les vrais dessins, dans les limites de la machine ----
const config = read('../firmware/config.yaml')
const axis = (name) => config.split(new RegExp(`^  ${name}:$`, 'm'))[1].split(/^  \w+:$|^\w/m)[0]
const value = (name, key) => Number(axis(name).match(new RegExp(`^\\s+${key}: ([-\\d.]+)`, 'm'))[1])
for (const name of ['montagne', 'monde', 'monde-gris']) {
  const d = JSON.parse(read(`../../lib/drawing/drawings/${name}.json`))
  const fit = fitDrawing(l, d.ratio)
  const d2 = { ratio: d.ratio, strokes: d.strokes.map((s) => Array.from({ length: s.length / 2 }, (_, i) => [s[2 * i] / 10000, s[2 * i + 1] / 10000])), colors: d.strokes.map((_, i) => COLORS[i % COLORS.length]) }
  const strokes = d.strokes.map((s) => Array.from({ length: s.length / 2 }, (_, i) => [fit.x + (s[2 * i] / 10000) * fit.width, fit.y + (s[2 * i + 1] / 10000) * fit.width]))
  // les quatre couleurs servent toutes
  // une couleur après l'autre, comme dans la page « Simulation »
  const order = choosePens(d2).map((pen, i) => ({ pen, i })).sort((a, b) => a.pen - b.pen)
  const pens = order.map((o) => o.pen)
  const code = writeGcode(l, order.map((o) => strokes[o.i]), pens)
  const [xs, ys] = ['X', 'Y'].map((c) => [...code.matchAll(new RegExp(`${c}(-?[\\d.]+)`, 'g'))].map((m) => Number(m[1])))
  const inside = Math.min(...xs) >= 0 && Math.max(...xs) <= value('x', 'max_travel_mm') && Math.max(...ys) <= 0 && Math.min(...ys) >= -value('y', 'max_travel_mm')
  // feutre levé avant chaque déplacement, posé avant chaque trait
  let up = false // au départ, on ne sait pas : à lever
  const lines = code.split('\n')
  const safe = lines.every((s) => {
    const servo = s.match(/^G0 Z(\d+)$/)
    if (servo) up = servo[1] === String(PEN.lift)
    return /^(G0 [XY]|M0)/.test(s) ? up : s.startsWith('G1') ? !up : true
  })
  const changes = lines.filter((s) => s === 'M0').length
  check(`G-code « ${name} » : dans les limites, feutre levé entre les traits, une pause par couleur`, inside && safe && changes === COLORS.length && !/NaN|undefined|e-/.test(code), `${Math.round(fit.width / 10)} × ${Math.round(fit.height / 10)} cm, ${lines.length} lignes`)
}
check('zéro de la machine en haut à gauche', toMachine(l, [home[0] + HOLDER.x, home[1]]).every((v) => near(v, 0)))

// ---- 5. réglages et textes ----
const steps = MACHINE.stepsPerTurn / MACHINE.perTurn
check('config.yaml : pas, vitesse et accélération', ['x', 'y'].every((n) => value(n, 'steps_per_mm') === steps && value(n, 'max_rate_mm_per_min') === MACHINE.moveSpeed * 60 && value(n, 'acceleration_mm_per_sec2') === MACHINE.acceleration))
check('config.yaml : courses de la machine de départ', value('x', 'max_travel_mm') === l.travel.width && value('y', 'max_travel_mm') === l.travel.height && value(HOLDER.axis.toLowerCase(), 'max_travel_mm') === PEN.lift)
check('config.yaml : virages', Number(config.match(/junction_deviation_mm: ([\d.]+)/)?.[1]) === MACHINE.junction)
const pins = [...config.matchAll(/_pin: ((?:gpio|I2SO)\.\d+)/g)].map((m) => m[1])
check('config.yaml : aucune broche prise deux fois', new Set(pins).size === pins.length, `${pins.length} broches`)
const wiring = read('../docs/cablage.md')
check('câblage : mêmes broches que config.yaml, avertissement du servo présent', ['gpio.36', 'gpio.34', 'gpio.35', 'gpio.32'].every((p) => wiring.includes(p) && pins.includes(p)) && wiring.includes('12/24 V'))
const model = read('../src/machine.ts')
const PLUGS = [['Moteur du montant, haut', 'X-Motor', 'moteur du haut → X-Motor'], ['Moteur du montant, bas', 'Z-Motor', 'moteur du bas → Z-Motor'], ['Moteur du feutre', 'Y1', 'moteur du feutre → Y1'], ['Contact du rail du haut', 'course X', 'contact du haut → prise X'], ['Contact du rail du bas', 'course Z', 'contact du bas → prise Z'], ['Contact du montant', 'course Y', 'contact du feutre → prise Y'], ['Servo, fil orange', 'TTL', 'servo → TTL S et Probe'], ['Servo, fil rouge', 'Probe', 'servo → TTL S et Probe'], ['Câble 20 V', 'POWER', 'd’alimentation → POWER']]
check('câblage : la vue 3D branche comme le tableau', PLUGS.every(([from, to, label]) => wiring.split('\n').some((r) => r.startsWith(`| ${from} |`) && r.split('|')[2].includes(to)) && model.includes(label)))
const software = read('../docs/logiciel.md')
check('logiciel : mêmes nombres que config.yaml', software.includes(`${l.travel.width} et ${l.travel.height}`) && software.includes(`| \`steps_per_mm\` | ${steps} |`) && software.includes(`| ${MACHINE.drawSpeed} mm/s |`))
const shop = read('../docs/achats.md')
const rows = [...shop.matchAll(/^<summary class="buy">.*?dp\/(\w{10})".*<span>([\d,]+) €<small>utilisé : ([\d,]+) €<\/small>/gm)].map((m) => [m[1], ...m.slice(2).map((v) => Number(v.replace(',', '.')))])
const sum = rows.reduce((n, r) => n + r[1], 0)
check('achats : chaque ligne a son produit et son prix', rows.length > 20 && rows.length === shop.split('<details>').length - 1 && new Set(rows.map((r) => r[0])).size === rows.length && rows.every((r) => r[2] <= r[1]), `${rows.length} lignes`)
check('achats : le total est juste', shop.includes(`| **${fr(Math.round(sum * 100) / 100)} €** |`), `${fr(sum)} €`)
const belts = beltCuts(l)
const metres = (v) => (Math.ceil(v / 10) / 100).toLocaleString('fr-FR')
{
  const inWall = HOLE.screw - (20 - HEAD_SUNK)
  // demi-largeur libre dans la rainure, à la hauteur du dessus de la tête (pente de 2,6 mm pour 3,3)
  const free = HOLE.flat / 2 + ((HOLE.floor - HEAD_SUNK) * 2.6) / 3.3
  check('vis du mur : la tête passe dans la rainure sans toucher les pentes, cheville remplie', HOLE.head < HOLE.mouth && HOLE.through < HOLE.flat && HOLE.head / 2 + 0.5 < free && HEAD_SUNK > 2 && inWall >= HOLE.plug + 5, `${(free - HOLE.head / 2).toFixed(1)} mm de chaque côté, ${inWall.toFixed(1)} mm dans le mur`)
}
for (const s of screwLots(l)) {
  const grip = s.length - s.through
  const [least, most] = GRIP[s.into]
  if (grip < least || grip > most) check(`vis « ${s.use} » : ${s.size} × ${s.length}`, false, `${grip} mm de prise, il en faut ${least} à ${most}`)
}
check('vis : chacune prend assez, sans buter au fond', screwLots(l).every((s) => s.length - s.through >= GRIP[s.into][0] && s.length - s.through <= GRIP[s.into][1]), `${screwLots(l).reduce((n, s) => n + s.count, 0)} vis, ${screwLots(l).length} usages`)
check('écrous en T : le lot de 30 suffit', screwLots(l).reduce((n, s) => n + (s.into === 'écrou de rainure' && !s.kit ? s.count : 0), 0) <= 30)
check('achats : tableau des vis', shop.includes('<!-- vis -->') && /5 × 25/.test(screwTable(l)) && !/undefined|NaN/.test(screwTable(l)))
{
  // levé ou posé, chaque groupe d'anneaux remplit toute l'épaisseur de sa planche (3 mm), et la patte bute sans forcer
  const [rear, front] = [[SLIDE.from - SLIDE.rings, SLIDE.from], [SLIDE.from + SLIDE.gap, SLIDE.from + SLIDE.gap + SLIDE.rings]]
  const holds = ([a, b], [c, d]) => a + PEN.lift <= c && b >= d
  check('feutres : guidés aux deux bouts, posés comme levés', holds(rear, [Z.platePen[1], Z.platePen[1] + 3]) && holds(front, [GUIDE, GUIDE + 3]) && SLIDE.from >= Z.platePen[1] + 3 && SLIDE.from + SLIDE.gap + PEN.lift <= GUIDE)
  // le pignon reste sur la crémaillère toute la course, et ne touche pas la planche arrière
  check('pignon : dans la crémaillère, loin des planches', HOLDER.z - SLIDE.from <= SLIDE.gap && HOLDER.z - SLIDE.from - PEN.lift >= 2 && HOLDER.z - PINION.tip > Z.platePen[1] + 3.5 && RACK_BACK >= PEN.tube + 0.1)
  // le ressort reste entre sa longueur libre et la plus grande permise, dans un creux comme feutre levé
  check('ressorts : toujours tendus, jamais trop', SPRING.posed - PEN.slack > SPRING.free + 2 && SPRING.posed + Math.max(PEN.lift - PEN.slack, 3) < SPRING.max - 3, `${SPRING.posed - PEN.slack} à ${SPRING.posed + PEN.lift - PEN.slack} mm`)
  {
    // les vrais contours, sur toute la course : jamais l'un dans l'autre, et toujours en prise des deux côtés d'une dent
    const { GEAR, meshPhase, pinionOutline, pinionTurn, rackOutline } = await import('../src/calc/gear.ts')
    const dense = (list) => list.flatMap(([x, z], i) => {
      const [u, v] = list[(i + 1) % list.length]
      return Array.from({ length: 8 }, (_, k) => [x + ((u - x) * k) / 8, z + ((v - z) * k) / 8])
    })
    const inside = (list, [x, z]) => list.reduce((odd, [ax, az], i) => {
      const [bx, bz] = list[(i + 1) % list.length]
      return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !odd : odd
    }, false)
    const far = (list, [x, z]) => Math.min(...list.map(([ax, az], i) => {
      const [bx, bz] = list[(i + 1) % list.length]
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)))
      return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az))
    }))
    const rack = rackOutline(SLIDE.gap, RACK_BACK, PINION.x - GEAR.radius)
    const gear = dense(pinionOutline(meshPhase(SLIDE.gap, HOLDER.z - SLIDE.from)))
    let [deep, loose] = [0, 0]
    for (let lift = 0; lift <= PEN.lift; lift += 0.25) {
      const a = pinionTurn(lift)
      // rotation autour de y, puis repère de la crémaillère
      const placed = gear.map(([x, z]) => [PINION.x + x * Math.cos(a) + z * Math.sin(a), HOLDER.z - SLIDE.from - lift - x * Math.sin(a) + z * Math.cos(a)]).filter(([x]) => x < PINION.x - GEAR.radius + 1.5)
      const gaps = placed.map((p) => (inside(rack, p) ? -1 : 1) * far(rack, p))
      deep = Math.max(deep, -Math.min(...gaps))
      loose = Math.max(loose, Math.min(...gaps))
    }
    check('pignon : ses dents suivent celles de la crémaillère sur toute la course', deep < 0.03 && loose < 0.05, `chevauchement ${deep.toFixed(3)} mm, écart ${loose.toFixed(3)} mm`)
  }
  check('ressorts : la bague laisse le feutre avancer dans un creux, puis le lève', COLLAR.from - front[1] === PEN.slack && COLLAR.from < PEN.length - 5 && PEN.lift - PEN.slack >= 5)
  // servo courant : environ 90° pour 1000 µs
  const turn = ((value('z', 'max_pulse_us') - value('z', 'min_pulse_us')) * Math.PI) / 2000
  check('servo : ses impulsions donnent la course du feutre', near(turn * 7.5, PEN.lift, 0.1) && value('z', 'mpos_mm') === PEN.lift, `${fr(Math.round(turn * 75) / 10)} mm`)
}
{
  const { BUMP, createRelief } = await import('../src/calc/relief.ts')
  const good = [[1, l], [2, l], [3, layout(MIN_WALL.width, MIN_WALL.height)]].every(([seed, w]) => {
    const r = createRelief(w, seed)
    const [low, high] = [Math.min(...r.values), Math.max(...r.values)]
    const flat = [w.rail.top, w.rail.bottom].every((y) => [0, 0.3, 0.7, 1].every((k) => [-20, 0, 20].every((d) => r.at(k * w.wall.width, y + d) === 0)))
    return near(Math.max(-low, high), BUMP, 1e-4) && flat && createRelief(w, seed).at(500, 600) === r.at(500, 600)
  })
  check('mur bosselé : 3 mm au plus, à plat sous les rails, les ressorts suffisent', good && BUMP <= PEN.slack && PEN.lift - PEN.slack > BUMP)
}
check('galets : la tête de leur vis passe sous le rail', IDLER.y - 2.75 > 10)
check('couleurs : un dessin sans couleurs prend un seul feutre', choosePens({ ratio: 1, notes: [], strokes: [[[0, 0], [1, 1]], [[0, 1], [1, 0]]] }).join() === '0,0')
check('couleurs : chaque trait va au feutre le plus proche', nearest('#0000ff', COLORS) === 1 && nearest('#ff0000', COLORS) === 2 && nearest('#000000', COLORS) === 0 && nearest('#00aa44', COLORS) === 3)
{
  // rails vissés par leurs bouts entre les deux côtés, dans la place annoncée, hors de la course des chariots
  const [left, right] = [l.rail.x - SIDE.width, l.rail.x + l.rail.length + SIDE.width]
  const covers = l.mast.y <= l.rail.top - 40 && l.mast.y + l.mast.length > l.rail.bottom + 40
  check('cadre : les côtés ferment les rails, équerres hors de la course', left >= 0 && right <= l.wall.width && covers && l.travel.x - CARRIAGE.width / 2 >= l.rail.x + 20 && l.area.x + l.area.width + HOLDER.reach < l.rail.x + l.rail.length - 20)
  const spots = [l.rail.top - 10, l.rail.top + 10, l.rail.bottom - 10, l.rail.bottom + 10].map((y) => y - l.mast.y)
  check('cadre : la notice donne les bons trous', read('../docs/montage.md').includes(`**${spots.slice(0, 3).join(', ')} et ${spots[3]} mm**`), spots.join(', '))
}
check('achats : barres et courroies', shop.includes(`(${orderOf(l).map(([v, n]) => `${n} × ${v} mm`).join(' et ')})`) && joinerCount(l) === 0 && shop.includes(`${metres(belts.rail)} m × 2 et ${metres(belts.mast)} m`) && belts.rail + belts.mast <= 10000)
const size = `${Math.round(l.area.width / 10)} × ${Math.round(l.area.height / 10)} cm`
check('taille annoncée : la même partout', [read('../docs/calculs.md'), read('../../index.html')].every((t) => t.includes(size)), size)

// ---- fiche d'une pièce : ses liens tombent sur une vraie ligne d'achat ----
{
  const { buyTitles, buyTrouble } = await import('#lib/ui')
  const { RULES } = await import('../src/calc/buys.ts')
  const { createMachine } = await import('../src/machine.ts')
  const { readModules, takeFrom } = await import('#lib/cad/read')
  const file = readFileSync(new URL('../../lib/cad/modules.glb', import.meta.url))
  const modules = await readModules(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
  const pieces = []
  // un grand mur aussi : lui seul a des raccords
  for (const plan of [layout(START.width, START.height, START.bar), layout(4500, 2500, 2000)])
    createMachine(plan, takeFrom(modules)).group.traverse((o) => o.isMesh && o.userData.part && pieces.push({ part: o.userData.part.id, label: o.userData.unit.label }))
  const wrong = buyTrouble(RULES, buyTitles(shop), pieces)
  check('achats : chaque pièce mène à sa ligne', !wrong.length, wrong.slice(0, 6).join(' ; '))
}

console.log(bad ? `\n${bad} ECHEC` : '\nPortique : tout est bon.')
process.exit(bad ? 1 : 0)
