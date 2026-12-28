// Contrôle la découpeuse laser : collisions sur la vraie 3D, câbles, courses, vérins, planches, réglages et textes.
import { readFileSync } from 'node:fs'
import { Worker } from 'node:worker_threads'
import * as THREE from 'three'
import { build, findCollisions } from './collisions.mjs'

const L = await import('../src/calc/layout.ts')
const { BOLTS, railHoles } = await import('../src/calc/bolts.ts')
const { CABLES } = await import('../src/calc/cables.ts')
const { teethIn } = await import('../src/calc/geometry.ts')
const { forces } = await import('../src/calc/forces.ts')
const { buildPath, CUTS, cutOf, JOBS, MACHINE, SHEET_AT } = await import('../src/calc/motion.ts')
const { layOut, SHEET } = await import('../src/calc/sheets.ts')
const { belts, chainLengths, cuts } = await import('../src/calc/summary.ts')
const { dimensionsOf } = await import('../src/dimensions.ts')
const { AREA, BEAM, CHAIN, CHAIN_X, CHAIN_Z, DUCT, HEAD, HGR, LID, MGN, MODULE, moduleBottom, MOUNT, PLATE, PULLEY, SIDE, SLAT, STRUT, strutHead, TRAVEL, WOOD } = L

let bad = 0
const check = (name, ok, detail = '') => {
  if (!ok) bad++
  console[ok ? 'log' : 'error'](`${ok ? 'ok   ' : 'ECHEC'} ${name}${ok || !detail ? '' : ` : ${detail}`}`)
}
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replaceAll('\r\n', '\n')

// ---- collisions : coins, bords, milieu, capot fermé et ouvert ----
const [x0, x1] = TRAVEL.x
const [z0, z1] = TRAVEL.z
const thin = CUTS[0].thick
const POSES = [[x0, z0, thin, 0], [x1, z1, thin, 0], [x0, z1, 15, LID.open], [x1, z0, 15, LID.open], [0, 0, 15, 0], [-500, z0, 15, 0], [500, z1, 15, 30], [350, 200, thin, 0], [700, -200, 15, 10]]
const work = new URL('./collisions.mjs', import.meta.url)
const hits = []
const queue = POSES.map((p, i) => [p, i === 0])
await Promise.all([0, 1, 2].map(async () => {
  for (let job = queue.shift(); job; job = queue.shift())
    hits.push(...(await new Promise((ok, no) => new Worker(work, { workerData: { laser: job } }).on('message', ok).on('error', no))))
}))
check(`${POSES.length} places de la machine : aucune pièce n’en traverse une autre`, !hits.length, hits.slice(0, 12).join('\n      '))
const machine = await build()
check('le contrôle voit bien une collision, poutre poussée hors course', findCollisions(machine, [x0 - 60, 0, 15, 0], false).length > 0)

// ---- câbles entre eux ----
const walk = (way) => way.flatMap((p, i) => {
  if (!i) return [p]
  const a = way[i - 1]
  const n = Math.ceil(Math.hypot(...p.map((c, k) => c - a[k])) / 2)
  return Array.from({ length: n }, (_, k) => p.map((c, m) => a[m] + ((c - a[m]) * (k + 1)) / n))
})
const crossed = new Set()
for (const [x, z] of [[x0, z0], [0, 0], [x1, z1]]) {
  const move = { fixe: [0, 0, 0], poutre: [x, 0, 0], tete: [x, 0, z], plaque: [x, 0, z] }
  const lines = CABLES.map((c) => ({ ...c, pts: c.runs.flatMap((r) => walk(r.way).map((p) => p.map((v, k) => v + move[r.group][k]))) }))
  lines.forEach((a, i) => lines.slice(i + 1).forEach((b) => {
    const need = a.r + b.r
    // rangés par cases : comparer seulement les voisins
    const cells = new Map()
    for (const p of b.pts) {
      const k = p.map((v) => Math.floor(v / 10)).join()
      cells.set(k, [...(cells.get(k) ?? []), p])
    }
    for (const p of a.pts) {
      const c = p.map((v) => Math.floor(v / 10))
      for (let n = 0; n < 27; n++) for (const q of cells.get([c[0] + (n % 3) - 1, c[1] + (Math.floor(n / 3) % 3) - 1, c[2] + Math.floor(n / 9) - 1].join()) ?? [])
        if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < need - 0.05) return void crossed.add(`${a.from} | ${b.from} en ${p.map(Math.round)}`)
    }
  }))
}
check(`${CABLES.length} câbles : aucun n’en traverse un autre`, !crossed.size, [...crossed].join('\n      '))
const wiring = read('../docs/cablage.md')
const odd = CABLES.filter((c) => !wiring.split('\n').some((l) => l.startsWith(`| ${c.from} `) && l.toLowerCase().includes(c.to.toLowerCase())))
check('câblage : la 3D et la notice disent la même prise', !odd.length, odd.map((c) => `${c.from} → ${c.to}`).join(', '))

