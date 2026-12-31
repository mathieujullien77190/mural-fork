import { loadModules } from '#lib/cad'
import { buyCard, buyLinks, buyTitles, createHidden, createPartsList, download, markdown as html, measureButton, nb, onParts, query as $, showLine, watchTrouble, type BuyRule } from '#lib/ui'
import { RULES } from './calc/buys.ts'
import todo from '../docs/a-faire.md?raw'
import purchases from '../docs/achats.md?raw'
import theory from '../docs/calculs.md?raw'
import cutting from '../docs/decoupe.md?raw'
import fenceText from '../docs/guide.md?raw'
import sledText from '../docs/traineau.md?raw'
import jigs from '../docs/gabarits.md?raw'
import assembly from '../docs/montage.md?raw'
import levelling from '../docs/niveau.md?raw'
import { layout, LIMITS, START, type Settings } from './calc/layout.ts'
import { boltTable, cutTable, panelTable, summary, woodTable } from './calc/summary.ts'
import { panelScrewTable } from './calc/panels.ts'
import { jigTable, markTable, sheets, SLOT, SLOTS, templateSvg } from './calc/templates.ts'
import { PARTS, type Part, type Unit } from './machine.ts'
import config from '../firmware/config.yaml?raw'
import { cuts, cutSvg, fenceList, fenceTable, KIT, kitList, LIFTED, START_CUT } from './calc/fence.ts'
import { createScene } from './scene.ts'
import { sledCuts, sledList } from './calc/sled.ts'
import { createSim } from './sim.ts'

watchTrouble($('#view'))
const settings: Settings = { ...START }
const modules = await loadModules().catch((err: unknown) => {
  $('#status').textContent = 'Les modules n’ont pas pu être chargés (lib/cad/modules.glb).'
  throw err
})
const scene = createScene($('#view'), settings, modules)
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
press('#measures', scene.showMeasures)
const ruler = measureButton($('#measure'), $('#measured'), scene.measure)

// ---- guide ----
const cutInput = $<HTMLInputElement>('#cut')
const slide = (cut: number) => {
  const at = scene.slide(cut)
  ;[cutInput.min, cutInput.max] = [String(at.min), String(at.max)]
  cutInput.value = String(at.cut)
  $('#cut-out').textContent = `${nb(at.cut)} mm`
}
cutInput.addEventListener('input', () => slide(Number(cutInput.value)))
slide(START_CUT)
const sim = createSim($('#sim'), scene)

// ---- tailles : la vue et les listes suivent ----
let waiting = false
const keys = Object.keys(LIMITS) as (keyof Settings)[]
for (const key of keys) {
  const input = $<HTMLInputElement>(`#${key}`)
  ;[input.min, input.max] = LIMITS[key].map(String)
  input.step = '10'
  input.value = String(settings[key])
  const write = () => {
    $(`#${key}-out`).textContent = `${nb(settings[key] / 10)} cm`
  }
  input.addEventListener('input', () => {
    settings[key] = Number(input.value)
    write()
    if (waiting) return
    waiting = true
    requestAnimationFrame(() => {
      waiting = false
      scene.rebuild(settings)
      slide(Number(cutInput.value))
    })
  })
  write()
}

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
/** Où elle est comptée : la liste n'a encore ni produit ni prix, le lien mène au chapitre. */
const chapters = Object.entries({ achats: purchases, guide: fenceText, traineau: sledText }).map(([page, text]) => ({ page, titles: buyTitles(text) }))
const buys = (id: string, labels: string[]) => {
  const links = chapters.flatMap(({ page, titles }) => {
    const rules = RULES.map(([part, unit, to]): BuyRule => [part, unit, to.filter((t) => t.startsWith(`${page}/`)).map((t) => t.slice(page.length + 1))])
    return buyLinks(rules, page, titles, id, labels)
  })
  return buyCard(links, 'Pas dans la liste d’achats.')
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
  $('#card').replaceChildren(title, paragraph(p.info), buys(id, unit ? [unit.label] : scene.labelsOf(id)), ...(unit ? [off] : []))
}
const GROUPS: Part['group'][] = ['Rallonges', 'Châssis', 'Guide', 'Traîneau', 'Kit moteur, plus tard', 'Scie', 'Gabarits']
createPartsList({
  host: $('#list'),
  groups: GROUPS.map((title) => ({ title, items: PARTS.filter((p) => p.group === title) })),
  show: (id, on) => {
    scene.showPart(id, on)
    if (id === 'gabarits') $('#jigs').setAttribute('aria-pressed', String(on))
  },
  onView: (id) => {
    const spot = scene.visit(id)
    showPart(id)
    if (spot && spot.total > 1) $('#card').append(paragraph(`Endroit ${spot.index + 1} sur ${spot.total} : reclique « Voir » pour le suivant.`, 'hint'))
  },
})
// gabarits : cachés au départ ; le bouton et la case de la liste vont ensemble
const jigBox = $<HTMLInputElement>('#list input[value="gabarits"]')
$('#jigs').addEventListener('click', () => jigBox.click())
jigBox.click()
// le kit moteur se montre et se cache d'un bloc ; caché au départ : on voit le guide à la main
const showAll = (ids: readonly string[]) => (on: boolean) => {
  for (const id of ids) {
    const input = $<HTMLInputElement>(`#list input[value="${id}"]`)
    if (input.checked !== on) input.click()
  }
}
press('#motors', showAll(KIT))
// le guide enlevé : ses rails restent sur la table
press('#fence', showAll(LIFTED))
press('#sled', showAll(['traineau']))
$('#motors').click()
onParts(scene.canvas, { tip, pick: scene.pick, name: (hit) => hit.unit.label, onClick: ({ part, unit }, button) => {
  if (button === 2) return hide(unit)
  // en orange dans la vue 3D seulement, à la demande de l'utilisateur : jamais en Simulation
  if ($('#sim').hidden) scene.light(unit)
  showPart(part.id, unit)
} })

