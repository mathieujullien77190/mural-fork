import { loadModules, takeFrom } from '#lib/cad'
import { createHidden, createPartsList, download, markdown as html, nb, onParts, query as $, watchTrouble } from '#lib/ui'
import todo from '../docs/a-faire.md?raw'
import purchases from '../docs/achats.md?raw'
import theory from '../docs/calculs.md?raw'
import cutting from '../docs/decoupe.md?raw'
import templates from '../docs/gabarits.md?raw'
import swapping from '../docs/machines.md?raw'
import { boxesSvg, boxSheets } from './calc/boxes.ts'
import { binTable, rackSheets, rackSvg } from './calc/organizer.ts'
import { buyLink, buysOf, isOwned } from './calc/buys.ts'
import { layout, START } from './calc/layout.ts'
import { machines, type MachineId } from './calc/machines.ts'
import { battenTable, cutTable, hardwareTable, summary } from './calc/summary.ts'
import { jigTable, poseTable, sheets, templateSvg } from './calc/templates.ts'
import { SLOT, SLOTS } from '#lib/jigs'
import { isPort, type Duct } from './calc/hoses.ts'
import { shopping, shoppingTable } from './calc/shopping.ts'
import parts from '../docs/pieces.md?raw'
import { toolTable } from './calc/tools.ts'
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
  scene.unlight()
  tip.hidden = true
  $('#card').replaceChildren(...hint.map((n) => n.cloneNode(true)))
}
const products = shopping(layout(START))
/** Où acheter la pièce : un lien par ligne de la page « Achats ». */
const buysCard = (id: string, labels: string[]) => {
  const list = buysOf(products, id, labels)
  // la table d'affleureuse a sa propre liste
  const links = list.map((b) => [`#${buyLink(b)}`, b.name])
  if (!links.length && id === 'affleureuse') links.push(['../affleureuse/#achats', 'Liste de la table d’affleureuse'])
  if (!links.length) return paragraph(isOwned(id) ? 'Pas dans la liste d’achats : tu l’as déjà.' : 'Pas dans la liste d’achats.', 'hint')
  const p = paragraph('Dans la liste d’achats : ')
  p.className = 'buys'
  p.append(
    ...links.map(([href, text]) => {
      const a = document.createElement('a')
      a.href = href
      a.textContent = text
      return a
    }),
  )
  return p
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
const GROUPS: Part['group'][] = ['Tables', 'Fond', 'Châssis', 'Places', 'Machines', 'Gabarits']
/** Gabarits et traits : un seul bouton, à la demande de l'utilisateur. */
const JIG_PARTS = ['gabarits', 'traits']
const jigBoxes = () => JIG_PARTS.map((id) => $<HTMLInputElement>(`#list input[value="${id}"]`))
createPartsList({
  host: $('#list'),
  groups: GROUPS.map((title) => ({ title, items: PARTS.filter((p) => p.group === title) })),
  show: (id, on) => {
    scene.showPart(id, on)
    if (id === 'homme') $('#person').setAttribute('aria-pressed', String(on))
    if (id === 'plateaux') $('#tops').setAttribute('aria-pressed', String(on))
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
let slot = SLOT
const slotPicker = () => `<p><label>Largeur des fentes <select id="slot">${SLOTS.map((s) => `<option value="${s}"${s === slot ? ' selected' : ''}>${nb(s, 1)} mm</option>`).join('')}</select></label></p>`
const plans = () => sheets(slot).map((_, i, { length }) => `<div class="laser-plan"><h3>Planche ${i + 1} sur ${length}</h3><button type="button" data-sheet="${i}">Télécharger (SVG, échelle 1)</button>${templateSvg(i, slot).replace(/ width="[^"]*" height="[^"]*"/, '').replace(/\n/g, '')}</div>`).join('')
const fill = (text: string) => {
  const l = layout(START)
  const tables: Record<string, () => string> = { rangement: toolTable, tiroir: binTable, 'plan-tiroir': () => rackSheets().map((s, i, { length }) => `<div class="laser-plan"><h3>${i ? `Feuille ${i} sur ${length - 1}` : 'Feuille d’essai'}</h3><button type="button" data-rack="${i}">Télécharger (SVG, échelle 1)</button>${rackSvg(s)}</div>`).join(''), achats: () => shoppingTable(l), pieces: () => cutTable(l), quincaillerie: () => hardwareTable(l), mesures: () => summary(l), boites: () => Array.from({ length: boxSheets() }, (_, i) => `<div class="laser-plan"><h3>Feuille ${i + 1} sur ${boxSheets()}</h3><button type="button" data-boxes="${i}">Télécharger le plan (SVG, échelle 1)</button>${boxesSvg(i)}</div>`).join(''), caissons: battenTable, fente: slotPicker, plan: () => `<div id="plans">${plans()}</div>`, 'gabarits-liste': () => jigTable(l), poses: () => poseTable(l) }
  return html(text.replace(/<!-- ([\w-]+) -->/g, (all, name: string) => tables[name]?.() ?? all))
}
const DOCS: Record<string, string> = { 'a-faire': todo, machines: swapping, achats: purchases, pieces: parts, decoupe: cutting, gabarits: templates, calculs: theory }
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['a-faire', 'À faire'], ['machines', 'Machines'], ['achats', 'Achats'], ['pieces', 'Pièces'], ['coupes', 'Calcul des coupes'], ['decoupe', 'Découpe'], ['gabarits', 'Gabarits'], ['calculs', 'Calculs']]
$('#tabs').append(
  ...TABS.map(([id, text]) => {
    const a = document.createElement('a')
    a.href = `#${id}`
    a.textContent = text
    return a
  }),
)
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
  $('#doc').scrollTop = 0
  // ligne demandée depuis la fiche d'une pièce
  const line = item && [...document.querySelectorAll<HTMLElement>('[data-buy]')].find((row) => encodeURIComponent(row.dataset.buy ?? '') === item)
  if (!line) return
  line.classList.add('found')
  line.scrollIntoView({ block: 'center' })
}
$('#doc-text').addEventListener('click', (e) => {
  const boxes = e.target instanceof HTMLElement ? e.target.dataset.boxes : undefined
  if (boxes) download(`etabli-boites-${Number(boxes) + 1}.svg`, boxesSvg(Number(boxes)), 'image/svg+xml')
  const rack = e.target instanceof HTMLElement ? e.target.dataset.rack : undefined
  if (rack) download(`etabli-tiroir-${Number(rack) || 'essai'}.svg`, rackSvg(rackSheets()[Number(rack)]), 'image/svg+xml')
  const sheet = e.target instanceof HTMLElement ? e.target.dataset.sheet : undefined
  if (sheet) download(`etabli-gabarits-${Number(sheet) + 1}.svg`, templateSvg(Number(sheet), slot), 'image/svg+xml')
})
$('#doc-text').addEventListener('change', (e) => {
  if (!(e.target instanceof HTMLSelectElement) || e.target.id !== 'slot') return
  slot = Number(e.target.value)
  $('#plans').innerHTML = plans()
})
addEventListener('hashchange', open)
open()
