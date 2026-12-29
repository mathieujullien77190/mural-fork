import type { Live } from '../../helpers/state.ts'
import type { Act } from '../../types.ts'

export type ScreenProps = { live: Live; onAct: (act: Act) => void }
