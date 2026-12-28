import { loadModules } from '#lib/cad'
import { cm as number, createHidden, createPartsList, markdown as html, onParts, query as $ } from '#lib/ui'
import purchases from '../docs/achats.md?raw'
import wiring from '../docs/cablage.md?raw'
import theory from '../docs/calculs.md?raw'
import software from '../docs/logiciel.md?raw'
import assembly from '../docs/montage.md?raw'
import config from '../firmware/config.yaml?raw'
import { COLORS } from './calc/colors.ts'
import { screwTable, seatDrawing } from './calc/screws.ts'
import { summary } from './calc/summary.ts'
import { BAR, BARS, cutPlan, HOLDER, joinerCount, layout, MIN_WALL, orderOf, type Layout } from './calc/layout.ts'
import { partsOf, type Part, type Unit } from './machine.ts'
import { BUMP, createRelief } from './calc/relief.ts'
import { createScene, type View } from './scene.ts'
import { createSim } from './sim.ts'

const status = $('#status')
const modules = await loadModules().catch((err: unknown) => {
  status.textContent = 'Les modules n’ont pas pu être chargés (lib/cad/modules.glb).'
  throw err
})
status.hidden = true
const scene = createScene($('#view'), modules)
let colors = COLORS
const sim = createSim($('#sim'), $('#view'), scene, () => colors)
/** Barres courtes au départ : on voit bien comment elles s'enchaînent. */
const FIRST_BAR = BAR
let wall: Layout = layout(3000, 2800, FIRST_BAR)
let page = ''

// ---- déplacer la machine à la main ----
const [sx, sy] = [$<HTMLInputElement>('#x'), $<HTMLInputElement>('#y')]
let down = false
const cm = (v: number) => `${number(v)} cm`
const place = () => {
  const [x, y] = [wall.area.x + (Number(sx.value) / 1000) * wall.area.width, wall.area.y + (Number(sy.value) / 1000) * wall.area.height]
  $('#x-out').textContent = `${cm(x)} du bord gauche`
  $('#y-out').textContent = `${cm(wall.wall.height - y)} du sol`
  scene.move(x - HOLDER.x, y, down, 0)
}
sx.addEventListener('input', place)
sy.addEventListener('input', place)
const pen = $<HTMLButtonElement>('#pen')
pen.addEventListener('click', () => {
  down = !down
  pen.setAttribute('aria-pressed', String(down))
  place()
})
$('#colors').append(
  'Couleurs :',
  ...COLORS.map((color, i) => {
    const input = document.createElement('input')
    input.type = 'color'
    input.value = color
    input.setAttribute('aria-label', `Couleur ${i + 1}`)
    input.addEventListener('change', () => {
      colors = colors.map((c, k) => (k === i ? input.value : c))
      scene.setColors(colors)
      sim.refresh()
    })
    return input
  }),
)

// ---- pièces cachées une par une ----
const tip = $('#tip')
const hint = [...$('#card').childNodes]
const hidden = createHidden<Unit>({ box: $('#hidden'), label: (u) => u.label, show: scene.showUnit })
const hide = (u: Unit) => {
  hidden.hide(u)
  tip.hidden = true
  $('#card').replaceChildren(...hint.map((n) => n.cloneNode(true)))
}

