import { loadModules } from '#lib/cad'
import { createHidden, createPartsList, download, markdown as html, onParts, query as $, watchTrouble } from '#lib/ui'
import page from '../app/index.html.gz?url'
import purchases from '../docs/achats.md?raw'
import wiring from '../docs/cablage.md?raw'
import theory from '../docs/calculs.md?raw'
import cutting from '../docs/decoupe.md?raw'
import software from '../docs/logiciel.md?raw'
import todo from '../docs/a-faire.md?raw'
import boards from '../docs/planches.md?raw'
import assembly from '../docs/montage.md?raw'
import config from '../firmware/config.yaml?raw'
import { PLY } from './calc/layout.ts'
import { BOARD, boardSvg, GROUPS as KINDS, layOut, pieceName, PIECES, pieceSvg, plateTable } from './calc/sheets.ts'
import { screwTable, summary } from './calc/summary.ts'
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
const nb = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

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

const zero = $('#zero')
const showZero = (on: boolean) => {
  zero.setAttribute('aria-pressed', String(on))
  scene.showZero(on)
}
zero.addEventListener('click', () => showZero(zero.getAttribute('aria-pressed') !== 'true'))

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
onParts(scene.canvas, { tip, pick: scene.pick, name: (hit) => hit.unit.label, onClick: ({ part, unit }, button) => (button === 2 ? hide(unit) : showPart(part.id, unit)) })

// ---- pages ----
const plans = () => {
  const { count } = layOut()
  const one = (_: unknown, i: number) => `<div class="sheet"><h2>Planche ${i + 1} sur ${count}</h2>${boardSvg(i)}</div>`
  const key = KINDS.map((g) => `<span><i style="background:${g.color}"></i>${g.name}</span>`).join('')
  return `<p><b>${count} planches de ${BOARD.width} × ${BOARD.height} mm</b>, en contreplaqué de ${PLY} mm.</p><p class="key">${key}</p><div class="sheets">${Array.from({ length: count }, one).join('')}</div>`
}
/** Un fichier à l'échelle 1 par morceau, pour la machine. */
const files = () => `<div class="row">${Array.from({ length: layOut().count }, (_, b) => PIECES.map((_p, i) => `<button type="button" data-board="${b}" data-piece="${i}">${pieceName(b, i)}</button>`).join('')).join('')}</div>`
const DOCS: Record<string, () => string> = {
  achats: () => html(purchases.replace('<!-- vis -->', screwTable)),
  decoupe: () => html(cutting.replace('<!-- planches -->', plateTable)).replace('<!-- fichiers -->', files),
  'a-faire': () => html(todo),
  planches: () => html(boards).replace('<!-- plans -->', plans),
  montage: () => html(assembly),
  cablage: () => html(wiring),
  logiciel: () => html(software.replace('"PAGE"', () => `"${page}"`).replace('<!-- config -->', () => `\`\`\`yaml\n${config}\`\`\``)),
  calculs: () => html(theory.replace('<!-- mesures -->', summary)),
}
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['simulation', 'Simulation'], ['achats', 'Achats'], ['planches', 'Planches'], ['decoupe', 'Découpe'], ['montage', 'Montage'], ['cablage', 'Câblage'], ['logiciel', 'Logiciel'], ['calculs', 'Calculs'], ['a-faire', 'À faire']]
$('#tabs').append(
  ...TABS.map(([id, text]) => {
    const a = document.createElement('a')
    a.href = `#${id}`
    a.textContent = text
    return a
  }),
)
$('#doc-text').addEventListener('click', (e) => {
  const { board, piece } = e.target instanceof HTMLElement ? e.target.dataset : {}
  if (board && piece) download(`affleureuse-${pieceName(Number(board), Number(piece))}.svg`, pieceSvg(Number(board), Number(piece)), 'image/svg+xml')
})
const open = () => {
  const id = TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? '3d'
  document.querySelectorAll('#tabs a').forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  const doc = DOCS[id]
  $('#stage').hidden = Boolean(doc)
  $('#doc').hidden = !doc
  $('#sim').hidden = id !== 'simulation'
  if (id === 'simulation' && zero.getAttribute('aria-pressed') === 'true') showZero(false)
  zero.hidden = id === 'simulation'
  // ailleurs, son écran est noir
  $('[data-view="telephone"]').hidden = id !== 'simulation'
  $('#list').hidden = id === 'simulation'
  if (id === 'simulation') sim.open()
  else sim.close()
  if (!doc) return
  $('#doc-text').innerHTML = doc()
  $('#doc').scrollTop = 0
}
addEventListener('hashchange', open)
open()
