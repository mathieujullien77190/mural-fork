import Button from '../ui/Button/index.ts'
import { CONFIRM, TRIPS } from './constants.ts'
import type { TripsProps } from './types.ts'

/** Tout en haut pour changer la fraise, tout en bas pour ranger : deux appuis, car le chemin est long. */
export const Trips = ({ asked, disabled, there, onAsk, onGo }: TripsProps) => (
  <>
    {TRIPS.map(({ way, label }) => (
      <Button key={way} className={`trip ${way} ${asked === way ? 'asked' : ''}`} disabled={disabled || there === way} onPress={() => (asked === way ? onGo(way) : onAsk(way))}>
        {asked === way ? CONFIRM : label}
      </Button>
    ))}
  </>
)