// ---- pages ----
const CUTS = { guide: cuts, traineau: sledCuts }
let slot = SLOT
const slotPicker = () =>
  `<div class="row"><label>Largeur des fentes <select id="slot">${SLOTS.map((s) => `<option value="${s}"${s === slot ? ' selected' : ''}>${nb(s, 1)} mm</option>`).join('')}</select></label></div>`
const plans = () =>
  sheets(slot)
    .map((_, i, { length }) => `<div class="sheet"><h3>Planche ${i + 1} sur ${length}</h3><div class="row"><button type="button" data-sheet="${i}">Télécharger (SVG, échelle 1)</button></div>${templateSvg(i, slot).replace(/ width="[^"]*" height="[^"]*"/, '').replace(/\n/g, '')}</div>`)
    .join('')
$('#doc-text').addEventListener('change', (e) => {
  if (!(e.target instanceof HTMLSelectElement) || e.target.id !== 'slot') return
  slot = Number(e.target.value)
  $('#plans').innerHTML = plans()
})
$('#doc-text').addEventListener('click', (e) => {
  const i = e.target instanceof HTMLElement ? e.target.dataset.sheet : undefined
  const cut = e.target instanceof HTMLElement ? e.target.dataset.cut : undefined
  if (cut) {
    const [set, n] = cut.split('-')
    const c = CUTS[set as keyof typeof CUTS]()[Number(n)]
    download(`scie-${c.file}.svg`, cutSvg(c), 'image/svg+xml')
  }
  if (i) download(`scie-gabarits-${Number(i) + 1}.svg`, templateSvg(Number(i), slot), 'image/svg+xml')
})
const cutPlans = (set: keyof typeof CUTS) =>
  CUTS[set]()
    .map((c, i) => `<div class="sheet"><h3>${c.title}</h3><div class="row"><button type="button" data-cut="${set}-${i}">Télécharger (SVG, échelle 1)</button></div>${cutSvg(c).replace(/ width="[^"]*" height="[^"]*"/, '').replace(/\n/g, '')}</div>`)
    .join('')
const fill = (text: string) => {
  const l = layout(settings)
  const tables: Record<string, () => string> = { barres: () => woodTable(l), pieces: () => cutTable(l), panneaux: () => panelTable(l), 'vis-plateaux': () => panelScrewTable(l), boulons: () => boltTable(l), mesures: () => summary(l), poutres: () => markTable(l, 'poutre'), poteaux: () => markTable(l, 'poteau'), 'gabarits-liste': () => jigTable(l), fente: slotPicker, guide: () => fenceTable(l), 'guide-pieces': () => fenceList(l), 'guide-kit': () => kitList(l), 'guide-plans': () => cutPlans('guide'), 'traineau-pieces': () => sledList(l), 'traineau-plans': () => cutPlans('traineau'), config: () => `\`\`\`yaml\n${config}\`\`\``, plan: () => `<div id="plans">${plans()}</div>` }
  return html(text.replace(/<!-- ([\w-]+) -->/g, (all, name: string) => tables[name]?.() ?? all))
}
const DOCS: Record<string, string> = { 'a-faire': todo, achats: purchases, decoupe: cutting, gabarits: jigs, montage: assembly, niveau: levelling, guide: fenceText, traineau: sledText, calculs: theory }
const TABS: [id: string, label: string][] = [['3d', 'Vue 3D'], ['simulation', 'Simulation'], ['a-faire', 'À faire'], ['achats', 'Achats'], ['decoupe', 'Découpe'], ['gabarits', 'Gabarits'], ['montage', 'Montage'], ['niveau', 'Mise à niveau'], ['guide', 'Guide'], ['traineau', 'Traîneau'], ['calculs', 'Calculs']]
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
  const simulating = id === 'simulation'
  $('#sim').hidden = !simulating
  $('#measure').hidden = simulating
  $('#list').hidden = $('#tailles').hidden = simulating
  if (simulating) sim.open(Number(cutInput.value))
  else sim.close()
  if (!doc) return
  $('#doc-text').innerHTML = fill(doc)
  $('#doc').scrollTop = 0
  showLine($('#doc-text'), item)
}
addEventListener('hashchange', open)
open()
