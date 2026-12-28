import type { ReactNode } from 'react'

export type ButtonProps = { children: ReactNode; onPress: () => void; className?: string; disabled?: boolean; pressed?: boolean; now?: boolean }
