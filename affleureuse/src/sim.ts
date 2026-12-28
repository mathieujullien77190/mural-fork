import { query } from '#lib/ui'
import { FEET, ROUTER, TABLE } from './calc/layout.ts'
import { GUARD_LOW } from './calc/plates.ts'
import type { Zone } from './app/screen.ts'
import { free, type Live, nudge } from './app/state.ts'
import { BLOCKS, CHANGE, clampPose, type Pose, refusal, REST, route, step } from './calc/moves.ts'

/** Vitesse de l'affleureuse, à vide, d'après sa plaque : 32 000 tours par minute, en radians par seconde. */
const TURN = (ROUTER.rpm / 60) * 2 * Math.PI

type ByHand = 'protecteur' | 'presseurs' | 'pieds'
const BY_HAND: Record<ByHand, { title: string; start: number; min: number; max: number; step: number; text: (mm: number) => string }> = {
  protecteur: { title: 'Protecteur', start: 0, ...BLOCKS, step: 5, text: (mm) => `à ${GUARD_LOW + mm} mm de la table` },
  presseurs: { title: 'Cales de côté', start: 0, ...BLOCKS, step: 5, text: (mm) => `à ${GUARD_LOW + mm} mm de la table` },
  pieds: { title: 'Pieds de la table', start: FEET.rise, min: FEET.least, max: FEET.most, step: 2, text: (mm) => `${mm} mm ; dessus de la table à ${mm - TABLE.floor} mm` },
}
const HANDS = Object.keys(BY_HAND) as ByHand[]

interface SimScene {
  pose: (height: number, fence: number) => void
  spin: (angle: number) => void
  whirl: (on: boolean) => void
  /** Réglages faits à la main, sans moteur. */
  adjust: (id: ByHand, mm: number) => void
  onFrame: (tick: (seconds: number) => void) => void
  /** Ce que l'application du téléphone reçoit de la carte. */
  tell: (state: Partial<Live>) => void
  /** Bouton touché sur le téléphone dessiné. */
  onPhone: (act: (zone: Zone, live: Live) => void) => void
}

