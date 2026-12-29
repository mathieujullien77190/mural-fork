import { createHidden, createPartsList, markdown as html, nb, onParts, query as $, watchTrouble } from '#lib/ui'
import todo from '../docs/a-faire.md?raw'
import purchases from '../docs/achats.md?raw'
import theory from '../docs/calculs.md?raw'
import cutting from '../docs/decoupe.md?raw'
import swapping from '../docs/machines.md?raw'
import { layout, START } from './calc/layout.ts'
import { machines, type MachineId } from './calc/machines.ts'
import { barTable, battenTable, cutTable, hardwareTable, mdfTable, plateTable, stripTable, summary } from './calc/summary.ts'
import { PARTS, type Choice, type Part, type Unit } from './machine.ts'
import { cutsPage } from './cuts-page.ts'
import type { Measure } from './measure.ts'
import { createScene, type View } from './scene.ts'

watchTrouble($('#view'))
const ALL = machines()
/** Au départ, la scie et deux planches pleines, à la demande de l'utilisateur ; les machines se choisissent dans les listes. */
const picked: { centre: MachineId | null; droite: MachineId | null; gauche: MachineId | null } = { centre: 'scie', droite: 'planche', gauche: 'planche' }
const choice = (): Choice => [picked.centre, picked.droite, picked.gauche]
const scene = createScene($('#view'), START, choice())
$('#status').hidden = true

const paragraph = (text: string, className = '') => {
  const p = document.createElement('p')
  p.textContent = text
  p.className = className
  return p
}
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => scene.aim(b.dataset.view as View)))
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
press('#bins', scene.slideBins)
press('#drawers', scene.openDrawers)

// ---- machines ----
const boxes = $<HTMLButtonElement>('#boxes')
let out = false
const slideBoxes = (on: boolean) => {
  out = on
  boxes.textContent = out ? 'Rentrer les blocs vides' : 'Sortir les blocs vides'
  scene.slideBoxes(out)
}
boxes.addEventListener('click', () => slideBoxes(!out))
const refresh = () => {
  boxes.disabled = !choice().includes('planche')
  if (boxes.disabled) slideBoxes(false)
  scene.change(choice())
}
const PLACES = ['gauche', 'centre', 'droite'] as const
for (const where of PLACES) {
  const select = $<HTMLSelectElement>(`#${where}`)
  const list = where === 'centre' ? ALL : ALL.filter((m) => !m.centre)
  select.append(...list.map((m) => new Option(m.label, m.id)), new Option('Vide', ''))
  select.value = picked[where] ?? ''
  select.addEventListener('change', () => {
    picked[where] = (select.value || null) as MachineId | null
    // une seule machine de chaque, sauf les planches : prise ailleurs, elle laisse sa place vide
    for (const other of PLACES)
      if (other !== where && picked[where] && picked[where] !== 'planche' && picked[other] === picked[where]) {
        picked[other] = null
        $<HTMLSelectElement>(`#${other}`).value = ''
      }
    refresh()
  })
}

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
  $('#card').replaceChildren(title, paragraph(p.info), ...(unit ? [off] : []))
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
  const tables: Record<string, () => string> = { barres: () => barTable(l), pieces: () => cutTable(l), plaques: () => plateTable(l), mdf: () => mdfTable(l), quincaillerie: () => hardwareTable(l), mesures: () => summary(l), tasseaux: stripTable, caissons: battenTable }
  return html(text.replace(/<!-- ([\w-]+) -->/g, (all, name: string) => tables[name]?.() ?? all))
}
const DOCS: Record<string, string> = { 'a-faire': todo, machines: swapping, achats: purchases, decoupe: cutting, calculs: theory }
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['a-faire', 'À faire'], ['machines', 'Machines'], ['achats', 'Achats'], ['coupes', 'Calcul des coupes'], ['decoupe', 'Découpe'], ['calculs', 'Calculs']]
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
addEventListener('hashchange', open)
open()
