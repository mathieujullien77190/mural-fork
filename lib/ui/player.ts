import { query } from './dom.ts'
import { clock } from './format.ts'

/** Boutons et avancement ; à poser dans la page avant `createPlayer`. */
export const playerHtml = {
  buttons: `<div class="row"><button type="button" data-player="play">Dessiner</button><button type="button" data-player="reset">Recommencer</button>
      <select data-player="speed" aria-label="Vitesse">${[1, 5, 20, 60, 200, 1000].map((v) => `<option value="${v}"${v === 20 ? ' selected' : ''}>${v === 1 ? 'Vraie vitesse' : `× ${v}`}</option>`).join('')}</select></div>`,
  progress: '<label>Avancement <output data-player="time"></output><input data-player="progress" type="range" min="0" max="1000" value="0" /></label>',
}

/** Lecture d'un travail dans le temps. `show` place la machine à l'heure donnée (s) ; `start` : mot du bouton de départ. */
export const createPlayer = (host: HTMLElement, show: (time: number) => void, start = 'Dessiner') => {
  const $ = <T extends HTMLElement>(name: string) => query<T>(`[data-player="${name}"]`, host)
  const [play, progress, speed] = [$<HTMLButtonElement>('play'), $<HTMLInputElement>('progress'), $<HTMLSelectElement>('speed')]
  let [time, total, playing] = [0, 0, false]
  const refresh = () => {
    show(time)
    progress.value = String(total ? (time / total) * 1000 : 0)
    $('time').textContent = `${clock(time)} / ${clock(total)}`
  }
  const setPlaying = (on: boolean) => {
    playing = on
    play.textContent = on ? 'Pause' : time > 0 && time < total ? 'Continuer' : start
  }
  const jump = (to: number) => {
    time = to
    setPlaying(false)
    refresh()
  }
  play.addEventListener('click', () => {
    if (time >= total) time = 0
    setPlaying(!playing)
    refresh()
  })
  $('reset').addEventListener('click', () => jump(0))
  progress.addEventListener('input', () => jump((Number(progress.value) / 1000) * total))
  return {
    /** Nouveau dessin, de `duration` secondes : retour au début. */
    load: (duration: number) => {
      total = duration
      time = 0
      setPlaying(false)
    },
    refresh,
    pause: () => setPlaying(false),
    /** À appeler à chaque image, avec le temps passé (s). */
    tick: (seconds: number) => {
      if (!playing) return
      time = Math.min(total, time + seconds * Number(speed.value))
      if (time >= total) setPlaying(false)
      refresh()
    },
  }
}
