import { marked } from 'marked'
import purchases from '../docs/achats.md?raw'
import theory from '../docs/calculs.md?raw'
import wiring from '../docs/cablage.md?raw'
import software from '../docs/logiciel.md?raw'
import assembly from '../docs/montage.md?raw'
import raw from '../wood/parts.json'
import { nameParts, type Panel } from './calc/wood.ts'
import { PARTS } from './parts.ts'
import { createScene, type Unit, type View } from './scene.ts'
import { createSim } from './sim.ts'
import { parseSteps, picks } from './steps.ts'
import { createWall } from './wall.ts'

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel)
  if (!el) throw new Error(`élément absent : ${sel}`)
  return el
}

const panels = nameParts(raw as unknown as Panel[])
const steps = parseSteps(assembly)
/** Texte de docs/ (écrit par nous) → page : liens dans un nouvel onglet, tableaux qui défilent sur petit écran. */
const html = (md: string) =>
  (marked.parse(md, { async: false }) as string).replaceAll('<a href="http', '<a target="_blank" rel="noreferrer" href="http').replaceAll('<table>', '<div class="scroll"><table>').replaceAll('</table>', '</table></div>')

// ---- vue 3D ----

const scene = createScene($('#view'), panels)
scene.load().then(
  () => {
    $('#status').hidden = true
  },
  (err: unknown) => {
    console.error(err)
    $('#status').textContent = 'Les modules n’ont pas pu être chargés (courroies/src/modules.glb).'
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
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => scene.setView(b.dataset.view as View)))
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

for (const [kind, title] of [['module', 'Modules'], ['wood', 'Bois']] as const) {
  const items = PARTS.filter((p) => p.kind === kind)
  const h = document.createElement('h2')
  h.textContent = title
  const all = document.createElement('button')
  all.type = 'button'
  h.append(all)
  $('#list').append(h)
  const boxes = items.map((p) => {
    const row = document.createElement('label')
    row.className = 'item'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.checked = true
    input.addEventListener('change', () => {
      scene.show(p.id, input.checked)
      refresh()
    })
    row.append(input, p.label)
    $('#list').append(row)
    return input
  })
  const refresh = () => {
    all.textContent = boxes.some((b) => b.checked) ? 'Tout cacher' : 'Tout montrer'
  }
  all.addEventListener('click', () => {
    const on = !boxes.some((b) => b.checked)
    boxes.forEach((b, i) => {
      b.checked = on
      scene.show(items[i].id, on)
    })
    refresh()
  })
  refresh()
}

// ---- éléments cachés un par un ----
const hiddenUnits: Unit[] = []
const listHidden = () => {
  const box = $('#hidden')
  box.hidden = !hiddenUnits.length
  const h = document.createElement('h2')
  h.textContent = `Cachés (${hiddenUnits.length})`
  const all = document.createElement('button')
  all.type = 'button'
  all.textContent = 'Tout remontrer'
  all.addEventListener('click', () => {
    for (const u of hiddenUnits.splice(0)) scene.showUnit(u, true)
    listHidden()
  })
  h.append(all)
  const rows = hiddenUnits.map((u) => {
    const row = document.createElement('div')
    row.className = 'hidden-item'
    const name = document.createElement('span')
    name.textContent = u.label
    const back = document.createElement('button')
    back.type = 'button'
    back.textContent = 'Montrer'
    back.setAttribute('aria-label', `Montrer ${u.label}`)
    back.addEventListener('click', () => {
      hiddenUnits.splice(hiddenUnits.indexOf(u), 1)
      scene.showUnit(u, true)
      listHidden()
    })
    row.append(name, back)
    return row
  })
  box.replaceChildren(h, ...rows)
}
const hide = (u: Unit) => {
  if (hiddenUnits.includes(u)) return
  hiddenUnits.push(u)
  scene.showUnit(u, false)
  tip.hidden = true
  $('#card').replaceChildren(...hint.map((n) => n.cloneNode(true)))
  listHidden()
}
const hint = [...$('#card').childNodes]

// survol : le nom ; clic : la fiche ; clic droit : cacher
const tip = $('#tip')
let waiting = false
scene.canvas.addEventListener('pointermove', (e) => {
  if (e.buttons || waiting) return
  waiting = true
  requestAnimationFrame(() => {
    waiting = false
    const hit = scene.pick(e)
    tip.hidden = !hit
    if (!hit) return
    tip.textContent = hit.panel ? `${hit.panel.name} · ${hit.part.label}` : hit.part.label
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
  if (e.button === 1 || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return
  const hit = scene.pick(e)
  if (!hit) return
  if (e.button === 2) {
    if (hit.unit) hide(hit.unit)
    return
  }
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
  $('#card').replaceChildren(title, info, ...(hit.unit ? [off] : []))
})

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
  const id = TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? '3d'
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
  }
  $('#steps').hidden = id !== 'montage'
  $('#free').hidden = id !== '3d'
  $('#sim').hidden = id !== 'simulation'
  $('#views').hidden = $('#spread-row').hidden = id === 'simulation'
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
