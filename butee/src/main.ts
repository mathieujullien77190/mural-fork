import { loadModules, takeFrom } from '#lib/cad'
import { buyCard, buyLinks, buyTitles, createHidden, createPartsList, markdown as html, measureButton, onParts, query as $, showLine, watchTrouble } from '#lib/ui'
import phone from '../app/index.html?raw'
import purchases from '../docs/achats.md?raw'
import todo from '../docs/a-faire.md?raw'
import wiring from '../docs/cablage.md?raw'
import building from '../docs/fabrication.md?raw'
import using from '../docs/utilisation.md?raw'
import { createBoard } from './board.ts'
import { RULES } from './buys.ts'
import { createScene } from './scene.ts'
import { PARTS, type Part, type Unit } from './site.ts'
import { STOP_PLACES, stopTable } from './sizes.ts'

declare global {
  interface Window {
    /** Carte simulée, pour la page du téléphone. */
    buteeBoard?: ReturnType<typeof createBoard>['request']
  }
}

watchTrouble($('#view'))
const modules = await loadModules().catch((err: unknown) => {
  $('#status').textContent = 'Le moteur n’a pas pu être chargé (lib/cad/modules.glb).'
  throw err
})
$('#status').hidden = true
const board = createBoard(true) // départ déjà cherché, à la demande de l'utilisateur : le bras va droit à la longueur
board.put(STOP_PLACES[0])
let last = STOP_PLACES[0].id
/** La vraie carte ne voit pas où est l'outil : la simulation montre l'erreur. */
const warn = () => {
  const [real, said] = [board.place(), board.said()]
  $('#mismatch').textContent = real && said && real !== said ? `Le téléphone croit l’outil en ${said.id}, il est en ${real.id} : la longueur serait fausse.` : ''
}
window.buteeBoard = async (url, method) => {
  const answer = await board.request(url, method)
  warn()
  return answer
}
const scene = createScene($('#view'), takeFrom(modules), board, phone) // la page de la vraie carte, sans copie

// ---- l'outil, posé à la main
const station = $<HTMLSelectElement>('#station')
station.append(...STOP_PLACES.map((s) => new Option(s.id, s.id)), new Option('nulle part, enlevé', ''))
station.value = STOP_PLACES[0].id
station.addEventListener('change', () => {
  const ok = scene.put(STOP_PLACES.find((s) => s.id === station.value) ?? null)
  $('#note').textContent = ok ? '' : 'Ça bouge : attends la fin, ou appuie sur STOP.'
  if (ok) last = station.value
  else station.value = last
})

// ---- vue
const ruler = measureButton($('#measure'), $('#result'), scene.measure)
$('#see-phone').addEventListener('click', () => scene.phone())
$('#close').addEventListener('click', () => scene.close())
$('#fixing').addEventListener('click', () => scene.fixing())
$('#whole').addEventListener('click', () => scene.whole())
const pressed = (id: string, act: (on: boolean) => void) => $(id).addEventListener('click', () => {
  const on = $(id).getAttribute('aria-pressed') !== 'true'
  $(id).setAttribute('aria-pressed', String(on))
  act(on)
})
pressed('#explode', scene.explode)
const lid = scene.unitsOf('boite').find((u) => u.label.includes('couvercle'))!
pressed('#lid', (on) => scene.showUnit(lid, on))
$('#tables').addEventListener('click', () => $<HTMLInputElement>('#list input[value="table"]').click())

// ---- pièces
const tip = $('#tip')
const hint = [...$('#card').childNodes]
const hidden = createHidden<Unit>({ box: $('#hidden'), label: (u) => u.label, show: scene.showUnit })
const hide = (u: Unit) => {
  hidden.hide(u)
  scene.unlight()
  tip.hidden = true
  $('#card').replaceChildren(...hint.map((n) => n.cloneNode(true)))
}
const titles = buyTitles(purchases)
const showPart = (id: string, unit?: Unit) => {
  const p = PARTS.find((q) => q.id === id)
  if (!p) return
  const title = document.createElement('strong')
  title.textContent = unit?.label ?? p.label
  const info = document.createElement('p')
  info.textContent = p.info
  const off = document.createElement('button')
  off.type = 'button'
  off.textContent = 'Cacher'
  off.addEventListener('click', () => unit && hide(unit))
  $('#card').replaceChildren(title, info, buyCard(buyLinks(RULES, 'achats', titles, id, unit ? [unit.label] : scene.labelsOf(id)), 'Rien à acheter.'), ...(unit ? [off] : []))
}
const GROUPS: Part['group'][] = ['Bois', 'Mouvement', 'Électronique', 'Fixation', 'Établi']
createPartsList({
  host: $('#list'),
  groups: GROUPS.map((title) => ({ title, items: PARTS.filter((p) => p.group === title) })),
  show: (id, on) => {
    scene.showPart(id, on)
    if (id === 'table') $('#tables').setAttribute('aria-pressed', String(on))
  },
  onView: (id) => {
    scene.visit(id)
    showPart(id)
  },
})
onParts(scene.canvas, { tip, pick: scene.pick, name: (hit) => hit.unit.label, onClick: ({ part, unit }, button) => {
  // en simulation, pas de fiche
  if ($('#stage').classList.contains('sim')) return
  if (button === 2) return hide(unit)
  scene.light(unit.key)
  showPart(part.id, unit)
} })

// ---- pages
const TABLES: Record<string, () => string> = { places: stopTable }
const fill = (text: string) => html(text.replace(/<!-- ([\w-]+) -->/g, (all, name: string) => TABLES[name]?.() ?? all))
const DOCS: Record<string, string> = { utilisation: using, fabrication: building, cablage: wiring, achats: purchases, 'a-faire': todo }
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['simulation', 'Simulation'], ['utilisation', 'Utilisation'], ['fabrication', 'Fabrication'], ['cablage', 'Câblage et programme'], ['achats', 'Achats'], ['a-faire', 'À faire']]
$('#tabs').append(
  ...TABS.map(([id, text]) => {
    const a = document.createElement('a')
    a.href = `#${id}`
    a.textContent = text
    return a
  }),
)
const open = () => {
  const [name, item] = location.hash.slice(1).split('/')
  const id = TABS.find(([t]) => t === name)?.[0] ?? '3d'
  scene.unlight()
  if (id !== '3d') ruler.off()
  $('#stage').classList.toggle('sim', id === 'simulation')
  scene.power(id === 'simulation')
  // on simule l'outil monté
  if (id === 'simulation' && $('#explode').getAttribute('aria-pressed') === 'true') $('#explode').click()
  document.querySelectorAll('#tabs a').forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  const doc = DOCS[id]
  $('#stage').hidden = Boolean(doc)
  $('#doc').hidden = !doc
  if (!doc) return
  $('#doc-text').innerHTML = fill(doc)
  $('#doc').scrollTop = 0
  showLine($('#doc-text'), item)
}
addEventListener('hashchange', open)
open()