// ---- courses ----
const reach = (rail, blocks, block, [a, b]) => a + Math.min(...blocks) - block / 2 >= -rail / 2 && b + Math.max(...blocks) + block / 2 <= rail / 2
check('les chariots restent sur les grands rails', reach(HGR.length, PLATE.blocks, HGR.block.length, TRAVEL.x))
check('les chariots restent sur les petits rails', reach(MGN.length, HEAD.blocks, MGN.block.length, TRAVEL.z))
check('le laser couvre toute la plaque', AREA.x[0] <= SHEET_AT.x && AREA.x[1] >= SHEET_AT.x + WOOD.length && AREA.z[0] <= SHEET_AT.z && AREA.z[1] >= SHEET_AT.z + WOOD.width)
check('lames : la plaque repose dessus d’un bout à l’autre', SLAT.from - SHEET_AT.x < SLAT.pitch && SHEET_AT.x + WOOD.length - (SLAT.from + (SLAT.count - 1) * SLAT.pitch) < SLAT.pitch)
const half = (MOUNT.slot - 6.4) / 2
check('réglage : les molettes restent dans leurs lumières, de 3 à 15 mm', [3, 15].every((t) => MOUNT.slots.every((s, i) => Math.abs(moduleBottom(t) + MOUNT.below + s - [75, 125][i]) <= half)))
check('la poutre passe au-dessus de la plaque la plus épaisse', BEAM.bottom - PLATE.thick > WOOD.thick)

// ---- vérins, chaînes, courroies ----
const span = (a) => {
  const [y, z] = strutHead(a)
  return Math.hypot(y - STRUT.foot[0], z - STRUT.foot[1])
}
const lengths = Array.from({ length: LID.open + 1 }, (_, a) => span(a))
check('vérins : dans leur course, du capot fermé au capot ouvert', Math.max(...lengths) <= STRUT.open - 5 && Math.min(...lengths) >= STRUT.open - STRUT.stroke, `${Math.min(...lengths).toFixed(0)} à ${Math.max(...lengths).toFixed(0)} mm`)
for (const [name, c, t] of [['grande', CHAIN_X, TRAVEL.x], ['petite', CHAIN_Z, TRAVEL.z]]) {
  const arms = t.map((v) => [(c.fixed + v + c.end + c.run) / 2 - c.fixed, (c.fixed + v + c.end + c.run) / 2 - v - c.end])
  check(`${name} chaîne : assez longue des deux côtés`, arms.every(([a, b]) => a >= 0 && b >= 0), arms.join(' ; '))
}
check('chaînes : longueurs entières', chainLengths().every((v) => v % CHAIN.pitch === 0))
check('courroies : au moins 6 dents sur la poulie', teethIn() >= 6, teethIn().toFixed(1))
check('courroie du longeron : va d’un bout à l’autre', belts().side > SIDE.length)

// ---- efforts ----
const f = forces()
check('moteurs : au moins un tiers de force libre au démarrage', f.effortX < 0.67 && f.effortZ < 0.67, `${f.effortX.toFixed(2)}, ${f.effortZ.toFixed(2)}`)
check('capot : reste fermé tout seul, et se lève à la main', f.lift > 0 && f.lift < 8, f.lift.toFixed(1))
check('flèches : poutre et longeron sous 0,3 mm', f.sagBeam < 0.3 && f.sagSide < 0.3)

// ---- vis ----
const wrong = new Set()
for (const b of BOLTS) {
  const size = Number(b.size.slice(1))
  const hold = b.length - b.grip
  const range = { 'écrou en T': [size, 13], chariot: [2, 7], moteur: [3, 4.6], 'écrou freiné': [size, 14], molette: [size, 20] }[b.into]
  if (!range || hold < range[0] || hold > range[1]) wrong.add(`${b.use} : ${hold.toFixed(1)} mm dans ${b.into}`)
}
check(`${BOLTS.length} vis : assez de filet`, !wrong.size, [...wrong].join('\n      '))
check('rails : trous au pas du commerce', railHoles(HGR).length === 33 && railHoles(MGN).length === 40)

// ---- planches ----
check('peignes : tout passe sur le petit laser', layOut().every((p) => p.width <= SHEET.width - 10 && p.y + p.height <= SHEET.height - SHEET.margin))
check('jauge : la hauteur du module', MODULE.focus === 40 && layOut().at(-1).height === MODULE.focus)

// ---- simulation ----
for (const j of JOBS) for (const c of CUTS) {
  const p = buildPath(j, cutOf(c.thick))
  const inside = p.x.every((x, i) => x >= AREA.x[0] && x <= AREA.x[1] && p.y[i] >= AREA.z[0] && p.y[i] <= AREA.z[1])
  const steady = p.time.every((t, i) => !i || t >= p.time[i - 1])
  const passes = Math.max(...p.pass) === c.passes
  if (!inside || !steady || !passes) check(`${j.label}, ${c.thick} mm`, false, `${inside} ${steady} ${passes}`)
}
check('simulation : dans la zone, temps croissant, bon nombre de passes', JOBS.length === 3)
check('simulation : le laser ne tire que sur la plaque', JOBS.every((j) => j.contours.flat().every(([x, z]) => x > 5 && x < WOOD.length - 5 && z > 5 && z < WOOD.width - 5)))

