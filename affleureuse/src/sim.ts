import { query } from '#lib/ui'
import { FEET, LIFT, ROUTER } from './calc/layout.ts'
import { dropped, type Guide } from './app/helpers/guide.ts'
import { HELD } from './app/helpers/state.ts'
import { type Board, createBoard } from './board.ts'
import { BLOCKS, CHANGE, clampPose, type Pose, refusal, REST, route } from './calc/moves.ts'
import type { Stage } from './machine.ts'
import type { News } from './phone.ts'
import { createTester, stageOf } from './stage.ts'

/** Vitesse de l'affleureuse, à vide, d'après sa plaque : 32 000 tours par minute, en radians par seconde. */
const TURN = (ROUTER.rpm / 60) * 2 * Math.PI

/** La carte simulée va cinq fois plus vite que la vraie, pour ne pas attendre. */
const PACE = 5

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
  /** Téléphone allumé : l'application, ses ordres à la carte et où elle en est ; null : écran noir. */
  power: (on: { onOrder: (order: string) => void; onNews: (news: News) => void } | null) => void
  /** Réponse de la carte à l'application. */
  say: (line: string) => void
  /** Mise à zéro : ce que montre la machine ; null : tout est rangé. */
  zeroing: (stage: Stage | null) => void
}

/**
 * Page « Simulation ». Le téléphone porte la vraie application, reliée à une carte simulée (`board.ts`) : c'est elle qui fait bouger la machine.
 * La colonne : ce qu'on fait à la main sur la vraie machine, et des raccourcis pour la bouger.
 */
