import type { Live } from './helpers/state.ts'

/** Ce que demande un bouton de l'écran. `by` : chemin, en mm ; `ici` : la butée est à 0 là où elle se trouve. */
export type Act = { do: 'reglages' | 'serrure' | 'ici' } | { do: 'pas'; axis: 'height' | 'fence'; step: number } | { do: 'bouge'; axis: 'height' | 'fence'; by: number }
export type Tool = { label: string; diameter: number }
/** Calibrage de la butée : contact déjà vu, butée en route. */
export type Calibration = { unplugged: boolean; tested: boolean; busy: boolean }
/** Tout ce que l'application affiche. `zeroed` : zéro de la hauteur fait avec la fraise choisie. */
export type State = { live: Live; tool: Tool; zeroed: boolean; square: Calibration | null }
