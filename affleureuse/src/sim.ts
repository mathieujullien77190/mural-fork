import { createPlayer, playerHtml, query } from '#lib/ui'
import { buildCycle, poseAt, REST, stepAt } from './calc/cycle.ts'

interface SimScene {
  pose: (height: number, fence: number) => void
  spin: (angle: number) => void
  onFrame: (tick: (seconds: number) => void) => void
}

/** Page « Simulation » : un travail complet, lu dans le temps. */
export const createSim = (host: HTMLElement, scene: SimScene) => {
  host.innerHTML = `
    <p class="hint">Un travail complet : une feuillure, puis un changement de fraise. La rotation de la fraise est ralentie.</p>
    ${playerHtml.buttons}
    ${playerHtml.progress}
    <section id="step"><strong></strong><p></p><code></code></section>`
  const [title, text, code] = [query('#step strong', host), query('#step p', host), query('#step code', host)]
  // un cycle court : la vraie vitesse convient
  query<HTMLSelectElement>('[data-player="speed"]', host).replaceChildren(...[1, 2, 5].map((v) => new Option(v === 1 ? 'Vraie vitesse' : `× ${v}`, String(v))))
  const steps = buildCycle()
  const last = steps[steps.length - 1]
  let active = false
  const player = createPlayer(host, (time) => {
    if (!active) return
    const [step, pose] = [stepAt(steps, time), poseAt(steps, time)]
    title.textContent = `${steps.indexOf(step) + 1}/${steps.length}. ${step.title}`
    text.textContent = step.text
    code.textContent = step.code ?? ''
    code.hidden = !step.code
    scene.pose(pose.height, pose.fence)
    if (step.spin) scene.spin(0.2)
  }, 'Lancer')
  player.load(last.start + last.duration)
  scene.onFrame((seconds) => active && player.tick(seconds))
  return {
    open: () => {
      active = true
      player.refresh()
    },
    close: () => {
      active = false
      player.pause()
      scene.pose(REST.height, REST.fence)
    },
  }
}