export const createSim = (host: HTMLElement, scene: SimScene) => {
  host.innerHTML = `
    <p class="hint">Le téléphone sur la butée porte la vraie application, et elle commande la machine : vue Téléphone.</p>
    <section class="move" data-restart hidden><strong>Carte en pause</strong>
      <div class="row"><button type="button">Éteindre, rallumer et refaire $H</button></div></section>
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
  const restart = query('[data-restart]', host)
  let held = false
  let spinning = false
  let guide: Guide | null = null
  let ready = false
  /** Page ouverte : la carte, et la main qui essaie le contact. */
  let live: { board: Board; test: ReturnType<typeof createTester> } | null = null
  const hands: Record<ByHand, number> = { protecteur: 0, presseurs: 0, pieds: FEET.rise }

  const say = (title: string, text = '') => {
    // vide : l'encadré disparaît
    if (!title) return note.replaceChildren()
    const b = document.createElement('strong')
    b.textContent = title
    note.replaceChildren(b, ...(text ? [document.createElement('br'), text] : []))
  }
  /** Fraise en route, ou guide des zéros en cours : la colonne ne bouge plus rien. */
  const freeze = () => {
    host.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = !restart.contains(b) && (guide !== null || (spinning && b !== spinner))))
  }
  const spin = (on: boolean) => {
    spinning = on
    scene.whirl(on)
    spinner.setAttribute('aria-pressed', String(on))
    spinner.textContent = on ? 'Arrêter la fraise' : 'Lancer la fraise'
    freeze()
  }
  const goTo = (to: Pose) => {
    if (!live) return
    const { board } = live
    if (board.mode() === 'Hold') return say('Carte en pause : rallume-la d’abord.')
    const goal = clampPose(to)
    const why = held && Math.abs(goal.fence - board.pose().fence) > 0.001 ? HELD : refusal(goal, hands.protecteur)
    if (why) return say(why)
    say('')
    board.drive(route(board.pose(), goal))
  }
  host.querySelectorAll<HTMLButtonElement>('[data-by]').forEach((b) =>
    b.addEventListener('click', () => {
      if (!live) return
      const [axis, by] = (b.dataset.by ?? '').split(':') as [keyof Pose, string]
      const from = live.board.goal()
      goTo({ ...from, [axis]: from[axis] + Number(by) })
    }),
  )
  /** Molettes de la butée : la carte les voit par leurs contacts, et l'application par la carte. */
  const lock = (on: boolean) => {
    held = on
    scene.lock(on)
    live?.board.touch('0', on)
    locker.setAttribute('aria-pressed', String(on))
    locker.textContent = on ? 'Débloquer' : 'Bloquer'
  }
  locker.addEventListener('click', () => {
    if (live && live.board.mode() !== 'Idle') return say('Attends que la machine s’arrête.')
    lock(!held)
    say(held ? 'Butée bloquée' : 'Butée libre', held ? 'Les deux vis poussent sur le plateau. Les moteurs ne la bougent plus, et l’application le voit.' : 'Les deux vis sont remontées : elles ne touchent plus rien.')
  })
  /** Réglé à la main : protecteur, cales, pieds. */
  const adjust = (id: ByHand, mm: number) => {
    hands[id] = mm
    scene.adjust(id, mm)
  }
  host.querySelectorAll<HTMLButtonElement>('[data-hand]').forEach((b) =>
    b.addEventListener('click', () => {
      if (!live) return
      const [id, way] = (b.dataset.hand ?? '').split(':') as [ByHand, string]
      const { min, max, step: by } = BY_HAND[id]
      const to = Math.min(max, Math.max(min, hands[id] + Number(way) * by))
      if (to === hands[id]) return say(Number(way) > 0 ? 'Tout en haut.' : 'Tout en bas.')
      const why = id === 'protecteur' ? refusal(live.board.goal(), to) || refusal(live.board.pose(), to) : ''
      if (why) return say(why)
      say('Réglé à la main', id === 'pieds' ? 'Tourne l’écrou du dessous, puis bloque avec celui du dessus.' : 'Desserre la molette, fais glisser, resserre. Fraise arrêtée.')
      adjust(id, to)
    }),
  )
  HANDS.forEach((id) => adjust(id, BY_HAND[id].start))
  query('[data-go="change"]', host).addEventListener('click', () => goTo(CHANGE))
  query('[data-go="rest"]', host).addEventListener('click', () => goTo(REST))
  spinner.addEventListener('click', () => {
    if (!live) return
    if (!spinning && live.board.pose().height > LIFT.work) return say('Refusé : la pince est sortie, on ne démarre pas.')
    if (!spinning && live.board.mode() !== 'Idle') return say('Attends que la machine s’arrête.')
    spin(!spinning)
    if (!spinning) return say('')
    say('Fraise en route', ready ? 'L’application ne le voit pas : en vrai, touche d’abord « Je lance la fraise » sur le téléphone, pour bloquer ses boutons.' : `${ROUTER.rpm.toLocaleString('fr-FR')} tours par minute : on ne voit plus les dents. En vrai, c’est toi qui la lances et l’arrêtes, à son bouton.`)
  })
  query('button', restart).addEventListener('click', () => {
    live?.board.stop()
    restart.hidden = true
    say('Carte rallumée', 'Sa position est retrouvée.')
  })

  /** Nouvelles de l'application : les gestes que le guide demande sont faits ici, sur la machine. */
  const hear = (news: News) => {
    if (news.ready && spinning) {
      spin(false)
      say('Fraise arrêtée', 'Tu viens de le dire à l’application.')
    }
    ready = news.ready
    const before = guide
    guide = news.guide
    if (guide && !before) {
      spin(false)
      lock(false)
      adjust('presseurs', 0)
      say('Guide des zéros', 'Suis-le sur le téléphone : la machine fait les gestes demandés.')
    }
    if (Boolean(guide) !== Boolean(before)) freeze()
    if (guide?.kind === before?.kind && guide?.step === before?.step && Boolean(guide) === Boolean(before)) return
    const raise = guide ? dropped(guide) : 0
    if (guide || before) {
      if (hands.protecteur !== raise) adjust('protecteur', raise)
      scene.zeroing(guide ? stageOf(guide) : null)
    }
    if (!guide) say('')
  }
  scene.onFrame((seconds) => {
    if (!live) return
    const { board, test } = live
    if (spinning) scene.spin(seconds * TURN)
    test(guide, seconds)
    const old = board.pose()
    if (!board.play(seconds)) return
    const now = board.pose()
    const why = guide ? '' : refusal(now, hands.protecteur)
    // l'application ne voit pas où est le protecteur : en vrai non plus
    if (why && !refusal(old, hands.protecteur)) {
      board.stop()
      say('Arrêté : en vrai, la fraise toucherait le protecteur', 'L’application ne sait pas que tu l’as baissé.')
    }
    scene.pose(now.height, now.fence)
  })
  return {
    open: () => {
      if (live) return
      const board = createBoard(REST, scene.say, { pace: PACE })
      live = { board, test: createTester(board) }
      scene.power({
        onOrder: (order) => {
          board.hear(order)
          restart.hidden = board.mode() !== 'Hold'
        },
        onNews: hear,
      })
    },
    close: () => {
      if (!live) return
      live = null
      scene.power(null)
      if (guide) scene.zeroing(null)
      ;[guide, ready] = [null, false]
      restart.hidden = true
      spin(false)
      HANDS.forEach((id) => adjust(id, BY_HAND[id].start))
      lock(false)
      say('')
      scene.pose(REST.height, REST.fence)
    },
  }
}
