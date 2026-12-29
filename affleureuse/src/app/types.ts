import type { Guide } from './helpers/guide.ts'
import type { Live, Way } from './helpers/state.ts'

/** Ce que demande un bouton de l'écran. `by` : chemin, en mm ; `zeros` : ouvre le guide ; `va` : tout en haut ou tout en bas. */
export type Act = { do: 'reglages' | 'zeros' | 'serrure' } | { do: 'pas'; axis: 'height' | 'fence'; step: number } | { do: 'bouge'; axis: 'height' | 'fence'; by: number } | { do: 'va'; way: Way }
/** Tout ce que l'application affiche. `zeroed` : zéro de la hauteur fait avec la fraise montée. */
export type State = { live: Live; zeroed: boolean; guide: Guide | null }