// ---- 3D : assez légère pour un téléphone ----
let [objects, triangles] = [0, 0]
machine.group.traverse((o) => {
  if (!o.isMesh) return
  objects++
  triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3
})
check('3D : moins de 900 objets et 700 000 triangles', objects < 900 && triangles < 700000, `${objects}, ${Math.round(triangles)}`)
const { PARTS } = await import('../src/machine.ts')
const missing = PARTS.filter((p) => !machine.locate(p.id).length)
check(`${PARTS.length} fiches : chacune a sa pièce en 3D`, !missing.length, missing.map((p) => p.id).join(', '))
check('rayon caché tant que le laser ne tire pas', (() => {
  const lights = []
  machine.group.traverse((o) => o.userData.light && lights.push(o))
  machine.move(0, 0, 15, false)
  const off = lights.every((o) => !o.visible)
  machine.move(0, 0, 15, true)
  return lights.length === 2 && off && lights.every((o) => o.visible)
})())
const box = new THREE.Box3()
machine.move(0, 0, 15, false)
machine.openLid(0)
machine.group.updateMatrixWorld(true)
for (const p of PARTS) if (!['fumee', 'extincteur'].includes(p.id)) for (const m of machine.meshesOf(p.id)) box.expandByObject(m, true)
const sizes = dimensionsOf().map((d) => d.label)
console.log(`      ${sizes.join(' ; ')}`)
const real = box.getSize(new THREE.Vector3())
check('dimensions : celles du modèle, à 2 cm près', [real.x, real.z, real.y].every((v, i) => Math.abs(v - Math.hypot(...dimensionsOf()[i].to.map((t, k) => t - dimensionsOf()[i].from[k]))) < 20), real.toArray().map(Math.round).join(' × '))

// ---- fichier et textes ----
const yaml = read('../firmware/config.yaml')
const values = (k) => [...yaml.matchAll(new RegExp(`${k}: ([\\d.]+)`, 'g'))].map((m) => Number(m[1]))
check('FluidNC : pas par mm', values('steps_per_mm').every((v) => v === MACHINE.stepsPerMm) && Math.abs(MACHINE.stepsPerMm - 1600 / (PULLEY.teeth * 2)) < 1e-9)
check('FluidNC : vitesse, accélération, courses', values('max_rate_mm_per_min').every((v) => v === MACHINE.moveSpeed * 60) && values('acceleration_mm_per_sec2').every((v) => v === MACHINE.acceleration) && values('max_travel_mm').join() === `${AREA.x[1] - AREA.x[0]},${AREA.z[1] - AREA.z[0]}`)
check('FluidNC : signal, pause et contacts sur les broches de la notice', /output_pin: gpio\.32/.test(yaml) && /safety_door_pin: gpio\.22:high/.test(yaml) && ['gpio.32', 'gpio.22', 'gpio.34', 'gpio.35', 'gpio.36'].every((p) => yaml.includes(p) && wiring.includes(p)))
const docs = Object.fromEntries(['securite', 'achats', 'montage', 'cablage', 'logiciel', 'calculs'].map((d) => [d, read(`../docs/${d}.md`)]))
check('textes : la broche V du laser est interdite', /broche `V`.*12\/24 V/.test(docs.cablage) && /jamais `V`/.test(docs.cablage))
check('textes : avertissements de sécurité', ['classe 4', 'aveugle', 'Laisser la machine couper seule', 'Extincteur', 'PVC', 'deux relais', 'jusque dehors', 'hors du caisson'].every((w) => docs.securite.includes(w)))
check('textes : rien n’a été essayé, et rien à acheter', /Jamais essayé/.test(docs.logiciel) && /N'achète rien/.test(docs.achats) && /JAMAIS ESSAYE/.test(yaml) && /rien n'a été construit/i.test(docs.achats) && /estimé \*\*sur photo\*\*/.test(docs.achats))
check('textes : tableaux calculés en place', [['achats', 'barres'], ['achats', 'coupes'], ['achats', 'vis'], ['achats', 'courroies'], ['achats', 'chaines'], ['montage', 'planches'], ['montage', 'plan'], ['logiciel', 'vitesses'], ['logiciel', 'config'], ['calculs', 'mesures']].every(([d, k]) => docs[d].includes(`<!-- ${k} -->`)))
check('textes : nombre de lames, taille des vérins et du tuyau', docs.achats.includes(`${SLAT.count} plats`) && docs.achats.includes(`${STRUT.open} / ${STRUT.stroke} mm, ${STRUT.force} N`) && docs.achats.includes(`${2 * DUCT.radius} mm`) && docs.montage.includes('33 par longeron'))
check('profilés : au moins une coupe de chaque section', new Set(cuts().map((c) => c.size)).size === 4)

if (bad) {
  console.error(`${bad} contrôle(s) en échec`)
  process.exit(1)
}
console.log('Tout est bon')
