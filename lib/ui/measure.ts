import type { Measure } from '../three/measure.ts'
import { nb } from './format.ts'

/** Bouton « Mesurer » et son encadré. `use` : l'outil de la vue 3D. */
export const measureButton = (button: HTMLElement, box: HTMLElement, use: (on: boolean, tell: (m: Measure | null) => void) => void) => {
  const tell = (m: Measure | null) => {
    const title = document.createElement('strong')
    title.textContent = m ? `${nb(m.distance, 1)} mm` : 'Mesurer'
    const text = document.createElement('p')
    text.textContent = m
      ? `Largeur ${nb(m.width, 1)}, hauteur ${nb(m.height, 1)}, profondeur ${nb(m.depth, 1)} mm. Clique un autre coin pour recommencer.`
      : 'Clique un coin, puis un deuxième : le rond montre le coin accroché. Échap ou clic droit pour effacer. Tourner la vue marche toujours.'
    box.replaceChildren(title, text)
  }
  const set = (on: boolean) => {
    button.setAttribute('aria-pressed', String(on))
    box.hidden = !on
    use(on, tell)
  }
  button.addEventListener('click', () => set(button.getAttribute('aria-pressed') !== 'true'))
  return {
    off: () => {
      if (button.getAttribute('aria-pressed') === 'true') set(false)
    },
  }
}
