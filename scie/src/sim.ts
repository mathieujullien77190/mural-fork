import { createPlayer, nb, playerHtml, query } from '#lib/ui'
import { SPEED, START_CUT } from './calc/fence.ts'
import { LEVEL, RANGE, turns, verdicts, type Heights } from './calc/levels.ts'
import type { Layout } from './calc/layout.ts'
import { advice, duration, JOBS, mostCut, poseAt, type Job } from './calc/work.ts'
import type { Work } from './work.ts'

interface SimScene {
  plan: () => Layout
  level: (heights: Heights) => void
  slide: (cut: number) => { cut: number; min: number; max: number }
  work: (w: Work | null) => void
  aimWork: (j: Job) => void
  onFrame: (run: (seconds: number) => void) => void
}
const NAMES: Record<keyof Heights, [label: string, screws: string]> = {
  pieds: ['Toute la table, par les pieds', 'les 9 pieds ensemble'],
  scie: ['Scie', 'ses 4 tiges ensemble'],
  droite: ['Rallonge de droite, avec le rail de devant', 'ses 6 tiges ensemble'],
  sortie: ['Table de sortie, avec le rail de derrière', 'toutes ses tiges ensemble'],
}
const KEYS = Object.keys(NAMES) as (keyof Heights)[]
/** Vitesse des réglages dans la vue (mm/s) : plus vite qu'en vrai. */
const RISE = 4

