/** Les deux grands trajets, dans l'ordre de l'écran. */
export const TRIPS = [
  { way: 'haut', label: 'Changer la fraise' },
  { way: 'bas', label: 'Ranger' },
] as const
/** Après le premier appui : sur le bouton, puis en grand en bas de l'écran. */
export const CONFIRM = 'Confirmer'
export const QUESTIONS = {
  haut: 'Anneau retiré, butée desserrée ? Touche Confirmer : tout monte.',
  bas: 'Clés et mains retirées ? Touche Confirmer : tout descend.',
} as const
