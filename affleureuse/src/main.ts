import { loadModules } from '#lib/cad'
import { createHidden, createPartsList, download, markdown as html, onParts, query as $ } from '#lib/ui'
import purchases from '../docs/achats.md?raw'
import wiring from '../docs/cablage.md?raw'
import theory from '../docs/calculs.md?raw'
import cutting from '../docs/decoupe.md?raw'
import software from '../docs/logiciel.md?raw'
import assembly from '../docs/montage.md?raw'
import config from '../firmware/config.yaml?raw'
import { FENCE, LIFT } from './calc/layout.ts'
import { command, nudge, solve, type Job, type Setup } from './calc/setup.ts'
import { layOut, plateTable, sheetSvg } from './calc/sheets.ts'
import { screwTable, summary } from './calc/summary.ts'
import { PARTS, type Part, type Unit } from './machine.ts'
import { createScene, type View } from './scene.ts'

const status = $('#status')
const modules = await loadModules().catch((err: unknown) => {
  status.textContent = 'Les modules n’ont pas pu être chargés (lib/cad/modules.glb).'
  throw err
})
status.hidden = true
const scene = createScene($('#view'), modules)
const nb = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

// ---- réglage ----
const job = $<HTMLSelectElement>('#job')
const fields = { bit: $<HTMLInputElement>('#bit'), stick: $<HTMLInputElement>('#stick'), height: $<HTMLInputElement>('#height'), distance: $<HTMLInputElement>('#distance') }
const [change, work] = [$<HTMLButtonElement>('#change'), $<HTMLInputElement>('#work')]
const NAMES: Record<Job, string> = { feuillure: 'Largeur de la feuillure (mm)', rainure: 'Du bord à la rainure (mm)', roulement: '' }
let changing = false
const read = (): Setup => {
  const v = (k: keyof typeof fields) => (fields[k].value === '' ? NaN : fields[k].valueAsNumber)
  return { job: job.value as Job, bit: v('bit'), stick: v('stick'), height: v('height'), distance: job.value === 'roulement' ? 0 : v('distance') }
}
const paragraph = (text: string, className = '') => {
  const p = document.createElement('p')
  p.textContent = text
  p.className = className
  return p
}
const spin = $<HTMLButtonElement>('#spin')
const turn = (on: boolean) => {
  spin.setAttribute('aria-pressed', String(on))
  spin.textContent = on ? '■ Arrêter la fraise' : '↻ Faire tourner la fraise'
  scene.spin(on)
}
const jogs = [...document.querySelectorAll<HTMLButtonElement>('[data-jog]')]
const update = () => {
  turn(false)
  const s = read()
  const r = solve(s)
  $('#distance-box').hidden = s.job === 'roulement'
  $('#distance-name').textContent = NAMES[s.job]
  change.setAttribute('aria-pressed', String(changing))
  const ok = !r.errors.length
  spin.disabled = changing || !ok
  for (const b of jogs) b.disabled = changing || !ok || (b.dataset.jog === 'distance' && s.job === 'roulement')
  $<HTMLButtonElement>('#copy').disabled = $<HTMLButtonElement>('#save').disabled = !ok || changing
  if (changing) {
    $('#numbers').replaceChildren(paragraph('Débranche l’affleureuse et retire l’anneau AVANT de monter. La pince vient au-dessus de la table.', 'warn'))
    $('#gcode').textContent = `G21 G90 G53 G0 X${FENCE.clear}, puis G53 G0 Z${LIFT.max}`
    scene.setWork(null)
    scene.go(LIFT.max, FENCE.clear)
    return
  }
  if (!ok) {
    $('#numbers').replaceChildren(...r.errors.map((e) => paragraph(e, 'warn')))
    $('#gcode').textContent = '—'
    return
  }
  const lines = [`Pointe de la fraise : ${nb(s.height)} mm au-dessus de la table.`, `Butée : ${nb(r.fence)} mm de l’axe de la fraise.`]
  if (r.passes.length > 1) lines.push(`${r.passes.length} passes : ${r.passes.map(nb).join(', ')} mm.`)
  $('#numbers').replaceChildren(...lines.map((l) => paragraph(l)), ...r.notes.map((n) => paragraph(n, 'warn')))
  $('#gcode').textContent = command(r.fence, r.passes[0])
  scene.setBit(s.bit, s.stick)
  scene.go(r.height, r.fence)
  const gap = s.job === 'rainure' ? s.distance : Math.max(0, s.distance - s.bit)
  scene.setWork(work.checked && s.job !== 'roulement' ? { gap, width: Math.min(s.bit, s.job === 'rainure' ? s.bit : s.distance), depth: s.height } : null)
}
for (const f of Object.values(fields)) f.addEventListener('input', () => ((changing = false), update()))
job.addEventListener('change', () => ((changing = false), update()))
work.addEventListener('change', update)
change.addEventListener('click', () => {
  changing = !changing
  update()
})
spin.addEventListener('click', () => turn(spin.getAttribute('aria-pressed') !== 'true'))
// un appui, un pas ; appui long, ça continue
for (const b of jogs) {
  const key = b.dataset.jog as 'height' | 'distance'
  const step = () => {
    const s = read()
    const next = nudge(s, key, Number(b.dataset.way) * (key === 'height' ? 0.5 : 1))
    if (next === s) return
    fields[key].value = String(next[key])
    update()
  }
  let timer = 0
  const stop = () => {
    clearInterval(timer)
    timer = 0
  }
  b.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || b.disabled) return
    b.setPointerCapture(e.pointerId)
    stop()
    step()
    const start = performance.now()
    timer = window.setInterval(() => performance.now() - start > 300 && step(), 50)
  })
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(end, stop)
  // au clavier, il n'y a pas de pointeur
  b.addEventListener('click', (e) => e.detail === 0 && step())
}
$('#copy').addEventListener('click', async () => {
  const b = $('#copy')
  const done = await navigator.clipboard.writeText($('#gcode').textContent ?? '').then(() => true, () => false)
  b.textContent = done ? 'Copié' : 'Copie refusée : sélectionne le texte'
  setTimeout(() => (b.textContent = 'Copier la commande'), 1500)
})