/** Page « Simulation » : monter ou descendre chaque pièce réglable, et voir ce que ça donne ; faire avancer le guide. */
export const createSim = (host: HTMLElement, scene: SimScene) => {
  host.innerHTML = `
    <h3>Couper</h3>
    <label>Bois <select data-job>${JOBS.map((j) => `<option value="${j.id}">${j.label}</option>`).join('')}<option value="">Rien</option></select></label>
    <div data-work>
      ${playerHtml.buttons}${playerHtml.progress}
      <p data-phase aria-live="polite"></p>
      <label data-stands><input type="checkbox" checked /> Servantes à rouleau</label>
      <div data-advice></div>
      <p class="hint">Vitesses et poids estimés. Planche de 18 mm, chevron dégauchi à 58 × 64 mm.</p>
    </div>
    <label data-guide>Guide, largeur de coupe <output data-out="cut"></output><input type="range" data-cut step="1" /></label>
    <h3>Régler les hauteurs</h3>
    <p class="hint">Chaque curseur tourne toutes les tiges d’une pièce à la fois : elle monte ou descend sans pencher.</p>
    ${KEYS.map((k) => `<label>${NAMES[k][0]} <output data-out="${k}"></output><input type="range" data-height="${k}" min="${RANGE[k][0]}" max="${RANGE[k][1]}" step="0.1" value="0" /></label>`).join('')}
    <div class="row">
      <button type="button" data-do="match">Régler sur la scie</button>
      <button type="button" data-do="reset">Tout remettre</button>
    </div>
    <div data-verdict aria-live="polite"></div>
    <p class="hint" data-total></p>
    <h3>Guide motorisé</h3>
    <div class="row"><button type="button" data-do="run" aria-pressed="false">Aller-retour du guide</button></div>
    <p class="hint">À la vitesse des moteurs, une fois le kit posé. En vrai, le guide ne bouge que lame arrêtée.</p>`
  const input = (k: keyof Heights) => query<HTMLInputElement>(`[data-height="${k}"]`, host)
  const cutInput = query<HTMLInputElement>('[data-cut]', host)
  const run = query('[data-do="run"]', host)
  let [now, goal]: [Heights, Heights | null] = [{ ...LEVEL }, null]
  let [cut, way, active] = [START_CUT, 0, false]
  // ---- coupe d'un bois ----
  const [jobs, stands] = [query<HTMLSelectElement>('[data-job]', host), query<HTMLInputElement>('[data-stands] input', host)]
  const speed = query<HTMLSelectElement>('[data-player="speed"]', host)
  speed.value = '5'
  let [job, clock]: [Job | null, number] = [JOBS[0], 0]
  const lines = (list: { ok: boolean; text: string }[]) =>
    list.map(({ ok, text }) => {
      const p = document.createElement('p')
      p.className = `verdict${ok ? '' : ' bad'}`
      p.textContent = text
      return p
    })
  const PHASES = { serrage: 'Serrage : les deux cales descendent sur le bois.', avant: 'Le bois arrive sur la lame.', coupe: 'Coupe en cours.', fini: 'Coupe finie : arrête la scie, et attends que la lame ne tourne plus.' }
  const showWork = () => {
    if (!active) return
    scene.work(job && { job, cut: job.kind === 'guide' ? cut : job.cut, time: clock, stands: stands.checked })
    if (job) query('[data-phase]', host).textContent = PHASES[poseAt(job, cut, clock).phase]
  }
  const showAdvice = () => {
    if (job) query('[data-advice]', host).replaceChildren(...lines(advice(scene.plan(), job, cut, stands.checked)))
  }
  const player = createPlayer(host, (time) => {
    clock = time
    showWork()
  }, 'Couper')
  /** Change de bois : tout au début, le guide à sa place. */
  const pickJob = (aim = true) => {
    job = JOBS.find((j) => j.id === jobs.value) ?? null
    query('[data-work]', host).hidden = !job
    query('[data-guide]', host).hidden = job?.kind === 'traineau'
    query('[data-stands]', host).hidden = job?.kind !== 'guide'
    if (job) {
      if (job.kind === 'guide') {
        cut = job.cut
        showCut()
      }
      player.load(duration(job))
      player.refresh()
      if (aim) scene.aimWork(job)
    }
    showWork()
    showAdvice()
  }
  const showCut = () => {
    if (job?.kind === 'guide') cut = Math.min(cut, mostCut(job))
    const at = scene.slide(cut)
    if (job?.kind === 'guide') at.max = Math.min(at.max, mostCut(job))
    cut = at.cut
    ;[cutInput.min, cutInput.max, cutInput.value] = [at.min, at.max, at.cut].map(String)
    query('[data-out="cut"]', host).textContent = `${nb(cut)} mm`
    return at
  }
  jobs.addEventListener('change', () => {
    stop()
    pickJob()
  })
  stands.addEventListener('change', () => {
    showWork()
    showAdvice()
  })
  const show = () => {
    scene.level(now)
    for (const k of KEYS) {
      input(k).value = String(now[k])
      const v = Math.round(now[k] * 10) / 10
      query(`[data-out="${k}"]`, host).textContent = v ? `${v > 0 ? '+' : '−'}${nb(Math.abs(v), 1)} mm${k === 'pieds' ? '' : ` · ${nb(turns(v), 1)} tour${turns(v) >= 2 ? 's' : ''}`}` : '0 mm'
      input(k).title = NAMES[k][1]
    }
    query('[data-verdict]', host).replaceChildren(
      ...lines(verdicts(scene.plan(), now)),
    )
    query('[data-total]', host).textContent = `Plateau de la scie à ${nb(scene.plan().settings.height + now.pieds + now.scie, 1)} mm du sol.`
  }
  for (const k of KEYS)
    input(k).addEventListener('input', () => {
      goal = null
      now = { ...now, [k]: Number(input(k).value) }
      show()
    })
  const stop = () => {
    way = 0
    run.setAttribute('aria-pressed', 'false')
  }
  cutInput.addEventListener('input', () => {
    stop()
    cut = Number(cutInput.value)
    showCut()
    // une autre largeur : on reprend la coupe au début
    if (job) player.load(duration(job))
    player.refresh()
    showAdvice()
  })
  query('[data-do="match"]', host).addEventListener('click', () => {
    const clamp = (k: 'droite' | 'sortie') => Math.min(RANGE[k][1], Math.max(RANGE[k][0], now.scie))
    goal = { ...now, droite: clamp('droite'), sortie: clamp('sortie') }
  })
  query('[data-do="reset"]', host).addEventListener('click', () => {
    goal = { ...LEVEL }
  })
  run.addEventListener('click', () => {
    if (way) return stop()
    jobs.value = ''
    pickJob()
    way = 1
    run.setAttribute('aria-pressed', 'true')
  })
  scene.onFrame((seconds) => {
    if (!active) return
    player.tick(seconds)
    if (goal) {
      const to = goal
      const step = (k: keyof Heights) => now[k] + Math.sign(to[k] - now[k]) * Math.min(RISE * seconds, Math.abs(to[k] - now[k]))
      now = { pieds: step('pieds'), scie: step('scie'), droite: step('droite'), sortie: step('sortie') }
      if (KEYS.every((k) => now[k] === to[k])) goal = null
      show()
    }
    if (way) {
      cut += way * (SPEED / 60) * seconds
      const { min, max } = showCut()
      if (cut <= min) way = 1
      if (cut >= max) way = -1
    }
  })
  let before = START_CUT
  return {
    open: (at: number) => {
      if (active) return
      ;[active, before, cut] = [true, at, at]
      show()
      pickJob()
      showCut()
    },
    /** Remet tout au niveau, et le guide où il était. */
    close: () => {
      if (!active) return
      player.pause()
      scene.work(null)
      active = false
      stop()
      ;[now, goal] = [{ ...LEVEL }, null]
      scene.level(now)
      scene.slide(before)
    },
  }
}
