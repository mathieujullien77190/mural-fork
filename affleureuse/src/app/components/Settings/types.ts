import type { Tool } from '../../types.ts'

export type SettingsProps = { tool: Tool; zeroed: boolean; trial: boolean; onSave: (tool: Tool, zeroed: boolean) => void; onSquare: () => void; onFluidnc: () => Promise<boolean>; onClose: () => void }
