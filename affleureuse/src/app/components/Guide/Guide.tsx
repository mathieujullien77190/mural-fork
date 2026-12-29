import { blocked, current, STEPS } from '../../helpers/guide.ts'
import Sketch from '../Sketch/index.ts'
import { CHOICES } from './constants.ts'
import type { GuideProps } from './types.ts'

/** « Trouver les zéros » : une étape à la fois, un geste, un dessin, un bouton. */
export const Guide = ({ live, guide, onChoose, onNext, onStop, onClose }: GuideProps) => {
  const step = current(guide)
  if (!step || !guide.kind) return (
    <div className="guide pick">
      <h2>Trouver les zéros</h2>
      <p className="hint">Je te dis quoi faire, une étape à la fois.</p>
      {CHOICES.map(({ kind, title, note }) => <button type="button" key={kind} className="choice" onClick={() => onChoose(kind)}><b>{title}</b>{note}</button>)}
      <button type="button" className="plain" onClick={onClose}>Fermer</button>
    </div>
  )
  const count = STEPS[guide.kind].length
  const why = guide.busy || step.task === 'fin' ? '' : blocked(live, guide)
  const said = live.say || why
  return (
    <div className="guide">
      <div className="dots" role="img" aria-label={`Étape ${guide.step + 1} sur ${count}`}>
        {STEPS[guide.kind].map((s, i) => <i key={s.title} className={i < guide.step ? 'done' : i === guide.step ? 'now' : ''} />)}
        <span>{guide.step + 1} / {count}</span>
      </div>
      <div className="step" key={guide.step}>
        <Sketch live={live} guide={guide} />
        <div>
          <h2>{step.title}</h2>
          {guide.busy ? <p className="busy" role="status">{step.busy}</p> : <ul>{step.lines.map((t) => <li key={t}>{t}</li>)}</ul>}
          {said && !guide.busy && <p className="why" role="alert">{said}</p>}
        </div>
      </div>
      {guide.busy
        ? <button type="button" className="stop" onClick={onStop}>Arrêter</button>
        : (
          <div className="pair">
            <button type="button" className="plain" onClick={onClose}>Quitter</button>
            {step.task === 'contact' && !guide.busy
              ? <p className="wait" role="status">J’attends le contact…</p>
              : <button type="button" disabled={Boolean(why)} onClick={onNext}>{step.button}</button>}
          </div>
        )}
    </div>
  )
}
