import type { ButtonProps } from './types.ts'

/** `now` : agit dès que le doigt se pose, sans attendre qu'il se lève. */
export const Button = ({ children, onPress, className = '', disabled = false, pressed, now = false }: ButtonProps) => (
  <button
    type="button"
    className={className}
    disabled={disabled}
    aria-pressed={pressed}
    onPointerDown={now ? onPress : undefined}
    // au clavier (detail 0), `now` agit quand même
    onClick={(e) => (!now || e.detail === 0) && onPress()}
  >
    {children}
  </button>
)
