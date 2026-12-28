import type { Live } from '../../helpers/state.ts'
import type { Calibration } from '../../types.ts'

export type SquareProps = { live: Live; calibration: Calibration; onUnplug: (unplugged: boolean) => void; onLaunch: () => void; onClose: () => void }
