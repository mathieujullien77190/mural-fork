import { query } from '#lib/ui'
import { FEET, FENCE, LIFT, ROUTER } from './calc/layout.ts'
import { free, HELD, type Live, nudge } from './app/helpers/state.ts'
import type { Act } from './app/types.ts'
import { BLOCKS, CHANGE, clampPose, type Pose, refusal, REST, route, step } from './calc/moves.ts'

/** Vitesse de l'affleureuse, à vide, d'après sa plaque : 32 000 tours par minute, en radians par seconde. */
const TURN = (ROUTER.rpm / 60) * 2 * Math.PI

type ByHand = 'protecteur' | 'presseurs' | 'pieds'
const BY_HAND: Record<ByHand, { title: string; start: number; min: number; max: number; step: number }> = {
  protecteur: { title: 'Protecteur', start: 0, ...BLOCKS.protecteur, step: 5 },
  presseurs: { title: 'Cales de côté', start: 0, ...BLOCKS.presseurs, step: 5 },
  pieds: { title: 'Pieds de la table', start: FEET.rise, min: FEET.least, max: FEET.most, step: 2 },
}
const HANDS = Object.keys(BY_HAND) as ByHand[]

interface SimScene {
  pose: (height: number, fence: number) => void
  spin: (angle: number) => void
  whirl: (on: boolean) => void
  /** Réglages faits à la main, sans moteur. */
  adjust: (id: ByHand, mm: number) => void
  /** Molettes de la butée serrées, ou non. */
  lock: (held: boolean) => void
  onFrame: (tick: (seconds: number) => void) => void
  /** Ce que l'application du téléphone reçoit de la carte. */
  tell: (state: Partial<Live>) => void
  /** Écran du téléphone : l'application, ou noir. */
  power: (on: boolean) => void
  /** Bouton touché sur le téléphone dessiné. */
  onPhone: (hear: (act: Act, live: Live) => void) => void
}

