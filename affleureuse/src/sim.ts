import { query } from '#lib/ui'
import { FEET, FENCE, LIFT, ROUTER } from './calc/layout.ts'
import { free, HELD, type Live, nudge } from './app/helpers/state.ts'
import { blocked, current, dropped, type Guide, STEPS } from './app/helpers/guide.ts'
import { type Controller, createController } from './app/helpers/controller.ts'
import type { Steer } from './app/phone.tsx'
import type { Act } from './app/types.ts'
import type { Stage } from './machine.ts'
import { type Look, lookOf, stageOf } from './stage.ts'
import { BLOCKS, CHANGE, clampPose, type Pose, refusal, REST, route, step } from './calc/moves.ts'

/** Vitesse de l'affleureuse, à vide, d'après sa plaque : 32 000 tours par minute, en radians par seconde. */
const TURN = (ROUTER.rpm / 60) * 2 * Math.PI

/** Mise à zéro : la machine va cinq fois plus vite que la vraie. */
const PACE = 5
const CHOICES = [['hauteur', 'La hauteur', 'À chaque changement de fraise.'], ['butee', 'La butée', 'La première fois, avec une tige lisse de 6 mm.']] as const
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
  /** Mise à zéro en cours, sur la machine et sur le téléphone. */
  zeroing: (next: { live: Live; guide: Guide; stage: Stage; steer: Steer } | null) => void
  watch: (where: Look) => void
  /** Bouton touché sur le téléphone dessiné. */
  onPhone: (hear: (act: Act, live: Live) => void) => void
}

/** Page « Simulation » : un bouton par mouvement. */
export const createSim = (host: HTMLElement, scene: SimScene) => {
  host.innerHTML = `
    <section class="move"><strong>Zéros</strong>
      <div class="row"><button type="button" data-zeros>Trouver les zéros</button></div></section>
    <section class="move" data-guide hidden></section>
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
  // ---- mise à zéro : le vrai guide de l'application, branché sur la machine dessinée ----
  const panel = query('[data-guide]', host)
  let trial: Controller | null = null
  let told = ''
  const button = (label: string, press: () => void, off = false) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.disabled = off
    b.addEventListener('click', press)
    return b
  }
  const line = (tag: 'p' | 'li' | 'strong', text: string) => {
    const o = document.createElement(tag)
    o.textContent = text
    return o
  }
  const steering = (c: Controller): Steer => ({ onChoose: c.pickGuide, onNext: c.nextStep, onStop: c.stopGuide, onClose: c.closeGuide })
  /** Le même texte et les mêmes boutons que le téléphone, dans la colonne. */
  const write = (c: Controller, guide: Guide, live: Live) => {
    const step = current(guide)
    const why = step && !guide.busy && step.task !== 'fin' ? live.say || blocked(live, guide) : ''
    const key = [guide.kind, guide.step, guide.busy, why].join()
    if (key === told) return
    told = key
    const row = document.createElement('div')
    row.className = 'row'
    if (!step || !guide.kind) {
      row.append(...CHOICES.map(([kind, title]) => button(title, () => c.pickGuide(kind))), button('Fermer', c.closeGuide))
      return panel.replaceChildren(line('strong', 'Trouver les zéros'), ...CHOICES.map(([, title, note]) => line('p', `${title} : ${note.toLowerCase()}`)), row)
    }
    const list = document.createElement('ul')
    list.append(...step.lines.map((t) => line('li', t)))
    if (guide.busy) row.append(button('Arrêter', c.stopGuide))
    else row.append(...(step.task === 'contact' ? [] : [button(step.button, c.nextStep, Boolean(why))]), button('Quitter', c.closeGuide))
    const text = guide.busy ? line('p', step.busy ?? '') : list
    panel.replaceChildren(line('strong', `${guide.step + 1} / ${STEPS[guide.kind].length} · ${step.title}`), text, ...(step.task === 'contact' ? [line('p', 'J’attends le contact…')] : []), ...(why ? [line('p', why)] : []), row)
  }
  const sections = (guided: boolean) => {
    host.querySelectorAll<HTMLElement>('section').forEach((s) => (s.hidden = guided !== (s === panel)))
  }
  const leaveZeros = () => {
    if (!trial) return
    const { live } = trial.read()
    now = { height: live.carriage, fence: live.fence }
    trial = null
    told = ''
    sections(false)
    adjust('protecteur', 0)
    scene.zeroing(null)
    say(live.say)
    draw()
  }
  const startZeros = () => {
    if (trial) return
    if (spinning) return say('Arrête d’abord la fraise.')
    if (path.length) return say('Attends que la machine s’arrête.')
    say('')
    if (now.height > LIFT.work) return say('Fais d’abord redescendre la fraise.')
    lock(false)
    adjust('protecteur', 0)
    adjust('presseurs', 0)
    ;[seen, drawn] = ['', '']
    trial = createController(null, { ...now })
    trial.openGuide()
    sections(true)
    frameZeros(trial, 0)
  }
  /** Étape et image déjà montrées. */
  let [seen, drawn] = ['', '']
  const frameZeros = (c: Controller, seconds: number) => {
    c.play(seconds, PACE)
    const { live, guide } = c.read()
    if (!guide) return leaveZeros()
    const at = `${guide.kind}${guide.step}`
    if (at !== seen) {
      seen = at
      if (hands.protecteur !== dropped(guide)) adjust('protecteur', dropped(guide))
      scene.watch(lookOf(guide))
    }
    // rien n'a changé : ni la machine ni le téléphone à redessiner
    const key = [at, guide.busy, live.carriage, live.fence, live.say, live.mode].join()
    if (key !== drawn) {
      drawn = key
      scene.zeroing({ live, guide, stage: stageOf(guide), steer: steering(c) })
    }
    write(c, guide, live)
  }
  query('[data-zeros]', host).addEventListener('click', startZeros)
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
    if (act.do === 'zeros') return startZeros()
    // cet écran-là n'existe pas sur le téléphone dessiné ; n'ouvre rien à côté, à la demande de l'utilisateur
    if (act.do === 'reglages') return say('Réglages', 'Sur le vrai téléphone, tu y choisis jusqu’où la fraise peut sortir et rentrer.')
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
    if (trial) return frameZeros(trial, seconds)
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
      leaveZeros()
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
