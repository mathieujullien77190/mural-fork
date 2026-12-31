// npm run check : calculs (contre l'énergie et contre l'algorithme du programme d'origine), pièces, notice de montage, export CNC.
import { existsSync, readFileSync } from 'node:fs'
import * as THREE from 'three'
import { calibrated, distortion, drawingArea, FIRMWARE as F, landing, MARGINS, nailsFor, solve } from '../src/calc/kinematics.ts'
import { BELT_ROLL, beltNeeded, bestDrawing, buildPath, largestWidth, NAIL_MARGIN, UNDER_PEN } from '../src/calc/drawing.ts'
import { NUT } from '#lib/hardware'
import { pathAt } from '#lib/path'
import { nameParts, woodMass } from '../src/calc/wood.ts'
import { BOARD, CABLE_LENGTH, CABLE_SLACK, HOOK_X, polyline, WIRES } from '../src/calc/wires.ts'
import { NUTS, nutPocket, SCREWS } from '../src/calc/screws.ts'
import { parseSteps, picks } from '../src/steps.ts'

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
let bad = 0
const check = (label, ok, detail = '') => {
  if (!ok) bad++
  console.log(`${ok ? 'ok   ' : 'ECHEC'} ${label}${detail ? ` : ${detail}` : ''}`)
}
const deg = 180 / Math.PI

// ---- 1. l'équilibre : à longueurs de courroie égales, le robot se pose là où son centre de gravité est le plus bas ----
/** Hauteur du centre de gravité (vers le bas) quand les deux courroies gardent leur longueur à plat et que le robot penche de g. */
const sag = (r, nails, left, right, g) => {
  const q = r.pulleyDiameter / (2 * Math.SQRT2)
  const s = r.axisDistance - 2 * q
  // contacts P (gauche) et P + s (cos g, sin g) (droite) : intersection de deux cercles
  const [ax, ay] = [nails - s * Math.cos(g), -s * Math.sin(g)]
  const d = Math.hypot(ax, ay)
  const u = (d * d + left * left - right * right) / (2 * d)
  const h = Math.sqrt(left * left - u * u)
  const py = (u * ay + h * ax) / d
  return py + (s / 2) * Math.sin(g) + (r.axisToMass + q) * Math.cos(g)
}
let worst = 0
for (const nails of [900, 1500, 3000])
  for (const mass of [10, 24])
    for (const [fx, fy] of [[0, 0], [0.5, 0.3], [1, 0], [0.2, 0.8], [0, 0.6], [1, 0.6]]) {
      const r = { ...F, axisToMass: mass, stretch: 0, pulleyToWall: 0 }
      const a = drawingArea(nails)
      const e = solve(r, nails, a.x + fx * a.width, a.y + fy * nails)
      let [lo, hi] = [e.tilt - 0.2, e.tilt + 0.2]
      for (let i = 0; i < 80; i++) {
        const [m1, m2] = [lo + (hi - lo) / 3, hi - (hi - lo) / 3]
        if (sag(r, nails, e.leftLength, e.rightLength, m1) > sag(r, nails, e.leftLength, e.rightLength, m2)) hi = m2
        else lo = m1
      }
      worst = Math.max(worst, Math.abs((lo + hi) / 2 - e.tilt) * deg)
    }
check('équilibre identique au minimum d’énergie', worst < 0.5, `écart maximal ${worst.toFixed(3)}°`)

