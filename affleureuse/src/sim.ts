import { query } from '#lib/ui'
import { CHANGE, clampPose, LESSON, lessonAt, type Pose, refusal, REST, route, step } from './calc/moves.ts'

interface SimScene {
  pose: (height: number, fence: number) => void
  spin: (angle: number) => void
  onFrame: (tick: (seconds: number) => void) => void
  /** Plaque et pince en place, vue rapprochée. */
  showZero: (on: boolean) => void
  /** Le courant passe : fils, pince et plaque en vert. */
  light: (on: boolean) => void
  /** Ce que l'application du téléphone reçoit de la carte. */
  tell: (state: { mode?: string; probe?: boolean }) => void
}

/** Page « Simulation » : un bouton par mouvement, et la démonstration du zéro. */
export const createSim = (host: HTMLElement, scene: SimScene) => {
  host.innerHTML = `
    <section class="move"><strong>Fraise</strong> <output data-out="height"></output>
      <div class="row"><button type="button" data-by="height:5">Monter</button><button type="button" data-by="height:-5">Descendre</button><button type="button" data-spin aria-pressed="false">Faire tourner</button></div></section>
    <section class="move"><strong>Butée</strong> <output data-out="fence"></output>
      <div class="row"><button type="button" data-by="fence:10">Reculer</button><button type="button" data-by="fence:-10">Avancer</button></div></section>
    <section class="move"><strong>Aller à</strong>
      <div class="row"><button type="button" data-go="change">Changer de fraise</button><button type="button" data-go="rest">Repos</button></div></section>
    <section class="move"><strong>Zéro de la fraise</strong>
      <div class="row"><button type="button" data-lesson aria-pressed="false">Montrer comment marche la plaque</button></div></section>
    <p id="step" role="status"></p>`
  const note = query('#step', host)
  const [spinner, teach] = [query('[data-spin]', host), query('[data-lesson]', host)]
  let active = false
  let now: Pose = { ...REST }
  let path: Pose[] = []
  let spinning = false
  /** Temps écoulé de la démonstration ; null : elle ne joue pas. */
  let lesson: number | null = null
  let shown = -1

  const say = (title: string, text = '') => {
    const b = document.createElement('strong')
    b.textContent = title
    note.replaceChildren(b, ...(text ? [document.createElement('br'), text] : []))
  }
  const draw = () => {
    scene.pose(now.height, now.fence)
    query('[data-out="height"]', host).textContent = `${now.height.toFixed(0)} mm ${now.height < 0 ? 'sous la table' : 'au-dessus de la table'}`
    query('[data-out="fence"]', host).textContent = `à ${now.fence.toFixed(0)} mm de l’axe`
  }
  const spin = (on: boolean) => {
    spinning = on
    spinner.setAttribute('aria-pressed', String(on))
  }
  const endLesson = () => {
    if (lesson === null) return
    lesson = null
    shown = -1
    teach.setAttribute('aria-pressed', 'false')
    scene.light(false)
    scene.tell({ mode: 'Idle', probe: false })
    scene.showZero(false)
    now = { height: 0, fence: 70 }
    draw()
  }
  const goTo = (to: Pose) => {
    endLesson()
    const goal = clampPose(to)
    const why = refusal(goal)
    if (why) return say(why)
    if (spinning) {
      spin(false)
      say('Fraise arrêtée', 'On ne bouge jamais les réglages fraise en route.')
    } else say('')
    path = route(now, goal)
    scene.tell({ mode: 'Run' })
  }
  host.querySelectorAll<HTMLButtonElement>('[data-by]').forEach((b) =>
    b.addEventListener('click', () => {
      const [axis, by] = (b.dataset.by ?? '').split(':') as [keyof Pose, string]
      const from = path.at(-1) ?? now
      goTo({ ...from, [axis]: from[axis] + Number(by) })
    }),
  )
  query('[data-go="change"]', host).addEventListener('click', () => goTo(CHANGE))
  query('[data-go="rest"]', host).addEventListener('click', () => goTo(REST))
  spinner.addEventListener('click', () => {
    endLesson()
    if (!spinning && now.height > 40) return say('Refusé : la pince est sortie, on ne démarre pas.')
    path = []
    scene.tell({ mode: 'Idle' })
    say('')
    spin(!spinning)
  })
  teach.addEventListener('click', () => {
    if (lesson !== null) {
      endLesson()
      return say('')
    }
    path = []
    spin(false)
    lesson = 0
    teach.setAttribute('aria-pressed', 'true')
  })
  const play = (seconds: number) => {
    if (lesson === null) return
    lesson += seconds
    const at = lessonAt(lesson)
    if (!at) return endLesson()
    const l = LESSON[at.index]
    now = { height: at.height, fence: 70 }
    if (at.index !== shown) {
      // la vue reste sur la plaque du début à la fin ; seule la mise en place change
      if (l.placed !== (LESSON[shown]?.placed ?? null)) scene.showZero(l.placed)
      scene.light(l.live)
      scene.tell({ mode: l.from === l.to ? 'Idle' : 'Run', probe: l.live })
      shown = at.index
      say(`${at.index + 1}/${LESSON.length}. ${l.title}`, l.text)
    }
    draw()
  }
  scene.onFrame((seconds) => {
    if (!active) return
    if (lesson !== null) return play(seconds)
    if (spinning) scene.spin(seconds * 12)
    if (!path.length) return
    now = step(now, path[0], seconds)
    if (now.height === path[0].height && now.fence === path[0].fence) path.shift()
    if (!path.length) scene.tell({ mode: 'Idle' })
    draw()
  })
  return {
    open: () => {
      active = true
      draw()
    },
    close: () => {
      if (!active) return
      endLesson()
      active = false
      path = []
      scene.tell({ mode: 'Idle', probe: false })
      spin(false)
      now = { ...REST }
      say('')
      scene.pose(REST.height, REST.fence)
    },
  }
}
