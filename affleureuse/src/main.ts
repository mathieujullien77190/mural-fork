import { loadModules } from '#lib/cad'
import { buyCard, buyLinks, buyTitles, createHidden, createPartsList, markdown as html, measureButton, onParts, query as $, showLine, watchTrouble } from '#lib/ui'
import { RULES } from './calc/buys.ts'
import page from '../app/index.html.gz?url'
import purchases from '../docs/achats.md?raw'
import wiring from '../docs/cablage.md?raw'
import theory from '../docs/calculs.md?raw'
import software from '../docs/logiciel.md?raw'
import todo from '../docs/a-faire.md?raw'
import boards from '../docs/planches.md?raw'
import assembly from '../docs/montage.md?raw'
import config from '../firmware/config.yaml?raw'
import { PLY } from './calc/layout.ts'
import { GROUPS as KINDS } from './calc/cut.ts'
import { BOARD, boardSvg, layOut } from './calc/sheets.ts'
import { screwTable, summary } from './calc/summary.ts'
import { PARTS, type Part, type Unit } from './machine.ts'
import { createScene } from './scene.ts'
import { createSim } from './sim.ts'

watchTrouble($('#view'))
const status = $('#status')
const modules = await loadModules().catch((err: unknown) => {
  status.textContent = 'Les modules n’ont pas pu être chargés (lib/cad/modules.glb).'
  throw err
})
status.hidden = true
const scene = createScene($('#view'), modules)
const nb = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

const sim = createSim($('#sim'), scene)
const paragraph = (text: string, className = '') => {
  const p = document.createElement('p')
  p.textContent = text
  p.className = className
  return p
}

const sizes = $('#sizes')
sizes.addEventListener('click', () => {
  const on = sizes.getAttribute('aria-pressed') !== 'true'
  sizes.setAttribute('aria-pressed', String(on))
  scene.showSizes(on)
})

const zero = $('#zero')
const showZero = (on: boolean) => {
  zero.setAttribute('aria-pressed', String(on))
  scene.showZero(on)
}
zero.addEventListener('click', () => showZero(zero.getAttribute('aria-pressed') !== 'true'))

const ruler = measureButton($('#measure'), $('#measured'), scene.measure)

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
/** Où acheter la pièce : un lien par ligne de la page « Achats ». */
const titles = buyTitles(purchases)
const buys = (id: string, labels: string[]) => buyCard(buyLinks(RULES, 'achats', titles, id, labels), 'Pas dans la liste d’achats.')
const showPart = (id: string, unit?: Unit) => {
  const p = PARTS.find((q) => q.id === id)
  if (!p) return
  const title = document.createElement('strong')
  title.textContent = unit?.label ?? p.label
  const off = document.createElement('button')
  off.type = 'button'
  off.textContent = 'Cacher'
  off.addEventListener('click', () => unit && hide(unit))
  $('#card').replaceChildren(title, paragraph(p.info), buys(id, unit ? [unit.label] : scene.labelsOf(id)), ...(unit ? [off] : []))
}
const GROUPS: Part['group'][] = ['Table', 'Hauteur de la fraise', 'Butée', 'Électronique']
createPartsList({
  host: $('#list'),
  groups: GROUPS.map((title) => ({ title, items: PARTS.filter((p) => p.group === title) })),
  show: scene.showPart,
  onView: (id) => {
    const spot = scene.visit(id)
    showPart(id)
    if (spot && spot.total > 1) $('#card').append(paragraph(`Endroit ${spot.index + 1} sur ${spot.total} : reclique « Voir » pour le suivant.`, 'hint'))
  },
})
onParts(scene.canvas, { tip, pick: scene.pick, name: (hit) => hit.unit.label, onClick: ({ part, unit }, button) => {
  if (button === 2) return hide(unit)
  // en orange dans la vue 3D seulement, à la demande de l'utilisateur : jamais en Simulation
  if ($('#sim').hidden) scene.light(unit)
  showPart(part.id, unit)
} })

// ---- pages ----
const plans = () => {
  const { count } = layOut()
  const one = (_: unknown, i: number) => `<div class="sheet"><h2>Planche ${i + 1} sur ${count}</h2>${boardSvg(i)}</div>`
  const key = KINDS.map((g) => `<span><i style="background:${g.color}"></i>${g.name}</span>`).join('')
  return `<p><b>${count} planches de ${BOARD.width} × ${BOARD.height} mm</b>, en contreplaqué de ${PLY} mm.</p><p class="key">${key}</p><div class="sheets">${Array.from({ length: count }, one).join('')}</div>`
}
const DOCS: Record<string, () => string> = {
  achats: () => html(purchases),
  'a-faire': () => html(todo),
  planches: () => html(boards).replace('<!-- plans -->', plans),
  montage: () => html(assembly.replace('<!-- vis -->', screwTable)),
  cablage: () => html(wiring),
  logiciel: () => html(software.replace('"PAGE"', () => `"${page}"`).replace('<!-- config -->', () => `\`\`\`yaml\n${config}\`\`\``)),
  calculs: () => html(theory.replace('<!-- mesures -->', summary)),
}
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['simulation', 'Simulation'], ['achats', 'Achats'], ['planches', 'Planches'], ['montage', 'Montage'], ['cablage', 'Câblage'], ['logiciel', 'Logiciel'], ['calculs', 'Calculs'], ['a-faire', 'À faire']]
$('#tabs').append(
  ...TABS.map(([id, text]) => {
    const a = document.createElement('a')
    a.href = `#${id}`
    a.textContent = text
    return a
  }),
)
const open = () => {
  const [wanted, item] = location.hash.slice(1).split('/')
  const id = TABS.find(([t]) => t === wanted)?.[0] ?? '3d'
  scene.unlight()
  if (id !== '3d') ruler.off()
  document.querySelectorAll('#tabs a').forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  const doc = DOCS[id]
  $('#stage').hidden = Boolean(doc)
  $('#doc').hidden = !doc
  $('#sim').hidden = id !== 'simulation'
  $('#measure').hidden = id !== '3d'
  if (id === 'simulation' && zero.getAttribute('aria-pressed') === 'true') showZero(false)
  zero.hidden = id === 'simulation'
  $('#list').hidden = id === 'simulation'
  if (id === 'simulation') sim.open()
  else sim.close()
  if (!doc) return
  $('#doc-text').innerHTML = doc()
  $('#doc').scrollTop = 0
  showLine($('#doc-text'), item)
}
addEventListener('hashchange', open)
open()
