import type { Live } from '../../helpers/state.ts'
import type { Act } from '../../types.ts'

/** `settings` : avec le bouton des réglages ; pas sur le téléphone de la vue 3D, où il ne servirait à rien. */
export type ScreenProps = { live: Live; onAct: (act: Act) => void; settings?: boolean }