// ---- 2. l'algorithme du programme d'origine, recopié ligne à ligne (movement.cpp) ----
const firmware = (nails) => {
  let last = 0
  const q = F.pulleyDiameter / (2 * Math.SQRT2)
  const [dt, dp, dm] = [F.axisDistance - 2 * q, q, F.axisToMass + q]
  const G = F.mass * 9.81
  const tangents = (x, y, g) => [x - ((dt / 2) * Math.cos(g) - dp * Math.sin(g)), y - ((dt / 2) * Math.sin(g) + dp * Math.cos(g)), x + ((dt / 2) * Math.cos(g) + dp * Math.sin(g)), y + ((dt / 2) * Math.sin(g) - dp * Math.cos(g))]
  return (x, y) => {
    let gamma = last
    let [fl, fr] = [0, 0]
    for (let i = 0; i < 20; i++) {
      const [xl, yl, xr, yr] = tangents(x, y, gamma)
      const [pl, pr] = [Math.atan2(yl, xl), Math.atan2(yr, nails - xr)]
      fr = (G * Math.cos(pl)) / Math.sin(pl + pr)
      fl = (G * Math.cos(pr)) / Math.sin(pl + pr)
      const before = gamma
      let best = [Infinity, 0]
      for (let g = before - (2 * Math.PI) / 180; g <= before + (2 * Math.PI) / 180; g += (0.2 * Math.PI) / 180) {
        const T = (dt / 2) * Math.sin(pr + g) * fr - (dt / 2) * Math.sin(pl - g) * fl + dm * Math.tan(g) * G * Math.cos(g)
        if (Math.abs(T) < Math.abs(best[0])) best = [T, g]
        else break
      }
      gamma = best[1]
      if (Math.abs(before - gamma) < (0.25 * Math.PI) / 180) break
    }
    last = gamma
    const [xl, yl, xr, yr] = tangents(x, y, gamma)
    const leg = (dx, dy, f) => Math.hypot(Math.hypot(dx, dy), F.pulleyToWall) / (1 + F.stretch * f)
    return { tilt: gamma, left: leg(xl, yl, fl), right: leg(nails - xr, yr, fr) }
  }
}
let [gapTilt, gapLength] = [0, 0]
for (const nails of [1000, 1500, 2500]) {
  const run = firmware(nails)
  const a = drawingArea(nails)
  // trajet continu, comme un vrai dessin : le programme repart toujours de la dernière inclinaison
  for (let i = 0; i <= 600; i++) {
    const [x, y] = [a.x + a.width * (0.5 + 0.5 * Math.sin(i / 60)), a.y + 0.5 * nails * (0.5 - 0.5 * Math.cos(i / 97))]
    const [p, e] = [run(x, y), solve(F, nails, x, y)]
    if (i < 20) continue // premières itérations : il se cale
    gapTilt = Math.max(gapTilt, Math.abs(p.tilt - e.tilt) * deg)
    gapLength = Math.max(gapLength, Math.abs(p.left - e.leftLength), Math.abs(p.right - e.rightLength))
  }
}
check('même inclinaison que le programme d’origine', gapTilt < 1.5, `écart maximal ${gapTilt.toFixed(2)}°`)
check('mêmes longueurs de courroie que le programme d’origine', gapLength < 0.5, `écart maximal ${gapLength.toFixed(2)} mm`)

// ---- 3. symétrie, retour à l'identique, calibration ----
const [l, r] = [solve(F, 1500, 400, 700), solve(F, 1500, 1100, 700)]
check('gauche et droite symétriques', Math.abs(l.leftLength - r.rightLength) < 1e-6 && Math.abs(l.tilt + r.tilt) < 1e-9)
const same = landing(F, F, 1500, 1500, 500, 900)
check('sans erreur, le stylo arrive au point voulu', Math.hypot(same[0] - 500, same[1] - 900) < 1e-4)
check('pas de déformation sans erreur', distortion(F, F, 1500, 1500, 800) < 1e-3)
check('calibration de la poulie', Math.abs(calibrated(10, 1000, 1005) - 10.05) < 1e-9)

