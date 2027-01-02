// Contrôle de la butée automatique : couches, course, programme, carte simulée, textes. npm run check:butee
import { readFileSync } from 'node:fs'
import * as THREE from 'three'

// hors navigateur : rien à dessiner
const blank = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => blank }) }
globalThis.self ??= globalThis
const { readModules, takeFrom } = await import('#lib/cad/read')
const { buyTitles, buyTrouble } = await import('#lib/ui')
const { createSite } = await import('../src/site.ts')
const { createBoard } = await import('../src/board.ts')
const { sheetCount } = await import('../src/cut.ts')
const { RULES } = await import('../src/buys.ts')
const { header } = await import('../app/build.mjs')
const { CARD, DOUBLE, DOUBLED, EDGE, MARK, PANEL, railHoles, REST, STOP, STOP_AXES, STOP_PLACES, stopArm, stopBoxes, stopLength, stopPlaces, stopPlates, stopRange, WOOD } = await import('../src/sizes.ts')

const at = (path) => new URL(path, import.meta.url)
const read = (path) => readFileSync(at(path), 'utf8').replaceAll('\r\n', '\n')
let bad = 0
const check = (name, wrong) => {
  const list = [...new Set(wrong)]
  if (list.length) bad++
  console.log(list.length ? `ECHEC ${name} : ${list.slice(0, 8).join(' ; ')}` : `ok    ${name}`)
}
const near = (a, b) => Math.abs(a - b) < 0.01
const boxes = stopBoxes()
const block = STOP.rail.apart / 2 + STOP.rail.block / 2

