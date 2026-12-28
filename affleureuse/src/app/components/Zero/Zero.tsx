import { useEffect, useState } from 'react'
import { WARN } from '../../constants.ts'
import Button from '../ui/Button/index.ts'
import { CONFIRM, LABEL } from './constants.ts'
import type { ZeroProps } from './types.ts'

/** « La butée est à 0 ici » : ne bouge rien. Deux appuis, car l'ancien zéro est perdu. */
export const Zero = ({ disabled, onZero }: ZeroProps) => {
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    if (!asked) return
    const timer = setTimeout(() => setAsked(false), WARN)
    return () => clearTimeout(timer)
  }, [asked])
  return (
    <Button
      className={`nil ${asked ? 'asked' : ''}`}
      disabled={disabled}
      onPress={() => {
        setAsked(!asked)
        if (asked) onZero()
      }}
    >
      {asked ? CONFIRM : LABEL}
    </Button>
  )
}
