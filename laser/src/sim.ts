import { pathAt } from '#lib/path'
import { clock, createPlayer, playerHtml, query } from '#lib/ui'
import { aimAt, LASER_X, LID, WOOD } from './calc/layout.ts'
import { buildPath, CUTS, cutOf, JOBS, type LaserPath } from './calc/motion.ts'

export interface SimScene {
  pose: (beam: number, head: number, thick: number, fire: boolean) => void
  lid: (angle: number) => void
  /** Traits coupés jusqu'au point `index`, puis jusqu'à (x, z). */
  setPath: (p: LaserPath | null, passes: number) => void
  burn: (index: number, x: number, z: number) => void
  onFrame: (tick: (seconds: number) => void) => void
}
/** Départ : on pose la plaque capot ouvert, on règle la hauteur, on ferme. */
const OPENING = 12

/** Page « Simulation » : un travail complet, aux vraies vitesses. */
export const createSim = (host: HTMLElement, scene: SimScene) => {
  host.innerHTML = `
    <label class="field">Travail<select id="sim-job">${JOBS.map((j) => `<option value="${j.id}">${j.label}</option>`).join('')}</select></label>
    <label class="field">Contreplaqué<select id="sim-thick">${CUTS.map((c) => `<option value="${c.thick}"${c.thick === WOOD.thick ? ' selected' : ''}>${c.thick} mm : ${c.passes > 1 ? `${c.passes} passes` : 'une passe'}, ${c.speed.toLocaleString('fr-FR')} mm/min</option>`).join('')}</select></label>
    <p id="sim-note" class="hint" role="status"></p>
    ${playerHtml.buttons}
    ${playerHtml.progress}
    <section id="step"><strong></strong><p></p></section>`
  const [job, thick, note, step] = [query<HTMLSelectElement>('#sim-job', host), query<HTMLSelectElement>('#sim-thick', host), query('#sim-note', host), query('#step', host)]
  const [title, text] = [query('strong', step), query('p', step)]
  let path: LaserPath | null = null
  let active = false
  const wood = () => Number(thick.value)
  const say = (a: string, b: string, on = false) => {
    if (title.textContent !== a) title.textContent = a
    if (text.textContent !== b) text.textContent = b
    step.dataset.on = on ? '1' : '0'
  }
  const player = createPlayer(host, (time) => {
    if (!active || !path) return
    const total = path.time[path.time.length - 1]
    const t = Math.min(total, Math.max(0, time - OPENING))
    const p = pathAt(path, t)
    const next = Math.min(p.index + 1, path.x.length - 1)
    const pass = path.pass[next]
    const running = time > OPENING && t < total
    const fire = running && pass > 0
    const at = aimAt(p.x, p.y)
    // ouvert au début, fermé avant que quoi que ce soit bouge, rouvert à la fin
    const k = time < OPENING - 3 ? 1 : time < OPENING ? (OPENING - time) / 3 : time > OPENING + total + 6 ? Math.min(1, (time - OPENING - total - 6) / 3) : 0
    scene.lid(LID.open * k * k * (3 - 2 * k))
    scene.pose(at.beam, at.head, wood(), fire)
    scene.burn(p.index, p.x, p.y)
    if (k > 0 && time < OPENING) say('Capot ouvert : courant du laser coupé', 'Pose la plaque, glisse la jauge entre le bois et le module, serre les quatre molettes. Aspiration et air en marche, puis ferme.')
    else if (fire) say(`Coupe, passe ${pass} sur ${cutOf(wood()).passes}`, 'Reste devant, l’extincteur à portée. Une petite flamme est normale, une flamme qui reste ne l’est pas : arrêt d’urgence.', true)
    else if (running) say('Déplacement', 'Laser éteint.')
    else say('Fini : attends avant d’ouvrir', 'Laisse l’aspiration tourner une minute, puis ouvre et vérifie qu’aucune braise ne reste dans le bac.')
  }, 'Lancer')
  const refresh = () => {
    const j = JOBS.find((e) => e.id === job.value) ?? JOBS[0]
    const cut = cutOf(wood())
    path = buildPath(j, cut)
    const total = path.time[path.time.length - 1]
    note.textContent = `${j.note} ${(path.ink / cut.passes / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} m de coupe, ${clock(total)}. Vitesses estimées, à refaire avec des chutes.`
    player.load(total + OPENING + 10)
    if (!active) return
    scene.setPath(path, cut.passes)
    player.refresh()
  }
  job.addEventListener('change', refresh)
  thick.addEventListener('change', refresh)
  scene.onFrame((seconds) => active && player.tick(seconds))
  refresh()
  return {
    open: () => {
      if (active) return
      active = true
      refresh()
    },
    close: () => {
      if (!active) return
      active = false
      player.pause()
      scene.setPath(null, 1)
      scene.lid(0)
      scene.pose(-LASER_X, 0, WOOD.thick, false)
    },
  }
}
