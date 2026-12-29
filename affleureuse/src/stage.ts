import { current, type Guide, STEPS } from './app/helpers/guide.ts'
import type { Stage } from './machine.ts'

// Mise à zéro de la page Simulation : ce que la machine montre à chaque étape du guide. La vue ne bouge pas et rien ne se cache : comme en vrai, à la demande de l'utilisateur.

/** Ce que la machine montre à cette étape. */
export const stageOf = (g: Guide): Stage => {
  const step = current(g)
  const list = g.kind ? STEPS[g.kind] : []
  const from = (show: string) => list.findIndex((s) => s.show === show)
  const inPlace = g.kind !== null && step?.task !== 'fin'
  const clipped = inPlace && g.step >= list.findIndex((s) => s.task === 'monte')
  return {
    black: inPlace && g.step >= from('noire'),
    blue: clipped ? 'fraise' : step?.task === 'contact' ? 'essai' : 'rangee',
    rod: g.kind === 'butee' && g.step >= from('fraise'),
  }
}
