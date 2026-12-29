import { useEffect, useState } from 'react'
import { WARN } from '../../constants.ts'
import { advice, bounds, edge, end, free, measures, moving, status, STEPS, type Way } from '../../helpers/state.ts'
import Trips from '../Trips/index.ts'
import { QUESTIONS } from '../Trips/constants.ts'
import Button from '../ui/Button/index.ts'
import Zero from '../Zero/index.ts'
import { SIDES } from './constants.ts'
import type { ScreenProps } from './types.ts'

/** L'écran : deux mesures et leurs boutons, et deux grands trajets. Le même sur le vrai téléphone et sur celui de la vue 3D. */
export const Screen = ({ live, onAct, settings = true }: ScreenProps) => {
  const { text, tone } = status(live)
  const open = free(live)
  const [asked, setAsked] = useState<Way | null>(null)
  useEffect(() => {
    if (!asked) return
    const timer = setTimeout(() => setAsked(null), 2 * WARN)
    return () => clearTimeout(timer)
  }, [asked])
  const question = open && asked ? QUESTIONS[asked] : ''
  const act: typeof onAct = (a) => {
    setAsked(null)
    onAct(a)
  }
  const extra = [live.probe ? 'touche la plaque de zéro' : live.known && live.stale ? 'fraise changée : refais son zéro' : bounds(live), edge(live)]
  const said = question || (live.known ? live.say : advice(live))
  return (
    <main className="screen">
      <header>
        <p className={`state ${tone}`}><i />{text}</p>
        <Trips asked={question ? asked : null} disabled={!open} there={end(live)} onAsk={setAsked} onGo={(way) => act({ do: 'va', way })} />
        {settings && <Button className="tool" onPress={() => act({ do: 'reglages' })}>{`Fraise ${live.bit.toLocaleString('fr-FR')}`}</Button>}
      </header>
      <div className="sides">
        {measures(live).map(({ name, value, note }, i) => {
          const { axis, less, more } = SIDES[i]
          return (
            <section key={axis} className={axis} aria-label={name}>
              <div className="top">
                <h2><b>{name}</b> {note}</h2>
                {axis === 'fence' && !live.held && <Button className="hold" disabled={!open} onPress={() => act({ do: 'cale' })}>Bloquer</Button>}
                <div className="steps" role="group" aria-label={`Pas, en mm : ${name}`}>
                  {STEPS[axis].map((step) => <Button key={step} pressed={step === live.steps[axis]} onPress={() => act({ do: 'pas', axis, step })}>{step.toLocaleString('fr-FR')}</Button>)}
                </div>
              </div>
              <p className="value"><b>{value}</b> mm</p>
              <p className="extra">{extra[i]}</p>
              {axis === 'fence' && live.held
                ? <div className="moves"><Button className="held" disabled={!open} onPress={() => act({ do: 'cale' })}>Bloquée : débloquer</Button></div>
                : (
                  <div className="moves">
                    <Button disabled={!open} onPress={() => act({ do: 'bouge', axis, by: -live.steps[axis] })}>{less}</Button>
                    {axis === 'fence' && <Zero key={live.fence.toFixed(2)} disabled={!open || Math.abs(live.fence) < 0.005} onZero={() => act({ do: 'ici' })} />}
                    <Button disabled={!open} onPress={() => act({ do: 'bouge', axis, by: live.steps[axis] })}>{more}</Button>
                  </div>
                )}
            </section>
          )
        })}
      </div>
      {said
        ? <p className={`bar ${tone === 'bad' ? 'bad' : ''}`} role="status">{said}</p>
        : (
          // en plein mouvement, bloquer n'attend pas que le doigt se lève
          <Button key={live.ready ? 'bloque' : 'ouvre'} className={`bar ${live.ready ? 'go' : 'bad'}`} now={live.ready && moving(live)} onPress={() => act({ do: 'serrure' })}>
            {live.ready ? 'Je lance la fraise : bloquer les boutons' : 'J’ai arrêté la fraise : débloquer les boutons'}
          </Button>
        )}
    </main>
  )
}
