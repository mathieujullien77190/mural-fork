import type { Limits } from '../../helpers/state.ts'

export type SettingsProps = { zeroed: boolean; limits: Limits; onSave: (zeroed: boolean, limits: Limits) => void; onFluidnc: () => Promise<boolean>; onClose: () => void }
