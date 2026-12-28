import type { Way } from '../../helpers/state.ts'

/** `asked` : premier appui fait ; `there` : déjà à ce bout de la course. */
export type TripsProps = { asked: Way | null; disabled: boolean; there: Way | null; onAsk: (way: Way) => void; onGo: (way: Way) => void }
