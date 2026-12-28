import * as THREE from 'three'
import { CUTTERS } from '../calc/rack.ts'
import { FENCE, LIFT } from '../calc/layout.ts'
import { createLink } from './link.ts'
import { createScreen, type View } from './screen.ts'
import { advice, type Live, measures, NOTHING, type Reading, START, status, toLive } from './state.ts'

// L'application du téléphone. Sur le site, en https, le navigateur interdit de parler à la carte : elle montre seulement un essai.

const find = <T extends Element>(q: string) => {
  const e = document.querySelector<T>(q)
  if (!e) throw new Error(`absent : ${q}`)
  return e
}
const web = location.protocol === 'https:' || location.hostname === 'localhost'
const save = (key: string, value: string) => {
  try {
    localStorage.setItem(`affleureuse.${key}`, value)
  } catch {
    // sans mémoire, les réglages valent jusqu'à la fermeture
  }
}
const saved = (key: string, other: string): string => {
  try {
    return localStorage.getItem(`affleureuse.${key}`) ?? other
  } catch {
    return other
  }
}

const canvas = find<HTMLCanvasElement>('#screen')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(1)
const screen = createScreen(100, 50)
// rouvre sur la dernière vue choisie
const asked = saved('vue', 'simple')
screen.show((['simple', 'fraise', 'machine'] as View[]).find((v) => v === asked) ?? 'simple')
const fit = () => {
  const k = Math.min(devicePixelRatio, 2)
  renderer.setSize(Math.round(innerWidth * k), Math.round(innerHeight * k), false)
  screen.resize(innerWidth * k, innerHeight * k)
}
addEventListener('resize', fit)
fit()

/** Les fraises de la caisse, plus une droite de 12 ; choisies par leur nom : plusieurs ont le même diamètre. */
const TOOLS = [...CUTTERS.map(({ label, diameter }) => ({ label, diameter })), { label: 'Droite de 12 mm', diameter: 12 }].sort((a, b) => a.diameter - b.diameter)
let tool = TOOLS.find((t) => t.label === saved('fraise', '')) ?? TOOLS.find((t) => t.diameter === 12) ?? TOOLS[0]
/** Décalage de hauteur au moment où la fraise a changé (NaN : pas encore reçu) : tant qu'il n'a pas bougé, le zéro n'est pas refait. */
let zeroAt: number | null = saved('zero', '') === '' ? null : Number(saved('zero', ''))
let reading: Reading = NOTHING
let live: Live = START
const spoken = find<HTMLElement>('#spoken')
let said = ''
const show = (next: Live) => {
  live = next
  screen.set(live)
  // lu à voix haute par le téléphone : seulement l'état et les consignes, pas chaque dixième
  const text = `${status(live).text}. ${advice(live)}`
  if (text !== said) spoken.textContent = said = text
}
const trial = () => demo || saved('essai', '') === '1'
let demo = web

const link = createLink(
  (r) => {
    reading = r
    const z = r.wco?.[2]
    if (zeroAt !== null && z !== undefined && !(Math.abs(z - zeroAt) <= 0.004)) {
      zeroAt = Number.isNaN(zeroAt) ? z : null
      save('zero', zeroAt === null ? '' : String(zeroAt))
    }
    show(toLive(r, 'direct', tool.diameter, zeroAt !== null, live))
  },
  (ever) => {
    const to = ever ? 'perdu' : 'recherche'
    if (live.link !== to) show({ ...live, link: to, known: false, probe: false })
  },
)

// ---- essai : la machine bouge toute seule ----
const STOPS: [height: number, fence: number][] = [[0, 40], [3, 2], [6.5, 2], [0, 2], [0, 31], [8, 31], [LIFT.home, 60], [0, FENCE.clear]]
let clock = 0
const play = (seconds: number) => {
  clock = (clock + seconds) % (STOPS.length * 5)
  const i = Math.floor(clock / 5)
  const [a, b] = [STOPS[i], STOPS[(i + 1) % STOPS.length]]
  const k = Math.min(1, (clock - i * 5) / 2.5)
  const [tip, fence] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  const next: Live = { link: 'essai', mode: k < 1 ? 'Run' : 'Idle', known: true, tip, carriage: tip, fence, probe: false, bit: tool.diameter, stale: false }
  if (next.tip !== live.tip || next.fence !== live.fence || next.mode !== live.mode || next.bit !== live.bit || live.link !== 'essai') show(next)
}