// ---- mur ----
const bar = $<HTMLSelectElement>('#bar')
bar.append(...BARS.map((v) => new Option(v === BAR ? `sur mesure, jusqu’à ${number(v)} cm` : `${number(v)} cm, bout à bout`, String(v), v === FIRST_BAR, v === FIRST_BAR)))
const [w, h, zone] = [$<HTMLInputElement>('#wall-w'), $<HTMLInputElement>('#wall-h'), $<HTMLInputElement>('#zone')]
const bumpy = $<HTMLInputElement>('#bumpy')
let seed = 1
scene.watchSurface((mm) => {
  const v = Math.round((mm ?? 0) * 10) / 10
  $('#surface').textContent = mm === null ? '' : `Sous le feutre : ${v === 0 ? 'mur à plat' : `${v > 0 ? 'bosse' : 'creux'} de ${Math.abs(v).toLocaleString('fr-FR')} mm`}. Rouge : bosse, bleu : creux, ${BUMP} mm au plus.`
})
const setWall = () => {
  const [width, height] = [Number(w.value) * 10, Number(h.value) * 10]
  const ok = width >= MIN_WALL.width && height >= MIN_WALL.height && width <= 10000 && height <= 5000
  $('#wall-note').className = ok ? 'hint' : 'warn'
  if (!ok) return void ($('#wall-note').textContent = 'Mur entre 100 × 120 cm et 1000 × 500 cm.')
  wall = layout(width, height, Number(bar.value))
  $('#wall-note').textContent = `Le feutre atteint ${cm(wall.area.width)} × ${cm(wall.area.height)}. ${wall.bar === BAR ? orderOf(wall).reduce((n, [, v]) => n + v, 0) : cutPlan(wall).length} barres, ${joinerCount(wall) ? `${joinerCount(wall)} raccords` : 'aucun raccord'}.`
  scene.setWall(wall, bumpy.checked ? createRelief(wall, seed) : null)
  scene.showZone(zone.checked)
  scene.showWall($<HTMLInputElement>('#solid').checked)
  sim.setWall(wall)
  if (page !== 'simulation') place()
}
w.addEventListener('change', setWall)
h.addEventListener('change', setWall)
bar.addEventListener('change', setWall)
bumpy.addEventListener('change', setWall)
$('#reshuffle').addEventListener('click', () => {
  seed = Math.floor(Math.random() * 1e9)
  bumpy.checked = true
  setWall()
})
const solid = $<HTMLInputElement>('#solid')
solid.addEventListener('change', () => scene.showWall(solid.checked))
zone.addEventListener('change', () => scene.showZone(zone.checked))
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => scene.aim(b.dataset.view as View)))

// ---- pièces : survol, clic, liste ----
const showPart = (id: string, unit?: Unit) => {
  const p = partsOf(wall).find((q) => q.id === id)
  if (!p) return
  const [title, info] = [document.createElement('strong'), document.createElement('p')]
  title.textContent = unit?.label ?? p.label
  info.textContent = p.info
  const off = document.createElement('button')
  off.type = 'button'
  off.textContent = 'Cacher'
  off.addEventListener('click', () => unit && hide(unit))
  $('#card').replaceChildren(title, info, ...(unit ? [off] : []))
}
const GROUPS: Part['group'][] = ['Profilés', 'Chariots', 'Moteurs et courroies', 'Électronique']
createPartsList({
  host: $('#list'),
  groups: GROUPS.map((title) => ({ title, items: partsOf(wall).filter((p) => p.group === title) })),
  show: scene.showPart,
  onView: (id) => {
    scene.visit(id)
    showPart(id)
  },
})
onParts(scene.canvas, { tip, pick: scene.pick, name: (hit) => hit.unit.label, onClick: ({ part, unit }, button) => (button === 2 ? hide(unit) : showPart(part.id, unit)) })

// ---- pages ----
const DOCS: Record<string, () => string> = {
  achats: () => purchases.replace('<!-- vis -->', () => screwTable(layout(3000, 2800))),
  montage: () => assembly.replace('<!-- coupe -->', () => seatDrawing()),
  cablage: () => wiring,
  logiciel: () => software.replace('<!-- config -->', () => `\`\`\`yaml\n${config}\`\`\``),
  calculs: () => theory.replace('<!-- mesures -->', () => summary(wall)),
}
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['simulation', 'Simulation'], ['achats', 'Achats'], ['montage', 'Montage'], ['cablage', 'Câblage'], ['logiciel', 'Logiciel'], ['calculs', 'Mesures et calculs']]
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
  page = id
  document.querySelectorAll('#tabs a').forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  const doc = DOCS[id]
  $('#stage').hidden = Boolean(doc)
  $('#doc').hidden = !doc
  $('#free').hidden = id !== '3d'
  $('#sim').hidden = id !== 'simulation'
  if (id === 'simulation') sim.open()
  else sim.close()
  if (doc) {
    $('#doc-text').innerHTML = html(doc())
    $('#doc').scrollTop = 0
  } else if (id === '3d') place()
}
addEventListener('hashchange', open)
setWall()
open()
