import { CUTTERS } from '../calc/rack.ts'
import type { Tool } from './types.ts'

/** Les fraises de la caisse, plus une droite de 12 ; choisies par leur nom : plusieurs ont le même diamètre. */
export const TOOLS: Tool[] = [...CUTTERS.map(({ label, diameter }) => ({ label, diameter })), { label: 'Droite de 12 mm', diameter: 12 }].sort((a, b) => a.diameter - b.diameter)
export const USUAL = 12
/** Durées, en ms : refus affiché, ou deuxième appui attendu ; boutons débloqués sans appui ; image de l'essai. */
export const [WARN, AWAKE, FRAME] = [4000, 60000, 50]
/** Consigne de fin de trajet : personne ne fixe l'écran pendant une demi-minute. */
export const LONG = 12000
/** Page de FluidNC, gardée sur la carte à côté de l'application (`.gz` sur la carte). */
export const FLUIDNC = 'fluidnc.html'
/** Hauteur de l'écran du téléphone de la vue 3D, en unités du style. */
export const PHONE_HEIGHT = 485
