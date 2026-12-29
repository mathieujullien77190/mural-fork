import { createHidden, createPartsList, markdown as html, nb, onParts, query as $, watchTrouble } from '#lib/ui'
import todo from '../docs/a-faire.md?raw'
import purchases from '../docs/achats.md?raw'
import theory from '../docs/calculs.md?raw'
import cutting from '../docs/decoupe.md?raw'
import swapping from '../docs/machines.md?raw'
import { layout, LIMITS, SECOND, START, THIRD, type Settings } from './calc/layout.ts'
import { machines, missing, type MachineId } from './calc/machines.ts'
import { barTable, cutTable, hardwareTable, plateTable, summary } from './calc/summary.ts'
import { PARTS, type Choice, type Part, type Unit } from './machine.ts'
import { createScene, type View } from './scene.ts'

watchTrouble($('#view'))
const settings: Settings = { ...START }
const ALL = machines(START.depth)
const picked: { centre: MachineId | null; droite: MachineId | null; gauche: MachineId | null } = { centre: 'scie', droite: 'affleureuse', gauche: 'perceuse' }
const width = { centre: () => settings.bay, droite: () => SECOND.bay, gauche: () => THIRD.bay }
/** Une machine trop large n'est pas posée : elle traverserait les poteaux. */
const placed = (where: keyof typeof picked) => {
  const m = ALL.find((q) => q.id === picked[where])
  return m && !missing(m, width[where]()) ? m.id : null
}
const choice = (): Choice => [placed('centre'), placed('droite'), placed('gauche')]
const scene = createScene($('#view'), settings, choice())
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
press('#pull', scene.pull)

// ---- tailles et machines : la vue et les listes suivent ----
let waiting = false
const refresh = () => {
  if (waiting) return
  waiting = true
  requestAnimationFrame(() => {
    waiting = false
    scene.rebuild(settings, choice())
  })
}
const setters = {} as Record<keyof Settings, (v: number) => void>
const fit = () => {
  const box = $('#fit')
  const m = ALL.find((q) => q.id === picked.centre)
  const short = m ? missing(m, settings.bay) : 0
  box.hidden = !short
  if (!m || !short) return
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = `Élargir la place à ${nb(m.wide / 10)} cm`
  b.addEventListener('click', () => setters.bay(m.wide))
  box.replaceChildren(`${m.label} : trop large de ${nb(short / 10)} cm pour cette place, elle n’est pas dessinée. Sa longueur est estimée. `, b)
}
for (const key of Object.keys(LIMITS) as (keyof Settings)[]) {
  const input = $<HTMLInputElement>(`#${key}`)
  ;[input.min, input.max] = LIMITS[key].map(String)
  input.step = '10'
  const write = (v: number) => {
    settings[key] = v
    input.value = String(v)
    $(`#${key}-out`).textContent = `${nb(v / 10)} cm`
    fit()
  }
  setters[key] = (v) => {
    write(v)
    refresh()
  }
  input.addEventListener('input', () => setters[key](Number(input.value)))
  write(settings[key])
}
const PLACES = ['gauche', 'centre', 'droite'] as const
for (const where of PLACES) {
  const select = $<HTMLSelectElement>(`#${where}`)
  // seulement ce qui tient dans les places de côté, dont la largeur est fixe
  const list = where === 'centre' ? ALL : ALL.filter((m) => !m.centre && !missing(m, width[where]()))
  select.append(...list.map((m) => new Option(m.label, m.id)), new Option('Vide', ''))
  select.value = picked[where] ?? ''
  select.addEventListener('change', () => {
    picked[where] = (select.value || null) as MachineId | null
    // une seule machine de chaque : prise ailleurs, elle laisse sa place vide
    for (const other of PLACES)
      if (other !== where && picked[where] && picked[other] === picked[where]) {
        picked[other] = null
        $<HTMLSelectElement>(`#${other}`).value = ''
      }
    fit()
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
  const l = layout(settings)
  const tables: Record<string, () => string> = { barres: () => barTable(l), pieces: () => cutTable(l), plaques: () => plateTable(l), quincaillerie: () => hardwareTable(l), mesures: () => summary(l) }
  return html(text.replace(/<!-- ([\w-]+) -->/g, (all, name: string) => tables[name]?.() ?? all))
}
const DOCS: Record<string, string> = { 'a-faire': todo, machines: swapping, achats: purchases, decoupe: cutting, calculs: theory }
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['a-faire', 'À faire'], ['machines', 'Machines'], ['achats', 'Achats'], ['decoupe', 'Découpe'], ['calculs', 'Calculs']]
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
  $('#stage').hidden = Boolean(doc)
  $('#doc').hidden = !doc
  if (!doc) return
  $('#doc-text').innerHTML = fill(doc)
  $('#doc').scrollTop = 0
}
addEventListener('hashchange', open)
open()
