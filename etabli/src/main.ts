import { loadModules, takeFrom } from '#lib/cad'
import { buyCard, createHidden, createPartsList, markdown as html, measureButton, onParts, query as $, showLine, watchTrouble } from '#lib/ui'
import todo from '../docs/a-faire.md?raw'
import building from '../docs/construire.md?raw'
import purchases from '../docs/achats.md?raw'
import theory from '../docs/calculs.md?raw'
import cutting from '../docs/decoupe.md?raw'
import templates from '../docs/gabarits.md?raw'
import swapping from '../docs/machines.md?raw'
import { binTable } from './calc/organizer.ts'
import { PROP } from './calc/layout.ts'
import { CUT_STEPS } from './calc/guide.ts'
import { TRIALS } from './calc/props.ts'
import { buyLink, buysOf, isExample, isOwned } from './calc/buys.ts'
import { layout, START } from './calc/layout.ts'
import { machines, type MachineId } from './calc/machines.ts'
import { battenTable, cutTable, guessTable, hardwareTable, measuredTable, rackLevelTable, rackLoadTable, rackSizeTable, summary } from './calc/summary.ts'
import { jigTable, poseTable } from './calc/templates.ts'
import { isPort, type Duct, type Hand } from './calc/hoses.ts'
import { shopping, shoppingTable } from './calc/shopping.ts'
import parts from '../docs/pieces.md?raw'
import storing from '../docs/range-bois.md?raw'
import { toolTable } from './calc/tools.ts'
import { PARTS, type Choice, type Part, type Unit } from './machine.ts'
import { cutsPage } from './cuts-page.ts'
import { createRouterTable } from './router.ts'
import { STOP_PLACES, stopArm, stopPlaces, stopTable, type StopPlace } from '#butee/sizes'
import { createScene } from './scene.ts'
import { WORKS, type Work } from './work.ts'

watchTrouble($('#view'))
/** Chaque machine a sa place, à la demande de l'utilisateur ; la scie et la raboteuse partagent celle du centre. Dans l'ordre : centre, droite, gauche. */
const picked: Choice = ['scie', 'affleureuse', 'perceuse']
const modules = await loadModules().catch((err: unknown) => {
  $('#status').textContent = 'Les modules de l’affleureuse n’ont pas pu être chargés (lib/cad/modules.glb).'
  throw err
})
const scene = createScene($('#view'), START, [...picked], createRouterTable(takeFrom(modules)))
$('#status').hidden = true

const paragraph = (text: string, className = '') => {
  const p = document.createElement('p')
  p.textContent = text
  p.className = className
  return p
}
const press = (id: string, apply: (on: boolean) => void) => {
  const b = $(id)
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true'
    b.setAttribute('aria-pressed', String(on))
    apply(on)
  })
}
press('#sizes', scene.showSizes)
press('#names', scene.showNames)
measureButton($('#measure'), $('#measured'), scene.measure)
// ---- laser et CNC : rangés sous la table du bout ; elle n'a la place que pour un des deux ----
const stores = ['#laser', '#cnc'].map((id) => $(id))
const stowed = (b: HTMLElement) => b.getAttribute('aria-pressed') === 'true'
stores.forEach((b, i) => b.addEventListener('click', () => {
  b.setAttribute('aria-pressed', String(!stowed(b)))
  if (!stowed(b)) stores[1 - i].setAttribute('aria-pressed', 'true')
  scene.stow({ laser: stowed(stores[0]), mill: stowed(stores[1]) })
}))
press('#bins', scene.slideBins)
press('#drawers', scene.openDrawers)
press('#tub', scene.pullTub)
press('#crate', scene.openCrate)
press('#guide', scene.alignGuide)
const sucks = [...document.querySelectorAll<HTMLButtonElement>('#suck button[value]')]
const hand = document.querySelector<HTMLButtonElement>('#hand')!
const suck = (on: Duct) => {
  sucks.forEach((q) => q.setAttribute('aria-pressed', String(q.value === on)))
  scene.suck(on)
}
const atDrill = document.querySelector<HTMLButtonElement>('#hand-drill')!
/** Le tuyau à main ne va que sur une des deux arrivées : sur une machine, il se range. Dans sa boîte, à la perceuse, il vient de celle de gauche. */
const showHand = (on: Hand) => {
  hand.setAttribute('aria-pressed', String(on === 'table'))
  atDrill.setAttribute('aria-pressed', String(on === 'drill'))
  scene.showHand(on)
}
for (const b of sucks) b.addEventListener('click', () => {
  if (!isPort(b.value as Duct) || (b.value === 'right' && atDrill.getAttribute('aria-pressed') === 'true')) showHand(false)
  suck(b.value as Duct)
})
hand.addEventListener('click', () => {
  const on = hand.getAttribute('aria-pressed') !== 'true'
  if (on && !sucks.some((q) => q.getAttribute('aria-pressed') === 'true' && isPort(q.value as Duct))) suck('left')
  showHand(on && 'table')
})
atDrill.addEventListener('click', () => {
  const on = atDrill.getAttribute('aria-pressed') !== 'true'
  if (on) suck('left')
  showHand(on && 'drill')
})

