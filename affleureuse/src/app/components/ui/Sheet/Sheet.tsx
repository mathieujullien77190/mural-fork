import { useEffect, useRef } from 'react'
import type { SheetProps } from './types.ts'

/** Fiche par-dessus l'écran. La touche retour demande sa fermeture : c'est le parent qui décide. */
export const Sheet = ({ label, children, onClose, full = false }: SheetProps) => {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!box.current?.open) box.current?.showModal()
  }, [])
  return (
    <dialog
      ref={box}
      aria-label={label}
      className={full ? 'full' : ''}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      {children}
    </dialog>
  )
}
