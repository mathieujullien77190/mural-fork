import { loadModules, takeFrom } from '#lib/cad'
import { createHidden, createPartsList, download, markdown as html, nb, onParts, query as $, watchTrouble } from '#lib/ui'
import todo from '../docs/a-faire.md?raw'
import purchases from '../docs/achats.md?raw'
import theory from '../docs/calculs.md?raw'
import cutting from '../docs/decoupe.md?raw'
import swapping from '../docs/machines.md?raw'
import { boxesSvg } from './calc/boxes.ts'
import { layout, START } from './calc/layout.ts'
import { machines, type MachineId } from './calc/machines.ts'
import { battenTable, cutTable, hardwareTable, summary } from './calc/summary.ts'
import { isPort, type Duct } from './calc/hoses.ts'
import { shoppingTable } from './calc/shopping.ts'
import parts from '../docs/pieces.md?raw'
import { PARTS, type Choice, type Part, type Unit } from './machine.ts'
import { cutsPage } from './cuts-page.ts'
import type { Measure } from './measure.ts'
import { createRouterTable } from './router.ts'
import { createScene } from './scene.ts'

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
const measured = $('#measured')
const tell = (m: Measure | null) => {
  const title = document.createElement('strong')
  title.textContent = m ? `${nb(m.distance, 1)} mm` : 'Mesurer'
  const text = m
    ? `Largeur ${nb(m.width, 1)}, hauteur ${nb(m.height, 1)}, profondeur ${nb(m.depth, 1)} mm. Clique un autre coin pour recommencer.`
    : 'Clique un coin, puis un deuxième : le rond montre le coin accroché. Échap ou clic droit pour effacer. Tourner la vue marche toujours.'
  measured.replaceChildren(title, paragraph(text))
}
press('#measure', (on) => {
  measured.hidden = !on
  scene.measure(on, tell)
})
press('#pull', scene.pull)
press('#stored', scene.pullStored)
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
press('#guide', scene.alignGuide)
const sucks = [...document.querySelectorAll<HTMLButtonElement>('#suck button[value]')]
const hand = document.querySelector<HTMLButtonElement>('#hand')!
const suck = (on: Duct) => {
  sucks.forEach((q) => q.setAttribute('aria-pressed', String(q.value === on)))
  scene.suck(on)
}
/** Le tuyau à main ne va que sur une prise du fond : sur une machine, il se range. */
const showHand = (on: boolean) => {
  hand.setAttribute('aria-pressed', String(on))
  scene.showHand(on)
}
for (const b of sucks) b.addEventListener('click', () => {
  if (!isPort(b.value as Duct)) showHand(false)
  suck(b.value as Duct)
})
hand.addEventListener('click', () => {
  const on = hand.getAttribute('aria-pressed') !== 'true'
  if (on && !sucks.some((q) => q.getAttribute('aria-pressed') === 'true' && isPort(q.value as Duct))) suck('drill')
  showHand(on)
})

// ---- machines ----
/** Le centre seulement : la perceuse et l'affleureuse restent toujours en place, à la demande de l'utilisateur. */
const BUTTONS: [id: MachineId, label: string][] = [['scie', 'Scie'], ['raboteuse', 'Dégauchisseuse']]
const refresh = () => {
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

// ---- pièces ----
const tip = $('#tip')
const hint = [...$('#card').childNodes]
const hidden = createHidden<Unit>({ box: $('#hidden'), label: (u) => u.label, show: scene.showUnit })
const hide = (u: Unit) => {
  hidden.hide(u)
  tip.hidden = true
  $('#card').replaceChildren(...hint.map((n) => n.cloneNode(true)))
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
  $('#card').replaceChildren(title, paragraph(unit?.info ?? p.info), ...(unit ? [off] : []))
}
const GROUPS: Part['group'][] = ['Tables', 'Fond', 'Châssis', 'Places', 'Machines']
createPartsList({
  host: $('#list'),
  groups: GROUPS.map((title) => ({ title, items: PARTS.filter((p) => p.group === title) })),
  show: (id, on) => {
    scene.showPart(id, on)
    if (id === 'plateaux') $('#tops').setAttribute('aria-pressed', String(on))
  },
  onView: (id) => {
    const spot = scene.visit(id)
    showPart(id)
    if (!spot) $('#card').append(paragraph('Pas dans la vue en ce moment : choisis la machine plus haut, ou sors celle du centre.', 'hint'))
    else if (spot.total > 1) $('#card').append(paragraph(`Endroit ${spot.index + 1} sur ${spot.total} : reclique « Voir » pour le suivant.`, 'hint'))
  },
})
$('#tops').addEventListener('click', () => $<HTMLInputElement>('#list input[value="plateaux"]').click())
onParts(scene.canvas, { tip, pick: scene.pick, name: (hit) => hit.unit.label, onClick: ({ part, unit }, button) => (button === 2 ? hide(unit) : showPart(part.id, unit)) })

// ---- pages ----
const fill = (text: string) => {
  const l = layout(START)
  const tables: Record<string, () => string> = { achats: () => shoppingTable(l), pieces: () => cutTable(l), quincaillerie: () => hardwareTable(l), mesures: () => summary(l), boites: () => `<div class="laser-plan"><button type="button" id="boxes-plan">Télécharger le plan (SVG, échelle 1)</button>${boxesSvg()}</div>`, caissons: battenTable }
  return html(text.replace(/<!-- ([\w-]+) -->/g, (all, name: string) => tables[name]?.() ?? all))
}
const DOCS: Record<string, string> = { 'a-faire': todo, machines: swapping, achats: purchases, pieces: parts, decoupe: cutting, calculs: theory }
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['a-faire', 'À faire'], ['machines', 'Machines'], ['achats', 'Achats'], ['pieces', 'Pièces'], ['coupes', 'Calcul des coupes'], ['decoupe', 'Découpe'], ['calculs', 'Calculs']]
$('#tabs').append(
  ...TABS.map(([id, text]) => {
    const a = document.createElement('a')
    a.href = `#${id}`
    a.textContent = text
    return a
  }),
)
const open = () => {
  const id = TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? '3d'
  document.querySelectorAll('#tabs a').forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  const doc = DOCS[id]
  const cuts = id === 'coupes'
  $('#stage').hidden = Boolean(doc) || cuts
  $('#doc').hidden = !doc && !cuts
  if (cuts) return void $('#doc-text').replaceChildren(cutsPage())
  if (!doc) return
  $('#doc-text').innerHTML = fill(doc)
  $('#doc').scrollTop = 0
}
$('#doc-text').addEventListener('click', (e) => {
  if (e.target instanceof HTMLElement && e.target.id === 'boxes-plan') download('etabli-boites.svg', boxesSvg(), 'image/svg+xml')
})
addEventListener('hashchange', open)
open()