// trajet de la simulation : un carré de 200 mm, stylo levé entre les traits
const square = [[500, 500], [700, 500], [700, 700], [500, 700], [500, 500]]
const trip = buildPath([square, [[600, 600], [650, 600]]], 1500, [750, 725])
const halfway = pathAt(trip, trip.time.at(-1) / 2)
check('simulation : longueur tracée et retour au départ', Math.abs(trip.ink - 850) < 1e-6 && trip.x.at(-1) === 750 && trip.y.at(-1) === 725, `${trip.time.at(-1).toFixed(0)} s`)
for (const [w, h, ratio] of [[4000, 2300, 0.52], [4000, 2300, 0.7], [3000, 2300, 0.52], [8000, 4000, 0.4]]) {
  const m = bestDrawing(w, h, ratio)
  const wider = m.width + 10
  const beltOk = beltNeeded(F, m.nails, m.height) <= BELT_ROLL
  const full = m.limit === 'belt' ? beltNeeded(F, nailsFor(wider), wider * ratio) > BELT_ROLL : m.width === largestWidth(w, h, ratio)
  // clous et bas du robot restent sur le mur, à un arrondi près
  const inside = m.nails + 2 * NAIL_MARGIN <= w + 1 && NAIL_MARGIN + m.y + Math.max(m.height, F.homeY) + UNDER_PEN <= h + 1
  check(`plus grand dessin, mur de ${w / 10} × ${h / 10} cm, format ${ratio}`, beltOk && full && inside, `${m.width / 10} × ${Math.round(m.height / 10)} cm, clous à ${m.nails} mm, haut à ${Math.round(m.y / 10)} cm, limite : ${m.limit}`)
}
for (const top of [0.05, 0.1, 0.25]) {
  const m = bestDrawing(3000, 2800, 0.7, top)
  check(`marge du haut à l'essai, ${top * 100} %`, Math.abs(m.y - top * m.nails) < 1e-9 && NAIL_MARGIN + m.y + m.height + UNDER_PEN <= 2801 && beltNeeded(F, m.nails, m.height, top) <= BELT_ROLL, `${m.width / 10} cm de large, à ${Math.round(m.y / 10)} cm sous les clous`)
}
check('simulation : le temps avance, le stylo suit le trajet', trip.time.every((t, i) => !i || t > trip.time[i - 1]) && halfway.x >= 500 && halfway.x <= 750 && halfway.y >= 500 && halfway.y <= 725)

for (const name of ['montagne', 'monde', 'monde-gris']) {
  const d = JSON.parse(read(`../../lib/drawing/drawings/${name}.json`))
  const inside = d.strokes.every((s) => s.length >= 4 && s.length % 2 === 0 && s.every((v, i) => v >= -5 && v <= (i % 2 ? d.ratio : 1) * 10000 + 5))
  check(`dessin « ${name} » dans son cadre`, inside, `${d.strokes.length} traits`)
}
{
  // marges du robot : le programme modifié doit garder les mêmes (docs/logiciel.md)
  const doc = read('../docs/logiciel.md')
  check('marges : la doc du programme donne les mêmes', doc.includes(`safeYFraction = ${MARGINS.top};`) && doc.includes(`safeXFraction = ${MARGINS.side};`))
  let [tilt, pull] = [0, 0]
  for (const nails of [1000, 2000, 3900])
    for (const fx of [0, 0.5, 1])
      for (const fy of [0, 0.4, 0.7]) {
        const a = drawingArea(nails)
        const s = solve(F, nails, a.x + fx * a.width, a.y + fy * a.width)
        tilt = Math.max(tilt, Math.abs(s.tilt) * deg)
        pull = Math.max(pull, s.left, s.right)
      }
  check('marges : moteurs sous la moitié de leur force, robot loin de basculer', (pull * F.pulleyDiameter) / 2 < 85 && tilt < 55, `${pull.toFixed(1)} N, ${tilt.toFixed(0)}° au plus`)
}

// ---- 4. pièces ----
const parts = nameParts(JSON.parse(read('../wood/parts.json')))
const names = new Set(parts.map((p) => p.name))
const w = woodMass(parts)
check('pièces lues', parts.length > 100 && w.volume > 100, `${parts.length} pièces, ${names.size} formes, ${w.volume.toFixed(0)} cm³`)
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
const cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < -1e-9 && side(c, d, a) * side(c, d, b) < -1e-9
const tangled = (ring) => ring.some((a, i) => ring.some((c, j) => j > i + 1 && cross(a, ring[i + 1], c, ring[(j + 1) % ring.length])))
const knots = parts.filter((p) => [p.outer, ...p.holes].some(tangled))
check('aucun contour ne se croise', !knots.length, knots.map((p) => p.name).join(', '))
const size = (p) => [0, 1].map((k) => Math.max(...p.outer.map((q) => q[k])) - Math.min(...p.outer.map((q) => q[k]))).sort((a, b) => b - a)
const big = parts.filter((p) => size(p)[0] > 390 || size(p)[1] > 310)
check('chaque pièce tient sur la machine (400 × 320, marge 5)', !big.length, big.map((p) => p.name).join(', '))
check('cotes du programme respectées', Math.abs(2 * 44.75 - F.axisDistance) < 1e-9, 'entraxe des poulies 89,5 mm')
const stop = Math.hypot(81 - 44.75 + 3.59, 47.59 - 42.72 - 3.59)
check('butée des courroies proche des 40 mm du programme', Math.abs(stop - F.homed) < 1, `${stop.toFixed(1)} mm`)

