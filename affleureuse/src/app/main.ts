import { CUTTERS } from '../calc/rack.ts'
import { createLink } from './link.ts'
import { createScreen, type Zone } from './screen.ts'
import { advice, FEED, free, type Live, measures, NOTHING, nudge, type Reading, START, status, toLive } from './state.ts'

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
const screen = createScreen(canvas)
const fit = () => screen.resize(innerWidth * Math.min(devicePixelRatio, 3), innerHeight * Math.min(devicePixelRatio, 3))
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
    if (live.link !== to) show({ ...live, link: to, known: false, probe: false, ready: false })
  },
  (line) => warn(/^ALARM/.test(line) ? 'La carte s’est mise en alarme.' : `La carte a refusé (${line}).`),
)

// ---- boutons ----
let quiet = 0
/** Refus : affiché 4 s. */
const warn = (say: string) => {
  clearTimeout(quiet)
  show({ ...live, say })
  quiet = window.setTimeout(() => show({ ...live, say: '' }), 4000)
}
let shut = 0
/** Se reverrouille tout seul après une minute sans appui : personne ne sait si la fraise a redémarré. */
const unlock = (ready: boolean) => {
  clearTimeout(shut)
  if (ready) shut = window.setTimeout(() => unlock(false), 60000)
  if (live.ready !== ready) show({ ...live, ready })
}
document.addEventListener('visibilitychange', () => document.hidden && unlock(false))
/** Essai : où va la fausse machine. */
let goal = { height: 0, fence: 40 }
const act = (zone: Zone) => {
  if (zone.do === 'reglages') return settings()
  if (zone.do === 'pas') return show({ ...live, step: zone.step })
  if (zone.do === 'serrure') return unlock(!live.ready)
  if (zone.do === 'stop') {
    goal = { height: live.carriage, fence: live.fence }
    return link.halt()
  }
  if (zone.do !== 'bouge' || !free(live)) return
  unlock(true)
  const move = nudge(live, zone.axis, zone.sign * live.step)
  if ('why' in move) return warn(move.why)
  if (trial()) goal = { ...goal, [zone.axis]: move.to }
  else if (!link.jog(move.command)) warn('Pas envoyé : la carte répond mal. Réessaie.')
}
/** Essai : la fausse machine va où on l'envoie, à la vitesse de la vraie. */
const play = (seconds: number) => {
  const go = (a: number, b: number, feed: number) => a + Math.min(Math.abs(b - a), (feed / 60) * seconds) * Math.sign(b - a)
  const [height, fence] = [go(live.carriage, goal.height, FEED.Z), go(live.fence, goal.fence, FEED.X)]
  const mode = height !== goal.height || fence !== goal.fence ? 'Jog' : 'Idle'
  if (live.link === 'essai' && height === live.carriage && fence === live.fence && mode === live.mode) return
  show({ ...live, link: 'essai', known: true, mode, tip: height, carriage: height, fence })
}

const begin = () => {
  live = { ...START, bit: tool.diameter, step: live.step }
  goal = { height: START.carriage, fence: START.fence }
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

// ---- doigts ----
let press: { x: number; y: number } | null = null
const under = (e: PointerEvent) => screen.at(e.clientX / innerWidth, e.clientY / innerHeight)
canvas.addEventListener('pointerdown', (e) => {
  press = { x: e.clientX, y: e.clientY }
  // l'arrêt n'attend pas que le doigt se lève
  const zone = under(e)
  if (zone?.do !== 'stop') return
  press = null
  act(zone)
})
canvas.addEventListener('pointerup', (e) => {
  const zone = press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 16 ? under(e) : null
  press = null
  if (zone && zone.do !== 'stop') act(zone)
})
canvas.addEventListener('pointercancel', () => {
  press = null
})
// au clavier
find('#open').addEventListener('click', settings)
find('#read').addEventListener('click', () => {
  spoken.textContent = said = measures(live).map((m) => `${m.name} ${m.value} millimètres ${m.note}`).join('. ')
})

let last = performance.now()
const tick = (t: number) => {
  const seconds = Math.min(0.1, Math.max(0, t - last) / 1000)
  last = t
  if (trial()) play(seconds)
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
begin()