// ---- machines ----
/** Le centre seulement : la perceuse et l'affleureuse restent toujours en place, à la demande de l'utilisateur. */
const BUTTONS: [id: MachineId, label: string][] = [['scie', 'Scie'], ['raboteuse', 'Dégauchisseuse']]
/** La coupe en biais, lancée ou arrêtée par son bouton, à la demande de l'utilisateur. */
const runCut = $<HTMLButtonElement>('#run-cut')
const setCut = (on: boolean) => {
  runCut.setAttribute('aria-pressed', String(on))
  runCut.textContent = on ? 'Arrêter' : 'Lancer'
  scene.runCut(on, (index) => {
    if (index === CUT_STEPS.length) return setCut(false)
    const title = document.createElement('strong')
    title.textContent = `Étape ${index + 1} sur ${CUT_STEPS.length}`
    $('#card').replaceChildren(title, paragraph(CUT_STEPS[index].text), paragraph('Démonstration, pas essayée en vrai.', 'hint'))
  })
}
/** Liste des animations, à la demande de l'utilisateur. */
const works = $<HTMLSelectElement>('#works')
works.append(...Object.entries(WORKS).map(([id, { label }]) => new Option(label, id)))
/** Rien ne bouge tant qu'elle n'est pas lancée, à la demande de l'utilisateur : le bois est seulement posé. */
const run = $<HTMLButtonElement>('#run')
const setRun = (on: boolean) => {
  if (on) setCut(false)
  run.setAttribute('aria-pressed', String(on))
  run.textContent = on ? 'Arrêter' : 'Lancer'
  scene.run(on)
}
run.addEventListener('click', () => setRun(run.getAttribute('aria-pressed') !== 'true'))
/** Une seule animation à la fois ; elle s'arrête si sa machine s'en va. */
const setWork = (on: Work | null) => {
  if (on) setCut(false)
  works.value = on ?? ''
  run.disabled = !on
  scene.work(on)
  setRun(false)
}
const refresh = () => {
  const busy = works.value as Work | ''
  if (busy && picked[WORKS[busy].bay] !== WORKS[busy].machine) setWork(null)
  document.querySelectorAll<HTMLButtonElement>('#machines button').forEach((b) => b.setAttribute('aria-pressed', String(picked.includes(b.value as MachineId))))
  // la dégauchisseuse prend le tuyau de la scie
  sucks.find((b) => b.value === 'saw')!.textContent = picked[0] === 'raboteuse' ? 'Dégauchisseuse' : 'Scie'
  scene.change([...picked])
}
$('#machines').append(
  ...BUTTONS.map(([id, label]) => {
    const { bay, label: name } = machines().find((m) => m.id === id)!
    const b = document.createElement('button')
    Object.assign(b, { type: 'button', value: id, textContent: label, title: name })
    // au centre, l'une chasse l'autre ; un deuxième clic vide la place
    b.addEventListener('click', () => {
      picked[bay] = picked[bay] === id ? null : id
      refresh()
    })
    return b
  }),
)
refresh()
works.addEventListener('change', () => {
  const what = works.value as Work | ''
  if (!what) return setWork(null)
  const { machine, bay, label, info } = WORKS[what]
  if (picked[bay] !== machine) {
    // la machine d'avant s'en va : son animation s'arrête d'abord
    setWork(null)
    picked[bay] = machine
    refresh()
  }
  setWork(what)
  const title = document.createElement('strong')
  title.textContent = label
  $('#card').replaceChildren(title, ...info.map((text) => paragraph(text)))
})