const begin = () => {
  live = { ...START, bit: tool.diameter }
  if (trial()) link.stop()
  else link.start(saved('adresse', 'fluidnc.local'))
  show(live)
}

// ---- réglages ----
const dialog = find<HTMLDialogElement>('#settings')
const [address, choice, zeroed, fake] = [find<HTMLInputElement>('#address'), find<HTMLSelectElement>('#bit'), find<HTMLInputElement>('#zeroed'), find<HTMLInputElement>('#trial')]
choice.append(...TOOLS.map((t) => new Option(t.label)))
// une autre fraise n'a pas la même longueur : la hauteur affichée est fausse jusqu'au prochain zéro
choice.addEventListener('change', () => {
  zeroed.checked = false
})
const settings = () => {
  address.value = saved('adresse', 'fluidnc.local')
  choice.value = tool.label
  zeroed.checked = zeroAt === null
  fake.checked = trial()
  fake.disabled = web
  address.disabled = web
  dialog.showModal()
}
find('#web').toggleAttribute('hidden', !web)
find<HTMLFormElement>('#settings form').addEventListener('submit', () => {
  tool = TOOLS.find((t) => t.label === choice.value) ?? tool
  save('fraise', tool.label)
  zeroAt = zeroed.checked ? null : (zeroAt ?? reading.wco?.[2] ?? NaN)
  save('zero', zeroAt === null ? '' : String(zeroAt))
  save('adresse', address.value.trim() || 'fluidnc.local')
  if (!web) {
    save('essai', fake.checked ? '1' : '')
    demo = false
  }
  begin()
})

find('#cancel').addEventListener('click', () => dialog.close())

// ---- doigts : un pour tourner, deux pour zoomer, un appui pour les boutons ----
const fingers = new Map<number, { x: number; y: number; from: [number, number] }>()
const gap = () => {
  const [a, b] = [...fingers.values()]
  return Math.hypot(a.x - b.x, a.y - b.y)
}
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, from: [e.clientX, e.clientY] })
})
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId)
  if (!f) return
  const before = fingers.size === 2 ? gap() : 0
  if (fingers.size === 1) screen.turn((e.clientX - f.x) / innerWidth, (e.clientY - f.y) / innerHeight)
  ;[f.x, f.y] = [e.clientX, e.clientY]
  if (before) screen.zoom(before / Math.max(1, gap()))
})
canvas.addEventListener('pointerup', (e) => {
  const f = fingers.get(e.pointerId)
  fingers.delete(e.pointerId)
  if (!f || Math.hypot(e.clientX - f.from[0], e.clientY - f.from[1]) >= 10) return
  const zone = screen.press(e.clientX / innerWidth, e.clientY / innerHeight)
  if (zone === 'reglages') settings()
  else if (zone) save('vue', zone)
})
canvas.addEventListener('pointercancel', (e) => fingers.delete(e.pointerId))
canvas.addEventListener('wheel', (e) => screen.zoom(1.1 ** Math.sign(e.deltaY)), { passive: true })
// au clavier
find('#open').addEventListener('click', settings)
find('#read').addEventListener('click', () => {
  spoken.textContent = said = measures(live).map((m) => `${m.name} ${m.value} millimètres ${m.note}`).join('. ')
})

let last = performance.now()
renderer.setAnimationLoop((t: number) => {
  const seconds = Math.min(0.1, Math.max(0, t - last) / 1000)
  last = t
  if (trial()) play(seconds)
  if (screen.dirty) screen.render(renderer, null)
})
begin()