// ---- réglages gardés, dans ce navigateur ----
const KEY = 'affleureuse-reglages'
const isSetup = (v: unknown): v is Setup => {
  const s = v as Setup | null
  return Boolean(s) && typeof s === 'object' && ['feuillure', 'rainure', 'roulement'].includes(s!.job) && [s!.bit, s!.stick, s!.height, s!.distance].every(Number.isFinite)
}
const load = (): Setup[] => {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(all) ? all.filter(isSetup) : []
  } catch {
    return []
  }
}
let saved = load()
const nameOf = (s: Setup) => (s.job === 'roulement' ? `Roulement, haut ${nb(s.height)}, fraise ${nb(s.bit)}` : `${s.job === 'feuillure' ? 'Feuillure' : 'Rainure à'} ${nb(s.distance)}, haut ${nb(s.height)}, fraise ${nb(s.bit)}`)
const listSaved = () => {
  $('#saved').hidden = !saved.length
  $('#saved').replaceChildren(
    ...saved.map((s, i) => {
      const row = document.createElement('div')
      row.className = 'saved'
      const [go, off] = [document.createElement('button'), document.createElement('button')]
      go.type = off.type = 'button'
      go.textContent = nameOf(s)
      off.textContent = '×'
      off.setAttribute('aria-label', `Oublier ${nameOf(s)}`)
      go.addEventListener('click', () => {
        job.value = s.job
        for (const k of ['bit', 'stick', 'height', 'distance'] as const) fields[k].value = String(s[k])
        changing = false
        update()
      })
      off.addEventListener('click', () => store(saved.filter((_, j) => j !== i)))
      row.append(go, off)
      return row
    }),
  )
}
const store = (all: Setup[]) => {
  saved = all
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    // stockage bloqué : les réglages restent jusqu'à la fermeture de la page
  }
  listSaved()
}
$('#save').addEventListener('click', () => {
  const s = read()
  if (!solve(s).errors.length && !saved.some((o) => nameOf(o) === nameOf(s) && o.stick === s.stick)) store([...saved, s])
})
listSaved()
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => scene.aim(b.dataset.view as View)))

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
const plans = () =>
  ([12, 6] as const)
    .map((t) => `<div class="sheet"><h2>Contreplaqué de ${t} mm : ${nb(layOut(t).length / 10)} cm sur un panneau de 122 cm de large</h2><div class="row"><button type="button" data-sheet="${t}">Télécharger le plan de ${t} mm (SVG, échelle 1)</button></div>${sheetSvg(t).replace(/ width="[^"]*" height="[^"]*"/, '')}</div>`)
    .join('\n\n')
const DOCS: Record<string, () => string> = {
  achats: () => html(purchases.replace('<!-- vis -->', screwTable)),
  decoupe: () => html(cutting.replace('<!-- planches -->', plateTable)).replace('<!-- plans -->', plans),
  montage: () => html(assembly),
  cablage: () => html(wiring),
  logiciel: () => html(software.replace('<!-- config -->', () => `\`\`\`yaml\n${config}\`\`\``)),
  calculs: () => html(theory.replace('<!-- mesures -->', summary)),
}
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D et réglages'], ['achats', 'Achats'], ['decoupe', 'Découpe'], ['montage', 'Montage'], ['cablage', 'Câblage'], ['logiciel', 'Logiciel'], ['calculs', 'Calculs']]
$('#tabs').append(
  ...TABS.map(([id, text]) => {
    const a = document.createElement('a')
    a.href = `#${id}`
    a.textContent = text
    return a
  }),
)
$('#doc-text').addEventListener('click', (e) => {
  const t = e.target instanceof HTMLElement ? e.target.dataset.sheet : undefined
  if (t === '6' || t === '12') download(`affleureuse-${t}mm.svg`, sheetSvg(t === '6' ? 6 : 12), 'image/svg+xml')
})
const open = () => {
  const id = TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? '3d'
  document.querySelectorAll('#tabs a').forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  const doc = DOCS[id]
  $('#stage').hidden = Boolean(doc)
  $('#doc').hidden = !doc
  if (!doc) return
  $('#doc-text').innerHTML = doc()
  $('#doc').scrollTop = 0
}
addEventListener('hashchange', open)
update()
open()
