import { marked } from 'marked'
import purchases from '../docs/achats.md?raw'
import wiring from '../docs/cablage.md?raw'
import theory from '../docs/calculs.md?raw'
import software from '../docs/logiciel.md?raw'
import assembly from '../docs/montage.md?raw'
import config from '../firmware/config.yaml?raw'
import { summary } from './calc/summary.ts'
import { layout, MIN_WALL, type Layout } from './calc/layout.ts'
import { partsOf, type Part } from './machine.ts'
import { createScene, type View } from './scene.ts'
import { createSim } from './sim.ts'

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel)
  if (!el) throw new Error(`élément absent : ${sel}`)
  return el
}
/** Texte de docs/ (écrit par nous) → page. */
const html = (md: string) =>
  (marked.parse(md, { async: false }) as string).replaceAll('<a href="http', '<a target="_blank" rel="noreferrer" href="http').replaceAll('<table>', '<div class="scroll"><table>').replaceAll('</table>', '</table></div>')

const scene = createScene($('#view'))
const sim = createSim($('#sim'), $('#view'), scene)
let wall: Layout = layout(3000, 2800)
let page = ''

// ---- déplacer la machine à la main ----
const [sx, sy, pen] = [$<HTMLInputElement>('#x'), $<HTMLInputElement>('#y'), $<HTMLButtonElement>('#pen')]
const cm = (v: number) => `${Math.round(v / 10).toLocaleString('fr-FR')} cm`
const place = () => {
  const [x, y] = [wall.area.x + (Number(sx.value) / 1000) * wall.area.width, wall.area.y + (Number(sy.value) / 1000) * wall.area.height]
  $('#x-out').textContent = `${cm(x)} du bord gauche`
  $('#y-out').textContent = `${cm(wall.wall.height - y)} du sol`
  scene.move(x, y, pen.getAttribute('aria-pressed') === 'true')
}
sx.addEventListener('input', place)
sy.addEventListener('input', place)
pen.addEventListener('click', () => {
  const on = pen.getAttribute('aria-pressed') !== 'true'
  pen.setAttribute('aria-pressed', String(on))
  pen.textContent = on ? 'Lever le feutre' : 'Poser le feutre'
  place()
})

// ---- mur ----
const [w, h, zone] = [$<HTMLInputElement>('#wall-w'), $<HTMLInputElement>('#wall-h'), $<HTMLInputElement>('#zone')]
const setWall = () => {
  const [width, height] = [Number(w.value) * 10, Number(h.value) * 10]
  const ok = width >= MIN_WALL.width && height >= MIN_WALL.height && width <= 10000 && height <= 5000
  $('#wall-note').className = ok ? 'hint' : 'warn'
  if (!ok) return void ($('#wall-note').textContent = 'Mur entre 100 × 120 cm et 1000 × 500 cm.')
  wall = layout(width, height)
  $('#wall-note').textContent = `Le feutre atteint ${cm(wall.area.width)} × ${cm(wall.area.height)}.`
  scene.setWall(wall)
  scene.showZone(zone.checked)
  sim.setWall(wall)
  if (page !== 'simulation') place()
}
w.addEventListener('change', setWall)
h.addEventListener('change', setWall)
zone.addEventListener('change', () => scene.showZone(zone.checked))
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => scene.aim(b.dataset.view as View)))

// ---- pièces : survol, clic, liste ----
const showPart = (id: string) => {
  const p = partsOf(wall).find((q) => q.id === id)
  if (!p) return
  const [title, info] = [document.createElement('strong'), document.createElement('p')]
  title.textContent = p.label
  info.textContent = p.info
  $('#card').replaceChildren(title, info)
}
$('#list').append(
  ...partsOf(wall).map((p) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = p.label
    b.addEventListener('click', () => {
      scene.visit(p.id)
      showPart(p.id)
    })
    return b
  }),
)
const tip = $('#tip')
let waiting = false
scene.canvas.addEventListener('pointermove', (e) => {
  if (e.buttons || waiting) return
  waiting = true
  requestAnimationFrame(() => {
    waiting = false
    const hit: Part | null = scene.pick(e)
    tip.hidden = !hit
    if (!hit) return
    tip.textContent = hit.label
    tip.style.left = `${e.clientX + 14}px`
    tip.style.top = `${e.clientY + 14}px`
  })
})
scene.canvas.addEventListener('pointerleave', () => {
  tip.hidden = true
})
let down = [0, 0]
scene.canvas.addEventListener('pointerdown', (e) => {
  down = [e.clientX, e.clientY]
  tip.hidden = true
})
scene.canvas.addEventListener('pointerup', (e) => {
  if (e.button || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return
  const hit = scene.pick(e)
  if (hit) showPart(hit.id)
})

// ---- pages ----
const DOCS: Record<string, () => string> = {
  achats: () => purchases,
  montage: () => assembly,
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