// ---- pièces ----
const tip = $('#tip')
const hint = [...$('#card').childNodes]
const hidden = createHidden<Unit>({ box: $('#hidden'), label: (u) => u.label, show: scene.showUnit })
const hide = (u: Unit) => {
  hidden.hide(u)
  scene.unlight()
  tip.hidden = true
  $('#card').replaceChildren(...hint.map((n) => n.cloneNode(true)))
}
const products = shopping(layout(START))
/** Où acheter la pièce : un lien par ligne de la page « Achats ». */
const buysCard = (id: string, labels: string[]) => {
  const links = buysOf(products, id, labels).map((b) => ({ href: `#${buyLink(b)}`, text: b.name }))
  // la table d'affleureuse a sa propre liste
  if (!links.length && id === 'affleureuse') links.push({ href: '../affleureuse/#achats', text: 'Liste de la table d’affleureuse' })
  return buyCard(links, isExample(id) ? 'Rien à acheter : c’est un exemple.' : isOwned(id) ? 'Pas dans la liste d’achats : tu l’as déjà.' : 'Pas dans la liste d’achats.')
}
const showPart = (id: string, unit?: Unit) => {
  const p = PARTS.find((q) => q.id === id)
  if (!p) return
  const title = document.createElement('strong')
  title.textContent = unit?.label ?? p.label
  const off = document.createElement('button')
  off.type = 'button'
  off.textContent = 'Cacher'
  off.addEventListener('click', () => unit && hide(unit))
  $('#card').replaceChildren(title, paragraph(unit?.info ?? p.info), buysCard(id, unit ? [unit.label] : scene.labelsOf(id)), ...(unit ? [off] : []))
}
const GROUPS: Part['group'][] = ['Tables', 'Fond', 'Châssis', 'Places', 'Machines', 'Range-bois', 'Mur du fond', 'Gabarits']
/** Gabarits et traits : un seul bouton, à la demande de l'utilisateur. */
const JIG_PARTS = ['gabarits', 'traits']
/** Range-bois : caché au départ, à la demande de l'utilisateur ; un bouton pour tout, un pour le bois d'exemple. Ce qui est au mur du fond n'en fait pas partie : il reste, à sa demande. */
const RACK_PARTS = PARTS.filter((p) => p.group === 'Range-bois').map((p) => p.id)
const rackBoxes = () => RACK_PARTS.map((id) => $<HTMLInputElement>(`#list input[value="${id}"]`))
const jigBoxes = () => JIG_PARTS.map((id) => $<HTMLInputElement>(`#list input[value="${id}"]`))
createPartsList({
  host: $('#list'),
  groups: GROUPS.map((title) => ({ title, items: PARTS.filter((p) => p.group === title) })),
  show: (id, on) => {
    scene.showPart(id, on)
    // chevron d'appui et rallonge à butée : jamais les deux, à la demande de l'utilisateur
    // ni avec le cale-tige : pas assez de petits serre-joints
    for (const other of { appui: ['rallonge', 'cale-tige'], rallonge: ['appui', 'butée-auto'], 'cale-tige': ['appui', 'butée-auto'], 'butée-auto': ['rallonge', 'cale-tige'] }[id] ?? []) {
      const rival = on ? document.querySelector<HTMLInputElement>(`#list input[value="${other}"]`) : null
      if (rival?.checked) rival.click()
    }
    if (id === 'cale-tige') $('#rod-vise').setAttribute('aria-pressed', String(on))
    if (id === 'brides') $('#drill-clamps').setAttribute('aria-pressed', String(on))
    if (id === 'butée-auto') {
      $('#auto-stop').setAttribute('aria-pressed', String(on))
      $('#stop-run').hidden = !on
    }
    if (id === 'rallonge') $('#arm').setAttribute('aria-pressed', String(on))
    if (id === 'appui') {
      $('#prop').setAttribute('aria-pressed', String(on))
      if (!on) setCut(false)
    }
    if (id === 'homme') $('#person').setAttribute('aria-pressed', String(on))
    if (id === 'plateaux') $('#tops').setAttribute('aria-pressed', String(on))
    if (id === 'range-bois') $('#wood-stock').setAttribute('aria-pressed', String(on))
    if (RACK_PARTS.includes(id)) $('#wood-rack').setAttribute('aria-pressed', String(rackBoxes().some((b) => b.checked)))
    if (JIG_PARTS.includes(id)) $('#jigs').setAttribute('aria-pressed', String(jigBoxes().some((b) => b.checked)))
  },
  onView: (id) => {
    const spot = scene.visit(id)
    showPart(id)
    if (!spot) $('#card').append(paragraph('Pas dans la vue en ce moment : choisis la machine plus haut.', 'hint'))
    else if (spot.total > 1) $('#card').append(paragraph(`Endroit ${spot.index + 1} sur ${spot.total} : reclique « Voir » pour le suivant.`, 'hint'))
  },
})
$('#tops').addEventListener('click', () => $<HTMLInputElement>('#list input[value="plateaux"]').click())
const showJigs = (on: boolean) => jigBoxes().forEach((b) => b.checked !== on && b.click())
$('#jigs').addEventListener('click', () => showJigs($('#jigs').getAttribute('aria-pressed') !== 'true'))
showJigs(false)
const showRack = (on: boolean) => rackBoxes().forEach((b) => b.checked !== on && b.click())
$('#wood-rack').addEventListener('click', () => {
  const on = $('#wood-rack').getAttribute('aria-pressed') !== 'true'
  showRack(on)
  scene.face(on)
})
$('#wood-stock').addEventListener('click', () => {
  if ($('#wood-rack').getAttribute('aria-pressed') === 'true') return $<HTMLInputElement>('#list input[value="range-bois"]').click()
  showRack(true)
  scene.face(true)
})
showRack(false)
// la rallonge à butée est cachée au départ, à la demande de l'utilisateur
const arm = $<HTMLInputElement>('#list input[value="rallonge"]')
$('#arm').addEventListener('click', () => arm.click())
if (arm.checked) arm.click()
// le chevron d'appui aussi est caché au départ, à la demande de l'utilisateur : rangé à sa place
const prop = $<HTMLInputElement>('#list input[value="appui"]')
$('#prop').addEventListener('click', () => prop.click())
if (prop.checked) prop.click()
/** Coupes d'exemple à la scie circulaire, à la demande de l'utilisateur ; en choisir une montre le chevron d'appui. */
const cuts = $<HTMLSelectElement>('#cuts')
cuts.append(...TRIALS.map(({ wide, turn, at }, i) => new Option(`${wide / 10} de large, ${Math.abs(turn)}° ${turn > 0 ? 'vers la droite' : 'vers la gauche'}, à ${at / 10} cm`, String(i))))
/** Le chevron d'appui est caché par l'autre animation, ou par son bouton : il revient. */
const showProp = () => {
  if (works.value) setWork(null)
  const shown = $<HTMLInputElement>('#list input[value="appui"]')
  if (!shown.checked) shown.click()
}
runCut.addEventListener('click', () => {
  const on = runCut.getAttribute('aria-pressed') !== 'true'
  if (on) showProp()
  setCut(on)
})
cuts.addEventListener('change', () => {
  setCut(false)
  showProp()
  scene.tryCut(Number(cuts.value))
  const { riser } = TRIALS[Number(cuts.value)]
  $('#card').replaceChildren(paragraph(`Distance : du bord de la table au milieu du trait. Ici, le premier rehausseur est à ${riser / 10} cm du bord, le deuxième à ${PROP.risers[1] / 10}. Contrôlé dans le dessin seulement, pas essayé.`))
})
// le cale-tige aussi
const vise = $<HTMLInputElement>('#list input[value="cale-tige"]')
$('#rod-vise').addEventListener('click', () => {
  if (!vise.checked && works.value) setWork(null)
  vise.click()
})
if (vise.checked) vise.click()
// les brides de la perceuse aussi
const clamps = $<HTMLInputElement>('#list input[value="brides"]')
$('#drill-clamps').addEventListener('click', () => {
  if (!clamps.checked && works.value) setWork(null)
  clamps.click()
})
if (clamps.checked) clamps.click()
// la butée automatique aussi ; son bouton ouvre ses réglages, avec les mêmes calculs que sa future carte
const auto = $<HTMLInputElement>('#list input[value="butée-auto"]')
$('#auto-stop').addEventListener('click', () => {
  if (!auto.checked && works.value) setWork(null)
  auto.click()
})
if (auto.checked) auto.click()
const stopLong = $<HTMLInputElement>('#stop-length')
let stopAt: { place: StopPlace; u: number } = { place: STOP_PLACES[0], u: 0 }
let stopFrame = 0
const setStop = () => {
  const places = stopPlaces(stopLong.valueAsNumber)
  const place = places[0]
  $('#stop-say').textContent = place ? `Place ${places.map((p) => p.id).join(' ou ')}. Ici, à la ${place.id}.` : 'Aucune place pour cette longueur.'
  if (!place) return
  cancelAnimationFrame(stopFrame)
  const [from, to] = [place === stopAt.place ? stopAt.u : 0, stopArm(place, stopLong.valueAsNumber)]
  const begun = performance.now()
  const long = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1500
  const move = (now: number) => {
    const t = Math.min(1, Math.max(0, now - begun) / long)
    stopAt = { place, u: from + (to - from) * t * t * (3 - 2 * t) }
    scene.stop(place, stopAt.u)
    if (t < 1) stopFrame = requestAnimationFrame(move)
  }
  stopFrame = requestAnimationFrame(move)
}
stopLong.addEventListener('change', setStop)
setStop()
// l'homme est caché au départ, à la demande de l'utilisateur
const man = $<HTMLInputElement>('#list input[value="homme"]')
$('#person').addEventListener('click', () => man.click())
if (man.checked) man.click()
onParts(scene.canvas, { tip, pick: scene.pick, name: (hit) => hit.unit.label, onClick: ({ part, unit }, button) => {
  if (button === 2) return hide(unit)
  scene.light(unit)
  showPart(part.id, unit)
} })

