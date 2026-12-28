import { loadModules } from '#lib/cad'
import { createHidden, createPartsList, download, markdown as html, onParts, query as $, watchTrouble } from '#lib/ui'
import purchases from '../docs/achats.md?raw'
import wiring from '../docs/cablage.md?raw'
import theory from '../docs/calculs.md?raw'
import software from '../docs/logiciel.md?raw'
import assembly from '../docs/montage.md?raw'
import safety from '../docs/securite.md?raw'
import config from '../firmware/config.yaml?raw'
import { plateTable, sheetSvg } from './calc/sheets.ts'
import { belts, chainLengths, cutTable, screwTable, speedTable, stockTable, summary } from './calc/summary.ts'
import { PARTS, type Part, type Unit } from './machine.ts'
import { createScene, type View } from './scene.ts'
import { createSim } from './sim.ts'

watchTrouble($('#view'))
const status = $('#status')
const modules = await loadModules().catch((err: unknown) => {
  status.textContent = 'Les modules n’ont pas pu être chargés (lib/cad/modules.glb).'
  throw err
})
status.hidden = true
const scene = createScene($('#view'), modules)

const sim = createSim($('#sim'), scene)
const paragraph = (text: string, className = '') => {
  const p = document.createElement('p')
  p.textContent = text
  p.className = className
  return p
}
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => scene.aim(b.dataset.view as View)))

const sizes = $('#sizes')
sizes.addEventListener('click', () => {
  const on = sizes.getAttribute('aria-pressed') !== 'true'
  sizes.setAttribute('aria-pressed', String(on))
  scene.showSizes(on)
})
/** Bouton à deux états. */
const toggle = (id: string, f: (on: boolean) => void) => {
  const b = $(id)
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true'
    b.setAttribute('aria-pressed', String(on))
    f(on)
  })
}
toggle('#lid', scene.swing)
toggle('#skin', scene.setBare)
scene.setBare(true)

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
const GROUPS: Part['group'][] = ['Structure', 'Poutre', 'Tête', 'Caisson', 'Électricité', 'Autour']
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
onParts(scene.canvas, { tip, pick: scene.pick, name: (hit) => hit.unit.label, onClick: ({ part, unit }, button) => (button === 2 ? hide(unit) : showPart(part.id, unit)) })

// ---- pages ----
const plan = () => `<div class="sheet"><div class="row"><button type="button" data-sheet="1">Télécharger le plan (SVG, échelle 1)</button></div>${sheetSvg()}</div>`
const DOCS: Record<string, () => string> = {
  securite: () => html(safety),
  achats: () => html(purchases.replace('<!-- barres -->', stockTable).replace('<!-- coupes -->', cutTable).replace('<!-- vis -->', screwTable).replace('<!-- courroies -->', `${belts().side} mm par longeron, ${Math.round(belts().head)} mm pour la tête`).replace('<!-- chaines -->', chainLengths().map((v) => `${v} mm`).join(' et '))),
  montage: () => html(assembly.replace('<!-- planches -->', plateTable)).replace('<!-- plan -->', plan),
  cablage: () => html(wiring),
  logiciel: () => html(software.replace('<!-- vitesses -->', speedTable).replace('<!-- config -->', () => `\`\`\`yaml\n${config}\`\`\``)),
  calculs: () => html(theory.replace('<!-- mesures -->', summary)),
}
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['simulation', 'Simulation'], ['securite', 'Sécurité'], ['achats', 'Achats'], ['montage', 'Montage'], ['cablage', 'Câblage'], ['logiciel', 'Logiciel'], ['calculs', 'Calculs']]
$('#tabs').append(
  ...TABS.map(([id, text]) => {
    const a = document.createElement('a')
    a.href = `#${id}`
    a.textContent = text
    return a
  }),
)
$('#doc-text').addEventListener('click', (e) => {
  if (e.target instanceof HTMLElement && e.target.dataset.sheet) download('laser-peignes.svg', sheetSvg(), 'image/svg+xml')
})
const open = () => {
  const id = TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? '3d'
  document.querySelectorAll('#tabs a').forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  const doc = DOCS[id]
  $('#stage').hidden = Boolean(doc)
  $('#doc').hidden = !doc
  $('#sim').hidden = id !== 'simulation'
  $('#list').hidden = id === 'simulation'
  if (id === 'simulation') sim.open()
  else sim.close()
  if (!doc) return
  $('#doc-text').innerHTML = doc()
  $('#doc').scrollTop = 0
}
addEventListener('hashchange', open)
open()