// ---- blocs : rien ne se touche, dans toute la course
{
  const wrong = []
  const [still, arm] = [boxes.filter((b) => !b.arm), boxes.filter((b) => b.arm)]
  const hit = (a, b) => [0, 1, 2].every((i) => Math.min(a.to[i], b.to[i]) - Math.max(a.from[i], b.from[i]) > 0.01)
  const coupler = { name: 'Accouplement', from: [STOP.coupler[0], -84.5, 33.5], to: [STOP.coupler[1], -65.5, 52.5] }
  for (const list of [[...still, coupler], arm]) list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a, b) && wrong.push(`${a.name} dans ${b.name}`)))
  for (let u = STOP.travel[0]; u <= STOP.travel[1]; u++) for (const a of arm) for (const b of [...still, coupler]) if (!/^Patin/.test(a.name) && hit({ from: [a.from[0] + u, a.from[1], a.from[2]], to: [a.to[0] + u, a.to[1], a.to[2]] }, b)) wrong.push(`${a.name} dans ${b.name}`)
  if (STOP.travel[0] - block < STOP.rail.from || STOP.travel[1] + block > STOP.rail.from + STOP.rail.long) wrong.push('patin hors du rail')
  const limit = boxes.find((b) => b.name === 'Contact de départ')
  if (Math.abs(STOP.home - block - limit.to[0]) > 1) wrong.push('contact de départ jamais touché')
  // le téléphone, même grand : le bras passe derrière lui, et il ne bascule pas par-dessus les joues
  const slope = Math.atan(REST.lean / REST.tall)
  const arms = Math.max(...arm.filter((b) => b.to[1] > -46).map((b) => b.to[2]))
  const [tall, thick] = [175 * Math.cos(slope), REST.phone[2]]
  if (REST.foot - tall * Math.tan(slope) < arms + 3) wrong.push('le bras touche le téléphone')
  if (REST.tall / Math.cos(slope) < 175 / 2 - 0.01) wrong.push('le téléphone bascule derrière')
  if (REST.lip.z - REST.foot < thick / Math.cos(slope) + 2) wrong.push('le téléphone ne rentre pas devant le rebord')
  check('mouvement : rien ne se touche, dans toute la course', wrong)
}
// ---- changer de place : molette dévissée, l'outil sort par devant sans rien accrocher, et les noms restent lisibles
{
  const wrong = []
  // seuls les tourillons entrent dans le renfort, droit devant eux, et leurs bagues y tiennent
  for (const b of boxes) if (b.from[2] < 0 && b.from[1] < 0) wrong.push(`${b.name} accroche la table`)
  const { pin, knob } = STOP
  for (const [r, y] of [[pin.bush / 2 + 3, pin.y], [knob.wide / 2 + 3, knob.y]]) if (y + r > -PANEL || y - r < -PANEL - EDGE.high) wrong.push('bague ou écrou trop près d’un bord du renfort')
  if (pin.long - pin.out !== DOUBLE || pin.out > EDGE.thick / 2) wrong.push('tourillon trop long ou trop court')
  // la molette : sa tige prend presque tout l'insert, sans toucher le fond du trou
  const deep = knob.long - 1.6 - DOUBLE
  if (deep < 12 || deep > knob.deep - 2) wrong.push(`molette : sa vis entre de ${deep} mm`)
  if (Math.min(...pin.at.map((u) => Math.abs(u - knob.at))) < (pin.bush + knob.wide) / 2 + 5) wrong.push('insert trop près d’une bague')
  if (STOP.travel[0] - STOP.half < MARK.x + 45) wrong.push('le bras passe sur les noms')
  check('changer de place : il sort par devant, et le bras ne cache pas les noms', wrong)
}
// ---- longueurs : aller et retour, et aucun trou dans la plage
{
  const wrong = []
  for (const s of STOP_PLACES) for (const n of stopRange(s)) if (!near(stopLength(s, stopArm(s, n)), n)) wrong.push(`${s.id} : longueur fausse`)
  const all = STOP_PLACES.map(stopRange)
  for (let n = Math.ceil(Math.min(...all.map((v) => v[0]))); n < Math.max(...all.map((v) => v[1])); n++) if (!stopPlaces(n).length) wrong.push(`${n} mm impossible`)
  if (stopPlaces(NaN).length || stopPlaces(100).length || stopPlaces(5000).length) wrong.push('longueur absurde acceptée')
  check('longueurs : chaque millimètre a sa place', wrong)
}
// ---- couches : tenons, trous et logements ne se marchent pas dessus, et chaque trou reste dans sa pièce
const inRing = (ring, x, y) => ring.reduce((n, [a, b], i) => { const [c, d] = ring[(i + 1) % ring.length]; return (b > y) !== (d > y) && x < ((c - a) * (y - b)) / (d - b) + a ? !n : n }, false)
const plates = stopPlates()
const solid = (p, v, skin = 0) => {
  const [x, y] = STOP_AXES[p.axis].map((k) => v[k])
  return v[p.axis] > p.at + skin && v[p.axis] < p.at + WOOD - skin && inRing(p.outer, x, y) && !p.holes.some((h) => inRing(h, x, y))
}
{
  const wrong = []
  const span = (ring) => [0, 1].map((k) => [Math.min(...ring.map((q) => q[k])), Math.max(...ring.map((q) => q[k]))])
  for (const p of plates) {
    const [[a, b], [c, d]] = span(p.outer)
    if (Math.max(b - a, d - c) > 390 || Math.min(b - a, d - c) > 310) wrong.push(`${p.part}, trop grande pour la machine`)
    for (const h of p.holes) if (h.some(([x, y]) => !inRing(p.outer, x, y)) && !/^Plaque/.test(p.part)) wrong.push(`${p.part}, trou hors de la pièce`)
    p.holes.forEach((h, i) => p.holes.slice(i + 1).forEach((g) => { const [s, t] = [span(h), span(g)]; if ([0, 1].every((k) => Math.min(s[k][1], t[k][1]) - Math.max(s[k][0], t[k][0]) > -0.6)) wrong.push(`${p.part}, trous trop près`) }))
    const card = p.part.startsWith('Boîte')
    for (let x = a + 1.3; x < b; x += 2.3) for (let y = c + 1.1; y < d; y += 2.3) {
      const v = [0, 0, 0]
      v[p.axis] = p.at + WOOD / 2
      v[STOP_AXES[p.axis][0]] = x
      v[STOP_AXES[p.axis][1]] = y
      if (!solid(p, v)) continue
      for (const q of plates) if (q !== p && q.arm === p.arm && solid(q, v)) wrong.push(`${p.part} dans ${q.part}`)
      for (const q of boxes) if (!q.wood && !(card && q.name === 'Boîte de la carte') && !(q.name === 'Support du contact' && p.part.includes('côté moteur')) && !!q.arm === p.arm && [0, 1, 2].every((i) => v[i] > q.from[i] + 0.1 && v[i] < q.to[i] - 0.1)) wrong.push(`${p.part} dans ${q.name}`)
    }
    if (!card && !boxes.some((q) => q.name === p.part || (q.name === 'Support du contact' && p.part.includes('côté moteur')))) wrong.push(`${p.part} sans bloc`)
  }
  for (const q of boxes.filter((b) => b.wood)) if (plates.filter((p) => p.part === q.name).length !== (q.name === 'Plaque' ? 4 : q.name === 'Petite planche' ? 0 : DOUBLED.includes(q.name) ? 2 : 1)) wrong.push(`${q.name} : mauvais nombre de planches`)
  check(`bois : ${plates.length} découpes de 10 mm, emboîtées sans se mordre`, wrong)
}
// ---- les pièces du commerce, point par point : aucune dans le bois
const glb = readFileSync(at('../../lib/cad/modules.glb'))
const site = createSite(takeFrom(await readModules(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength))))
{
  const wrong = []
  const v = new THREE.Vector3()
  site.pose(STOP_PLACES[0], 0)
  site.group.updateMatrixWorld(true)
  for (const m of site.meshes) {
    const { part, unit } = m.userData
    if (['corps', 'bras', 'boite', 'petite', 'places', 'noms', 'bois', 'table', 'scie'].includes(part.id)) continue
    const p = m.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)
      const q = [v.x - STOP_PLACES[0].x, v.y, v.z]
      const into = plates.find((w) => solid(w, q, 0.35) && solid(w, [q[0] + (w.axis !== 0) * 0.35, q[1] + (w.axis !== 1) * 0.35, q[2]], 0.35) && solid(w, [q[0] - (w.axis !== 0) * 0.35, q[1] - (w.axis !== 1) * 0.35, q[2]], 0.35))
      if (into) wrong.push(`${unit.label} dans ${into.part}`)
    }
  }
  // la planche d'exemple touche la joue, à chaque place
  for (const s of STOP_PLACES) {
    site.pose(s, 50)
    site.group.updateMatrixWorld(true)
    const edge = (label) => site.meshes.filter((m) => m.userData.unit.label.startsWith(label)).reduce((b, m) => b.union(new THREE.Box3().setFromObject(m, true)), new THREE.Box3())
    if (Math.abs(edge('Planche d’exemple').min.x - edge('Bras, joue droite').max.x) > 0.1) wrong.push(`${s.id} : la planche ne touche pas la joue`)
  }
  check(`3D : ${site.meshes.length} morceaux, aucune pièce du commerce dans le bois`, wrong)
}
// ---- programme : mêmes cotes, même page, mêmes réponses que la carte simulée
const cpp = read('../firmware/src/main.cpp')
{
  const wrong = []
  const text = read('../firmware/src/places.h')
  const num = (name) => Number(text.match(new RegExp(`\\b${name} = (-?[\\d.]+)`))?.[1])
  if ([...text.matchAll(/\{"(G\d+)", (-?\d+)\}/g)].map(([, id, x]) => `${id} ${x}`).join() !== STOP_PLACES.map((s) => `${s.id} ${s.x}`).join()) wrong.push('places.h, autres places')
  if ([['TRAVEL_MIN', STOP.travel[0]], ['TRAVEL_MAX', STOP.travel[1]], ['HOME', STOP.home], ['HALF', STOP.half], ['KERF', STOP.kerf]].some(([name, v]) => num(name) !== v)) wrong.push('places.h, autres cotes')
  if (read('../firmware/src/page.h') !== header()) wrong.push('page.h : lance npm run app:butee')
  for (const [, said] of read('../src/board.ts').matchAll(/'([A-ZÀ-Ý][^']*[.])'/g)) if (said !== 'Adresse inconnue.' && !cpp.includes(said)) wrong.push(`« ${said} » n’est pas dit par le programme`)
  if (/rfid|mfrc/i.test(cpp + read('../firmware/platformio.ini'))) wrong.push('un lecteur de puce est revenu')
  if (/STOP_BUTTON/.test(cpp)) wrong.push('un bouton Stop est revenu')
  if (/password\s*=\s*"[^"]/.test(cpp)) wrong.push('un mot de passe dans le code')
  check('programme : mêmes cotes, même page, mêmes réponses', wrong)
}
// ---- carte simulée : ce qu'elle refuse, et où elle s'arrête
{
  const wrong = []
  const board = createBoard()
  const ask = async (url, method = 'POST') => { const r = await board.request(url, method); return { ok: r.ok, text: await r.text() } }
  const state = async (mm = '') => JSON.parse((await ask(`/state?mm=${mm}`, 'GET')).text)
  const run = () => { for (let i = 0; board.moving() && i < 20000; i++) board.tick(0.05) }
  board.put(STOP_PLACES[0])
  if ((await ask('/go?mm=600')).ok) wrong.push('bouge sans savoir sa place')
  if ((await ask('/go?mm=600&place=G99')).ok) wrong.push('place inventée acceptée')
  if ((await ask('/go?mm=2000&place=G1')).ok) wrong.push('longueur d’une autre place acceptée')
  if ((await ask('/cal?mm=600')).ok) wrong.push('étalonné avant de savoir où est le bras')
  if (board.moving()) wrong.push('bouge après un refus')
  // un seul appui : départ, puis longueur
  if (!(await ask('/go?mm=600&place=G1')).ok || (await state()).place !== 'G1') wrong.push('place dite, pas retenue')
  if ((await ask('/go?mm=610&place=G1')).ok) wrong.push('deuxième ordre accepté en route')
  if (board.put(STOP_PLACES[1])) wrong.push('enlevée pendant qu’elle bouge')
  run()
  if (!(await state()).homed || !(await state()).ready || !near((await state()).length, 600)) wrong.push('un seul appui ne suffit pas')
  if ((await state(2000)).ask[0] !== stopPlaces(2000)[0].id) wrong.push('indique une mauvaise place')
  if (board.right() !== false) wrong.push('mauvaise place pas signalée')
  await state(600)
  if (board.right() !== true) wrong.push('bonne place pas signalée')
  if (!(await ask('/go?mm=650&place=G1')).ok) wrong.push('refuse une bonne longueur')
  board.tick(1)
  await ask('/stop')
  const half = await state()
  if (half.moving || half.ready || half.error !== 'Arrêté.') wrong.push('STOP n’arrête pas')
  await ask('/go?mm=600&place=G1')
  run()
  const end = await state()
  if (!end.ready || !near(end.length, 600)) wrong.push(`s’arrête à ${end.length} au lieu de 600`)
  await ask('/cal?mm=601.5')
  await ask('/go?mm=600&place=G1')
  run()
  if (!near(stopLength(STOP_PLACES[0], board.arm()), 598.5)) wrong.push('étalonnage oublié')
  await ask('/go?mm=900&place=G2')
  if ((await state()).ready) wrong.push('prête alors qu’elle bouge')
  check('carte simulée : refuse, arrête, tombe juste, garde la mesure', wrong)
}
// ---- textes et achats
{
  const wrong = []
  const docs = Object.fromEntries(['utilisation', 'fabrication', 'cablage', 'achats', 'a-faire'].map((n) => [n, read(`../docs/${n}.md`)]))
  const must = { utilisation: ['pas essayée', 'Jamais le bras en mouvement quand la lame tourne', 'reste libre', 'Coupe droite seulement', 'Dis toujours la vraie place'], fabrication: ['aucun 230 V', `${railHoles().length} vis`], cablage: ['arrêt d’urgence', 'Jamais débrancher', 'Jamais de 5 V', 'TTL', 'pas été essayé'] }
  for (const [name, list] of Object.entries(must)) for (const t of list) if (!docs[name].includes(t)) wrong.push(`${name} : « ${t} » absent`)
  if (!docs.achats.includes(`${Math.ceil(sheetCount() / 4)} planche`) || !docs.fabrication.includes(`${sheetCount()} feuilles`)) wrong.push(`bois : ${sheetCount()} feuilles, ${Math.ceil(sheetCount() / 4)} planches, pas écrit`)
  for (const pin of [...cpp.matchAll(/\b(?:DATA|CLOCK|LATCH|LIMIT) = (\d+)/g)].map((m) => m[1])) if (!docs.cablage.includes(`\`${pin}\``)) wrong.push(`câblage : broche ${pin} absente`)
  const pieces = site.meshes.map((m) => ({ part: m.userData.part.id, label: m.userData.unit.label }))
  wrong.push(...buyTrouble(RULES, buyTitles(docs.achats), pieces.filter((p) => !['corps', 'bras', 'boite', 'table', 'bois', 'scie'].includes(p.part))))
  check('textes : dangers gardés, broches, et chaque pièce mène à son achat', wrong)
}
if (bad) process.exit(1)
