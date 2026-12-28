import type { Limits } from '../../helpers/state.ts'
import type { Tool } from '../../types.ts'

export type SettingsProps = { tool: Tool; zeroed: boolean; trial: boolean; limits: Limits; onSave: (tool: Tool, zeroed: boolean, limits: Limits) => void; onZeros: (tool: Tool, zeroed: boolean, limits: Limits) => void; onFluidnc: () => Promise<boolean>; onClose: () => void }
