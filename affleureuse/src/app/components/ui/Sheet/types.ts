import type { ReactNode } from 'react'

/** `full` : tout l'écran. */
export type SheetProps = { label: string; children: ReactNode; onClose: () => void; full?: boolean }
