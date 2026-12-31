import { buyCard, buyLinks, buyTitles, createHidden, createPartsList, markdown as html, measureButton, onParts, query as $, showLine, watchTrouble } from '#lib/ui'
import { RULES } from './calc/buys.ts'
import purchases from '../docs/achats.md?raw'
import theory from '../docs/calculs.md?raw'
import wiring from '../docs/cablage.md?raw'
import software from '../docs/logiciel.md?raw'
import assembly from '../docs/montage.md?raw'
import raw from '../wood/parts.json'
import { nameParts, type Panel } from './calc/wood.ts'
import { PARTS } from './parts.ts'
import { createScene, type Hit, type Unit, type View } from './scene.ts'
import { createSim } from './sim.ts'
import { parseSteps, picks } from './steps.ts'
import { createWall } from './wall.ts'

watchTrouble($('#view'))
const panels = nameParts(raw as unknown as Panel[])
const steps = parseSteps(assembly)

// ---- vue 3D ----

const scene = createScene($('#view'), panels)
scene.load().then(
  () => {
    $('#status').hidden = true
  },
  (err: unknown) => {
    console.error(err)
    $('#status').textContent = 'Les modules n’ont pas pu être chargés (lib/cad/modules.glb).'
  },
)
const range = (id: string, apply: (v: number) => void) => {
  const input = $<HTMLInputElement>(`#${id}`)
  const run = () => {
    $(`#${id}-out`).textContent = `${input.value} %`
    apply(Number(input.value) / 100)
  }
  input.addEventListener('input', run)
  return (v: number) => {
    input.value = String(v)
    run()
  }
}
const setSpread = range('spread', scene.setSpread)
range('opacity', scene.setOpacity)
const setPose = (pose: string) => {
  scene.setPose(pose === 'wall')
  document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pose === pose)))
}
document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach((b) => b.addEventListener('click', () => setPose(b.dataset.pose!)))
document.querySelectorAll<HTMLButtonElement>('[data-test]').forEach((b) =>
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true'
    b.setAttribute('aria-pressed', String(on))
    scene.test(b.dataset.test as 'motors' | 'servo', on)
  }),
)

const sizes = $('#sizes')
sizes.addEventListener('click', () => {
  const on = sizes.getAttribute('aria-pressed') !== 'true'
  sizes.setAttribute('aria-pressed', String(on))
  if (on) setSpread(0)
  scene.showSizes(on)
})
const ruler = measureButton($('#measure'), $('#measured'), scene.measure)

createPartsList({
  host: $('#list'),
  groups: ([['module', 'Modules'], ['wood', 'Bois']] as const).map(([kind, title]) => ({ title, items: PARTS.filter((p) => p.kind === kind) })),
  show: scene.show,
  onView: (id) => {
    const part = PARTS.find((q) => q.id === id)
    const spot = scene.visit(id)
    if (part) showCard({ part })
    const note = !spot ? 'Pas dans la vue en ce moment.' : spot.total > 1 ? `Endroit ${spot.index + 1} sur ${spot.total} : reclique « Voir » pour le suivant.` : ''
    if (!note) return
    const more = document.createElement('p')
    more.className = 'hint'
    more.textContent = note
    $('#card').append(more)
  },
})

// ---- éléments cachés un par un ----
const hidden = createHidden<Unit>({ box: $('#hidden'), label: (u) => u.label, show: scene.showUnit })
const hide = (u: Unit) => {
  hidden.hide(u)
  scene.unlight()
  tip.hidden = true
  $('#card').replaceChildren(...hint.map((n) => n.cloneNode(true)))
}
const hint = [...$('#card').childNodes]

// survol : le nom ; clic : la fiche ; clic droit : cacher
const tip = $('#tip')
onParts(scene.canvas, {
  tip,
  pick: scene.pick,
  name: (hit) => (hit.panel ? `${hit.panel.name} · ${hit.part.label}` : hit.part.label),
  onClick: (hit, button) => {
    if (button === 2) {
      if (hit.unit) hide(hit.unit)
      return
    }
    // en orange dans la vue 3D seulement, à la demande de l'utilisateur : ni en Simulation, ni au montage
    if (hit.unit && !$('#free').hidden) scene.light(hit.unit)
    showCard(hit)
  },
})
/** Où acheter la pièce : un lien par ligne de la page « Achats ». */
const titles = buyTitles(purchases)
const buys = (id: string, labels: string[]) => buyCard(buyLinks(RULES, 'achats', titles, id, labels), 'Pas dans la liste d’achats : c’est du contreplaqué, tu l’as déjà.')
const showCard = (hit: Hit) => {
  const title = document.createElement('strong')
  const info = document.createElement('p')
  title.textContent = hit.panel ? `${hit.panel.name}, ${hit.part.label}` : hit.part.label
  if (hit.panel) {
    const same = panels.filter((p) => p.name === hit.panel!.name).length
    const size = [0, 1].map((k) => Math.max(...hit.panel!.outer.map((q) => q[k])) - Math.min(...hit.panel!.outer.map((q) => q[k])))
    info.textContent = `${size.map((v) => v.toFixed(1).replace('.', ',')).join(' × ')} mm, contreplaqué de 3 mm. ${same > 1 ? `${same} exemplaires.` : 'Pièce unique.'}`
  } else info.textContent = hit.part.info
  const off = document.createElement('button')
  off.type = 'button'
  off.textContent = 'Cacher'
  off.addEventListener('click', () => hit.unit && hide(hit.unit))
  $('#card').replaceChildren(title, info, buys(hit.part.id, hit.unit ? [hit.unit.label] : scene.labelsOf(hit.part.id)), ...(hit.unit ? [off] : []))
}

