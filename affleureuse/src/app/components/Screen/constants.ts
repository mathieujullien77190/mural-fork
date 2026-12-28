/** Les deux moitiés de l'écran, dans l'ordre de `measures`. `less`, `more` : noms des deux boutons. */
export const SIDES = [
  { axis: 'height', less: 'Descendre', more: 'Monter' },
  { axis: 'fence', less: 'Avancer', more: 'Reculer' },
] as const
