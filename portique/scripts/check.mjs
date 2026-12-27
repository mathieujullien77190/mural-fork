// npm run check:portique : implantation, coupes, efforts, trajet, G-code, réglages de FluidNC et textes.
import { readFileSync } from 'node:fs'
import { BOARD, PULLEY } from '#lib/hardware'
import { forces } from '../src/calc/forces.ts'
import { toMachine, writeGcode } from '../src/calc/gcode.ts'
import { BAR, beltCuts, BOARD_X, CARRIAGE, cutPlan, fitDrawing, layout, MIN_WALL, MOTOR, PEN, PEN_PLATE, WEIGHT, weightTop, WHEEL, Z } from '../src/calc/layout.ts'
import { pathAt } from '#lib/path'
import { buildPath, durations, MACHINE } from '../src/calc/motion.ts'
import { findCollisions } from './collisions.mjs'

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
let bad = 0
const check = (label, ok, detail = '') => {
  if (!ok) bad++
  console.log(`${ok ? 'ok   ' : 'ECHEC'} ${label}${detail ? ` : ${detail}` : ''}`)
}
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e
const fr = (v) => v.toLocaleString('fr-FR', { minimumFractionDigits: 2 })

// ---- 1. implantation, sur plusieurs murs ----
for (const [w, h] of [[3000, 2800], [MIN_WALL.width, MIN_WALL.height], [4500, 2500], [10000, 5000]]) {
  const l = layout(w, h)
  const a = l.area
  const [first, last] = [a.x - PEN.x, a.x + a.width - PEN.x]
  const half = CARRIAGE.width / 2
  const onRail = first - half >= l.rail.x + 40 && last + half <= l.rail.x + l.rail.length - 40
  const motors = a.y - PEN_PLATE.height / 2 > l.rail.top + MOTOR.size / 2 && a.y + a.height + PEN_PLATE.height / 2 < l.rail.bottom - MOTOR.size / 2
  const heavy = weightTop(l, a.y + a.height) > 70 && weightTop(l, a.y) + WEIGHT.length < h
  const inside = a.width > 0 && a.height > 0 && a.x > 0 && a.x + a.width + PEN.radius < w && first + WEIGHT.x - WEIGHT.radius > 0 && last + BOARD_X + BOARD.width / 2 < w
  check(`mur de ${w / 10} × ${h / 10} cm : rien ne se touche en bout de course`, onRail && motors && heavy && inside, `zone ${a.width} × ${a.height} mm`)
  const plan = cutPlan(l)
  const total = plan.flat().reduce((n, v) => n + v, 0)
  check('  coupes : longueurs justes, aucune barre dépassée', near(total, 2 * l.rail.length + l.mast.length) && plan.every((b) => b.reduce((n, v) => n + v, 0) <= BAR), `${plan.length} barres`)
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

for (const [w, h] of [[3000, 2800], [MIN_WALL.width, MIN_WALL.height]]) {
  const { collisions, outside } = await findCollisions(layout(w, h))
  check(`machine 3D, mur de ${w / 10} × ${h / 10} cm : aucune pièce ne se traverse, rien hors du mur`, !collisions.length && !outside.length, [...collisions, ...outside].join(' ; '))
}

// ---- 2. efforts ----
const l = layout(3000, 2800)
const f = forces(l)
check('moteurs sous la moitié de leur force en mouvement', f.effortX < 0.5 && f.effortY < 0.5, `${Math.round(f.effortX * 100)} % et ${Math.round(f.effortY * 100)} %`)
check('montant assez raide', f.sag < 2 && f.sway < 2, `${f.sag.toFixed(1)} mm à l'appui, ${f.sway.toFixed(1)} mm au démarrage`)

// ---- 3. trajet ----
const a = MACHINE.acceleration
check('durée : 1 m en ligne droite', near(durations([[0, 0], [1000, 0]], 100)[0], 1000 / 100 + 100 / a), 'accélération et freinage compris')
check('durée : trait trop court pour la pleine vitesse', near(durations([[0, 0], [10, 0]], 100)[0], 2 * Math.sqrt(10 / a)))
const split = durations([[0, 0], [300, 0], [1000, 0]], 100).reduce((n, v) => n + v, 0)
check('durée : un point au milieu d’une droite ne ralentit pas', near(split, 10.2), `${split.toFixed(2)} s`)
const corner = durations([[0, 0], [500, 0], [500, 500]], 100).reduce((n, v) => n + v, 0)
check('durée : un angle droit ralentit', corner > 10.3 && corner < 10.4, `${corner.toFixed(2)} s`)
const square = [[500, 500], [700, 500], [700, 700], [500, 700], [500, 500]]
const home = [l.area.x, l.area.y]
const trip = buildPath([square, [[600, 600], [650, 600]]], home)
check('trajet : longueur tracée et retour au départ', near(trip.ink, 850) && trip.x.at(-1) === home[0] && trip.y.at(-1) === home[1], `${trip.time.at(-1).toFixed(0)} s`)
check('trajet : le temps avance toujours', trip.time.every((t, i) => !i || t > trip.time[i - 1]))
const mid = pathAt(trip, trip.time.at(-1) / 2)
check('trajet : feutre sur le dessin à mi-temps', mid.x >= 500 && mid.x <= 700 && mid.y >= 500 && mid.y <= 700)

// ---- 4. G-code : les vrais dessins, dans les limites de la machine ----
const config = read('../firmware/config.yaml')
const axis = (name) => config.split(new RegExp(`^  ${name}:$`, 'm'))[1].split(/^  \w+:$|^\w/m)[0]
const value = (name, key) => Number(axis(name).match(new RegExp(`^\\s+${key}: ([-\\d.]+)`, 'm'))[1])
for (const name of ['montagne', 'monde', 'monde-gris']) {
  const d = JSON.parse(read(`../../lib/drawing/drawings/${name}.json`))
  const fit = fitDrawing(l, d.ratio)
  const strokes = d.strokes.map((s) => Array.from({ length: s.length / 2 }, (_, i) => [fit.x + (s[2 * i] / 10000) * fit.width, fit.y + (s[2 * i + 1] / 10000) * fit.width]))
  const code = writeGcode(l, strokes)
  const [xs, ys] = ['X', 'Y'].map((c) => [...code.matchAll(new RegExp(`${c}(-?[\\d.]+)`, 'g'))].map((m) => Number(m[1])))
  const inside = Math.min(...xs) >= 0 && Math.max(...xs) <= value('x', 'max_travel_mm') && Math.max(...ys) <= 0 && Math.min(...ys) >= -value('y', 'max_travel_mm')
  // feutre levé avant chaque déplacement, posé avant chaque trait
  let up = true
  const lines = code.split('\n')
  const safe = lines.every((s) => {
    if (s === `G0 Z${PEN.lift}`) up = true
    else if (s === 'G0 Z0') up = false
    return s.startsWith('G0 X') ? up : s.startsWith('G1') ? !up : true
  })
  check(`G-code « ${name} » : dans les limites, feutre levé entre les traits`, inside && safe && !/NaN|undefined|e-/.test(code), `${Math.round(fit.width / 10)} × ${Math.round(fit.height / 10)} cm, ${lines.length} lignes`)
}
check('zéro de la machine en haut à gauche', toMachine(l, home).every((v) => near(v, 0)))

// ---- 5. réglages et textes ----
const steps = MACHINE.stepsPerTurn / MACHINE.perTurn
check('config.yaml : pas, vitesse et accélération', ['x', 'y'].every((n) => value(n, 'steps_per_mm') === steps && value(n, 'max_rate_mm_per_min') === MACHINE.moveSpeed * 60 && value(n, 'acceleration_mm_per_sec2') === MACHINE.acceleration))
check('config.yaml : courses du mur de 300 × 280 cm', value('x', 'max_travel_mm') === l.area.width && value('y', 'max_travel_mm') === l.area.height && value('z', 'max_travel_mm') === PEN.lift)
check('config.yaml : virages', Number(config.match(/junction_deviation_mm: ([\d.]+)/)?.[1]) === MACHINE.junction)
const pins = [...config.matchAll(/_pin: ((?:gpio|I2SO)\.\d+)/g)].map((m) => m[1])
check('config.yaml : aucune broche prise deux fois', new Set(pins).size === pins.length, `${pins.length} broches`)
const wiring = read('../docs/cablage.md')
check('câblage : mêmes broches que config.yaml, avertissement du servo présent', ['gpio.36', 'gpio.34', 'gpio.35', 'gpio.32'].every((p) => wiring.includes(p) && pins.includes(p)) && wiring.includes('12/24 V'))
const software = read('../docs/logiciel.md')
check('logiciel : mêmes nombres que config.yaml', software.includes(`${l.area.width} et ${l.area.height}`) && software.includes(`| \`steps_per_mm\` | ${steps} |`) && software.includes(`| ${MACHINE.drawSpeed} mm/s |`))
const shop = read('../docs/achats.md')
const rows = [...shop.split('## Déjà là')[0].matchAll(/^\| (?!\*).*\| ([\d,]+) € \|$/gm)].map((m) => Number(m[1].replace(',', '.')))
const sum = rows.reduce((n, v) => n + v, 0)
check('achats : le total est juste', rows.length === 5 && shop.includes(`**${fr(Math.round(sum * 100) / 100)} €**`), `${fr(sum)} €`)
const belts = beltCuts(l)
const metres = (v) => (Math.ceil(v / 10) / 100).toLocaleString('fr-FR')
check('achats : barres et courroies', shop.includes(`barres de 2 m | ${cutPlan(l).length} |`) && shop.includes(`${metres(belts.rail)} m × 2 et ${metres(belts.mast)} m`) && belts.rail + belts.mast <= 10000)
const size = `${Math.round(l.area.width / 10)} × ${Math.round(l.area.height / 10)} cm`
check('taille annoncée : la même partout', [read('../docs/calculs.md'), read('../../index.html')].every((t) => t.includes(size)), size)

console.log(bad ? `\n${bad} ECHEC` : '\nPortique : tout est bon.')
process.exit(bad ? 1 : 0)