/** Page « Simulation » : un bouton par mouvement. */
export const createSim = (host: HTMLElement, scene: SimScene) => {
  host.innerHTML = `
    <section class="move"><strong>Fraise</strong>
      <div class="row"><button type="button" data-by="height:5">Monter</button><button type="button" data-by="height:-5">Descendre</button></div></section>
    <section class="move"><div class="row"><button type="button" data-spin aria-pressed="false">Lancer la fraise</button></div></section>
    <section class="move"><strong>Butée</strong>
      <div class="row"><button type="button" data-by="fence:10">Reculer</button><button type="button" data-by="fence:-10">Avancer</button></div>
      <div class="row"><button type="button" data-lock aria-pressed="false">Bloquer</button></div></section>
    <section class="move"><strong>Aller à</strong>
      <div class="row"><button type="button" data-go="change">Changer de fraise</button><button type="button" data-go="rest">Repos</button></div></section>
    ${HANDS.map((id) => `<section class="move"><strong>${BY_HAND[id].title}</strong>
      <div class="row"><button type="button" data-hand="${id}:1">Monter</button><button type="button" data-hand="${id}:-1">Descendre</button></div></section>`).join('')}
    <p id="step" role="status"></p>`
  const note = query('#step', host)
  const spinner = query('[data-spin]', host)
  const locker = query('[data-lock]', host)
  let held = false
  let active = false
  let now: Pose = { ...REST }
  let path: Pose[] = []
  let spinning = false
  const hands: Record<ByHand, number> = { protecteur: 0, presseurs: 0, pieds: FEET.rise }

  const say = (title: string, text = '') => {
    // vide : l'encadré disparaît
    if (!title) return note.replaceChildren()
    const b = document.createElement('strong')
    b.textContent = title
    note.replaceChildren(b, ...(text ? [document.createElement('br'), text] : []))
  }
  const draw = () => {
    scene.pose(now.height, now.fence)
  }
  const spin = (on: boolean) => {
    spinning = on
    scene.whirl(on)
    // fraise en route : plus aucun réglage, ici comme sur le téléphone
    scene.tell({ ready: active && !on, say: '' })
    spinner.setAttribute('aria-pressed', String(on))
    spinner.textContent = on ? 'Arrêter la fraise' : 'Lancer la fraise'
    host.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = on && b !== spinner))
  }
  const goTo = (to: Pose) => {
    const goal = clampPose(to)
    const why = held && Math.abs(goal.fence - (path.at(-1) ?? now).fence) > 0.001 ? HELD : refusal(goal, hands.protecteur)
    if (why) return say(why)
    say('')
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
  /** Molettes de la butée : jamais pendant qu'elle bouge. */
  const lock = (on: boolean) => {
    held = on
    scene.lock(on)
    locker.setAttribute('aria-pressed', String(on))
    locker.textContent = on ? 'Débloquer' : 'Bloquer'
  }
  const turn = () => {
    if (path.length) return say('Attends que la machine s’arrête.')
    lock(!held)
    say(held ? 'Butée bloquée' : 'Butée libre', held ? 'Les deux vis poussent sur le plateau. Les moteurs ne la bougent plus.' : 'Les deux vis sont remontées : elles ne touchent plus rien.')
  }
  locker.addEventListener('click', turn)
  /** Réglé à la main : protecteur, cales, pieds. */
  const adjust = (id: ByHand, mm: number) => {
    hands[id] = mm
    scene.adjust(id, mm)
  }
  host.querySelectorAll<HTMLButtonElement>('[data-hand]').forEach((b) =>
    b.addEventListener('click', () => {
      const [id, way] = (b.dataset.hand ?? '').split(':') as [ByHand, string]
      const { min, max, step: by } = BY_HAND[id]
      const to = Math.min(max, Math.max(min, hands[id] + Number(way) * by))
      if (to === hands[id]) return say(Number(way) > 0 ? 'Tout en haut.' : 'Tout en bas.')
      const why = id === 'protecteur' ? refusal(path.at(-1) ?? now, to) || refusal(now, to) : ''
      if (why) return say(why)
      say('Réglé à la main', id === 'pieds' ? 'Tourne l’écrou du dessous, puis bloque avec celui du dessus.' : 'Desserre la molette, fais glisser, resserre. Fraise arrêtée.')
      adjust(id, to)
    }),
  )
  HANDS.forEach((id) => adjust(id, BY_HAND[id].start))
  query('[data-go="change"]', host).addEventListener('click', () => goTo(CHANGE))
  query('[data-go="rest"]', host).addEventListener('click', () => goTo(REST))
  const toggle = () => {
    if (!spinning && now.height > LIFT.work) {
      scene.tell({ say: 'Refusé : la pince est sortie de la table.' })
      return say('Refusé : la pince est sortie, on ne démarre pas.')
    }
    path = []
    scene.tell({ mode: 'Idle' })
    spin(!spinning)
    if (spinning) say('Fraise en route', `${ROUTER.rpm.toLocaleString('fr-FR')} tours par minute : on ne voit plus les dents. Les réglages sont bloqués. En vrai, c’est toi qui la lances et l’arrêtes, à son bouton.`)
    else say('')
  }
  spinner.addEventListener('click', toggle)
  scene.onPhone((act, live) => {
    if (act.do === 'pas') scene.tell({ steps: { ...live.steps, [act.axis]: act.step } })
    if (act.do === 'serrure') toggle()
    // ces deux écrans-là n'existent pas sur le téléphone dessiné ; n'ouvre rien à côté, à la demande de l'utilisateur
    if (act.do === 'reglages' || act.do === 'zeros') return say(act.do === 'zeros' ? 'Trouver les zéros' : 'Choisir la fraise', 'Cet écran s’ouvre sur le vrai téléphone. Pour l’essayer sans machine : page Logiciel, « L’essayer ici ».')
    if (!free(live)) return
    if (act.do === 'va') {
      if (act.way === 'bas') return goTo({ ...now, height: LIFT.min })
      if (held && now.fence < FENCE.clear) return scene.tell({ say: HELD })
      return goTo({ height: LIFT.max, fence: Math.max(now.fence, FENCE.clear) })
    }
    if (act.do !== 'bouge') return
    const move = nudge(live, act.axis, act.by)
    if ('why' in move) scene.tell({ say: move.why })
    else goTo({ ...now, [act.axis]: act.axis === 'fence' ? move.to + live.shift : move.to })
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
      scene.power(true)
      spin(false)
      draw()
    },
    close: () => {
      if (!active) return
      active = false
      scene.power(false)
      path = []
      scene.tell({ mode: 'Idle' })
      spin(false)
      now = { ...REST }
      scene.tell({ shift: 0 })
      HANDS.forEach((id) => adjust(id, BY_HAND[id].start))
      lock(false)
      say('')
      scene.pose(REST.height, REST.fence)
    },
  }
}