// ---- notice de montage ----

const select = $<HTMLSelectElement>('#step')
select.append(...steps.map((s, i) => new Option(`${i + 1}. ${s.title}`, String(i))))
const showStep = (i: number) => {
  const s = steps[i]
  select.value = String(i)
  $<HTMLButtonElement>('#prev').disabled = i === 0
  $<HTMLButtonElement>('#next').disabled = i === steps.length - 1
  $('#step-text').innerHTML = html(`## ${i + 1}. ${s.title}\n\n${s.body}`)
  const count = new Map<string, number>()
  for (const p of panels) if (s.wood.some((w) => picks(w, p.group))) count.set(p.name, (count.get(p.name) ?? 0) + 1)
  const chips = [...count].sort(([a], [b]) => a.localeCompare(b)).map(([name, n]) => {
    const el = document.createElement('span')
    el.textContent = n > 1 ? `${name} × ${n}` : name
    return el
  })
  const title = document.createElement('p')
  title.textContent = 'Pièces de cette étape, en orange :'
  $('#step-parts').replaceChildren(...(chips.length ? [title, ...chips] : []))
  scene.setStep(steps, i)
  setSpread(s.wood.length || s.modules.length ? 40 : 0)
  scene.setView(s.view as View)
}
select.addEventListener('change', () => showStep(Number(select.value)))
$('#prev').addEventListener('click', () => showStep(Math.max(0, Number(select.value) - 1)))
$('#next').addEventListener('click', () => showStep(Math.min(steps.length - 1, Number(select.value) + 1)))

// ---- pages ----

const DOCS: Record<string, string> = { cablage: wiring, achats: purchases, logiciel: software, calculs: theory }
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['simulation', 'Simulation'], ['achats', 'Achats'], ['montage', 'Montage'], ['cablage', 'Câblage'], ['logiciel', 'Logiciel'], ['mur', 'Mon mur'], ['calculs', 'Comment ça marche']]
$('#tabs').append(
  ...TABS.map(([id, label]) => {
    const a = document.createElement('a')
    a.href = `#${id}`
    a.textContent = label
    return a
  }),
)
createWall($('#wall'), panels)
const sim = createSim($('#sim'), $('#view'), scene)
let page = ''
const open = () => {
  const [wanted, item] = location.hash.slice(1).split('/')
  const id = TABS.find(([t]) => t === wanted)?.[0] ?? '3d'
  scene.unlight()
  if (id !== '3d') ruler.off()
  document.querySelectorAll('#tabs a').forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  const from = page
  page = id
  $('#stage').hidden = id !== '3d' && id !== 'montage' && id !== 'simulation'
  if (id !== 'simulation') sim.close()
  $('#wall').hidden = id !== 'mur'
  $('#doc').hidden = !DOCS[id]
  if (DOCS[id]) {
    $('#doc-text').innerHTML = html(DOCS[id])
    $('#doc').scrollTop = 0
    showLine($('#doc-text'), item)
  }
  $('#steps').hidden = id !== 'montage'
  $('#free').hidden = id !== '3d'
  $('#sim').hidden = id !== 'simulation'
  $('#spread-row').hidden = id === 'simulation'
  $('#spread-label').textContent = id === 'montage' ? 'Écarter les pièces' : 'Éclaté'
  if (id === 'montage') {
    setPose('flat')
    showStep(Number(select.value) || 0)
  } else if (id === 'simulation') {
    scene.setStep(steps, -1)
    setSpread(0)
    sim.open()
  } else if (id === '3d') {
    if (from === 'simulation') setPose('flat')
    scene.setStep(steps, -1)
    setSpread(0)
    scene.setView('iso')
  }
}
addEventListener('hashchange', open)
open()