// ---- pages ----
const fill = (text: string) => {
  const l = layout(START)
  const tables: Record<string, () => string> = { rangement: toolTable, tiroir: binTable, achats: () => shoppingTable(l), pieces: () => cutTable(l), quincaillerie: () => hardwareTable(l), mesures: () => summary(l), caissons: battenTable, 'butee-auto': stopTable, 'range-niveaux': rackLevelTable, 'range-mesures': () => rackSizeTable(l), 'range-charges': () => rackLoadTable(l), 'au-pif': guessTable, 'mesures-rapides': measuredTable, 'gabarits-liste': () => jigTable(l), poses: () => poseTable(l) }
  return html(text.replace(/<!-- ([\w-]+) -->/g, (all, name: string) => tables[name]?.() ?? all))
}
const DOCS: Record<string, string> = { 'a-faire': todo, construire: building, machines: swapping, achats: purchases, pieces: parts, decoupe: cutting, gabarits: templates, 'range-bois': storing, calculs: theory }
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['a-faire', 'À faire'], ['construire', 'Construire'], ['machines', 'Machines'], ['achats', 'Achats'], ['pieces', 'Pièces'], ['coupes', 'Calcul des coupes'], ['decoupe', 'Découpe'], ['gabarits', 'Gabarits'], ['range-bois', 'Range-bois'], ['calculs', 'Calculs']]
$('#tabs').append(
  ...TABS.map(([id, text]) => {
    const a = document.createElement('a')
    a.href = `#${id}`
    a.textContent = text
    return a
  }),
)
/** Étapes cochées de la page « Construire », gardées sur l'appareil, par le texte de l'étape : en ajouter une ne décale pas les autres. */
const keepTicks = (page: HTMLElement) => {
  const KEY = 'etabli-construire'
  let done = new Set<string>()
  try { done = new Set<string>(JSON.parse(localStorage.getItem(KEY) ?? '[]')) } catch { /* stockage coupé : les coches ne sont pas gardées */ }
  for (const box of page.querySelectorAll<HTMLInputElement>('li input[type="checkbox"]')) {
    const step = box.closest('li')!
    const text = step.textContent!.trim()
    box.disabled = false
    box.setAttribute('aria-label', text)
    box.checked = done.has(text)
    step.classList.add('step')
    box.addEventListener('change', () => {
      if (box.checked) done.add(text)
      else done.delete(text)
      try { localStorage.setItem(KEY, JSON.stringify([...done])) } catch { /* pareil */ }
    })
  }
}
const open = () => {
  const [page, item] = location.hash.slice(1).split('/')
  const id = TABS.find(([t]) => t === page)?.[0] ?? '3d'
  document.querySelectorAll('#tabs a').forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  const doc = DOCS[id]
  const cuts = id === 'coupes'
  $('#stage').hidden = Boolean(doc) || cuts
  $('#doc').hidden = !doc && !cuts
  if (cuts) return void $('#doc-text').replaceChildren(cutsPage())
  if (!doc) return
  $('#doc-text').innerHTML = fill(doc)
  if (id === 'construire') keepTicks($('#doc-text'))
  $('#doc').scrollTop = 0
  showLine($('#doc-text'), item)
}
addEventListener('hashchange', open)
open()
