import type { Guide } from './helpers/guide.ts'
import type { Live, Way } from './helpers/state.ts'

/** Ce que demande un bouton de l'écran. `by` : chemin, en mm ; `ici` : la butée est à 0 là où elle se trouve ; `cale` : butée bloquée ou débloquée à la main ; `va` : tout en haut ou tout en bas. */
export type Act = { do: 'reglages' | 'serrure' | 'ici' | 'cale' } | { do: 'pas'; axis: 'height' | 'fence'; step: number } | { do: 'bouge'; axis: 'height' | 'fence'; by: number } | { do: 'va'; way: Way }
export type Tool = { label: string; diameter: number }
/** Tout ce que l'application affiche. `zeroed` : zéro de la hauteur fait avec la fraise choisie. */
export type State = { live: Live; tool: Tool; zeroed: boolean; guide: Guide | null }