/** Page « Simulation » : un bouton par mouvement. */
export const createSim = (host: HTMLElement, scene: SimScene) => {
  host.innerHTML = `
    <section class="move"><strong>Fraise</strong> <output data-out="height"></output>
      <div class="row"><button type="button" data-by="height:5">Monter</button><button type="button" data-by="height:-5">Descendre</button><button type="button" data-spin aria-pressed="false">Faire tourner</button></div></section>
    <section class="move"><strong>Butée</strong> <output data-out="fence"></output>
      <div class="row"><button type="button" data-by="fence:10">Reculer</button><button type="button" data-by="fence:-10">Avancer</button></div></section>
    <section class="move"><strong>Aller à</strong>
      <div class="row"><button type="button" data-go="change">Changer de fraise</button><button type="button" data-go="rest">Repos</button></div></section>
    ${HANDS.map((id) => `<section class="move"><strong>${BY_HAND[id].title}</strong> <output data-out="${id}"></output>
      <div class="row"><button type="button" data-hand="${id}:1">Monter</button><button type="button" data-hand="${id}:-1">Descendre</button></div></section>`).join('')}
    <p id="step" role="status"></p>`
  const note = query('#step', host)
  const spinner = query('[data-spin]', host)
  let active = false
  let now: Pose = { ...REST }
  let path: Pose[] = []
  let spinning = false
  const hands: Record<ByHand, number> = { protecteur: 0, presseurs: 0, pieds: FEET.rise }

  const say = (title: string, text = '') => {
    const b = document.createElement('strong')
    b.textContent = title
    note.replaceChildren(b, ...(text ? [document.createElement('br'), text] : []))
  }
  const nb = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
  const draw = () => {
    scene.pose(now.height, now.fence)
    query('[data-out="height"]', host).textContent = `${nb(now.height)} mm ${now.height < 0 ? 'sous la table' : 'au-dessus de la table'}`
    query('[data-out="fence"]', host).textContent = `à ${nb(now.fence)} mm de l’axe`
  }
  const spin = (on: boolean) => {
    spinning = on
    scene.whirl(on)
    if (on) scene.tell({ ready: false })
    spinner.setAttribute('aria-pressed', String(on))
  }
  const goTo = (to: Pose) => {
    const goal = clampPose(to)
    const why = refusal(goal, hands.protecteur)
    if (why) return say(why)
    if (spinning) {
      spin(false)
      say('Fraise arrêtée', 'On ne bouge jamais les réglages fraise en route.')
    } else say('')
    path = route(now, goal)
    scene.tell({ mode: 'Jog', say: '' })
  }
  host.querySelectorAll<HTMLButtonElement>('[data-by]').forEach((b) =>
    b.addEventListener('click', () => {
      const [axis, by] = (b.dataset.by ?? '').split(':') as [keyof Pose, string]
      const from = path.at(-1) ?? now
      goTo({ ...from, [axis]: from[axis] + Number(by) })
    }),
  )
  /** Réglé à la main : protecteur, cales, pieds. */
  const adjust = (id: ByHand, mm: number) => {
    hands[id] = mm
    scene.adjust(id, mm)
    query(`[data-out="${id}"]`, host).textContent = BY_HAND[id].text(mm)
  }
  host.querySelectorAll<HTMLButtonElement>('[data-hand]').forEach((b) =>
    b.addEventListener('click', () => {
      const [id, way] = (b.dataset.hand ?? '').split(':') as [ByHand, string]
      const { min, max, step: by } = BY_HAND[id]
      const to = Math.min(max, Math.max(min, hands[id] + Number(way) * by))
      if (to === hands[id]) return say(Number(way) > 0 ? 'Tout en haut.' : 'Tout en bas.')
      const why = id === 'protecteur' ? refusal(path.at(-1) ?? now, to) || refusal(now, to) : ''
      if (why) return say(why)
      if (spinning) spin(false)
      say('Réglé à la main', id === 'pieds' ? 'Tourne l’écrou du dessous, puis bloque avec celui du dessus.' : 'Desserre la molette, fais glisser, resserre. Fraise arrêtée.')
      adjust(id, to)
    }),
  )
  HANDS.forEach((id) => adjust(id, BY_HAND[id].start))
  query('[data-go="change"]', host).addEventListener('click', () => goTo(CHANGE))
  query('[data-go="rest"]', host).addEventListener('click', () => goTo(REST))
  spinner.addEventListener('click', () => {
    if (!spinning && now.height > 40) return say('Refusé : la pince est sortie, on ne démarre pas.')
    path = []
    scene.tell({ mode: 'Idle' })
    spin(!spinning)
    if (spinning) say('Fraise en route', `${ROUTER.rpm.toLocaleString('fr-FR')} tours par minute : on ne voit plus les dents. Pour l’arrêter, reclique.`)
    else say('')
  })
  scene.onPhone((zone, live) => {
    if (!active) return scene.tell({ say: 'Ouvre la page Simulation pour essayer les boutons.' })
    if (zone.do === 'pas') scene.tell({ step: zone.step })
    if (zone.do === 'serrure') {
      if (spinning) say('La fraise tourne', 'En vrai, la carte ne le sait pas : c’est à toi de l’arrêter avant de déverrouiller.')
      else scene.tell({ ready: !live.ready, say: '' })
    }
    if (zone.do === 'stop') {
      path = []
      scene.tell({ mode: 'Idle' })
    }
    if (zone.do === 'reglages') say('Réglages', 'Dans la vraie application : la fraise montée et l’adresse de la carte.')
    if (zone.do !== 'bouge' || !free(live)) return
    const move = nudge(live, zone.axis, zone.sign * live.step)
    if ('why' in move) scene.tell({ say: move.why })
    else goTo({ ...now, [zone.axis]: move.to })
  })
  scene.onFrame((seconds) => {
    if (!active) return
    if (spinning) scene.spin(seconds * TURN)
    if (!path.length) return
    now = step(now, path[0], seconds)
    if (now.height === path[0].height && now.fence === path[0].fence) path.shift()
    if (!path.length) scene.tell({ mode: 'Idle' })
    draw()
  })
  return {
    open: () => {
      active = true
      scene.tell({ say: '' })
      draw()
    },
    close: () => {
      if (!active) return
      active = false
      path = []
      scene.tell({ mode: 'Idle', ready: false, say: '' })
      spin(false)
      now = { ...REST }
      HANDS.forEach((id) => adjust(id, BY_HAND[id].start))
      say('')
      scene.pose(REST.height, REST.fence)
    },
  }
}