// goujons : un trou carré de 3 mm dans chaque couche traversée, bien en face
const world = (p) => {
  const [[x0, y0], [x1, y1]] = [Math.min, Math.max].map((f) => [0, 1].map((k) => f(...p.outer.map((q) => q[k]))))
  const turn = new THREE.Euler(...(p.rotation ?? [0, 0, 0]).map(THREE.MathUtils.degToRad))
  return ([u, v]) => new THREE.Vector3(u - (x0 + x1) / 2, (y0 + y1) / 2 - v, 0).applyEuler(turn).add(new THREE.Vector3(...p.position))
}
const squares = parts.flatMap((p) => p.holes.filter((h) => h.length === 4 && h.every((q, i) => Math.abs(Math.hypot(q[0] - h[(i + 1) % 4][0], q[1] - h[(i + 1) % 4][1]) - 3) < 0.03)).map((h) => world(p)([(h[0][0] + h[2][0]) / 2, (h[0][1] + h[2][1]) / 2])))
const dowels = parts.filter((p) => p.id === 'G')
let used = 0
const loose = dowels.filter((p) => {
  const [a, b] = [[0, 1.7], [size(p)[0], 1.7]].map(world(p))
  const line = new THREE.Line3(a, b)
  const hits = squares.filter((c) => line.closestPointToPoint(c, true, new THREE.Vector3()).distanceTo(c) < 0.03).length
  used += hits
  return hits !== Math.round(size(p)[0] / 3)
})
check('goujons : un trou en face dans chaque couche', dowels.length > 0 && !loose.length && used === squares.length, `${dowels.length} goujons, ${squares.length} trous`)

// vis : passage libre, écrou logé dans le bois et serré contre lui, jamais de filet dans le bois
const seen = parts.map((p) => {
  const mid = [0, 1].map((k) => (Math.min(...p.outer.map((q) => q[k])) + Math.max(...p.outer.map((q) => q[k]))) / 2)
  const back = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(p.rotation ?? [0, 0, 0]).map(THREE.MathUtils.degToRad))).setPosition(...p.position).invert()
  return (v) => {
    const q = v.clone().applyMatrix4(back)
    return [q.x + mid[0], mid[1] - q.y, q.z]
  }
})
const inside = ([x, y], ring) => ring.reduce((c, [a, b], i) => {
  const [d, e] = ring[(i + ring.length - 1) % ring.length]
  return b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a ? !c : c
}, false)
const inWood = (v) => parts.some((p, i) => {
  const q = seen[i](v)
  return Math.abs(q[2]) < p.thickness / 2 - 0.02 && inside(q, p.outer) && !p.holes.some((h) => inside(q, h))
})
const screwFaults = []
let grip = 9
for (const s of SCREWS) {
  const nut = NUTS.find((n) => n.screws === s.id)
  if (!nut && s.id !== 'moteurs') screwFaults.push(`${s.id} : pas d'écrou`)
  const d = new THREE.Vector3(...s.dir)
  const u = d.y ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)
  const w = new THREE.Vector3().crossVectors(d, u)
  for (const at of s.at) {
    const ring = (a, r, t) => new THREE.Vector3(...at).addScaledVector(d, a).addScaledVector(u, r * Math.cos(t)).addScaledVector(w, r * Math.sin(t))
    const around = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12)
    for (let a = 0.1; a < s.length; a += 0.4) if (around.some((t) => inWood(ring(a, 1.4, t)))) { screwFaults.push(`${s.id} (${at}) touche le bois à ${a.toFixed(1)} mm`); break }
    if (!nut) continue
    const top = Math.abs((d.y ? at[1] : at[2]) - nut.level)
    grip = Math.min(grip, s.length - top)
    if (around.filter((t) => inWood(ring(top - 0.3, 2.4, t))).length < 22) screwFaults.push(`${s.id} (${at}) : écrou sans appui`)
    const pocket = d.y ? nutPocket(parts, at[0], nut.level, at[2]) : { angle: 0 }
    if (!pocket) { screwFaults.push(`${s.id} (${at}) : pas de logement`); continue }
    // le corps de l'écrou est libre, et du bois l'arrête sur les plats
    const flats = Array.from({ length: 6 }, (_, i) => (d.y ? pocket.angle : 0) + Math.PI / 6 + (i * Math.PI) / 3)
    const body = (r) => flats.filter((t) => inWood(d.y ? new THREE.Vector3(at[0] + r * Math.cos(t), nut.level - NUT.height / 2, at[2] + r * Math.sin(t)) : ring(top + NUT.height / 2, r, t)))
    if (body(NUT.width / 2 + 0.05).length) screwFaults.push(`${s.id} (${at}) : écrou sans jeu`)
    if (body(NUT.width / 2 + 0.3).length < (d.y ? 6 : 2)) screwFaults.push(`${s.id} (${at}) : l'écrou peut tourner (${body(NUT.width / 2 + 0.3).length} plats tenus)`)
  }
}
check('vis : toutes dans un écrou ou un moteur, aucune dans le bois', !screwFaults.length, screwFaults.length ? screwFaults.join(' ; ') : `prise la plus courte ${grip.toFixed(1)} mm`)

