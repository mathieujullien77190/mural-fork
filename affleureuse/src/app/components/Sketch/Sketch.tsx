import { GAUGE } from '../../../calc/layout.ts'
import { current, dropped } from '../../helpers/guide.ts'
import { BLUE, HOT, METAL, WOOD } from './constants.ts'
import type { SketchProps } from './types.ts'

/** La table vue de côté, aux vraies positions de la carte : la fraise monte et la butée avance sur le dessin en même temps qu'en vrai. En orange : ce dont parle l'étape. */
export const Sketch = ({ live, guide }: SketchProps) => {
  const step = current(guide)
  const show = step?.show
  const hot = (name: typeof show, color: string) => (show === name ? HOT : color)
  const rod = guide.kind === 'butee' && guide.step > 0
  // y vers le bas : 0 est le dessus de la table
  const tip = -live.carriage
  const face = -(live.fence + live.shift)
  const under = -20 - dropped(guide)
  const wired = under === 0
  const steps = { noire: show === 'noire', bleue: show === 'bleue' }
  const black = wired && (steps.noire || steps.bleue || show === 'molettes')
  const blue = wired && (steps.bleue || show === 'molettes')
  const testing = step?.task === 'contact'
  const clip = testing ? 5 : tip + 24
  return (
    <svg viewBox="-150 -100 220 190" aria-hidden="true">
      {/* affleureuse, pince, fraise ou tige */}
      <rect x="-22" y={tip + 48} width="44" height="70" rx="5" fill="#1f5b45" />
      <rect x="-10" y={tip + 32} width="20" height="17" rx="2" fill="#3b4650" />
      <rect x="-3" y={tip} width="6" height="34" fill={hot('fraise', METAL)} />
      {!rod && <rect x="-6" y={tip} width="12" height="18" rx="1" fill={hot('fraise', METAL)} />}
      {/* table et anneau */}
      <rect x="-150" y="0" width="134" height="20" fill={WOOD} />
      <rect x="16" y="0" width="54" height="20" fill={WOOD} />
      {/* butée, puis protecteur et sa plaque */}
      <g transform={`translate(${face} 0)`} className={show === 'butee' ? 'pulse' : ''}>
        <rect x="-20" y="-90" width="20" height="89" fill={hot('butee', '#a9834f')} />
        <g transform={`translate(0 ${under})`} className="guard">
          <rect x="0" y="-50" width="10" height="47" fill={hot('protecteur', '#dcbb85')} />
          <rect x="0" y={-GAUGE.plate - 10} width={GAUGE.edge - GAUGE.out} height="10" fill={hot('protecteur', '#dcbb85')} />
          <rect x={GAUGE.back} y={-GAUGE.plate} width={GAUGE.edge - GAUGE.back} height={GAUGE.plate} fill={METAL} />
          <rect x="46.5" y="-24" width="3" height="21" fill={hot('noire', METAL)} />
          <circle cx="16" cy="-34" r="7" fill={hot('molettes', '#5d6c7b')} />
          {black && <path d="M48 -20 L60 -24 M48 -18 L60 -14 M60 -19 C80 -40 20 -80 -40 -70" fill="none" stroke={steps.noire ? HOT : '#e8eef4'} strokeWidth="3" />}
        </g>
      </g>
      {blue && <path d={`M${testing ? 8 : 2} ${clip - (testing ? 4 : 2)} L16 ${clip + 20} M16 ${clip + 20} C40 ${clip + 40} 50 60 70 50`} fill="none" stroke={steps.bleue ? HOT : BLUE} strokeWidth="3" />}
      {show === 'prise' && (
        <g stroke={HOT} strokeWidth="4" fill="none">
          <path d="M-140 60 H-105 M-105 48 V72 H-90 V48 Z M-90 54 H-80 M-90 66 H-80" />
          <path d="M-62 48 H-45 V72 H-62 Z M-45 60 H-22" />
        </g>
      )}
    </svg>
  )
}