// ---- 5. notice : chaque pièce est posée une fois, chaque repère existe ----
const steps = parseSteps(read('../docs/montage.md'))
const count = new Map(parts.map((p) => [p, 0]))
for (const s of steps)
  for (const sel of s.wood) {
    const hit = parts.filter((p) => picks(sel, p.group))
    if (!hit.length) check(`étape « ${s.title} »`, false, `repère inconnu ${sel}`)
    hit.forEach((p) => count.set(p, count.get(p) + 1))
  }
const MODULES = ['motors', 'pulleys', 'bearings', 'board', 'drivers', 'screen', 'servo', 'marker', 'belts']
const groups = new Set(parts.map((p) => p.group.split(':')[0]))
for (const s of steps) {
  for (const m of s.modules) if (!MODULES.includes(m)) check(`étape « ${s.title} »`, false, `module inconnu ${m}`)
  for (const h of s.hide) if (!MODULES.includes(h) && !groups.has(h)) check(`étape « ${s.title} »`, false, `à cacher, inconnu : ${h}`)
}
const placed = steps.flatMap((s) => s.modules)
check('notice : chaque module posé une fois', MODULES.every((m) => placed.filter((v) => v === m).length === 1))
const driven = steps.flatMap((s) => s.screws)
check('notice : chaque lot de vis posé une fois', driven.length === SCREWS.length && SCREWS.every((s) => driven.includes(s.id)))
const bought = [...read('../docs/achats.md').matchAll(/^\| M3 × (\d+) \| (\d+) \|/gm)].map((m) => `${m[1]}:${m[2]}`)
const needed = [...new Set(SCREWS.map((s) => s.length))].sort((a, b) => a - b).map((l) => `${l}:${SCREWS.filter((s) => s.length === l).reduce((n, s) => n + s.at.length, 0)}`)
check('achats : bon nombre de vis de chaque longueur', bought.join() === needed.join(), `liste ${bought.join(' ')}, robot ${needed.join(' ')}`)
const table = [...read('../docs/cablage.md').matchAll(/^\| ((?:Servo|Écran|Moteur|Câble).*?) \| \*\*(.+?)\*\*(?:, broche `(.+?)`)?.*?\|/gm)].map((m) => [m[1], m[2], m[3]])
const plugged = (from, socket, pin) => WIRES.filter((w) => w.from === from && w.socket === socket && (!pin || w.pin === pin)).length
check('fils : la vue 3D suit le tableau de câblage', table.length === 10 && table.every(([f, s, p]) => plugged(f, s, p) === (f.startsWith('Moteur') ? 4 : 1)) && WIRES.every((w) => table.some(([f, s, p]) => f === w.from && s === w.socket && (!p || p === w.pin))), `${table.length} lignes, ${WIRES.length} fils`)
check('fils : rien sur la broche V (12/24 V) de la prise TTL', !WIRES.some((w) => w.socket === 'TTL' && w.pin === 'V'))
const missed = WIRES.filter((w) => w.socket !== 'POWER' && Math.hypot(w.path.at(-1)[0] - BOARD[w.socket][w.pin][0], w.path.at(-1)[2] - BOARD[w.socket][w.pin][1]) > 0.01)
check('fils : chaque bout sur sa broche', !missed.length, missed.map((w) => w.from).join(', '))
const power = WIRES.find((w) => w.socket === 'POWER')
const bend = new THREE.CatmullRomCurve3(power.path.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal').getSpacedPoints(400)
const inHook = bend.filter((v) => parts.some((p, i) => p.group.startsWith('capot') && Math.abs(seen[i](v)[2]) < 1.5 && inside(seen[i](v), p.outer))).length
const tight = Math.min(...bend.slice(5, -5).map((v, i) => { const [a, c] = [bend[i], bend[i + 10]]; return (v.distanceTo(a) * v.distanceTo(c) * a.distanceTo(c)) / (2 * new THREE.Vector3().crossVectors(c.clone().sub(a), v.clone().sub(a)).length()) }))
const held = bend.filter((v) => v.y > 24 && v.y < 36 && Math.hypot(v.x - HOOK_X, v.z - 73.7) < 0.3).length
check('câble : passe dans le crochet, sans pli serré', !inHook && held > 20 && tight > 6, `rayon le plus court ${tight.toFixed(1)} mm`)
const cable = polyline(power.path) + polyline(CABLE_SLACK.slice(2))
const buried = CABLE_SLACK.slice(4).filter(([x, y, z]) => y < 2 || z < 84).length
check('câble : dessiné en entier, devant le robot', Math.abs(cable - CABLE_LENGTH) < 5 && !buried, `${(cable / 1000).toFixed(2)} m`)
const wrong = [...count].filter(([, n]) => n !== 1).map(([p, n]) => `${p.name} (${p.group}) ${n} fois`)
check(`notice : ${steps.length} étapes, chaque pièce posée une fois`, !wrong.length, wrong.slice(0, 5).join(', '))

// ---- 6. export CNC à jour ----
const cnc = new URL('../../../cnc/models/mural.model.json', import.meta.url)
if (existsSync(cnc)) {
  const sent = JSON.parse(readFileSync(cnc, 'utf8')).panels
  const here = parts.map(({ group, name, ...p }) => p)
  check('modèle du projet CNC à jour', JSON.stringify(sent) === JSON.stringify(here), 'sinon : npm run export-cnc')
} else console.log('note  projet CNC absent : export non contrôlé')

// ---- 7. fiche d'une pièce : ses liens tombent sur une vraie ligne d'achat ----
{
  const { buyTitles, buyTrouble } = await import('#lib/ui')
  const { RULES } = await import('../src/calc/buys.ts')
  const { PARTS } = await import('../src/parts.ts')
  const pieces = [
    ...PARTS.filter((p) => p.id !== 'wires').map((p) => ({ part: p.id, label: p.label })),
    ...WIRES.map((w) => ({ part: 'wires', label: w.from.replaceAll('`', '') })),
    { part: 'board', label: 'Carte micro SD' },
    { part: 'marker', label: 'Vis à main' },
  ]
  const wrong = buyTrouble(RULES, buyTitles(read('../docs/achats.md')), pieces)
  check('achats : chaque pièce mène à sa ligne', !wrong.length, wrong.slice(0, 6).join(' ; '))
}

console.log(bad ? `\n${bad} ECHEC` : '\nTout est bon.')
process.exit(bad ? 1 : 0)
